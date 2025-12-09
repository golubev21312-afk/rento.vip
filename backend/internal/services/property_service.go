package services

import (
	"context"
	"crypto/md5"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"mime/multipart"
	"strings"
	"time"

	"github.com/gosimple/slug"
	"github.com/rentfolio/backend/internal/cache"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/imaging"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

const (
	catalogCachePrefix = "properties:list:"
	catalogCacheTTL    = 60 * time.Second
	maxPhotosPerProp   = 10
)

// Ошибки сервиса объектов.
var (
	ErrTooManyPhotos = errors.New("превышен лимит 10 фотографий")
	ErrInvalidFile   = errors.New("неподдерживаемый формат файла (JPEG, PNG, WebP)")
	ErrFileTooLarge  = errors.New("файл слишком большой")
)

// PriceCalculation — результат расчёта цены.
type PriceCalculation struct {
	Nights         int                `json:"nights"`
	BaseTotal      float64            `json:"base_total"`
	DiscountAmount float64            `json:"discount_amount"`
	Total          float64            `json:"total"`
	Currency       string             `json:"currency"`
	Breakdown      []PriceBreakdown   `json:"breakdown"`
}

// PriceBreakdown — разбивка цены по дням.
type PriceBreakdown struct {
	Date         string   `json:"date"`
	BasePrice    float64  `json:"base_price"`
	ModifierPct  float64  `json:"modifier_pct"`
	FinalPrice   float64  `json:"final_price"`
	AppliedRules []string `json:"applied_rules"`
}

// AvailabilityResponse — ответ доступности объекта.
type AvailabilityResponse struct {
	BlockedDates []string                       `json:"blocked_dates"`
	Availability []models.PropertyAvailability  `json:"availability"`
}

// PropertyService — бизнес-логика объектов недвижимости.
type PropertyService struct {
	repo *repository.PropertyRepository
	cache *cache.Cache
	cfg  *config.Config
	log  *zap.Logger
}

func NewPropertyService(
	repo *repository.PropertyRepository,
	c *cache.Cache,
	cfg *config.Config,
	log *zap.Logger,
) *PropertyService {
	return &PropertyService{repo: repo, cache: c, cfg: cfg, log: log}
}

// List возвращает список объектов (из кэша или БД).
// lang — код языка ("en", "de", "") для наложения перевода title/description.
func (s *PropertyService) List(
	ctx context.Context,
	filters repository.ListFilters,
	cursor string,
	limit int,
	lang string,
) ([]*models.Property, string, error) {
	cacheKey := s.listCacheKey(filters, cursor, limit, lang)
	if v, ok := s.cache.Get(cacheKey); ok {
		type cached struct {
			Props  []*models.Property
			Cursor string
		}
		if c, ok := v.(cached); ok {
			return c.Props, c.Cursor, nil
		}
	}

	props, nextCursor, err := s.repo.List(ctx, filters, cursor, limit)
	if err != nil {
		return nil, "", err
	}

	// Применяем переводы к каждому объекту
	if lang != "" && lang != "ru" {
		for _, p := range props {
			applyTranslation(p, lang)
		}
	}

	type cached struct {
		Props  []*models.Property
		Cursor string
	}
	s.cache.Set(cacheKey, cached{Props: props, Cursor: nextCursor}, catalogCacheTTL)
	return props, nextCursor, nil
}

// GetBySlug возвращает объект + фото + хост, с наложением перевода по lang.
func (s *PropertyService) GetBySlug(ctx context.Context, sl string, lang string) (*models.Property, error) {
	prop, err := s.repo.GetBySlug(ctx, sl)
	if err != nil {
		return nil, err
	}

	// Загружаем публичные данные хоста
	host, err := s.repo.GetHostByPropertyID(ctx, prop.ID)
	if err == nil {
		prop.Host = host
	}

	// Применяем перевод
	if lang != "" && lang != "ru" {
		applyTranslation(prop, lang)
	}

	return prop, nil
}

// SetTranslation сохраняет перевод объекта. Проверяет ownership.
func (s *PropertyService) SetTranslation(
	ctx context.Context,
	propertyID, requesterID, lang, title, description string,
) error {
	// Только поддерживаемые целевые языки (ru = базовый, хранится в title/description)
	if lang != "en" && lang != "de" {
		return fmt.Errorf("поддерживаемые языки для перевода: en, de")
	}
	t := models.PropertyTranslation{
		Title:       title,
		Description: description,
	}
	if err := s.repo.SetTranslation(ctx, propertyID, requesterID, lang, t); err != nil {
		return err
	}
	// Инвалидируем кэш каталога — переводы могут быть в кэшированных результатах
	s.cache.DeleteByPrefix(catalogCachePrefix)
	return nil
}

// GetByID возвращает объект по UUID.
func (s *PropertyService) GetByID(ctx context.Context, id string) (*models.Property, error) {
	return s.repo.GetByID(ctx, id)
}

// GetByHostID возвращает все объекты хоста.
func (s *PropertyService) GetByHostID(ctx context.Context, hostID string) ([]*models.Property, error) {
	return s.repo.GetByHostID(ctx, hostID)
}

// Create создаёт новый объект недвижимости.
func (s *PropertyService) Create(ctx context.Context, hostID string, req repository.CreatePropertyReq) (*models.Property, error) {
	// Генерация уникального slug из title
	baseSlug := slug.Make(req.Title)
	finalSlug := baseSlug

	// Проверяем уникальность slug с суффиксом при конфликте
	for i := 1; i <= 10; i++ {
		_, err := s.repo.GetBySlug(ctx, finalSlug)
		if errors.Is(err, repository.ErrNotFound) {
			break // slug свободен
		}
		if err != nil && !errors.Is(err, repository.ErrNotFound) {
			return nil, err
		}
		finalSlug = fmt.Sprintf("%s-%d", baseSlug, i)
	}

	prop, err := s.repo.Create(ctx, hostID, finalSlug, req)
	if err != nil {
		return nil, err
	}

	// Инвалидируем кэш каталога
	s.cache.DeleteByPrefix(catalogCachePrefix)
	return prop, nil
}

// Patch обновляет поля объекта. Ownership check встроен в репозиторий.
func (s *PropertyService) Patch(ctx context.Context, id, hostID string, fields map[string]any) (*models.Property, error) {
	if _, err := s.repo.DynamicPatch(ctx, id, hostID, fields); err != nil {
		return nil, err
	}
	s.cache.DeleteByPrefix(catalogCachePrefix)
	// Возвращаем полный объект с фото (DynamicPatch не включает photos_json в RETURNING)
	return s.repo.GetByID(ctx, id)
}

// Delete soft-deletes объект. Ownership check в репозитории.
func (s *PropertyService) Delete(ctx context.Context, id, hostID string) error {
	if err := s.repo.SoftDelete(ctx, id, hostID); err != nil {
		return err
	}
	s.cache.DeleteByPrefix(catalogCachePrefix)
	return nil
}

// UploadPhotos обрабатывает и сохраняет фотографии объекта.
func (s *PropertyService) UploadPhotos(
	ctx context.Context,
	propertyID, hostID string,
	files []*multipart.FileHeader,
) ([]models.PropertyPhoto, error) {
	// Ownership check
	prop, err := s.repo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}
	if prop.HostID != hostID {
		return nil, repository.ErrNotOwner
	}

	// Проверяем текущее количество фотографий
	count, err := s.repo.CountPhotos(ctx, propertyID)
	if err != nil {
		return nil, err
	}

	if count+len(files) > maxPhotosPerProp {
		return nil, ErrTooManyPhotos
	}

	var created []models.PropertyPhoto
	for _, fh := range files {
		// Проверка размера
		if fh.Size > s.cfg.Storage.MaxUploadSize {
			return nil, ErrFileTooLarge
		}

		f, err := fh.Open()
		if err != nil {
			return nil, fmt.Errorf("open file: %w", err)
		}

		// Проверка magic bytes
		if !imaging.CheckMagicBytes(f) {
			f.Close()
			return nil, ErrInvalidFile
		}

		// Обработка: resize + thumbnail + blurhash
		processed, err := imaging.ProcessPhoto(f, s.cfg.Storage.Path, propertyID)
		f.Close()
		if err != nil {
			return nil, fmt.Errorf("process photo: %w", err)
		}

		// Сохраняем в БД
		photo := &models.PropertyPhoto{
			PropertyID:   propertyID,
			URL:          processed.URL,
			ThumbnailURL: processed.ThumbnailURL,
			WebpURL:      processed.WebpURL,
			Blurhash:     processed.Blurhash,
		}
		if err := s.repo.CreatePhoto(ctx, photo); err != nil {
			return nil, err
		}
		created = append(created, *photo)
	}

	return created, nil
}

// DeletePhoto удаляет фотографию объекта. Проверяет ownership.
func (s *PropertyService) DeletePhoto(ctx context.Context, photoID, propertyID, hostID string) error {
	prop, err := s.repo.GetByID(ctx, propertyID)
	if err != nil {
		return err
	}
	if prop.HostID != hostID {
		return repository.ErrNotOwner
	}
	return s.repo.DeletePhoto(ctx, photoID, propertyID)
}

// ReorderPhotos переставляет фотографии. Проверяет ownership.
func (s *PropertyService) ReorderPhotos(ctx context.Context, propertyID, hostID string, items []repository.PhotoReorderItem) error {
	prop, err := s.repo.GetByID(ctx, propertyID)
	if err != nil {
		return err
	}
	if prop.HostID != hostID {
		return repository.ErrNotOwner
	}
	return s.repo.ReorderPhotos(ctx, propertyID, items)
}

// GetAvailability возвращает заблокированные даты и записи доступности.
func (s *PropertyService) GetAvailability(ctx context.Context, propertyID string, from, to time.Time) (*AvailabilityResponse, error) {
	blockedDates, err := s.repo.GetBlockedDates(ctx, propertyID, from, to)
	if err != nil {
		return nil, err
	}

	avail, err := s.repo.GetAvailability(ctx, propertyID, from, to)
	if err != nil {
		return nil, err
	}

	// Форматируем даты в строки YYYY-MM-DD
	blocked := make([]string, 0, len(blockedDates))
	for _, d := range blockedDates {
		blocked = append(blocked, d.Format("2006-01-02"))
	}

	return &AvailabilityResponse{
		BlockedDates: blocked,
		Availability: avail,
	}, nil
}

// CalculatePrice рассчитывает стоимость за ночи с учётом pricing rules.
func (s *PropertyService) CalculatePrice(ctx context.Context, propertyID string, checkIn, checkOut time.Time) (*PriceCalculation, error) {
	prop, err := s.repo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, err
	}

	rules, err := s.repo.GetPricingRules(ctx, propertyID)
	if err != nil {
		return nil, err
	}

	nights := int(checkOut.Sub(checkIn).Hours() / 24)
	if nights <= 0 {
		return nil, fmt.Errorf("неверный диапазон дат")
	}

	breakdown := make([]PriceBreakdown, 0, nights)
	var total float64
	now := time.Now()

	// Для каждого дня от check_in до check_out (не включая check_out)
	for i := 0; i < nights; i++ {
		day := checkIn.AddDate(0, 0, i)
		basePrice := prop.PricePerNight

		// Применяем все подходящие правила (стекинг = суммирование modifier_pct)
		var totalModPct float64
		var appliedRules []string

		for _, rule := range rules {
			if matchesRule(rule, day, checkIn, now) {
				totalModPct += rule.ModifierPct
				appliedRules = append(appliedRules, string(rule.Type))
			}
		}

		finalPrice := basePrice * (1 + totalModPct/100)
		finalPrice = math.Round(finalPrice*100) / 100 // округление до копеек

		total += finalPrice
		breakdown = append(breakdown, PriceBreakdown{
			Date:         day.Format("2006-01-02"),
			BasePrice:    basePrice,
			ModifierPct:  totalModPct,
			FinalPrice:   finalPrice,
			AppliedRules: appliedRules,
		})
	}

	return &PriceCalculation{
		Nights:         nights,
		BaseTotal:      math.Round(total*100) / 100,
		DiscountAmount: 0,
		Total:          math.Round(total*100) / 100,
		Currency:       prop.Currency,
		Breakdown:      breakdown,
	}, nil
}

// ── Helpers ──────────────────────────────────────────────────────────────────

// listCacheKey генерирует ключ кэша по фильтрам (MD5 JSON-представления).
func (s *PropertyService) listCacheKey(filters repository.ListFilters, cursor string, limit int, lang string) string {
	b, _ := json.Marshal(struct {
		F      repository.ListFilters
		Cursor string
		Limit  int
		Lang   string
	}{filters, cursor, limit, lang})
	hash := md5.Sum(b)
	return fmt.Sprintf("%s%x", catalogCachePrefix, hash)
}

// applyTranslation накладывает перевод на объект: если перевод на lang существует
// и непустой — заменяет title/description оригинала.
func applyTranslation(p *models.Property, lang string) {
	if len(p.Translations) == 0 {
		return
	}
	var translations map[string]models.PropertyTranslation
	if err := json.Unmarshal(p.Translations, &translations); err != nil {
		return
	}
	t, ok := translations[lang]
	if !ok {
		return
	}
	if t.Title != "" {
		p.Title = t.Title
	}
	if t.Description != "" {
		p.Description = t.Description
	}
}

// condMap — вспомогательный тип для работы с JSONB conditions.
type condMap map[string]interface{}

func parseConditions(raw []byte) condMap {
	var m condMap
	_ = json.Unmarshal(raw, &m)
	return m
}

func (m condMap) getInt(key string, def int) int {
	if v, ok := m[key]; ok {
		switch vt := v.(type) {
		case float64:
			return int(vt)
		case int:
			return vt
		}
	}
	return def
}

func (m condMap) getString(key string) string {
	if v, ok := m[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

// matchesRule проверяет, применимо ли правило ценообразования к данному дню.
func matchesRule(rule *models.PricingRule, day, checkIn, now time.Time) bool {
	cond := parseConditions(rule.Conditions)

	switch rule.Type {
	case models.RuleWeekend:
		wd := day.Weekday()
		return wd == time.Saturday || wd == time.Sunday

	case models.RuleSeason:
		start := cond.getString("start_date")
		end := cond.getString("end_date")
		if start == "" || end == "" {
			return false
		}
		startDate, err1 := time.Parse("2006-01-02", start)
		endDate, err2 := time.Parse("2006-01-02", end)
		if err1 != nil || err2 != nil {
			return false
		}
		return !day.Before(startDate) && !day.After(endDate)

	case models.RuleLastMinute:
		daysBefore := cond.getInt("days_before", 7)
		daysUntilCheckin := int(checkIn.Sub(now).Hours() / 24)
		return daysUntilCheckin <= daysBefore && daysUntilCheckin >= 0

	case models.RuleEarlyBird:
		daysBefore := cond.getInt("days_before", 30)
		daysUntilCheckin := int(checkIn.Sub(now).Hours() / 24)
		return daysUntilCheckin >= daysBefore

	case models.RuleOccupancy:
		// Occupancy-based pricing рассчитывается в Фазе 04
		return false
	}

	return false
}

// ── Архивирование объектов ──────────────────────────────────────────────

// Archive перемещает объект в архив (только владелец).
func (s *PropertyService) Archive(ctx context.Context, propertyID, hostID string) error {
	if err := s.repo.Archive(ctx, propertyID, hostID); err != nil {
		return fmt.Errorf("property_svc: archive: %w", err)
	}
	s.cache.Delete(catalogCachePrefix)
	return nil
}

// Unarchive восстанавливает объект из архива (только владелец).
func (s *PropertyService) Unarchive(ctx context.Context, propertyID, hostID string) error {
	if err := s.repo.Unarchive(ctx, propertyID, hostID); err != nil {
		return fmt.Errorf("property_svc: unarchive: %w", err)
	}
	s.cache.Delete(catalogCachePrefix)
	return nil
}

// ListArchived возвращает архивные объекты хоста.
func (s *PropertyService) ListArchived(ctx context.Context, hostID string) ([]*models.Property, error) {
	return s.repo.ListArchived(ctx, hostID)
}

// slugWithFallback генерирует slug, убирая лишние символы.
func slugWithFallback(title string) string {
	s := slug.Make(title)
	if s == "" {
		s = strings.ToLower(strings.ReplaceAll(title, " ", "-"))
	}
	return s
}

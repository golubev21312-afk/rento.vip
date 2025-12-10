package handlers

import (
	"errors"
	"os"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// PropertyHandler — тонкие хендлеры для /api/properties и /api/me/properties.
type PropertyHandler struct {
	svc *services.PropertyService
	cfg *config.Config
	log *zap.Logger
}

func NewPropertyHandler(svc *services.PropertyService, cfg *config.Config, log *zap.Logger) *PropertyHandler {
	return &PropertyHandler{svc: svc, cfg: cfg, log: log}
}

// List GET /api/properties
// Параметры: city, type, price_min, price_max, capacity, instant_book, verified,
//            bbox (minLng,minLat,maxLng,maxLat), sort, cursor, limit, q
func (h *PropertyHandler) List(c fiber.Ctx) error {
	filters := repository.ListFilters{
		Query: c.Query("q"),
		City:  c.Query("city"),
		Type:  c.Query("type"),
		Sort:  c.Query("sort"),
	}

	if v := c.Query("price_min"); v != "" {
		f, err := strconv.ParseFloat(v, 64)
		if err == nil {
			filters.PriceMin = &f
		}
	}
	if v := c.Query("price_max"); v != "" {
		f, err := strconv.ParseFloat(v, 64)
		if err == nil {
			filters.PriceMax = &f
		}
	}
	if v := c.Query("capacity"); v != "" {
		i, err := strconv.Atoi(v)
		if err == nil {
			filters.Capacity = &i
		}
	}
	if c.Query("instant_book") == "true" {
		b := true
		filters.InstantBook = &b
	}
	if c.Query("verified") == "true" {
		filters.Verified = true
	}

	// bbox=minLng,minLat,maxLng,maxLat
	if v := c.Query("bbox"); v != "" {
		parts := splitComma(v, 4)
		if len(parts) == 4 {
			var bbox [4]float64
			ok := true
			for i, p := range parts {
				f, err := strconv.ParseFloat(p, 64)
				if err != nil {
					ok = false
					break
				}
				bbox[i] = f
			}
			if ok {
				filters.Bbox = &bbox
			}
		}
	}

	cursor := c.Query("cursor")
	limit := 20
	if v := c.Query("limit"); v != "" {
		if l, err := strconv.Atoi(v); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}

	lang := c.Query("lang")
	props, nextCursor, err := h.svc.List(c.Context(), filters, cursor, limit, lang)
	if err != nil {
		h.log.Error("list properties", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения объектов"})
	}
	if props == nil {
		props = []*models.Property{}
	}

	return c.JSON(fiber.Map{
		"data":     props,
		"cursor":   nextCursor,
		"has_more": nextCursor != "",
	})
}

// GetBySlug GET /api/properties/:slug
func (h *PropertyHandler) GetBySlug(c fiber.Ctx) error {
	sl := c.Params("slug")
	lang := c.Query("lang")
	prop, err := h.svc.GetBySlug(c.Context(), sl, lang)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "объект не найден"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка"})
	}
	return c.JSON(prop)
}

// SetPropertyTranslation PATCH /api/properties/:id/translations
// Только хозяин. Body: {lang, title, description}
func (h *PropertyHandler) SetPropertyTranslation(c fiber.Ctx) error {
	id := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)
	reqID := middleware.RequestIDFromCtx(c)

	var req struct {
		Lang        string `json:"lang"`
		Title       string `json:"title"`
		Description string `json:"description"`
	}
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}
	if req.Lang == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "поле lang обязательно"})
	}

	if err := h.svc.SetTranslation(c.Context(), id, hostID, req.Lang, req.Title, req.Description); err != nil {
		if errors.Is(err, repository.ErrNotOwner) || errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав или объект не найден"})
		}
		h.log.Error("set translation", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"ok": true})
}

// Create POST /api/properties (Host only)
func (h *PropertyHandler) Create(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	reqID := middleware.RequestIDFromCtx(c)

	var req struct {
		Type               string   `json:"type"`
		Title              string   `json:"title"`
		Description        string   `json:"description"`
		PricePerNight      float64  `json:"price_per_night"`
		Currency           string   `json:"currency"`
		Capacity           int      `json:"capacity"`
		Bedrooms           int      `json:"bedrooms"`
		Bathrooms          int      `json:"bathrooms"`
		AreaSqm            *float64 `json:"area_sqm"`
		Lat                float64  `json:"lat"`
		Lng                float64  `json:"lng"`
		City               string   `json:"city"`
		Address            string   `json:"address"`
		Country            string   `json:"country"`
		Amenities          *[]byte  `json:"amenities"`
		Rules              *[]byte  `json:"rules"`
		CancellationPolicy string   `json:"cancellation_policy"`
		InstantBook        bool     `json:"instant_book"`
	}

	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}

	if req.Title == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "title обязателен"})
	}
	if req.Type == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "type обязателен"})
	}
	if req.PricePerNight <= 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "price_per_night должна быть > 0"})
	}

	if req.Currency == "" {
		req.Currency = "USD"
	}
	if req.Capacity == 0 {
		req.Capacity = 1
	}
	if req.Bedrooms == 0 {
		req.Bedrooms = 1
	}
	if req.Bathrooms == 0 {
		req.Bathrooms = 1
	}
	if req.CancellationPolicy == "" {
		req.CancellationPolicy = "flexible"
	}

	amenities := []byte(`[]`)
	if req.Amenities != nil {
		amenities = *req.Amenities
	}
	rules := []byte(`{}`)
	if req.Rules != nil {
		rules = *req.Rules
	}

	svcReq := repository.CreatePropertyReq{
		Type:               req.Type,
		Title:              req.Title,
		Description:        req.Description,
		PricePerNight:      req.PricePerNight,
		Currency:           req.Currency,
		Capacity:           req.Capacity,
		Bedrooms:           req.Bedrooms,
		Bathrooms:          req.Bathrooms,
		AreaSqm:            req.AreaSqm,
		Lat:                req.Lat,
		Lng:                req.Lng,
		City:               req.City,
		Address:            req.Address,
		Country:            req.Country,
		Amenities:          amenities,
		Rules:              rules,
		CancellationPolicy: req.CancellationPolicy,
		InstantBook:        req.InstantBook,
	}

	prop, err := h.svc.Create(c.Context(), hostID, svcReq)
	if err != nil {
		h.log.Error("create property", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка создания объекта"})
	}

	h.log.Info("property created",
		zap.String("id", prop.ID),
		zap.String("host_id", hostID),
		zap.String("slug", prop.Slug),
		zap.String("request_id", reqID),
	)
	return c.Status(fiber.StatusCreated).JSON(prop)
}

// Patch PATCH /api/properties/:id
// Whitelist полей в репозитории. Ownership проверяется там же.
func (h *PropertyHandler) Patch(c fiber.Ctx) error {
	id := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)
	reqID := middleware.RequestIDFromCtx(c)

	// Читаем raw JSON в map, чтобы передать только присланные поля
	var fields map[string]any
	if err := c.Bind().JSON(&fields); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}

	prop, err := h.svc.Patch(c.Context(), id, hostID, fields)
	if err != nil {
		if errors.Is(err, repository.ErrNotOwner) || errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав или объект не найден"})
		}
		h.log.Error("patch property", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления"})
	}

	return c.JSON(prop)
}

// Delete DELETE /api/properties/:id
func (h *PropertyHandler) Delete(c fiber.Ctx) error {
	id := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)
	reqID := middleware.RequestIDFromCtx(c)

	if err := h.svc.Delete(c.Context(), id, hostID); err != nil {
		if errors.Is(err, repository.ErrNotOwner) || errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав или объект не найден"})
		}
		h.log.Error("delete property", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}

	return c.SendStatus(fiber.StatusNoContent)
}

// GetAvailability GET /api/properties/:id/availability?from=YYYY-MM-DD&to=YYYY-MM-DD
func (h *PropertyHandler) GetAvailability(c fiber.Ctx) error {
	propertyID := c.Params("id")

	from, err := time.Parse("2006-01-02", c.Query("from", time.Now().Format("2006-01-02")))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат from (YYYY-MM-DD)"})
	}
	to, err := time.Parse("2006-01-02", c.Query("to", time.Now().AddDate(0, 2, 0).Format("2006-01-02")))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат to (YYYY-MM-DD)"})
	}

	avail, err := h.svc.GetAvailability(c.Context(), propertyID, from, to)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения доступности"})
	}
	return c.JSON(avail)
}

// GetPrice GET /api/properties/:id/price?check_in=YYYY-MM-DD&check_out=YYYY-MM-DD
func (h *PropertyHandler) GetPrice(c fiber.Ctx) error {
	propertyID := c.Params("id")

	checkIn, err := time.Parse("2006-01-02", c.Query("check_in"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный check_in (YYYY-MM-DD)"})
	}
	checkOut, err := time.Parse("2006-01-02", c.Query("check_out"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный check_out (YYYY-MM-DD)"})
	}

	calc, err := h.svc.CalculatePrice(c.Context(), propertyID, checkIn, checkOut)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "объект не найден"})
		}
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(calc)
}

// GetMyProperties GET /api/me/properties
func (h *PropertyHandler) GetMyProperties(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	props, err := h.svc.GetByHostID(c.Context(), hostID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка"})
	}
	return c.JSON(props)
}

// ── Helpers ─────────────────────────────────────────────────────────────────

// splitComma разделяет строку по запятой до maxN частей.
func splitComma(s string, maxN int) []string {
	parts := make([]string, 0, maxN)
	for _, p := range splitN(s, ",", maxN) {
		parts = append(parts, trimSpace(p))
	}
	return parts
}

func splitN(s, sep string, n int) []string {
	result := []string{}
	for len(result) < n-1 {
		idx := indexOf(s, sep)
		if idx < 0 {
			break
		}
		result = append(result, s[:idx])
		s = s[idx+len(sep):]
	}
	result = append(result, s)
	return result
}

// UploadVerificationDoc POST /api/properties/:id/verification
// Принимает файл документа (PDF/JPG/PNG), max 10MB.
// Меняет verification_status → 'pending'.
func (h *PropertyHandler) UploadVerificationDoc(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	// Проверяем права (объект принадлежит хосту)
	prop, err := h.svc.GetByID(c.Context(), propertyID)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "объект не найден"})
	}
	if prop.HostID != hostID {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
	}

	file, err := c.FormFile("document")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "поле document обязательно"})
	}

	// Проверяем размер
	if file.Size > 10*1024*1024 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "файл слишком большой (max 10MB)"})
	}

	// Проверяем расширение
	ext := ""
	name := file.Filename
	for i := len(name) - 1; i >= 0; i-- {
		if name[i] == '.' {
			ext = name[i:]
			break
		}
	}
	allowed := map[string]bool{".pdf": true, ".jpg": true, ".jpeg": true, ".png": true}
	if !allowed[ext] {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "только PDF, JPG, PNG"})
	}

	// Сохраняем файл
	dir := h.cfg.Storage.Path + "/documents/" + propertyID
	if err := ensureDir(dir); err != nil {
		h.log.Error("verification: mkdir", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сохранения"})
	}
	savePath := dir + "/document" + ext
	if err := c.SaveFile(file, savePath); err != nil {
		h.log.Error("verification: save", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сохранения файла"})
	}

	// Меняем статус верификации
	patches := map[string]any{"verification_status": "pending"}
	if _, err := h.svc.Patch(c.Context(), propertyID, hostID, patches); err != nil {
		h.log.Error("verification: set pending", zap.Error(err))
	}

	return c.JSON(fiber.Map{"verification_status": "pending"})
}

// ensureDir создаёт директорию если не существует.
func ensureDir(path string) error {
	return os.MkdirAll(path, 0755)
}

// Archive PATCH /api/properties/:id/archive
func (h *PropertyHandler) Archive(c fiber.Ctx) error {
	id := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)
	if err := h.svc.Archive(c.Context(), id, hostID); err != nil {
		if errors.Is(err, repository.ErrNotOwner) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
		}
		h.log.Error("property: archive", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка архивирования"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// Unarchive PATCH /api/properties/:id/unarchive
func (h *PropertyHandler) Unarchive(c fiber.Ctx) error {
	id := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)
	if err := h.svc.Unarchive(c.Context(), id, hostID); err != nil {
		if errors.Is(err, repository.ErrNotOwner) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
		}
		h.log.Error("property: unarchive", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка восстановления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// ListArchived GET /api/me/properties/archived
func (h *PropertyHandler) ListArchived(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	props, err := h.svc.ListArchived(c.Context(), hostID)
	if err != nil {
		h.log.Error("property: list archived", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения архива"})
	}
	if props == nil {
		props = []*models.Property{}
	}
	return c.JSON(fiber.Map{"data": props})
}

func indexOf(s, sub string) int {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return i
		}
	}
	return -1
}

func trimSpace(s string) string {
	start := 0
	for start < len(s) && (s[start] == ' ' || s[start] == '\t') {
		start++
	}
	end := len(s)
	for end > start && (s[end-1] == ' ' || s[end-1] == '\t') {
		end--
	}
	return s[start:end]
}

package repository

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// Ошибки репозитория объектов.
var (
	ErrNotOwner  = errors.New("нет прав на объект")
	ErrSlugTaken = errors.New("slug уже занят")
)

// ListFilters — фильтры для каталога объектов.
type ListFilters struct {
	Query       string
	City        string
	Type        string
	PriceMin    *float64
	PriceMax    *float64
	Capacity    *int
	InstantBook *bool
	Verified    bool
	Sort        string              // "price_asc", "price_desc", "rating", "newest"
	Bbox        *[4]float64         // [minLng, minLat, maxLng, maxLat]
}

// PhotoReorderItem — элемент для переупорядочивания фото.
type PhotoReorderItem struct {
	ID        string `json:"id"`
	SortOrder int    `json:"sort_order"`
}

// cursorData — декодированный курсор пагинации.
type cursorData struct {
	CreatedAt time.Time
	ID        string
}

// PropertyRepository — параметризованные SQL-запросы к таблице properties.
type PropertyRepository struct {
	pool *db.Pool
}

func NewPropertyRepository(pool *db.Pool) *PropertyRepository {
	return &PropertyRepository{pool: pool}
}

// ── Properties CRUD ─────────────────────────────────────────────────────────

// List возвращает список объектов с фильтрами и cursor-пагинацией.
// cursor = base64("created_at_rfc3339:uuid")
// Возвращает объекты с фотографиями (json_agg).
func (r *PropertyRepository) List(
	ctx context.Context,
	f ListFilters,
	cursor string,
	limit int,
) ([]*models.Property, string, error) {
	var conds []string
	var args []any
	n := 1

	conds = append(conds, "p.status = 'active'")
	conds = append(conds, "p.archived_at IS NULL")

	// Полнотекстовый поиск
	if f.Query != "" {
		conds = append(conds,
			fmt.Sprintf(`to_tsvector('russian', p.title || ' ' || p.description || ' ' || p.city) @@ to_tsquery('russian', regexp_replace($%d, '\s+', ':* & ', 'g') || ':*')`, n))
		args = append(args, f.Query)
		n++
	}

	// Фильтр по городу
	if f.City != "" {
		conds = append(conds, fmt.Sprintf("p.city ILIKE $%d", n))
		args = append(args, "%"+f.City+"%")
		n++
	}

	// Фильтр по типу
	if f.Type != "" {
		conds = append(conds, fmt.Sprintf("p.type = $%d", n))
		args = append(args, f.Type)
		n++
	}

	// Фильтр по цене
	if f.PriceMin != nil {
		conds = append(conds, fmt.Sprintf("p.price_per_night >= $%d", n))
		args = append(args, *f.PriceMin)
		n++
	}
	if f.PriceMax != nil {
		conds = append(conds, fmt.Sprintf("p.price_per_night <= $%d", n))
		args = append(args, *f.PriceMax)
		n++
	}

	// Фильтр по вместимости
	if f.Capacity != nil {
		conds = append(conds, fmt.Sprintf("p.capacity >= $%d", n))
		args = append(args, *f.Capacity)
		n++
	}

	// Мгновенное бронирование
	if f.InstantBook != nil && *f.InstantBook {
		conds = append(conds, "p.instant_book = TRUE")
	}

	// Только верифицированные
	if f.Verified {
		conds = append(conds, "p.verification_status = 'verified'")
	}

	// Bbox (геофильтр): point(lat, lng) <@ box(...)
	if f.Bbox != nil {
		// bbox = [minLng, minLat, maxLng, maxLat]
		minLat := f.Bbox[1]
		minLng := f.Bbox[0]
		maxLat := f.Bbox[3]
		maxLng := f.Bbox[2]
		conds = append(conds, fmt.Sprintf(
			"point(p.lat, p.lng) <@ box(point($%d, $%d), point($%d, $%d))",
			n, n+1, n+2, n+3,
		))
		args = append(args, minLat, minLng, maxLat, maxLng)
		n += 4
	}

	// Cursor-пагинация (только для сортировки по дате — newest)
	if cursor != "" {
		cd, err := decodeCursor(cursor)
		if err == nil {
			conds = append(conds, fmt.Sprintf("(p.created_at, p.id::text) < ($%d, $%d)", n, n+1))
			args = append(args, cd.CreatedAt, cd.ID)
			n += 2
		}
	}

	where := strings.Join(conds, " AND ")

	// Сортировка
	var orderBy string
	switch f.Sort {
	case "price_asc":
		orderBy = "p.price_per_night ASC, p.created_at DESC, p.id DESC"
	case "price_desc":
		orderBy = "p.price_per_night DESC, p.created_at DESC, p.id DESC"
	case "rating":
		orderBy = "p.rating DESC NULLS LAST, p.created_at DESC, p.id DESC"
	default:
		if f.Query != "" {
			// FTS: сортируем по релевантности + location boost
			orderBy = fmt.Sprintf(
				`ts_rank_cd(to_tsvector('russian', p.title || ' ' || p.description || ' ' || p.city), to_tsquery('russian', regexp_replace($%d, '\s+', ':* & ', 'g') || ':*'))
        + 0.1 * ts_rank_cd(to_tsvector('russian', p.city), to_tsquery('russian', regexp_replace($%d, '\s+', ':* & ', 'g') || ':*')) DESC,
        p.created_at DESC, p.id DESC`,
				1, 1,
			)
		} else {
			orderBy = "p.created_at DESC, p.id DESC"
		}
	}

	fetchLimit := limit + 1
	args = append(args, fetchLimit)
	limitParam := fmt.Sprintf("$%d", n)

	q := fmt.Sprintf(`
		SELECT
			p.id, p.host_id, p.type, p.title, p.slug, p.description,
			p.price_per_night, p.currency, p.capacity, p.bedrooms, p.bathrooms,
			p.area_sqm, p.lat, p.lng, p.city, p.address, p.country,
			p.amenities, p.rules, p.cancellation_policy, p.instant_book,
			p.verification_status, p.status, p.rating, p.review_count,
			p.created_at, p.updated_at, p.translations,
			(SELECT json_agg(pp ORDER BY pp.is_cover DESC, pp.sort_order ASC)
			 FROM property_photos pp
			 WHERE pp.property_id = p.id) AS photos_json
		FROM properties p
		WHERE %s
		ORDER BY %s
		LIMIT %s`, where, orderBy, limitParam)

	rows, err := r.pool.QueryRows(ctx, q, args...)
	if err != nil {
		return nil, "", fmt.Errorf("prop_repo: list: %w", err)
	}
	defer rows.Close()

	var results []*models.Property
	for rows.Next() {
		p, err := scanPropertyRow(rows)
		if err != nil {
			return nil, "", fmt.Errorf("prop_repo: list scan: %w", err)
		}
		results = append(results, p)
	}
	if err := rows.Err(); err != nil {
		return nil, "", fmt.Errorf("prop_repo: list rows: %w", err)
	}

	// Определяем следующий cursor
	var nextCursor string
	if len(results) > limit {
		results = results[:limit]
		last := results[len(results)-1]
		nextCursor = encodeCursor(last.CreatedAt, last.ID)
	}

	return results, nextCursor, nil
}

// GetByID возвращает объект по UUID.
func (r *PropertyRepository) GetByID(ctx context.Context, id string) (*models.Property, error) {
	return r.getOne(ctx, `
		SELECT
			p.id, p.host_id, p.type, p.title, p.slug, p.description,
			p.price_per_night, p.currency, p.capacity, p.bedrooms, p.bathrooms,
			p.area_sqm, p.lat, p.lng, p.city, p.address, p.country,
			p.amenities, p.rules, p.cancellation_policy, p.instant_book,
			p.verification_status, p.status, p.rating, p.review_count,
			p.created_at, p.updated_at, p.translations,
			(SELECT json_agg(pp ORDER BY pp.is_cover DESC, pp.sort_order ASC)
			 FROM property_photos pp
			 WHERE pp.property_id = p.id) AS photos_json
		FROM properties p
		WHERE p.id = $1 AND p.status != 'deleted'`, id)
}

// GetBySlug возвращает объект по slug.
func (r *PropertyRepository) GetBySlug(ctx context.Context, slug string) (*models.Property, error) {
	return r.getOne(ctx, `
		SELECT
			p.id, p.host_id, p.type, p.title, p.slug, p.description,
			p.price_per_night, p.currency, p.capacity, p.bedrooms, p.bathrooms,
			p.area_sqm, p.lat, p.lng, p.city, p.address, p.country,
			p.amenities, p.rules, p.cancellation_policy, p.instant_book,
			p.verification_status, p.status, p.rating, p.review_count,
			p.created_at, p.updated_at, p.translations,
			(SELECT json_agg(pp ORDER BY pp.is_cover DESC, pp.sort_order ASC)
			 FROM property_photos pp
			 WHERE pp.property_id = p.id) AS photos_json
		FROM properties p
		WHERE p.slug = $1 AND p.status != 'deleted'`, slug)
}

// GetByHostID возвращает все объекты хоста.
func (r *PropertyRepository) GetByHostID(ctx context.Context, hostID string) ([]*models.Property, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT
			p.id, p.host_id, p.type, p.title, p.slug, p.description,
			p.price_per_night, p.currency, p.capacity, p.bedrooms, p.bathrooms,
			p.area_sqm, p.lat, p.lng, p.city, p.address, p.country,
			p.amenities, p.rules, p.cancellation_policy, p.instant_book,
			p.verification_status, p.status, p.rating, p.review_count,
			p.created_at, p.updated_at, p.translations,
			(SELECT json_agg(pp ORDER BY pp.is_cover DESC, pp.sort_order ASC)
			 FROM property_photos pp
			 WHERE pp.property_id = p.id) AS photos_json
		FROM properties p
		WHERE p.host_id = $1 AND p.status != 'deleted' AND p.archived_at IS NULL
		ORDER BY p.created_at DESC`, hostID)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: by host: %w", err)
	}
	defer rows.Close()

	var results []*models.Property
	for rows.Next() {
		p, err := scanPropertyRow(rows)
		if err != nil {
			return nil, fmt.Errorf("prop_repo: by host scan: %w", err)
		}
		results = append(results, p)
	}
	return results, rows.Err()
}

// Create создаёт новый объект и возвращает его.
func (r *PropertyRepository) Create(
	ctx context.Context,
	hostID string,
	slug string,
	req CreatePropertyReq,
) (*models.Property, error) {
	p := &models.Property{}
	var photosJSON []byte

	err := r.pool.QueryRow(ctx, `
		INSERT INTO properties (
			host_id, type, title, slug, description,
			price_per_night, currency, capacity, bedrooms, bathrooms,
			area_sqm, lat, lng, city, address, country,
			amenities, rules, cancellation_policy, instant_book
		) VALUES (
			$1, $2, $3, $4, $5,
			$6, $7, $8, $9, $10,
			$11, $12, $13, $14, $15, $16,
			$17, $18, $19, $20
		)
		RETURNING
			id, host_id, type, title, slug, description,
			price_per_night, currency, capacity, bedrooms, bathrooms,
			area_sqm, lat, lng, city, address, country,
			amenities, rules, cancellation_policy, instant_book,
			verification_status, status, rating, review_count,
			created_at, updated_at`,
		hostID, req.Type, req.Title, slug, req.Description,
		req.PricePerNight, req.Currency, req.Capacity, req.Bedrooms, req.Bathrooms,
		req.AreaSqm, req.Lat, req.Lng, req.City, req.Address, req.Country,
		req.Amenities, req.Rules, req.CancellationPolicy, req.InstantBook,
	).Scan(
		&p.ID, &p.HostID, &p.Type, &p.Title, &p.Slug, &p.Description,
		&p.PricePerNight, &p.Currency, &p.Capacity, &p.Bedrooms, &p.Bathrooms,
		&p.AreaSqm, &p.Lat, &p.Lng, &p.City, &p.Address, &p.Country,
		&p.Amenities, &p.Rules, &p.CancellationPolicy, &p.InstantBook,
		&p.VerificationStatus, &p.Status, &p.Rating, &p.ReviewCount,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return nil, ErrSlugTaken
		}
		return nil, fmt.Errorf("prop_repo: create: %w", err)
	}
	_ = photosJSON
	photos := []models.PropertyPhoto{}
	p.Photos = &photos
	return p, nil
}

// CreatePropertyReq — данные для создания объекта.
type CreatePropertyReq struct {
	Type               string
	Title              string
	Description        string
	PricePerNight      float64
	Currency           string
	Capacity           int
	Bedrooms           int
	Bathrooms          int
	AreaSqm            *float64
	Lat                float64
	Lng                float64
	City               string
	Address            string
	Country            string
	Amenities          []byte
	Rules              []byte
	CancellationPolicy string
	InstantBook        bool
}

// DynamicPatch обновляет разрешённые поля объекта.
// Только хозяин может изменять свой объект.
// Whitelist: 15 полей, никогда не конкатенировать названия из user-input.
func (r *PropertyRepository) DynamicPatch(
	ctx context.Context,
	id, hostID string,
	fields map[string]any,
) (*models.Property, error) {
	// Строгий whitelist полей
	allowed := map[string]bool{
		"title":               true,
		"description":         true,
		"price_per_night":     true,
		"currency":            true,
		"capacity":            true,
		"bedrooms":            true,
		"bathrooms":           true,
		"area_sqm":            true,
		"city":                true,
		"address":             true,
		"country":             true,
		"lat":                 true,
		"lng":                 true,
		"amenities":           true,
		"rules":               true,
		"cancellation_policy": true,
		"instant_book":          true,
		"status":                true,
		"verification_status":   true,
	}

	var setParts []string
	var args []any
	n := 1

	for field, value := range fields {
		if !allowed[field] {
			continue
		}
		setParts = append(setParts, fmt.Sprintf("%s = $%d", field, n))
		args = append(args, value)
		n++
	}

	if len(setParts) == 0 {
		// Ничего не меняется — просто возвращаем текущий объект
		return r.GetByID(ctx, id)
	}

	// Проверка владельца через WHERE
	args = append(args, id, hostID)

	q := fmt.Sprintf(`
		UPDATE properties
		SET %s, updated_at = NOW()
		WHERE id = $%d AND host_id = $%d AND status != 'deleted'
		RETURNING
			id, host_id, type, title, slug, description,
			price_per_night, currency, capacity, bedrooms, bathrooms,
			area_sqm, lat, lng, city, address, country,
			amenities, rules, cancellation_policy, instant_book,
			verification_status, status, rating, review_count,
			created_at, updated_at`,
		strings.Join(setParts, ", "), n, n+1,
	)

	p := &models.Property{}
	err := r.pool.QueryRow(ctx, q, args...).Scan(
		&p.ID, &p.HostID, &p.Type, &p.Title, &p.Slug, &p.Description,
		&p.PricePerNight, &p.Currency, &p.Capacity, &p.Bedrooms, &p.Bathrooms,
		&p.AreaSqm, &p.Lat, &p.Lng, &p.City, &p.Address, &p.Country,
		&p.Amenities, &p.Rules, &p.CancellationPolicy, &p.InstantBook,
		&p.VerificationStatus, &p.Status, &p.Rating, &p.ReviewCount,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotOwner
	}
	if err != nil {
		return nil, fmt.Errorf("prop_repo: patch: %w", err)
	}
	return p, nil
}

// SoftDelete помечает объект как удалённый (status = 'deleted').
func (r *PropertyRepository) SoftDelete(ctx context.Context, id, hostID string) error {
	tag, err := r.pool.Exec(ctx, `
		UPDATE properties SET status = 'deleted', updated_at = NOW()
		WHERE id = $1 AND host_id = $2 AND status != 'deleted'`, id, hostID)
	if err != nil {
		return fmt.Errorf("prop_repo: delete: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotOwner
	}
	return nil
}

// GetHostByPropertyID возвращает публичные данные хозяина объекта.
func (r *PropertyRepository) GetHostByPropertyID(ctx context.Context, propertyID string) (*models.UserPublic, error) {
	u := &models.UserPublic{}
	err := r.pool.QueryRow(ctx, `
		SELECT u.id, u.name, u.avatar_url, u.verified, u.created_at
		FROM users u
		JOIN properties p ON p.host_id = u.id
		WHERE p.id = $1`, propertyID).Scan(
		&u.ID, &u.Name, &u.AvatarURL, &u.Verified, &u.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("prop_repo: host: %w", err)
	}
	return u, nil
}

// ── Photos ──────────────────────────────────────────────────────────────────

// GetPhotos возвращает все фотографии объекта.
func (r *PropertyRepository) GetPhotos(ctx context.Context, propertyID string) ([]*models.PropertyPhoto, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT id, property_id, url, thumbnail_url, webp_url, blurhash,
		       sort_order, is_cover, caption, created_at
		FROM property_photos
		WHERE property_id = $1
		ORDER BY is_cover DESC, sort_order ASC`, propertyID)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: photos: %w", err)
	}
	defer rows.Close()

	var photos []*models.PropertyPhoto
	for rows.Next() {
		ph := &models.PropertyPhoto{}
		if err := rows.Scan(
			&ph.ID, &ph.PropertyID, &ph.URL, &ph.ThumbnailURL, &ph.WebpURL,
			&ph.Blurhash, &ph.SortOrder, &ph.IsCover, &ph.Caption, &ph.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("prop_repo: photos scan: %w", err)
		}
		photos = append(photos, ph)
	}
	return photos, rows.Err()
}

// CountPhotos возвращает количество фотографий объекта.
func (r *PropertyRepository) CountPhotos(ctx context.Context, propertyID string) (int, error) {
	var count int
	err := r.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM property_photos WHERE property_id = $1`, propertyID,
	).Scan(&count)
	return count, err
}

// CreatePhoto создаёт запись о фотографии.
func (r *PropertyRepository) CreatePhoto(ctx context.Context, photo *models.PropertyPhoto) error {
	err := r.pool.QueryRow(ctx, `
		INSERT INTO property_photos (property_id, url, thumbnail_url, webp_url, blurhash, sort_order, is_cover)
		VALUES ($1, $2, $3, $4, $5,
			COALESCE((SELECT MAX(sort_order) + 1 FROM property_photos WHERE property_id = $1), 0),
			(SELECT COUNT(*) = 0 FROM property_photos WHERE property_id = $1)
		)
		RETURNING id, sort_order, is_cover, created_at`,
		photo.PropertyID, photo.URL, photo.ThumbnailURL, photo.WebpURL, photo.Blurhash,
	).Scan(&photo.ID, &photo.SortOrder, &photo.IsCover, &photo.CreatedAt)
	if err != nil {
		return fmt.Errorf("prop_repo: create photo: %w", err)
	}
	return nil
}

// DeletePhoto удаляет фотографию (только хозяин через JOIN).
func (r *PropertyRepository) DeletePhoto(ctx context.Context, photoID, propertyID string) error {
	tag, err := r.pool.Exec(ctx,
		`DELETE FROM property_photos WHERE id = $1 AND property_id = $2`, photoID, propertyID)
	if err != nil {
		return fmt.Errorf("prop_repo: delete photo: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// ReorderPhotos обновляет sort_order для каждой фотографии в транзакции.
func (r *PropertyRepository) ReorderPhotos(ctx context.Context, propertyID string, items []PhotoReorderItem) error {
	return r.pool.WithTx(ctx, func(tx pgx.Tx) error {
		batch := &pgx.Batch{}
		for _, item := range items {
			batch.Queue(
				`UPDATE property_photos SET sort_order = $1 WHERE id = $2 AND property_id = $3`,
				item.SortOrder, item.ID, propertyID,
			)
		}
		results := tx.SendBatch(ctx, batch)
		defer results.Close()
		for range items {
			if _, err := results.Exec(); err != nil {
				return fmt.Errorf("prop_repo: reorder: %w", err)
			}
		}
		return nil
	})
}

// ── Availability & Pricing ──────────────────────────────────────────────────

// GetAvailability возвращает записи доступности для диапазона дат.
func (r *PropertyRepository) GetAvailability(
	ctx context.Context,
	propertyID string,
	from, to time.Time,
) ([]models.PropertyAvailability, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT id, property_id, date, is_blocked, price_override, source
		FROM property_availability
		WHERE property_id = $1 AND date BETWEEN $2 AND $3
		ORDER BY date`, propertyID, from, to)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: availability: %w", err)
	}
	defer rows.Close()

	var avail []models.PropertyAvailability
	for rows.Next() {
		a := models.PropertyAvailability{}
		if err := rows.Scan(
			&a.ID, &a.PropertyID, &a.Date, &a.IsBlocked, &a.PriceOverride, &a.Source,
		); err != nil {
			return nil, fmt.Errorf("prop_repo: availability scan: %w", err)
		}
		avail = append(avail, a)
	}
	return avail, rows.Err()
}

// GetBlockedDates возвращает все занятые/заблокированные даты в диапазоне.
// Учитывает: manual blocks из property_availability + confirmed/pending bookings.
func (r *PropertyRepository) GetBlockedDates(
	ctx context.Context,
	propertyID string,
	from, to time.Time,
) ([]time.Time, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT DISTINCT d::date AS date FROM (
			SELECT date AS d FROM property_availability
			WHERE property_id = $1 AND is_blocked = TRUE AND date BETWEEN $2 AND $3

			UNION

			SELECT generate_series(check_in, check_out - INTERVAL '1 day', INTERVAL '1 day')::date AS d
			FROM bookings
			WHERE property_id = $1
			  AND status IN ('confirmed', 'pending')
			  AND check_in < $3 AND check_out > $2
		) AS blocked
		ORDER BY date`, propertyID, from, to)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: blocked dates: %w", err)
	}
	defer rows.Close()

	var dates []time.Time
	for rows.Next() {
		var d time.Time
		if err := rows.Scan(&d); err != nil {
			return nil, fmt.Errorf("prop_repo: blocked scan: %w", err)
		}
		dates = append(dates, d)
	}
	return dates, rows.Err()
}

// GetPricingRules возвращает активные правила ценообразования.
func (r *PropertyRepository) GetPricingRules(ctx context.Context, propertyID string) ([]*models.PricingRule, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT id, property_id, type, modifier_pct, conditions, active, created_at
		FROM pricing_rules
		WHERE property_id = $1 AND active = TRUE
		ORDER BY created_at`, propertyID)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: pricing rules: %w", err)
	}
	defer rows.Close()

	var rules []*models.PricingRule
	for rows.Next() {
		rule := &models.PricingRule{}
		if err := rows.Scan(
			&rule.ID, &rule.PropertyID, &rule.Type, &rule.ModifierPct,
			&rule.Conditions, &rule.Active, &rule.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("prop_repo: pricing scan: %w", err)
		}
		rules = append(rules, rule)
	}
	return rules, rows.Err()
}

// SearchFTS — быстрый полнотекстовый поиск без пагинации (для голосового поиска).
func (r *PropertyRepository) SearchFTS(ctx context.Context, query string, limit int) ([]*models.Property, error) {
	if query == "" {
		return nil, nil
	}

	rows, err := r.pool.QueryRows(ctx, `
		SELECT
			p.id, p.host_id, p.type, p.title, p.slug, p.description,
			p.price_per_night, p.currency, p.capacity, p.bedrooms, p.bathrooms,
			p.area_sqm, p.lat, p.lng, p.city, p.address, p.country,
			p.amenities, p.rules, p.cancellation_policy, p.instant_book,
			p.verification_status, p.status, p.rating, p.review_count,
			p.created_at, p.updated_at, p.translations,
			(SELECT json_agg(pp ORDER BY pp.is_cover DESC, pp.sort_order ASC)
			 FROM property_photos pp
			 WHERE pp.property_id = p.id) AS photos_json
		FROM properties p
		WHERE p.status = 'active'
		  AND to_tsvector('russian', p.title || ' ' || p.description || ' ' || p.city)
		      @@ to_tsquery('russian', regexp_replace($1, '\s+', ':* & ', 'g') || ':*')
		ORDER BY
			ts_rank_cd(to_tsvector('russian', p.title || ' ' || p.description || ' ' || p.city),
			           to_tsquery('russian', regexp_replace($1, '\s+', ':* & ', 'g') || ':*'))
			+ 0.1 * ts_rank_cd(to_tsvector('russian', p.city),
			           to_tsquery('russian', regexp_replace($1, '\s+', ':* & ', 'g') || ':*')) DESC
		LIMIT $2`, query, limit)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: search fts: %w", err)
	}
	defer rows.Close()

	var results []*models.Property
	for rows.Next() {
		p, err := scanPropertyRow(rows)
		if err != nil {
			return nil, fmt.Errorf("prop_repo: search fts scan: %w", err)
		}
		results = append(results, p)
	}
	return results, rows.Err()
}

// SetTranslation сохраняет или обновляет перевод объекта для указанного языка.
// Использует jsonb_set — не затрагивает переводы других языков.
func (r *PropertyRepository) SetTranslation(
	ctx context.Context,
	propertyID, hostID, lang string,
	t models.PropertyTranslation,
) error {
	data, err := json.Marshal(t)
	if err != nil {
		return fmt.Errorf("prop_repo: marshal translation: %w", err)
	}
	tag, err := r.pool.Exec(ctx, `
		UPDATE properties
		SET translations = jsonb_set(COALESCE(translations, '{}'), ARRAY[$1], $2::jsonb),
		    updated_at = NOW()
		WHERE id = $3 AND host_id = $4 AND status != 'deleted'`,
		lang, data, propertyID, hostID,
	)
	if err != nil {
		return fmt.Errorf("prop_repo: set translation: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotOwner
	}
	return nil
}

// ── Helpers ─────────────────────────────────────────────────────────────────

// getOne выполняет SELECT одной строки properties и сканирует результат.
func (r *PropertyRepository) getOne(ctx context.Context, query string, args ...any) (*models.Property, error) {
	rows, err := r.pool.QueryRows(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: query: %w", err)
	}
	defer rows.Close()

	if !rows.Next() {
		if err := rows.Err(); err != nil {
			return nil, fmt.Errorf("prop_repo: scan: %w", err)
		}
		return nil, ErrNotFound
	}
	return scanPropertyRow(rows)
}

// scanPropertyRow сканирует одну строку из запроса properties (с translations + photos_json).
func scanPropertyRow(rows pgx.Rows) (*models.Property, error) {
	p := &models.Property{}
	var photosJSON []byte

	if err := rows.Scan(
		&p.ID, &p.HostID, &p.Type, &p.Title, &p.Slug, &p.Description,
		&p.PricePerNight, &p.Currency, &p.Capacity, &p.Bedrooms, &p.Bathrooms,
		&p.AreaSqm, &p.Lat, &p.Lng, &p.City, &p.Address, &p.Country,
		&p.Amenities, &p.Rules, &p.CancellationPolicy, &p.InstantBook,
		&p.VerificationStatus, &p.Status, &p.Rating, &p.ReviewCount,
		&p.CreatedAt, &p.UpdatedAt, &p.Translations,
		&photosJSON,
	); err != nil {
		return nil, fmt.Errorf("scan property: %w", err)
	}

	if len(photosJSON) > 0 && string(photosJSON) != "null" {
		var photos []models.PropertyPhoto
		if err := json.Unmarshal(photosJSON, &photos); err == nil {
			p.Photos = &photos
		}
	} else {
		empty := []models.PropertyPhoto{}
		p.Photos = &empty
	}

	return p, nil
}

// encodeCursor кодирует курсор в base64.
func encodeCursor(createdAt time.Time, id string) string {
	s := createdAt.UTC().Format(time.RFC3339Nano) + ":" + id
	return base64.StdEncoding.EncodeToString([]byte(s))
}

// ── Archive / Unarchive ──────────────────────────────────────────────────

// Archive мягко архивирует объект (только владелец).
func (r *PropertyRepository) Archive(ctx context.Context, propertyID, hostID string) error {
	tag, err := r.pool.Exec(ctx,
		`UPDATE properties SET archived_at = NOW() WHERE id=$1 AND host_id=$2`,
		propertyID, hostID)
	if err != nil {
		return fmt.Errorf("prop_repo: archive: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotOwner
	}
	return nil
}

// Unarchive восстанавливает объект из архива (только владелец).
func (r *PropertyRepository) Unarchive(ctx context.Context, propertyID, hostID string) error {
	tag, err := r.pool.Exec(ctx,
		`UPDATE properties SET archived_at = NULL WHERE id=$1 AND host_id=$2`,
		propertyID, hostID)
	if err != nil {
		return fmt.Errorf("prop_repo: unarchive: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotOwner
	}
	return nil
}

// ListArchived возвращает архивные объекты хоста.
func (r *PropertyRepository) ListArchived(ctx context.Context, hostID string) ([]*models.Property, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT
			p.id, p.host_id, p.type, p.title, p.slug, p.description,
			p.price_per_night, p.currency, p.capacity, p.bedrooms, p.bathrooms,
			p.area_sqm, p.lat, p.lng, p.city, p.address, p.country,
			p.amenities, p.rules, p.cancellation_policy, p.instant_book,
			p.verification_status, p.status, p.rating, p.review_count,
			p.created_at, p.updated_at, p.translations,
			(SELECT json_agg(pp ORDER BY pp.is_cover DESC, pp.sort_order ASC)
			 FROM property_photos pp
			 WHERE pp.property_id = p.id) AS photos_json
		FROM properties p
		WHERE p.host_id = $1 AND p.archived_at IS NOT NULL
		ORDER BY p.archived_at DESC`, hostID)
	if err != nil {
		return nil, fmt.Errorf("prop_repo: list archived: %w", err)
	}
	defer rows.Close()

	var results []*models.Property
	for rows.Next() {
		p, err := scanPropertyRow(rows)
		if err != nil {
			return nil, fmt.Errorf("prop_repo: list archived scan: %w", err)
		}
		results = append(results, p)
	}
	return results, rows.Err()
}

// decodeCursor декодирует base64-курсор.
func decodeCursor(cursor string) (cursorData, error) {
	b, err := base64.StdEncoding.DecodeString(cursor)
	if err != nil {
		return cursorData{}, err
	}
	parts := strings.SplitN(string(b), ":", 2)
	if len(parts) != 2 {
		return cursorData{}, fmt.Errorf("invalid cursor format")
	}
	t, err := time.Parse(time.RFC3339Nano, parts[0])
	if err != nil {
		return cursorData{}, err
	}
	return cursorData{CreatedAt: t, ID: parts[1]}, nil
}

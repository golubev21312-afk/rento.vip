package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// CollectionRepository — SQL-запросы к таблицам collections и collection_items.
type CollectionRepository struct {
	pool *db.Pool
}

func NewCollectionRepository(pool *db.Pool) *CollectionRepository {
	return &CollectionRepository{pool: pool}
}

// ListByUser возвращает коллекции пользователя с числом элементов.
func (r *CollectionRepository) ListByUser(ctx context.Context, userID string) ([]*models.Collection, error) {
	const q = `
		SELECT c.id, c.user_id, c.name, c.is_public, c.share_token,
		       c.created_at, c.updated_at,
		       COUNT(ci.id) AS item_count
		FROM collections c
		LEFT JOIN collection_items ci ON ci.collection_id = c.id
		WHERE c.user_id=$1
		GROUP BY c.id
		ORDER BY c.created_at DESC`

	rows, err := r.pool.QueryRows(ctx, q, userID)
	if err != nil {
		return nil, fmt.Errorf("coll_repo: list: %w", err)
	}
	defer rows.Close()

	var results []*models.Collection
	for rows.Next() {
		c := &models.Collection{}
		if err := rows.Scan(
			&c.ID, &c.UserID, &c.Name, &c.IsPublic, &c.ShareToken,
			&c.CreatedAt, &c.UpdatedAt, &c.ItemCount,
		); err != nil {
			return nil, fmt.Errorf("coll_repo: list scan: %w", err)
		}
		results = append(results, c)
	}
	return results, rows.Err()
}

// Create создаёт новую коллекцию.
func (r *CollectionRepository) Create(ctx context.Context, c *models.Collection) (*models.Collection, error) {
	const q = `
		INSERT INTO collections (user_id, name, is_public)
		VALUES ($1,$2,$3)
		RETURNING id, share_token, created_at, updated_at`

	err := r.pool.QueryRow(ctx, q, c.UserID, c.Name, c.IsPublic).
		Scan(&c.ID, &c.ShareToken, &c.CreatedAt, &c.UpdatedAt)
	if err != nil {
		return nil, fmt.Errorf("coll_repo: create: %w", err)
	}
	return c, nil
}

// GetByID возвращает коллекцию по ID с проверкой владельца.
func (r *CollectionRepository) GetByID(ctx context.Context, id, userID string) (*models.Collection, error) {
	const q = `
		SELECT id, user_id, name, is_public, share_token, created_at, updated_at
		FROM collections WHERE id=$1 AND user_id=$2`

	c := &models.Collection{}
	err := r.pool.QueryRow(ctx, q, id, userID).Scan(
		&c.ID, &c.UserID, &c.Name, &c.IsPublic, &c.ShareToken, &c.CreatedAt, &c.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("coll_repo: get by id: %w", err)
	}
	return c, nil
}

// GetByShareToken возвращает публичную коллекцию по share_token (с именем владельца).
func (r *CollectionRepository) GetByShareToken(ctx context.Context, token string) (*models.Collection, error) {
	const q = `
		SELECT c.id, c.user_id, c.name, c.is_public, c.share_token, c.created_at, c.updated_at, u.name
		FROM collections c
		JOIN users u ON u.id = c.user_id
		WHERE c.share_token=$1 AND c.is_public=true`

	c := &models.Collection{}
	err := r.pool.QueryRow(ctx, q, token).Scan(
		&c.ID, &c.UserID, &c.Name, &c.IsPublic, &c.ShareToken, &c.CreatedAt, &c.UpdatedAt, &c.OwnerName,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("coll_repo: by token: %w", err)
	}
	return c, nil
}

// Update обновляет название и публичность коллекции.
func (r *CollectionRepository) Update(ctx context.Context, id, userID, name string, isPublic bool) (*models.Collection, error) {
	const q = `
		UPDATE collections SET name=$1, is_public=$2, updated_at=NOW()
		WHERE id=$3 AND user_id=$4
		RETURNING id, user_id, name, is_public, share_token, created_at, updated_at`

	c := &models.Collection{}
	err := r.pool.QueryRow(ctx, q, name, isPublic, id, userID).Scan(
		&c.ID, &c.UserID, &c.Name, &c.IsPublic, &c.ShareToken, &c.CreatedAt, &c.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("coll_repo: update: %w", err)
	}
	return c, nil
}

// Delete удаляет коллекцию (только владелец).
func (r *CollectionRepository) Delete(ctx context.Context, id, userID string) error {
	tag, err := r.pool.Exec(ctx,
		`DELETE FROM collections WHERE id=$1 AND user_id=$2`, id, userID)
	if err != nil {
		return fmt.Errorf("coll_repo: delete: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// AddItem добавляет объект в коллекцию (идемпотентно).
func (r *CollectionRepository) AddItem(ctx context.Context, collectionID, userID, propertyID string) error {
	// Проверяем владение коллекцией
	var ownerID string
	err := r.pool.QueryRow(ctx,
		`SELECT user_id FROM collections WHERE id=$1`, collectionID,
	).Scan(&ownerID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("coll_repo: add item check: %w", err)
	}
	if ownerID != userID {
		return ErrNotOwner
	}

	_, err = r.pool.Exec(ctx, `
		INSERT INTO collection_items (collection_id, property_id, sort_order)
		VALUES ($1,$2,(SELECT COALESCE(MAX(sort_order),0)+1 FROM collection_items WHERE collection_id=$1))
		ON CONFLICT (collection_id, property_id) DO NOTHING`,
		collectionID, propertyID)
	if err != nil {
		return fmt.Errorf("coll_repo: add item: %w", err)
	}
	return nil
}

// RemoveItem удаляет объект из коллекции.
func (r *CollectionRepository) RemoveItem(ctx context.Context, collectionID, userID, propertyID string) error {
	// Проверяем владение коллекцией
	var ownerID string
	err := r.pool.QueryRow(ctx,
		`SELECT user_id FROM collections WHERE id=$1`, collectionID,
	).Scan(&ownerID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("coll_repo: remove item check: %w", err)
	}
	if ownerID != userID {
		return ErrNotOwner
	}

	_, err = r.pool.Exec(ctx,
		`DELETE FROM collection_items WHERE collection_id=$1 AND property_id=$2`,
		collectionID, propertyID)
	return err
}

// ListPublic возвращает публичные коллекции всех пользователей (кроме текущего), с числом элементов и именем владельца.
func (r *CollectionRepository) ListPublic(ctx context.Context, excludeUserID string, limit, offset int) ([]*models.Collection, error) {
	const q = `
		SELECT c.id, c.user_id, c.name, c.is_public, c.share_token,
		       c.created_at, c.updated_at,
		       COUNT(ci.id) AS item_count,
		       u.name AS owner_name
		FROM collections c
		LEFT JOIN collection_items ci ON ci.collection_id = c.id
		JOIN users u ON u.id = c.user_id
		WHERE c.is_public = true AND ($1::uuid IS NULL OR c.user_id != $1::uuid)
		GROUP BY c.id, u.name
		ORDER BY c.created_at DESC
		LIMIT $2 OFFSET $3`

	// Передаём nil если нет userID (анонимный пользователь), иначе uuid
	var excludeArg interface{}
	if excludeUserID != "" {
		excludeArg = excludeUserID
	}
	rows, err := r.pool.QueryRows(ctx, q, excludeArg, limit, offset)
	if err != nil {
		return nil, fmt.Errorf("coll_repo: list public: %w", err)
	}
	defer rows.Close()

	var results []*models.Collection
	for rows.Next() {
		c := &models.Collection{}
		if err := rows.Scan(
			&c.ID, &c.UserID, &c.Name, &c.IsPublic, &c.ShareToken,
			&c.CreatedAt, &c.UpdatedAt, &c.ItemCount, &c.OwnerName,
		); err != nil {
			return nil, fmt.Errorf("coll_repo: list public scan: %w", err)
		}
		results = append(results, c)
	}
	return results, rows.Err()
}

// RemoveFromAllCollections удаляет объект из всех коллекций пользователя.
func (r *CollectionRepository) RemoveFromAllCollections(ctx context.Context, userID, propertyID string) error {
	_, err := r.pool.Exec(ctx, `
		DELETE FROM collection_items ci
		USING collections c
		WHERE ci.collection_id = c.id
		  AND c.user_id = $1
		  AND ci.property_id = $2`,
		userID, propertyID)
	if err != nil {
		return fmt.Errorf("coll_repo: remove from all: %w", err)
	}
	return nil
}

// GetCollectionIDsForProperty возвращает id коллекций пользователя, содержащих данный объект.
func (r *CollectionRepository) GetCollectionIDsForProperty(ctx context.Context, userID, propertyID string) ([]string, error) {
	const q = `
		SELECT ci.collection_id
		FROM collection_items ci
		JOIN collections c ON c.id = ci.collection_id
		WHERE c.user_id = $1 AND ci.property_id = $2`

	rows, err := r.pool.QueryRows(ctx, q, userID, propertyID)
	if err != nil {
		return nil, fmt.Errorf("coll_repo: colls for property: %w", err)
	}
	defer rows.Close()

	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

// GetAllSavedPropertyIDs возвращает все property_id сохранённые пользователем во всех коллекциях.
func (r *CollectionRepository) GetAllSavedPropertyIDs(ctx context.Context, userID string) ([]string, error) {
	const q = `
		SELECT DISTINCT ci.property_id
		FROM collection_items ci
		JOIN collections c ON c.id = ci.collection_id
		WHERE c.user_id = $1`

	rows, err := r.pool.QueryRows(ctx, q, userID)
	if err != nil {
		return nil, fmt.Errorf("coll_repo: saved ids: %w", err)
	}
	defer rows.Close()

	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("coll_repo: saved ids scan: %w", err)
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

// GetItemsWithProperties возвращает объекты в коллекции в порядке sort_order.
func (r *CollectionRepository) GetItemsWithProperties(ctx context.Context, collectionID string) ([]*models.Property, error) {
	const q = `
		SELECT
			p.id, p.host_id, p.type, p.title, p.slug, p.description,
			p.price_per_night, p.currency, p.capacity, p.bedrooms, p.bathrooms,
			p.area_sqm, p.lat, p.lng, p.city, p.address, p.country,
			p.amenities, p.rules, p.cancellation_policy, p.instant_book,
			p.verification_status, p.status, p.rating, p.review_count,
			p.created_at, p.updated_at, p.translations,
			(SELECT json_agg(pp ORDER BY pp.is_cover DESC, pp.sort_order ASC)
			 FROM property_photos pp WHERE pp.property_id = p.id) AS photos_json
		FROM properties p
		JOIN collection_items ci ON ci.property_id = p.id
		WHERE ci.collection_id=$1
		ORDER BY ci.sort_order ASC`

	rows, err := r.pool.QueryRows(ctx, q, collectionID)
	if err != nil {
		return nil, fmt.Errorf("coll_repo: items: %w", err)
	}
	defer rows.Close()

	var results []*models.Property
	for rows.Next() {
		p, err := scanPropertyRow(rows)
		if err != nil {
			return nil, fmt.Errorf("coll_repo: items scan: %w", err)
		}
		results = append(results, p)
	}
	return results, rows.Err()
}

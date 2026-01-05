package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// TourRepository — параметризованные SQL-запросы к таблице virtual_tours.
type TourRepository struct {
	pool *db.Pool
}

func NewTourRepository(pool *db.Pool) *TourRepository {
	return &TourRepository{pool: pool}
}

// GetByPropertyID возвращает тур объекта или nil.
func (r *TourRepository) GetByPropertyID(ctx context.Context, propertyID string) (*models.VirtualTour, error) {
	t := &models.VirtualTour{}
	err := r.pool.QueryRow(ctx, `
		SELECT id, property_id, photo_url, hotspots, enabled, created_at, updated_at
		FROM virtual_tours
		WHERE property_id = $1`, propertyID).Scan(
		&t.ID, &t.PropertyID, &t.PhotoURL, &t.Hotspots, &t.Enabled, &t.CreatedAt, &t.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("tour_repo: get: %w", err)
	}
	return t, nil
}

// Upsert создаёт или обновляет тур объекта.
func (r *TourRepository) Upsert(ctx context.Context, propertyID, photoURL string) (*models.VirtualTour, error) {
	t := &models.VirtualTour{}
	err := r.pool.QueryRow(ctx, `
		INSERT INTO virtual_tours (property_id, photo_url, hotspots, enabled)
		VALUES ($1, $2, '[]'::jsonb, true)
		ON CONFLICT (property_id) DO UPDATE
			SET photo_url = EXCLUDED.photo_url, updated_at = NOW()
		RETURNING id, property_id, photo_url, hotspots, enabled, created_at, updated_at`,
		propertyID, photoURL,
	).Scan(
		&t.ID, &t.PropertyID, &t.PhotoURL, &t.Hotspots, &t.Enabled, &t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("tour_repo: upsert: %w", err)
	}
	return t, nil
}

// UpdateHotspots обновляет JSON hotspots тура.
func (r *TourRepository) UpdateHotspots(ctx context.Context, propertyID string, hotspots []byte) (*models.VirtualTour, error) {
	t := &models.VirtualTour{}
	err := r.pool.QueryRow(ctx, `
		UPDATE virtual_tours
		SET hotspots = $1::jsonb, updated_at = NOW()
		WHERE property_id = $2
		RETURNING id, property_id, photo_url, hotspots, enabled, created_at, updated_at`,
		hotspots, propertyID,
	).Scan(
		&t.ID, &t.PropertyID, &t.PhotoURL, &t.Hotspots, &t.Enabled, &t.CreatedAt, &t.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("tour_repo: update hotspots: %w", err)
	}
	return t, nil
}

// Toggle включает/выключает тур.
func (r *TourRepository) Toggle(ctx context.Context, propertyID string, enabled bool) (*models.VirtualTour, error) {
	t := &models.VirtualTour{}
	err := r.pool.QueryRow(ctx, `
		UPDATE virtual_tours
		SET enabled = $1, updated_at = NOW()
		WHERE property_id = $2
		RETURNING id, property_id, photo_url, hotspots, enabled, created_at, updated_at`,
		enabled, propertyID,
	).Scan(
		&t.ID, &t.PropertyID, &t.PhotoURL, &t.Hotspots, &t.Enabled, &t.CreatedAt, &t.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("tour_repo: toggle: %w", err)
	}
	return t, nil
}

// Delete удаляет тур объекта.
func (r *TourRepository) Delete(ctx context.Context, propertyID string) error {
	tag, err := r.pool.Exec(ctx,
		`DELETE FROM virtual_tours WHERE property_id = $1`, propertyID)
	if err != nil {
		return fmt.Errorf("tour_repo: delete: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

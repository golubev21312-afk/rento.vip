package repository

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// PromoRepository — CRUD промокодов хоста.
type PromoRepository struct {
	pool *db.Pool
}

func NewPromoRepository(pool *db.Pool) *PromoRepository {
	return &PromoRepository{pool: pool}
}

// PromoStats — статистика использования промокода.
type PromoStats struct {
	Uses          int     `json:"uses"`
	DiscountTotal float64 `json:"discount_total"`
}

// Create создаёт промокод.
func (r *PromoRepository) Create(ctx context.Context, p *models.PromoCode) (*models.PromoCode, error) {
	const q = `
		INSERT INTO promo_codes (host_id, property_id, code, type, value,
		                         max_uses, valid_from, valid_until, min_nights)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
		RETURNING id, uses_count, created_at`

	err := r.pool.QueryRow(ctx, q,
		p.HostID, p.PropertyID, p.Code, p.Type, p.Value,
		p.MaxUses, p.ValidFrom, p.ValidUntil, p.MinNights,
	).Scan(&p.ID, &p.UsesCount, &p.CreatedAt)
	if err != nil {
		return nil, fmt.Errorf("promo_repo: create: %w", err)
	}
	return p, nil
}

// ListByHost возвращает промокоды хоста.
func (r *PromoRepository) ListByHost(ctx context.Context, hostID string) ([]*models.PromoCode, error) {
	const q = `
		SELECT id, host_id, property_id, code, type, value,
		       max_uses, uses_count, valid_from, valid_until, min_nights, created_at
		FROM promo_codes
		WHERE host_id=$1
		ORDER BY created_at DESC`

	rows, err := r.pool.QueryRows(ctx, q, hostID)
	if err != nil {
		return nil, fmt.Errorf("promo_repo: list: %w", err)
	}
	defer rows.Close()

	var results []*models.PromoCode
	for rows.Next() {
		p := &models.PromoCode{}
		if err := rows.Scan(
			&p.ID, &p.HostID, &p.PropertyID, &p.Code, &p.Type, &p.Value,
			&p.MaxUses, &p.UsesCount, &p.ValidFrom, &p.ValidUntil, &p.MinNights, &p.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("promo_repo: list scan: %w", err)
		}
		results = append(results, p)
	}
	return results, rows.Err()
}

// GetStats возвращает статистику использования промокода.
func (r *PromoRepository) GetStats(ctx context.Context, promoCode, hostID string) (*PromoStats, error) {
	const q = `
		SELECT COUNT(*), COALESCE(SUM(discount_amount),0)
		FROM bookings
		WHERE promo_code=$1 AND host_id=$2 AND status NOT IN ('cancelled','rejected','auto_rejected')`

	stats := &PromoStats{}
	err := r.pool.QueryRow(ctx, q, promoCode, hostID).Scan(&stats.Uses, &stats.DiscountTotal)
	if err != nil {
		return nil, fmt.Errorf("promo_repo: stats: %w", err)
	}
	return stats, nil
}

// Delete удаляет промокод (только создатель).
func (r *PromoRepository) Delete(ctx context.Context, id, hostID string) error {
	tag, err := r.pool.Exec(ctx,
		`DELETE FROM promo_codes WHERE id=$1 AND host_id=$2`, id, hostID)
	if err != nil {
		return fmt.Errorf("promo_repo: delete: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// GetByCode ищет промокод по коду (для валидации).
func (r *PromoRepository) GetByCode(ctx context.Context, code string) (*models.PromoCode, error) {
	const q = `
		SELECT id, host_id, property_id, code, type, value,
		       max_uses, uses_count, valid_from, valid_until, min_nights, created_at
		FROM promo_codes
		WHERE code=UPPER($1) AND valid_from <= NOW() AND valid_until >= NOW()`

	p := &models.PromoCode{}
	err := r.pool.QueryRow(ctx, q, code).Scan(
		&p.ID, &p.HostID, &p.PropertyID, &p.Code, &p.Type, &p.Value,
		&p.MaxUses, &p.UsesCount, &p.ValidFrom, &p.ValidUntil, &p.MinNights, &p.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("promo_repo: by code: %w", err)
	}
	return p, nil
}

// IsExpired проверяет, истёк ли промокод.
func IsExpired(p *models.PromoCode) bool {
	return p.ValidUntil.Before(time.Now())
}

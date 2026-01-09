package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// PricingRepository — параметризованные SQL-запросы к таблице pricing_rules.
type PricingRepository struct {
	pool *db.Pool
}

func NewPricingRepository(pool *db.Pool) *PricingRepository {
	return &PricingRepository{pool: pool}
}

// Create создаёт новое правило ценообразования.
func (r *PricingRepository) Create(ctx context.Context, rule *models.PricingRule) (*models.PricingRule, error) {
	out := &models.PricingRule{}
	err := r.pool.QueryRow(ctx, `
		INSERT INTO pricing_rules (property_id, type, modifier_pct, conditions, active)
		VALUES ($1, $2, $3, $4::jsonb, true)
		RETURNING id, property_id, type, modifier_pct, conditions, active, created_at`,
		rule.PropertyID, rule.Type, rule.ModifierPct, rule.Conditions,
	).Scan(
		&out.ID, &out.PropertyID, &out.Type, &out.ModifierPct,
		&out.Conditions, &out.Active, &out.CreatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("pricing_repo: create: %w", err)
	}
	return out, nil
}

// ListByProperty возвращает все правила для объекта (включая неактивные).
func (r *PricingRepository) ListByProperty(ctx context.Context, propertyID string) ([]*models.PricingRule, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT id, property_id, type, modifier_pct, conditions, active, created_at
		FROM pricing_rules
		WHERE property_id = $1
		ORDER BY created_at`, propertyID)
	if err != nil {
		return nil, fmt.Errorf("pricing_repo: list: %w", err)
	}
	defer rows.Close()

	var rules []*models.PricingRule
	for rows.Next() {
		rule := &models.PricingRule{}
		if err := rows.Scan(
			&rule.ID, &rule.PropertyID, &rule.Type, &rule.ModifierPct,
			&rule.Conditions, &rule.Active, &rule.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("pricing_repo: list scan: %w", err)
		}
		rules = append(rules, rule)
	}
	return rules, rows.Err()
}

// Delete удаляет правило. Проверяет ownership через JOIN с properties.
func (r *PricingRepository) Delete(ctx context.Context, id, hostID string) error {
	tag, err := r.pool.Exec(ctx, `
		DELETE FROM pricing_rules pr
		USING properties p
		WHERE pr.property_id = p.id
		  AND pr.id = $1
		  AND p.host_id = $2`, id, hostID)
	if err != nil {
		return fmt.Errorf("pricing_repo: delete: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotOwner
	}
	return nil
}

// GetByID возвращает правило по ID.
func (r *PricingRepository) GetByID(ctx context.Context, id string) (*models.PricingRule, error) {
	rule := &models.PricingRule{}
	err := r.pool.QueryRow(ctx, `
		SELECT id, property_id, type, modifier_pct, conditions, active, created_at
		FROM pricing_rules
		WHERE id = $1`, id).Scan(
		&rule.ID, &rule.PropertyID, &rule.Type, &rule.ModifierPct,
		&rule.Conditions, &rule.Active, &rule.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("pricing_repo: get: %w", err)
	}
	return rule, nil
}

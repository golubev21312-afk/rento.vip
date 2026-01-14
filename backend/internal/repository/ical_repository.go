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

// ICalRepository — SQL-запросы для управления ical_syncs.
type ICalRepository struct {
	pool *db.Pool
}

func NewICalRepository(pool *db.Pool) *ICalRepository {
	return &ICalRepository{pool: pool}
}

// CreateSync создаёт новую синхронизацию.
func (r *ICalRepository) CreateSync(ctx context.Context, sync *models.ICalSync) (*models.ICalSync, error) {
	out := &models.ICalSync{}
	err := r.pool.QueryRow(ctx, `
		INSERT INTO ical_syncs (property_id, name, url, sync_interval_hours, enabled)
		VALUES ($1, $2, $3, $4, true)
		RETURNING id, property_id, name, url, last_synced_at, sync_interval_hours, enabled, created_at`,
		sync.PropertyID, sync.Name, sync.URL, sync.SyncIntervalHours,
	).Scan(
		&out.ID, &out.PropertyID, &out.Name, &out.URL,
		&out.LastSyncedAt, &out.SyncIntervalHours, &out.Enabled, &out.CreatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("ical_repo: create: %w", err)
	}
	return out, nil
}

// ListSyncs возвращает синхронизации объекта.
func (r *ICalRepository) ListSyncs(ctx context.Context, propertyID string) ([]*models.ICalSync, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT id, property_id, name, url, last_synced_at, sync_interval_hours, enabled, created_at
		FROM ical_syncs
		WHERE property_id = $1
		ORDER BY created_at`, propertyID)
	if err != nil {
		return nil, fmt.Errorf("ical_repo: list: %w", err)
	}
	defer rows.Close()

	var syncs []*models.ICalSync
	for rows.Next() {
		s := &models.ICalSync{}
		if err := rows.Scan(
			&s.ID, &s.PropertyID, &s.Name, &s.URL,
			&s.LastSyncedAt, &s.SyncIntervalHours, &s.Enabled, &s.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("ical_repo: list scan: %w", err)
		}
		syncs = append(syncs, s)
	}
	return syncs, rows.Err()
}

// GetByID возвращает синхронизацию по ID.
func (r *ICalRepository) GetByID(ctx context.Context, id string) (*models.ICalSync, error) {
	s := &models.ICalSync{}
	err := r.pool.QueryRow(ctx, `
		SELECT id, property_id, name, url, last_synced_at, sync_interval_hours, enabled, created_at
		FROM ical_syncs
		WHERE id = $1`, id).Scan(
		&s.ID, &s.PropertyID, &s.Name, &s.URL,
		&s.LastSyncedAt, &s.SyncIntervalHours, &s.Enabled, &s.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("ical_repo: get: %w", err)
	}
	return s, nil
}

// UpdateLastSynced обновляет время последней синхронизации.
func (r *ICalRepository) UpdateLastSynced(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE ical_syncs SET last_synced_at = NOW() WHERE id = $1`, id)
	return err
}

// DeleteSync удаляет синхронизацию с проверкой ownership через JOIN.
func (r *ICalRepository) DeleteSync(ctx context.Context, id, hostID string) error {
	tag, err := r.pool.Exec(ctx, `
		DELETE FROM ical_syncs s
		USING properties p
		WHERE s.property_id = p.id
		  AND s.id = $1
		  AND p.host_id = $2`, id, hostID)
	if err != nil {
		return fmt.Errorf("ical_repo: delete: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotOwner
	}
	return nil
}

// GetDueSyncs возвращает синхронизации, которые нужно запустить.
func (r *ICalRepository) GetDueSyncs(ctx context.Context) ([]*models.ICalSync, error) {
	rows, err := r.pool.QueryRows(ctx, `
		SELECT id, property_id, name, url, last_synced_at, sync_interval_hours, enabled, created_at
		FROM ical_syncs
		WHERE enabled = true
		  AND (last_synced_at IS NULL
		       OR last_synced_at < NOW() - (sync_interval_hours || ' hours')::interval)`)
	if err != nil {
		return nil, fmt.Errorf("ical_repo: due syncs: %w", err)
	}
	defer rows.Close()

	var syncs []*models.ICalSync
	for rows.Next() {
		s := &models.ICalSync{}
		if err := rows.Scan(
			&s.ID, &s.PropertyID, &s.Name, &s.URL,
			&s.LastSyncedAt, &s.SyncIntervalHours, &s.Enabled, &s.CreatedAt,
		); err != nil {
			return nil, fmt.Errorf("ical_repo: due syncs scan: %w", err)
		}
		syncs = append(syncs, s)
	}
	return syncs, rows.Err()
}

// BlockDatesFromICal вставляет заблокированные даты из iCal (идемпотентно).
// Использует транзакцию + pgx.Batch для batch-вставки.
func (r *ICalRepository) BlockDatesFromICal(ctx context.Context, propertyID string, dates []time.Time) error {
	if len(dates) == 0 {
		return nil
	}

	return r.pool.WithTx(ctx, func(tx pgx.Tx) error {
		batch := &pgx.Batch{}
		for _, d := range dates {
			batch.Queue(`
				INSERT INTO property_availability (property_id, date, is_blocked, source)
				VALUES ($1, $2, true, 'ical')
				ON CONFLICT (property_id, date) DO UPDATE
					SET is_blocked = true, source = 'ical'
				WHERE property_availability.source = 'ical' OR property_availability.source = 'manual'`,
				propertyID, d.Format("2006-01-02"),
			)
		}

		results := tx.SendBatch(ctx, batch)
		defer results.Close()

		for range dates {
			if _, err := results.Exec(); err != nil {
				return fmt.Errorf("ical_repo: block dates: %w", err)
			}
		}
		return nil
	})
}

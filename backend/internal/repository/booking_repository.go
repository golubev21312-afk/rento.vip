package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// Ошибки бронирований.
var ErrDateConflict = errors.New("даты уже заняты")

// BookingRepository — параметризованные SQL-запросы к таблице bookings.
type BookingRepository struct {
	pool *db.Pool
}

func NewBookingRepository(pool *db.Pool) *BookingRepository {
	return &BookingRepository{pool: pool}
}

// Create вставляет бронирование. Возвращает ErrDateConflict при пересечении дат (EXCLUDE gist).
func (r *BookingRepository) Create(ctx context.Context, b *models.Booking) (*models.Booking, error) {
	const q = `
		INSERT INTO bookings (property_id, guest_id, host_id, check_in, check_out,
		                      guests_count, base_price, discount_amount, total_price,
		                      currency, promo_code, status)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
		RETURNING id, created_at, updated_at`

	err := r.pool.QueryRow(ctx, q,
		b.PropertyID, b.GuestID, b.HostID, b.CheckIn, b.CheckOut,
		b.GuestsCount, b.BasePrice, b.DiscountAmount, b.TotalPrice,
		b.Currency, b.PromoCode, b.Status,
	).Scan(&b.ID, &b.CreatedAt, &b.UpdatedAt)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23P01" {
			return nil, ErrDateConflict
		}
		return nil, fmt.Errorf("booking_repo: create: %w", err)
	}
	return b, nil
}

// GetByID возвращает бронирование по ID.
func (r *BookingRepository) GetByID(ctx context.Context, id string) (*models.Booking, error) {
	const q = `
		SELECT id, property_id, guest_id, host_id, check_in, check_out,
		       guests_count, base_price, discount_amount, total_price,
		       currency, promo_code, status, cancellation_reason,
		       archived_at, created_at, updated_at
		FROM bookings
		WHERE id = $1`

	b := &models.Booking{}
	err := r.pool.QueryRow(ctx, q, id).Scan(
		&b.ID, &b.PropertyID, &b.GuestID, &b.HostID, &b.CheckIn, &b.CheckOut,
		&b.GuestsCount, &b.BasePrice, &b.DiscountAmount, &b.TotalPrice,
		&b.Currency, &b.PromoCode, &b.Status, &b.CancellationReason,
		&b.ArchivedAt, &b.CreatedAt, &b.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("booking_repo: get_by_id: %w", err)
	}
	return b, nil
}

// ListByGuest возвращает бронирования гостя с cursor-пагинацией.
func (r *BookingRepository) ListByGuest(ctx context.Context, guestID, cursor string, limit int) ([]*models.Booking, string, error) {
	if limit <= 0 || limit > 50 {
		limit = 20
	}
	var args []any
	q := `
		SELECT id, property_id, guest_id, host_id, check_in, check_out,
		       guests_count, base_price, discount_amount, total_price,
		       currency, promo_code, status, cancellation_reason,
		       archived_at, created_at, updated_at
		FROM bookings
		WHERE guest_id = $1 AND archived_at IS NULL`
	args = append(args, guestID)

	if cursor != "" {
		cd, err := decodeCursor(cursor)
		if err == nil {
			q += fmt.Sprintf(" AND (created_at, id) < ($%d, $%d)", len(args)+1, len(args)+2)
			args = append(args, cd.CreatedAt, cd.ID)
		}
	}
	q += fmt.Sprintf(" ORDER BY created_at DESC, id DESC LIMIT $%d", len(args)+1)
	args = append(args, limit+1)

	rows, err := r.pool.Query(ctx, q, args...)
	if err != nil {
		return nil, "", fmt.Errorf("booking_repo: list_by_guest: %w", err)
	}
	defer rows.Close()

	return scanBookingRowsPgx(rows, limit)
}

// ListByHost возвращает бронирования хоста с cursor-пагинацией.
func (r *BookingRepository) ListByHost(ctx context.Context, hostID, cursor string, limit int) ([]*models.Booking, string, error) {
	if limit <= 0 || limit > 50 {
		limit = 20
	}
	var args []any
	q := `
		SELECT id, property_id, guest_id, host_id, check_in, check_out,
		       guests_count, base_price, discount_amount, total_price,
		       currency, promo_code, status, cancellation_reason,
		       archived_at, created_at, updated_at
		FROM bookings
		WHERE host_id = $1 AND archived_at IS NULL`
	args = append(args, hostID)

	if cursor != "" {
		cd, err := decodeCursor(cursor)
		if err == nil {
			q += fmt.Sprintf(" AND (created_at, id) < ($%d, $%d)", len(args)+1, len(args)+2)
			args = append(args, cd.CreatedAt, cd.ID)
		}
	}
	q += fmt.Sprintf(" ORDER BY created_at DESC, id DESC LIMIT $%d", len(args)+1)
	args = append(args, limit+1)

	rows, err := r.pool.Query(ctx, q, args...)
	if err != nil {
		return nil, "", fmt.Errorf("booking_repo: list_by_host: %w", err)
	}
	defer rows.Close()

	return scanBookingRowsPgx(rows, limit)
}

// UpdateStatus обновляет статус и причину отмены.
func (r *BookingRepository) UpdateStatus(ctx context.Context, id string, status models.BookingStatus, reason *string) error {
	const q = `
		UPDATE bookings
		SET status = $2, cancellation_reason = $3, updated_at = NOW()
		WHERE id = $1`
	_, err := r.pool.Exec(ctx, q, id, status, reason)
	if err != nil {
		return fmt.Errorf("booking_repo: update_status: %w", err)
	}
	return nil
}

// GetPendingExpired возвращает pending-бронирования старше 24 часов.
func (r *BookingRepository) GetPendingExpired(ctx context.Context) ([]*models.Booking, error) {
	const q = `
		SELECT id, property_id, guest_id, host_id, check_in, check_out,
		       guests_count, base_price, discount_amount, total_price,
		       currency, promo_code, status, cancellation_reason,
		       archived_at, created_at, updated_at
		FROM bookings
		WHERE status = 'pending' AND created_at < NOW() - INTERVAL '24 hours'`

	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("booking_repo: get_pending_expired: %w", err)
	}
	defer rows.Close()

	var result []*models.Booking
	for rows.Next() {
		b := &models.Booking{}
		if err := rows.Scan(
			&b.ID, &b.PropertyID, &b.GuestID, &b.HostID, &b.CheckIn, &b.CheckOut,
			&b.GuestsCount, &b.BasePrice, &b.DiscountAmount, &b.TotalPrice,
			&b.Currency, &b.PromoCode, &b.Status, &b.CancellationReason,
			&b.ArchivedAt, &b.CreatedAt, &b.UpdatedAt,
		); err != nil {
			return nil, err
		}
		result = append(result, b)
	}
	return result, rows.Err()
}

// GetConfirmedExpired возвращает confirmed-брони, у которых check_out уже прошёл.
func (r *BookingRepository) GetConfirmedExpired(ctx context.Context) ([]*models.Booking, error) {
	const q = `
		SELECT id, property_id, guest_id, host_id, check_in, check_out,
		       guests_count, base_price, discount_amount, total_price,
		       currency, promo_code, status, cancellation_reason,
		       archived_at, created_at, updated_at
		FROM bookings
		WHERE status = 'confirmed' AND check_out < NOW()`

	rows, err := r.pool.Query(ctx, q)
	if err != nil {
		return nil, fmt.Errorf("booking_repo: get_confirmed_expired: %w", err)
	}
	defer rows.Close()

	var result []*models.Booking
	for rows.Next() {
		b := &models.Booking{}
		if err := rows.Scan(
			&b.ID, &b.PropertyID, &b.GuestID, &b.HostID, &b.CheckIn, &b.CheckOut,
			&b.GuestsCount, &b.BasePrice, &b.DiscountAmount, &b.TotalPrice,
			&b.Currency, &b.PromoCode, &b.Status, &b.CancellationReason,
			&b.ArchivedAt, &b.CreatedAt, &b.UpdatedAt,
		); err != nil {
			return nil, err
		}
		result = append(result, b)
	}
	return result, rows.Err()
}

// Archive переводит бронирование в архив (только completed/cancelled/rejected).
func (r *BookingRepository) Archive(ctx context.Context, id, userID string) error {
	const q = `
		UPDATE bookings
		SET archived_at = NOW(), updated_at = NOW()
		WHERE id = $1
		  AND (guest_id = $2 OR host_id = $2)
		  AND archived_at IS NULL
		  AND status IN ('completed', 'cancelled', 'rejected', 'auto_rejected')`
	tag, err := r.pool.Exec(ctx, q, id, userID)
	if err != nil {
		return fmt.Errorf("booking_repo: archive: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

// ListArchivedByGuest возвращает архивированные бронирования гостя.
func (r *BookingRepository) ListArchivedByGuest(ctx context.Context, guestID string, limit int) ([]*models.Booking, error) {
	if limit <= 0 || limit > 50 {
		limit = 50
	}
	const q = `
		SELECT id, property_id, guest_id, host_id, check_in, check_out,
		       guests_count, base_price, discount_amount, total_price,
		       currency, promo_code, status, cancellation_reason,
		       archived_at, created_at, updated_at
		FROM bookings
		WHERE guest_id = $1 AND archived_at IS NOT NULL
		ORDER BY archived_at DESC LIMIT $2`

	rows, err := r.pool.Query(ctx, q, guestID, limit)
	if err != nil {
		return nil, fmt.Errorf("booking_repo: list_archived_guest: %w", err)
	}
	defer rows.Close()

	var result []*models.Booking
	for rows.Next() {
		b := &models.Booking{}
		if err := rows.Scan(
			&b.ID, &b.PropertyID, &b.GuestID, &b.HostID, &b.CheckIn, &b.CheckOut,
			&b.GuestsCount, &b.BasePrice, &b.DiscountAmount, &b.TotalPrice,
			&b.Currency, &b.PromoCode, &b.Status, &b.CancellationReason,
			&b.ArchivedAt, &b.CreatedAt, &b.UpdatedAt,
		); err != nil {
			return nil, err
		}
		result = append(result, b)
	}
	return result, rows.Err()
}

// ListArchivedByHost возвращает архивированные бронирования хоста.
func (r *BookingRepository) ListArchivedByHost(ctx context.Context, hostID string, limit int) ([]*models.Booking, error) {
	if limit <= 0 || limit > 50 {
		limit = 50
	}
	const q = `
		SELECT id, property_id, guest_id, host_id, check_in, check_out,
		       guests_count, base_price, discount_amount, total_price,
		       currency, promo_code, status, cancellation_reason,
		       archived_at, created_at, updated_at
		FROM bookings
		WHERE host_id = $1 AND archived_at IS NOT NULL
		ORDER BY archived_at DESC LIMIT $2`

	rows, err := r.pool.Query(ctx, q, hostID, limit)
	if err != nil {
		return nil, fmt.Errorf("booking_repo: list_archived_host: %w", err)
	}
	defer rows.Close()

	var result []*models.Booking
	for rows.Next() {
		b := &models.Booking{}
		if err := rows.Scan(
			&b.ID, &b.PropertyID, &b.GuestID, &b.HostID, &b.CheckIn, &b.CheckOut,
			&b.GuestsCount, &b.BasePrice, &b.DiscountAmount, &b.TotalPrice,
			&b.Currency, &b.PromoCode, &b.Status, &b.CancellationReason,
			&b.ArchivedAt, &b.CreatedAt, &b.UpdatedAt,
		); err != nil {
			return nil, err
		}
		result = append(result, b)
	}
	return result, rows.Err()
}

// GetPromoCode возвращает активный промокод.
func (r *BookingRepository) GetPromoCode(ctx context.Context, code string) (*models.PromoCode, error) {
	const q = `
		SELECT id, host_id, property_id, code, type, value, max_uses, uses_count,
		       valid_from, valid_until, min_nights, created_at
		FROM promo_codes
		WHERE code = $1 AND valid_from <= NOW() AND valid_until >= NOW()`

	p := &models.PromoCode{}
	err := r.pool.QueryRow(ctx, q, code).Scan(
		&p.ID, &p.HostID, &p.PropertyID, &p.Code, &p.Type, &p.Value,
		&p.MaxUses, &p.UsesCount, &p.ValidFrom, &p.ValidUntil, &p.MinNights, &p.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("booking_repo: get_promo: %w", err)
	}
	return p, nil
}

// IncrementPromoUses увеличивает счётчик использований промокода.
func (r *BookingRepository) IncrementPromoUses(ctx context.Context, code string) error {
	_, err := r.pool.Exec(ctx, `UPDATE promo_codes SET uses_count = uses_count + 1 WHERE code = $1`, code)
	return err
}

// ── вспомогательные ─────────────────────────────────────────────────────────

func scanBookingRowsPgx(rows pgx.Rows, limit int) ([]*models.Booking, string, error) {
	var bookings []*models.Booking
	for rows.Next() {
		b := &models.Booking{}
		if err := rows.Scan(
			&b.ID, &b.PropertyID, &b.GuestID, &b.HostID, &b.CheckIn, &b.CheckOut,
			&b.GuestsCount, &b.BasePrice, &b.DiscountAmount, &b.TotalPrice,
			&b.Currency, &b.PromoCode, &b.Status, &b.CancellationReason,
			&b.ArchivedAt, &b.CreatedAt, &b.UpdatedAt,
		); err != nil {
			return nil, "", err
		}
		bookings = append(bookings, b)
	}
	if err := rows.Err(); err != nil {
		return nil, "", err
	}

	var nextCursor string
	if len(bookings) > limit {
		bookings = bookings[:limit]
		last := bookings[len(bookings)-1]
		nextCursor = encodeCursor(last.CreatedAt, last.ID)
	}
	return bookings, nextCursor, nil
}

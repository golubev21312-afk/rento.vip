package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// Ошибки репозитория отзывов.
var (
	ErrReviewExists        = errors.New("отзыв для этой брони уже оставлен")
	ErrBookingNotCompleted = errors.New("бронирование не завершено")
	ErrReviewNotHost       = errors.New("только хозяин объекта может ответить на отзыв")
	ErrUnauthorized        = errors.New("нет прав")
)

// ReviewRepository — SQL-запросы к таблице reviews.
type ReviewRepository struct {
	pool *db.Pool
}

func NewReviewRepository(pool *db.Pool) *ReviewRepository {
	return &ReviewRepository{pool: pool}
}

// Create вставляет отзыв.
func (r *ReviewRepository) Create(ctx context.Context, rev *models.Review) (*models.Review, error) {
	const q = `
		INSERT INTO reviews (booking_id, guest_id, property_id, rating,
		                     cleanliness, location_score, value_score, body)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
		RETURNING id, created_at`

	err := r.pool.QueryRow(ctx, q,
		rev.BookingID, rev.GuestID, rev.PropertyID, rev.Rating,
		rev.Cleanliness, rev.LocationScore, rev.ValueScore, rev.Body,
	).Scan(&rev.ID, &rev.CreatedAt)
	if err != nil {
		return nil, fmt.Errorf("review_repo: create: %w", err)
	}
	return rev, nil
}

// GetByBooking возвращает отзыв для конкретного бронирования (или nil).
func (r *ReviewRepository) GetByBooking(ctx context.Context, bookingID string) (*models.Review, error) {
	const q = `
		SELECT id, booking_id, guest_id, property_id, rating,
		       cleanliness, location_score, value_score, body,
		       host_reply, replied_at, created_at
		FROM reviews WHERE booking_id=$1`

	rev := &models.Review{}
	err := r.pool.QueryRow(ctx, q, bookingID).Scan(
		&rev.ID, &rev.BookingID, &rev.GuestID, &rev.PropertyID, &rev.Rating,
		&rev.Cleanliness, &rev.LocationScore, &rev.ValueScore, &rev.Body,
		&rev.HostReply, &rev.RepliedAt, &rev.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("review_repo: by booking: %w", err)
	}
	return rev, nil
}

// GetByID возвращает отзыв по ID.
func (r *ReviewRepository) GetByID(ctx context.Context, id string) (*models.Review, error) {
	const q = `
		SELECT r.id, r.booking_id, r.guest_id, r.property_id, r.rating,
		       r.cleanliness, r.location_score, r.value_score, r.body,
		       r.host_reply, r.replied_at, r.created_at
		FROM reviews r WHERE r.id=$1`

	rev := &models.Review{}
	err := r.pool.QueryRow(ctx, q, id).Scan(
		&rev.ID, &rev.BookingID, &rev.GuestID, &rev.PropertyID, &rev.Rating,
		&rev.Cleanliness, &rev.LocationScore, &rev.ValueScore, &rev.Body,
		&rev.HostReply, &rev.RepliedAt, &rev.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("review_repo: by id: %w", err)
	}
	return rev, nil
}

// GetByProperty возвращает отзывы объекта с cursor-пагинацией.
func (r *ReviewRepository) GetByProperty(
	ctx context.Context,
	propertyID string,
	cursor string,
	limit int,
) ([]*models.Review, string, error) {
	args := []any{propertyID}
	n := 2

	cursorCond := ""
	if cursor != "" {
		cd, err := decodeCursor(cursor)
		if err == nil {
			args = append(args, cd.CreatedAt, cd.ID)
			cursorCond = fmt.Sprintf(
				`AND (r.created_at, r.id) < ($%d, $%d)`, n, n+1)
			n += 2
		}
	}

	args = append(args, limit+1)
	q := fmt.Sprintf(`
		SELECT r.id, r.booking_id, r.guest_id, r.property_id, r.rating,
		       r.cleanliness, r.location_score, r.value_score, r.body,
		       r.host_reply, r.replied_at, r.created_at,
		       u.name, u.avatar_url
		FROM reviews r
		JOIN users u ON u.id = r.guest_id
		WHERE r.property_id=$1 %s
		ORDER BY r.created_at DESC, r.id DESC
		LIMIT $%d`, cursorCond, n)

	rows, err := r.pool.QueryRows(ctx, q, args...)
	if err != nil {
		return nil, "", fmt.Errorf("review_repo: by property: %w", err)
	}
	defer rows.Close()

	var results []*models.Review
	for rows.Next() {
		rev := &models.Review{}
		guest := &models.UserPublic{}
		if err := rows.Scan(
			&rev.ID, &rev.BookingID, &rev.GuestID, &rev.PropertyID, &rev.Rating,
			&rev.Cleanliness, &rev.LocationScore, &rev.ValueScore, &rev.Body,
			&rev.HostReply, &rev.RepliedAt, &rev.CreatedAt,
			&guest.Name, &guest.AvatarURL,
		); err != nil {
			return nil, "", fmt.Errorf("review_repo: scan: %w", err)
		}
		guest.ID = rev.GuestID
		rev.Guest = guest
		results = append(results, rev)
	}
	if err := rows.Err(); err != nil {
		return nil, "", err
	}

	nextCursor := ""
	if len(results) > limit {
		last := results[limit-1]
		nextCursor = encodeCursor(last.CreatedAt, last.ID)
		results = results[:limit]
	}
	return results, nextCursor, nil
}

// AddReply добавляет ответ хозяина. Проверяет ownership через JOIN с properties.
func (r *ReviewRepository) AddReply(ctx context.Context, reviewID, hostID, reply string) (*models.Review, error) {
	const q = `
		UPDATE reviews r
		SET host_reply=$1, replied_at=NOW()
		FROM properties p
		WHERE r.id=$2
		  AND r.property_id = p.id
		  AND p.host_id=$3
		RETURNING r.id, r.booking_id, r.guest_id, r.property_id, r.rating,
		          r.cleanliness, r.location_score, r.value_score, r.body,
		          r.host_reply, r.replied_at, r.created_at`

	rev := &models.Review{}
	err := r.pool.QueryRow(ctx, q, reply, reviewID, hostID).Scan(
		&rev.ID, &rev.BookingID, &rev.GuestID, &rev.PropertyID, &rev.Rating,
		&rev.Cleanliness, &rev.LocationScore, &rev.ValueScore, &rev.Body,
		&rev.HostReply, &rev.RepliedAt, &rev.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrReviewNotHost
	}
	if err != nil {
		return nil, fmt.Errorf("review_repo: reply: %w", err)
	}
	return rev, nil
}

// UpdatePropertyRating пересчитывает рейтинг объекта после добавления/изменения отзыва.
func (r *ReviewRepository) UpdatePropertyRating(ctx context.Context, propertyID string) error {
	const q = `
		UPDATE properties
		SET rating = (SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE property_id=$1),
		    review_count = (SELECT COUNT(*) FROM reviews WHERE property_id=$1)
		WHERE id=$1`
	_, err := r.pool.Exec(ctx, q, propertyID)
	return err
}

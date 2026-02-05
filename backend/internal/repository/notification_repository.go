package repository

import (
	"context"
	"fmt"

	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// NotificationRepository — SQL-запросы к таблице notifications.
type NotificationRepository struct {
	pool *db.Pool
}

func NewNotificationRepository(pool *db.Pool) *NotificationRepository {
	return &NotificationRepository{pool: pool}
}

// Create создаёт уведомление.
func (r *NotificationRepository) Create(ctx context.Context, n *models.Notification) (*models.Notification, error) {
	const q = `
		INSERT INTO notifications (user_id, type, title, body, link, meta)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, created_at`
	meta := n.Meta
	if meta == nil {
		meta = []byte("{}")
	}
	err := r.pool.QueryRow(ctx, q, n.UserID, n.Type, n.Title, n.Body, n.Link, meta).
		Scan(&n.ID, &n.CreatedAt)
	if err != nil {
		return nil, fmt.Errorf("notif_repo: create: %w", err)
	}
	return n, nil
}

// ListByUser возвращает последние 50 уведомлений пользователя.
func (r *NotificationRepository) ListByUser(ctx context.Context, userID string) ([]*models.Notification, error) {
	const q = `
		SELECT id, user_id, type, title, body, link, read_at, meta, created_at
		FROM notifications
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT 50`
	rows, err := r.pool.Query(ctx, q, userID)
	if err != nil {
		return nil, fmt.Errorf("notif_repo: list: %w", err)
	}
	defer rows.Close()

	var result []*models.Notification
	for rows.Next() {
		n := &models.Notification{}
		if err := rows.Scan(
			&n.ID, &n.UserID, &n.Type, &n.Title, &n.Body,
			&n.Link, &n.ReadAt, &n.Meta, &n.CreatedAt,
		); err != nil {
			return nil, err
		}
		result = append(result, n)
	}
	return result, rows.Err()
}

// MarkAllRead помечает все уведомления пользователя как прочитанные.
func (r *NotificationRepository) MarkAllRead(ctx context.Context, userID string) error {
	const q = `UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL`
	_, err := r.pool.Exec(ctx, q, userID)
	return err
}

// UnreadCount возвращает количество непрочитанных уведомлений.
func (r *NotificationRepository) UnreadCount(ctx context.Context, userID string) (int, error) {
	var count int
	err := r.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM notifications WHERE user_id=$1 AND read_at IS NULL`, userID,
	).Scan(&count)
	return count, err
}

// DeleteAll удаляет все уведомления пользователя.
func (r *NotificationRepository) DeleteAll(ctx context.Context, userID string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM notifications WHERE user_id = $1`, userID)
	return err
}

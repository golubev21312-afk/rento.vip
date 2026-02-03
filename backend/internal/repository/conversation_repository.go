package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// ConversationRepository — SQL-запросы для чата.
type ConversationRepository struct {
	pool *db.Pool
}

func NewConversationRepository(pool *db.Pool) *ConversationRepository {
	return &ConversationRepository{pool: pool}
}

// GetOrCreate возвращает существующий или создаёт новый диалог.
func (r *ConversationRepository) GetOrCreate(
	ctx context.Context,
	hostID, guestID string,
	propertyID, bookingID *string,
) (*models.Conversation, error) {
	// Попытка найти существующий диалог
	q := `SELECT id, property_id, booking_id, host_id, guest_id, last_message_at, created_at
	      FROM conversations WHERE host_id=$1 AND guest_id=$2 AND property_id IS NOT DISTINCT FROM $3`

	c := &models.Conversation{}
	err := r.pool.QueryRow(ctx, q, hostID, guestID, propertyID).Scan(
		&c.ID, &c.PropertyID, &c.BookingID, &c.HostID, &c.GuestID, &c.LastMessageAt, &c.CreatedAt,
	)
	if err == nil {
		// Если есть bookingID и его нет в conv — обновим
		if bookingID != nil && c.BookingID == nil {
			_, _ = r.pool.Exec(ctx, `UPDATE conversations SET booking_id=$2 WHERE id=$1`, c.ID, bookingID)
			c.BookingID = bookingID
		}
		return c, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, fmt.Errorf("conv_repo: get: %w", err)
	}

	// Создаём новый
	const ins = `
		INSERT INTO conversations (property_id, booking_id, host_id, guest_id)
		VALUES ($1, $2, $3, $4)
		RETURNING id, property_id, booking_id, host_id, guest_id, last_message_at, created_at`
	c = &models.Conversation{}
	err = r.pool.QueryRow(ctx, ins, propertyID, bookingID, hostID, guestID).Scan(
		&c.ID, &c.PropertyID, &c.BookingID, &c.HostID, &c.GuestID, &c.LastMessageAt, &c.CreatedAt,
	)
	if err != nil {
		// Могло быть создано параллельно — пробуем снова
		if isUniqueViolation(err) {
			err2 := r.pool.QueryRow(ctx, q, hostID, guestID, propertyID).Scan(
				&c.ID, &c.PropertyID, &c.BookingID, &c.HostID, &c.GuestID, &c.LastMessageAt, &c.CreatedAt,
			)
			if err2 != nil {
				return nil, fmt.Errorf("conv_repo: get_after_conflict: %w", err2)
			}
			return c, nil
		}
		return nil, fmt.Errorf("conv_repo: create: %w", err)
	}
	return c, nil
}

// GetOrCreateSupport возвращает или создаёт support-диалог для гостя.
// host_id берётся как первый пользователь с ролью admin в системе.
func (r *ConversationRepository) GetOrCreateSupport(ctx context.Context, guestID string) (*models.Conversation, error) {
	// Ищем первого доступного администратора
	var adminID string
	if err := r.pool.QueryRow(ctx, `SELECT id FROM users WHERE role='admin' LIMIT 1`).Scan(&adminID); err != nil {
		return nil, fmt.Errorf("conv_repo: support: no admin found: %w", err)
	}

	// Ищем существующий support-диалог
	c := &models.Conversation{}
	err := r.pool.QueryRow(ctx, `
		SELECT id, property_id, booking_id, host_id, guest_id, last_message_at, created_at
		FROM conversations WHERE guest_id=$1 AND host_id=$2 AND is_support=true`,
		guestID, adminID,
	).Scan(&c.ID, &c.PropertyID, &c.BookingID, &c.HostID, &c.GuestID, &c.LastMessageAt, &c.CreatedAt)
	if err == nil {
		return c, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, fmt.Errorf("conv_repo: support: get: %w", err)
	}

	// Создаём новый
	err = r.pool.QueryRow(ctx, `
		INSERT INTO conversations (host_id, guest_id, is_support)
		VALUES ($1, $2, true)
		RETURNING id, property_id, booking_id, host_id, guest_id, last_message_at, created_at`,
		adminID, guestID,
	).Scan(&c.ID, &c.PropertyID, &c.BookingID, &c.HostID, &c.GuestID, &c.LastMessageAt, &c.CreatedAt)
	if err != nil {
		return nil, fmt.Errorf("conv_repo: support: create: %w", err)
	}
	return c, nil
}

// GetByID возвращает диалог по ID.
func (r *ConversationRepository) GetByID(ctx context.Context, id string) (*models.Conversation, error) {
	const q = `
		SELECT id, property_id, booking_id, host_id, guest_id, last_message_at, created_at
		FROM conversations WHERE id = $1`
	c := &models.Conversation{}
	err := r.pool.QueryRow(ctx, q, id).Scan(
		&c.ID, &c.PropertyID, &c.BookingID, &c.HostID, &c.GuestID, &c.LastMessageAt, &c.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, fmt.Errorf("conv_repo: get_by_id: %w", err)
	}
	return c, nil
}

// OtherUser — публичные данные собеседника.
type OtherUser struct {
	ID        string  `json:"id"`
	Name      string  `json:"name"`
	AvatarURL *string `json:"avatar_url,omitempty"`
}

// ConversationWithMeta — диалог с мета-данными (непрочитанные, последнее сообщение, собеседник).
type ConversationWithMeta struct {
	models.Conversation
	UnreadCount   int        `json:"unread_count"`
	LastBody      *string    `json:"last_message,omitempty"`
	OtherUser     *OtherUser `json:"other_user,omitempty"`
	PropertyTitle *string    `json:"property_title,omitempty"`
}

// ListByUser возвращает диалоги пользователя (хост или гость) с метаданными.
func (r *ConversationRepository) ListByUser(ctx context.Context, userID string) ([]*ConversationWithMeta, error) {
	const q = `
		SELECT c.id, c.property_id, c.booking_id, c.host_id, c.guest_id, c.last_message_at, c.created_at,
		       COALESCE((SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_id<>$1 AND m.read_at IS NULL), 0) AS unread_count,
		       (SELECT m2.body FROM messages m2 WHERE m2.conversation_id=c.id ORDER BY m2.created_at DESC LIMIT 1) AS last_body,
		       CASE WHEN c.host_id=$1 THEN c.guest_id ELSE c.host_id END AS other_user_id,
		       CASE WHEN c.host_id=$1 THEN ug.name ELSE uh.name END AS other_name,
		       CASE WHEN c.host_id=$1 THEN ug.avatar_url ELSE uh.avatar_url END AS other_avatar,
		       p.title AS property_title
		FROM conversations c
		JOIN users uh ON uh.id = c.host_id
		JOIN users ug ON ug.id = c.guest_id
		LEFT JOIN properties p ON p.id = c.property_id
		WHERE c.host_id = $1 OR c.guest_id = $1
		ORDER BY c.last_message_at DESC NULLS LAST, c.created_at DESC`

	rows, err := r.pool.Query(ctx, q, userID)
	if err != nil {
		return nil, fmt.Errorf("conv_repo: list_by_user: %w", err)
	}
	defer rows.Close()

	var result []*ConversationWithMeta
	for rows.Next() {
		cm := &ConversationWithMeta{OtherUser: &OtherUser{}}
		if err := rows.Scan(
			&cm.ID, &cm.PropertyID, &cm.BookingID, &cm.HostID, &cm.GuestID,
			&cm.LastMessageAt, &cm.CreatedAt,
			&cm.UnreadCount, &cm.LastBody,
			&cm.OtherUser.ID, &cm.OtherUser.Name, &cm.OtherUser.AvatarURL,
			&cm.PropertyTitle,
		); err != nil {
			return nil, err
		}
		result = append(result, cm)
	}
	return result, rows.Err()
}

// CreateMessage вставляет сообщение и обновляет last_message_at диалога.
func (r *ConversationRepository) CreateMessage(ctx context.Context, msg *models.Message) (*models.Message, error) {
	err := r.pool.WithTx(ctx, func(tx pgx.Tx) error {
		const ins = `
			INSERT INTO messages (conversation_id, sender_id, body, type)
			VALUES ($1, $2, $3, $4)
			RETURNING id, created_at`
		if err := tx.QueryRow(ctx, ins, msg.ConversationID, msg.SenderID, msg.Body, msg.Type).
			Scan(&msg.ID, &msg.CreatedAt); err != nil {
			return fmt.Errorf("conv_repo: create_msg: %w", err)
		}
		_, err := tx.Exec(ctx, `UPDATE conversations SET last_message_at=NOW() WHERE id=$1`, msg.ConversationID)
		return err
	})
	if err != nil {
		return nil, err
	}
	return msg, nil
}

// ListMessages возвращает сообщения диалога с cursor-пагинацией (новые снизу).
func (r *ConversationRepository) ListMessages(ctx context.Context, convID, cursor string, limit int) ([]*models.Message, string, error) {
	if limit <= 0 || limit > 100 {
		limit = 50
	}
	var args []any
	q := `SELECT id, conversation_id, sender_id, body, type, read_at, created_at
	      FROM messages WHERE conversation_id = $1`
	args = append(args, convID)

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
		return nil, "", fmt.Errorf("conv_repo: list_messages: %w", err)
	}
	defer rows.Close()

	var msgs []*models.Message
	for rows.Next() {
		m := &models.Message{}
		if err := rows.Scan(&m.ID, &m.ConversationID, &m.SenderID, &m.Body, &m.Type, &m.ReadAt, &m.CreatedAt); err != nil {
			return nil, "", err
		}
		msgs = append(msgs, m)
	}
	if err := rows.Err(); err != nil {
		return nil, "", err
	}

	var nextCursor string
	if len(msgs) > limit {
		msgs = msgs[:limit]
		last := msgs[len(msgs)-1]
		nextCursor = encodeCursor(last.CreatedAt, last.ID)
	}
	// Возвращаем в хронологическом порядке (oldest first для отображения)
	for i, j := 0, len(msgs)-1; i < j; i, j = i+1, j-1 {
		msgs[i], msgs[j] = msgs[j], msgs[i]
	}
	return msgs, nextCursor, nil
}

// MarkRead помечает сообщения в диалоге как прочитанные (кроме своих).
func (r *ConversationRepository) MarkRead(ctx context.Context, convID, userID string) error {
	const q = `UPDATE messages SET read_at=NOW() WHERE conversation_id=$1 AND sender_id<>$2 AND read_at IS NULL`
	_, err := r.pool.Exec(ctx, q, convID, userID)
	return err
}

// Delete удаляет диалог (только участник может удалить).
func (r *ConversationRepository) Delete(ctx context.Context, convID, userID string) error {
	const q = `DELETE FROM conversations WHERE id=$1 AND (host_id=$2 OR guest_id=$2)`
	tag, err := r.pool.Exec(ctx, q, convID, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

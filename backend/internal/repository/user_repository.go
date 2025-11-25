package repository

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
)

// Ошибки репозитория.
var (
	ErrNotFound   = errors.New("запись не найдена")
	ErrEmailTaken = errors.New("email уже занят")
)

// UserRepository — параметризованные SQL-запросы к таблице users.
type UserRepository struct {
	pool *db.Pool
}

func NewUserRepository(pool *db.Pool) *UserRepository {
	return &UserRepository{pool: pool}
}

// CreateUser создаёт пользователя и возвращает его.
func (r *UserRepository) CreateUser(
	ctx context.Context,
	email, passwordHash, name string,
	role models.UserRole,
	verifyToken string,
	verifyExpires time.Time,
) (*models.User, error) {
	const q = `
		INSERT INTO users (email, password, name, role, verify_token, verify_token_expires_at)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, email, password, role, name, phone, avatar_url,
		          verified, guest_verification_status, guest_rating,
		          locale, timezone, push_subscription,
		          created_at, updated_at`

	u := &models.User{}
	err := r.pool.QueryRow(ctx, q,
		email, passwordHash, name, role, verifyToken, verifyExpires,
	).Scan(
		&u.ID, &u.Email, &u.PasswordHash, &u.Role,
		&u.Name, &u.Phone, &u.AvatarURL,
		&u.Verified, &u.GuestVerificationStatus, &u.GuestRating,
		&u.Locale, &u.Timezone, &u.PushSubscription,
		&u.CreatedAt, &u.UpdatedAt,
	)
	if err != nil {
		if isUniqueViolation(err) {
			return nil, ErrEmailTaken
		}
		return nil, fmt.Errorf("user_repo: create: %w", err)
	}
	return u, nil
}

// GetByEmail возвращает пользователя по email (включает PasswordHash для bcrypt-сравнения).
func (r *UserRepository) GetByEmail(ctx context.Context, email string) (*models.User, error) {
	return r.scanOne(ctx, `
		SELECT id, email, password, role, name, phone, avatar_url,
		       verified, guest_verification_status, guest_rating,
		       locale, timezone, push_subscription,
		       created_at, updated_at
		FROM users WHERE email = $1`, email)
}

// GetByID возвращает пользователя по UUID.
func (r *UserRepository) GetByID(ctx context.Context, id string) (*models.User, error) {
	return r.scanOne(ctx, `
		SELECT id, email, password, role, name, phone, avatar_url,
		       verified, guest_verification_status, guest_rating,
		       locale, timezone, push_subscription,
		       created_at, updated_at
		FROM users WHERE id = $1`, id)
}

// GetByVerifyToken возвращает пользователя по актуальному verify_token.
func (r *UserRepository) GetByVerifyToken(ctx context.Context, token string) (*models.User, error) {
	return r.scanOne(ctx, `
		SELECT id, email, password, role, name, phone, avatar_url,
		       verified, guest_verification_status, guest_rating,
		       locale, timezone, push_subscription,
		       created_at, updated_at
		FROM users
		WHERE verify_token = $1 AND verify_token_expires_at > NOW()`, token)
}

// GetByResetToken возвращает пользователя по актуальному reset_token.
func (r *UserRepository) GetByResetToken(ctx context.Context, token string) (*models.User, error) {
	return r.scanOne(ctx, `
		SELECT id, email, password, role, name, phone, avatar_url,
		       verified, guest_verification_status, guest_rating,
		       locale, timezone, push_subscription,
		       created_at, updated_at
		FROM users
		WHERE reset_token = $1 AND reset_token_expires_at > NOW()`, token)
}

// SetVerified помечает email верифицированным и очищает токен.
func (r *UserRepository) SetVerified(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users
		SET verified = TRUE,
		    verify_token = NULL,
		    verify_token_expires_at = NULL,
		    updated_at = NOW()
		WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("user_repo: set verified: %w", err)
	}
	return nil
}

// SetResetToken устанавливает токен сброса пароля.
func (r *UserRepository) SetResetToken(ctx context.Context, id, token string, expiresAt time.Time) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users
		SET reset_token = $2,
		    reset_token_expires_at = $3,
		    updated_at = NOW()
		WHERE id = $1`, id, token, expiresAt)
	if err != nil {
		return fmt.Errorf("user_repo: set reset token: %w", err)
	}
	return nil
}

// UpdatePassword обновляет хеш пароля и сбрасывает reset_token.
func (r *UserRepository) UpdatePassword(ctx context.Context, id, hash string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users
		SET password = $2,
		    reset_token = NULL,
		    reset_token_expires_at = NULL,
		    updated_at = NOW()
		WHERE id = $1`, id, hash)
	if err != nil {
		return fmt.Errorf("user_repo: update password: %w", err)
	}
	return nil
}

// UpdateProfile обновляет разрешённые поля профиля.
func (r *UserRepository) UpdateProfile(ctx context.Context, id, name string, phone *string, locale, timezone string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users
		SET name = $2, phone = $3, locale = $4, timezone = $5, updated_at = NOW()
		WHERE id = $1`, id, name, phone, locale, timezone)
	if err != nil {
		return fmt.Errorf("user_repo: update profile: %w", err)
	}
	return nil
}

// UpdateAvatar обновляет avatar_url.
func (r *UserRepository) UpdateAvatar(ctx context.Context, id, avatarURL string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users SET avatar_url = $2, updated_at = NOW() WHERE id = $1`,
		id, avatarURL)
	if err != nil {
		return fmt.Errorf("user_repo: update avatar: %w", err)
	}
	return nil
}

// UpdatePushSubscription обновляет JSONB push-подписку.
func (r *UserRepository) UpdatePushSubscription(ctx context.Context, id string, sub *string) error {
	_, err := r.pool.Exec(ctx, `
		UPDATE users SET push_subscription = $2::jsonb, updated_at = NOW() WHERE id = $1`,
		id, sub)
	if err != nil {
		return fmt.Errorf("user_repo: update push subscription: %w", err)
	}
	return nil
}

// UpdateGuestVerificationStatus обновляет статус верификации гостя.
func (r *UserRepository) UpdateGuestVerificationStatus(ctx context.Context, id, status string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE users SET guest_verification_status=$1, updated_at=NOW() WHERE id=$2`,
		status, id)
	if err != nil {
		return fmt.Errorf("user_repo: update guest verif status: %w", err)
	}
	return nil
}

// scanOne — общий метод сканирования одной строки users.
func (r *UserRepository) scanOne(ctx context.Context, query string, args ...any) (*models.User, error) {
	u := &models.User{}
	err := r.pool.QueryRow(ctx, query, args...).Scan(
		&u.ID, &u.Email, &u.PasswordHash, &u.Role,
		&u.Name, &u.Phone, &u.AvatarURL,
		&u.Verified, &u.GuestVerificationStatus, &u.GuestRating,
		&u.Locale, &u.Timezone, &u.PushSubscription,
		&u.CreatedAt, &u.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("user_repo: scan: %w", err)
	}
	return u, nil
}

// isUniqueViolation проверяет ошибку PostgreSQL 23505 (unique_violation).
func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

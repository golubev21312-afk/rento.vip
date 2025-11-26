package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
	"golang.org/x/crypto/bcrypt"
)

// Ошибки сервиса.
var (
	ErrInvalidCredentials = errors.New("неверный email или пароль")
	ErrTokenExpired       = errors.New("токен истёк или недействителен")
)

const bcryptCost = 12

// TokenPair — пара access/refresh JWT.
type TokenPair struct {
	AccessToken   string
	RefreshToken  string
	AccessExpiry  time.Time
	RefreshExpiry time.Time
}

// AuthService — бизнес-логика аутентификации и сброса пароля.
type AuthService struct {
	users *repository.UserRepository
	pool  *db.Pool
	cfg   *config.Config
	log   *zap.Logger
}

func NewAuthService(
	users *repository.UserRepository,
	pool *db.Pool,
	cfg *config.Config,
	log *zap.Logger,
) *AuthService {
	return &AuthService{users: users, pool: pool, cfg: cfg, log: log}
}

// Register хэширует пароль, создаёт пользователя и ставит задачу верификации email.
func (s *AuthService) Register(
	ctx context.Context,
	email, password, name string,
	role models.UserRole,
) (*models.User, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcryptCost)
	if err != nil {
		return nil, fmt.Errorf("auth: hash password: %w", err)
	}

	verifyToken := uuid.New().String()
	verifyExpires := time.Now().Add(24 * time.Hour)

	user, err := s.users.CreateUser(ctx, email, string(hash), name, role, verifyToken, verifyExpires)
	if err != nil {
		return nil, err // ErrEmailTaken прокидывается как есть
	}

	// Ставим задачу верификации в job_queue; не фатально при ошибке
	verifyURL := s.cfg.Frontend + "/verify-email?token=" + verifyToken
	if err := s.enqueueJob(ctx, "send_verification_email", map[string]any{
		"user_id":    user.ID,
		"email":      email,
		"name":       name,
		"verify_url": verifyURL,
	}); err != nil {
		s.log.Warn("auth: enqueue verify email", zap.Error(err), zap.String("user_id", user.ID))
	}

	return user, nil
}

// Login проверяет email/пароль и возвращает пользователя с токенами.
func (s *AuthService) Login(ctx context.Context, email, password string) (*models.User, *TokenPair, error) {
	user, err := s.users.GetByEmail(ctx, email)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, nil, ErrInvalidCredentials
	}
	if err != nil {
		return nil, nil, err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return nil, nil, ErrInvalidCredentials
	}

	pair, err := s.generateTokenPair(user.ID, string(user.Role))
	if err != nil {
		return nil, nil, err
	}

	return user, pair, nil
}

// Refresh валидирует refresh-токен, ротирует пару и возвращает новые токены.
func (s *AuthService) Refresh(ctx context.Context, refreshToken string) (*models.User, *TokenPair, error) {
	claims := &middleware.Claims{}
	token, err := jwt.ParseWithClaims(refreshToken, claims, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, ErrTokenExpired
		}
		return []byte(s.cfg.JWT.Secret), nil
	})
	if err != nil || !token.Valid {
		return nil, nil, ErrTokenExpired
	}

	// Проверяем blacklist refresh токена (JTI из RegisteredClaims.ID)
	if s.pool.IsBlacklisted(ctx, claims.ID) {
		return nil, nil, ErrTokenExpired
	}

	user, err := s.users.GetByID(ctx, claims.UserID)
	if errors.Is(err, repository.ErrNotFound) {
		return nil, nil, ErrTokenExpired
	}
	if err != nil {
		return nil, nil, err
	}

	// Отзываем старый refresh-токен (rotation)
	if expiry, _ := claims.GetExpirationTime(); expiry != nil {
		if err := s.pool.Blacklist(ctx, claims.ID, expiry.Time); err != nil {
			s.log.Warn("auth: blacklist old refresh token", zap.Error(err))
		}
	}

	pair, err := s.generateTokenPair(user.ID, string(user.Role))
	if err != nil {
		return nil, nil, err
	}

	return user, pair, nil
}

// Logout добавляет JTI access-токена в blacklist.
func (s *AuthService) Logout(ctx context.Context, jti string, expiresAt time.Time) error {
	return s.pool.Blacklist(ctx, jti, expiresAt)
}

// VerifyEmail подтверждает email по UUID-токену.
func (s *AuthService) VerifyEmail(ctx context.Context, token string) error {
	user, err := s.users.GetByVerifyToken(ctx, token)
	if errors.Is(err, repository.ErrNotFound) {
		return ErrTokenExpired
	}
	if err != nil {
		return err
	}
	return s.users.SetVerified(ctx, user.ID)
}

// ForgotPassword ставит reset_token и задачу отправки письма.
// При несуществующем email тихо возвращает nil — не раскрываем наличие email.
func (s *AuthService) ForgotPassword(ctx context.Context, email string) error {
	user, err := s.users.GetByEmail(ctx, email)
	if errors.Is(err, repository.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}

	resetToken := uuid.New().String()
	expiresAt := time.Now().Add(2 * time.Hour)

	if err := s.users.SetResetToken(ctx, user.ID, resetToken, expiresAt); err != nil {
		return err
	}

	if err := s.enqueueJob(ctx, "send_forgot_password_email", map[string]any{
		"user_id":     user.ID,
		"email":       email,
		"name":        user.Name,
		"reset_token": resetToken,
	}); err != nil {
		s.log.Warn("auth: enqueue forgot password", zap.Error(err), zap.String("user_id", user.ID))
	}

	return nil
}

// ResetPassword устанавливает новый пароль по reset_token.
func (s *AuthService) ResetPassword(ctx context.Context, token, newPassword string) error {
	user, err := s.users.GetByResetToken(ctx, token)
	if errors.Is(err, repository.ErrNotFound) {
		return ErrTokenExpired
	}
	if err != nil {
		return err
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcryptCost)
	if err != nil {
		return fmt.Errorf("auth: hash password: %w", err)
	}

	return s.users.UpdatePassword(ctx, user.ID, string(hash))
}

// generateTokenPair создаёт access (15min) и refresh (30d) JWT.
func (s *AuthService) generateTokenPair(userID, role string) (*TokenPair, error) {
	now := time.Now()

	accessJTI := uuid.New().String()
	accessExpiry := now.Add(s.cfg.JWT.AccessTTL)
	accessClaims := middleware.Claims{
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(accessExpiry),
			IssuedAt:  jwt.NewNumericDate(now),
			ID:        accessJTI, // JWT standard "jti" claim
		},
		UserID: userID,
		Role:   role,
	}
	access, err := jwt.NewWithClaims(jwt.SigningMethodHS256, accessClaims).
		SignedString([]byte(s.cfg.JWT.Secret))
	if err != nil {
		return nil, fmt.Errorf("auth: sign access token: %w", err)
	}

	refreshJTI := uuid.New().String()
	refreshExpiry := now.Add(s.cfg.JWT.RefreshTTL)
	refreshClaims := middleware.Claims{
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(refreshExpiry),
			IssuedAt:  jwt.NewNumericDate(now),
			ID:        refreshJTI, // JWT standard "jti" claim
		},
		UserID: userID,
		Role:   role,
	}
	refresh, err := jwt.NewWithClaims(jwt.SigningMethodHS256, refreshClaims).
		SignedString([]byte(s.cfg.JWT.Secret))
	if err != nil {
		return nil, fmt.Errorf("auth: sign refresh token: %w", err)
	}

	return &TokenPair{
		AccessToken:   access,
		RefreshToken:  refresh,
		AccessExpiry:  accessExpiry,
		RefreshExpiry: refreshExpiry,
	}, nil
}

// enqueueJob добавляет задачу в job_queue для PHP Workers.
func (s *AuthService) enqueueJob(ctx context.Context, jobType string, payload map[string]any) error {
	p, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	_, err = s.pool.Exec(ctx, `
		INSERT INTO job_queue (type, payload, status, max_attempts, run_at)
		VALUES ($1, $2, 'pending', 3, NOW())`,
		jobType, p)
	return err
}

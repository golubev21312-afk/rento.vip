package handlers

import (
	"errors"
	"strings"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// AuthHandler — тонкие HTTP-хендлеры для /api/auth/*.
type AuthHandler struct {
	auth *services.AuthService
	cfg  *config.Config
	log  *zap.Logger
}

func NewAuthHandler(auth *services.AuthService, cfg *config.Config, log *zap.Logger) *AuthHandler {
	return &AuthHandler{auth: auth, cfg: cfg, log: log}
}

// ── Register ──────────────────────────────────────────────────

type registerReq struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Name     string `json:"name"`
	Role     string `json:"role"`
}

// Register POST /api/auth/register
func (h *AuthHandler) Register(c fiber.Ctx) error {
	reqID := middleware.RequestIDFromCtx(c)

	var req registerReq
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}

	if !isValidEmail(req.Email) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат email"})
	}
	if len(req.Password) < 8 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "пароль не менее 8 символов"})
	}
	if len(strings.TrimSpace(req.Name)) < 2 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "имя не менее 2 символов"})
	}
	if req.Role != "guest" && req.Role != "host" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "роль должна быть guest или host"})
	}

	user, err := h.auth.Register(c.Context(), req.Email, req.Password, strings.TrimSpace(req.Name), models.UserRole(req.Role))
	if errors.Is(err, repository.ErrEmailTaken) {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "email уже зарегистрирован"})
	}
	if err != nil {
		h.log.Error("register failed", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка регистрации"})
	}

	h.log.Info("user registered",
		zap.String("user_id", user.ID),
		zap.String("email", user.Email),
		zap.String("request_id", reqID),
	)

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"user":    user,
		"message": "проверьте почту для подтверждения email",
	})
}

// ── Login ─────────────────────────────────────────────────────

type loginReq struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// Login POST /api/auth/login
func (h *AuthHandler) Login(c fiber.Ctx) error {
	reqID := middleware.RequestIDFromCtx(c)

	var req loginReq
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}
	if req.Email == "" || req.Password == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "email и пароль обязательны"})
	}

	user, pair, err := h.auth.Login(c.Context(), req.Email, req.Password)
	if errors.Is(err, services.ErrInvalidCredentials) {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "неверный email или пароль"})
	}
	if err != nil {
		h.log.Error("login failed", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка входа"})
	}

	setRefreshCookie(c, pair.RefreshToken, pair.RefreshExpiry, h.cfg.App.Env)

	h.log.Info("user logged in",
		zap.String("user_id", user.ID),
		zap.String("request_id", reqID),
	)

	return c.JSON(fiber.Map{
		"access_token": pair.AccessToken,
		"user":         user,
	})
}

// ── Refresh ───────────────────────────────────────────────────

// Refresh POST /api/auth/refresh
func (h *AuthHandler) Refresh(c fiber.Ctx) error {
	reqID := middleware.RequestIDFromCtx(c)

	refreshToken := c.Cookies("refresh_token")
	if refreshToken == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "refresh токен не найден"})
	}

	user, pair, err := h.auth.Refresh(c.Context(), refreshToken)
	if errors.Is(err, services.ErrTokenExpired) {
		clearRefreshCookie(c)
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "сессия истекла, войдите снова"})
	}
	if err != nil {
		h.log.Error("refresh failed", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления токена"})
	}

	setRefreshCookie(c, pair.RefreshToken, pair.RefreshExpiry, h.cfg.App.Env)

	return c.JSON(fiber.Map{
		"access_token": pair.AccessToken,
		"user":         user,
	})
}

// ── Logout ────────────────────────────────────────────────────

// Logout POST /api/auth/logout  (требует JWTAuth)
func (h *AuthHandler) Logout(c fiber.Ctx) error {
	jti := middleware.TokenJTIFromCtx(c)
	expAt := middleware.TokenExpFromCtx(c)
	if expAt.IsZero() {
		expAt = time.Now().Add(h.cfg.JWT.AccessTTL + time.Minute)
	}

	if err := h.auth.Logout(c.Context(), jti, expAt); err != nil {
		h.log.Warn("logout blacklist error", zap.Error(err))
	}

	clearRefreshCookie(c)
	return c.SendStatus(fiber.StatusNoContent)
}

// ── VerifyEmail ───────────────────────────────────────────────

// VerifyEmail GET /api/auth/verify/:token
func (h *AuthHandler) VerifyEmail(c fiber.Ctx) error {
	token := c.Params("token")
	if token == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "токен не указан"})
	}

	err := h.auth.VerifyEmail(c.Context(), token)
	if errors.Is(err, services.ErrTokenExpired) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "токен истёк или недействителен"})
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка верификации"})
	}

	return c.JSON(fiber.Map{"message": "email успешно подтверждён"})
}

// ── ForgotPassword ────────────────────────────────────────────

type forgotReq struct {
	Email string `json:"email"`
}

// ForgotPassword POST /api/auth/forgot-password
func (h *AuthHandler) ForgotPassword(c fiber.Ctx) error {
	var req forgotReq
	if err := c.Bind().JSON(&req); err != nil || req.Email == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "укажите email"})
	}

	// Всегда 200 — не раскрываем наличие email в системе
	_ = h.auth.ForgotPassword(c.Context(), req.Email)
	return c.JSON(fiber.Map{"message": "если email зарегистрирован — письмо отправлено"})
}

// ── ResetPassword ─────────────────────────────────────────────

type resetReq struct {
	Token       string `json:"token"`
	NewPassword string `json:"new_password"`
}

// ResetPassword POST /api/auth/reset-password
func (h *AuthHandler) ResetPassword(c fiber.Ctx) error {
	var req resetReq
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}
	if req.Token == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "токен обязателен"})
	}
	if len(req.NewPassword) < 8 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "пароль не менее 8 символов"})
	}

	err := h.auth.ResetPassword(c.Context(), req.Token, req.NewPassword)
	if errors.Is(err, services.ErrTokenExpired) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "токен истёк или недействителен"})
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сброса пароля"})
	}

	return c.JSON(fiber.Map{"message": "пароль успешно изменён"})
}

// ── Cookie helpers ────────────────────────────────────────────

// setRefreshCookie устанавливает httpOnly refresh token cookie.
// Path="/api/auth" — доступен только для refresh endpoint.
func setRefreshCookie(c fiber.Ctx, token string, expiry time.Time, env string) {
	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    token,
		Expires:  expiry,
		HTTPOnly: true,
		Secure:   env == "production",
		SameSite: "Strict",
		Path:     "/api/auth",
	})
}

// clearRefreshCookie удаляет refresh token cookie.
func clearRefreshCookie(c fiber.Ctx) {
	c.Cookie(&fiber.Cookie{
		Name:     "refresh_token",
		Value:    "",
		Expires:  time.Unix(0, 0),
		HTTPOnly: true,
		Path:     "/api/auth",
	})
}

// isValidEmail — базовая проверка формата email.
func isValidEmail(email string) bool {
	if len(email) < 5 || len(email) > 255 {
		return false
	}
	at := strings.Index(email, "@")
	if at < 1 {
		return false
	}
	domain := email[at+1:]
	return len(domain) >= 3 && strings.Contains(domain, ".")
}

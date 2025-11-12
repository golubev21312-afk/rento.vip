package middleware

import (
	"errors"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/db"
	"go.uber.org/zap"
)

// contextKey — тип ключей для fiber.Locals во избежание коллизий.
type contextKey string

type Claims struct {
	jwt.RegisteredClaims
	UserID string `json:"user_id"`
	Role   string `json:"role"`
	// JTI хранится в RegisteredClaims.ID (json:"jti,omitempty") — стандарт JWT
}

// RequestLogger логирует каждый запрос: метод, путь, статус, latency, request_id, user_id.
func RequestLogger(log *zap.Logger) fiber.Handler {
	return func(c fiber.Ctx) error {
		start := time.Now()
		requestID := uuid.New().String()
		c.Locals("request_id", requestID)

		err := c.Next()

		log.Info("request",
			zap.String("request_id", requestID),
			zap.String("method", c.Method()),
			zap.String("path", c.Path()),
			zap.Int("status", c.Response().StatusCode()),
			zap.Duration("latency", time.Since(start)),
			zap.String("ip", c.IP()),
		)
		return err
	}
}

// Recover перехватывает panic и возвращает 500.
func Recover(log *zap.Logger) fiber.Handler {
	return func(c fiber.Ctx) error {
		defer func() {
			if r := recover(); r != nil {
				log.Error("panic recovered",
					zap.Any("error", r),
					zap.String("path", c.Path()),
				)
				_ = c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"error": "внутренняя ошибка сервера",
				})
			}
		}()
		return c.Next()
	}
}

// JWTAuth проверяет Bearer токен в заголовке Authorization.
// Blacklist проверяется в PostgreSQL таблице jwt_blacklist.
// Добавляет user_id, user_role и token_jti в locals контекст.
func JWTAuth(cfg config.JWTConfig, pool *db.Pool) fiber.Handler {
	return func(c fiber.Ctx) error {
		header := c.Get("Authorization")
		if !strings.HasPrefix(header, "Bearer ") {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "токен не предоставлен",
			})
		}
		tokenStr := strings.TrimPrefix(header, "Bearer ")

		claims := &Claims{}
		token, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
			if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, fiber.ErrUnauthorized
			}
			return []byte(cfg.Secret), nil
		})
		if err != nil || !token.Valid {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "недействительный токен",
			})
		}

		// Проверка blacklist в PostgreSQL (JTI из RegisteredClaims.ID)
		if pool.IsBlacklisted(c.Context(), claims.ID) {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "токен отозван",
			})
		}

		// Проверка блокировки пользователя
		var isBlocked bool
		_ = pool.QueryRow(c.Context(),
			`SELECT is_blocked FROM users WHERE id=$1`, claims.UserID,
		).Scan(&isBlocked)
		if isBlocked {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"error": "аккаунт заблокирован",
			})
		}

		expiry, _ := claims.GetExpirationTime()
		c.Locals("user_id", claims.UserID)
		c.Locals("user_role", claims.Role)
		c.Locals("token_jti", claims.ID) // claims.ID = RegisteredClaims.ID = JWT "jti"
		if expiry != nil {
			c.Locals("token_exp", expiry.Time)
		}
		return c.Next()
	}
}

// RoleGuard разрешает доступ только для указанных ролей.
func RoleGuard(roles ...string) fiber.Handler {
	allowed := make(map[string]struct{}, len(roles))
	for _, r := range roles {
		allowed[r] = struct{}{}
	}
	return func(c fiber.Ctx) error {
		role, ok := c.Locals("user_role").(string)
		if !ok {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "доступ запрещён"})
		}
		if _, ok := allowed[role]; !ok {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "недостаточно прав"})
		}
		return c.Next()
	}
}

// rateBucket — счётчик запросов для одного ключа в рамках окна.
type rateBucket struct {
	count   int
	resetAt time.Time
}

// RateLimit — in-memory ограничение запросов по ключу (IP или user_id).
// Данные живут в памяти процесса — достаточно для одного инстанса на dev/staging.
// key — функция построения ключа (например, по IP или user_id).
func RateLimit(key func(c fiber.Ctx) string, max int, window time.Duration) fiber.Handler {
	var mu sync.Mutex
	buckets := make(map[string]*rateBucket)

	return func(c fiber.Ctx) error {
		k := key(c)
		now := time.Now()

		mu.Lock()
		b, ok := buckets[k]
		if !ok || now.After(b.resetAt) {
			b = &rateBucket{count: 0, resetAt: now.Add(window)}
			buckets[k] = b
		}
		b.count++
		current := b.count
		mu.Unlock()

		if current > max {
			return c.Status(fiber.StatusTooManyRequests).JSON(fiber.Map{
				"error": "слишком много запросов",
			})
		}
		return c.Next()
	}
}

// CORS устанавливает заголовки для разрешения запросов от frontend.
func CORS(frontendURL string) fiber.Handler {
	return func(c fiber.Ctx) error {
		origin := c.Get("Origin")
		if origin == frontendURL {
			c.Set("Access-Control-Allow-Origin", origin)
			c.Set("Access-Control-Allow-Credentials", "true")
			c.Set("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS")
			c.Set("Access-Control-Allow-Headers", "Content-Type,Authorization")
		}
		if c.Method() == fiber.MethodOptions {
			return c.SendStatus(fiber.StatusNoContent)
		}
		return c.Next()
	}
}

// UserIDFromCtx возвращает user_id из locals или пустую строку.
func UserIDFromCtx(c fiber.Ctx) string {
	id, _ := c.Locals("user_id").(string)
	return id
}

// UserRoleFromCtx возвращает роль пользователя из locals.
func UserRoleFromCtx(c fiber.Ctx) string {
	role, _ := c.Locals("user_role").(string)
	return role
}

// RequestIDFromCtx возвращает request_id из locals.
func RequestIDFromCtx(c fiber.Ctx) string {
	id, _ := c.Locals("request_id").(string)
	return id
}

// RateLimitByIP строит ключ ограничения по IP адресу.
func RateLimitByIP(c fiber.Ctx) string {
	return c.IP()
}

// RateLimitByUser строит ключ ограничения по user_id (fallback на IP).
func RateLimitByUser(c fiber.Ctx) string {
	id, _ := c.Locals("user_id").(string)
	if id == "" {
		return c.IP()
	}
	return id
}

// TokenJTIFromCtx возвращает JTI access-токена из locals.
func TokenJTIFromCtx(c fiber.Ctx) string {
	jti, _ := c.Locals("token_jti").(string)
	return jti
}

// TokenExpFromCtx возвращает время истечения access-токена из locals.
func TokenExpFromCtx(c fiber.Ctx) time.Time {
	exp, _ := c.Locals("token_exp").(time.Time)
	return exp
}

// ParseJWT разбирает и валидирует JWT строку, возвращает userID и role.
// Используется для аутентификации WebSocket через первый фрейм.
func ParseJWT(tokenStr, secret string) (userID, role string, err error) {
	claims := &Claims{}
	token, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, errors.New("invalid signing method")
		}
		return []byte(secret), nil
	})
	if err != nil || !token.Valid {
		return "", "", errors.New("invalid token")
	}
	return claims.UserID, claims.Role, nil
}

// NoCache отключает кэширование ответа браузером.
func NoCache() fiber.Handler {
	return func(c fiber.Ctx) error {
		c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
		c.Set("Pragma", "no-cache")
		c.Set("Expires", "0")
		return c.Next()
	}
}

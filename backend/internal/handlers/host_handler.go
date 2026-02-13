package handlers

import (
	"context"
	"fmt"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// HostHandler — публичный профиль хозяина.
type HostHandler struct {
	propRepo *repository.PropertyRepository
	userRepo *repository.UserRepository
	pool     *db.Pool
	log      *zap.Logger
}

func NewHostHandler(
	propRepo *repository.PropertyRepository,
	userRepo *repository.UserRepository,
	pool *db.Pool,
	log *zap.Logger,
) *HostHandler {
	return &HostHandler{propRepo: propRepo, userRepo: userRepo, pool: pool, log: log}
}

// GetPublicProfile GET /api/hosts/:id
func (h *HostHandler) GetPublicProfile(c fiber.Ctx) error {
	hostID := c.Params("id")

	// Получаем пользователя
	user, err := h.userRepo.GetByID(c.Context(), hostID)
	if err != nil {
		if err == repository.ErrNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "хост не найден"})
		}
		h.log.Error("host: get user", zap.String("id", hostID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения профиля"})
	}

	// Активные объекты хоста
	props, err := h.propRepo.GetByHostID(c.Context(), hostID)
	if err != nil {
		h.log.Warn("host: get properties", zap.Error(err))
		props = []*models.Property{}
	}
	if props == nil {
		props = []*models.Property{}
	}

	// Средний рейтинг и кол-во отзывов
	avgRating, reviewCount, err := h.getHostRating(c.Context(), hostID)
	if err != nil {
		h.log.Warn("host: get rating", zap.Error(err))
	}

	// Response rate (% ответов на бронирования)
	responseRate, err := h.getResponseRate(c.Context(), hostID)
	if err != nil {
		h.log.Warn("host: get response rate", zap.Error(err))
	}

	profile := models.HostPublicProfile{
		ID:           user.ID,
		Name:         user.Name,
		AvatarURL:    user.AvatarURL,
		Verified:     user.Verified,
		MemberSince:  user.CreatedAt,
		AvgRating:    avgRating,
		ReviewCount:  reviewCount,
		ResponseRate: responseRate,
		Properties:   make([]models.Property, 0, len(props)),
	}
	for _, p := range props {
		profile.Properties = append(profile.Properties, *p)
	}

	return c.JSON(profile)
}

func (h *HostHandler) getHostRating(ctx context.Context, hostID string) (float64, int, error) {
	const q = `
		SELECT COALESCE(ROUND(AVG(r.rating)::numeric, 2), 0), COUNT(r.id)
		FROM reviews r
		JOIN properties p ON p.id = r.property_id
		WHERE p.host_id=$1`

	var avg float64
	var count int
	err := h.pool.QueryRow(ctx, q, hostID).Scan(&avg, &count)
	if err != nil {
		return 0, 0, fmt.Errorf("host: rating: %w", err)
	}
	return avg, count, nil
}

func (h *HostHandler) getResponseRate(ctx context.Context, hostID string) (float64, error) {
	const q = `
		SELECT
			CASE WHEN COUNT(*) = 0 THEN 0
			     ELSE ROUND(COUNT(*) FILTER (WHERE status IN ('confirmed','rejected','cancelled'))::numeric / COUNT(*) * 100, 0)
			END
		FROM bookings
		WHERE host_id=$1 AND status != 'auto_rejected' AND created_at > NOW() - INTERVAL '90 days'`

	var rate float64
	err := h.pool.QueryRow(ctx, q, hostID).Scan(&rate)
	if err != nil {
		return 0, fmt.Errorf("host: response rate: %w", err)
	}
	return rate, nil
}

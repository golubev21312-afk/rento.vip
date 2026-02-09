package handlers

import (
	"errors"
	"strconv"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// ReviewHandler — хендлеры для /api/reviews и /api/properties/:id/reviews.
type ReviewHandler struct {
	svc *services.ReviewService
	log *zap.Logger
}

func NewReviewHandler(svc *services.ReviewService, log *zap.Logger) *ReviewHandler {
	return &ReviewHandler{svc: svc, log: log}
}

// Create POST /api/reviews
func (h *ReviewHandler) Create(c fiber.Ctx) error {
	guestID := middleware.UserIDFromCtx(c)

	var req services.CreateReviewRequest
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}
	if req.BookingID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "booking_id обязателен"})
	}
	if req.Rating < 1 || req.Rating > 5 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "рейтинг должен быть от 1 до 5"})
	}

	rev, err := h.svc.Create(c.Context(), guestID, &req)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrReviewExists):
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "отзыв для этой брони уже оставлен"})
		case errors.Is(err, repository.ErrBookingNotCompleted):
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "отзыв можно оставить только после завершения бронирования"})
		case errors.Is(err, repository.ErrNotOwner):
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
		default:
			h.log.Error("review: create", zap.Error(err))
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка создания отзыва"})
		}
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"review": rev})
}

// Reply PATCH /api/reviews/:id/reply
func (h *ReviewHandler) Reply(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	reviewID := c.Params("id")

	var body struct {
		Reply string `json:"reply"`
	}
	if err := c.Bind().JSON(&body); err != nil || body.Reply == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "reply обязателен"})
	}

	rev, err := h.svc.AddReply(c.Context(), hostID, reviewID, body.Reply)
	if err != nil {
		if errors.Is(err, repository.ErrReviewNotHost) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "только хозяин объекта может ответить"})
		}
		h.log.Error("review: reply", zap.String("id", reviewID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка добавления ответа"})
	}

	return c.JSON(fiber.Map{"review": rev})
}

// ListByProperty GET /api/properties/:id/reviews?cursor=&limit=10
func (h *ReviewHandler) ListByProperty(c fiber.Ctx) error {
	propertyID := c.Params("id")
	cursor := c.Query("cursor")
	limit := 10
	if v := c.Query("limit"); v != "" {
		if l, err := strconv.Atoi(v); err == nil && l > 0 && l <= 50 {
			limit = l
		}
	}

	reviews, nextCursor, err := h.svc.ListByProperty(c.Context(), propertyID, cursor, limit)
	if err != nil {
		h.log.Error("review: list", zap.String("property_id", propertyID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения отзывов"})
	}
	if reviews == nil {
		reviews = []*models.Review{}
	}

	return c.JSON(fiber.Map{
		"data":     reviews,
		"cursor":   nextCursor,
		"has_more": nextCursor != "",
	})
}

// GetByBooking GET /api/bookings/:id/review
func (h *ReviewHandler) GetByBooking(c fiber.Ctx) error {
	bookingID := c.Params("id")
	rev, err := h.svc.GetByBooking(c.Context(), bookingID)
	if err != nil {
		h.log.Error("review: by booking", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения отзыва"})
	}
	return c.JSON(fiber.Map{"review": rev})
}

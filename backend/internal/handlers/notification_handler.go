package handlers

import (
	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// NotificationHandler — хендлеры уведомлений.
type NotificationHandler struct {
	notifRepo *repository.NotificationRepository
	notifSvc  *services.NotificationService
	log       *zap.Logger
}

func NewNotificationHandler(
	notifRepo *repository.NotificationRepository,
	notifSvc *services.NotificationService,
	log *zap.Logger,
) *NotificationHandler {
	return &NotificationHandler{notifRepo: notifRepo, notifSvc: notifSvc, log: log}
}

// List GET /api/notifications
func (h *NotificationHandler) List(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	notifs, err := h.notifRepo.ListByUser(c.Context(), userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения уведомлений"})
	}
	if notifs == nil {
		notifs = []*models.Notification{}
	}

	unread, _ := h.notifRepo.UnreadCount(c.Context(), userID)
	return c.JSON(fiber.Map{
		"data":         notifs,
		"unread_count": unread,
	})
}

// MarkAllRead POST /api/notifications/read-all
func (h *NotificationHandler) MarkAllRead(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	if err := h.notifRepo.MarkAllRead(c.Context(), userID); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// DeleteAll DELETE /api/notifications
func (h *NotificationHandler) DeleteAll(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	if err := h.notifRepo.DeleteAll(c.Context(), userID); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

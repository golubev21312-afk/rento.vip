package handlers

import (
	"errors"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// ICalHandler — HTTP-обработчики iCal.
type ICalHandler struct {
	svc *services.ICalService
	log *zap.Logger
}

func NewICalHandler(svc *services.ICalService, log *zap.Logger) *ICalHandler {
	return &ICalHandler{svc: svc, log: log}
}

// Export — GET /api/properties/:id/calendar.ics (публичный)
func (h *ICalHandler) Export(c fiber.Ctx) error {
	propertyID := c.Params("id")

	data, err := h.svc.Export(c.Context(), propertyID)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return fiber.NewError(fiber.StatusNotFound, "объект не найден")
		}
		h.log.Error("ical export", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка экспорта")
	}

	c.Set("Content-Type", "text/calendar; charset=utf-8")
	c.Set("Content-Disposition", `attachment; filename="calendar.ics"`)
	return c.Send(data)
}

// AddSync — POST /api/properties/:id/ical-sync (JWTAuth+host)
func (h *ICalHandler) AddSync(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	var body struct {
		Name          string `json:"name"`
		URL           string `json:"url"`
		IntervalHours int    `json:"interval_hours"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "неверный формат запроса")
	}
	if body.URL == "" {
		return fiber.NewError(fiber.StatusBadRequest, "url обязателен")
	}
	if body.Name == "" {
		body.Name = "Внешний календарь"
	}
	if body.IntervalHours <= 0 {
		body.IntervalHours = 6
	}

	sync, err := h.svc.AddSync(c.Context(), hostID, propertyID, body.Name, body.URL, body.IntervalHours)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "объект не найден")
		}
		h.log.Error("add ical sync", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка добавления синхронизации")
	}

	return c.Status(fiber.StatusCreated).JSON(sync)
}

// ListSyncs — GET /api/properties/:id/ical-sync (JWTAuth+host)
func (h *ICalHandler) ListSyncs(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	syncs, err := h.svc.ListSyncs(c.Context(), propertyID, hostID)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "объект не найден")
		}
		h.log.Error("list ical syncs", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка получения синхронизаций")
	}

	return c.JSON(fiber.Map{"data": syncs})
}

// DeleteSync — DELETE /api/properties/:id/ical-sync/:sid (JWTAuth+host)
func (h *ICalHandler) DeleteSync(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	syncID := c.Params("sid")

	if err := h.svc.DeleteSync(c.Context(), syncID, hostID); err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав")
		}
		h.log.Error("delete ical sync", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка удаления")
	}

	return c.SendStatus(fiber.StatusNoContent)
}

// TriggerSync — POST /api/properties/:id/ical-sync/:sid/run (JWTAuth+host)
func (h *ICalHandler) TriggerSync(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	syncID := c.Params("sid")

	if err := h.svc.TriggerSync(c.Context(), syncID, hostID); err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "синхронизация не найдена")
		}
		h.log.Error("trigger ical sync", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка синхронизации")
	}

	return c.JSON(fiber.Map{"ok": true})
}

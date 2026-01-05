package handlers

import (
	"errors"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// TourHandler — HTTP-обработчики 360° туров.
type TourHandler struct {
	svc *services.TourService
	log *zap.Logger
}

func NewTourHandler(svc *services.TourService, log *zap.Logger) *TourHandler {
	return &TourHandler{svc: svc, log: log}
}

// Get — GET /api/properties/:id/tour (публичный)
func (h *TourHandler) Get(c fiber.Ctx) error {
	propertyID := c.Params("id")
	tour, err := h.svc.Get(c.Context(), propertyID)
	if err != nil {
		h.log.Error("get tour", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка получения тура")
	}
	if tour == nil {
		return c.JSON(fiber.Map{"tour": nil})
	}
	return c.JSON(fiber.Map{"tour": tour})
}

// Upload — POST /api/properties/:id/tour (JWTAuth+host)
func (h *TourHandler) Upload(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	// Fiber v3: c.FormFile возвращает *multipart.FileHeader
	header, err := c.FormFile("photo")
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "файл panorama обязателен")
	}
	file, err := header.Open()
	if err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "не удалось открыть файл")
	}
	defer file.Close()

	tour, err := h.svc.Upload(c.Context(), propertyID, hostID, file, header)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "объект не найден")
		case errors.Is(err, services.ErrInvalidPanorama):
			return fiber.NewError(fiber.StatusBadRequest, err.Error())
		case errors.Is(err, services.ErrPanoramaTooSmall):
			return fiber.NewError(fiber.StatusBadRequest, err.Error())
		case errors.Is(err, services.ErrFileTooLarge):
			return fiber.NewError(fiber.StatusBadRequest, "файл слишком большой")
		}
		h.log.Error("upload tour", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка загрузки тура")
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"tour": tour})
}

// UpdateHotspots — PATCH /api/properties/:id/tour/hotspots (JWTAuth+host)
func (h *TourHandler) UpdateHotspots(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	var body struct {
		Hotspots []models.TourHotspot `json:"hotspots"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "неверный формат hotspots")
	}

	tour, err := h.svc.UpdateHotspots(c.Context(), propertyID, hostID, body.Hotspots)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "тур не найден")
		}
		h.log.Error("update hotspots", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка обновления hotspots")
	}

	return c.JSON(fiber.Map{"tour": tour})
}

// ToggleTour — PATCH /api/properties/:id/tour/toggle (JWTAuth+host)
func (h *TourHandler) ToggleTour(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	var body struct {
		Enabled bool `json:"enabled"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "неверный формат запроса")
	}

	tour, err := h.svc.Toggle(c.Context(), propertyID, hostID, body.Enabled)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "тур не найден")
		}
		h.log.Error("toggle tour", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка переключения тура")
	}

	return c.JSON(fiber.Map{"tour": tour})
}

// DeleteTour — DELETE /api/properties/:id/tour (JWTAuth+host)
func (h *TourHandler) DeleteTour(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	err := h.svc.Delete(c.Context(), propertyID, hostID)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, services.ErrNoTour):
			return fiber.NewError(fiber.StatusNotFound, "тур не найден")
		}
		h.log.Error("delete tour", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка удаления тура")
	}

	return c.SendStatus(fiber.StatusNoContent)
}

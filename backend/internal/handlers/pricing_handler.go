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

// PricingHandler — HTTP-обработчики pricing rules.
type PricingHandler struct {
	svc *services.PricingService
	log *zap.Logger
}

func NewPricingHandler(svc *services.PricingService, log *zap.Logger) *PricingHandler {
	return &PricingHandler{svc: svc, log: log}
}

// CreateRule — POST /api/pricing-rules
func (h *PricingHandler) CreateRule(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)

	var input services.CreatePricingRuleInput
	if err := c.Bind().JSON(&input); err != nil {
		return fiber.NewError(fiber.StatusBadRequest, "неверный формат запроса")
	}

	// Валидация типа правила
	validTypes := map[models.PricingRuleType]bool{
		models.RuleWeekend:    true,
		models.RuleSeason:     true,
		models.RuleLastMinute: true,
		models.RuleEarlyBird:  true,
		models.RuleOccupancy:  true,
	}
	if !validTypes[input.Type] {
		return fiber.NewError(fiber.StatusBadRequest, "неверный тип правила")
	}

	if input.PropertyID == "" {
		return fiber.NewError(fiber.StatusBadRequest, "property_id обязателен")
	}

	rule, err := h.svc.CreateRule(c.Context(), hostID, input)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "объект не найден")
		}
		h.log.Error("create pricing rule", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка создания правила")
	}

	return c.Status(fiber.StatusCreated).JSON(rule)
}

// ListRules — GET /api/pricing-rules?property_id=:id
func (h *PricingHandler) ListRules(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	propertyID := c.Query("property_id")
	if propertyID == "" {
		return fiber.NewError(fiber.StatusBadRequest, "property_id обязателен")
	}

	rules, err := h.svc.ListRules(c.Context(), propertyID, hostID)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав на объект")
		case errors.Is(err, repository.ErrNotFound):
			return fiber.NewError(fiber.StatusNotFound, "объект не найден")
		}
		h.log.Error("list pricing rules", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка получения правил")
	}

	return c.JSON(fiber.Map{"data": rules})
}

// DeleteRule — DELETE /api/pricing-rules/:id
func (h *PricingHandler) DeleteRule(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	err := h.svc.DeleteRule(c.Context(), id, hostID)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotOwner):
			return fiber.NewError(fiber.StatusForbidden, "нет прав")
		}
		h.log.Error("delete pricing rule", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка удаления правила")
	}

	return c.SendStatus(fiber.StatusNoContent)
}

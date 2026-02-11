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

// CollectionHandler — хендлеры для /api/collections.
type CollectionHandler struct {
	svc *services.CollectionService
	log *zap.Logger
}

func NewCollectionHandler(svc *services.CollectionService, log *zap.Logger) *CollectionHandler {
	return &CollectionHandler{svc: svc, log: log}
}

// List GET /api/collections
func (h *CollectionHandler) List(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	colls, err := h.svc.List(c.Context(), userID)
	if err != nil {
		h.log.Error("collection: list", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения коллекций"})
	}
	if colls == nil {
		colls = []*models.Collection{}
	}
	// Все property_id сохранённые пользователем — для WishlistButton
	savedIDs, err := h.svc.GetSavedPropertyIDs(c.Context(), userID)
	if err != nil {
		savedIDs = []string{}
	}
	if savedIDs == nil {
		savedIDs = []string{}
	}
	return c.JSON(fiber.Map{"data": colls, "saved_property_ids": savedIDs})
}

// Create POST /api/collections
func (h *CollectionHandler) Create(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)

	var body struct {
		Name     string `json:"name"`
		IsPublic bool   `json:"is_public"`
	}
	if err := c.Bind().JSON(&body); err != nil || body.Name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "name обязателен"})
	}

	coll, err := h.svc.Create(c.Context(), userID, body.Name, body.IsPublic)
	if err != nil {
		h.log.Error("collection: create", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка создания коллекции"})
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"collection": coll})
}

// Update PATCH /api/collections/:id
func (h *CollectionHandler) Update(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	var body struct {
		Name     string `json:"name"`
		IsPublic bool   `json:"is_public"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}

	coll, err := h.svc.Update(c.Context(), id, userID, body.Name, body.IsPublic)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "коллекция не найдена"})
		}
		h.log.Error("collection: update", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления"})
	}
	return c.JSON(fiber.Map{"collection": coll})
}

// Delete DELETE /api/collections/:id
func (h *CollectionHandler) Delete(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	if err := h.svc.Delete(c.Context(), id, userID); err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "коллекция не найдена"})
		}
		h.log.Error("collection: delete", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// RemoveFromAll DELETE /api/collections/items?property_id=...
func (h *CollectionHandler) RemoveFromAll(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	propID := c.Query("property_id")
	if propID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "property_id обязателен"})
	}
	if err := h.svc.RemoveFromAllCollections(c.Context(), userID, propID); err != nil {
		h.log.Error("collection: remove from all", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// CheckProperty GET /api/collections/check?property_id=...
func (h *CollectionHandler) CheckProperty(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	propID := c.Query("property_id")
	if propID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "property_id обязателен"})
	}
	ids, err := h.svc.GetCollectionIDsForProperty(c.Context(), userID, propID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка"})
	}
	if ids == nil {
		ids = []string{}
	}
	return c.JSON(fiber.Map{"collection_ids": ids})
}

// GetItems GET /api/collections/:id/items
func (h *CollectionHandler) GetItems(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	_, props, err := h.svc.GetWithItems(c.Context(), id, userID)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "коллекция не найдена"})
		}
		h.log.Error("collection: get items", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения"})
	}
	if props == nil {
		props = []*models.Property{}
	}
	return c.JSON(fiber.Map{"properties": props})
}

// AddItem POST /api/collections/:id/items
func (h *CollectionHandler) AddItem(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	collID := c.Params("id")

	var body struct {
		PropertyID string `json:"property_id"`
	}
	if err := c.Bind().JSON(&body); err != nil || body.PropertyID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "property_id обязателен"})
	}

	if err := h.svc.AddItem(c.Context(), collID, userID, body.PropertyID); err != nil {
		switch {
		case errors.Is(err, repository.ErrNotFound):
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "коллекция не найдена"})
		case errors.Is(err, repository.ErrNotOwner):
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
		}
		h.log.Error("collection: add item", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка добавления"})
	}
	return c.SendStatus(fiber.StatusCreated)
}

// RemoveItem DELETE /api/collections/:id/items/:pid
func (h *CollectionHandler) RemoveItem(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	collID := c.Params("id")
	propID := c.Params("pid")

	if err := h.svc.RemoveItem(c.Context(), collID, userID, propID); err != nil {
		switch {
		case errors.Is(err, repository.ErrNotFound):
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "не найдено"})
		case errors.Is(err, repository.ErrNotOwner):
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
		}
		h.log.Error("collection: remove item", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// ListPublic GET /api/collections/public
func (h *CollectionHandler) ListPublic(c fiber.Ctx) error {
	// Если авторизован — исключаем свои коллекции из ленты
	userID := ""
	if id := middleware.UserIDFromCtx(c); id != "" {
		userID = id
	}
	limit := 20
	offset := 0
	if v, err := strconv.Atoi(c.Query("offset")); err == nil && v > 0 {
		offset = v
	}

	colls, err := h.svc.ListPublic(c.Context(), userID, limit, offset)
	if err != nil {
		h.log.Error("collection: list public", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения"})
	}
	if colls == nil {
		colls = []*models.Collection{}
	}
	return c.JSON(fiber.Map{"data": colls})
}

// GetShared GET /api/collections/shared/:token
func (h *CollectionHandler) GetShared(c fiber.Ctx) error {
	token := c.Params("token")
	coll, props, err := h.svc.GetShared(c.Context(), token)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "коллекция не найдена"})
		}
		h.log.Error("collection: shared", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения"})
	}
	if props == nil {
		props = []*models.Property{}
	}
	return c.JSON(fiber.Map{"collection": coll, "properties": props})
}

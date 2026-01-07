package handlers

import (
	"strconv"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// SearchHandler — обработчик быстрого FTS поиска.
type SearchHandler struct {
	repo *repository.PropertyRepository
	log  *zap.Logger
}

func NewSearchHandler(repo *repository.PropertyRepository, log *zap.Logger) *SearchHandler {
	return &SearchHandler{repo: repo, log: log}
}

// Search — GET /api/search?q=...&limit=10
// Быстрый полнотекстовый поиск для голосового ввода, без пагинации.
func (h *SearchHandler) Search(c fiber.Ctx) error {
	q := c.Query("q")
	if q == "" {
		return c.JSON(fiber.Map{"data": []*models.Property{}})
	}

	limit := 10
	if l, err := strconv.Atoi(c.Query("limit")); err == nil && l > 0 && l <= 50 {
		limit = l
	}

	results, err := h.repo.SearchFTS(c.Context(), q, limit)
	if err != nil {
		h.log.Error("search fts", zap.Error(err))
		return fiber.NewError(fiber.StatusInternalServerError, "ошибка поиска")
	}

	if results == nil {
		results = []*models.Property{}
	}

	return c.JSON(fiber.Map{"data": results})
}

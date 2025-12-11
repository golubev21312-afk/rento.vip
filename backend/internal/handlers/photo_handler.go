package handlers

import (
	"errors"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// PhotoHandler — хендлеры для загрузки, сортировки и удаления фото объектов.
type PhotoHandler struct {
	svc *services.PropertyService
	cfg *config.Config
	log *zap.Logger
}

func NewPhotoHandler(svc *services.PropertyService, cfg *config.Config, log *zap.Logger) *PhotoHandler {
	return &PhotoHandler{svc: svc, cfg: cfg, log: log}
}

// Upload POST /api/properties/:id/photos
// multipart/form-data, поле "photos" — до 10 файлов за раз (JPEG, PNG, WebP).
func (h *PhotoHandler) Upload(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)
	reqID := middleware.RequestIDFromCtx(c)

	form, err := c.MultipartForm()
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный multipart запрос"})
	}

	files := form.File["photos"]
	if len(files) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "поле photos обязательно"})
	}

	photos, err := h.svc.UploadPhotos(c.Context(), propertyID, hostID, files)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotFound):
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "объект не найден"})
		case errors.Is(err, repository.ErrNotOwner):
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
		case errors.Is(err, services.ErrTooManyPhotos):
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "превышен лимит 10 фотографий"})
		case errors.Is(err, services.ErrInvalidFile):
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неподдерживаемый формат файла"})
		case errors.Is(err, services.ErrFileTooLarge):
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "файл слишком большой"})
		}
		h.log.Error("upload photos", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка загрузки"})
	}

	h.log.Info("photos uploaded",
		zap.String("property_id", propertyID),
		zap.Int("count", len(photos)),
		zap.String("request_id", reqID),
	)
	return c.Status(fiber.StatusCreated).JSON(photos)
}

// Reorder PATCH /api/properties/:id/photos/reorder
// Body: [{"id": "uuid", "sort_order": 0}, ...]
func (h *PhotoHandler) Reorder(c fiber.Ctx) error {
	propertyID := c.Params("id")
	hostID := middleware.UserIDFromCtx(c)

	var items []repository.PhotoReorderItem
	if err := c.Bind().JSON(&items); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}
	if len(items) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "пустой список"})
	}

	if err := h.svc.ReorderPhotos(c.Context(), propertyID, hostID, items); err != nil {
		if errors.Is(err, repository.ErrNotOwner) || errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сортировки"})
	}
	return c.JSON(fiber.Map{"message": "порядок обновлён"})
}

// DeletePhoto DELETE /api/properties/:id/photos/:pid
func (h *PhotoHandler) DeletePhoto(c fiber.Ctx) error {
	propertyID := c.Params("id")
	photoID := c.Params("pid")
	hostID := middleware.UserIDFromCtx(c)

	if err := h.svc.DeletePhoto(c.Context(), photoID, propertyID, hostID); err != nil {
		if errors.Is(err, repository.ErrNotOwner) || errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет прав или фото не найдено"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

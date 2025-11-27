package handlers

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/disintegration/imaging"
	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// MeHandler — хендлеры для /api/me/*.
type MeHandler struct {
	users *repository.UserRepository
	auth  *services.AuthService
	cfg   *config.Config
	log   *zap.Logger
}

func NewMeHandler(
	users *repository.UserRepository,
	auth *services.AuthService,
	cfg *config.Config,
	log *zap.Logger,
) *MeHandler {
	return &MeHandler{users: users, auth: auth, cfg: cfg, log: log}
}

// GetMe GET /api/me
func (h *MeHandler) GetMe(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	user, err := h.users.GetByID(c.Context(), userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения профиля"})
	}
	return c.JSON(user)
}

// UpdateMe PATCH /api/me
// Whitelist полей: name, phone, locale, timezone.
func (h *MeHandler) UpdateMe(c fiber.Ctx) error {
	reqID := middleware.RequestIDFromCtx(c)
	userID := middleware.UserIDFromCtx(c)

	var req struct {
		Name     *string `json:"name"`
		Phone    *string `json:"phone"`
		Locale   *string `json:"locale"`
		Timezone *string `json:"timezone"`
	}
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}

	// Читаем текущий профиль — заполняем не переданные поля
	current, err := h.users.GetByID(c.Context(), userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения профиля"})
	}

	name := current.Name
	if req.Name != nil {
		if len(strings.TrimSpace(*req.Name)) < 2 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "имя не менее 2 символов"})
		}
		name = strings.TrimSpace(*req.Name)
	}

	phone := current.Phone
	if req.Phone != nil {
		phone = req.Phone
	}

	locale := current.Locale
	if req.Locale != nil {
		if !isValidLocale(*req.Locale) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверная локаль (ru, en, de)"})
		}
		locale = *req.Locale
	}

	timezone := current.Timezone
	if req.Timezone != nil {
		timezone = *req.Timezone
	}

	if err := h.users.UpdateProfile(c.Context(), userID, name, phone, locale, timezone); err != nil {
		h.log.Error("update profile", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления профиля"})
	}

	updated, err := h.users.GetByID(c.Context(), userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения профиля"})
	}
	return c.JSON(updated)
}

// UploadAvatar POST /api/me/avatar
// Принимает multipart/form-data, поле "avatar" (JPEG или PNG, макс 5MB).
// Ресайзит до 200×200 (crop-to-fit, Lanczos), сохраняет как JPEG.
func (h *MeHandler) UploadAvatar(c fiber.Ctx) error {
	reqID := middleware.RequestIDFromCtx(c)
	userID := middleware.UserIDFromCtx(c)

	file, err := c.FormFile("avatar")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "файл не найден (поле: avatar)"})
	}

	if file.Size > 5*1024*1024 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "файл слишком большой (макс 5MB)"})
	}

	f, err := file.Open()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка открытия файла"})
	}
	defer f.Close()

	// Проверка magic bytes: читаем первые 12 байт
	magic := make([]byte, 12)
	if _, err := f.Read(magic); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "не удалось прочитать файл"})
	}
	if !isAllowedAvatarMagic(magic) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "формат не поддерживается (JPEG или PNG)"})
	}

	// Возвращаемся в начало для imaging.Decode
	if _, err := f.Seek(0, 0); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обработки файла"})
	}

	// Декодирование + ресайз 200×200 Lanczos crop-to-fit
	src, err := imaging.Decode(f, imaging.AutoOrientation(true))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "не удалось декодировать изображение"})
	}
	resized := imaging.Fill(src, 200, 200, imaging.Center, imaging.Lanczos)

	// Создаём директорию и сохраняем
	avatarDir := filepath.Join(h.cfg.Storage.Path, "avatars")
	if err := os.MkdirAll(avatarDir, 0755); err != nil {
		h.log.Error("create avatar dir", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сохранения файла"})
	}

	filename := fmt.Sprintf("%s.jpg", uuid.New().String())
	destPath := filepath.Join(avatarDir, filename)

	if err := imaging.Save(resized, destPath, imaging.JPEGQuality(85)); err != nil {
		h.log.Error("save avatar file", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сохранения файла"})
	}

	avatarURL := fmt.Sprintf("/uploads/avatars/%s", filename)
	if err := h.users.UpdateAvatar(c.Context(), userID, avatarURL); err != nil {
		h.log.Error("update avatar db", zap.Error(err), zap.String("request_id", reqID))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления аватара"})
	}

	h.log.Info("avatar uploaded",
		zap.String("user_id", userID),
		zap.String("file", filename),
		zap.String("request_id", reqID),
	)

	return c.JSON(fiber.Map{"avatar_url": avatarURL})
}

// GetSettings GET /api/me/settings
func (h *MeHandler) GetSettings(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	user, err := h.users.GetByID(c.Context(), userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка"})
	}
	return c.JSON(fiber.Map{
		"locale":            user.Locale,
		"timezone":          user.Timezone,
		"push_subscription": user.PushSubscription,
	})
}

// UpdateSettings PATCH /api/me/settings
func (h *MeHandler) UpdateSettings(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)

	var req struct {
		Locale   *string `json:"locale"`
		Timezone *string `json:"timezone"`
	}
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}

	current, err := h.users.GetByID(c.Context(), userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка"})
	}

	locale := current.Locale
	if req.Locale != nil {
		if !isValidLocale(*req.Locale) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверная локаль (ru, en, de)"})
		}
		locale = *req.Locale
	}

	timezone := current.Timezone
	if req.Timezone != nil {
		timezone = *req.Timezone
	}

	if err := h.users.UpdateProfile(c.Context(), userID, current.Name, current.Phone, locale, timezone); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления настроек"})
	}

	return c.JSON(fiber.Map{"locale": locale, "timezone": timezone})
}

// SubscribePush POST /api/push/subscribe
func (h *MeHandler) SubscribePush(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)

	var req struct {
		Subscription string `json:"subscription"`
	}
	if err := c.Bind().JSON(&req); err != nil || req.Subscription == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "subscription обязателен"})
	}

	if err := h.users.UpdatePushSubscription(c.Context(), userID, &req.Subscription); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка подписки"})
	}

	return c.JSON(fiber.Map{"message": "подписка сохранена"})
}

// UploadVerificationDocs POST /api/me/verification
// Принимает id_document и selfie (JPEG, PNG, max 10MB каждый).
// Обновляет guest_verification_status → 'pending'.
func (h *MeHandler) UploadVerificationDocs(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)

	form, err := c.MultipartForm()
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный multipart запрос"})
	}

	dir := h.cfg.Storage.Path + "/documents/users/" + userID
	if err := os.MkdirAll(dir, 0755); err != nil {
		h.log.Error("verification: mkdir", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сохранения"})
	}

	allowedExts := map[string]bool{".pdf": true, ".jpg": true, ".jpeg": true, ".png": true}
	for _, field := range []string{"id_document", "selfie"} {
		files := form.File[field]
		if len(files) == 0 {
			continue
		}
		f := files[0]
		if f.Size > 10*1024*1024 {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": field + ": файл слишком большой"})
		}
		ext := strings.ToLower(filepath.Ext(f.Filename))
		if !allowedExts[ext] {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": field + ": неподдерживаемый формат"})
		}
		if err := c.SaveFile(f, dir+"/"+field+ext); err != nil {
			h.log.Error("verification: save", zap.String("field", field), zap.Error(err))
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка сохранения файла"})
		}
	}

	// Меняем статус верификации гостя
	if err := h.users.UpdateGuestVerificationStatus(c.Context(), userID, "pending"); err != nil {
		h.log.Error("verification: set pending", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления статуса"})
	}

	return c.JSON(fiber.Map{"guest_verification_status": "pending"})
}

// ── Helpers ───────────────────────────────────────────────────

// isAllowedAvatarMagic проверяет magic bytes для JPEG и PNG.
func isAllowedAvatarMagic(b []byte) bool {
	if len(b) < 4 {
		return false
	}
	// JPEG: FF D8 FF
	if b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF {
		return true
	}
	// PNG: 89 50 4E 47
	if b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47 {
		return true
	}
	return false
}

// isValidLocale проверяет допустимые коды локали.
func isValidLocale(locale string) bool {
	switch locale {
	case "ru", "en", "de":
		return true
	}
	return false
}

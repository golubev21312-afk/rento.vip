package handlers

import (
	"errors"
	"os"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// AdminHandler — хендлеры панели администратора.
type AdminHandler struct {
	propRepo  *repository.PropertyRepository
	userRepo  *repository.UserRepository
	notifSvc  *services.NotificationService
	pool      *db.Pool
	cfg       *config.Config
	log       *zap.Logger
}

func NewAdminHandler(
	propRepo *repository.PropertyRepository,
	userRepo *repository.UserRepository,
	notifSvc *services.NotificationService,
	pool *db.Pool,
	cfg *config.Config,
	log *zap.Logger,
) *AdminHandler {
	return &AdminHandler{
		propRepo: propRepo,
		userRepo: userRepo,
		notifSvc: notifSvc,
		pool:     pool,
		cfg:      cfg,
		log:      log,
	}
}

// VerifyProperty PATCH /api/admin/properties/:id/verify
// Body: { status: "verified"|"rejected", reason?: string }
func (h *AdminHandler) VerifyProperty(c fiber.Ctx) error {
	id := c.Params("id")

	var body struct {
		Status string  `json:"status"`
		Reason *string `json:"reason"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}
	if body.Status != "verified" && body.Status != "rejected" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "status должен быть verified или rejected"})
	}

	// Обновляем статус верификации
	_, err := h.pool.Exec(c.Context(),
		`UPDATE properties SET verification_status=$1 WHERE id=$2`,
		body.Status, id)
	if err != nil {
		h.log.Error("admin: verify property", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления"})
	}

	// Уведомляем хозяина
	var hostID, slug string
	_ = h.pool.QueryRow(c.Context(),
		`SELECT host_id, slug FROM properties WHERE id=$1`, id).Scan(&hostID, &slug)

	if hostID != "" {
		title := "Объект верифицирован"
		body2 := "Ваш объект прошёл проверку и получил статус 'Верифицировано'"
		if body.Status == "rejected" {
			title = "Верификация отклонена"
			reason := "без указания причины"
			if body.Reason != nil {
				reason = *body.Reason
			}
			body2 = "Верификация вашего объекта отклонена: " + reason
		}
		link := "/properties/" + slug
		_, _ = h.notifSvc.Notify(c.Context(), hostID, "verification", title, body2, &link, nil)
	}

	return c.JSON(fiber.Map{"status": body.Status})
}

// VerifyGuest PATCH /api/admin/users/:id/verify
func (h *AdminHandler) VerifyGuest(c fiber.Ctx) error {
	id := c.Params("id")

	var body struct {
		Status string  `json:"status"`
		Reason *string `json:"reason"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}
	if body.Status != "verified" && body.Status != "rejected" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "status должен быть verified или rejected"})
	}

	_, err := h.pool.Exec(c.Context(),
		`UPDATE users SET guest_verification_status=$1 WHERE id=$2`,
		body.Status, id)
	if err != nil {
		h.log.Error("admin: verify guest", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления"})
	}

	title := "Верификация пройдена"
	bodyMsg := "Ваш профиль верифицирован"
	if body.Status == "rejected" {
		title = "Верификация отклонена"
		reason := "без указания причины"
		if body.Reason != nil {
			reason = *body.Reason
		}
		bodyMsg = "Верификация профиля отклонена: " + reason
	}
	_, _ = h.notifSvc.Notify(c.Context(), id, "verification", title, bodyMsg, nil, nil)

	return c.JSON(fiber.Map{"status": body.Status})
}

// ListUsers GET /api/admin/users
func (h *AdminHandler) ListUsers(c fiber.Ctx) error {
	rows, err := h.pool.QueryRows(c.Context(), `
		SELECT id, email, role, name, verified, guest_verification_status,
		       is_blocked, created_at
		FROM users ORDER BY created_at DESC LIMIT 100`)
	if err != nil {
		h.log.Error("admin: list users", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения пользователей"})
	}
	defer rows.Close()

	type userRow struct {
		ID                      string    `json:"id"`
		Email                   string    `json:"email"`
		Role                    string    `json:"role"`
		Name                    string    `json:"name"`
		Verified                bool      `json:"verified"`
		GuestVerificationStatus string    `json:"guest_verification_status"`
		IsBlocked               bool      `json:"is_blocked"`
		CreatedAt               time.Time `json:"created_at"`
	}

	var users []userRow
	for rows.Next() {
		var u userRow
		if err := rows.Scan(&u.ID, &u.Email, &u.Role, &u.Name,
			&u.Verified, &u.GuestVerificationStatus, &u.IsBlocked, &u.CreatedAt); err != nil {
			h.log.Error("admin: scan user row", zap.Error(err))
			continue
		}
		users = append(users, u)
	}
	if users == nil {
		users = []userRow{}
	}
	return c.JSON(fiber.Map{"data": users})
}

// ListProperties GET /api/admin/properties
func (h *AdminHandler) ListProperties(c fiber.Ctx) error {
	rows, err := h.pool.QueryRows(c.Context(), `
		SELECT p.id, p.title, p.city, p.status, p.verification_status,
		       p.host_id, u.name AS host_name, p.created_at
		FROM properties p
		JOIN users u ON u.id = p.host_id
		WHERE p.status != 'deleted'
		ORDER BY p.created_at DESC LIMIT 100`)
	if err != nil {
		h.log.Error("admin: list properties", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения объектов"})
	}
	defer rows.Close()

	type propRow struct {
		ID                 string    `json:"id"`
		Title              string    `json:"title"`
		City               string    `json:"city"`
		Status             string    `json:"status"`
		VerificationStatus string    `json:"verification_status"`
		HostID             string    `json:"host_id"`
		HostName           string    `json:"host_name"`
		CreatedAt          time.Time `json:"created_at"`
	}

	var props []propRow
	for rows.Next() {
		var p propRow
		if err := rows.Scan(&p.ID, &p.Title, &p.City, &p.Status,
			&p.VerificationStatus, &p.HostID, &p.HostName, &p.CreatedAt); err != nil {
			h.log.Error("admin: scan prop row", zap.Error(err))
			continue
		}
		props = append(props, p)
	}
	if props == nil {
		props = []propRow{}
	}
	return c.JSON(fiber.Map{"data": props})
}

// UpdateUserStatus PATCH /api/admin/users/:id/status
func (h *AdminHandler) UpdateUserStatus(c fiber.Ctx) error {
	id := c.Params("id")

	var body struct {
		Role string `json:"role"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}

	validRoles := map[string]bool{"guest": true, "host": true, "admin": true}
	if !validRoles[body.Role] {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверная роль"})
	}

	_, err := h.pool.Exec(c.Context(), `UPDATE users SET role=$1 WHERE id=$2`, body.Role, id)
	if err != nil {
		h.log.Error("admin: update user role", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления"})
	}
	return c.JSON(fiber.Map{"role": body.Role})
}

// ListPendingVerifications GET /api/admin/verifications
func (h *AdminHandler) ListPendingVerifications(c fiber.Ctx) error {
	// Объекты на верификации
	propRows, err := h.pool.QueryRows(c.Context(), `
		SELECT p.id, p.title, p.host_id, u.name AS host_name, p.created_at
		FROM properties p
		JOIN users u ON u.id = p.host_id
		WHERE p.verification_status='pending'
		ORDER BY p.created_at ASC`)
	if err != nil {
		h.log.Error("admin: pending verif properties", zap.Error(err))
	}

	type pendingProp struct {
		ID          string    `json:"id"`
		Title       string    `json:"title"`
		HostID      string    `json:"host_id"`
		HostName    string    `json:"host_name"`
		CreatedAt   time.Time `json:"created_at"`
		DocumentURL string    `json:"document_url"`
	}

	var pendingProps []pendingProp
	if propRows != nil {
		defer propRows.Close()
		for propRows.Next() {
			var p pendingProp
			if err := propRows.Scan(&p.ID, &p.Title, &p.HostID, &p.HostName, &p.CreatedAt); err != nil {
				h.log.Error("admin: scan pending prop", zap.Error(err))
				continue
			}
			// Ищем загруженный документ
			p.DocumentURL = findDocURL(h.cfg.Storage.Path+"/documents/"+p.ID, "/uploads/documents/"+p.ID, "document")
			pendingProps = append(pendingProps, p)
		}
	}

	// Гости на верификации
	userRows, err := h.pool.QueryRows(c.Context(), `
		SELECT id, name, email, created_at
		FROM users WHERE guest_verification_status='pending'
		ORDER BY created_at ASC`)
	if err != nil {
		h.log.Error("admin: pending verif guests", zap.Error(err))
	}

	type pendingGuest struct {
		ID             string    `json:"id"`
		Name           string    `json:"name"`
		Email          string    `json:"email"`
		CreatedAt      time.Time `json:"created_at"`
		IDDocumentURL  string    `json:"id_document_url"`
		SelfieURL      string    `json:"selfie_url"`
	}

	var pendingGuests []pendingGuest
	if userRows != nil {
		defer userRows.Close()
		for userRows.Next() {
			var u pendingGuest
			if err := userRows.Scan(&u.ID, &u.Name, &u.Email, &u.CreatedAt); err != nil {
				h.log.Error("admin: scan pending guest", zap.Error(err))
				continue
			}
			userDocDir := h.cfg.Storage.Path + "/documents/users/" + u.ID
			userDocURL := "/uploads/documents/users/" + u.ID
			u.IDDocumentURL = findDocURL(userDocDir, userDocURL, "id_document")
			u.SelfieURL = findDocURL(userDocDir, userDocURL, "selfie")
			pendingGuests = append(pendingGuests, u)
		}
	}

	if pendingProps == nil {
		pendingProps = []pendingProp{}
	}
	if pendingGuests == nil {
		pendingGuests = []pendingGuest{}
	}

	return c.JSON(fiber.Map{
		"properties": pendingProps,
		"guests":     pendingGuests,
	})
}

// UploadPropertyVerificationDoc POST /api/properties/:id/verification
func (h *AdminHandler) UploadPropertyVerificationDoc(c fiber.Ctx) error {
	// Эта функция является заглушкой — загрузка документов обрабатывается в property_handler
	_ = errors.New("not implemented here")
	return c.Status(fiber.StatusNotImplemented).JSON(fiber.Map{"error": "используйте property_handler"})
}

// BlockUser PATCH /api/admin/users/:id/block
// Body: { blocked: true|false }
func (h *AdminHandler) BlockUser(c fiber.Ctx) error {
	id := c.Params("id")

	var body struct {
		Blocked bool `json:"blocked"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}

	_, err := h.pool.Exec(c.Context(),
		`UPDATE users SET is_blocked=$1 WHERE id=$2`, body.Blocked, id)
	if err != nil {
		h.log.Error("admin: block user", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления"})
	}
	return c.JSON(fiber.Map{"is_blocked": body.Blocked})
}

// DeleteUser DELETE /api/admin/users/:id
func (h *AdminHandler) DeleteUser(c fiber.Ctx) error {
	id := c.Params("id")

	_, err := h.pool.Exec(c.Context(), `DELETE FROM users WHERE id=$1`, id)
	if err != nil {
		h.log.Error("admin: delete user", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.JSON(fiber.Map{"deleted": true})
}

// ListSupportChats GET /api/admin/support
// Возвращает все support-беседы с последним сообщением.
func (h *AdminHandler) ListSupportChats(c fiber.Ctx) error {
	rows, err := h.pool.QueryRows(c.Context(), `
		SELECT c.id, c.created_at,
		       u.id AS user_id, u.name AS user_name, u.email AS user_email,
		       (SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_msg,
		       (SELECT created_at FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_at
		FROM conversations c
		JOIN users u ON u.id = c.guest_id
		WHERE c.is_support = true
		ORDER BY last_at DESC NULLS LAST`)
	if err != nil {
		h.log.Error("admin: list support chats", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка загрузки"})
	}
	defer rows.Close()

	type chatRow struct {
		ID        string     `json:"id"`
		CreatedAt time.Time  `json:"created_at"`
		UserID    string     `json:"user_id"`
		UserName  string     `json:"user_name"`
		UserEmail string     `json:"user_email"`
		LastMsg   *string    `json:"last_msg"`
		LastAt    *time.Time `json:"last_at"`
	}

	var chats []chatRow
	for rows.Next() {
		var ch chatRow
		if err := rows.Scan(&ch.ID, &ch.CreatedAt, &ch.UserID, &ch.UserName, &ch.UserEmail, &ch.LastMsg, &ch.LastAt); err != nil {
			h.log.Error("admin: scan support chat", zap.Error(err))
			continue
		}
		chats = append(chats, ch)
	}
	if chats == nil {
		chats = []chatRow{}
	}
	return c.JSON(fiber.Map{"data": chats})
}

// findDocURL ищет файл {prefix}.{ext} в директории dir.
// Возвращает URL-путь urlBase+"/"+prefix+ext или "" если не найдено.
func findDocURL(dir, urlBase, prefix string) string {
	for _, ext := range []string{".pdf", ".jpg", ".jpeg", ".png"} {
		if _, err := os.Stat(dir + "/" + prefix + ext); err == nil {
			return urlBase + "/" + prefix + ext
		}
	}
	return ""
}

// Убеждаемся что models импортирован
var _ = models.Property{}

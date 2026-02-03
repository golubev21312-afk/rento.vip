package handlers

import (
	"context"
	"encoding/json"
	"errors"

	fwebsocket "github.com/fasthttp/websocket"
	"github.com/gofiber/fiber/v3"
	"github.com/google/uuid"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	wsHub "github.com/rentfolio/backend/internal/websocket"
	"github.com/valyala/fasthttp"
	"go.uber.org/zap"
)

// upgrader настройки WebSocket для fasthttp.
var wsUpgrader = fwebsocket.FastHTTPUpgrader{
	CheckOrigin: func(ctx *fasthttp.RequestCtx) bool { return true }, // CORS проверяется на уровне middleware
}

// ChatHandler — хендлеры чата и WebSocket.
type ChatHandler struct {
	svc *services.ChatService
	hub *wsHub.Hub
	cfg *config.Config
	log *zap.Logger
}

func NewChatHandler(svc *services.ChatService, hub *wsHub.Hub, cfg *config.Config, log *zap.Logger) *ChatHandler {
	return &ChatHandler{svc: svc, hub: hub, cfg: cfg, log: log}
}

// ListConversations GET /api/conversations
func (h *ChatHandler) ListConversations(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	convs, err := h.svc.ListConversations(c.Context(), userID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения диалогов"})
	}
	if convs == nil {
		convs = []*repository.ConversationWithMeta{}
	}
	return c.JSON(fiber.Map{"data": convs})
}

// StartConversation POST /api/conversations
// Body: { property_id?, host_id, booking_id? }
func (h *ChatHandler) StartConversation(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)

	var body struct {
		PropertyID *string `json:"property_id"`
		HostID     string  `json:"host_id"`
		GuestID    *string `json:"guest_id"`
		BookingID  *string `json:"booking_id"`
	}
	if err := c.Bind().JSON(&body); err != nil || body.HostID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "host_id обязателен"})
	}

	conv, err := h.svc.GetOrCreateConversation(c.Context(), userID, body.HostID, body.GuestID, body.PropertyID, body.BookingID)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(conv)
}

// StartSupportChat POST /api/support/conversation
// Создаёт или возвращает support-диалог текущего пользователя с администратором.
func (h *ChatHandler) StartSupportChat(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	conv, err := h.svc.GetOrCreateSupportConversation(c.Context(), userID)
	if err != nil {
		h.log.Error("chat: start support", zap.String("user_id", userID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка создания диалога поддержки"})
	}
	return c.JSON(conv)
}

// ListMessages GET /api/conversations/:id/messages
func (h *ChatHandler) ListMessages(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	convID := c.Params("id")
	cursor := c.Query("cursor")

	msgs, next, err := h.svc.ListMessages(c.Context(), userID, convID, cursor, 50)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "диалог не найден"})
		}
		if errors.Is(err, services.ErrBookingNotOwner) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет доступа"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения сообщений"})
	}
	if msgs == nil {
		msgs = []*models.Message{}
	}
	return c.JSON(fiber.Map{
		"data":     msgs,
		"cursor":   next,
		"has_more": next != "",
	})
}

// DeleteConversation DELETE /api/conversations/:id
func (h *ChatHandler) DeleteConversation(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	convID := c.Params("id")
	if err := h.svc.DeleteConversation(c.Context(), userID, convID); err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "диалог не найден"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// MarkRead POST /api/conversations/:id/read
func (h *ChatHandler) MarkRead(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	convID := c.Params("id")
	if err := h.svc.MarkRead(c.Context(), userID, convID); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка отметки прочтения"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// SendMessageHTTP POST /api/conversations/:id/messages
// Резервный HTTP-эндпоинт (если WS недоступен)
func (h *ChatHandler) SendMessageHTTP(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	convID := c.Params("id")

	var body struct {
		Body string `json:"body"`
	}
	if err := c.Bind().JSON(&body); err != nil || body.Body == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "body обязателен"})
	}

	msg, err := h.svc.SendMessage(c.Context(), userID, convID, body.Body)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(msg)
}

// wsIncomingMsg — входящее WebSocket-сообщение.
type wsIncomingMsg struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

// ServeWS GET /api/ws/:convId — WebSocket endpoint.
// JWT передаётся в первом фрейме: {"type":"auth","payload":{"token":"..."}}
func (h *ChatHandler) ServeWS(c fiber.Ctx) error {
	convID := c.Params("convId")
	if convID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "convId обязателен"})
	}

	chatSvc := h.svc
	cfg := h.cfg
	hub := h.hub
	log := h.log

	return wsUpgrader.Upgrade(c.Context(), func(conn *fwebsocket.Conn) {
		defer conn.Close()

		// Первый фрейм — авторизация
		_, raw, err := conn.ReadMessage()
		if err != nil {
			return
		}
		var firstMsg wsIncomingMsg
		if err := json.Unmarshal(raw, &firstMsg); err != nil || firstMsg.Type != "auth" {
			_ = conn.WriteMessage(fwebsocket.TextMessage, []byte(`{"error":"first frame must be auth"}`))
			return
		}

		var authPayload struct {
			Token string `json:"token"`
		}
		if err := json.Unmarshal(firstMsg.Payload, &authPayload); err != nil || authPayload.Token == "" {
			_ = conn.WriteMessage(fwebsocket.TextMessage, []byte(`{"error":"missing token"}`))
			return
		}

		// Валидация JWT
		userID, _, err := middleware.ParseJWT(authPayload.Token, cfg.JWT.Secret)
		if err != nil {
			_ = conn.WriteMessage(fwebsocket.TextMessage, []byte(`{"error":"invalid token"}`))
			return
		}

		client := &wsHub.Client{
			ID:   uuid.New().String(),
			Room: convID,
			Conn: conn,
			Send: make(chan []byte, 256),
		}
		hub.Register(client)

		log.Info("ws: authenticated", zap.String("user_id", userID), zap.String("conv_id", convID))

		hub.ServeClient(client, func(payload []byte) {
			var msg wsIncomingMsg
			if err := json.Unmarshal(payload, &msg); err != nil {
				return
			}
			ctx := context.Background()
			switch msg.Type {
			case "message":
				var p struct {
					Body string `json:"body"`
				}
				if err := json.Unmarshal(msg.Payload, &p); err != nil || p.Body == "" {
					return
				}
				_, _ = chatSvc.SendMessage(ctx, userID, convID, p.Body)
			case "typing":
				chatSvc.BroadcastTyping(convID, userID)
			case "read":
				_ = chatSvc.MarkRead(ctx, userID, convID)
			}
		})
	})
}

package services

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/websocket"
	"go.uber.org/zap"
)

// WSEvent — сообщение передаваемое через WebSocket.
type WSEvent struct {
	Type    string          `json:"type"`    // "message", "typing", "read"
	Payload json.RawMessage `json:"payload"`
}

// ChatService — бизнес-логика чата.
type ChatService struct {
	convRepo  *repository.ConversationRepository
	userRepo  *repository.UserRepository
	notifSvc  *NotificationService
	hub       *websocket.Hub
	log       *zap.Logger
}

func NewChatService(
	convRepo *repository.ConversationRepository,
	userRepo *repository.UserRepository,
	notifSvc *NotificationService,
	hub *websocket.Hub,
	log *zap.Logger,
) *ChatService {
	return &ChatService{
		convRepo: convRepo,
		userRepo: userRepo,
		notifSvc: notifSvc,
		hub:      hub,
		log:      log,
	}
}

// GetOrCreateConversation возвращает или создаёт диалог.
// Если хост инициирует — нужно передать guestID (ID гостя которому пишем).
func (s *ChatService) GetOrCreateConversation(
	ctx context.Context,
	requestingUserID, propertyHostID string,
	guestID *string,
	propertyID, bookingID *string,
) (*models.Conversation, error) {
	hostID := propertyHostID
	convGuestID := requestingUserID

	// Хост инициирует разговор с гостем
	if requestingUserID == propertyHostID {
		if guestID == nil || *guestID == "" {
			return nil, fmt.Errorf("guest_id обязателен когда хост инициирует разговор")
		}
		convGuestID = *guestID
	}

	return s.convRepo.GetOrCreate(ctx, hostID, convGuestID, propertyID, bookingID)
}

// GetOrCreateSupportConversation возвращает или создаёт support-диалог пользователя с администратором.
func (s *ChatService) GetOrCreateSupportConversation(ctx context.Context, userID string) (*models.Conversation, error) {
	return s.convRepo.GetOrCreateSupport(ctx, userID)
}

// ListConversations возвращает диалоги пользователя.
func (s *ChatService) ListConversations(ctx context.Context, userID string) ([]*repository.ConversationWithMeta, error) {
	return s.convRepo.ListByUser(ctx, userID)
}

// GetConversation возвращает диалог, проверяя права доступа.
func (s *ChatService) GetConversation(ctx context.Context, userID, convID string) (*models.Conversation, error) {
	c, err := s.convRepo.GetByID(ctx, convID)
	if err != nil {
		return nil, err
	}
	if c.HostID != userID && c.GuestID != userID {
		return nil, ErrBookingNotOwner
	}
	return c, nil
}

// ListMessages возвращает сообщения диалога (проверка доступа).
func (s *ChatService) ListMessages(ctx context.Context, userID, convID, cursor string, limit int) ([]*models.Message, string, error) {
	c, err := s.convRepo.GetByID(ctx, convID)
	if err != nil {
		return nil, "", err
	}
	if c.HostID != userID && c.GuestID != userID {
		return nil, "", ErrBookingNotOwner
	}
	return s.convRepo.ListMessages(ctx, convID, cursor, limit)
}

// SendMessage сохраняет сообщение и рассылает через WebSocket.
func (s *ChatService) SendMessage(ctx context.Context, userID, convID, body string) (*models.Message, error) {
	c, err := s.convRepo.GetByID(ctx, convID)
	if err != nil {
		return nil, err
	}
	if c.HostID != userID && c.GuestID != userID {
		return nil, ErrBookingNotOwner
	}

	msg := &models.Message{
		ConversationID: convID,
		SenderID:       userID,
		Body:           body,
		Type:           models.MessageText,
	}
	created, err := s.convRepo.CreateMessage(ctx, msg)
	if err != nil {
		return nil, err
	}

	// Широковещательная рассылка через WebSocket Hub
	s.broadcastMessage(convID, created)

	// Уведомление другому участнику
	recipientID := c.GuestID
	if userID == c.GuestID {
		recipientID = c.HostID
	}
	sender, _ := s.userRepo.GetByID(ctx, userID)
	if sender != nil {
		go s.notifSvc.NotifyNewMessage(context.Background(), recipientID, sender.Name, convID)
	}

	return created, nil
}

// MarkRead помечает сообщения как прочитанные и отправляет событие read в WS.
func (s *ChatService) MarkRead(ctx context.Context, userID, convID string) error {
	if err := s.convRepo.MarkRead(ctx, convID, userID); err != nil {
		return err
	}
	// Уведомить другого участника через WS об отметке прочтения
	payload, _ := json.Marshal(map[string]any{
		"conversation_id": convID,
		"reader_id":       userID,
		"read_at":         time.Now().Format(time.RFC3339),
	})
	event, _ := json.Marshal(WSEvent{Type: "read", Payload: payload})
	s.hub.Broadcast(convID, event)
	return nil
}

// broadcastMessage отправляет новое сообщение всем в WS-комнате.
func (s *ChatService) broadcastMessage(convID string, msg *models.Message) {
	payload, err := json.Marshal(msg)
	if err != nil {
		s.log.Error("chat_svc: marshal msg", zap.Error(err))
		return
	}
	event, _ := json.Marshal(WSEvent{Type: "message", Payload: payload})
	s.hub.Broadcast(convID, event)
}

// BroadcastTyping рассылает событие "печатает" в комнату.
func (s *ChatService) BroadcastTyping(convID, userID string) {
	payload, _ := json.Marshal(map[string]string{"user_id": userID, "conversation_id": convID})
	event, _ := json.Marshal(WSEvent{Type: "typing", Payload: payload})
	s.hub.Broadcast(convID, event)
}

// DeleteConversation удаляет диалог если пользователь — участник.
func (s *ChatService) DeleteConversation(ctx context.Context, userID, convID string) error {
	return s.convRepo.Delete(ctx, convID, userID)
}

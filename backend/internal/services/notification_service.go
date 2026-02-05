package services

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// NotificationService — создание уведомлений и постановка email-заданий в очередь.
type NotificationService struct {
	notifRepo *repository.NotificationRepository
	userRepo  *repository.UserRepository
	pool      *db.Pool
	log       *zap.Logger
}

func NewNotificationService(
	notifRepo *repository.NotificationRepository,
	userRepo *repository.UserRepository,
	pool *db.Pool,
	log *zap.Logger,
) *NotificationService {
	return &NotificationService{notifRepo: notifRepo, userRepo: userRepo, pool: pool, log: log}
}

// Notify создаёт уведомление в БД.
func (s *NotificationService) Notify(
	ctx context.Context,
	userID, notifType, title, body string,
	link *string,
	meta map[string]any,
) (*models.Notification, error) {
	metaJSON := []byte("{}")
	if meta != nil {
		if b, err := json.Marshal(meta); err == nil {
			metaJSON = b
		}
	}
	n := &models.Notification{
		UserID: userID,
		Type:   notifType,
		Title:  title,
		Body:   body,
		Link:   link,
		Meta:   metaJSON,
	}
	return s.notifRepo.Create(ctx, n)
}

// enqueueEmail ставит email-задание в job_queue.
func (s *NotificationService) enqueueEmail(ctx context.Context, jobType string, payload map[string]any) {
	b, err := json.Marshal(payload)
	if err != nil {
		s.log.Error("notif_svc: marshal email payload", zap.Error(err))
		return
	}
	_, err = s.pool.Exec(ctx,
		`INSERT INTO job_queue (type, payload, run_at) VALUES ($1, $2, $3)`,
		jobType, b, time.Now(),
	)
	if err != nil {
		s.log.Error("notif_svc: enqueue email", zap.String("type", jobType), zap.Error(err))
	}
}

// NotifyBookingRequest — уведомление хосту о новой заявке.
func (s *NotificationService) NotifyBookingRequest(ctx context.Context, b *models.Booking, prop *models.Property) {
	host, err := s.userRepo.GetByID(ctx, b.HostID)
	if err != nil {
		s.log.Error("notif_svc: get host", zap.Error(err))
		return
	}
	guest, err := s.userRepo.GetByID(ctx, b.GuestID)
	if err != nil {
		s.log.Error("notif_svc: get guest", zap.Error(err))
		return
	}

	link := fmt.Sprintf("/dashboard?booking=%s", b.ID)
	_, _ = s.Notify(ctx, b.HostID, "booking_request",
		"Новый запрос на бронирование",
		fmt.Sprintf("%s хочет забронировать «%s»", guest.Name, prop.Title),
		&link, map[string]any{"booking_id": b.ID},
	)

	s.enqueueEmail(ctx, "send_booking_request_email", map[string]any{
		"host_email":     host.Email,
		"host_name":      host.Name,
		"guest_name":     guest.Name,
		"property_title": prop.Title,
		"check_in":       b.CheckIn.Format("02.01.2006"),
		"check_out":      b.CheckOut.Format("02.01.2006"),
		"total_price":    b.TotalPrice,
		"currency":       b.Currency,
		"booking_id":     b.ID,
		"booking_url":    fmt.Sprintf("/dashboard?booking=%s", b.ID),
	})
}

// NotifyBookingConfirmed — уведомление гостю о подтверждении.
func (s *NotificationService) NotifyBookingConfirmed(ctx context.Context, b *models.Booking, prop *models.Property) {
	guest, err := s.userRepo.GetByID(ctx, b.GuestID)
	if err != nil {
		s.log.Error("notif_svc: get guest", zap.Error(err))
		return
	}

	link := fmt.Sprintf("/bookings/%s", b.ID)
	_, _ = s.Notify(ctx, b.GuestID, "booking_confirmed",
		"Бронирование подтверждено!",
		fmt.Sprintf("Ваше бронирование «%s» подтверждено", prop.Title),
		&link, map[string]any{"booking_id": b.ID},
	)

	s.enqueueEmail(ctx, "send_booking_confirmed_email", map[string]any{
		"guest_email":     guest.Email,
		"guest_name":      guest.Name,
		"property_title":  prop.Title,
		"property_city":   prop.City,
		"check_in":        b.CheckIn.Format("02.01.2006"),
		"check_out":       b.CheckOut.Format("02.01.2006"),
		"guests_count":    b.GuestsCount,
		"total_price":     b.TotalPrice,
		"currency":        b.Currency,
		"booking_id":      b.ID,
		"booking_url":     fmt.Sprintf("/bookings/%s", b.ID),
	})
}

// NotifyBookingRejected — уведомление гостю об отклонении.
func (s *NotificationService) NotifyBookingRejected(ctx context.Context, b *models.Booking, prop *models.Property, reason string) {
	guest, err := s.userRepo.GetByID(ctx, b.GuestID)
	if err != nil {
		s.log.Error("notif_svc: get guest", zap.Error(err))
		return
	}

	_, _ = s.Notify(ctx, b.GuestID, "booking_rejected",
		"Запрос на бронирование отклонён",
		fmt.Sprintf("Ваш запрос на «%s» отклонён", prop.Title),
		nil, map[string]any{"booking_id": b.ID},
	)

	s.enqueueEmail(ctx, "send_booking_rejected_email", map[string]any{
		"guest_email":     guest.Email,
		"guest_name":      guest.Name,
		"property_title":  prop.Title,
		"check_in":        b.CheckIn.Format("02.01.2006"),
		"check_out":       b.CheckOut.Format("02.01.2006"),
		"reason":          reason,
		"booking_id":      b.ID,
	})
}

// NotifyBookingCancelled — уведомление при отмене (обеим сторонам).
func (s *NotificationService) NotifyBookingCancelled(ctx context.Context, b *models.Booking, prop *models.Property, reason string) {
	host, _ := s.userRepo.GetByID(ctx, b.HostID)
	guest, _ := s.userRepo.GetByID(ctx, b.GuestID)

	link := fmt.Sprintf("/dashboard")
	_, _ = s.Notify(ctx, b.HostID, "booking_cancelled",
		"Бронирование отменено",
		fmt.Sprintf("Бронирование «%s» отменено", prop.Title),
		&link, map[string]any{"booking_id": b.ID},
	)
	_, _ = s.Notify(ctx, b.GuestID, "booking_cancelled",
		"Бронирование отменено",
		fmt.Sprintf("Бронирование «%s» отменено", prop.Title),
		&link, map[string]any{"booking_id": b.ID},
	)

	payload := map[string]any{
		"property_title": prop.Title,
		"check_in":       b.CheckIn.Format("02.01.2006"),
		"check_out":      b.CheckOut.Format("02.01.2006"),
		"reason":         reason,
		"booking_id":     b.ID,
	}
	if host != nil {
		p := copyMap(payload)
		p["email"] = host.Email
		p["name"] = host.Name
		s.enqueueEmail(ctx, "send_booking_cancelled_email", p)
	}
	if guest != nil {
		p := copyMap(payload)
		p["email"] = guest.Email
		p["name"] = guest.Name
		s.enqueueEmail(ctx, "send_booking_cancelled_email", p)
	}
}

// NotifyNewMessage — уведомление о новом сообщении в чате.
func (s *NotificationService) NotifyNewMessage(ctx context.Context, recipientID, senderName, convID string) {
	link := fmt.Sprintf("/chat/%s", convID)
	_, _ = s.Notify(ctx, recipientID, "new_message",
		"Новое сообщение",
		fmt.Sprintf("%s написал(а) вам", senderName),
		&link, map[string]any{"conversation_id": convID},
	)
}

func copyMap(m map[string]any) map[string]any {
	out := make(map[string]any, len(m))
	for k, v := range m {
		out[k] = v
	}
	return out
}

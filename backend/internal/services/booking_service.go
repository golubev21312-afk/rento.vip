package services

import (
	"context"
	"errors"
	"fmt"
	"math"
	"time"

	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"go.uber.org/zap"
)

// Ошибки сервиса бронирований.
var (
	ErrBookingNotOwner  = errors.New("нет доступа к бронированию")
	ErrWrongStatus      = errors.New("недопустимый переход статуса")
	ErrPromoInvalid     = errors.New("промокод недействителен или истёк")
	ErrPromoExhausted   = errors.New("промокод исчерпан")
	ErrPromoMinNights   = errors.New("минимальное количество ночей для промокода не выполнено")
)

// PromoValidation — результат проверки промокода.
type PromoValidation struct {
	Valid          bool    `json:"valid"`
	DiscountAmount float64 `json:"discount_amount"`
	NewTotal       float64 `json:"new_total"`
	Code           string  `json:"code"`
}

// BookingService — бизнес-логика бронирований.
type BookingService struct {
	bookings   *repository.BookingRepository
	props      *repository.PropertyRepository
	users      *repository.UserRepository
	notifSvc   *NotificationService
	paymentSvc *PaymentService
	cfg        *config.Config
	log        *zap.Logger
}

func NewBookingService(
	bookings *repository.BookingRepository,
	props *repository.PropertyRepository,
	users *repository.UserRepository,
	notifSvc *NotificationService,
	paymentSvc *PaymentService,
	cfg *config.Config,
	log *zap.Logger,
) *BookingService {
	return &BookingService{
		bookings:   bookings,
		props:      props,
		users:      users,
		notifSvc:   notifSvc,
		paymentSvc: paymentSvc,
		cfg:        cfg,
		log:        log,
	}
}

// CreateBookingRequest — входные данные для создания брони.
type CreateBookingRequest struct {
	PropertyID  string
	CheckIn     time.Time
	CheckOut    time.Time
	GuestsCount int
	PromoCode   *string
	BasePrice   float64
}

// Create создаёт бронирование. Instant book → confirmed, иначе → pending.
func (s *BookingService) Create(ctx context.Context, guestID string, req CreateBookingRequest) (*models.Booking, error) {
	prop, err := s.props.GetByID(ctx, req.PropertyID)
	if err != nil {
		return nil, fmt.Errorf("booking_svc: get_prop: %w", err)
	}

	// Вычислить базовую цену (ночи × цена)
	nights := int(req.CheckOut.Sub(req.CheckIn).Hours() / 24)
	if nights <= 0 {
		return nil, fmt.Errorf("booking_svc: неверные даты")
	}
	base := req.BasePrice
	if base <= 0 {
		base = prop.PricePerNight * float64(nights)
	}

	// Применить промокод если есть
	var discount float64
	var promoCode *string
	if req.PromoCode != nil && *req.PromoCode != "" {
		v, err := s.ValidatePromo(ctx, *req.PromoCode, req.PropertyID, nights)
		if err != nil {
			return nil, err
		}
		discount = v.DiscountAmount
		promoCode = req.PromoCode
	}

	total := math.Max(0, base-discount)

	// Все брони начинаются с pending_payment — оплата через Stripe.
	// После оплаты webhook переводит в pending (ожидание хоста) или confirmed (instant_book).
	status := models.BookingPendingPayment
	instantBook := prop.InstantBook

	b := &models.Booking{
		PropertyID:     req.PropertyID,
		GuestID:        guestID,
		HostID:         prop.HostID,
		CheckIn:        req.CheckIn,
		CheckOut:       req.CheckOut,
		GuestsCount:    req.GuestsCount,
		BasePrice:      base,
		DiscountAmount: discount,
		TotalPrice:     total,
		Currency:       prop.Currency,
		PromoCode:      promoCode,
		Status:         status,
		PaymentStatus:  "unpaid",
	}

	created, err := s.bookings.Create(ctx, b)
	if err != nil {
		return nil, err
	}

	// Инкрементировать промокод
	if promoCode != nil {
		_ = s.bookings.IncrementPromoUses(ctx, *promoCode)
	}

	// Уведомление отправляется только после оплаты (в webhook).
	// Для instant_book тоже сначала нужна оплата.
	_ = instantBook

	return created, nil
}

// ConfirmBooking подтверждает бронирование (только хост).
func (s *BookingService) ConfirmBooking(ctx context.Context, hostID, bookingID string) (*models.Booking, error) {
	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return nil, err
	}
	if b.HostID != hostID {
		return nil, ErrBookingNotOwner
	}
	if b.Status != models.BookingPending {
		return nil, ErrWrongStatus
	}
	if err := s.bookings.UpdateStatus(ctx, bookingID, models.BookingConfirmed, nil); err != nil {
		return nil, err
	}
	b.Status = models.BookingConfirmed

	prop, _ := s.props.GetByID(ctx, b.PropertyID)
	go s.notifSvc.NotifyBookingConfirmed(context.Background(), b, prop)

	return b, nil
}

// RejectBooking отклоняет бронирование (только хост).
func (s *BookingService) RejectBooking(ctx context.Context, hostID, bookingID, reason string) (*models.Booking, error) {
	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return nil, err
	}
	if b.HostID != hostID {
		return nil, ErrBookingNotOwner
	}
	if b.Status != models.BookingPending {
		return nil, ErrWrongStatus
	}
	r := &reason
	if err := s.bookings.UpdateStatus(ctx, bookingID, models.BookingRejected, r); err != nil {
		return nil, err
	}
	b.Status = models.BookingRejected
	b.CancellationReason = r

	prop, _ := s.props.GetByID(ctx, b.PropertyID)
	go s.notifSvc.NotifyBookingRejected(context.Background(), b, prop, reason)

	return b, nil
}

// CancelBooking отменяет бронирование (гость или хост). При оплаченной брони инициирует возврат.
func (s *BookingService) CancelBooking(ctx context.Context, userID, bookingID, reason string) (*models.Booking, error) {
	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return nil, err
	}
	if b.GuestID != userID && b.HostID != userID {
		return nil, ErrBookingNotOwner
	}
	allowedStatuses := map[models.BookingStatus]bool{
		models.BookingPendingPayment: true,
		models.BookingPending:        true,
		models.BookingConfirmed:      true,
	}
	if !allowedStatuses[b.Status] {
		return nil, ErrWrongStatus
	}
	r := &reason
	if err := s.bookings.UpdateStatus(ctx, bookingID, models.BookingCancelled, r); err != nil {
		return nil, err
	}
	b.Status = models.BookingCancelled
	b.CancellationReason = r

	// Возврат средств если бронь была оплачена
	if b.PaymentStatus == "paid" && s.paymentSvc != nil {
		go func() {
			if err := s.paymentSvc.RefundBooking(context.Background(), bookingID); err != nil {
				s.log.Error("booking: refund on cancel", zap.String("booking_id", bookingID), zap.Error(err))
			}
		}()
	}

	prop, _ := s.props.GetByID(ctx, b.PropertyID)
	go s.notifSvc.NotifyBookingCancelled(context.Background(), b, prop, reason)

	return b, nil
}

// CompleteBooking завершает бронирование (только хост, только confirmed).
func (s *BookingService) CompleteBooking(ctx context.Context, hostID, bookingID string) (*models.Booking, error) {
	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return nil, err
	}
	if b.HostID != hostID {
		return nil, ErrBookingNotOwner
	}
	if b.Status != models.BookingConfirmed {
		return nil, ErrWrongStatus
	}
	if err := s.bookings.UpdateStatus(ctx, bookingID, models.BookingCompleted, nil); err != nil {
		return nil, err
	}
	b.Status = models.BookingCompleted
	return b, nil
}

// GetByID возвращает бронирование (только участники).
func (s *BookingService) GetByID(ctx context.Context, userID, bookingID string) (*models.Booking, error) {
	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return nil, err
	}
	if b.GuestID != userID && b.HostID != userID {
		return nil, ErrBookingNotOwner
	}
	return b, nil
}

// VoucherPayload — данные для генерации ваучера.
type VoucherPayload struct {
	Booking  *models.Booking
	Property *models.Property
	Guest    *models.User
}

// GetVoucherData возвращает полные данные для ваучера (бронь + объект + гость).
func (s *BookingService) GetVoucherData(ctx context.Context, userID, bookingID string) (*VoucherPayload, error) {
	b, err := s.GetByID(ctx, userID, bookingID)
	if err != nil {
		return nil, err
	}
	prop, _ := s.props.GetByID(ctx, b.PropertyID)
	guest, _ := s.users.GetByID(ctx, b.GuestID)
	return &VoucherPayload{Booking: b, Property: prop, Guest: guest}, nil
}

// ListByGuest возвращает бронирования гостя.
func (s *BookingService) ListByGuest(ctx context.Context, guestID, cursor string, limit int) ([]*models.Booking, string, error) {
	return s.bookings.ListByGuest(ctx, guestID, cursor, limit)
}

// ListByHost возвращает бронирования хоста.
func (s *BookingService) ListByHost(ctx context.Context, hostID, cursor string, limit int) ([]*models.Booking, string, error) {
	return s.bookings.ListByHost(ctx, hostID, cursor, limit)
}

// ArchiveBooking перемещает бронирование в архив (только completed/cancelled/rejected).
func (s *BookingService) ArchiveBooking(ctx context.Context, userID, bookingID string) error {
	err := s.bookings.Archive(ctx, bookingID, userID)
	if errors.Is(err, repository.ErrNotFound) {
		return ErrBookingNotOwner
	}
	return err
}

// ListArchivedByGuest возвращает архив гостя.
func (s *BookingService) ListArchivedByGuest(ctx context.Context, guestID string) ([]*models.Booking, error) {
	return s.bookings.ListArchivedByGuest(ctx, guestID, 50)
}

// ListArchivedByHost возвращает архив хоста.
func (s *BookingService) ListArchivedByHost(ctx context.Context, hostID string) ([]*models.Booking, error) {
	return s.bookings.ListArchivedByHost(ctx, hostID, 50)
}

// ValidatePromo проверяет промокод и возвращает скидку.
func (s *BookingService) ValidatePromo(ctx context.Context, code, propertyID string, nights int) (*PromoValidation, error) {
	p, err := s.bookings.GetPromoCode(ctx, code)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return nil, ErrPromoInvalid
		}
		return nil, err
	}

	// Проверка мин. ночей
	if nights < p.MinNights {
		return nil, ErrPromoMinNights
	}

	// Проверка лимита использований
	if p.MaxUses != nil && p.UsesCount >= *p.MaxUses {
		return nil, ErrPromoExhausted
	}

	// Проверка привязки к объекту
	if p.PropertyID != nil && *p.PropertyID != propertyID {
		return nil, ErrPromoInvalid
	}

	return &PromoValidation{
		Valid: true,
		Code:  code,
	}, nil
}

// ValidatePromoWithTotal проверяет промокод и вычисляет скидку от суммы.
func (s *BookingService) ValidatePromoWithTotal(ctx context.Context, code, propertyID string, nights int, baseTotal float64) (*PromoValidation, error) {
	v, err := s.ValidatePromo(ctx, code, propertyID, nights)
	if err != nil {
		return nil, err
	}

	p, _ := s.bookings.GetPromoCode(ctx, code)
	var discount float64
	if p != nil {
		switch p.Type {
		case models.PromoPercent:
			discount = math.Round(baseTotal*p.Value/100*100) / 100
		case models.PromoFixed:
			discount = math.Min(p.Value, baseTotal)
		}
	}

	v.DiscountAmount = discount
	v.NewTotal = math.Max(0, baseTotal-discount)
	return v, nil
}

// CalcRefund вычисляет сумму возврата при отмене.
func CalcRefund(b *models.Booking, policy models.CancellationPolicy, now time.Time) float64 {
	daysUntilCheckin := b.CheckIn.Sub(now).Hours() / 24
	switch policy {
	case models.PolicyFlexible:
		if daysUntilCheckin >= 1 {
			return b.TotalPrice
		}
		return b.TotalPrice * 0.5
	case models.PolicyModerate:
		if daysUntilCheckin >= 5 {
			return b.TotalPrice
		}
		if daysUntilCheckin >= 1 {
			return b.TotalPrice * 0.5
		}
		return 0
	case models.PolicyStrict:
		if daysUntilCheckin >= 14 {
			return b.TotalPrice * 0.5
		}
		return 0
	default:
		return 0
	}
}

// AutoCompleteCron завершает confirmed-брони, у которых check_out уже прошёл.
func (s *BookingService) AutoCompleteCron(interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for range ticker.C {
		ctx := context.Background()
		expired, err := s.bookings.GetConfirmedExpired(ctx)
		if err != nil {
			s.log.Error("auto_complete: get_confirmed_expired", zap.Error(err))
			continue
		}
		for _, b := range expired {
			if err := s.bookings.UpdateStatus(ctx, b.ID, models.BookingCompleted, nil); err != nil {
				s.log.Error("auto_complete: update_status", zap.String("id", b.ID), zap.Error(err))
			} else {
				s.log.Info("auto_complete: booking completed", zap.String("id", b.ID))
			}
		}
	}
}

// AutoRejectCron запускает горутину, которая каждые interval отклоняет просроченные pending-брони.
func (s *BookingService) AutoRejectCron(interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for range ticker.C {
		ctx := context.Background()
		expired, err := s.bookings.GetPendingExpired(ctx)
		if err != nil {
			s.log.Error("auto_reject: get_pending_expired", zap.Error(err))
			continue
		}
		for _, b := range expired {
			reason := "автоматически отклонено: истёк срок ожидания 24 часа"
			if err := s.bookings.UpdateStatus(ctx, b.ID, models.BookingAutoRejected, &reason); err != nil {
				s.log.Error("auto_reject: update_status", zap.String("id", b.ID), zap.Error(err))
			} else {
				s.log.Info("auto_reject: booking rejected", zap.String("id", b.ID))
			}
		}
	}
}

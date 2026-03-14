package services

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"

	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/stripe/stripe-go/v76"
	stripeSession "github.com/stripe/stripe-go/v76/checkout/session"
	"github.com/stripe/stripe-go/v76/refund"
	"github.com/stripe/stripe-go/v76/webhook"
	"go.uber.org/zap"
)

var (
	ErrStripeNotConfigured = errors.New("платёжная система не настроена")
	ErrAlreadyPaid         = errors.New("бронирование уже оплачено")
	ErrPaymentOwner        = errors.New("нет доступа к оплате")
)

// PaymentService — Stripe Checkout Session + webhook.
type PaymentService struct {
	bookings      *repository.BookingRepository
	stripeKey     string
	webhookSecret string
	frontendURL   string
	log           *zap.Logger
}

func NewPaymentService(
	bookings *repository.BookingRepository,
	stripeKey, webhookSecret, frontendURL string,
	log *zap.Logger,
) *PaymentService {
	return &PaymentService{
		bookings:      bookings,
		stripeKey:     stripeKey,
		webhookSecret: webhookSecret,
		frontendURL:   frontendURL,
		log:           log,
	}
}

// configured проверяет что ключ задан и не является заглушкой (реальные ключи длиннее 20 символов)
func (s *PaymentService) configured() bool { return len(s.stripeKey) > 20 }

// CreateCheckoutSession создаёт Stripe Checkout Session и возвращает URL для редиректа.
func (s *PaymentService) CreateCheckoutSession(ctx context.Context, userID, bookingID string) (string, error) {
	if !s.configured() {
		return "", ErrStripeNotConfigured
	}

	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return "", err
	}
	if b.GuestID != userID {
		return "", ErrPaymentOwner
	}
	if b.PaymentStatus == "paid" {
		return "", ErrAlreadyPaid
	}

	stripe.Key = s.stripeKey

	nights := int(b.CheckOut.Sub(b.CheckIn).Hours() / 24)
	if nights <= 0 {
		nights = 1
	}

	// Stripe работает в минимальных единицах (центы для USD/EUR)
	amountCents := int64(math.Round(b.TotalPrice * 100))
	currency := strings.ToLower(b.Currency)

	successURL := fmt.Sprintf("%s/payment/success?booking_id=%s", s.frontendURL, bookingID)
	cancelURL := fmt.Sprintf("%s/payment/cancel?booking_id=%s", s.frontendURL, bookingID)

	params := &stripe.CheckoutSessionParams{
		PaymentMethodTypes: stripe.StringSlice([]string{"card"}),
		LineItems: []*stripe.CheckoutSessionLineItemParams{
			{
				PriceData: &stripe.CheckoutSessionLineItemPriceDataParams{
					Currency: stripe.String(currency),
					ProductData: &stripe.CheckoutSessionLineItemPriceDataProductDataParams{
						Name:        stripe.String(fmt.Sprintf("Аренда: %d ночей", nights)),
						Description: stripe.String(fmt.Sprintf("Бронирование #%s", bookingID[:8])),
					},
					UnitAmount: stripe.Int64(amountCents),
				},
				Quantity: stripe.Int64(1),
			},
		},
		Mode:       stripe.String(string(stripe.CheckoutSessionModePayment)),
		SuccessURL: stripe.String(successURL),
		CancelURL:  stripe.String(cancelURL),
	}
	params.AddMetadata("booking_id", bookingID)

	sess, err := stripeSession.New(params)
	if err != nil {
		return "", fmt.Errorf("stripe: create_session: %w", err)
	}

	// Сохраняем session.ID как payment_intent_id до подтверждения
	_ = s.bookings.UpdatePayment(ctx, bookingID, sess.ID, "processing")

	return sess.URL, nil
}

// HandleWebhook обрабатывает события от Stripe.
func (s *PaymentService) HandleWebhook(ctx context.Context, payload []byte, sig string) error {
	if s.webhookSecret == "" {
		return ErrStripeNotConfigured
	}

	event, err := webhook.ConstructEvent(payload, sig, s.webhookSecret)
	if err != nil {
		return fmt.Errorf("stripe: webhook_verify: %w", err)
	}

	switch event.Type {
	case "checkout.session.completed":
		var sess stripe.CheckoutSession
		if err := json.Unmarshal(event.Data.Raw, &sess); err != nil {
			return err
		}
		bookingID, ok := sess.Metadata["booking_id"]
		if !ok || bookingID == "" {
			return nil
		}
		piID := ""
		if sess.PaymentIntent != nil {
			piID = sess.PaymentIntent.ID
		}
		if err := s.bookings.UpdatePayment(ctx, bookingID, piID, "paid"); err != nil {
			s.log.Error("payment: update_payment", zap.String("booking_id", bookingID), zap.Error(err))
			return err
		}
		// Переводим бронь в pending — ждёт подтверждения хоста
		if err := s.bookings.UpdateStatus(ctx, bookingID, models.BookingPending, nil); err != nil {
			s.log.Error("payment: update_status", zap.String("booking_id", bookingID), zap.Error(err))
			return err
		}
		s.log.Info("payment: booking paid", zap.String("booking_id", bookingID))

	case "payment_intent.payment_failed":
		var pi stripe.PaymentIntent
		if err := json.Unmarshal(event.Data.Raw, &pi); err != nil {
			return err
		}
		b, err := s.bookings.GetByPaymentIntent(ctx, pi.ID)
		if err != nil {
			// Может не найти если session.ID ещё не заменён — пропускаем
			return nil
		}
		_ = s.bookings.UpdatePayment(ctx, b.ID, pi.ID, "unpaid")
		s.log.Info("payment: payment failed", zap.String("booking_id", b.ID))
	}

	return nil
}

// GetBookingPaymentStatus возвращает payment_status бронирования (только участники).
func (s *PaymentService) GetBookingPaymentStatus(ctx context.Context, userID, bookingID string) (string, error) {
	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return "", err
	}
	if b.GuestID != userID && b.HostID != userID {
		return "", ErrPaymentOwner
	}
	return b.PaymentStatus, nil
}

// RefundBooking инициирует возврат Stripe для оплаченного бронирования.
func (s *PaymentService) RefundBooking(ctx context.Context, bookingID string) error {
	if !s.configured() {
		// Если Stripe не настроен — просто помечаем как refunded без реального возврата
		_ = s.bookings.UpdatePayment(ctx, bookingID, "", "refunded")
		return nil
	}

	b, err := s.bookings.GetByID(ctx, bookingID)
	if err != nil {
		return err
	}
	if b.PaymentStatus != "paid" {
		return nil
	}
	if b.PaymentIntentID == nil || *b.PaymentIntentID == "" {
		return nil
	}

	stripe.Key = s.stripeKey

	_, err = refund.New(&stripe.RefundParams{
		PaymentIntent: b.PaymentIntentID,
	})
	if err != nil {
		return fmt.Errorf("stripe: refund: %w", err)
	}

	return s.bookings.UpdatePayment(ctx, bookingID, *b.PaymentIntentID, "refunded")
}

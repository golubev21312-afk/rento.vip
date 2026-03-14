package handlers

import (
	"io"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// PaymentHandler — тонкие хендлеры /api/payments.
type PaymentHandler struct {
	svc *services.PaymentService
	log *zap.Logger
}

func NewPaymentHandler(svc *services.PaymentService, log *zap.Logger) *PaymentHandler {
	return &PaymentHandler{svc: svc, log: log}
}

// CreateCheckout POST /api/payments/checkout
// Body: { booking_id: string }
// Response: { checkout_url: string }
func (h *PaymentHandler) CreateCheckout(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)

	var body struct {
		BookingID string `json:"booking_id"`
	}
	if err := c.Bind().JSON(&body); err != nil || body.BookingID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "booking_id обязателен"})
	}

	url, err := h.svc.CreateCheckoutSession(c.Context(), userID, body.BookingID)
	if err != nil {
		switch err {
		case services.ErrStripeNotConfigured:
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"error": "платёжная система временно недоступна"})
		case services.ErrAlreadyPaid:
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "бронирование уже оплачено"})
		case services.ErrPaymentOwner:
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет доступа"})
		case repository.ErrNotFound:
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "бронирование не найдено"})
		}
		h.log.Error("payment: create_checkout", zap.String("booking_id", body.BookingID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка создания сессии оплаты"})
	}

	return c.JSON(fiber.Map{"checkout_url": url})
}

// Webhook POST /api/payments/webhook
// Без JWT — Stripe подписывает запрос через Stripe-Signature header.
func (h *PaymentHandler) Webhook(c fiber.Ctx) error {
	sig := c.Get("Stripe-Signature")
	if sig == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "missing Stripe-Signature"})
	}

	// Читаем тело как []byte — нельзя использовать Bind(), нужны сырые байты
	payload, err := io.ReadAll(c.Request().BodyStream())
	if err != nil || len(payload) == 0 {
		payload = c.Body()
	}

	if err := h.svc.HandleWebhook(c.Context(), payload, sig); err != nil {
		h.log.Error("payment: webhook", zap.Error(err))
		// Stripe ожидает 400 при ошибке верификации подписи
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	return c.SendStatus(fiber.StatusOK)
}

// GetStatus GET /api/payments/:booking_id/status
// Response: { payment_status: string }
func (h *PaymentHandler) GetStatus(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	bookingID := c.Params("booking_id")

	b, err := h.svc.GetBookingPaymentStatus(c.Context(), userID, bookingID)
	if err != nil {
		switch err {
		case services.ErrPaymentOwner:
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет доступа"})
		case repository.ErrNotFound:
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "бронирование не найдено"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка"})
	}

	return c.JSON(fiber.Map{"payment_status": b})
}

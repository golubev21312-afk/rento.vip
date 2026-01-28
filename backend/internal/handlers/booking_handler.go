package handlers

import (
	"errors"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/models"
	"github.com/rentfolio/backend/internal/pdf"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// BookingHandler — тонкие хендлеры /api/bookings.
type BookingHandler struct {
	svc *services.BookingService
	log *zap.Logger
}

func NewBookingHandler(svc *services.BookingService, log *zap.Logger) *BookingHandler {
	return &BookingHandler{svc: svc, log: log}
}

// Create POST /api/bookings
func (h *BookingHandler) Create(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	reqID := middleware.RequestIDFromCtx(c)

	var body struct {
		PropertyID  string  `json:"property_id"`
		CheckIn     string  `json:"check_in"`
		CheckOut    string  `json:"check_out"`
		GuestsCount int     `json:"guests_count"`
		PromoCode   *string `json:"promo_code,omitempty"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат запроса"})
	}
	if body.PropertyID == "" || body.CheckIn == "" || body.CheckOut == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "property_id, check_in, check_out обязательны"})
	}
	if body.GuestsCount <= 0 {
		body.GuestsCount = 1
	}

	checkIn, err := time.Parse("2006-01-02", body.CheckIn)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат check_in (YYYY-MM-DD)"})
	}
	checkOut, err := time.Parse("2006-01-02", body.CheckOut)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат check_out (YYYY-MM-DD)"})
	}

	req := services.CreateBookingRequest{
		PropertyID:  body.PropertyID,
		CheckIn:     checkIn,
		CheckOut:    checkOut,
		GuestsCount: body.GuestsCount,
		PromoCode:   body.PromoCode,
	}

	booking, err := h.svc.Create(c.Context(), userID, req)
	if err != nil {
		if errors.Is(err, repository.ErrDateConflict) {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "выбранные даты уже заняты"})
		}
		if errors.Is(err, services.ErrPromoInvalid) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
		}
		h.log.Error("booking: create", zap.String("req_id", reqID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка создания бронирования"})
	}

	return c.Status(fiber.StatusCreated).JSON(booking)
}

// GetByID GET /api/bookings/:id
func (h *BookingHandler) GetByID(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	booking, err := h.svc.GetByID(c.Context(), userID, id)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "бронирование не найдено"})
		}
		if errors.Is(err, services.ErrBookingNotOwner) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет доступа"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения бронирования"})
	}

	return c.JSON(booking)
}

// UpdateStatus PATCH /api/bookings/:id/status
// Body: { action: "confirm"|"reject"|"cancel", reason?: string }
func (h *BookingHandler) UpdateStatus(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	role := middleware.UserRoleFromCtx(c)
	id := c.Params("id")

	var body struct {
		Action string `json:"action"`
		Reason string `json:"reason"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}

	var (
		booking interface{}
		err     error
	)
	switch body.Action {
	case "confirm":
		if role != "host" && role != "admin" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "только хост может подтвердить"})
		}
		booking, err = h.svc.ConfirmBooking(c.Context(), userID, id)
	case "reject":
		if role != "host" && role != "admin" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "только хост может отклонить"})
		}
		booking, err = h.svc.RejectBooking(c.Context(), userID, id, body.Reason)
	case "cancel":
		booking, err = h.svc.CancelBooking(c.Context(), userID, id, body.Reason)
	case "complete":
		if role != "host" && role != "admin" {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "только хост может завершить бронирование"})
		}
		booking, err = h.svc.CompleteBooking(c.Context(), userID, id)
	default:
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "action должен быть confirm|reject|cancel"})
	}

	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "бронирование не найдено"})
		}
		if errors.Is(err, services.ErrBookingNotOwner) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет доступа"})
		}
		if errors.Is(err, services.ErrWrongStatus) {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "недопустимый переход статуса"})
		}
		h.log.Error("booking: update_status", zap.String("action", body.Action), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка обновления статуса"})
	}

	return c.JSON(booking)
}

// GetVoucher GET /api/bookings/:id/voucher.pdf
func (h *BookingHandler) GetVoucher(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	payload, err := h.svc.GetVoucherData(c.Context(), userID, id)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "бронирование не найдено"})
		}
		if errors.Is(err, services.ErrBookingNotOwner) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет доступа"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка"})
	}

	lang := c.Query("lang", "ru")
	voucherData := pdf.VoucherData{Booking: payload.Booking, Property: payload.Property, Guest: payload.Guest, Lang: lang}
	html := pdf.GenerateVoucherHTML(voucherData)

	c.Set("Content-Type", "text/html; charset=utf-8")
	c.Set("Content-Disposition", "inline")
	return c.SendString(html)
}

// Archive PATCH /api/bookings/:id/archive
// Перемещает бронирование в архив (только completed/cancelled/rejected).
func (h *BookingHandler) Archive(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	if err := h.svc.ArchiveBooking(c.Context(), userID, id); err != nil {
		if errors.Is(err, services.ErrBookingNotOwner) {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "нет доступа или неверный статус"})
		}
		h.log.Error("booking: archive", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка архивирования"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// ListArchived GET /api/me/bookings/archived?view=guest|host
func (h *BookingHandler) ListArchived(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	role := middleware.UserRoleFromCtx(c)
	view := c.Query("view")

	var (
		bookings []*models.Booking
		err      error
	)

	asGuest := role == "guest" || view == "guest"
	if asGuest {
		bookings, err = h.svc.ListArchivedByGuest(c.Context(), userID)
	} else {
		bookings, err = h.svc.ListArchivedByHost(c.Context(), userID)
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения архива"})
	}
	if bookings == nil {
		bookings = []*models.Booking{}
	}
	return c.JSON(fiber.Map{"data": bookings, "has_more": false})
}

// ListMy GET /api/me/bookings?view=guest|host
// Хосты по умолчанию видят входящие брони (view=host).
// view=guest показывает брони где пользователь — гость (полезно для хостов, которые сами бронируют).
func (h *BookingHandler) ListMy(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	role := middleware.UserRoleFromCtx(c)
	cursor := c.Query("cursor")
	view := c.Query("view") // "guest" или "host", по умолчанию — по роли
	limit := 20

	var (
		bookings []*models.Booking
		next     string
		err      error
	)

	asGuest := role == "guest" || view == "guest"
	if asGuest {
		bookings, next, err = h.svc.ListByGuest(c.Context(), userID, cursor, limit)
	} else {
		bookings, next, err = h.svc.ListByHost(c.Context(), userID, cursor, limit)
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения списка"})
	}
	if bookings == nil {
		bookings = []*models.Booking{}
	}

	return c.JSON(fiber.Map{
		"data":     bookings,
		"cursor":   next,
		"has_more": next != "",
	})
}

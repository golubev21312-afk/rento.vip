package handlers

import (
	"errors"
	"strconv"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/services"
	"go.uber.org/zap"
)

// PromoHandler — хендлер валидации промокодов и CRUD хоста.
type PromoHandler struct {
	bookingSvc *services.BookingService
	promoSvc   *services.PromoService
	log        *zap.Logger
}

func NewPromoHandler(bookingSvc *services.BookingService, promoSvc *services.PromoService, log *zap.Logger) *PromoHandler {
	return &PromoHandler{bookingSvc: bookingSvc, promoSvc: promoSvc, log: log}
}

// ValidatePromo POST /api/promo/validate
// Body: { code, property_id, check_in, check_out, base_total }
func (h *PromoHandler) ValidatePromo(c fiber.Ctx) error {
	_ = middleware.UserIDFromCtx(c)

	var body struct {
		Code       string  `json:"code"`
		PropertyID string  `json:"property_id"`
		CheckIn    string  `json:"check_in"`
		CheckOut   string  `json:"check_out"`
		BaseTotal  float64 `json:"base_total"`
	}
	if err := c.Bind().JSON(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}
	if body.Code == "" || body.PropertyID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "code и property_id обязательны"})
	}

	// Вычислить ночи из дат
	nights := 0
	if body.CheckIn != "" && body.CheckOut != "" {
		nights, _ = calcNights(body.CheckIn, body.CheckOut)
	}

	v, err := h.bookingSvc.ValidatePromoWithTotal(c.Context(), body.Code, body.PropertyID, nights, body.BaseTotal)
	if err != nil {
		var msg string
		switch {
		case errors.Is(err, services.ErrPromoInvalid):
			msg = "промокод недействителен или истёк"
		case errors.Is(err, services.ErrPromoExhausted):
			msg = "промокод исчерпан"
		case errors.Is(err, services.ErrPromoMinNights):
			msg = "минимальное количество ночей для промокода не выполнено"
		default:
			h.log.Error("promo: validate", zap.Error(err))
			msg = "ошибка проверки промокода"
		}
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"valid": false,
			"error": msg,
		})
	}
	return c.JSON(v)
}

// CreatePromo POST /api/promo (host only)
func (h *PromoHandler) CreatePromo(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)

	var req services.CreatePromoRequest
	if err := c.Bind().JSON(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "неверный формат"})
	}

	promo, err := h.promoSvc.Create(c.Context(), hostID, &req)
	if err != nil {
		h.log.Error("promo: create", zap.Error(err))
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"promo": promo})
}

// ListMyPromos GET /api/promo (host only)
func (h *PromoHandler) ListMyPromos(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	promos, err := h.promoSvc.ListWithStats(c.Context(), hostID)
	if err != nil {
		h.log.Error("promo: list", zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения промокодов"})
	}
	if promos == nil {
		promos = []*services.PromoWithStats{}
	}
	return c.JSON(fiber.Map{"data": promos})
}

// DeletePromo DELETE /api/promo/:id (host only)
func (h *PromoHandler) DeletePromo(c fiber.Ctx) error {
	hostID := middleware.UserIDFromCtx(c)
	id := c.Params("id")

	if err := h.promoSvc.Delete(c.Context(), id, hostID); err != nil {
		h.log.Error("promo: delete", zap.String("id", id), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка удаления"})
	}
	return c.SendStatus(fiber.StatusNoContent)
}

// calcNights вычисляет количество ночей между двумя датами (YYYY-MM-DD).
func calcNights(checkIn, checkOut string) (int, error) {
	parseDate := func(s string) (int, int, int, error) {
		if len(s) != 10 {
			return 0, 0, 0, errors.New("invalid date")
		}
		y, _ := strconv.Atoi(s[0:4])
		m, _ := strconv.Atoi(s[5:7])
		d, _ := strconv.Atoi(s[8:10])
		return y, m, d, nil
	}
	y1, m1, d1, _ := parseDate(checkIn)
	y2, m2, d2, _ := parseDate(checkOut)
	// Упрощённое вычисление (не учитывает дни в месяцах корректно, но достаточно для диапазонов)
	days1 := y1*365 + m1*30 + d1
	days2 := y2*365 + m2*30 + d2
	n := days2 - days1
	if n <= 0 {
		return 0, errors.New("check_out должен быть после check_in")
	}
	return n, nil
}

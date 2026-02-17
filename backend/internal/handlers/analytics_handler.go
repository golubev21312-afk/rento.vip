package handlers

import (
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/middleware"
	"go.uber.org/zap"
)

// AnalyticsHandler — хендлеры аналитики для хоста и администратора.
type AnalyticsHandler struct {
	pool *db.Pool
	log  *zap.Logger
}

func NewAnalyticsHandler(pool *db.Pool, log *zap.Logger) *AnalyticsHandler {
	return &AnalyticsHandler{pool: pool, log: log}
}

// monthlyRevenue — доход за один месяц.
type monthlyRevenue struct {
	Month   string  `json:"month"` // "2025-01"
	Revenue float64 `json:"revenue"`
	Count   int     `json:"count"`
}

// topProperty — объект по доходу.
type topProperty struct {
	ID       string  `json:"id"`
	Title    string  `json:"title"`
	Revenue  float64 `json:"revenue"`
	Bookings int     `json:"bookings"`
	Rating   float64 `json:"rating"`
}

// statusCount — количество броней по статусу.
type statusCount struct {
	Status string `json:"status"`
	Count  int    `json:"count"`
}

// HostStats GET /api/analytics/host
// Возвращает сводную аналитику для хоста: доходы, бронирования, рейтинг, occupancy.
func (h *AnalyticsHandler) HostStats(c fiber.Ctx) error {
	userID := middleware.UserIDFromCtx(c)
	userRole := middleware.UserRoleFromCtx(c)

	if userRole != "host" && userRole != "admin" {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "доступ только для хостов"})
	}

	ctx := c.Context()

	// ── 1. Доход по месяцам за последние 12 месяцев ─────────────────────
	monthlyRows, err := h.pool.QueryRows(ctx, `
		SELECT
			to_char(date_trunc('month', b.created_at), 'YYYY-MM') AS month,
			COALESCE(SUM(b.total_price), 0) AS revenue,
			COUNT(*) AS cnt
		FROM bookings b
		JOIN properties p ON p.id = b.property_id
		WHERE p.host_id = $1
		  AND b.status IN ('confirmed', 'completed')
		  AND b.created_at >= date_trunc('month', NOW() - INTERVAL '11 months')
		GROUP BY 1
		ORDER BY 1 ASC`,
		userID)
	if err != nil {
		h.log.Error("analytics: monthly revenue", zap.String("user_id", userID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения доходов"})
	}
	defer monthlyRows.Close()

	var monthlyRevenues []monthlyRevenue
	for monthlyRows.Next() {
		var mr monthlyRevenue
		if err := monthlyRows.Scan(&mr.Month, &mr.Revenue, &mr.Count); err == nil {
			monthlyRevenues = append(monthlyRevenues, mr)
		}
	}
	if monthlyRevenues == nil {
		monthlyRevenues = []monthlyRevenue{}
	}

	// ── 2. Количество броней по статусам ────────────────────────────────
	statusRows, err := h.pool.QueryRows(ctx, `
		SELECT b.status, COUNT(*) AS cnt
		FROM bookings b
		JOIN properties p ON p.id = b.property_id
		WHERE p.host_id = $1
		GROUP BY b.status`,
		userID)
	if err != nil {
		h.log.Error("analytics: status counts", zap.String("user_id", userID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения броней"})
	}
	defer statusRows.Close()

	var statusCounts []statusCount
	for statusRows.Next() {
		var sc statusCount
		if err := statusRows.Scan(&sc.Status, &sc.Count); err == nil {
			statusCounts = append(statusCounts, sc)
		}
	}
	if statusCounts == nil {
		statusCounts = []statusCount{}
	}

	// ── 3. Топ 5 объектов по доходу ──────────────────────────────────────
	topRows, err := h.pool.QueryRows(ctx, `
		SELECT
			p.id,
			p.title,
			COALESCE(SUM(b.total_price) FILTER (WHERE b.status IN ('confirmed','completed')), 0) AS revenue,
			COUNT(b.id) FILTER (WHERE b.status IN ('confirmed','completed')) AS bookings,
			COALESCE(AVG(r.rating), 0) AS avg_rating
		FROM properties p
		LEFT JOIN bookings b ON b.property_id = p.id
		LEFT JOIN reviews r ON r.booking_id = b.id
		WHERE p.host_id = $1 AND p.status != 'deleted'
		GROUP BY p.id, p.title
		ORDER BY revenue DESC
		LIMIT 5`,
		userID)
	if err != nil {
		h.log.Error("analytics: top properties", zap.String("user_id", userID), zap.Error(err))
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "ошибка получения объектов"})
	}
	defer topRows.Close()

	var topProperties []topProperty
	for topRows.Next() {
		var tp topProperty
		if err := topRows.Scan(&tp.ID, &tp.Title, &tp.Revenue, &tp.Bookings, &tp.Rating); err == nil {
			topProperties = append(topProperties, tp)
		}
	}
	if topProperties == nil {
		topProperties = []topProperty{}
	}

	// ── 4. Средний рейтинг хоста ────────────────────────────────────────
	var avgRating float64
	_ = h.pool.QueryRow(ctx, `
		SELECT COALESCE(AVG(r.rating), 0)
		FROM reviews r
		JOIN bookings b ON b.id = r.booking_id
		JOIN properties p ON p.id = b.property_id
		WHERE p.host_id = $1`,
		userID).Scan(&avgRating)

	// ── 5. Response rate (подтверждённые + отклонённые / все non-instant) ─
	var totalRequests, respondedRequests int
	_ = h.pool.QueryRow(ctx, `
		SELECT
			COUNT(*) FILTER (WHERE b.status != 'pending') AS responded,
			COUNT(*) AS total
		FROM bookings b
		JOIN properties p ON p.id = b.property_id
		WHERE p.host_id = $1
		  AND p.instant_book = false`,
		userID).Scan(&respondedRequests, &totalRequests)

	responseRate := 0.0
	if totalRequests > 0 {
		responseRate = float64(respondedRequests) / float64(totalRequests) * 100
	}

	// ── 6. Occupancy rate за последние 30 дней ───────────────────────────
	// Ночи занято / ночи доступно (кол-во активных объектов × 30)
	var occupiedNights int
	_ = h.pool.QueryRow(ctx, `
		SELECT COALESCE(SUM(
			(LEAST(b.check_out, NOW()::date) - GREATEST(b.check_in, NOW()::date - INTERVAL '30 days'))
		), 0)
		FROM bookings b
		JOIN properties p ON p.id = b.property_id
		WHERE p.host_id = $1
		  AND b.status IN ('confirmed','completed')
		  AND b.check_out >= NOW()::date - INTERVAL '30 days'
		  AND b.check_in <= NOW()::date`,
		userID).Scan(&occupiedNights)

	var activeProperties int
	_ = h.pool.QueryRow(ctx, `
		SELECT COUNT(*) FROM properties WHERE host_id = $1 AND status = 'active'`,
		userID).Scan(&activeProperties)

	occupancyRate := 0.0
	if activeProperties > 0 {
		occupancyRate = float64(occupiedNights) / float64(activeProperties*30) * 100
		if occupancyRate > 100 {
			occupancyRate = 100
		}
	}

	// ── 7. Доход текущего месяца ─────────────────────────────────────────
	var currentMonthRevenue float64
	_ = h.pool.QueryRow(ctx, `
		SELECT COALESCE(SUM(b.total_price), 0)
		FROM bookings b
		JOIN properties p ON p.id = b.property_id
		WHERE p.host_id = $1
		  AND b.status IN ('confirmed','completed')
		  AND date_trunc('month', b.created_at) = date_trunc('month', NOW())`,
		userID).Scan(&currentMonthRevenue)

	// ── 8. Всего броней ──────────────────────────────────────────────────
	var totalBookings int
	for _, sc := range statusCounts {
		totalBookings += sc.Count
	}

	return c.JSON(fiber.Map{
		"monthly_revenue":      monthlyRevenues,
		"status_counts":        statusCounts,
		"top_properties":       topProperties,
		"avg_rating":           avgRating,
		"response_rate":        responseRate,
		"occupancy_rate":       occupancyRate,
		"current_month_revenue": currentMonthRevenue,
		"total_bookings":       totalBookings,
		"active_properties":    activeProperties,
		"generated_at":         time.Now().UTC().Format(time.RFC3339),
	})
}

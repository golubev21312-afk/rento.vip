package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v3"
	"github.com/gofiber/fiber/v3/middleware/static"
	"github.com/rentfolio/backend/internal/cache"
	"github.com/rentfolio/backend/internal/config"
	"github.com/rentfolio/backend/internal/db"
	"github.com/rentfolio/backend/internal/handlers"
	"github.com/rentfolio/backend/internal/middleware"
	"github.com/rentfolio/backend/internal/repository"
	"github.com/rentfolio/backend/internal/services"
	wsHub "github.com/rentfolio/backend/internal/websocket"
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
)

func main() {
	// ── Логгер ────────────────────────────────────────────────
	log := newLogger()
	defer log.Sync()

	// ── Конфиг ────────────────────────────────────────────────
	cfg, err := config.Load()
	if err != nil {
		log.Fatal("config load", zap.Error(err))
	}
	log.Info("config loaded", zap.String("env", cfg.App.Env))

	// ── PostgreSQL ────────────────────────────────────────────
	ctx := context.Background()
	pool, err := db.New(ctx, cfg.DB)
	if err != nil {
		log.Fatal("db connect", zap.Error(err))
	}
	defer pool.Close()
	log.Info("postgresql connected")

	// ── Авто-миграции при старте ───────────────────────────────
	migrateURL := db.MigrateURL(cfg.DB.Host, cfg.DB.Port, cfg.DB.User, cfg.DB.Password, cfg.DB.Name, cfg.DB.SSLMode)
	if err := db.RunMigrations(migrateURL); err != nil {
		log.Fatal("migrations failed", zap.Error(err))
	}
	log.Info("migrations applied")

	// ── Зависимости (DI вручную) ──────────────────────────────
	userRepo := repository.NewUserRepository(pool)
	authSvc := services.NewAuthService(userRepo, pool, cfg, log)
	authHandler := handlers.NewAuthHandler(authSvc, cfg, log)
	meHandler := handlers.NewMeHandler(userRepo, authSvc, cfg, log)

	// In-memory кэш каталога (TTL 60s, заменяет Redis)
	appCache := cache.New()
	appCache.StartCleanup(5 * time.Minute)

	// Properties (Фаза 03)
	propRepo := repository.NewPropertyRepository(pool)
	propSvc := services.NewPropertyService(propRepo, appCache, cfg, log)
	propHandler := handlers.NewPropertyHandler(propSvc, cfg, log)
	photoHandler := handlers.NewPhotoHandler(propSvc, cfg, log)

	// Search (Фаза 04)
	searchHandler := handlers.NewSearchHandler(propRepo, log)

	// Tour (Фаза 04)
	tourRepo := repository.NewTourRepository(pool)
	tourSvc := services.NewTourService(tourRepo, propRepo, cfg, log)
	tourHandler := handlers.NewTourHandler(tourSvc, log)

	// Pricing (Фаза 04)
	pricingRepo := repository.NewPricingRepository(pool)
	pricingSvc := services.NewPricingService(pricingRepo, propRepo, appCache, cfg, log)
	pricingHandler := handlers.NewPricingHandler(pricingSvc, log)

	// iCal (Фаза 04)
	icalRepo := repository.NewICalRepository(pool)
	icalSvc := services.NewICalService(icalRepo, propRepo, log)
	icalHandler := handlers.NewICalHandler(icalSvc, log)

	// Currency (Фаза 04)
	currencyHandler := handlers.NewCurrencyHandler(log)

	// ── Rate limit конфигурации ────────────────────────────────
	rateLimitAuthed := middleware.RateLimit(middleware.RateLimitByUser, 200, time.Minute)

	// ── Fiber App ─────────────────────────────────────────────
	app := fiber.New(fiber.Config{
		AppName:      "RentFolio API v1",
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
		BodyLimit:    50 * 1024 * 1024, // 50MB
		ErrorHandler: func(c fiber.Ctx, err error) error {
			code := fiber.StatusInternalServerError
			msg := "внутренняя ошибка сервера"
			var e *fiber.Error
			if errors.As(err, &e) {
				code = e.Code
				msg = e.Message
			}
			return c.Status(code).JSON(fiber.Map{"error": msg})
		},
	})

	// ── Глобальные middleware ──────────────────────────────────
	app.Use(middleware.Recover(log))
	app.Use(middleware.CORS(cfg.Frontend))
	app.Use(middleware.RequestLogger(log))

	// ── Root — API Explorer ────────────────────────────────────
	app.Get("/", func(c fiber.Ctx) error {
		c.Set("Content-Type", "text/html; charset=utf-8")
		return c.SendString(rootHTML)
	})

	// ── Health check ──────────────────────────────────────────
	app.Get("/api/health", func(c fiber.Ctx) error {
		return c.JSON(fiber.Map{
			"status":  "ok",
			"version": "1.0.0",
			"env":     cfg.App.Env,
		})
	})

	// ── Статика /uploads (в production это делает Nginx) ──────
	app.Use("/uploads", static.New(cfg.Storage.Path))

	// ── API группа ────────────────────────────────────────────
	api := app.Group("/api")

	// ── Auth endpoints (Фаза 02) ──────────────────────────────
	auth := api.Group("/auth")
	auth.Post("/register", authHandler.Register)
	auth.Post("/login", authHandler.Login)
	auth.Post("/refresh", authHandler.Refresh)
	auth.Get("/verify/:token", authHandler.VerifyEmail)
	auth.Post("/forgot-password", authHandler.ForgotPassword)
	auth.Post("/reset-password", authHandler.ResetPassword)

	authProtected := api.Group("/auth", middleware.JWTAuth(cfg.JWT, pool))
	authProtected.Post("/logout", authHandler.Logout)

	// ── Me endpoints (Фаза 02) ────────────────────────────────
	// ВАЖНО: все /me маршруты в ОДНОЙ группе, иначе Fiber v3 beta
	// вызывает middleware каждой группы с одинаковым prefix → rate limit
	// срабатывает N раз вместо 1.
	me := api.Group("/me", middleware.JWTAuth(cfg.JWT, pool), rateLimitAuthed)
	me.Get("/", meHandler.GetMe)
	me.Patch("/", meHandler.UpdateMe)
	me.Get("/settings", meHandler.GetSettings)
	me.Patch("/settings", meHandler.UpdateSettings)
	me.Post("/avatar", meHandler.UploadAvatar)
	me.Post("/verification", meHandler.UploadVerificationDocs)

	pushGroup := api.Group("/push", middleware.JWTAuth(cfg.JWT, pool), rateLimitAuthed)
	pushGroup.Post("/subscribe", meHandler.SubscribePush)

	// ── Properties (Фаза 03) ──────────────────────────────────
	// Публичные
	props := api.Group("/properties")
	props.Get("/", propHandler.List)
	props.Get("/:slug", propHandler.GetBySlug)
	props.Get("/:id/availability", propHandler.GetAvailability)
	props.Get("/:id/price", propHandler.GetPrice)

	// Публичные Фаза 04 (тур + ical export)
	props.Get("/:id/tour", tourHandler.Get)
	props.Get("/:id/calendar.ics", icalHandler.Export)

	// Список отзывов — отдельный prefix, иначе Fiber v3 propsAuth перехватывает /properties/*
	bookingRepo := repository.NewBookingRepository(pool)
	reviewRepo := repository.NewReviewRepository(pool)
	reviewSvc := services.NewReviewService(reviewRepo, bookingRepo, log)
	reviewHandler := handlers.NewReviewHandler(reviewSvc, log)
	api.Get("/property-reviews/:id", reviewHandler.ListByProperty)

	// Защищённые
	propsAuth := api.Group("/properties", middleware.JWTAuth(cfg.JWT, pool))
	propsAuth.Post("/",
		middleware.RoleGuard("host", "admin"),
		propHandler.Create,
	)
	propsAuth.Patch("/:id", propHandler.Patch)
	propsAuth.Patch("/:id/translations", propHandler.SetPropertyTranslation)
	propsAuth.Delete("/:id", propHandler.Delete)
	propsAuth.Post("/:id/photos", photoHandler.Upload)
	propsAuth.Patch("/:id/photos/reorder", photoHandler.Reorder)
	propsAuth.Delete("/:id/photos/:pid", photoHandler.DeletePhoto)

	// Тур (Фаза 04) — защищённые
	propsAuth.Post("/:id/tour", tourHandler.Upload)
	propsAuth.Patch("/:id/tour/hotspots", tourHandler.UpdateHotspots)
	propsAuth.Patch("/:id/tour/toggle", tourHandler.ToggleTour)
	propsAuth.Delete("/:id/tour", tourHandler.DeleteTour)

	// iCal sync (Фаза 04) — защищённые
	propsAuth.Post("/:id/ical-sync", icalHandler.AddSync)
	propsAuth.Get("/:id/ical-sync", icalHandler.ListSyncs)
	propsAuth.Delete("/:id/ical-sync/:sid", icalHandler.DeleteSync)
	propsAuth.Post("/:id/ical-sync/:sid/run", icalHandler.TriggerSync)

	// Me/properties — добавляем в уже существующую группу me
	me.Get("/properties", propHandler.GetMyProperties)
	me.Get("/properties/archived", propHandler.ListArchived)

	// Архивирование объектов (Фаза 06)
	propsAuth.Patch("/:id/archive", propHandler.Archive)
	propsAuth.Patch("/:id/unarchive", propHandler.Unarchive)
	// Верификация объекта (Фаза 06)
	propsAuth.Post("/:id/verification", propHandler.UploadVerificationDoc)

	// ── Pricing Rules (Фаза 04) ───────────────────────────────
	pricingGroup := api.Group("/pricing-rules", middleware.JWTAuth(cfg.JWT, pool))
	pricingGroup.Post("/", pricingHandler.CreateRule)
	pricingGroup.Get("/", pricingHandler.ListRules)
	pricingGroup.Delete("/:id", pricingHandler.DeleteRule)

	// ── Search (Фаза 04) — публичный ─────────────────────────
	api.Get("/search", searchHandler.Search)

	// ── Currencies (Фаза 04) — публичный ─────────────────────
	api.Get("/currencies", currencyHandler.GetRates)

	// ── Bookings + Chat + Notifications (Фаза 05) ────────────
	// bookingRepo инициализирован ранее (до propsAuth) чтобы обойти Fiber v3 route interception
	notifRepo := repository.NewNotificationRepository(pool)
	notifSvc := services.NewNotificationService(notifRepo, userRepo, pool, log)
	// Payment  — до bookingSvc, т.к. CancelBooking использует paymentSvc
	paymentSvc := services.NewPaymentService(bookingRepo, cfg.Stripe.SecretKey, cfg.Stripe.WebhookSecret, cfg.Frontend, log)
	paymentHandler := handlers.NewPaymentHandler(paymentSvc, log)
	bookingSvc := services.NewBookingService(bookingRepo, propRepo, userRepo, notifSvc, paymentSvc, cfg, log)
	bookingHandler := handlers.NewBookingHandler(bookingSvc, log)
	promoRepo := repository.NewPromoRepository(pool)
	promoSvc := services.NewPromoService(promoRepo, log)
	promoHandler := handlers.NewPromoHandler(bookingSvc, promoSvc, log)
	notifHandler := handlers.NewNotificationHandler(notifRepo, notifSvc, log)

	hub := wsHub.New(log)
	convRepo := repository.NewConversationRepository(pool)
	chatSvc := services.NewChatService(convRepo, userRepo, notifSvc, hub, log)
	chatHandler := handlers.NewChatHandler(chatSvc, hub, cfg, log)

	// Payment routes (Фаза 08)
	// Webhook — без JWT, Stripe подписывает через Stripe-Signature
	api.Post("/payments/webhook", paymentHandler.Webhook)
	// Защищённые
	paymentsAuth := api.Group("/payments", middleware.JWTAuth(cfg.JWT, pool))
	paymentsAuth.Post("/checkout", paymentHandler.CreateCheckout)
	paymentsAuth.Get("/:booking_id/status", paymentHandler.GetStatus)

	// Bookings routes
	bookingsAuth := api.Group("/bookings", middleware.JWTAuth(cfg.JWT, pool))
	bookingsAuth.Post("/", bookingHandler.Create)
	bookingsAuth.Get("/:id", bookingHandler.GetByID)
	bookingsAuth.Patch("/:id/status", bookingHandler.UpdateStatus)
	bookingsAuth.Patch("/:id/archive", bookingHandler.Archive)
	bookingsAuth.Get("/:id/voucher.pdf", bookingHandler.GetVoucher)

	// Me/bookings — в той же группе me
	me.Get("/bookings", bookingHandler.ListMy)
	me.Get("/bookings/archived", bookingHandler.ListArchived)

	// Promo
	promoGroup := api.Group("/promo", middleware.JWTAuth(cfg.JWT, pool))
	promoGroup.Post("/validate", promoHandler.ValidatePromo)
	promoGroup.Post("/", middleware.RoleGuard("host", "admin"), promoHandler.CreatePromo)
	promoGroup.Get("/", middleware.RoleGuard("host", "admin"), promoHandler.ListMyPromos)
	promoGroup.Delete("/:id", middleware.RoleGuard("host", "admin"), promoHandler.DeletePromo)

	// Conversations + Chat
	convsAuth := api.Group("/conversations", middleware.JWTAuth(cfg.JWT, pool))
	convsAuth.Get("/", chatHandler.ListConversations)
	convsAuth.Post("/", chatHandler.StartConversation)
	convsAuth.Get("/:id/messages", chatHandler.ListMessages)
	convsAuth.Post("/:id/messages", chatHandler.SendMessageHTTP)
	convsAuth.Post("/:id/read", chatHandler.MarkRead)
	convsAuth.Delete("/:id", chatHandler.DeleteConversation)

	// Support chat — для авторизованных пользователей
	supportGroup := api.Group("/support", middleware.JWTAuth(cfg.JWT, pool))
	supportGroup.Post("/conversation", chatHandler.StartSupportChat)

	// WebSocket — без JWTAuth middleware (JWT через первый фрейм)
	app.Get("/api/ws/:convId", chatHandler.ServeWS)

	// Notifications
	notifGroup := api.Group("/notifications", middleware.JWTAuth(cfg.JWT, pool))
	notifGroup.Get("/", notifHandler.List)
	notifGroup.Post("/read-all", notifHandler.MarkAllRead)
	notifGroup.Delete("/", notifHandler.DeleteAll)

	// ── Collections/Wishlist (Фаза 06) ──────────────────────
	collRepo := repository.NewCollectionRepository(pool)
	collSvc := services.NewCollectionService(collRepo, log)
	collHandler := handlers.NewCollectionHandler(collSvc, log)

	// Публичные эндпоинты коллекций — другой prefix, чтобы избежать конфликт с group JWTAuth
	api.Get("/collections/shared/:token", collHandler.GetShared)
	api.Get("/public-collections", collHandler.ListPublic)

	collsAuth := api.Group("/collections", middleware.JWTAuth(cfg.JWT, pool))
	collsAuth.Get("/", collHandler.List)
	collsAuth.Post("/", collHandler.Create)
	collsAuth.Patch("/:id", collHandler.Update)
	collsAuth.Get("/check", collHandler.CheckProperty)
	collsAuth.Delete("/unsave", collHandler.RemoveFromAll)
	collsAuth.Get("/:id/items", collHandler.GetItems)
	collsAuth.Post("/:id/items", collHandler.AddItem)
	collsAuth.Delete("/:id/items/:pid", collHandler.RemoveItem)
	collsAuth.Delete("/:id", collHandler.Delete)

	// ── Reviews (Фаза 06) ────────────────────────────────────
	// reviewRepo/reviewSvc/reviewHandler инициализированы ранее (до propsAuth)
	// публичный GET /:id/reviews тоже зарегистрирован там

	reviewsAuth := api.Group("/reviews", middleware.JWTAuth(cfg.JWT, pool))
	reviewsAuth.Post("/", reviewHandler.Create)
	reviewsAuth.Patch("/:id/reply", reviewHandler.Reply)
	// Отзыв по бронированию — авторизован
	bookingsAuth.Get("/:id/review", reviewHandler.GetByBooking)

	// ── Host Public Profile (Фаза 06) ───────────────────────
	hostHandler := handlers.NewHostHandler(propRepo, userRepo, pool, log)
	api.Get("/hosts/:id", hostHandler.GetPublicProfile)

	// ── Analytics (Фаза 07) ──────────────────────────────────
	analyticsHandler := handlers.NewAnalyticsHandler(pool, log)
	analyticsGroup := api.Group("/analytics", middleware.JWTAuth(cfg.JWT, pool))
	analyticsGroup.Get("/host", analyticsHandler.HostStats)

	// ── Admin (Фаза 06) ──────────────────────────────────────
	adminHandler := handlers.NewAdminHandler(propRepo, userRepo, notifSvc, pool, cfg, log)
	adminGroup := api.Group("/admin", middleware.JWTAuth(cfg.JWT, pool), middleware.RoleGuard("admin"))
	adminGroup.Get("/users", adminHandler.ListUsers)
	adminGroup.Patch("/users/:id/status", adminHandler.UpdateUserStatus)
	adminGroup.Patch("/users/:id/verify", adminHandler.VerifyGuest)
	adminGroup.Patch("/users/:id/block", adminHandler.BlockUser)
	adminGroup.Delete("/users/:id", adminHandler.DeleteUser)
	adminGroup.Get("/properties", adminHandler.ListProperties)
	adminGroup.Patch("/properties/:id/verify", adminHandler.VerifyProperty)
	adminGroup.Get("/verifications", adminHandler.ListPendingVerifications)
	adminGroup.Get("/support", adminHandler.ListSupportChats)

	// ── Sitemap (Фаза 07) ────────────────────────────────────
	app.Get("/sitemap.xml", func(c fiber.Ctx) error {
		rows, err := pool.QueryRows(c.Context(), `
			SELECT slug, updated_at
			FROM properties
			WHERE status = 'active'
			ORDER BY updated_at DESC
			LIMIT 5000`)
		if err != nil {
			log.Error("sitemap query", zap.Error(err))
			return c.Status(fiber.StatusInternalServerError).SendString("error")
		}
		defer rows.Close()

		baseURL := cfg.Frontend
		xml := `<?xml version="1.0" encoding="UTF-8"?>` + "\n"
		xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` + "\n"
		xml += "  <url><loc>" + baseURL + "/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>\n"
		for rows.Next() {
			var slug string
			var updatedAt time.Time
			if err := rows.Scan(&slug, &updatedAt); err == nil {
				xml += "  <url><loc>" + baseURL + "/properties/" + slug + "</loc>"
				xml += "<lastmod>" + updatedAt.Format("2006-01-02") + "</lastmod>"
				xml += "<changefreq>weekly</changefreq><priority>0.8</priority></url>\n"
			}
		}
		xml += `</urlset>`

		c.Set("Content-Type", "application/xml; charset=utf-8")
		return c.SendString(xml)
	})

	// ── Docs ──────────────────────────────────────────────────
	docsPath := filepath.Join("..", "docs")
	app.Get("/docs", func(c fiber.Ctx) error {
		entries, err := os.ReadDir(docsPath)
		if err != nil {
			return c.Status(500).SendString("docs directory not found")
		}
		var items strings.Builder
		labels := map[string]string{
			"PHASE_01_FOUNDATION":                    "Фаза 01 — Фундамент",
			"PHASE_02_AUTH":                          "Фаза 02 — Аутентификация и профиль",
			"PHASE_03_PROPERTIES":                    "Фаза 03 — Объекты: CRUD, Inline Edit, Фото",
			"PHASE_04_SEARCH_TOURS_PRICING_ICAL":     "Фаза 04 — Поиск, 360° Туры, Цены, iCal",
			"PHASE_05_BOOKINGS_CHAT_NOTIFICATIONS":   "Фаза 05 — Бронирования, Чат, Уведомления",
			"PHASE_06_REVIEWS_WISHLIST_VERIFICATION": "Фаза 06 — Отзывы, Wishlist, Верификация",
			"PHASE_07_ANALYTICS_ADMIN":               "Фаза 07 — Аналитика, Admin, Полировка",
			"TRANSLATIONS_I18N":                      "Переводы и i18n",
		}
		for _, e := range entries {
			if e.IsDir() || !strings.HasSuffix(e.Name(), ".md") {
				continue
			}
			name := strings.TrimSuffix(e.Name(), ".md")
			title := labels[name]
			if title == "" {
				title = strings.ReplaceAll(name, "_", " ")
			}
			items.WriteString(fmt.Sprintf(
				`<li><a href="/docs/%s"><span class="dot"></span><span class="name">%s</span><span class="arrow">&#8250;</span></a></li>`,
				name, title,
			))
		}
		c.Set("Content-Type", "text/html; charset=utf-8")
		return c.SendString(strings.Replace(docsIndexHTML, "{{ITEMS}}", items.String(), 1))
	})
	app.Get("/docs/:name", func(c fiber.Ctx) error {
		name := c.Params("name")
		if strings.Contains(name, "..") || strings.Contains(name, "/") || strings.Contains(name, "\\") {
			return c.Status(400).SendString("invalid name")
		}
		data, err := os.ReadFile(filepath.Join(docsPath, name+".md"))
		if err != nil {
			return c.Status(404).SendString("документ не найден")
		}
		mdJSON, _ := json.Marshal(string(data))
		c.Set("Content-Type", "text/html; charset=utf-8")
		return c.SendString(strings.Replace(docsPageHTML, "{{CONTENT}}", string(mdJSON), 1))
	})

	// ── iCal Cron (Фаза 04) ───────────────────────────────────
	cronCtx, cronCancel := context.WithCancel(ctx)
	go icalSvc.RunSyncCron(cronCtx, 6*time.Hour)
	// Auto-reject cron (Фаза 05)
	go bookingSvc.AutoRejectCron(1 * time.Hour)
	// Auto-complete cron (Фаза 05)
	go bookingSvc.AutoCompleteCron(1 * time.Hour)

	// ── Graceful shutdown ─────────────────────────────────────
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)

	go func() {
		addr := fmt.Sprintf(":%s", cfg.App.Port)
		log.Info("server started", zap.String("addr", addr))
		if err := app.Listen(addr); err != nil {
			log.Error("server error", zap.Error(err))
		}
	}()

	<-quit
	log.Info("shutdown signal received")
	cronCancel()

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := app.ShutdownWithContext(shutdownCtx); err != nil {
		log.Error("shutdown error", zap.Error(err))
	}
	log.Info("server stopped gracefully")
}

// newLogger создаёт zap логгер: JSON в production, human-readable в dev.
func newLogger() *zap.Logger {
	env := os.Getenv("APP_ENV")
	var cfg zap.Config
	if env == "production" {
		cfg = zap.NewProductionConfig()
	} else {
		cfg = zap.NewDevelopmentConfig()
		cfg.EncoderConfig.EncodeLevel = zapcore.CapitalColorLevelEncoder
	}
	log, err := cfg.Build()
	if err != nil {
		panic(fmt.Sprintf("logger init: %v", err))
	}
	return log
}

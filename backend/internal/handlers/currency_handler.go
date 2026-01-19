package handlers

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"sync"
	"time"

	"github.com/gofiber/fiber/v3"
	"go.uber.org/zap"
)

const (
	currencyCacheTTL = time.Hour
)

// currencyCache — простой in-memory кэш курсов валют.
var currencyCache struct {
	sync.RWMutex
	data      map[string]float64
	fetchedAt time.Time
}

// Статичные курсы-заглушка (используются при ошибке API).
var fallbackRates = map[string]float64{
	"USD": 1.0,
	"EUR": 0.92,
	"RUB": 90.0,
	"GBP": 0.79,
	"CNY": 7.24,
	"JPY": 149.0,
	"AED": 3.67,
	"TRY": 32.0,
	"THB": 35.0,
	"IDR": 15500.0,
}

// CurrencyHandler — обработчики курсов валют.
type CurrencyHandler struct {
	log *zap.Logger
}

func NewCurrencyHandler(log *zap.Logger) *CurrencyHandler {
	return &CurrencyHandler{log: log}
}

// GetRates — GET /api/currencies
// Возвращает курсы валют относительно USD из кэша (TTL 1h).
func (h *CurrencyHandler) GetRates(c fiber.Ctx) error {
	rates := h.fetchRates()
	return c.JSON(fiber.Map{
		"base":  "USD",
		"rates": rates,
	})
}

// fetchRates возвращает курсы из кэша или запрашивает их.
func (h *CurrencyHandler) fetchRates() map[string]float64 {
	currencyCache.RLock()
	if currencyCache.data != nil && time.Since(currencyCache.fetchedAt) < currencyCacheTTL {
		data := currencyCache.data
		currencyCache.RUnlock()
		return data
	}
	currencyCache.RUnlock()

	// Пробуем загрузить с publicapis.net (бесплатный, без ключа)
	rates := h.fetchFromAPI()
	if rates == nil {
		h.log.Warn("currency api unavailable, using fallback rates")
		rates = fallbackRates
	}

	currencyCache.Lock()
	currencyCache.data = rates
	currencyCache.fetchedAt = time.Now()
	currencyCache.Unlock()

	return rates
}

// fetchFromAPI пробует получить курсы с публичного API.
func (h *CurrencyHandler) fetchFromAPI() map[string]float64 {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Используем publicapis.net — бесплатный API без токена
	req, err := http.NewRequestWithContext(ctx, http.MethodGet,
		"https://api.exchangerate-api.com/v4/latest/USD", nil)
	if err != nil {
		return nil
	}

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil
	}

	body, err := io.ReadAll(io.LimitReader(resp.Body, 64*1024))
	if err != nil {
		return nil
	}

	var result struct {
		Rates map[string]float64 `json:"rates"`
	}
	if err := json.Unmarshal(body, &result); err != nil {
		return nil
	}

	return result.Rates
}

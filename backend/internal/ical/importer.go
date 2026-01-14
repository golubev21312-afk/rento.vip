package ical

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"time"

	ics "github.com/arran4/golang-ical"
	"github.com/rentfolio/backend/internal/repository"
)

// ImportURL парсит внешний .ics URL и блокирует даты в property_availability.
func ImportURL(
	ctx context.Context,
	propertyID, url string,
	icalRepo *repository.ICalRepository,
) error {
	// Загружаем .ics файл с таймаутом
	client := &http.Client{Timeout: 30 * time.Second}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return fmt.Errorf("ical import: create request: %w", err)
	}
	req.Header.Set("User-Agent", "RentFolio/1.0 iCal Sync")

	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("ical import: fetch: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("ical import: http %d from %s", resp.StatusCode, url)
	}

	// Ограничиваем размер ответа (1MB)
	limitedReader := io.LimitReader(resp.Body, 1*1024*1024)

	cal, err := ics.ParseCalendar(limitedReader)
	if err != nil {
		return fmt.Errorf("ical import: parse: %w", err)
	}

	// Собираем все заблокированные даты
	var dates []time.Time
	now := time.Now()
	future := now.AddDate(2, 0, 0)

	for _, comp := range cal.Components {
		event, ok := comp.(*ics.VEvent)
		if !ok {
			continue
		}

		start, err := event.GetStartAt()
		if err != nil {
			continue
		}
		end, err := event.GetEndAt()
		if err != nil {
			// Если нет DTEND — один день
			end = start.AddDate(0, 0, 1)
		}

		// Генерируем каждый день в диапазоне [start, end)
		for d := start; d.Before(end); d = d.AddDate(0, 0, 1) {
			// Фильтруем: только будущие даты (не далее 2 лет)
			if d.After(now) && d.Before(future) {
				dates = append(dates, d)
			}
		}
	}

	// Блокируем даты в БД (идемпотентно)
	if err := icalRepo.BlockDatesFromICal(ctx, propertyID, dates); err != nil {
		return fmt.Errorf("ical import: block dates: %w", err)
	}

	return nil
}

package ical

import (
	"context"
	"fmt"
	"strings"
	"time"

	ics "github.com/arran4/golang-ical"
	"github.com/rentfolio/backend/internal/repository"
)

// Export генерирует RFC 5545 .ics файл из броней и блокировок объекта.
func Export(
	ctx context.Context,
	propertyID string,
	propRepo *repository.PropertyRepository,
) ([]byte, error) {
	// Получаем объект
	prop, err := propRepo.GetByID(ctx, propertyID)
	if err != nil {
		return nil, fmt.Errorf("ical export: get property: %w", err)
	}

	// Диапазон: 1 год назад — 2 года вперёд
	from := time.Now().AddDate(-1, 0, 0)
	to := time.Now().AddDate(2, 0, 0)

	blockedDates, err := propRepo.GetBlockedDates(ctx, propertyID, from, to)
	if err != nil {
		return nil, fmt.Errorf("ical export: blocked dates: %w", err)
	}

	cal := ics.NewCalendar()
	cal.SetMethod(ics.MethodPublish)
	cal.SetProductId("-//RentFolio//RentFolio Calendar//RU")
	cal.SetVersion("2.0")
	cal.SetCalscale("GREGORIAN")

	// Имя и временная зона календаря
	cal.SetXWRCalName(prop.Title)
	cal.SetXWRTimezone("UTC")

	// Группируем последовательные даты в блоки
	type block struct {
		start time.Time
		end   time.Time
	}

	var blocks []block
	for _, d := range blockedDates {
		if len(blocks) == 0 {
			blocks = append(blocks, block{start: d, end: d.AddDate(0, 0, 1)})
			continue
		}
		last := &blocks[len(blocks)-1]
		if d.Equal(last.end) {
			last.end = d.AddDate(0, 0, 1)
		} else {
			blocks = append(blocks, block{start: d, end: d.AddDate(0, 0, 1)})
		}
	}

	// Создаём VEVENT для каждого блока
	for i, b := range blocks {
		event := cal.AddEvent(fmt.Sprintf("blocked-%s-%d@rentfolio", propertyID, i))
		event.SetCreatedTime(time.Now())
		event.SetDtStampTime(time.Now())
		event.SetModifiedAt(time.Now())
		event.SetStartAt(b.start)
		event.SetEndAt(b.end)
		event.SetSummary("Недоступно")
		event.SetDescription("Дата заблокирована")
	}

	var buf strings.Builder
	if err := cal.SerializeTo(&buf); err != nil {
		return nil, fmt.Errorf("ical export: serialize: %w", err)
	}

	return []byte(buf.String()), nil
}

// Package pdf генерирует HTML-ваучеры бронирований.
// В production подключить chromedp или wkhtmltopdf для конвертации в PDF.
package pdf

import (
	"fmt"
	"time"

	"github.com/rentfolio/backend/internal/models"
)

// VoucherData — данные для генерации ваучера.
type VoucherData struct {
	Booking  *models.Booking
	Property *models.Property
	Guest    *models.User
	Lang     string // "ru" | "en" | "de"
}

// voucherLabels — переводы строк ваучера.
type voucherLabels struct {
	Title         string
	BookingNum    string
	StatusOK      string
	SectionProp   string
	LabelTitle    string
	LabelCity     string
	LabelAddress  string
	SectionDates  string
	LabelCheckIn  string
	LabelCheckOut string
	LabelNights   string
	LabelGuests   string
	SectionGuest  string
	LabelName     string
	SectionPrice  string
	LabelBase     string
	LabelDiscount string
	LabelTotal    string
	Footer        string
}

var labels = map[string]voucherLabels{
	"ru": {
		Title: "Ваучер бронирования", BookingNum: "Бронирование #%s",
		StatusOK: "✓ Подтверждено", SectionProp: "Объект",
		LabelTitle: "Название", LabelCity: "Город", LabelAddress: "Адрес",
		SectionDates: "Даты проживания", LabelCheckIn: "ЗАЕЗД", LabelCheckOut: "ВЫЕЗД",
		LabelNights: "Ночей", LabelGuests: "Гостей",
		SectionGuest: "Гость", LabelName: "Имя",
		SectionPrice: "Стоимость", LabelBase: "Базовая стоимость",
		LabelDiscount: "Скидка", LabelTotal: "Итого",
		Footer: "Сгенерировано %s · RentFolio © 2026",
	},
	"en": {
		Title: "Booking Voucher", BookingNum: "Booking #%s",
		StatusOK: "✓ Confirmed", SectionProp: "Property",
		LabelTitle: "Name", LabelCity: "City", LabelAddress: "Address",
		SectionDates: "Stay Dates", LabelCheckIn: "CHECK-IN", LabelCheckOut: "CHECK-OUT",
		LabelNights: "Nights", LabelGuests: "Guests",
		SectionGuest: "Guest", LabelName: "Name",
		SectionPrice: "Payment", LabelBase: "Base price",
		LabelDiscount: "Discount", LabelTotal: "Total",
		Footer: "Generated %s · RentFolio © 2026",
	},
	"de": {
		Title: "Buchungsbestätigung", BookingNum: "Buchung #%s",
		StatusOK: "✓ Bestätigt", SectionProp: "Objekt",
		LabelTitle: "Name", LabelCity: "Stadt", LabelAddress: "Adresse",
		SectionDates: "Aufenthaltsdaten", LabelCheckIn: "ANREISE", LabelCheckOut: "ABREISE",
		LabelNights: "Nächte", LabelGuests: "Gäste",
		SectionGuest: "Gast", LabelName: "Name",
		SectionPrice: "Kosten", LabelBase: "Grundpreis",
		LabelDiscount: "Rabatt", LabelTotal: "Gesamt",
		Footer: "Erstellt %s · RentFolio © 2026",
	},
}

// GenerateVoucherHTML возвращает HTML ваучера.
func GenerateVoucherHTML(data VoucherData) string {
	b := data.Booking
	p := data.Property
	g := data.Guest

	lang := data.Lang
	if lang == "" {
		lang = "ru"
	}
	l, ok := labels[lang]
	if !ok {
		l = labels["ru"]
	}

	guestName := "—"
	guestEmail := ""
	if g != nil {
		guestName = g.Name
		guestEmail = g.Email
	}
	propTitle := "—"
	propCity := "—"
	propAddress := "—"
	if p != nil {
		propTitle = p.Title
		if p.City != "" {
			propCity = p.City
		}
		if p.Address != "" {
			propAddress = p.Address
		}
	}

	nights := int(b.CheckOut.Sub(b.CheckIn).Hours() / 24)

	checkInStr := b.CheckIn.Format("02.01.2006")
	checkOutStr := b.CheckOut.Format("02.01.2006")
	if lang == "en" {
		checkInStr = b.CheckIn.Format("Jan 02, 2006")
		checkOutStr = b.CheckOut.Format("Jan 02, 2006")
	} else if lang == "de" {
		checkInStr = b.CheckIn.Format("02.01.2006")
		checkOutStr = b.CheckOut.Format("02.01.2006")
	}

	discountHTML := ""
	if b.DiscountAmount > 0 {
		promoSuffix := ""
		if b.PromoCode != nil && *b.PromoCode != "" {
			promoSuffix = " (" + *b.PromoCode + ")"
		}
		discountHTML = fmt.Sprintf(
			`<div class="row"><span class="label">%s%s</span><span class="value" style="color:#16a34a">-%.2f %s</span></div>`,
			l.LabelDiscount, promoSuffix, b.DiscountAmount, b.Currency,
		)
	}

	guestEmailRow := ""
	if guestEmail != "" {
		guestEmailRow = fmt.Sprintf(`<div class="row"><span class="label">Email</span><span class="value">%s</span></div>`, guestEmail)
	}

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="%s">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>RentFolio — %s #%s</title>
<style>
  body { font-family: 'Arial', sans-serif; margin: 0; padding: 40px; color: #1a1a2e; background: #fff; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #8B5CF6; padding-bottom: 20px; margin-bottom: 30px; }
  .logo { font-size: 28px; font-weight: 700; color: #8B5CF6; letter-spacing: -0.02em; }
  .booking-id { font-size: 13px; color: #6b7280; margin-top: 4px; }
  .status { display: inline-block; padding: 6px 16px; border-radius: 20px; background: #dcfce7; color: #16a34a; font-weight: 600; font-size: 14px; }
  .section { margin-bottom: 24px; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px; }
  .section-title { font-size: 13px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 12px; }
  .row { display: flex; justify-content: space-between; margin-bottom: 8px; }
  .label { color: #6b7280; font-size: 14px; }
  .value { font-weight: 600; font-size: 14px; text-align: right; max-width: 60%%; }
  .total-row { border-top: 2px solid #e5e7eb; padding-top: 12px; margin-top: 12px; }
  .total-value { font-size: 22px; color: #8B5CF6; font-weight: 700; }
  .qr-placeholder { width: 80px; height: 80px; border: 2px solid #e5e7eb; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #9ca3af; text-align: center; flex-shrink: 0; }
  .header-right { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
  .footer { margin-top: 40px; text-align: center; color: #9ca3af; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 20px; }
  .dates-block { display: flex; gap: 24px; }
  .date-item { flex: 1; }
  .date-label { font-size: 12px; color: #9ca3af; margin-bottom: 4px; }
  .date-value { font-size: 20px; font-weight: 700; }
  @media print { body { padding: 20px; } }
</style>
</head>
<body>
<div class="header">
  <div>
    <div class="logo">RentFolio</div>
    <div class="booking-id">%s</div>
  </div>
  <div class="header-right">
    <span class="status">%s</span>
    <div class="qr-placeholder">QR<br/>%s</div>
  </div>
</div>

<div class="section">
  <div class="section-title">%s</div>
  <div class="row"><span class="label">%s</span><span class="value">%s</span></div>
  <div class="row"><span class="label">%s</span><span class="value">%s</span></div>
  <div class="row"><span class="label">%s</span><span class="value">%s</span></div>
</div>

<div class="section">
  <div class="section-title">%s</div>
  <div class="dates-block">
    <div class="date-item">
      <div class="date-label">%s</div>
      <div class="date-value">%s</div>
    </div>
    <div class="date-item">
      <div class="date-label">%s</div>
      <div class="date-value">%s</div>
    </div>
  </div>
  <div class="row" style="margin-top: 12px;"><span class="label">%s</span><span class="value">%d</span></div>
  <div class="row"><span class="label">%s</span><span class="value">%d</span></div>
</div>

<div class="section">
  <div class="section-title">%s</div>
  <div class="row"><span class="label">%s</span><span class="value">%s</span></div>
  %s
</div>

<div class="section">
  <div class="section-title">%s</div>
  <div class="row"><span class="label">%s</span><span class="value">%.2f %s</span></div>
  %s
  <div class="row total-row"><span class="label">%s</span><span class="value total-value">%.2f %s</span></div>
</div>

<div class="footer">%s</div>
</body>
</html>`,
		lang,
		l.Title, b.ID[:8],
		// header
		fmt.Sprintf(l.BookingNum, b.ID[:8]),
		l.StatusOK,
		b.ID[:8],
		// property section
		l.SectionProp,
		l.LabelTitle, propTitle,
		l.LabelCity, propCity,
		l.LabelAddress, propAddress,
		// dates section
		l.SectionDates,
		l.LabelCheckIn, checkInStr,
		l.LabelCheckOut, checkOutStr,
		l.LabelNights, nights,
		l.LabelGuests, b.GuestsCount,
		// guest section
		l.SectionGuest,
		l.LabelName, guestName,
		guestEmailRow,
		// price section
		l.SectionPrice,
		l.LabelBase, b.BasePrice, b.Currency,
		discountHTML,
		l.LabelTotal, b.TotalPrice, b.Currency,
		// footer
		fmt.Sprintf(l.Footer, time.Now().Format("02.01.2006 15:04")),
	)
}

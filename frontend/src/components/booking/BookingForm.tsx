// BookingForm — форма бронирования с react-day-picker, промокодом, расчётом цены
import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DayPicker, type DateRange } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { Users, Tag, Loader } from 'lucide-react'
import type { Property } from '@/api/types'
import { createBooking, validatePromo, calcPrice } from '@/api/bookings'
import { getAvailability } from '@/api/properties'
import { useAuthStore } from '@/store/authStore'

interface Props {
  property: Property
}

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0]
}

function diffDays(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

export default function BookingForm({ property }: Props) {
  const { t, i18n } = useTranslation('common')
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()

  const [range, setRange] = useState<DateRange | undefined>()
  const [guests, setGuests] = useState(1)
  const [promo, setPromo] = useState('')
  const [promoError, setPromoError] = useState('')
  const [discount, setDiscount] = useState(0)
  const [promoChecking, setPromoChecking] = useState(false)
  const [priceData, setPriceData] = useState<{ nights: number; total: number; base: number } | null>(null)
  const [priceLoading, setPriceLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [disabledDates, setDisabledDates] = useState<Date[]>([])

  const minDate = useMemo(() => new Date(), [])

  // Загружаем занятые даты (следующие 6 месяцев)
  useEffect(() => {
    const from = new Date()
    const to = new Date()
    to.setMonth(to.getMonth() + 6)
    getAvailability(property.id, formatDate(from), formatDate(to))
      .then((data) => {
        setDisabledDates(data.blocked_dates.map((d) => new Date(d + 'T00:00:00')))
      })
      .catch(() => {})
  }, [property.id])

  // Загрузка цены при изменении дат
  useEffect(() => {
    if (!range?.from || !range?.to) {
      setPriceData(null)
      return
    }
    const checkIn = formatDate(range.from)
    const checkOut = formatDate(range.to)
    setPriceLoading(true)
    calcPrice(property.id, { check_in: checkIn, check_out: checkOut })
      .then((data) => {
        setPriceData({
          nights: data.nights,
          base: data.base_total,
          total: data.total,
        })
      })
      .catch(() => setPriceData(null))
      .finally(() => setPriceLoading(false))
  }, [range, property.id])

  const handlePromoCheck = async () => {
    if (!promo.trim() || !priceData || !range?.from || !range?.to) return
    setPromoChecking(true)
    setPromoError('')
    try {
      const res = await validatePromo({
        code: promo.trim(),
        property_id: property.id,
        check_in: formatDate(range.from),
        check_out: formatDate(range.to),
        base_total: priceData.total,
      })
      if (res.valid) {
        setDiscount(res.discount_amount)
        setPromoError('')
      } else {
        setPromoError(res.error ?? t('booking.promo_invalid'))
        setDiscount(0)
      }
    } catch {
      setPromoError(t('booking.promo_error'))
    } finally {
      setPromoChecking(false)
    }
  }

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    if (!range?.from || !range?.to) {
      setError(t('booking.select_dates'))
      return
    }
    setError('')
    setSubmitting(true)
    try {
      const booking = await createBooking({
        property_id: property.id,
        check_in: formatDate(range.from),
        check_out: formatDate(range.to),
        guests_count: guests,
        promo_code: promo.trim() || undefined,
      })
      navigate(`/bookings/${booking.id}`)
    } catch (e: unknown) {
      const err = e as { response?: { data?: { error?: string } } }
      if (err.response?.data?.error) {
        setError(err.response.data.error)
      } else {
        setError(t('errors.generic'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const nights = range?.from && range?.to ? diffDays(range.from, range.to) : 0
  const total = priceData ? priceData.total - discount : 0

  return (
    <div
      style={{
        background: 'var(--color-bg-elevated)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-xl)',
        padding: 'var(--space-6)',
        boxShadow: 'var(--shadow-md)',
        position: 'sticky',
        top: 'calc(var(--navbar-height) + 24px)',
      }}
    >
      {/* Цена */}
      <div style={{ marginBottom: 'var(--space-4)' }}>
        <span style={{ fontSize: 'var(--text-2xl)', fontWeight: 700, color: 'var(--color-text-primary)' }}>
          {property.price_per_night} {property.currency}
        </span>
        <span style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
          {' '}{t('property.per_night')}
        </span>
      </div>

      {/* Календарь */}
      <div
        style={{
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden',
          marginBottom: 'var(--space-4)',
        }}
      >
        <DayPicker
          mode="range"
          selected={range}
          onSelect={setRange}
          fromDate={minDate}
          disabled={disabledDates}
          weekStartsOn={i18n.language === 'en' ? 0 : 1}
          formatters={{
            formatMonthCaption: (month) =>
              month.toLocaleString(
                i18n.language === 'ru' ? 'ru-RU' : i18n.language === 'de' ? 'de-DE' : 'en-US',
                { month: 'long', year: 'numeric' }
              ),
            formatWeekdayName: (day) =>
              day.toLocaleString(
                i18n.language === 'ru' ? 'ru-RU' : i18n.language === 'de' ? 'de-DE' : 'en-US',
                { weekday: 'short' }
              ).slice(0, 2),
          }}
          styles={{
            root: { margin: 0 },
            months: { display: 'flex', justifyContent: 'center' },
          }}
          numberOfMonths={1}
        />
      </div>

      {/* Гости */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          marginBottom: 'var(--space-4)',
          padding: 'var(--space-3)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
        }}
      >
        <Users size={16} color="var(--color-text-secondary)" />
        <label style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', flex: 1 }}>
          {t('booking.guests')}
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => setGuests((g) => Math.max(1, g - 1))}
            style={{ width: 28, height: 28, borderRadius: '50%', border: '1px solid var(--color-border)', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}
          >
            −
          </button>
          <span style={{ minWidth: 24, textAlign: 'center', fontWeight: 600 }}>{guests}</span>
          <button
            onClick={() => setGuests((g) => Math.min(property.capacity, g + 1))}
            style={{ width: 28, height: 28, borderRadius: '50%', border: '1px solid var(--color-border)', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}
          >
            +
          </button>
        </div>
      </div>

      {/* Промокод */}
      <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            padding: 'var(--space-2) var(--space-3)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          <Tag size={14} color="var(--color-text-secondary)" />
          <input
            type="text"
            value={promo}
            onChange={(e) => setPromo(e.target.value)}
            placeholder={t('booking.promo_placeholder')}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'none',
              fontSize: 'var(--text-sm)',
              color: 'var(--color-text-primary)',
            }}
          />
        </div>
        <button
          onClick={handlePromoCheck}
          disabled={promoChecking || !promo.trim()}
          style={{
            padding: '0 var(--space-3)',
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            cursor: 'pointer',
            fontSize: 'var(--text-sm)',
            fontWeight: 500,
            color: 'var(--color-text-primary)',
          }}
        >
          {promoChecking ? <Loader size={14} /> : t('booking.promo_apply')}
        </button>
      </div>

      {promoError && (
        <p style={{ color: 'var(--color-error)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-3)' }}>
          {promoError}
        </p>
      )}
      {discount > 0 && (
        <p style={{ color: 'var(--color-success)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-3)' }}>
          {t('booking.promo_applied')}: −{discount} {property.currency}
        </p>
      )}

      {/* Расчёт итого */}
      {priceLoading && (
        <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-4)' }}>
          <Loader size={16} />
        </div>
      )}
      {priceData && !priceLoading && nights > 0 && (
        <div
          style={{
            padding: 'var(--space-3)',
            background: 'var(--color-bg-secondary)',
            borderRadius: 'var(--radius-md)',
            marginBottom: 'var(--space-4)',
            fontSize: 'var(--text-sm)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ color: 'var(--color-text-secondary)' }}>
              {property.price_per_night} × {nights} {t('booking.nights')}
            </span>
            <span>{priceData.base} {property.currency}</span>
          </div>
          {discount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: 'var(--color-success)' }}>{t('booking.discount')}</span>
              <span style={{ color: 'var(--color-success)' }}>−{discount} {property.currency}</span>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              paddingTop: 8,
              borderTop: '1px solid var(--color-border)',
              fontWeight: 700,
            }}
          >
            <span>{t('booking.total')}</span>
            <span>{total} {property.currency}</span>
          </div>
        </div>
      )}

      {error && (
        <p style={{ color: 'var(--color-error)', fontSize: 'var(--text-sm)', marginBottom: 'var(--space-3)' }}>
          {error}
        </p>
      )}

      {/* Кнопка */}
      <button
        onClick={handleSubmit}
        disabled={submitting || !range?.from || !range?.to}
        style={{
          width: '100%',
          padding: 'var(--space-4)',
          background: range?.from && range?.to ? 'var(--color-accent)' : 'var(--color-border)',
          color: '#fff',
          border: 'none',
          borderRadius: 'var(--radius-md)',
          fontWeight: 700,
          fontSize: 'var(--text-base)',
          cursor: range?.from && range?.to ? 'pointer' : 'not-allowed',
          transition: 'background var(--transition-fast)',
        }}
      >
        {submitting ? (
          t('actions.loading')
        ) : property.instant_book ? (
          t('property.book_now')
        ) : (
          t('property.request_book')
        )}
      </button>

      <p
        style={{
          textAlign: 'center',
          fontSize: 'var(--text-xs)',
          color: 'var(--color-text-secondary)',
          marginTop: 'var(--space-3)',
        }}
      >
        {property.instant_book ? t('booking.instant_note') : t('booking.request_note')}
      </p>
    </div>
  )
}

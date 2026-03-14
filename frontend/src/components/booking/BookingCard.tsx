// BookingCard — компактная карточка бронирования
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import { Archive } from 'lucide-react'
import { cardVariants } from '@/animations/variants'
import type { Booking, BookingStatus } from '@/api/types'
import { archiveBooking } from '@/api/bookings'

const STATUS_COLORS: Record<BookingStatus, string> = {
  pending_payment: 'var(--color-warning)',
  pending: 'var(--color-warning)',
  confirmed: 'var(--color-success)',
  cancelled: 'var(--color-text-secondary)',
  rejected: 'var(--color-error)',
  auto_rejected: 'var(--color-error)',
  completed: 'var(--color-text-secondary)',
}

const STATUS_BG: Record<BookingStatus, string> = {
  pending_payment: 'var(--color-warning-light, #fffbeb)',
  pending: 'var(--color-warning-light, #fffbeb)',
  confirmed: 'var(--color-success-light, #f0fdf4)',
  cancelled: 'var(--color-bg-secondary)',
  rejected: 'var(--color-error-light, #fef2f2)',
  auto_rejected: 'var(--color-error-light, #fef2f2)',
  completed: 'var(--color-bg-secondary)',
}

const ARCHIVABLE: BookingStatus[] = ['completed', 'cancelled', 'rejected', 'auto_rejected']

interface Props {
  booking: Booking
  onArchived?: (id: string) => void
}

export default function BookingCard({ booking, onArchived }: Props) {
  const { t, i18n } = useTranslation('common')

  const photo = booking.property?.photos?.[0]?.thumbnail_url
  const title = booking.property?.title ?? booking.property_id

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' })

  const canArchive = onArchived && ARCHIVABLE.includes(booking.status)

  const handleArchive = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!confirm(t('booking.archive_confirm'))) return
    onArchived!(booking.id)
    archiveBooking(booking.id).catch(() => {})
  }

  return (
    <motion.div variants={cardVariants} style={{ position: 'relative' }}>
      <Link
        to={`/bookings/${booking.id}`}
        style={{
          display: 'flex',
          gap: 'var(--space-4)',
          padding: 'var(--space-4)',
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          textDecoration: 'none',
          color: 'var(--color-text-primary)',
          transition: 'box-shadow var(--transition-fast)',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.boxShadow = 'var(--shadow-md)')}
        onMouseLeave={(e) => (e.currentTarget.style.boxShadow = 'none')}
      >
        {/* Фото */}
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-bg-secondary)',
            flexShrink: 0,
            overflow: 'hidden',
          }}
        >
          {photo ? (
            <img
              src={photo}
              alt={title}
              width={80}
              height={80}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              onLoad={(e) => e.currentTarget.classList.add('loaded')}
              loading="lazy"
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 24,
              }}
            >
              🏠
            </div>
          )}
        </div>

        {/* Инфо */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
            <span
              style={{
                fontSize: 'var(--text-base)',
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </span>
            <span
              style={{
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: 'var(--radius-full)',
                background: STATUS_BG[booking.status],
                color: STATUS_COLORS[booking.status],
                flexShrink: 0,
              }}
            >
              {t(`booking.status.${booking.status}`)}
            </span>
          </div>

          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
            {formatDate(booking.check_in)} — {formatDate(booking.check_out)}
          </div>

          <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
              {booking.guests_count} {t('property.guests', { count: booking.guests_count })}
            </span>
            <span style={{ fontWeight: 700, color: 'var(--color-accent)' }}>
              {booking.total_price} {booking.currency}
            </span>
          </div>
        </div>
      </Link>

      {/* Кнопка архивирования */}
      {canArchive && (
        <button
          onClick={handleArchive}
          title={t('booking.archive')}
          style={{
            position: 'absolute',
            bottom: 'var(--space-3)',
            right: 'var(--space-3)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 4,
            color: 'var(--color-text-secondary)',
            display: 'flex',
            alignItems: 'center',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-secondary)')}
        >
          <Archive size={14} />
        </button>
      )}
    </motion.div>
  )
}

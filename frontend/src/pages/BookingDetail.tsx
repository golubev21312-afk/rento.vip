// BookingDetail — детали бронирования + Timeline
import { useParams, Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { pageVariants } from '@/animations/variants'
import { getBooking } from '@/api/bookings'
import { startConversation } from '@/api/chat'
import { useAuthStore } from '@/store/authStore'
import BookingTimeline from '@/components/booking/BookingTimeline'
import { ReviewForm } from '@/components/property/ReviewForm'
import { Skeleton } from '@/components/ui/Skeleton'
import { MessageSquare, ChevronLeft } from 'lucide-react'
import { getBookingReview } from '@/api/reviews'

export default function BookingDetail() {
  const { id } = useParams<{ id: string }>()
  const { t, i18n } = useTranslation('common')
  const { user } = useAuthStore()
  const navigate = useNavigate()

  const { data: booking, isLoading, error } = useQuery({
    queryKey: ['booking', id],
    queryFn: () => getBooking(id!),
    enabled: !!id,
  })

  const { data: existingReview } = useQuery({
    queryKey: ['booking-review', id],
    queryFn: () => getBookingReview(id!),
    enabled: !!id && booking?.status === 'completed',
    retry: false,
  })

  const handleOpenChat = async () => {
    if (!booking || !user) return
    try {
      const isHost = user.id === booking.host_id
      const conv = await startConversation({
        host_id: booking.host_id,
        guest_id: isHost ? booking.guest_id : undefined,
        property_id: booking.property_id,
        booking_id: booking.id,
      })
      navigate(`/chat/${conv.id}`)
    } catch {
      // silent
    }
  }

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString(i18n.language, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  if (isLoading) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div className="container" style={{ padding: 'var(--space-8) var(--space-6)' }}>
          <Skeleton style={{ height: 32, width: 200, marginBottom: 'var(--space-6)' }} />
          <Skeleton style={{ height: 200, borderRadius: 'var(--radius-lg)' }} />
        </div>
      </motion.main>
    )
  }

  if (error || !booking) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div className="container" style={{ padding: 'var(--space-8) var(--space-6)', textAlign: 'center' }}>
          <p style={{ color: 'var(--color-error)' }}>{t('errors.not_found')}</p>
          <Link to="/dashboard/bookings" style={{ color: 'var(--color-accent)' }}>
            {t('actions.back')}
          </Link>
        </div>
      </motion.main>
    )
  }

  const photo = booking.property?.photos?.[0]?.url
  const title = booking.property?.title ?? booking.property_id

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="container" style={{ padding: 'var(--space-8) var(--space-6)', maxWidth: 900 }}>
        {/* Назад */}
        <Link
          to="/dashboard/bookings"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--color-text-secondary)',
            textDecoration: 'none',
            fontSize: 'var(--text-sm)',
            marginBottom: 'var(--space-6)',
          }}
        >
          <ChevronLeft size={16} /> {t('actions.back')}
        </Link>

        <div style={{ display: 'grid', gap: 'var(--space-6)', gridTemplateColumns: '1fr' }}>
          {/* Основная колонка */}
          <div>
            {/* Объект */}
            <div
              style={{
                display: 'flex',
                gap: 'var(--space-4)',
                padding: 'var(--space-5)',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-xl)',
                marginBottom: 'var(--space-6)',
              }}
            >
              {photo && (
                <img
                  src={photo}
                  alt={title}
                  width={120}
                  height={90}
                  style={{ borderRadius: 'var(--radius-md)', objectFit: 'cover', flexShrink: 0 }}
                  onLoad={(e) => e.currentTarget.classList.add('loaded')}
                  loading="lazy"
                />
              )}
              <div>
                <h2 style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--text-xl)', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 300 }}>{title}</h2>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                  {formatDate(booking.check_in)} — {formatDate(booking.check_out)}
                </div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', marginTop: 4 }}>
                  {booking.guests_count} {t('property.guests', { count: booking.guests_count })}
                </div>
              </div>
            </div>

            {/* Детали оплаты */}
            <div
              style={{
                padding: 'var(--space-5)',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-xl)',
                marginBottom: 'var(--space-6)',
              }}
            >
              <h3 style={{ margin: '0 0 var(--space-4)', fontSize: 'var(--text-lg)', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 300 }}>
                {t('booking.payment_details')}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                <Row label={t('booking.base_price')} value={`${booking.base_price} ${booking.currency}`} />
                {booking.discount_amount > 0 && (
                  <Row
                    label={t('booking.discount')}
                    value={`−${booking.discount_amount} ${booking.currency}`}
                    color="var(--color-success)"
                  />
                )}
                {booking.promo_code && (
                  <Row label={t('booking.promo')} value={booking.promo_code} />
                )}
                <div style={{ height: 1, background: 'var(--color-border)', margin: '4px 0' }} />
                <Row
                  label={t('booking.total')}
                  value={`${booking.total_price} ${booking.currency}`}
                  bold
                />
              </div>
            </div>

            {/* Timeline статусов */}
            <div
              style={{
                padding: 'var(--space-5)',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-xl)',
              }}
            >
              <h3 style={{ margin: '0 0 var(--space-4)', fontSize: 'var(--text-lg)', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 300 }}>
                {t('booking.status_label')}
              </h3>
              {user && (
                <BookingTimeline booking={booking} currentUserId={user.id} />
              )}
            </div>

            {/* Форма отзыва — только для гостя после завершения */}
            {booking.status === 'completed' && user && user.id === booking.guest_id && !existingReview?.review && (
              <div style={{
                marginTop: 'var(--space-6)',
                padding: 'var(--space-5)',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-xl)',
              }}>
                <ReviewForm
                  bookingId={booking.id}
                  propertyId={booking.property_id}
                  onSuccess={() => void undefined}
                />
              </div>
            )}

            {/* Кнопка открыть чат */}
            <button
              onClick={handleOpenChat}
              style={{
                marginTop: 'var(--space-4)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 20px',
                background: 'var(--color-bg-secondary)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                cursor: 'pointer',
                fontSize: 'var(--text-sm)',
                fontWeight: 500,
                color: 'var(--color-text-primary)',
              }}
            >
              <MessageSquare size={16} />
              {t('booking.open_chat')}
            </button>
          </div>
        </div>
      </div>
    </motion.main>
  )
}

function Row({
  label,
  value,
  bold,
  color,
}: {
  label: string
  value: string
  bold?: boolean
  color?: string
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--text-sm)' }}>
      <span style={{ color: 'var(--color-text-secondary)' }}>{label}</span>
      <span style={{ fontWeight: bold ? 700 : 500, color: color ?? 'var(--color-text-primary)' }}>
        {value}
      </span>
    </div>
  )
}

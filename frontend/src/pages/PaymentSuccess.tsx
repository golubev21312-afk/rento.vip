// PaymentSuccess — страница успешной оплаты (Stripe редиректит сюда)
import { useSearchParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle } from 'lucide-react'
import { pageVariants } from '@/animations/variants'
import { getBooking } from '@/api/bookings'
import { Skeleton } from '@/components/ui/Skeleton'

export default function PaymentSuccess() {
  const { t, i18n } = useTranslation('common')
  const [params] = useSearchParams()
  const bookingId = params.get('booking_id')

  const { data: booking, isLoading } = useQuery({
    queryKey: ['booking', bookingId],
    queryFn: () => getBooking(bookingId!),
    enabled: !!bookingId,
  })

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString(i18n.language, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div
        className="container"
        style={{
          padding: 'var(--space-12) var(--space-6)',
          maxWidth: 560,
          textAlign: 'center',
        }}
      >
        {/* Иконка успеха */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
          style={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            background: 'var(--color-success-light, #d1fae5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto var(--space-6)',
          }}
        >
          <CheckCircle size={40} color="var(--color-success, #10b981)" />
        </motion.div>

        <h1
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontWeight: 300,
            fontSize: 'var(--text-3xl)',
            marginBottom: 'var(--space-3)',
          }}
        >
          {t('payment.success_title')}
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 'var(--space-8)' }}>
          {t('payment.success_desc')}
        </p>

        {/* Детали брони */}
        {isLoading && (
          <Skeleton style={{ height: 100, borderRadius: 'var(--radius-lg)', marginBottom: 'var(--space-6)' }} />
        )}
        {booking && (
          <div
            style={{
              padding: 'var(--space-5)',
              background: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-xl)',
              marginBottom: 'var(--space-6)',
              textAlign: 'left',
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 'var(--space-2)' }}>
              {booking.property?.title ?? booking.property_id}
            </div>
            <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', marginBottom: 4 }}>
              {formatDate(booking.check_in)} — {formatDate(booking.check_out)}
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginTop: 'var(--space-3)',
                paddingTop: 'var(--space-3)',
                borderTop: '1px solid var(--color-border)',
              }}
            >
              <span style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                {t('booking.total')}
              </span>
              <span style={{ fontWeight: 700 }}>
                {booking.total_price} {booking.currency}
              </span>
            </div>
            {/* Статус оплаты */}
            <div style={{ marginTop: 'var(--space-2)', display: 'flex', justifyContent: 'flex-end' }}>
              <span
                style={{
                  fontSize: 'var(--text-xs)',
                  padding: '2px 8px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--color-success-light, #d1fae5)',
                  color: 'var(--color-success, #059669)',
                  fontWeight: 600,
                }}
              >
                {t('payment.status_paid')}
              </span>
            </div>
          </div>
        )}

        {/* Кнопки */}
        <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'center', flexWrap: 'wrap' }}>
          {bookingId && (
            <Link
              to={`/bookings/${bookingId}`}
              className="btn-primary"
              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}
            >
              {t('payment.view_booking')}
            </Link>
          )}
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '10px 20px',
              background: 'var(--color-bg-secondary)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              color: 'var(--color-text-primary)',
              fontSize: 'var(--text-sm)',
              fontWeight: 500,
            }}
          >
            {t('payment.go_home')}
          </Link>
        </div>
      </div>
    </motion.main>
  )
}

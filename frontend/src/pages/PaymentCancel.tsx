// PaymentCancel — страница отмены оплаты (пользователь закрыл Stripe)
import { useSearchParams, Link } from 'react-router-dom'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { AlertCircle, CreditCard } from 'lucide-react'
import { pageVariants } from '@/animations/variants'
import { createCheckoutSession } from '@/api/payments'

export default function PaymentCancel() {
  const { t } = useTranslation('common')
  const [params] = useSearchParams()
  const bookingId = params.get('booking_id')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleRetry = async () => {
    if (!bookingId) return
    setLoading(true)
    setError('')
    try {
      const { checkout_url } = await createCheckoutSession(bookingId)
      window.location.href = checkout_url
    } catch {
      setError(t('errors.server_error'))
      setLoading(false)
    }
  }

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
          maxWidth: 480,
          textAlign: 'center',
        }}
      >
        {/* Иконка */}
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            background: 'var(--color-warning-light, #fef3c7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto var(--space-6)',
          }}
        >
          <AlertCircle size={40} color="var(--color-warning, #f59e0b)" />
        </div>

        <h1
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontWeight: 300,
            fontSize: 'var(--text-3xl)',
            marginBottom: 'var(--space-3)',
          }}
        >
          {t('payment.cancel_title')}
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', marginBottom: 'var(--space-8)' }}>
          {t('payment.cancel_desc')}
        </p>

        {error && (
          <p style={{ color: 'var(--color-error)', marginBottom: 'var(--space-4)', fontSize: 'var(--text-sm)' }}>
            {error}
          </p>
        )}

        {/* Кнопки */}
        <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'center', flexWrap: 'wrap' }}>
          {bookingId && (
            <button
              onClick={handleRetry}
              disabled={loading}
              className="btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
            >
              <CreditCard size={16} />
              {loading ? '...' : t('payment.try_again')}
            </button>
          )}
          {bookingId && (
            <Link
              to={`/bookings/${bookingId}`}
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
              {t('payment.view_booking')}
            </Link>
          )}
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '10px 20px',
              background: 'none',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              color: 'var(--color-text-secondary)',
              fontSize: 'var(--text-sm)',
            }}
          >
            {t('payment.go_home')}
          </Link>
        </div>
      </div>
    </motion.main>
  )
}

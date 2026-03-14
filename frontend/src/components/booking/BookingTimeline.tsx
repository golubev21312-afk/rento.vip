// BookingTimeline — визуальный статус + кнопки действий
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { CheckCircle, XCircle, Clock, AlertCircle, Download } from 'lucide-react'
import type { Booking, BookingStatus } from '@/api/types'
import { updateBookingStatus, downloadVoucher } from '@/api/bookings'

interface Props {
  booking: Booking
  currentUserId: string
}

const STEPS: BookingStatus[] = ['pending_payment', 'pending', 'confirmed', 'completed']

function getStepIndex(status: BookingStatus): number {
  const i = STEPS.indexOf(status)
  return i === -1 ? -1 : i
}

export default function BookingTimeline({ booking, currentUserId }: Props) {
  const { t, i18n } = useTranslation('common')
  const lang = i18n.language.split('-')[0] // "ru", "en", "de"

  const qc = useQueryClient()
  const [loading, setLoading] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [showReject, setShowReject] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)

  const isHost = booking.host_id === currentUserId
  const isGuest = booking.guest_id === currentUserId

  const stepIndex = getStepIndex(booking.status)
  const isTerminal = ['cancelled', 'rejected', 'auto_rejected'].includes(booking.status)

  const doAction = async (action: 'confirm' | 'reject' | 'cancel' | 'complete', reason?: string) => {
    setLoading(true)
    try {
      await updateBookingStatus(booking.id, { action, reason })
      await qc.invalidateQueries({ queryKey: ['booking', booking.id] })
      await qc.invalidateQueries({ queryKey: ['my-bookings'] })
    } finally {
      setLoading(false)
      setShowReject(false)
      setShowCancel(false)
    }
  }

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div>
      {/* Timeline визуальный */}
      {!isTerminal && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 0,
            marginBottom: 'var(--space-6)',
          }}
        >
          {STEPS.map((step, i) => {
            const active = i === stepIndex
            const done = i < stepIndex
            return (
              <div key={step} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: done || active ? 'var(--color-accent)' : 'var(--color-bg-secondary)',
                    border: `2px solid ${done || active ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    transition: 'all 0.3s',
                  }}
                >
                  {done ? (
                    <CheckCircle size={16} color="white" />
                  ) : active ? (
                    <Clock size={16} color="white" />
                  ) : (
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: 'var(--color-border)',
                      }}
                    />
                  )}
                </div>
                <div
                  style={{
                    flex: 1,
                    height: 2,
                    background: done ? 'var(--color-accent)' : 'var(--color-border)',
                    display: i < STEPS.length - 1 ? 'block' : 'none',
                    transition: 'background 0.3s',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    marginTop: 40,
                    fontSize: 'var(--text-xs)',
                    color: active ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                    fontWeight: active ? 600 : 400,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t(`booking.status.${step}`)}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Статус для отменённых/отклонённых */}
      {isTerminal && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            padding: 'var(--space-4)',
            background: 'var(--color-error-light, #fef2f2)',
            border: '1px solid var(--color-error, #ef4444)',
            borderRadius: 'var(--radius-lg)',
            marginBottom: 'var(--space-6)',
          }}
        >
          <XCircle size={20} color="var(--color-error)" />
          <div>
            <div style={{ fontWeight: 600, color: 'var(--color-error)' }}>
              {t(`booking.status.${booking.status}`)}
            </div>
            {booking.cancellation_reason && (
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                {t('booking.reason')}: {booking.cancellation_reason}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Кнопки для хоста */}
      {isHost && booking.status === 'pending' && (
        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <button
            onClick={() => doAction('confirm')}
            disabled={loading}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <CheckCircle size={16} />
            {t('booking.action_confirm')}
          </button>
          <button
            onClick={() => setShowReject(true)}
            disabled={loading}
            className="btn-danger"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <XCircle size={16} />
            {t('booking.action_reject')}
          </button>
        </div>
      )}

      {/* Кнопка завершения для хоста (confirmed + check_out прошёл) */}
      {isHost && booking.status === 'confirmed' && (
        <button
          onClick={() => doAction('complete')}
          disabled={loading}
          className="btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <CheckCircle size={16} />
          {t('booking.action_complete')}
        </button>
      )}

      {/* Кнопка отмены для гостя (pending / confirmed) */}
      {isGuest && (booking.status === 'pending_payment' || booking.status === 'pending' || booking.status === 'confirmed') && (
        <button
          onClick={() => setShowCancel(true)}
          disabled={loading}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 20px',
            background: 'none',
            border: '1px solid var(--color-error)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-error)',
            cursor: 'pointer',
            fontWeight: 500,
            fontSize: 'var(--text-sm)',
          }}
        >
          <AlertCircle size={16} />
          {t('booking.action_cancel')}
        </button>
      )}

      {/* PDF ваучер */}
      {(booking.status === 'confirmed' || booking.status === 'completed') && (
        <button
          onClick={() => downloadVoucher(booking.id, lang)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 'var(--space-3)',
            padding: '10px 20px',
            background: 'var(--color-bg-secondary)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-text-primary)',
            cursor: 'pointer',
            fontWeight: 500,
            fontSize: 'var(--text-sm)',
          }}
        >
          <Download size={16} />
          {t('booking.download_voucher')}
        </button>
      )}

      {/* Модал отклонения */}
      {showReject && (
        <ReasonModal
          title={t('booking.reject_title')}
          placeholder={t('booking.reject_placeholder')}
          value={rejectReason}
          onChange={setRejectReason}
          onConfirm={() => doAction('reject', rejectReason)}
          onCancel={() => setShowReject(false)}
          loading={loading}
          confirmLabel={t('booking.action_reject')}
          confirmColor="var(--color-error)"
        />
      )}

      {/* Модал отмены */}
      {showCancel && (
        <ReasonModal
          title={t('booking.cancel_title')}
          placeholder={t('booking.cancel_placeholder')}
          value={cancelReason}
          onChange={setCancelReason}
          onConfirm={() => doAction('cancel', cancelReason)}
          onCancel={() => setShowCancel(false)}
          loading={loading}
          confirmLabel={t('booking.action_cancel')}
          confirmColor="var(--color-error)"
        />
      )}

      {/* Даты и детали */}
      <div style={{ marginTop: 'var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
        {t('booking.created_at')}: {formatDate(booking.created_at)}
      </div>
    </div>
  )
}

// ── Sub-component ReasonModal ──────────────────────────────────
function ReasonModal({
  title,
  placeholder,
  value,
  onChange,
  onConfirm,
  onCancel,
  loading,
  confirmLabel,
  confirmColor,
}: {
  title: string
  placeholder: string
  value: string
  onChange: (v: string) => void
  onConfirm: () => void
  onCancel: () => void
  loading: boolean
  confirmLabel: string
  confirmColor: string
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        zIndex: 'var(--z-modal)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-4)',
      }}
      onClick={onCancel}
    >
      <div
        style={{
          background: 'var(--color-bg-elevated)',
          borderRadius: 'var(--radius-xl)',
          padding: 'var(--space-6)',
          maxWidth: 400,
          width: '100%',
          boxShadow: 'var(--shadow-xl)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 var(--space-4)' }}>{title}</h3>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          style={{
            width: '100%',
            padding: 'var(--space-3)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            fontSize: 'var(--text-sm)',
            resize: 'vertical',
            background: 'var(--color-bg-primary)',
            color: 'var(--color-text-primary)',
            boxSizing: 'border-box',
          }}
        />
        <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-4)', justifyContent: 'flex-end' }}>
          <button
            onClick={onCancel}
            style={{
              padding: '8px 16px',
              background: 'none',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer',
              color: 'var(--color-text-secondary)',
            }}
          >
            ✕
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            style={{
              padding: '8px 16px',
              background: confirmColor,
              border: 'none',
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer',
              color: '#fff',
              fontWeight: 600,
            }}
          >
            {loading ? '...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

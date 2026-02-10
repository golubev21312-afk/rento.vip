import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { replyToReview } from '@/api/reviews'
import { StarRating } from '@/components/ui/StarRating'
import { useAuthStore } from '@/store/authStore'
import type { Review } from '@/api/types'

interface ReviewCardProps {
  review: Review
  propertyHostId?: string
}

export function ReviewCard({ review, propertyHostId }: ReviewCardProps) {
  const { t, i18n } = useTranslation()
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const [showReplyForm, setShowReplyForm] = useState(false)
  const [replyText, setReplyText] = useState('')

  const isHost = user?.id === propertyHostId

  const replyMutation = useMutation({
    mutationFn: () => replyToReview(review.id, replyText),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reviews', review.property_id] })
      setShowReplyForm(false)
      setReplyText('')
    },
  })

  const avatarInitial = review.guest?.name?.[0]?.toUpperCase() ?? '?'

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        padding: '16px 0',
        borderBottom: '1px solid #f3f4f6',
      }}
    >
      {/* Шапка */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
        <div style={{
          width: 40,
          height: 40,
          borderRadius: '50%',
          background: '#e5e7eb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 16,
          fontWeight: 600,
          overflow: 'hidden',
          flexShrink: 0,
        }}>
          {review.guest?.avatar_url ? (
            <img
              src={review.guest.avatar_url}
              alt={review.guest.name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : avatarInitial}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{review.guest?.name ?? 'Гость'}</div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {new Date(review.created_at).toLocaleDateString(i18n.language)}
          </div>
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <StarRating value={review.rating} readOnly size="sm" />
        </div>
      </div>

      {/* Субрейтинги */}
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 10 }}>
        {[
          { label: t('review.cleanliness'), val: review.cleanliness },
          { label: t('review.location'), val: review.location_score },
          { label: t('review.value'), val: review.value_score },
        ].map(({ label, val }) => (
          <span key={label} style={{ fontSize: 12, color: '#6b7280' }}>
            {label}: <strong>{val}/5</strong>
          </span>
        ))}
      </div>

      {/* Текст отзыва */}
      <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.6, color: '#374151' }}>
        {review.body}
      </p>

      {/* Ответ хозяина */}
      {review.host_reply && (
        <div style={{
          marginLeft: 16,
          padding: '10px 14px',
          background: '#f9fafb',
          borderRadius: 8,
          borderLeft: '3px solid #2563eb',
          marginBottom: 10,
        }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#2563eb', marginBottom: 4 }}>
            {t('review.host_reply')}
          </div>
          <p style={{ margin: 0, fontSize: 13, color: '#374151' }}>{review.host_reply}</p>
        </div>
      )}

      {/* Кнопка ответа для хоста */}
      {isHost && !review.host_reply && (
        <div>
          <button
            onClick={() => setShowReplyForm(!showReplyForm)}
            style={{
              background: 'none',
              border: '1px solid #d1d5db',
              borderRadius: 6,
              padding: '5px 12px',
              fontSize: 13,
              cursor: 'pointer',
              color: '#374151',
            }}
          >
            {t('review.reply')}
          </button>

          <AnimatePresence>
            {showReplyForm && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ marginTop: 10, overflow: 'hidden' }}
              >
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={t('review.reply_placeholder')}
                  rows={3}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid #d1d5db',
                    fontSize: 13,
                    resize: 'vertical',
                    fontFamily: 'inherit',
                  }}
                />
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button
                    onClick={() => replyMutation.mutate()}
                    disabled={replyMutation.isPending || !replyText.trim()}
                    style={{
                      padding: '6px 16px',
                      borderRadius: 6,
                      background: '#2563eb',
                      color: '#fff',
                      border: 'none',
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {t('review.reply')}
                  </button>
                  <button
                    onClick={() => setShowReplyForm(false)}
                    style={{
                      padding: '6px 16px',
                      borderRadius: 6,
                      background: '#f3f4f6',
                      border: 'none',
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  )
}

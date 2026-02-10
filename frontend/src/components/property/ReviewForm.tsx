import { useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createReview } from '@/api/reviews'
import { StarRating } from '@/components/ui/StarRating'
import type { CreateReviewRequest } from '@/api/types'

interface ReviewFormProps {
  bookingId: string
  propertyId: string
  onSuccess?: () => void
}

export function ReviewForm({ bookingId, propertyId, onSuccess }: ReviewFormProps) {
  const { t } = useTranslation()
  const qc = useQueryClient()

  const [rating, setRating] = useState(5)
  const [cleanliness, setCleanliness] = useState(5)
  const [location, setLocation] = useState(5)
  const [value, setValue] = useState(5)
  const [body, setBody] = useState('')
  const [error, setError] = useState('')

  const mutation = useMutation({
    mutationFn: (req: CreateReviewRequest) => createReview(req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reviews', propertyId] })
      qc.invalidateQueries({ queryKey: ['property', propertyId] })
      qc.invalidateQueries({ queryKey: ['booking-review', bookingId] })
      onSuccess?.()
    },
    onError: (err: Error & { response?: { data?: { error?: string } } }) => {
      setError(err.response?.data?.error ?? t('common.error'))
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (body.trim().length < 10) {
      setError('Минимум 10 символов')
      return
    }
    mutation.mutate({
      booking_id: bookingId,
      rating,
      cleanliness,
      location_score: location,
      value_score: value,
      body: body.trim(),
    })
  }

  return (
    <motion.form
      onSubmit={handleSubmit}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      <h3 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>{t('review.write_review')}</h3>

      {[
        { label: t('review.rating'), val: rating, set: setRating },
        { label: t('review.cleanliness'), val: cleanliness, set: setCleanliness },
        { label: t('review.location'), val: location, set: setLocation },
        { label: t('review.value'), val: value, set: setValue },
      ].map(({ label, val, set }) => (
        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ minWidth: 200, fontSize: 14, color: '#374151' }}>{label}</span>
          <StarRating value={val} onChange={set} size="md" />
          <span style={{ fontSize: 13, color: '#6b7280' }}>{val}/5</span>
        </div>
      ))}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <label style={{ fontSize: 14, fontWeight: 500, color: '#374151' }}>
          {t('review.body_label')}
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t('review.body_placeholder')}
          rows={4}
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: 8,
            border: '1px solid #d1d5db',
            fontSize: 14,
            resize: 'vertical',
            fontFamily: 'inherit',
          }}
        />
      </div>

      {error && (
        <p style={{ color: '#ef4444', fontSize: 13, margin: 0 }}>{error}</p>
      )}

      <button
        type="submit"
        disabled={mutation.isPending}
        style={{
          padding: '10px 24px',
          borderRadius: 8,
          background: mutation.isPending ? '#9ca3af' : '#2563eb',
          color: '#fff',
          border: 'none',
          fontSize: 14,
          fontWeight: 600,
          cursor: mutation.isPending ? 'not-allowed' : 'pointer',
          alignSelf: 'flex-start',
        }}
      >
        {mutation.isPending ? '...' : t('review.submit')}
      </button>
    </motion.form>
  )
}

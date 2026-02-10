import { motion } from 'framer-motion'

interface StarRatingProps {
  value: number
  onChange?: (v: number) => void
  readOnly?: boolean
  size?: 'sm' | 'md'
}

export function StarRating({ value, onChange, readOnly = false, size = 'md' }: StarRatingProps) {
  const px = size === 'sm' ? 16 : 24
  const stars = [1, 2, 3, 4, 5]

  return (
    <div
      style={{
        display: 'inline-flex',
        gap: 2,
        cursor: readOnly ? 'default' : 'pointer',
      }}
      role={readOnly ? undefined : 'group'}
    >
      {stars.map((star) => {
        const filled = value >= star
        const half = !filled && value >= star - 0.5

        return (
          <motion.button
            key={star}
            type="button"
            disabled={readOnly}
            onClick={() => !readOnly && onChange?.(star)}
            whileHover={readOnly ? {} : { scale: 1.2 }}
            whileTap={readOnly ? {} : { scale: 0.9 }}
            style={{
              background: 'none',
              border: 'none',
              padding: 1,
              cursor: readOnly ? 'default' : 'pointer',
              position: 'relative',
              display: 'inline-flex',
            }}
            title={readOnly ? undefined : `${star} звёзд`}
          >
            <svg
              width={px}
              height={px}
              viewBox="0 0 24 24"
              fill={filled || half ? 'none' : 'none'}
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                {half && (
                  <linearGradient id={`half-${star}`} x1="0" x2="1" y1="0" y2="0">
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="50%" stopColor="#e5e7eb" />
                  </linearGradient>
                )}
              </defs>
              <polygon
                points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
                fill={
                  filled
                    ? '#f59e0b'
                    : half
                    ? `url(#half-${star})`
                    : '#e5e7eb'
                }
                stroke={filled || half ? '#f59e0b' : '#d1d5db'}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </motion.button>
        )
      })}
    </div>
  )
}

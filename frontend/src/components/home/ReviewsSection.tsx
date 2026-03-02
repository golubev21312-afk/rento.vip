// ReviewsSection — три отзыва на светлом фоне

import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Star } from 'lucide-react'

const REVIEWS = [
  {
    id: 1,
    name: 'Мария К.',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&q=75',
    rating: 5,
    text: 'Невероятный опыт! Квартира в точности соответствовала описанию, а хозяин встретил нас с ключами и рассказал обо всём. Обязательно вернёмся.',
    property: 'Апартаменты в центре Москвы',
  },
  {
    id: 2,
    name: 'Thomas B.',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&q=75',
    rating: 5,
    text: 'The villa exceeded all expectations. Stunning views, impeccable cleanliness, and a host who went above and beyond. Will definitely book again.',
    property: 'Villa in Sochi',
  },
  {
    id: 3,
    name: 'Анна В.',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80&q=75',
    rating: 5,
    text: 'Платформа очень удобная — забронировала за 2 минуты. Коммуникация с хозяином была молниеносной. Буду рекомендовать всем знакомым!',
    property: 'Студия у моря в Сочи',
  },
]

export default function ReviewsSection() {
  const { t } = useTranslation('common')

  return (
    <section style={{ padding: 'var(--space-24) 0', background: 'var(--color-bg-secondary)' }}>
      <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: '0 var(--space-6)' }}>
        {/* Заголовок */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          style={{ marginBottom: 'var(--space-12)', textAlign: 'center' }}
        >
          <p style={{
            fontSize: 'var(--text-xs)',
            textTransform: 'uppercase',
            letterSpacing: '0.16em',
            color: 'var(--color-accent)',
            marginBottom: 'var(--space-4)',
            fontFamily: "'DM Sans', system-ui, sans-serif",
          }}>
            {t('reviews.label', 'Отзывы')}
          </p>
          <h2 style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'clamp(2rem, 4vw, 3rem)',
            fontWeight: 300,
            color: 'var(--color-text-primary)',
            letterSpacing: '-0.01em',
          }}>
            {t('reviews.title', 'Что говорят наши гости')}
          </h2>
        </motion.div>

        {/* Карточки отзывов */}
        <div
          className="reviews-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 'var(--space-6)',
          }}
        >
          {REVIEWS.map((review, i) => (
            <motion.div
              key={review.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: i * 0.1 }}
              style={{
                background: 'var(--color-surface)',
                borderRadius: 'var(--radius-xl)',
                padding: 'var(--space-8)',
                boxShadow: 'var(--shadow-card)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-5)',
              }}
            >
              {/* Звёзды */}
              <div style={{ display: 'flex', gap: 3 }}>
                {Array.from({ length: review.rating }).map((_, si) => (
                  <Star key={si} size={14} fill="var(--color-accent)" color="var(--color-accent)" />
                ))}
              </div>

              {/* Текст */}
              <p style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--color-text-secondary)',
                lineHeight: 'var(--leading-relaxed)',
                fontFamily: "'DM Sans', system-ui, sans-serif",
                flex: 1,
              }}>
                &ldquo;{review.text}&rdquo;
              </p>

              {/* Автор */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <img
                  src={review.avatar}
                  alt={review.name}
                  width={40}
                  height={40}
                  style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                />
                <div>
                  <p style={{
                    fontSize: 'var(--text-sm)',
                    fontWeight: 500,
                    color: 'var(--color-text-primary)',
                    marginBottom: 2,
                    fontFamily: "'DM Sans', system-ui, sans-serif",
                  }}>
                    {review.name}
                  </p>
                  <p style={{
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-muted)',
                    fontFamily: "'DM Sans', system-ui, sans-serif",
                  }}>
                    {review.property}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      <style>{`
        @media (max-width: 900px) {
          .reviews-grid { grid-template-columns: repeat(2, 1fr) !important; }
        }
        @media (max-width: 600px) {
          .reviews-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </section>
  )
}

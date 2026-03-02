// HowItWorks — тёмная секция «3 шага» с кастомными SVG иконками

import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'

// SVG иконки — кастомные тонкие линии
function SearchIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="17" cy="17" r="10" />
      <line x1="24.5" y1="24.5" x2="34" y2="34" />
      <line x1="13" y1="17" x2="21" y2="17" />
      <line x1="17" y1="13" x2="17" y2="21" />
    </svg>
  )
}

function KeyIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="15" cy="20" r="8" />
      <line x1="22.5" y1="17.5" x2="35" y2="17.5" />
      <line x1="32" y1="17.5" x2="32" y2="22" />
      <line x1="28" y1="17.5" x2="28" y2="21" />
    </svg>
  )
}

function HomeHeartIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 20 L20 7 L34 20" />
      <path d="M10 20 L10 34 L30 34 L30 20" />
      <path d="M20 28 C20 28 14 24 14 20 C14 17.8 15.8 16 18 16 C19 16 20 16.8 20 16.8 C20 16.8 21 16 22 16 C24.2 16 26 17.8 26 20 C26 24 20 28 20 28Z" />
    </svg>
  )
}

const STEPS = [
  {
    num: '01',
    icon: <SearchIcon />,
    titleKey: 'how.step1.title',
    titleDefault: 'Ищи',
    descKey: 'how.step1.desc',
    descDefault: 'Используй фильтры и голосовой поиск, чтобы найти идеальный вариант среди тысяч объектов по всему миру',
  },
  {
    num: '02',
    icon: <KeyIcon />,
    titleKey: 'how.step2.title',
    titleDefault: 'Бронируй',
    descKey: 'how.step2.desc',
    descDefault: 'Выбери даты, проверь доступность и отправь запрос. Мгновенное бронирование — без ожидания ответа',
  },
  {
    num: '03',
    icon: <HomeHeartIcon />,
    titleKey: 'how.step3.title',
    titleDefault: 'Живи',
    descKey: 'how.step3.desc',
    descDefault: 'Наслаждайся проживанием. Круглосуточная поддержка и защита платежей на всё время аренды',
  },
]

export default function HowItWorks() {
  const { t } = useTranslation('common')

  return (
    <section
      style={{
        background: 'var(--color-dark)',
        padding: 'var(--space-24) 0',
      }}
    >
      <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: '0 var(--space-6)' }}>
        {/* Заголовок */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          style={{ marginBottom: 'var(--space-16)', textAlign: 'center' }}
        >
          <p style={{
            fontSize: 'var(--text-xs)',
            textTransform: 'uppercase',
            letterSpacing: '0.16em',
            color: 'var(--color-accent)',
            marginBottom: 'var(--space-4)',
            fontFamily: "'DM Sans', system-ui, sans-serif",
          }}>
            {t('how.label', 'Как это работает')}
          </p>
          <h2 style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'clamp(2rem, 4vw, 3rem)',
            fontWeight: 300,
            color: '#FAFAF8',
            letterSpacing: '-0.01em',
            lineHeight: 1.1,
          }}>
            {t('how.title', 'Три простых шага')}
          </h2>
        </motion.div>

        {/* Шаги */}
        <div
          className="how-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 'var(--space-12)',
          }}
        >
          {STEPS.map((step, i) => (
            <motion.div
              key={step.num}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: i * 0.12 }}
              style={{ position: 'relative' }}
            >
              {/* Большой номер на заднем плане */}
              <div
                aria-hidden
                style={{
                  position: 'absolute',
                  top: -16,
                  left: -8,
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: '8rem',
                  fontWeight: 300,
                  color: 'rgba(250,250,248,0.04)',
                  lineHeight: 1,
                  userSelect: 'none',
                  pointerEvents: 'none',
                }}
              >
                {step.num}
              </div>

              {/* Иконка */}
              <div style={{ color: 'var(--color-accent)', marginBottom: 'var(--space-6)' }}>
                {step.icon}
              </div>

              {/* Текст */}
              <h3 style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: 'var(--text-2xl)',
                fontWeight: 300,
                color: '#FAFAF8',
                marginBottom: 'var(--space-3)',
                letterSpacing: '-0.01em',
              }}>
                {t(step.titleKey, step.titleDefault)}
              </h3>
              <p style={{
                fontSize: 'var(--text-sm)',
                color: 'rgba(250,250,248,0.5)',
                lineHeight: 'var(--leading-relaxed)',
                fontFamily: "'DM Sans', system-ui, sans-serif",
              }}>
                {t(step.descKey, step.descDefault)}
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Mobile responsive */}
      <style>{`
        @media (max-width: 768px) {
          .how-grid { grid-template-columns: 1fr !important; gap: var(--space-10) !important; }
        }
      `}</style>
    </section>
  )
}

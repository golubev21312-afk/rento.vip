// AboutSection — тёмная секция с цифрами и кнопкой «Стать хостом»

import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useInView } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { ArrowRight } from 'lucide-react'

const STATS = [
  { valueKey: 'about.stat1.value', valueDefault: '2 500+', labelKey: 'about.stat1.label', labelDefault: 'объектов' },
  { valueKey: 'about.stat2.value', valueDefault: '18 000+', labelKey: 'about.stat2.label', labelDefault: 'гостей' },
  { valueKey: 'about.stat3.value', valueDefault: '25',      labelKey: 'about.stat3.label', labelDefault: 'стран' },
]

export default function AboutSection() {
  const { t } = useTranslation('common')
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.25 })

  return (
    <section
      ref={ref}
      style={{
        background: 'var(--color-dark)',
        padding: 'var(--space-24) 0',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Изумрудная вертикальная линия-акцент */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: '10%',
          width: 3,
          height: '80%',
          background: 'linear-gradient(to bottom, transparent, var(--color-accent), transparent)',
        }}
      />

      <div
        className="about-grid"
        style={{
          maxWidth: 'var(--container-xl)',
          margin: '0 auto',
          padding: '0 var(--space-6)',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 'var(--space-16)',
          alignItems: 'center',
        }}
      >
        {/* Левая часть — текст */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={inView ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <p style={{
            fontSize: 'var(--text-xs)',
            textTransform: 'uppercase',
            letterSpacing: '0.16em',
            color: 'var(--color-accent)',
            marginBottom: 'var(--space-5)',
            fontFamily: "'DM Sans', system-ui, sans-serif",
          }}>
            {t('about.label', 'О нас')}
          </p>
          <h2 style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'clamp(2.5rem, 5vw, 4rem)',
            fontWeight: 300,
            color: '#FAFAF8',
            lineHeight: 1.1,
            letterSpacing: '-0.02em',
            marginBottom: 'var(--space-6)',
          }}>
            {t('about.title', 'Место, которое становится домом')}
          </h2>
          <p style={{
            fontSize: 'var(--text-base)',
            color: 'rgba(250,250,248,0.55)',
            lineHeight: 'var(--leading-relaxed)',
            marginBottom: 'var(--space-8)',
            fontFamily: "'DM Sans', system-ui, sans-serif",
            maxWidth: 440,
          }}>
            {t('about.desc', 'Мы объединяем хозяев и гостей по всему миру. Станьте частью сообщества — открывайте уникальные пространства или сдавайте своё жильё.')}
          </p>

          <Link
            to="/register"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              padding: '14px 28px',
              background: 'var(--color-accent)',
              color: '#fff',
              borderRadius: 'var(--radius-md)',
              textDecoration: 'none',
              fontFamily: "'DM Sans', system-ui, sans-serif",
              fontSize: 'var(--text-sm)',
              fontWeight: 500,
              transition: 'background var(--transition-fast)',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-accent-light)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--color-accent)')}
          >
            {t('about.cta', 'Зарегистрироваться')}
            <ArrowRight size={16} />
          </Link>
        </motion.div>

        {/* Правая часть — цифры */}
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={inView ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-10)',
          }}
        >
          {STATS.map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.25 + i * 0.1 }}
              style={{
                borderLeft: '2px solid var(--color-dark-border)',
                paddingLeft: 'var(--space-6)',
              }}
            >
              <div style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: 'clamp(2rem, 4vw, 3.5rem)',
                fontWeight: 300,
                color: '#FAFAF8',
                lineHeight: 1,
                marginBottom: 'var(--space-2)',
              }}>
                {t(stat.valueKey, stat.valueDefault)}
              </div>
              <p style={{
                fontSize: 'var(--text-sm)',
                color: 'rgba(250,250,248,0.4)',
                fontFamily: "'DM Sans', system-ui, sans-serif",
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
              }}>
                {t(stat.labelKey, stat.labelDefault)}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
      <style>{`
        @media (max-width: 768px) {
          .about-grid { grid-template-columns: 1fr !important; gap: var(--space-10) !important; }
        }
      `}</style>
    </section>
  )
}

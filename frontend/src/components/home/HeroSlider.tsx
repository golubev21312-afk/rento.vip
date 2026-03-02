// HeroSlider — полноэкранный слайдер с floating search card
// 5 атмосферных фото интерьеров, смена каждые 5 сек, crossfade + zoom

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, MapPin, Calendar, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const SLIDES = [
  {
    id: 1,
    url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1920&q=80',
    alt: 'Современный минималистичный интерьер',
  },
  {
    id: 2,
    url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=1920&q=80',
    alt: 'Уютная гостиная с панорамными окнами',
  },
  {
    id: 3,
    url: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1920&q=80',
    alt: 'Светлая спальня с видом на горы',
  },
  {
    id: 4,
    url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1920&q=80',
    alt: 'Вилла с бассейном',
  },
  {
    id: 5,
    url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1920&q=80',
    alt: 'Элегантная квартира в центре города',
  },
]

const INTERVAL = 5000

export default function HeroSlider() {
  const { t } = useTranslation('common')
  const navigate = useNavigate()
  const [current, setCurrent] = useState(0)
  const [progress, setProgress] = useState(0)
  const [timerKey, setTimerKey] = useState(0)

  // Поля поиска
  const [city, setCity] = useState('')
  const [guests, setGuests] = useState(1)

  useEffect(() => {
    const tick = 50 // ms
    const steps = INTERVAL / tick
    let step = 0
    const timer = setInterval(() => {
      step++
      setProgress((step / steps) * 100)
      if (step >= steps) {
        step = 0
        setCurrent((c) => (c + 1) % SLIDES.length)
        setProgress(0)
      }
    }, tick)
    return () => clearInterval(timer)
  }, [timerKey])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (city.trim()) params.set('city', city.trim())
    if (guests > 1) params.set('capacity', String(guests))
    navigate(`/catalog?${params.toString()}`)
  }

  return (
    <section
      style={{
        position: 'relative',
        height: '100svh',
        minHeight: 600,
        overflow: 'hidden',
        background: '#0F0F0E',
      }}
    >
      {/* ── Слайды ── */}
      <AnimatePresence mode="sync">
        <motion.div
          key={current}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'absolute',
            inset: 0,
          }}
        >
          <img
            src={SLIDES[current].url}
            alt={SLIDES[current].alt}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center',
            }}
          />
        </motion.div>
      </AnimatePresence>

      {/* ── Gradient overlay ── */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.5) 80%, rgba(0,0,0,0.75) 100%)',
          zIndex: 1,
        }}
      />

      {/* ── Контент ── */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 var(--space-6)',
          paddingTop: 'var(--navbar-height)',
        }}
      >
        {/* Заголовок */}
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'clamp(3rem, 8vw, 6rem)',
            fontWeight: 300,
            color: '#FAFAF8',
            textAlign: 'center',
            lineHeight: 1.05,
            letterSpacing: '-0.01em',
            marginBottom: 'var(--space-4)',
            maxWidth: 800,
          }}
        >
          {t('hero.title', 'Найди своё место')}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.4 }}
          style={{
            fontFamily: "'DM Sans', system-ui, sans-serif",
            fontSize: 'var(--text-lg)',
            color: 'rgba(250,250,248,0.75)',
            textAlign: 'center',
            marginBottom: 'var(--space-10)',
            maxWidth: 480,
          }}
        >
          {t('hero.subtitle', 'Уникальные объекты по всему миру')}
        </motion.p>

        {/* ── Floating Search Card ── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.55 }}
          style={{ width: '100%', maxWidth: 720 }}
        >
          <form
            onSubmit={handleSearch}
            className="hero-search-form"
            style={{
              background: 'rgba(255,255,255,0.97)',
              backdropFilter: 'blur(16px)',
              borderRadius: 'var(--radius-2xl)',
              boxShadow: 'var(--shadow-xl)',
            }}
          >
            {/* Город */}
            <label style={{ display: 'flex', alignItems: 'center', flex: 2, padding: '0 var(--space-5)', borderRight: '1px solid var(--color-border)' }}>
              <MapPin size={18} style={{ color: 'var(--color-accent)', flexShrink: 0 } as React.CSSProperties} />
              <div style={{ marginLeft: 'var(--space-3)', flex: 1 }}>
                <span style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>
                  {t('hero.search.city', 'Направление')}
                </span>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder={t('hero.search.city_placeholder', 'Москва, Токио...')}
                  style={{
                    border: 'none',
                    outline: 'none',
                    fontSize: 'var(--text-sm)',
                    color: 'var(--color-text-primary)',
                    background: 'transparent',
                    width: '100%',
                    fontFamily: "'DM Sans', system-ui, sans-serif",
                  }}
                />
              </div>
            </label>

            {/* Даты (декоративно, клик открывает поиск) */}
            <label style={{ display: 'flex', alignItems: 'center', flex: 2, padding: '0 var(--space-5)', borderRight: '1px solid var(--color-border)', cursor: 'pointer' }}>
              <Calendar size={18} style={{ color: 'var(--color-accent)', flexShrink: 0 } as React.CSSProperties} />
              <div style={{ marginLeft: 'var(--space-3)', flex: 1 }}>
                <span style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>
                  {t('hero.search.dates', 'Даты')}
                </span>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                  {t('hero.search.dates_placeholder', 'Заезд — Выезд')}
                </span>
              </div>
            </label>

            {/* Гости */}
            <label style={{ display: 'flex', alignItems: 'center', flex: 1, padding: '0 var(--space-5)' }}>
              <Users size={18} style={{ color: 'var(--color-accent)', flexShrink: 0 } as React.CSSProperties} />
              <div style={{ marginLeft: 'var(--space-3)', flex: 1 }}>
                <span style={{ display: 'block', fontSize: 'var(--text-xs)', fontWeight: 500, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>
                  {t('hero.search.guests', 'Гости')}
                </span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  style={{
                    border: 'none',
                    outline: 'none',
                    fontSize: 'var(--text-sm)',
                    color: 'var(--color-text-primary)',
                    background: 'transparent',
                    width: 60,
                    fontFamily: "'DM Sans', system-ui, sans-serif",
                  }}
                />
              </div>
            </label>

            {/* Кнопка поиска */}
            <button
              type="submit"
              style={{
                background: 'var(--color-accent)',
                border: 'none',
                cursor: 'pointer',
                padding: '0 var(--space-8)',
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                color: '#fff',
                fontFamily: "'DM Sans', system-ui, sans-serif",
                fontSize: 'var(--text-sm)',
                fontWeight: 500,
                flexShrink: 0,
                transition: 'background var(--transition-fast)',
                minHeight: 72,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-accent-dark)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--color-accent)')}
            >
              <Search size={18} />
              {t('hero.search.btn', 'Найти')}
            </button>
          </form>
        </motion.div>
      </div>

      {/* ── Индикаторы слайдера ── */}
      <div
        style={{
          position: 'absolute',
          bottom: 'var(--space-8)',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 2,
          display: 'flex',
          gap: 'var(--space-2)',
        }}
      >
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => { setCurrent(i); setProgress(0); setTimerKey((k) => k + 1) }}
            aria-label={`Слайд ${i + 1}`}
            style={{
              width: i === current ? 32 : 20,
              height: 2,
              background: i === current ? '#FAFAF8' : 'rgba(250,250,248,0.35)',
              border: 'none',
              borderRadius: 1,
              cursor: 'pointer',
              padding: 0,
              position: 'relative',
              overflow: 'hidden',
              transition: 'width 300ms ease, background 300ms ease',
            }}
          >
            {/* Прогресс-заполнение активного индикатора */}
            {i === current && (
              <motion.span
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  height: '100%',
                  width: `${progress}%`,
                  background: 'var(--color-accent)',
                  display: 'block',
                }}
              />
            )}
          </button>
        ))}
      </div>
    </section>
  )
}

// CitiesRow — горизонтальный скролл городов с авто-прокруткой (infinite carousel)

import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'

const CITIES = [
  { name: 'Москва',          nameEn: 'Moscow',           photo: 'https://images.unsplash.com/photo-1513326738677-b964603b136d?w=400&q=75' },
  { name: 'Санкт-Петербург', nameEn: 'Saint Petersburg', photo: '/images/санкт-петербург.jpg' },
  { name: 'Сочи',            nameEn: 'Sochi',            photo: '/images/сочи.jpg' },
  { name: 'Токио',           nameEn: 'Tokyo',            photo: '/images/токио.jpg' },
  { name: 'Дубай',           nameEn: 'Dubai',            photo: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=400&q=75' },
  { name: 'Бали',            nameEn: 'Bali',             photo: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=400&q=75' },
  { name: 'Берлин',          nameEn: 'Berlin',           photo: '/images/берлин.jpg' },
  { name: 'Париж',           nameEn: 'Paris',            photo: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=400&q=75' },
  { name: 'Барселона',       nameEn: 'Barcelona',        photo: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=400&q=75' },
  { name: 'Милан',           nameEn: 'Milan',            photo: '/images/милан.jpg' },
]

export default function CitiesRow() {
  const { t, i18n } = useTranslation('common')
  const navigate = useNavigate()
  const trackRef = useRef<HTMLDivElement>(null)
  const hasDragged = useRef(false)
  const isDragging = useRef(false)
  const startX = useRef(0)
  const dragOffset = useRef(0)

  const isRu = i18n.language === 'ru'

  // Пауза/продолжение CSS-анимации
  const pauseAnim = () => {
    if (trackRef.current) trackRef.current.style.animationPlayState = 'paused'
  }
  const resumeAnim = () => {
    if (trackRef.current) trackRef.current.style.animationPlayState = 'running'
  }

  const onMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true
    hasDragged.current = false
    startX.current = e.pageX
    dragOffset.current = 0
    pauseAnim()
  }
  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || !trackRef.current) return
    const delta = e.pageX - startX.current
    if (Math.abs(delta) > 5) hasDragged.current = true
    dragOffset.current = delta
    // смещаем трек вручную поверх анимации
    trackRef.current.style.transform = `translateX(${delta}px)`
  }
  const onMouseUp = () => {
    isDragging.current = false
    if (trackRef.current) trackRef.current.style.transform = ''
    resumeAnim()
  }

  const handleCityClick = (city: typeof CITIES[0]) => {
    if (hasDragged.current) return
    navigate(`/catalog?city=${encodeURIComponent(city.nameEn)}`)
  }

  // Дублируем список для бесшовного зацикливания
  const allCities = [...CITIES, ...CITIES]

  return (
    <section style={{ padding: 'var(--space-16) 0', background: 'var(--color-bg)', overflow: 'hidden' }}>
      <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', paddingLeft: 'var(--space-6)' }}>
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'var(--text-3xl)',
            fontWeight: 300,
            color: 'var(--color-text-primary)',
            marginBottom: 'var(--space-8)',
            letterSpacing: '-0.01em',
          }}
        >
          {t('cities.title', 'Популярные направления')}
        </motion.h2>
      </div>

      {/* Бесконечная карусель */}
      <div
        style={{ overflow: 'hidden', cursor: 'grab', userSelect: 'none' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseEnter={pauseAnim}
        onMouseLeave={() => { onMouseUp(); resumeAnim() }}
      >
        <div
          ref={trackRef}
          className="cities-track"
          style={{
            display: 'flex',
            gap: 'var(--space-4)',
            paddingBottom: 'var(--space-2)',
            width: 'max-content',
          }}
        >
          {allCities.map((city, i) => (
            <button
              key={`${city.nameEn}-${i}`}
              onClick={() => handleCityClick(city)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 'var(--space-3)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                flexShrink: 0,
                padding: 'var(--space-2)',
                borderRadius: 'var(--radius-lg)',
              }}
            >
              <div style={{
                width: 96, height: 96,
                borderRadius: '50%',
                overflow: 'hidden',
                boxShadow: 'var(--shadow-md)',
                transition: 'transform var(--transition-slow), box-shadow var(--transition-slow)',
              }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLDivElement).style.transform = 'scale(1.08)'
                  ;(e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-lg)'
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLDivElement).style.transform = 'scale(1)'
                  ;(e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-md)'
                }}
              >
                <img
                  src={city.photo}
                  alt={isRu ? city.name : city.nameEn}
                  width={96}
                  height={96}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }}
                />
              </div>
              <span style={{
                fontSize: 'var(--text-sm)',
                fontWeight: 400,
                color: 'var(--color-text-secondary)',
                whiteSpace: 'nowrap',
                fontFamily: "'DM Sans', system-ui, sans-serif",
              }}>
                {isRu ? city.name : city.nameEn}
              </span>
            </button>
          ))}
        </div>
      </div>

      <style>{`
        .cities-track {
          animation: cities-scroll 28s linear infinite;
        }
        @keyframes cities-scroll {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
      `}</style>
    </section>
  )
}

// Preloader — SVG анимация контура дома, показывается 1 раз за 24ч

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const STORAGE_KEY = 'rentfolio_preloader_shown'
const SHOW_DURATION_MS = 2000

export default function Preloader() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const last = localStorage.getItem(STORAGE_KEY)
    const dayMs = 24 * 60 * 60 * 1000
    if (!last || Date.now() - Number(last) > dayMs) {
      setVisible(true)
      const t = setTimeout(() => {
        setVisible(false)
        localStorage.setItem(STORAGE_KEY, String(Date.now()))
      }, SHOW_DURATION_MS)
      return () => clearTimeout(t)
    }
  }, [])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="preloader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--color-bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: '1.5rem',
            zIndex: 9999,
          }}
        >
          {/* SVG: абстрактный контур крыши + дома */}
          <svg
            width="72"
            height="72"
            viewBox="0 0 72 72"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Крыша */}
            <motion.path
              d="M8 34 L36 8 L64 34"
              stroke="var(--color-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.7, ease: 'easeInOut', delay: 0.1 }}
            />
            {/* Левая стена */}
            <motion.line
              x1="14" y1="34" x2="14" y2="64"
              stroke="var(--color-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: 'easeInOut', delay: 0.75 }}
            />
            {/* Правая стена */}
            <motion.line
              x1="58" y1="34" x2="58" y2="64"
              stroke="var(--color-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: 'easeInOut', delay: 0.75 }}
            />
            {/* Основание */}
            <motion.line
              x1="14" y1="64" x2="58" y2="64"
              stroke="var(--color-accent)"
              strokeWidth="2.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.45, ease: 'easeInOut', delay: 1.1 }}
            />
            {/* Дверь */}
            <motion.path
              d="M30 64 L30 50 Q30 46 36 46 Q42 46 42 50 L42 64"
              stroke="var(--color-accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: 'easeInOut', delay: 1.35 }}
            />
          </svg>

          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.5 }}
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: '1.25rem',
              fontWeight: 300,
              letterSpacing: '0.2em',
              color: 'var(--color-text-secondary)',
              textTransform: 'uppercase',
            }}
          >
            Rentfolio
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

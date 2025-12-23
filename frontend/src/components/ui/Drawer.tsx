// Drawer — боковая панель (slide-in) с анимацией
import { type ReactNode, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from '@phosphor-icons/react'

type DrawerSide = 'left' | 'right'

interface DrawerProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  /** Ширина драйвера, default 400 */
  width?: number | string
  side?: DrawerSide
  /** Скрыть крестик */
  hideClose?: boolean
}

const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
}

function getPanelVariants(side: DrawerSide) {
  const x = side === 'right' ? '100%' : '-100%'
  return {
    hidden: { x, opacity: 0 },
    visible: { x: 0, opacity: 1 },
  }
}

export default function Drawer({
  open,
  onClose,
  title,
  children,
  width = 400,
  side = 'right',
  hideClose = false,
}: DrawerProps) {
  // Блокируем скролл body
  useEffect(() => {
    if (open) {
      const prev = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      return () => { document.body.style.overflow = prev }
    }
  }, [open])

  // Закрытие по Escape
  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  const panelVariants = getPanelVariants(side)

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="drawer-backdrop"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          transition={{ duration: 0.25 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            background: 'rgba(15,15,14,0.45)',
            backdropFilter: 'blur(2px)',
          }}
        >
          <motion.div
            key="drawer-panel"
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="hidden"
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? 'drawer-title' : undefined}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              [side]: 0,
              width,
              maxWidth: '100vw',
              background: 'var(--color-surface)',
              boxShadow: side === 'right'
                ? '-8px 0 32px rgba(0,0,0,0.12)'
                : '8px 0 32px rgba(0,0,0,0.12)',
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
            }}
          >
            {/* Шапка */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: 'var(--space-5) var(--space-6)',
              borderBottom: '1px solid var(--color-border)',
              flexShrink: 0,
            }}>
              {title ? (
                <h2
                  id="drawer-title"
                  style={{
                    fontFamily: "'Cormorant Garamond', Georgia, serif",
                    fontSize: 'var(--text-2xl)',
                    fontWeight: 300,
                    color: 'var(--color-text-primary)',
                    letterSpacing: '-0.01em',
                    margin: 0,
                  }}
                >
                  {title}
                </h2>
              ) : <div />}

              {!hideClose && (
                <button
                  onClick={onClose}
                  aria-label="Закрыть"
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-text-muted)',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 'var(--space-1)',
                    borderRadius: 'var(--radius-sm)',
                    transition: 'color var(--transition-fast)',
                  }}
                >
                  <X size={20} />
                </button>
              )}
            </div>

            {/* Контент */}
            <div style={{ flex: 1, padding: 'var(--space-6)', overflowY: 'auto' }}>
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}

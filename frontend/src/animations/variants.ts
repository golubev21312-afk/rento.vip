// Framer Motion variants — RentFolio
// Все анимационные варианты хранятся здесь и импортируются в компоненты.
// CSS transitions используются для hover/focus (GPU-ускоренные transform/opacity).

import type { Variants, Transition } from 'framer-motion'

// ── Переходы ─────────────────────────────────────────────────────────────

export const springTransition: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 30,
}

export const smoothTransition: Transition = {
  duration: 0.45,
  ease: [0.22, 1, 0.36, 1], // cubic-bezier premium ease
}

// ── Страница ──────────────────────────────────────────────────────────────

/** Основной переход при смене маршрута */
export const pageVariants: Variants = {
  initial:  { opacity: 0, y: 20 },
  animate:  { opacity: 1, y: 0, transition: smoothTransition },
  exit:     { opacity: 0, y: -10, transition: { duration: 0.2 } },
}

// ── Карточки ──────────────────────────────────────────────────────────────

/** Контейнер со stagger-анимацией для списков карточек */
export const staggerContainer: Variants = {
  initial: {},
  animate: {
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
}

/** Отдельная карточка в stagger-списке */
export const cardVariants: Variants = {
  initial:  { opacity: 0, y: 16 },
  animate:  { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } },
  exit:     { opacity: 0, y: 8,  transition: { duration: 0.2 } },
}

// ── Модальные окна ─────────────────────────────────────────────────────────

export const modalVariants: Variants = {
  initial:  { opacity: 0, scale: 0.94 },
  animate:  { opacity: 1, scale: 1, transition: springTransition },
  exit:     { opacity: 0, scale: 0.96, transition: { duration: 0.2 } },
}

export const backdropVariants: Variants = {
  initial:  { opacity: 0 },
  animate:  { opacity: 1, transition: { duration: 0.2 } },
  exit:     { opacity: 0, transition: { duration: 0.2 } },
}

// ── Drawer (боковая панель) ───────────────────────────────────────────────

export const drawerVariants: Variants = {
  initial:  { x: '100%' },
  animate:  { x: 0, transition: springTransition },
  exit:     { x: '100%', transition: { duration: 0.25, ease: 'easeIn' } },
}

export const drawerLeftVariants: Variants = {
  initial:  { x: '-100%' },
  animate:  { x: 0, transition: springTransition },
  exit:     { x: '-100%', transition: { duration: 0.25, ease: 'easeIn' } },
}

// ── Сообщения чата ────────────────────────────────────────────────────────

export const messageVariants: Variants = {
  initial:  { opacity: 0, y: 12, scale: 0.97 },
  animate:  {
    opacity: 1, y: 0, scale: 1,
    transition: { type: 'spring', stiffness: 400, damping: 35 },
  },
}

// ── InlineEditor ──────────────────────────────────────────────────────────

/** Переход между режимом чтения и редактирования */
export const inlineEditorVariants: Variants = {
  read:    { opacity: 1, transition: { duration: 0.2 } },
  editing: { opacity: 1, transition: { duration: 0.2 } },
  exit:    { opacity: 0, transition: { duration: 0.1 } },
}

// ── 360° тур ──────────────────────────────────────────────────────────────

export const tourExpandVariants: Variants = {
  initial:  { opacity: 0, scale: 0.5 },
  animate:  { opacity: 1, scale: 1, transition: springTransition },
  exit:     { opacity: 0, scale: 0.7, transition: { duration: 0.2 } },
}

// ── Toast ─────────────────────────────────────────────────────────────────

export const toastVariants: Variants = {
  initial:  { opacity: 0, x: 60, scale: 0.95 },
  animate:  { opacity: 1, x: 0,  scale: 1, transition: springTransition },
  exit:     { opacity: 0, x: 60, transition: { duration: 0.2 } },
}

// ── Уведомления badge ─────────────────────────────────────────────────────

export const badgeVariants: Variants = {
  initial:  { scale: 0 },
  animate:  { scale: 1, transition: { type: 'spring', stiffness: 500, damping: 25 } },
  pulse:    { scale: [1, 1.3, 1], transition: { duration: 0.4 } },
}

// ── Dropdown ──────────────────────────────────────────────────────────────

export const dropdownVariants: Variants = {
  initial:  { opacity: 0, y: -8, scale: 0.97 },
  animate:  { opacity: 1, y: 0,  scale: 1, transition: { duration: 0.2, ease: 'easeOut' } },
  exit:     { opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.15 } },
}

// ── Scroll reveal ─────────────────────────────────────────────────────────

export const revealVariants: Variants = {
  hidden:  { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
}

// ── Ценовой календарь (тепловая карта) ────────────────────────────────────

export const priceCalendarVariants: Variants = {
  initial:  { opacity: 0 },
  animate:  {
    opacity: 1,
    transition: { staggerChildren: 0.01 },
  },
}

export const calendarCellVariants: Variants = {
  initial:  { opacity: 0, scale: 0.9 },
  animate:  { opacity: 1, scale: 1, transition: { duration: 0.2 } },
}

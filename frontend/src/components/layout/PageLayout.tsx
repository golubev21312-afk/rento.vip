// PageLayout — обёртка страниц: padding-top под фиксированным хедером + Footer

import { type ReactNode } from 'react'
import { motion } from 'framer-motion'
import Footer from './Footer'
import { pageVariants } from '@/animations/variants'

interface PageLayoutProps {
  children: ReactNode
  /** Если true — нет padding-top (страница сама управляет, напр. с Hero на всю высоту) */
  fullBleed?: boolean
  /** Если false — Footer не показывается */
  showFooter?: boolean
}

export default function PageLayout({ children, fullBleed = false, showFooter = true }: PageLayoutProps) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        // fullBleed: компенсируем paddingTop из App.tsx, чтобы hero занимал 100vh с самого верха
        marginTop: fullBleed ? 'calc(-1 * var(--navbar-height))' : 0,
      }}
    >
      <main style={{ flex: 1 }}>
        {children}
      </main>
      {showFooter && <Footer />}
    </motion.div>
  )
}

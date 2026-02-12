import { useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { pageVariants } from '@/animations/variants'
import { CollectionList } from '@/components/wishlist/CollectionList'
import { PublicCollections } from '@/components/wishlist/PublicCollections'
import { useAuthStore } from '@/store/authStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { Link } from 'react-router-dom'
import { Heart, Globe } from '@phosphor-icons/react'

type Tab = 'my' | 'public'

export default function Wishlist() {
  const { t } = useTranslation('common')
  const { isAuthenticated } = useAuthStore()
  const { anonItems } = useWishlistStore()
  const [tab, setTab] = useState<Tab>('my')

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div style={{ maxWidth: 'var(--container-lg)', margin: '0 auto', padding: 'var(--space-10) var(--space-6)' }}>

        {/* Заголовок */}
        <h1 style={{
          fontFamily: "'Cormorant Garamond', Georgia, serif",
          fontSize: 'var(--text-4xl)',
          fontWeight: 300,
          color: 'var(--color-text-primary)',
          letterSpacing: '-0.01em',
          marginBottom: 'var(--space-8)',
        }}>
          {t('wishlist.title')}
        </h1>

        {/* Вкладки */}
        <div style={{
          display: 'flex',
          gap: 0,
          borderBottom: '1px solid var(--color-border)',
          marginBottom: 'var(--space-8)',
        }}>
          {([
            { key: 'my', label: t('wishlist.my_collections'), icon: <Heart size={16} /> },
            { key: 'public', label: t('wishlist.public_collections', 'Публичные коллекции'), icon: <Globe size={16} /> },
          ] as const).map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                padding: 'var(--space-3) var(--space-5)',
                background: 'none',
                border: 'none',
                borderBottom: tab === key ? '2px solid var(--color-accent)' : '2px solid transparent',
                marginBottom: -1,
                cursor: 'pointer',
                fontSize: 'var(--text-sm)',
                fontWeight: tab === key ? 500 : 400,
                color: tab === key ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                fontFamily: "'DM Sans', system-ui, sans-serif",
                transition: 'color var(--transition-fast), border-color var(--transition-fast)',
                whiteSpace: 'nowrap',
              }}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {/* Моё избранное */}
        {tab === 'my' && (
          isAuthenticated ? (
            <CollectionList />
          ) : (
            <div style={{ textAlign: 'center', padding: 'var(--space-20) var(--space-6)' }}>
              <Heart size={48} style={{ color: 'var(--color-border)', margin: '0 auto var(--space-4)', display: 'block' }} />
              <p style={{
                color: 'var(--color-text-secondary)',
                fontSize: 'var(--text-base)',
                fontFamily: "'DM Sans', system-ui, sans-serif",
                marginBottom: 'var(--space-6)',
              }}>
                {anonItems.length > 0
                  ? t('wishlist.anon_saved', { count: anonItems.length })
                  : t('wishlist.empty')}
              </p>
              <Link
                to="/login"
                style={{
                  display: 'inline-block',
                  padding: 'var(--space-3) var(--space-8)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-accent)',
                  color: '#fff',
                  textDecoration: 'none',
                  fontWeight: 500,
                  fontFamily: "'DM Sans', system-ui, sans-serif",
                }}
              >
                {t('nav.login')}
              </Link>
            </div>
          )
        )}

        {/* Публичные коллекции */}
        {tab === 'public' && <PublicCollections />}
      </div>
    </motion.main>
  )
}

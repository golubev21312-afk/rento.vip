// Dashboard / Bookings tab — список бронирований (гость / хост)
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { staggerContainer } from '@/animations/variants'
import { listMyBookings, listArchivedBookings } from '@/api/bookings'
import { useAuthStore } from '@/store/authStore'
import BookingCard from '@/components/booking/BookingCard'
import type { BookingStatus } from '@/api/types'
import { Skeleton } from '@/components/ui/Skeleton'

type Tab = 'all' | BookingStatus | 'archive'

const TABS: Tab[] = ['all', 'pending', 'confirmed', 'completed', 'cancelled', 'archive']

export default function Dashboard() {
  const { t } = useTranslation('common')
  const { user } = useAuthStore()
  const qc = useQueryClient()
  const [activeTab, setActiveTab] = useState<Tab>('all')
  const [view, setView] = useState<'guest' | 'host'>(
    user?.role === 'host' ? 'host' : 'guest'
  )

  useEffect(() => {
    if (user?.role === 'host') setView('host')
  }, [user?.role])

  const { data, isLoading } = useQuery({
    queryKey: ['my-bookings', view],
    queryFn: () => listMyBookings({ limit: 50, view }),
    enabled: activeTab !== 'archive',
  })

  const { data: archivedData, isLoading: isLoadingArchive } = useQuery({
    queryKey: ['archived-bookings', view],
    queryFn: () => listArchivedBookings({ view }),
    enabled: activeTab === 'archive',
  })

  const bookings = data?.data ?? []
  const archived = archivedData?.data ?? []

  const filtered = activeTab === 'archive'
    ? archived
    : activeTab === 'all'
      ? bookings
      : bookings.filter((b) => b.status === activeTab)

  const loading = activeTab === 'archive' ? isLoadingArchive : isLoading

  const handleArchived = (id: string) => {
    qc.setQueryData(['my-bookings', view], (old: typeof data) => {
      if (!old) return old
      return { ...old, data: old.data.filter((b) => b.id !== id) }
    })
  }

  return (
    <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: 'var(--space-8) var(--space-6)' }}>
      {/* Заголовок */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <h1 style={{
          fontFamily: "'Cormorant Garamond', Georgia, serif",
          fontSize: 'var(--text-3xl)',
          fontWeight: 300,
          color: 'var(--color-text-primary)',
          margin: 0,
          letterSpacing: '-0.01em',
        }}>
          {view === 'host' ? t('dashboard.host_title') : t('dashboard.guest_title')}
        </h1>

        {/* Переключатель хост/гость (только для хостов) */}
        {user?.role === 'host' && (
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {(['host', 'guest'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                style={{
                  padding: '6px 16px',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid',
                  borderColor: view === v ? 'var(--color-accent)' : 'var(--color-border)',
                  background: view === v ? 'var(--color-accent)' : 'transparent',
                  color: view === v ? '#fff' : 'var(--color-text-secondary)',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all var(--transition-fast)',
                  fontFamily: "'DM Sans', system-ui, sans-serif",
                }}
              >
                {t(`dashboard.view_${v}`)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Статус-фильтры */}
      <div style={{
        display: 'flex',
        gap: 'var(--space-2)',
        marginBottom: 'var(--space-6)',
        overflowX: 'auto',
        paddingBottom: 4,
        scrollbarWidth: 'none',
      }}>
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '6px 16px',
              borderRadius: 'var(--radius-full)',
              border: '1px solid',
              borderColor: activeTab === tab ? 'var(--color-accent)' : 'var(--color-border)',
              background: activeTab === tab ? 'var(--color-accent-subtle)' : 'transparent',
              color: activeTab === tab ? 'var(--color-accent)' : 'var(--color-text-secondary)',
              fontSize: 'var(--text-sm)',
              fontWeight: activeTab === tab ? 500 : 400,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all var(--transition-fast)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}
          >
            {tab === 'all'
              ? t('dashboard.tab_all')
              : tab === 'archive'
                ? t('dashboard.tab_archive')
                : t(`booking.status.${tab}`)}
          </button>
        ))}
      </div>

      {/* Контент */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} style={{ height: 96, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: 'var(--space-20) var(--space-6)',
          color: 'var(--color-text-secondary)',
        }}>
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" style={{ margin: '0 auto var(--space-4)', display: 'block', opacity: 0.3 }}>
            <rect x="8" y="12" width="32" height="28" rx="2" stroke="currentColor" strokeWidth="2"/>
            <path d="M16 12V8M32 12V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <path d="M8 20h32" stroke="currentColor" strokeWidth="2"/>
          </svg>
          <p style={{
            fontSize: 'var(--text-lg)',
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontWeight: 300,
            marginBottom: 'var(--space-2)',
          }}>
            {activeTab === 'archive' ? t('dashboard.archive_empty') : t('dashboard.empty')}
          </p>
        </div>
      ) : (
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          {filtered.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onArchived={activeTab !== 'archive' ? handleArchived : undefined}
            />
          ))}
        </motion.div>
      )}
    </div>
  )
}

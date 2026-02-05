// NotificationBell — колокольчик с badge, dropdown уведомлений
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { badgeVariants, dropdownVariants } from '@/animations/variants'
import { useNotifStore } from '@/store/notifStore'
import { listNotifications, markAllRead, deleteAllNotifications } from '@/api/notifications'

export default function NotificationBell() {
  const { t, i18n } = useTranslation('common')
  const { notifications, unreadCount, setNotifications, markAllRead: markAllReadStore, clearAll } = useNotifStore()
  const [open, setOpen] = useState(false)

  // Загрузка при монтировании
  useEffect(() => {
    listNotifications()
      .then((res) => setNotifications(res.data, res.unread_count))
      .catch(() => {})
  }, [setNotifications])

  // Полинг каждые 30s
  useEffect(() => {
    const id = setInterval(() => {
      listNotifications()
        .then((res) => setNotifications(res.data, res.unread_count))
        .catch(() => {})
    }, 30_000)
    return () => clearInterval(id)
  }, [setNotifications])

  const handleMarkAll = async () => {
    markAllReadStore()
    try {
      await markAllRead()
    } catch {
      // silent
    }
  }

  const formatTime = (d: string) =>
    new Date(d).toLocaleString(i18n.language, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

  const recent = notifications.slice(0, 10)

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={t('notif.bell_label')}
        style={{
          position: 'relative',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          padding: 'var(--space-2)',
          borderRadius: 'var(--radius-md)',
          color: 'var(--color-text-secondary)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <Bell size={18} />
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              key="badge"
              variants={badgeVariants}
              initial="initial"
              animate="animate"
              exit="initial"
              style={{
                position: 'absolute',
                top: 2,
                right: 2,
                minWidth: 16,
                height: 16,
                borderRadius: 'var(--radius-full)',
                background: 'var(--color-error)',
                color: '#fff',
                fontSize: 10,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 3px',
              }}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <div
              style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-dropdown)' }}
              onClick={() => setOpen(false)}
            />

            <motion.div
              variants={dropdownVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                right: 0,
                width: 320,
                maxHeight: 400,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-lg)',
                zIndex: 'calc(var(--z-dropdown) + 1)',
              }}
            >
              {/* Заголовок */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 'var(--space-3) var(--space-4)',
                  borderBottom: '1px solid var(--color-border)',
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>
                  {t('notif.title')}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  {unreadCount > 0 && (
                    <button
                      onClick={handleMarkAll}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'var(--text-xs)', color: 'var(--color-accent)', fontWeight: 500 }}
                    >
                      {t('notif.mark_all_read')}
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      onClick={async () => {
                        clearAll()
                        try { await deleteAllNotifications() } catch { /* silent */ }
                      }}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)', fontWeight: 500 }}
                    >
                      {t('notif.clear_all')}
                    </button>
                  )}
                </div>
              </div>

              {/* Список */}
              <div style={{ overflow: 'auto', flex: 1 }}>
                {recent.length === 0 ? (
                  <div
                    style={{
                      padding: 'var(--space-6)',
                      textAlign: 'center',
                      color: 'var(--color-text-secondary)',
                      fontSize: 'var(--text-sm)',
                    }}
                  >
                    {t('notif.empty')}
                  </div>
                ) : (
                  recent.map((n) => (
                    <Link
                      key={n.id}
                      to={n.link ?? '#'}
                      onClick={() => setOpen(false)}
                      style={{
                        display: 'block',
                        padding: 'var(--space-3) var(--space-4)',
                        borderBottom: '1px solid var(--color-border)',
                        textDecoration: 'none',
                        background: n.read_at ? 'none' : 'var(--color-accent-light)',
                        transition: 'background var(--transition-fast)',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-bg-secondary)')}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = n.read_at ? 'none' : 'var(--color-accent-light)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                          {n.title}
                        </span>
                        {!n.read_at && (
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              background: 'var(--color-accent)',
                              flexShrink: 0,
                              marginTop: 4,
                            }}
                          />
                        )}
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
                        {n.body}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        {formatTime(n.created_at)}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

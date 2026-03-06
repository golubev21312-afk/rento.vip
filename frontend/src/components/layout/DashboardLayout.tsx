// DashboardLayout — единый лейаут дашборда со sticky tab-навигацией
import { NavLink, Outlet, Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import {
  CalendarBlank,
  Buildings,
  ChartLine,
  User,
  ShieldCheck,
} from '@phosphor-icons/react'

export default function DashboardLayout() {
  const { t } = useTranslation('common')
  const { user } = useAuthStore()

  if (!user) return <Navigate to="/login" replace />

  const isHost  = user.role === 'host' || user.role === 'admin'
  const isAdmin = user.role === 'admin'

  const tabs = [
    {
      to: '/dashboard/bookings',
      label: t('dashboard.tab_bookings', 'Бронирования'),
      icon: <CalendarBlank size={18} />,
      show: true,
    },
    {
      to: '/dashboard/properties',
      label: t('dashboard.tab_properties', 'Мои объекты'),
      icon: <Buildings size={18} />,
      show: isHost,
    },
    {
      to: '/dashboard/analytics',
      label: t('dashboard.tab_analytics', 'Аналитика'),
      icon: <ChartLine size={18} />,
      show: isHost,
    },
    {
      to: '/dashboard/profile',
      label: t('dashboard.tab_profile', 'Профиль'),
      icon: <User size={18} />,
      show: true,
    },
    {
      to: '/dashboard/admin',
      label: t('dashboard.tab_admin', 'Панель'),
      icon: <ShieldCheck size={18} />,
      show: isAdmin,
    },
  ].filter((tab) => tab.show)

  return (
    <div style={{ minHeight: 'calc(100vh - var(--navbar-height))' }}>
      {/* Sticky таб-навигация */}
      <div style={{
        position: 'sticky',
        top: 'var(--navbar-height)',
        zIndex: 40,
        background: 'var(--color-bg)',
        borderBottom: '1px solid var(--color-border)',
      }}>
        <div style={{
          maxWidth: 'var(--container-xl)',
          margin: '0 auto',
          padding: '0 var(--space-6)',
          display: 'flex',
          gap: 0,
          overflowX: 'auto',
          scrollbarWidth: 'none',
        }}>
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                padding: 'var(--space-4) var(--space-5)',
                fontSize: 'var(--text-sm)',
                fontWeight: isActive ? 500 : 400,
                fontFamily: "'DM Sans', system-ui, sans-serif",
                color: isActive ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                borderBottom: isActive
                  ? '2px solid var(--color-accent)'
                  : '2px solid transparent',
                transition: 'color var(--transition-fast), border-color var(--transition-fast)',
                flexShrink: 0,
              })}
            >
              {tab.icon}
              {tab.label}
            </NavLink>
          ))}
        </div>
      </div>

      {/* Контент активной вкладки */}
      <Outlet />
    </div>
  )
}

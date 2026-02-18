import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { TrendingUp, Star, MessageSquare, Home, Calendar } from 'lucide-react'
import { pageVariants, cardVariants } from '@/animations/variants'
import { getHostStats } from '@/api/analytics'
import { useAuthStore } from '@/store/authStore'
import { useCurrencyStore } from '@/store/currencyStore'

export default function Analytics() {
  const { t, i18n } = useTranslation('common')
  const { user } = useAuthStore()
  const { convert, userCurrency } = useCurrencyStore()
  const formatPrice = (amount: number) =>
    convert(amount, 'USD').toLocaleString(i18n.language, {
      style: 'currency',
      currency: userCurrency,
      maximumFractionDigits: 0,
    })

  const { data: stats, isLoading, isError } = useQuery({
    queryKey: ['analytics', 'host', user?.id],
    queryFn: getHostStats,
    staleTime: 5 * 60 * 1000,
    enabled: !!user && (user.role === 'host' || user.role === 'admin'),
  })

  const kpiItems = useMemo(() => {
    if (!stats) return []
    return [
      {
        label: t('analytics.kpi_revenue'),
        value: formatPrice(stats.current_month_revenue),
        icon: <TrendingUp size={20} />,
        color: 'var(--color-accent)',
      },
      {
        label: t('analytics.kpi_bookings'),
        value: String(stats.total_bookings),
        icon: <Calendar size={20} />,
        color: '#10b981',
      },
      {
        label: t('analytics.kpi_rating'),
        value: stats.avg_rating > 0 ? stats.avg_rating.toFixed(1) : '—',
        icon: <Star size={20} />,
        color: '#f59e0b',
      },
      {
        label: t('analytics.kpi_response'),
        value: `${Math.round(stats.response_rate)}%`,
        icon: <MessageSquare size={20} />,
        color: '#6366f1',
      },
      {
        label: t('analytics.kpi_properties'),
        value: String(stats.active_properties),
        icon: <Home size={20} />,
        color: '#ec4899',
      },
    ]
  }, [stats, t, i18n.language, formatPrice])

  if (isLoading) {
    return (
      <motion.main
        id="main-content"
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <div className="container" style={{ padding: '80px 24px', textAlign: 'center' }}>
          <p style={{ color: 'var(--color-text-secondary)' }}>{t('analytics.loading')}</p>
        </div>
      </motion.main>
    )
  }

  if (isError || !stats) {
    return (
      <motion.main
        id="main-content"
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <div className="container" style={{ padding: '80px 24px', textAlign: 'center' }}>
          <p style={{ color: 'var(--color-error)' }}>{t('errors.general')}</p>
        </div>
      </motion.main>
    )
  }

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="container" style={{ padding: '40px 24px', maxWidth: 1200 }}>
        <h1 style={{
          fontSize: 'var(--text-2xl)',
          fontWeight: 700,
          marginBottom: 'var(--space-8)',
          color: 'var(--color-text-primary)',
        }}>
          {t('analytics.title')}
        </h1>

        {/* KPI карточки */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
          gap: 'var(--space-4)',
          marginBottom: 'var(--space-8)',
        }}>
          {kpiItems.map((item, i) => (
            <motion.div
              key={item.label}
              variants={cardVariants}
              custom={i}
              style={{
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)',
                padding: 'var(--space-5)',
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-3)',
                marginBottom: 'var(--space-3)',
              }}>
                <div style={{
                  color: item.color,
                  width: 36,
                  height: 36,
                  borderRadius: 'var(--radius-md)',
                  background: `${item.color}18`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  {item.icon}
                </div>
              </div>
              <div style={{
                fontSize: 'var(--text-2xl)',
                fontWeight: 700,
                color: 'var(--color-text-primary)',
                marginBottom: 'var(--space-1)',
              }}>
                {item.value}
              </div>
              <div style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)' }}>
                {item.label}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Occupancy bar */}
        <div style={{
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          padding: 'var(--space-5)',
          marginBottom: 'var(--space-6)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>
              {t('analytics.kpi_occupancy')}
            </span>
            <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--color-accent)' }}>
              {Math.round(stats.occupancy_rate)}%
            </span>
          </div>
          <div style={{
            height: 8,
            background: 'var(--color-bg-secondary)',
            borderRadius: 4,
            overflow: 'hidden',
          }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(stats.occupancy_rate, 100)}%` }}
              transition={{ duration: 1, ease: 'easeOut' }}
              style={{
                height: '100%',
                background: 'var(--color-accent)',
                borderRadius: 4,
              }}
            />
          </div>
        </div>

        {/* Графики */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(420px, 1fr))',
          gap: 'var(--space-6)',
          marginBottom: 'var(--space-8)',
        }}>
          {/* AreaChart — доход */}
          <div style={{
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-5)',
          }}>
            <h3 style={{ marginBottom: 'var(--space-4)', fontSize: 'var(--text-base)', fontWeight: 600 }}>
              {t('analytics.chart_revenue')}
            </h3>
            {stats.monthly_revenue.length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                {t('analytics.no_data')}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={stats.monthly_revenue}>
                  <defs>
                    <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="var(--color-text-secondary)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="var(--color-text-secondary)" />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--color-bg-elevated)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: 12,
                    }}
                    formatter={(val: number) => [formatPrice(val), t('analytics.top_revenue')]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--color-accent)"
                    fill="url(#revenueGrad)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* BarChart — бронирования */}
          <div style={{
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-5)',
          }}>
            <h3 style={{ marginBottom: 'var(--space-4)', fontSize: 'var(--text-base)', fontWeight: 600 }}>
              {t('analytics.chart_bookings')}
            </h3>
            {stats.monthly_revenue.length === 0 ? (
              <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                {t('analytics.no_data')}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.monthly_revenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="var(--color-text-secondary)" />
                  <YAxis tick={{ fontSize: 11 }} stroke="var(--color-text-secondary)" />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--color-bg-elevated)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: 12,
                    }}
                    formatter={(val: number) => [val, t('analytics.top_bookings')]}
                  />
                  <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Топ объектов */}
        {stats.top_properties.length > 0 && (
          <div style={{
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-5)',
          }}>
            <h3 style={{ marginBottom: 'var(--space-4)', fontSize: 'var(--text-base)', fontWeight: 600 }}>
              {t('analytics.top_properties')}
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--text-sm)' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <th style={thStyle}>{t('admin_panel.prop_title')}</th>
                    <th style={thStyle}>{t('analytics.top_revenue')}</th>
                    <th style={thStyle}>{t('analytics.top_bookings')}</th>
                    <th style={thStyle}>{t('analytics.top_rating')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.top_properties.map((prop, i) => (
                    <tr
                      key={prop.id}
                      style={{
                        borderBottom: i < stats.top_properties.length - 1 ? '1px solid var(--color-border)' : 'none',
                      }}
                    >
                      <td style={tdStyle}>{prop.title}</td>
                      <td style={tdStyle}>{formatPrice(prop.revenue)}</td>
                      <td style={tdStyle}>{prop.bookings}</td>
                      <td style={tdStyle}>
                        {prop.rating > 0 ? (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Star size={12} style={{ color: '#f59e0b' }} />
                            {prop.rating.toFixed(1)}
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </motion.main>
  )
}

const thStyle: React.CSSProperties = {
  padding: '8px 12px',
  textAlign: 'left',
  fontWeight: 600,
  color: 'var(--color-text-secondary)',
}

const tdStyle: React.CSSProperties = {
  padding: '10px 12px',
  color: 'var(--color-text-primary)',
}

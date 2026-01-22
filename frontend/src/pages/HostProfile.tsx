import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getHostProfile } from '@/api/hosts'
import { pageVariants, cardVariants } from '@/animations/variants'
import PropertyCard from '@/components/property/PropertyCard'
import { Skeleton } from '@/components/ui/Skeleton'
import { Star, CheckCircle, ArrowLeft, ChatCircle } from '@phosphor-icons/react'

export default function HostProfile() {
  const { id } = useParams<{ id: string }>()
  const { t, i18n } = useTranslation('common')

  const { data: host, isLoading, error } = useQuery({
    queryKey: ['host', id],
    queryFn: () => getHostProfile(id!),
    enabled: !!id,
  })

  if (isLoading) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div style={{ maxWidth: 'var(--container-lg)', margin: '0 auto', padding: 'var(--space-12) var(--space-6)' }}>
          <Skeleton style={{ width: 96, height: 96, borderRadius: '50%', marginBottom: 'var(--space-4)' }} />
          <Skeleton style={{ width: 200, height: 32, marginBottom: 'var(--space-2)' }} />
          <Skeleton style={{ width: 300, height: 20 }} />
        </div>
      </motion.main>
    )
  }

  if (error || !host) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div style={{ maxWidth: 'var(--container-lg)', margin: '0 auto', padding: 'var(--space-20) var(--space-6)', textAlign: 'center' }}>
          <p style={{ color: 'var(--color-error)', marginBottom: 'var(--space-4)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            {t('errors.not_found')}
          </p>
          <Link to="/" style={{ color: 'var(--color-accent)', textDecoration: 'none', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            {t('actions.back')}
          </Link>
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
      <div style={{ maxWidth: 'var(--container-lg)', margin: '0 auto', padding: 'var(--space-10) var(--space-6)' }}>

        {/* Назад */}
        <Link
          to="/catalog"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            color: 'var(--color-text-secondary)',
            textDecoration: 'none',
            fontSize: 'var(--text-sm)',
            fontFamily: "'DM Sans', system-ui, sans-serif",
            marginBottom: 'var(--space-8)',
          }}
        >
          <ArrowLeft size={16} /> {t('actions.back')}
        </Link>

        {/* Профиль хозяина */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          style={{
            display: 'flex',
            gap: 'var(--space-8)',
            alignItems: 'flex-start',
            padding: 'var(--space-8) 0',
            borderBottom: '1px solid var(--color-border)',
            marginBottom: 'var(--space-10)',
            flexWrap: 'wrap',
          }}
        >
          {/* Аватар */}
          <div style={{
            width: 100, height: 100,
            borderRadius: '50%',
            background: 'var(--color-bg-secondary)',
            flexShrink: 0,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 'var(--text-3xl)',
            fontWeight: 300,
            color: 'var(--color-text-muted)',
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            border: '1px solid var(--color-border)',
          }}>
            {host.avatar_url
              ? <img src={host.avatar_url} alt={host.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : host.name[0]?.toUpperCase()
            }
          </div>

          {/* Инфо */}
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-2)', flexWrap: 'wrap' }}>
              <h1 style={{
                margin: 0,
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: 'var(--text-3xl)',
                fontWeight: 300,
                color: 'var(--color-text-primary)',
                letterSpacing: '-0.01em',
              }}>
                {host.name}
              </h1>
              {host.verified && (
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  background: 'var(--color-accent-subtle)',
                  color: 'var(--color-accent)',
                  fontSize: 'var(--text-xs)',
                  fontWeight: 500,
                  padding: '3px 10px',
                  borderRadius: 'var(--radius-full)',
                  fontFamily: "'DM Sans', system-ui, sans-serif",
                }}>
                  <CheckCircle size={12} weight="fill" />
                  {t('host.verified_host')}
                </span>
              )}
            </div>

            <p style={{
              color: 'var(--color-text-muted)',
              fontSize: 'var(--text-sm)',
              margin: '0 0 var(--space-6)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {t('host.member_since', {
                date: new Date(host.member_since).toLocaleDateString(i18n.language, { year: 'numeric', month: 'long' })
              })}
            </p>

            {/* Статистика */}
            <div style={{ display: 'flex', gap: 'var(--space-8)', flexWrap: 'wrap' }}>
              {host.avg_rating > 0 && (
                <div>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-1)',
                    fontSize: 'var(--text-2xl)',
                    fontFamily: "'DM Mono', monospace",
                    color: 'var(--color-text-primary)',
                    fontWeight: 400,
                  }}>
                    <Star size={20} weight="fill" style={{ color: '#F59E0B' }} />
                    {host.avg_rating.toFixed(1)}
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: "'DM Sans', system-ui, sans-serif", marginTop: 2 }}>
                    {host.review_count} {t('host.avg_rating')}
                  </div>
                </div>
              )}
              {host.response_rate > 0 && (
                <div>
                  <div style={{
                    fontSize: 'var(--text-2xl)',
                    fontFamily: "'DM Mono', monospace",
                    color: 'var(--color-text-primary)',
                    fontWeight: 400,
                  }}>
                    {host.response_rate}%
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: "'DM Sans', system-ui, sans-serif", marginTop: 2 }}>
                    {t('host.response_rate_label', 'Ответов')}
                  </div>
                </div>
              )}
              <div>
                <div style={{
                  fontSize: 'var(--text-2xl)',
                  fontFamily: "'DM Mono', monospace",
                  color: 'var(--color-text-primary)',
                  fontWeight: 400,
                }}>
                  {host.properties.length}
                </div>
                <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: "'DM Sans', system-ui, sans-serif", marginTop: 2 }}>
                  {t('host.properties')}
                </div>
              </div>
            </div>
          </div>

          {/* Кнопка написать */}
          <Link
            to={`/chat`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              padding: 'var(--space-3) var(--space-6)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              background: 'transparent',
              color: 'var(--color-text-primary)',
              textDecoration: 'none',
              fontSize: 'var(--text-sm)',
              fontWeight: 500,
              fontFamily: "'DM Sans', system-ui, sans-serif",
              transition: 'all var(--transition-fast)',
              flexShrink: 0,
            }}
          >
            <ChatCircle size={18} />
            {t('host.contact', 'Написать')}
          </Link>
        </motion.div>

        {/* Объекты хозяина */}
        {host.properties.length > 0 && (
          <section>
            <h2 style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'var(--text-2xl)',
              fontWeight: 300,
              color: 'var(--color-text-primary)',
              letterSpacing: '-0.01em',
              marginBottom: 'var(--space-6)',
            }}>
              {t('host.properties')}
            </h2>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 'var(--space-6)',
            }}>
              {host.properties.map((prop, idx) => (
                <motion.div
                  key={prop.id}
                  variants={cardVariants}
                  custom={idx}
                  initial="initial"
                  animate="animate"
                >
                  <PropertyCard property={prop} />
                </motion.div>
              ))}
            </div>
          </section>
        )}
      </div>
    </motion.main>
  )
}

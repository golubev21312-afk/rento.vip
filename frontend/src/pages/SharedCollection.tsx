// SharedCollection — публичная страница коллекции по share_token
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { pageVariants, cardVariants } from '@/animations/variants'
import { getSharedCollection } from '@/api/collections'
import PropertyCard from '@/components/property/PropertyCard'
import { Skeleton } from '@/components/ui/Skeleton'

export default function SharedCollection() {
  const { token } = useParams<{ token: string }>()
  const { t, i18n } = useTranslation()

  const { data, isLoading, error } = useQuery({
    queryKey: ['shared-collection', token],
    queryFn: () => getSharedCollection(token!),
    enabled: !!token,
  })

  if (isLoading) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div className="container" style={{ padding: '60px 24px' }}>
          <Skeleton style={{ height: 40, width: 300, marginBottom: 16 }} />
          <Skeleton style={{ height: 20, width: 200, marginBottom: 40 }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 24 }}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} style={{ height: 320, borderRadius: 16 }} />
            ))}
          </div>
        </div>
      </motion.main>
    )
  }

  if (error || !data) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div className="container" style={{ padding: '80px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🔒</div>
          <p style={{ fontSize: 18, color: '#6b7280', marginBottom: 16 }}>
            Коллекция не найдена или недоступна
          </p>
          <Link to="/" style={{ color: 'var(--color-accent)' }}>← {t('actions.back')}</Link>
        </div>
      </motion.main>
    )
  }

  const { collection, properties } = data

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="container" style={{ maxWidth: 1100, margin: '0 auto', padding: '48px 24px' }}>
        {/* Заголовок */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ marginBottom: 40 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <span style={{ fontSize: 32 }}>❤️</span>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>{collection.name}</h1>
          </div>
          <div style={{ color: '#6b7280', fontSize: 14 }}>
            {collection.owner_name && (
              <span>Коллекция пользователя <strong>{collection.owner_name}</strong> · </span>
            )}
            <span>
              {new Date(collection.created_at).toLocaleDateString(i18n.language, {
                day: 'numeric', month: 'long', year: 'numeric',
              })}
            </span>
            <span style={{
              marginLeft: 12,
              background: '#eff6ff',
              color: '#2563eb',
              fontSize: 12,
              padding: '2px 8px',
              borderRadius: 12,
              fontWeight: 600,
            }}>
              🌐 {t('wishlist.public')}
            </span>
          </div>
        </motion.div>

        {/* Объекты */}
        {properties.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#6b7280' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
            <p>В этой коллекции пока нет объектов</p>
          </div>
        ) : (
          <>
            <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 24 }}>
              {properties.length} {t('wishlist.items_count', { count: properties.length })}
            </p>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 24,
            }}>
              {properties.map((prop, idx) => (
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
          </>
        )}
      </div>
    </motion.main>
  )
}

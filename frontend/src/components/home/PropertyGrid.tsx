// PropertyGrid — секция каталога объектов на главной (masonry-style grid)

import { useRef } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { getProperties } from '@/api/properties'
import PropertyCard from '@/components/property/PropertyCard'

const LIMIT = 8

export default function PropertyGrid() {
  const { t } = useTranslation('common')
  const loadMoreRef = useRef<HTMLDivElement>(null)

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfiniteQuery({
      queryKey: ['properties', 'home-grid'],
      queryFn: ({ pageParam }) =>
        getProperties({ limit: LIMIT, cursor: pageParam as string | undefined }),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (last) => last.cursor ?? undefined,
    })

  const properties = data?.pages.flatMap((p) => p.data) ?? []

  return (
    <section style={{ padding: 'var(--space-24) 0', background: 'var(--color-bg)' }}>
      <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: '0 var(--space-6)' }}>
        {/* Заголовок */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            marginBottom: 'var(--space-10)',
            gap: 'var(--space-4)',
          }}
        >
          <div>
            <p style={{
              fontSize: 'var(--text-xs)',
              textTransform: 'uppercase',
              letterSpacing: '0.16em',
              color: 'var(--color-accent)',
              marginBottom: 'var(--space-3)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {t('grid.label', 'Каталог')}
            </p>
            <h2 style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'clamp(2rem, 4vw, 3rem)',
              fontWeight: 300,
              color: 'var(--color-text-primary)',
              letterSpacing: '-0.01em',
              lineHeight: 1.1,
            }}>
              {t('grid.title', 'Лучшие объекты')}
            </h2>
          </div>
          <Link
            to="/catalog"
            style={{
              fontSize: 'var(--text-sm)',
              color: 'var(--color-accent)',
              textDecoration: 'none',
              fontFamily: "'DM Sans', system-ui, sans-serif",
              whiteSpace: 'nowrap',
              borderBottom: '1px solid var(--color-accent)',
              paddingBottom: 2,
              transition: 'opacity var(--transition-fast)',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.7')}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
          >
            {t('grid.see_all', 'Смотреть все')}
          </Link>
        </motion.div>

        {/* Скелетоны */}
        {isLoading && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 'var(--space-6)',
          }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="skeleton"
                style={{ height: 320, borderRadius: 'var(--radius-xl)' }}
              />
            ))}
          </div>
        )}

        {/* Сетка */}
        {!isLoading && (
          <>
            <div
              style={{
                columns: '3 280px',
                gap: 'var(--space-6)',
              }}
            >
              {properties.map((property, i) => (
                <motion.div
                  key={property.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: (i % 4) * 0.08 }}
                  style={{ breakInside: 'avoid', marginBottom: 'var(--space-6)' }}
                >
                  <PropertyCard property={property} />
                </motion.div>
              ))}
            </div>

            {/* Кнопка «Загрузить ещё» */}
            {hasNextPage && (
              <div ref={loadMoreRef} style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-10)' }}>
                <button
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                  className="btn btn--outline"
                  style={{ minWidth: 160 }}
                >
                  {isFetchingNextPage
                    ? t('actions.loading', 'Загрузка...')
                    : t('grid.load_more', 'Загрузить ещё')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

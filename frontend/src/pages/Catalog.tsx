// Catalog — страница каталога объектов с фильтрами, картой и бесконечной прокруткой

import { useState, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useInfiniteQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Map, List, SlidersHorizontal, Mic, MicOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { pageVariants, staggerContainer, cardVariants } from '@/animations/variants'
import { getProperties } from '@/api/properties'
import type { PropertyFilters } from '@/api/types'
import PropertyCard from '@/components/property/PropertyCard'
import PropertyFiltersPanel from '@/components/property/PropertyFilters'
import { useVoiceSearch } from '@/hooks/useVoiceSearch'

import { lazy, Suspense } from 'react'
const PropertyMap = lazy(() => import('@/components/property/PropertyMap'))

const LIMIT = 20

function buildFilters(searchParams: URLSearchParams): PropertyFilters {
  const filters: PropertyFilters = {}
  if (searchParams.get('q')) filters.q = searchParams.get('q')!
  if (searchParams.get('city')) filters.city = searchParams.get('city')!
  if (searchParams.get('type')) filters.type = searchParams.get('type') as PropertyFilters['type']
  if (searchParams.get('price_min')) filters.price_min = Number(searchParams.get('price_min'))
  if (searchParams.get('price_max')) filters.price_max = Number(searchParams.get('price_max'))
  if (searchParams.get('capacity')) filters.capacity = Number(searchParams.get('capacity'))
  if (searchParams.get('instant_book') === 'true') filters.instant_book = true
  if (searchParams.get('verified') === 'true') filters.verified = true
  if (searchParams.get('sort')) filters.sort = searchParams.get('sort') as PropertyFilters['sort']
  if (searchParams.get('bbox')) {
    const parts = searchParams.get('bbox')!.split(',').map(Number)
    if (parts.length === 4) filters.bbox = parts as [number, number, number, number]
  }
  return filters
}

export default function Catalog() {
  const { t, i18n } = useTranslation('common')
  const [searchParams, setSearchParams] = useSearchParams()
  const [showMap, setShowMap] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [selectedId] = useState<string | undefined>()

  const filters = buildFilters(searchParams)

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useInfiniteQuery({
    queryKey: ['properties', filters, i18n.language],
    queryFn: ({ pageParam }) =>
      getProperties({ ...filters, limit: LIMIT, cursor: pageParam as string | undefined }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.cursor ?? undefined,
  })

  const properties = data?.pages.flatMap((p) => p.data) ?? []

  const onVoiceResult = useCallback(
    (text: string) => {
      const next = new URLSearchParams(searchParams)
      next.set('q', text)
      setSearchParams(next)
    },
    [searchParams, setSearchParams]
  )
  const { isListening, isSupported, start: startListening, stop: stopListening } = useVoiceSearch(onVoiceResult)

  const setFilter = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ minHeight: '100vh', background: 'var(--color-bg)' }}
    >
      {/* ── Панель поиска / фильтров ── */}
      <div
        style={{
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-surface)',
          position: 'sticky',
          top: 'var(--navbar-height)',
          zIndex: 'var(--z-sticky)' as unknown as number,
        }}
      >
        <div
          style={{
            maxWidth: 'var(--container-xl)',
            margin: '0 auto',
            padding: 'var(--space-3) var(--space-6)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
          }}
        >
          {/* Поиск */}
          <div style={{ flex: 1, position: 'relative' }}>
            <input
              type="search"
              className="input"
              placeholder={t('search.placeholder', 'Поиск по городу, объекту...')}
              value={searchParams.get('q') ?? ''}
              onChange={(e) => setFilter('q', e.target.value || null)}
              style={{ paddingRight: isSupported ? 42 : 12 }}
            />
            {isSupported && (
              <button
                onClick={isListening ? stopListening : startListening}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: isListening ? 'var(--color-accent)' : 'var(--color-text-muted)',
                  display: 'flex',
                }}
                aria-label={isListening ? t('search.stop_voice') : t('search.start_voice')}
              >
                {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
          </div>

          {/* Фильтры toggle */}
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`btn btn--outline btn--sm`}
            style={{ gap: 'var(--space-2)', display: 'flex', alignItems: 'center' }}
          >
            <SlidersHorizontal size={15} />
            {t('search.filters')}
          </button>

          {/* Map/List toggle */}
          <button
            onClick={() => setShowMap((v) => !v)}
            className="btn btn--outline btn--sm"
            style={{ gap: 'var(--space-2)', display: 'flex', alignItems: 'center' }}
          >
            {showMap ? <List size={15} /> : <Map size={15} />}
            {showMap ? t('search.list') : t('search.map')}
          </button>
        </div>

        {/* Панель фильтров */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              style={{ overflow: 'hidden', borderTop: '1px solid var(--color-border)' }}
            >
              <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: 'var(--space-4) var(--space-6)' }}>
                <PropertyFiltersPanel onClose={() => setShowFilters(false)} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Индикатор голосового ввода */}
      {isListening && (
        <div style={{
          background: 'var(--color-accent-subtle)',
          padding: 'var(--space-2) var(--space-6)',
          fontSize: 'var(--text-sm)',
          color: 'var(--color-accent)',
          textAlign: 'center',
        }}>
          {t('search.listening', 'Говорите...')}
        </div>
      )}

      {/* ── Контент ── */}
      <div style={{ display: 'flex', maxWidth: 'var(--container-xl)', margin: '0 auto' }}>
        {/* Список */}
        <main style={{ flex: 1, padding: 'var(--space-6)' }}>
          {isLoading ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 'var(--space-5)' }}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="skeleton" style={{ height: 300, borderRadius: 'var(--radius-xl)' }} />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 'var(--space-20)', color: 'var(--color-text-muted)' }}>
              <p style={{ fontSize: 'var(--text-lg)', marginBottom: 'var(--space-3)' }}>
                {t('search.no_results', 'Ничего не найдено')}
              </p>
              <button
                onClick={() => setSearchParams(new URLSearchParams())}
                className="btn btn--outline"
              >
                {t('search.clear_filters', 'Сбросить фильтры')}
              </button>
            </div>
          ) : (
            <>
              <motion.div
                variants={staggerContainer}
                initial="initial"
                animate="animate"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                  gap: 'var(--space-5)',
                }}
              >
                {properties.map((property) => (
                  <motion.div key={property.id} variants={cardVariants}>
                    <PropertyCard property={property} />
                  </motion.div>
                ))}
              </motion.div>

              {hasNextPage && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-8)' }}>
                  <button
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="btn btn--outline"
                  >
                    {isFetchingNextPage ? t('actions.loading') : t('search.load_more', 'Загрузить ещё')}
                  </button>
                </div>
              )}
            </>
          )}
        </main>

        {/* Карта */}
        {showMap && (
          <div
            style={{
              width: 420,
              flexShrink: 0,
              position: 'sticky',
              top: 'calc(var(--navbar-height) * 2 + 10px)',
              height: 'calc(100vh - var(--navbar-height) * 2)',
              padding: 'var(--space-4)',
            }}
          >
            <Suspense fallback={<div className="skeleton" style={{ height: '100%', borderRadius: 'var(--radius-lg)' }} />}>
              <PropertyMap properties={properties} selectedId={selectedId} />
            </Suspense>
          </div>
        )}
      </div>
    </motion.div>
  )
}

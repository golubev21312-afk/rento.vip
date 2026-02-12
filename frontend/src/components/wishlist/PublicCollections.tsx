import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { listPublicCollections, getCollectionItems } from '@/api/collections'
import PropertyCard from '@/components/property/PropertyCard'
import type { Collection } from '@/api/types'

function PublicCollectionRow({ coll }: { coll: Collection }) {
  const { i18n } = useTranslation()
  const [expanded, setExpanded] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ['collection-items', coll.id],
    queryFn: () => getCollectionItems(coll.id),
    enabled: expanded,
    staleTime: 60_000,
  })

  const shareUrl = `/collections/shared/${coll.share_token}`

  return (
    <div style={{
      border: '1px solid #e5e7eb',
      borderRadius: 12,
      overflow: 'hidden',
      background: '#fff',
    }}>
      {/* Шапка */}
      <div
        style={{
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          cursor: 'pointer',
        }}
        onClick={() => setExpanded((v) => !v)}
      >
        <div style={{
          width: 44, height: 44, borderRadius: 10,
          background: '#eff6ff', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          fontSize: 22, flexShrink: 0,
        }}>❤️</div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>{coll.name}</div>
          <div style={{ fontSize: 13, color: '#6b7280' }}>
            {coll.owner_name && (
              <span style={{ marginRight: 8 }}>от <strong>{coll.owner_name}</strong></span>
            )}
            · {coll.item_count ?? 0} объектов
            · <span style={{ color: '#9ca3af' }}>
              {new Date(coll.created_at).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }} onClick={(e) => e.stopPropagation()}>
          <Link
            to={shareUrl}
            style={{
              padding: '5px 12px', borderRadius: 6,
              border: '1px solid #d1d5db', background: '#fff',
              fontSize: 12, cursor: 'pointer',
              color: '#374151', textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            🔗 Открыть
          </Link>
        </div>

        <div style={{
          fontSize: 12, color: '#9ca3af',
          transition: 'transform 0.2s',
          transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
          flexShrink: 0,
        }}>▼</div>
      </div>

      {/* Объекты */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{ overflow: 'hidden', borderTop: '1px solid #f3f4f6', padding: '0 20px 20px' }}
          >
            {isLoading ? (
              <div style={{ padding: '16px 0', color: '#6b7280', fontSize: 14 }}>Загрузка...</div>
            ) : (data?.properties ?? []).length === 0 ? (
              <div style={{ padding: '20px 0', color: '#6b7280', fontSize: 14, textAlign: 'center' }}>
                Коллекция пуста
              </div>
            ) : (
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: 16,
                paddingTop: 16,
              }}>
                {(data?.properties ?? []).map((prop) => (
                  <PropertyCard key={prop.id} property={prop} />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function PublicCollections() {
  const { data, isLoading } = useQuery({
    queryKey: ['collections-public'],
    queryFn: () => listPublicCollections(),
    staleTime: 60_000,
  })

  const collections = data?.data ?? []

  if (isLoading) {
    return <div style={{ padding: 40, textAlign: 'center', color: '#6b7280' }}>Загрузка...</div>
  }

  if (collections.length === 0) {
    return (
      <div style={{ padding: '60px 0', textAlign: 'center', color: '#6b7280' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🌐</div>
        <p>Публичных коллекций пока нет</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {collections.map((coll) => (
        <PublicCollectionRow key={coll.id} coll={coll} />
      ))}
    </div>
  )
}

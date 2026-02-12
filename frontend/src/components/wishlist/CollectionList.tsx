import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { listCollections, deleteCollection, getCollectionItems } from '@/api/collections'
import { CollectionModal } from './CollectionModal'
import { useAuthStore } from '@/store/authStore'
import PropertyCard from '@/components/property/PropertyCard'
import type { Collection } from '@/api/types'

// Блок с объектами одной коллекции (загружается по клику)
function CollectionItems({ collectionId }: { collectionId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['collection-items', collectionId],
    queryFn: () => getCollectionItems(collectionId),
    staleTime: 30_000,
  })

  if (isLoading) {
    return <div style={{ padding: '16px 0', color: '#6b7280', fontSize: 14 }}>Загрузка...</div>
  }

  const props = data?.properties ?? []

  if (props.length === 0) {
    return (
      <div style={{ padding: '24px 0', textAlign: 'center', color: '#6b7280', fontSize: 14 }}>
        Коллекция пуста — добавьте объекты через ❤️ на карточке
      </div>
    )
  }

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
      gap: 16,
      paddingTop: 16,
    }}>
      {props.map((prop) => (
        <PropertyCard key={prop.id} property={prop} />
      ))}
    </div>
  )
}

export function CollectionList() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Collection | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['collections', user?.id],
    queryFn: listCollections,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCollection(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['collections', user?.id] }),
  })

  const handleShare = async (coll: Collection) => {
    const url = `${window.location.origin}/collections/shared/${coll.share_token}`
    await navigator.clipboard.writeText(url)
    setCopiedId(coll.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id))
  }

  if (isLoading) {
    return <div style={{ padding: 20, color: '#6b7280' }}>...</div>
  }

  const collections = data?.data ?? []

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>{t('wishlist.my_collections')}</h2>
        <button
          onClick={() => { setEditing(null); setModalOpen(true) }}
          style={{
            padding: '8px 16px', borderRadius: 8,
            background: '#2563eb', color: '#fff',
            border: 'none', fontSize: 14, fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          + {t('wishlist.create')}
        </button>
      </div>

      {collections.length === 0 ? (
        <p style={{ color: '#6b7280', textAlign: 'center', padding: 40 }}>
          {t('wishlist.empty')}
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <AnimatePresence>
            {collections.map((coll, idx) => {
              const isExpanded = expandedId === coll.id
              return (
                <motion.div
                  key={coll.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: idx * 0.05 } }}
                  exit={{ opacity: 0, y: -8 }}
                  style={{
                    border: '1px solid #e5e7eb',
                    borderRadius: 12,
                    overflow: 'hidden',
                    background: '#fff',
                  }}
                >
                  {/* Шапка коллекции */}
                  <div
                    style={{
                      padding: '14px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      cursor: 'pointer',
                    }}
                    onClick={() => toggleExpand(coll.id)}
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
                        {coll.item_count ?? 0} {t('wishlist.items_count', { count: coll.item_count ?? 0 })}
                        {coll.is_public && (
                          <span style={{ marginLeft: 8, color: '#2563eb' }}>• {t('wishlist.public')}</span>
                        )}
                      </div>
                    </div>

                    {/* Кнопки действий */}
                    <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                      {coll.is_public && (
                        <button
                          onClick={() => handleShare(coll)}
                          title={t('wishlist.share')}
                          style={{
                            padding: '5px 10px', borderRadius: 6,
                            border: '1px solid #d1d5db', background: '#fff',
                            fontSize: 12, cursor: 'pointer',
                            color: copiedId === coll.id ? '#10b981' : '#374151',
                          }}
                        >
                          {copiedId === coll.id ? '✓ ' + t('wishlist.link_copied') : t('wishlist.share')}
                        </button>
                      )}
                      <button
                        onClick={() => { setEditing(coll); setModalOpen(true) }}
                        title="Редактировать"
                        style={{
                          padding: '5px 10px', borderRadius: 6,
                          border: '1px solid #d1d5db', background: '#fff',
                          fontSize: 13, cursor: 'pointer',
                        }}
                      >✏️</button>
                      <button
                        onClick={() => {
                          if (confirm(t('wishlist.confirm_delete'))) {
                            deleteMutation.mutate(coll.id)
                          }
                        }}
                        title="Удалить"
                        style={{
                          padding: '5px 10px', borderRadius: 6,
                          border: '1px solid #fecaca', background: '#fff',
                          fontSize: 13, cursor: 'pointer', color: '#ef4444',
                        }}
                      >🗑️</button>
                    </div>

                    {/* Стрелка раскрытия */}
                    <div style={{
                      fontSize: 12, color: '#9ca3af',
                      transition: 'transform 0.2s',
                      transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                      flexShrink: 0,
                    }}>▼</div>
                  </div>

                  {/* Объекты коллекции */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        style={{ overflow: 'hidden', borderTop: '1px solid #f3f4f6', padding: '0 20px 20px' }}
                      >
                        <CollectionItems collectionId={coll.id} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      <CollectionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        existing={editing}
      />
    </div>
  )
}

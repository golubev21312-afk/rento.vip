import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuthStore } from '@/store/authStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listCollections,
  addItemToCollection,
  removeItemFromCollection,
  removeFromAllCollections,
  createCollection,
  checkPropertyCollections,
} from '@/api/collections'
import { useTranslation } from 'react-i18next'

interface WishlistButtonProps {
  propertyId: string
  style?: React.CSSProperties
}

export function WishlistButton({ propertyId, style }: WishlistButtonProps) {
  const { t } = useTranslation()
  const { isAuthenticated, user } = useAuthStore()
  const { addAnon, removeAnon, isAnon } = useWishlistStore()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Список коллекций пользователя
  const { data: colls } = useQuery({
    queryKey: ['collections', user?.id],
    queryFn: () => listCollections(),
    enabled: isAuthenticated,
    staleTime: 30_000,
  })

  const savedIds = colls?.saved_property_ids ?? []
  const isSavedAuth = savedIds.includes(propertyId)
  const isSaved = isAuthenticated ? isSavedAuth : isAnon(propertyId)

  // Какие коллекции содержат этот объект — загружается когда объект сохранён или попап открыт
  const { data: checkData } = useQuery({
    queryKey: ['collection-check', propertyId, user?.id],
    queryFn: () => checkPropertyCollections(propertyId),
    enabled: isAuthenticated && (isSavedAuth || open),
    staleTime: 30_000,
  })

  const collectionIds = checkData?.collection_ids ?? []

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['collections', user?.id] })
    qc.invalidateQueries({ queryKey: ['collection-check', propertyId, user?.id] })
    qc.invalidateQueries({ queryKey: ['collection-items'] })
  }

  const addMutation = useMutation({
    mutationFn: (collId: string) => addItemToCollection(collId, propertyId),
    onSuccess: invalidate,
  })

  const removeMutation = useMutation({
    mutationFn: (collId: string) => removeItemFromCollection(collId, propertyId),
    onSuccess: invalidate,
  })

  // Удаление из ВСЕХ коллекций одним запросом — не зависит от кэша checkData
  const removeAllMutation = useMutation({
    mutationFn: () => removeFromAllCollections(propertyId),
    onSuccess: invalidate,
  })

  const handleHeartClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (!isAuthenticated) {
      if (isAnon(propertyId)) removeAnon(propertyId)
      else addAnon(propertyId)
      return
    }

    if (isSaved) {
      // Уже сохранено — один запрос удаляет из всех коллекций
      removeAllMutation.mutate()
      setOpen(false)
    } else {
      // Не сохранено — открываем попап
      setOpen((v) => !v)
    }
  }

  const handleToggle = (e: React.MouseEvent, collId: string, inColl: boolean) => {
    e.preventDefault()
    e.stopPropagation()
    if (inColl) removeMutation.mutate(collId)
    else addMutation.mutate(collId)
  }

  const handleCreate = async (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!newName.trim() || creating) return
    setCreating(true)
    try {
      const res = await createCollection(newName.trim())
      await addItemToCollection(res.collection.id, propertyId)
      invalidate()
      setNewName('')
    } finally {
      setCreating(false)
    }
  }

  const collections = colls?.data ?? []

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block', ...style }}>
      {/* Кнопка-сердце */}
      <motion.button
        onClick={handleHeartClick}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        title={isSaved ? t('wishlist.removed') : t('wishlist.added')}
        style={{
          background: 'rgba(255,255,255,0.92)',
          border: 'none',
          borderRadius: '50%',
          width: 36,
          height: 36,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 1px 4px rgba(0,0,0,0.15)',
        }}
      >
        <svg width={20} height={20} viewBox="0 0 24 24"
          fill={isSaved ? '#ef4444' : 'none'}
          stroke={isSaved ? '#ef4444' : '#6b7280'}
          strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
        >
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
        </svg>
      </motion.button>

      {/* Попап */}
      <AnimatePresence>
        {open && isAuthenticated && (
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: -4 }}
            transition={{ duration: 0.14 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: 44,
              right: 0,
              background: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: 12,
              boxShadow: '0 8px 28px rgba(0,0,0,0.13)',
              minWidth: 230,
              zIndex: 1000,
              overflow: 'hidden',
            }}
          >
            {/* Заголовок */}
            <div style={{ padding: '10px 14px 6px', fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.6 }}>
              {t('wishlist.add_to')}
            </div>

            {/* Список коллекций */}
            <div style={{ maxHeight: 220, overflowY: 'auto' }}>
              {collections.length === 0 ? (
                <div style={{ padding: '8px 14px 12px', fontSize: 13, color: '#9ca3af' }}>
                  Нет коллекций — создайте первую
                </div>
              ) : collections.map((coll) => {
                const inColl = collectionIds.includes(coll.id)
                const loading = addMutation.isPending || removeMutation.isPending
                return (
                  <button
                    key={coll.id}
                    onClick={(e) => handleToggle(e, coll.id, inColl)}
                    disabled={loading}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%',
                      padding: '9px 14px',
                      border: 'none',
                      background: inColl ? '#f0fdf4' : 'none',
                      cursor: 'pointer',
                      fontSize: 14,
                      textAlign: 'left',
                      transition: 'background 0.1s',
                    }}
                    onMouseEnter={(e) => { if (!inColl) e.currentTarget.style.background = '#f9fafb' }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = inColl ? '#f0fdf4' : 'none' }}
                  >
                    {/* Чекбокс */}
                    <div style={{
                      width: 18, height: 18, borderRadius: 4,
                      border: `2px solid ${inColl ? '#10b981' : '#d1d5db'}`,
                      background: inColl ? '#10b981' : 'transparent',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0, transition: 'all 0.15s',
                    }}>
                      {inColl && <svg width={11} height={11} viewBox="0 0 12 12" fill="none">
                        <path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      </svg>}
                    </div>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {coll.name}
                    </span>
                    <span style={{ fontSize: 12, color: '#9ca3af' }}>{coll.item_count ?? 0}</span>
                  </button>
                )
              })}
            </div>

            {/* Создать новую */}
            <div style={{ borderTop: '1px solid #f3f4f6', padding: '8px 14px 12px' }}>
              <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 6, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                {t('wishlist.create')}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(e) }}
                  placeholder={t('wishlist.name_placeholder')}
                  style={{
                    flex: 1, padding: '6px 8px',
                    borderRadius: 6, border: '1px solid #d1d5db',
                    fontSize: 13, outline: 'none',
                  }}
                />
                <button
                  onClick={handleCreate}
                  disabled={creating || !newName.trim()}
                  style={{
                    padding: '6px 12px', borderRadius: 6,
                    border: 'none', background: '#2563eb',
                    color: '#fff', fontSize: 13, fontWeight: 600,
                    cursor: newName.trim() ? 'pointer' : 'not-allowed',
                    opacity: newName.trim() ? 1 : 0.5,
                  }}
                >
                  +
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

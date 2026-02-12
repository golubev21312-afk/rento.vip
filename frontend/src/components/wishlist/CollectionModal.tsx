import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createCollection, updateCollection } from '@/api/collections'
import { useAuthStore } from '@/store/authStore'
import type { Collection } from '@/api/types'

interface CollectionModalProps {
  open: boolean
  onClose: () => void
  existing?: Collection | null
}

export function CollectionModal({ open, onClose, existing }: CollectionModalProps) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { user } = useAuthStore()
  const [name, setName] = useState('')
  const [isPublic, setIsPublic] = useState(false)

  useEffect(() => {
    if (existing) {
      setName(existing.name)
      setIsPublic(existing.is_public)
    } else {
      setName('')
      setIsPublic(false)
    }
  }, [existing, open])

  const createMutation = useMutation({
    mutationFn: () => createCollection(name.trim(), isPublic),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['collections', user?.id] })
      onClose()
    },
  })

  const updateMutation = useMutation({
    mutationFn: () => updateCollection(existing!.id, name.trim(), isPublic),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['collections', user?.id] })
      onClose()
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    if (existing) {
      updateMutation.mutate()
    } else {
      createMutation.mutate()
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{
              position: 'fixed', inset: 0,
              background: 'rgba(0,0,0,0.4)', zIndex: 1000,
            }}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            style={{
              position: 'fixed',
              top: '50%', left: '50%',
              transform: 'translate(-50%, -50%)',
              background: '#fff',
              borderRadius: 16,
              padding: 24,
              width: '100%',
              maxWidth: 400,
              zIndex: 1001,
              boxShadow: '0 20px 60px rgba(0,0,0,0.15)',
            }}
          >
            <h3 style={{ margin: '0 0 20px', fontSize: 18, fontWeight: 600 }}>
              {existing ? t('wishlist.save') : t('wishlist.create')}
            </h3>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                  {t('wishlist.name_label')}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('wishlist.name_placeholder')}
                  autoFocus
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid #d1d5db',
                    fontSize: 14,
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  style={{ width: 16, height: 16 }}
                />
                <span style={{ fontSize: 14 }}>{t('wishlist.public')}</span>
              </label>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    padding: '8px 20px', borderRadius: 8,
                    border: '1px solid #d1d5db', background: '#fff',
                    fontSize: 14, cursor: 'pointer',
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isPending || !name.trim()}
                  style={{
                    padding: '8px 20px', borderRadius: 8,
                    background: isPending ? '#9ca3af' : '#2563eb',
                    color: '#fff', border: 'none',
                    fontSize: 14, fontWeight: 600,
                    cursor: isPending ? 'not-allowed' : 'pointer',
                  }}
                >
                  {t('wishlist.save')}
                </button>
              </div>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

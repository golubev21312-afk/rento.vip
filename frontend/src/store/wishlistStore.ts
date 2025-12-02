import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { addItemToCollection, createCollection, listCollections } from '@/api/collections'

interface WishlistState {
  // Анонимный список (для неавторизованных)
  anonItems: string[]
  // Добавить/убрать анонимно
  addAnon: (propertyId: string) => void
  removeAnon: (propertyId: string) => void
  isAnon: (propertyId: string) => boolean
  // После входа — слить анон-список с дефолтной коллекцией
  mergeAnon: () => Promise<void>
  clearAnon: () => void
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      anonItems: [],

      addAnon: (propertyId) =>
        set((state) => ({
          anonItems: state.anonItems.includes(propertyId)
            ? state.anonItems
            : [...state.anonItems, propertyId],
        })),

      removeAnon: (propertyId) =>
        set((state) => ({
          anonItems: state.anonItems.filter((id) => id !== propertyId),
        })),

      isAnon: (propertyId) => get().anonItems.includes(propertyId),

      mergeAnon: async () => {
        const items = get().anonItems
        if (items.length === 0) return

        try {
          // Найти или создать коллекцию "Избранное"
          const { data: collections } = await listCollections()
          let defaultColl = collections.find((c) => c.name === 'Избранное')

          if (!defaultColl) {
            const res = await createCollection('Избранное', false)
            defaultColl = res.collection
          }

          // Добавляем все анонимные элементы
          for (const propId of items) {
            try {
              await addItemToCollection(defaultColl.id, propId)
            } catch {
              // Игнорируем дубли
            }
          }

          // Очищаем анонимный список
          set({ anonItems: [] })
        } catch {
          // Ошибка при merge — не критично, оставляем анон-список
        }
      },

      clearAnon: () => set({ anonItems: [] }),
    }),
    {
      name: 'rentfolio-wishlist',
      partialize: (state) => ({ anonItems: state.anonItems }),
    }
  )
)

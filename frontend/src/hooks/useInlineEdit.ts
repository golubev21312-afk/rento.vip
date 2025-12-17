// useInlineEdit — хук для inline-редактирования полей объекта с optimistic update

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { patchProperty } from '@/api/properties'
import { useUIStore } from '@/store/uiStore'
import type { Property } from '@/api/types'

// Хранилище toast — добавим в uiStore через прямой вызов, используем простой alert fallback
function showToast(message: string) {
  // В Фазе 05 будет полноценный Toast. Пока — console.error для rollback-уведомлений.
  console.error('[Toast]', message)
}

interface UseInlineEditResult {
  onSave: (field: string, value: string | number | boolean) => Promise<void>
  isSaving: boolean
}

/**
 * useInlineEdit — оборачивает PATCH /api/properties/:id в useMutation.
 * Оптимистичное обновление кэша + rollback при ошибке.
 */
export function useInlineEdit(propertyId: string, slug: string): UseInlineEditResult {
  const queryClient = useQueryClient()
  // uiStore используется для locale (не для toast — toast добавим в Фазе 05)
  void useUIStore

  const mutation = useMutation({
    mutationFn: ({ field, value }: { field: string; value: string | number | boolean }) =>
      patchProperty(propertyId, { [field]: value } as Partial<Property>),

    onMutate: async ({ field, value }) => {
      // Отмена pending запросов для этого ключа
      await queryClient.cancelQueries({ queryKey: ['property', slug] })

      // Сохраняем предыдущее значение для rollback
      const previous = queryClient.getQueryData<Property>(['property', slug])

      // Оптимистичное обновление
      if (previous) {
        queryClient.setQueryData<Property>(['property', slug], {
          ...previous,
          [field]: value,
          updated_at: new Date().toISOString(),
        })
      }

      return { previous }
    },

    onError: (_err, _vars, context) => {
      // Rollback к предыдущему значению
      if (context?.previous) {
        queryClient.setQueryData(['property', slug], context.previous)
      }
      showToast('Ошибка сохранения изменений')
    },

    onSuccess: (updatedProp) => {
      // Обновляем кэш реальными данными с сервера
      queryClient.setQueryData(['property', slug], updatedProp)
    },

    onSettled: () => {
      // Инвалидируем список объектов и текущий объект
      void queryClient.invalidateQueries({ queryKey: ['properties'] })
      void queryClient.invalidateQueries({ queryKey: ['my-properties'] })
    },
  })

  return {
    onSave: async (field, value) => {
      await mutation.mutateAsync({ field, value })
    },
    isSaving: mutation.isPending,
  }
}

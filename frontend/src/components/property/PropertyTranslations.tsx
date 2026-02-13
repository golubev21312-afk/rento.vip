// PropertyTranslations — форма для хозяина: добавление переводов title/description на EN/DE

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { Languages, Check } from 'lucide-react'
import { getPropertyBySlug, setPropertyTranslation } from '@/api/properties'
import type { PropertyTranslation } from '@/api/types'

interface Props {
  propertyId: string
  slug: string
}

const LANGS = [
  { code: 'en', label: 'EN 🇬🇧' },
  { code: 'de', label: 'DE 🇩🇪' },
]

interface FormData {
  title: string
  description: string
}

const tabVariants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2 } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15 } },
}

export default function PropertyTranslations({ propertyId, slug }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [activeLang, setActiveLang] = useState<string>('en')

  // Получаем актуальные переводы из кэша property
  const { data: property } = useQuery({
    queryKey: ['property', slug],
    queryFn: () => getPropertyBySlug(slug),
    staleTime: 30_000,
  })

  const currentTranslations = property?.translations ?? {}
  const currentLangData: PropertyTranslation | undefined = currentTranslations[activeLang]

  const { register, handleSubmit, reset, formState: { isDirty } } = useForm<FormData>({
    values: {
      title: currentLangData?.title ?? '',
      description: currentLangData?.description ?? '',
    },
  })

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      setPropertyTranslation(propertyId, activeLang, data.title, data.description),
    onSuccess: (_data, formData) => {
      // Обновляем кэш локально (optimistic update)
      queryClient.setQueryData(['property', slug], (old: typeof property) => {
        if (!old) return old
        return {
          ...old,
          translations: {
            ...old.translations,
            [activeLang]: { title: formData.title, description: formData.description },
          },
        }
      })
      reset({ title: formData.title, description: formData.description })
    },
  })

  const onSubmit = (data: FormData) => mutation.mutate(data)

  const handleTabChange = (lang: string) => {
    setActiveLang(lang)
    // reset будет обновлён через values (react-hook-form)
  }

  return (
    <section className="property-detail__section property-translations">
      <h2 className="property-detail__section-title">
        <Languages size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
        {t('translations.title', 'Переводы')}
      </h2>
      <p className="property-translations__hint">
        {t('translations.hint', 'Переведите название и описание, чтобы гости видели контент на своём языке')}
      </p>

      {/* Вкладки языков */}
      <div className="property-translations__tabs">
        {LANGS.map((l) => {
          const hasTranslation = !!(currentTranslations[l.code]?.title)
          return (
            <button
              key={l.code}
              type="button"
              className={`property-translations__tab${activeLang === l.code ? ' property-translations__tab--active' : ''}`}
              onClick={() => handleTabChange(l.code)}
            >
              {l.label}
              {hasTranslation && <Check size={12} className="property-translations__check" />}
            </button>
          )
        })}
      </div>

      {/* Форма */}
      <AnimatePresence mode="wait">
        <motion.form
          key={activeLang}
          variants={tabVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          className="property-translations__form"
        >
          <div className="form-group">
            <label className="form-label">
              {t('translations.field_title', 'Название')} ({activeLang.toUpperCase()})
            </label>
            <input
              {...register('title')}
              className="form-input"
              placeholder={t('translations.title_placeholder', 'Название объекта на {{lang}}', { lang: activeLang.toUpperCase() })}
              maxLength={200}
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              {t('translations.field_description', 'Описание')} ({activeLang.toUpperCase()})
            </label>
            <textarea
              {...register('description')}
              className="form-input form-textarea"
              rows={5}
              placeholder={t('translations.description_placeholder', 'Описание объекта на {{lang}}', { lang: activeLang.toUpperCase() })}
            />
          </div>

          <div className="property-translations__actions">
            <button
              type="submit"
              className="btn btn--primary btn--sm"
              disabled={mutation.isPending || !isDirty}
            >
              {mutation.isPending
                ? t('actions.loading', 'Загрузка...')
                : t('translations.save', 'Сохранить перевод')}
            </button>
            {mutation.isSuccess && !isDirty && (
              <span className="property-translations__saved">
                <Check size={14} /> {t('translations.saved', 'Сохранено')}
              </span>
            )}
          </div>
        </motion.form>
      </AnimatePresence>
    </section>
  )
}

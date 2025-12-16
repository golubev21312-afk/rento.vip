// PropertyFilters — сайдбар с URL-driven фильтрами каталога

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { X, SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PropertyType } from '@/api/types'
import { VoiceSearchButton } from '@/components/ui/VoiceSearchButton'

interface PropertyFiltersProps {
  onClose?: () => void
}

export default function PropertyFilters({ onClose }: PropertyFiltersProps) {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()

  const PROPERTY_TYPES: { value: PropertyType; label: string }[] = useMemo(
    () => [
      { value: 'apartment', label: t('property_types.apartment') },
      { value: 'villa', label: t('property_types.villa') },
      { value: 'hotel', label: t('property_types.hotel') },
      { value: 'cottage', label: t('property_types.cottage') },
      { value: 'hostel', label: t('property_types.hostel') },
      { value: 'office', label: t('property_types.office') },
    ],
    [t],
  )

  // Текущие значения из URL
  const city = searchParams.get('city') ?? ''
  const type = searchParams.get('type') ?? ''
  const priceMin = searchParams.get('price_min') ?? ''
  const priceMax = searchParams.get('price_max') ?? ''
  const capacity = searchParams.get('capacity') ?? ''
  const instantBook = searchParams.get('instant_book') === 'true'
  const verified = searchParams.get('verified') === 'true'

  // Debounce таймер для text inputs
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const updateParam = useCallback(
    (key: string, value: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value) {
            next.set(key, value)
          } else {
            next.delete(key)
          }
          // Сбрасываем cursor при смене фильтра
          next.delete('cursor')
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const handleDebouncedChange = useCallback(
    (key: string, value: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        updateParam(key, value)
      }, 300)
    },
    [updateParam],
  )

  // Cleanup таймера
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const handleReset = useCallback(() => {
    setSearchParams({}, { replace: true })
  }, [setSearchParams])

  const hasFilters = city || type || priceMin || priceMax || capacity || instantBook || verified

  return (
    <aside className="property-filters">
      <div className="property-filters__header">
        <span className="property-filters__title">
          <SlidersHorizontal size={18} />
          {t('filters.title')}
        </span>
        {onClose && (
          <button className="property-filters__close btn-icon" onClick={onClose} aria-label={t('filters.close')}>
            <X size={20} />
          </button>
        )}
      </div>

      <div className="property-filters__body">
        {/* Поиск с голосовым вводом */}
        <div className="filter-group">
          <label className="filter-label">{t('filters.search')}</label>
          <div style={{ display: 'flex', gap: '0.375rem', alignItems: 'center' }}>
            <input
              type="text"
              className="input"
              placeholder={t('filters.search_placeholder')}
              defaultValue={searchParams.get('q') ?? ''}
              onChange={(e) => handleDebouncedChange('q', e.target.value)}
              style={{ flex: 1 }}
            />
            <VoiceSearchButton
              onResult={(transcript) => handleDebouncedChange('q', transcript)}
            />
          </div>
        </div>

        {/* Город */}
        <div className="filter-group">
          <label className="filter-label" htmlFor="filter-city">{t('filters.city')}</label>
          <input
            id="filter-city"
            type="text"
            className="input"
            placeholder={t('filters.city_placeholder')}
            defaultValue={city}
            onChange={(e) => handleDebouncedChange('city', e.target.value)}
          />
        </div>

        {/* Тип объекта */}
        <div className="filter-group">
          <label className="filter-label" htmlFor="filter-type">{t('filters.type')}</label>
          <select
            id="filter-type"
            className="input"
            value={type}
            onChange={(e) => updateParam('type', e.target.value)}
          >
            <option value="">{t('filters.all_types')}</option>
            {PROPERTY_TYPES.map((pt) => (
              <option key={pt.value} value={pt.value}>
                {pt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Цена */}
        <div className="filter-group">
          <label className="filter-label">{t('filters.price')}</label>
          <div className="filter-range">
            <input
              type="number"
              className="input"
              placeholder={t('filters.price_from')}
              min={0}
              defaultValue={priceMin}
              onChange={(e) => handleDebouncedChange('price_min', e.target.value)}
            />
            <span className="filter-range__sep">—</span>
            <input
              type="number"
              className="input"
              placeholder={t('filters.price_to')}
              min={0}
              defaultValue={priceMax}
              onChange={(e) => handleDebouncedChange('price_max', e.target.value)}
            />
          </div>
        </div>

        {/* Вместимость */}
        <div className="filter-group">
          <label className="filter-label" htmlFor="filter-capacity">{t('filters.capacity')}</label>
          <input
            id="filter-capacity"
            type="number"
            className="input"
            placeholder="1"
            min={1}
            defaultValue={capacity}
            onChange={(e) => handleDebouncedChange('capacity', e.target.value)}
          />
        </div>

        {/* Checkboxes */}
        <div className="filter-group">
          <label className="filter-checkbox">
            <input
              type="checkbox"
              checked={instantBook}
              onChange={(e) => updateParam('instant_book', e.target.checked ? 'true' : '')}
            />
            <span>{t('filters.instant_book')}</span>
          </label>
        </div>

        <div className="filter-group">
          <label className="filter-checkbox">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => updateParam('verified', e.target.checked ? 'true' : '')}
            />
            <span>{t('filters.verified_only')}</span>
          </label>
        </div>

        {/* Сброс */}
        {hasFilters && (
          <button className="btn btn--ghost btn--sm property-filters__reset" onClick={handleReset}>
            <X size={14} />
            {t('filters.reset')}
          </button>
        )}
      </div>
    </aside>
  )
}

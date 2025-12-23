// MyProperties — панель управления объектами хозяина

import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, ExternalLink, Eye, EyeOff, MapPin, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  pageVariants,
  staggerContainer,
  cardVariants,
  modalVariants,
  backdropVariants,
} from '@/animations/variants'
import { getMyProperties, createProperty, patchProperty, archiveProperty, unarchiveProperty, listArchivedProperties } from '@/api/properties'
import type { Property } from '@/api/types'
import Skeleton from '@/components/ui/Skeleton'

// ── Строка объекта ───────────────────────────────────────────────────────

interface PropertyRowProps {
  property: Property
  onToggleStatus: (id: string, status: 'active' | 'inactive') => void
  onArchive?: (id: string) => void
  onUnarchive?: (id: string) => void
  archived?: boolean
}

function PropertyRow({ property, onToggleStatus, onArchive, onUnarchive, archived }: PropertyRowProps) {
  const { t } = useTranslation()
  const coverPhoto = property.photos?.find((p) => p.is_cover) ?? property.photos?.[0]

  return (
    <motion.div className="my-prop-row" variants={cardVariants} layout>
      <div className="my-prop-row__img-wrap">
        {coverPhoto ? (
          <img
            src={coverPhoto.thumbnail_url || coverPhoto.url}
            alt={property.title}
            className="my-prop-row__img"
            loading="lazy"
            onLoad={(e) => e.currentTarget.classList.add('loaded')}
          />
        ) : (
          <div className="my-prop-row__img my-prop-row__img--placeholder" />
        )}
      </div>

      <div className="my-prop-row__info">
        <h3 className="my-prop-row__title">{property.title}</h3>
        <span className="my-prop-row__meta">
          {property.city} · {formatPrice(property.price_per_night, property.currency)} {t('property.per_night')}
        </span>
        {!archived && (
          <span className={`badge ${property.status === 'active' ? 'badge--active' : 'badge--inactive'}`}>
            {property.status === 'active' ? t('my_properties.active') : t('my_properties.inactive')}
          </span>
        )}
      </div>

      <div className="my-prop-row__actions">
        {!archived && (
          <>
            <Link
              to={`/properties/${property.slug}`}
              className="btn-icon"
              title={t('my_properties.open')}
              target="_blank"
              rel="noopener"
            >
              <ExternalLink size={16} />
            </Link>
            <button
              className="btn-icon"
              title={property.status === 'active' ? t('my_properties.hide') : t('my_properties.publish')}
              onClick={() =>
                onToggleStatus(property.id, property.status === 'active' ? 'inactive' : 'active')
              }
            >
              {property.status === 'active' ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            {onArchive && (
              <button
                className="btn-icon"
                title={t('archive.archive_btn')}
                onClick={() => onArchive(property.id)}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                📦
              </button>
            )}
          </>
        )}
        {archived && onUnarchive && (
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => onUnarchive(property.id)}
          >
            {t('archive.unarchive_btn')}
          </button>
        )}
      </div>
    </motion.div>
  )
}

// ── Modal создания объекта ───────────────────────────────────────────────

interface CreateModalProps {
  onClose: () => void
}

async function geocode(city: string, address: string, country: string): Promise<{ lat: number; lng: number } | null> {
  const q = [address, city, country].filter(Boolean).join(', ')
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1`
  const res = await fetch(url, { headers: { 'Accept-Language': 'ru' } })
  const data = await res.json() as { lat: string; lon: string }[]
  if (!data.length) return null
  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
}

function CreateModal({ onClose }: CreateModalProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)

  const createSchema = useMemo(
    () =>
      z.object({
        type: z.enum(['apartment', 'villa', 'hotel', 'cottage', 'hostel', 'office']),
        title: z.string().min(3, t('my_properties.validation_min3')).max(255),
        price_per_night: z
          .number({ invalid_type_error: t('my_properties.validation_price') })
          .positive(t('my_properties.validation_price_positive')),
        currency: z.string().length(3).default('USD'),
        city: z.string().min(1, t('my_properties.validation_city')),
        address: z.string().min(1, t('my_properties.validation_address')),
        country: z.string().min(1, t('my_properties.validation_country')),
        lat: z.number({ invalid_type_error: t('my_properties.validation_lat') }),
        lng: z.number({ invalid_type_error: t('my_properties.validation_lng') }),
        capacity: z.number().int().positive().default(1),
        bedrooms: z.number().int().positive().default(1),
        bathrooms: z.number().int().positive().default(1),
      }),
    [t],
  )

  type CreateFormData = z.infer<typeof createSchema>

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateFormData>({
    resolver: zodResolver(createSchema),
    defaultValues: { currency: 'USD', capacity: 1, bedrooms: 1, bathrooms: 1 },
  })

  const city = watch('city')
  const address = watch('address')
  const country = watch('country')

  const handleGeocode = async () => {
    if (!city && !address) {
      setGeoError(t('my_properties.geo_error_empty'))
      return
    }
    setGeoLoading(true)
    setGeoError(null)
    try {
      const result = await geocode(city ?? '', address ?? '', country ?? '')
      if (!result) {
        setGeoError(t('my_properties.geo_error_not_found'))
        return
      }
      setValue('lat', result.lat, { shouldValidate: true })
      setValue('lng', result.lng, { shouldValidate: true })
    } catch {
      setGeoError(t('my_properties.geo_error_network'))
    } finally {
      setGeoLoading(false)
    }
  }

  const onSubmit = async (data: CreateFormData) => {
    await createProperty(data)
    await queryClient.invalidateQueries({ queryKey: ['my-properties'] })
    onClose()
  }

  return (
    <motion.div
      className="modal-backdrop"
      variants={backdropVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={onClose}
    >
      <motion.div
        className="modal"
        variants={modalVariants}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal
        aria-label={t('my_properties.create_title')}
      >
        <div className="modal__header">
          <h2 className="modal__title">{t('my_properties.create_title')}</h2>
        </div>

        <form className="modal__body" onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
          <div className="form-group">
            <label className="form-label">{t('my_properties.type_label')} *</label>
            <select className="input" {...register('type')}>
              <option value="apartment">{t('property_types.apartment')}</option>
              <option value="villa">{t('property_types.villa')}</option>
              <option value="hotel">{t('property_types.hotel')}</option>
              <option value="cottage">{t('property_types.cottage')}</option>
              <option value="hostel">{t('property_types.hostel')}</option>
              <option value="office">{t('property_types.office')}</option>
            </select>
            {errors.type && <span className="form-error">{errors.type.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">{t('my_properties.name_label')} *</label>
            <input
              className="input"
              {...register('title')}
              placeholder={t('my_properties.name_placeholder')}
            />
            {errors.title && <span className="form-error">{errors.title.message}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">{t('my_properties.price_label')} *</label>
              <input
                className="input"
                type="number"
                step="0.01"
                {...register('price_per_night', { valueAsNumber: true })}
                placeholder="3500"
              />
              {errors.price_per_night && (
                <span className="form-error">{errors.price_per_night.message}</span>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">{t('my_properties.currency_label')}</label>
              <select className="input" {...register('currency')}>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="RUB">RUB</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">{t('my_properties.city_label')} *</label>
            <input className="input" {...register('city')} placeholder="Москва" />
            {errors.city && <span className="form-error">{errors.city.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">{t('my_properties.address_label')} *</label>
            <input className="input" {...register('address')} placeholder="ул. Тверская, 1" />
            {errors.address && <span className="form-error">{errors.address.message}</span>}
          </div>

          <div className="form-group">
            <label className="form-label">{t('my_properties.country_label')} *</label>
            <input className="input" {...register('country')} placeholder="Россия" />
            {errors.country && <span className="form-error">{errors.country.message}</span>}
          </div>

          <div className="form-group">
            <div className="form-label-row">
              <label className="form-label">{t('my_properties.coords_label')} *</label>
              <button
                type="button"
                className="btn btn--ghost btn--sm geocode-btn"
                onClick={() => void handleGeocode()}
                disabled={geoLoading || (!city && !address)}
                title={t('my_properties.geocode_btn')}
              >
                {geoLoading
                  ? <Loader2 size={14} className="spin" />
                  : <MapPin size={14} />}
                {geoLoading ? t('my_properties.geocode_searching') : t('my_properties.geocode_btn')}
              </button>
            </div>
            {geoError && <span className="form-error">{geoError}</span>}
            <div className="form-row" style={{ marginTop: 'var(--space-2)' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <input
                  className="input"
                  type="number"
                  step="any"
                  {...register('lat', { valueAsNumber: true })}
                  placeholder="55.7558"
                />
                {errors.lat && <span className="form-error">{errors.lat.message}</span>}
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <input
                  className="input"
                  type="number"
                  step="any"
                  {...register('lng', { valueAsNumber: true })}
                  placeholder="37.6173"
                />
                {errors.lng && <span className="form-error">{errors.lng.message}</span>}
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">{t('my_properties.guests_label')}</label>
              <input
                className="input"
                type="number"
                min={1}
                {...register('capacity', { valueAsNumber: true })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">{t('my_properties.bedrooms_label')}</label>
              <input
                className="input"
                type="number"
                min={1}
                {...register('bedrooms', { valueAsNumber: true })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">{t('my_properties.bathrooms_label')}</label>
              <input
                className="input"
                type="number"
                min={1}
                {...register('bathrooms', { valueAsNumber: true })}
              />
            </div>
          </div>

          <div className="modal__footer">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              {t('actions.cancel')}
            </button>
            <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
              {isSubmitting ? t('my_properties.creating') : t('my_properties.create_btn')}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}

// ── Главная страница ─────────────────────────────────────────────────────

export default function MyProperties() {
  const { t } = useTranslation()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [activeTab, setActiveTab] = useState<'active' | 'archive'>('active')
  const queryClient = useQueryClient()

  const { data: properties, status } = useQuery({
    queryKey: ['my-properties'],
    queryFn: getMyProperties,
    enabled: activeTab === 'active',
  })

  const { data: archivedProperties, status: archivedStatus } = useQuery({
    queryKey: ['my-properties-archived'],
    queryFn: listArchivedProperties,
    enabled: activeTab === 'archive',
  })

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, newStatus }: { id: string; newStatus: 'active' | 'inactive' }) =>
      patchProperty(id, { status: newStatus }),
    onSuccess: (updated) => {
      queryClient.setQueryData<Property[]>(['my-properties'], (old) =>
        old ? old.map((p) => (p.id === updated.id ? updated : p)) : old,
      )
    },
  })

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveProperty(id),
    onSuccess: (_, id) => {
      queryClient.setQueryData<Property[]>(['my-properties'], (old) =>
        old ? old.filter((p) => p.id !== id) : old,
      )
    },
  })

  const unarchiveMutation = useMutation({
    mutationFn: (id: string) => unarchiveProperty(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-properties'] })
      void queryClient.invalidateQueries({ queryKey: ['my-properties-archived'] })
    },
  })

  const isLoading = activeTab === 'active' ? status === 'pending' : archivedStatus === 'pending'
  const displayList: Property[] = activeTab === 'active' ? (properties ?? []) : (archivedProperties?.data ?? [])

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div className="container" style={{ padding: '40px 24px' }}>
        <div className="page-header">
          <h1 className="page-title">{t('my_properties.title')}</h1>
          <button className="btn btn--primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={16} />
            {t('my_properties.add')}
          </button>
        </div>

        {/* Вкладки */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-5)' }}>
          {(['active', 'archive'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '6px 16px',
                borderRadius: 'var(--radius-full)',
                border: '1px solid',
                borderColor: activeTab === tab ? 'var(--color-accent)' : 'var(--color-border)',
                background: activeTab === tab ? 'var(--color-accent)' : 'none',
                color: activeTab === tab ? '#fff' : 'var(--color-text-secondary)',
                fontSize: 'var(--text-sm)',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              {tab === 'active' ? t('my_properties.title') : t('archive.title')}
            </button>
          ))}
        </div>

        {isLoading ? (
          <motion.div
            className="my-props-list"
            variants={staggerContainer}
            initial="initial"
            animate="animate"
          >
            {Array.from({ length: 3 }).map((_, i) => (
              <motion.div key={i} variants={cardVariants} className="my-prop-row">
                <Skeleton width="80px" height="60px" />
                <div style={{ flex: 1, padding: '0 12px' }}>
                  <Skeleton height="18px" width="60%" className="mb-2" />
                  <Skeleton height="14px" width="40%" />
                </div>
              </motion.div>
            ))}
          </motion.div>
        ) : displayList.length === 0 ? (
          <div className="empty-state">
            {activeTab === 'active' ? (
              <>
                <p>{t('my_properties.empty')}</p>
                <button className="btn btn--primary" onClick={() => setShowCreateModal(true)}>
                  {t('my_properties.add_first')}
                </button>
              </>
            ) : (
              <p>{t('archive.empty')}</p>
            )}
          </div>
        ) : (
          <motion.div
            className="my-props-list"
            variants={staggerContainer}
            initial="initial"
            animate="animate"
          >
            {displayList.map((prop) => (
              <PropertyRow
                key={prop.id}
                property={prop}
                archived={activeTab === 'archive'}
                onToggleStatus={(id, s) => toggleStatusMutation.mutate({ id, newStatus: s })}
                onArchive={activeTab === 'active' ? (id) => archiveMutation.mutate(id) : undefined}
                onUnarchive={activeTab === 'archive' ? (id) => unarchiveMutation.mutate(id) : undefined}
              />
            ))}
          </motion.div>
        )}
      </div>

      {/* Modal создания */}
      <AnimatePresence>
        {showCreateModal && (
          <CreateModal onClose={() => setShowCreateModal(false)} />
        )}
      </AnimatePresence>
    </motion.main>
  )
}

function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(price)
}

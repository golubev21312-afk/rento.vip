// PropertyDetail — Этап 5: CountryHero + masonry галерея + sticky BookingWidget
// Японский минимализм: Cormorant Garamond + DM Sans + изумруд

import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Users, BedDouble, Bath, AreaChart, MapPin,
  Zap, BadgeCheck, Star, Loader2, ArrowLeft,
} from 'lucide-react'
import { pageVariants } from '@/animations/variants'
import {
  getPropertyBySlug, uploadPhotos, reorderPhotos,
  deletePhoto, uploadVerificationDoc,
} from '@/api/properties'
import { listPropertyReviews } from '@/api/reviews'
import { useAuthStore } from '@/store/authStore'
import { useInlineEdit } from '@/hooks/useInlineEdit'
import { useCurrencyStore } from '@/store/currencyStore'
import PropertyGallery from '@/components/property/PropertyGallery'
import InlineEditor from '@/components/property/InlineEditor'
import { ReviewCard } from '@/components/property/ReviewCard'
import Skeleton from '@/components/ui/Skeleton'
import { getCountryBackground } from '@/data/countryBackgrounds'
import type { PropertyPhoto } from '@/api/types'
import { lazy, Suspense } from 'react'
import { PromoCodesManager } from '@/components/pricing/PromoCodesManager'

const PropertyMap = lazy(() => import('@/components/property/PropertyMap'))
const VirtualTourSection = lazy(() => import('@/components/property/VirtualTour'))
const ICalSyncSection = lazy(() => import('@/components/property/ICalSync'))
const PricingRulesSection = lazy(
  () => import('@/components/pricing/PricingRulesEditor').then((m) => ({ default: m.PricingRulesEditor }))
)
const PropertyTranslationsSection = lazy(() => import('@/components/property/PropertyTranslations'))
const BookingForm = lazy(() => import('@/components/booking/BookingForm'))

async function geocodeAddress(
  city: string, address: string, country: string
): Promise<{ lat: number; lng: number } | null> {
  const q = [address, city, country].filter(Boolean).join(', ')
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1`,
    { headers: { 'Accept-Language': 'ru' } },
  )
  const data = await res.json() as { lat: string; lon: string }[]
  if (!data.length) return null
  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) }
}

export default function PropertyDetail() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  const CANCELLATION_OPTIONS = useMemo(() => [
    { value: 'flexible',  label: t('cancellation.flexible') },
    { value: 'moderate',  label: t('cancellation.moderate') },
    { value: 'strict',    label: t('cancellation.strict') },
  ], [t])

  const PROPERTY_TYPE_OPTIONS = useMemo(() => [
    { value: 'apartment', label: t('property_types.apartment') },
    { value: 'villa',     label: t('property_types.villa') },
    { value: 'hotel',     label: t('property_types.hotel') },
    { value: 'cottage',   label: t('property_types.cottage') },
    { value: 'hostel',    label: t('property_types.hostel') },
    { value: 'office',    label: t('property_types.office') },
  ], [t])

  const { data: property, status } = useQuery({
    queryKey: ['property', slug],
    queryFn: () => getPropertyBySlug(slug!),
    enabled: !!slug,
  })

  const isOwner = !!(user && property && user.id === property.host_id)
  const { onSave, isSaving } = useInlineEdit(property?.id ?? '', slug ?? '')
  void isSaving

  const { convert, userCurrency } = useCurrencyStore()
  const displayPrice = property ? convert(property.price_per_night, property.currency) : 0

  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [verificationUploading, setVerificationUploading] = useState(false)

  const {
    data: reviewsData,
    fetchNextPage: fetchMoreReviews,
    hasNextPage: hasMoreReviews,
    isFetchingNextPage: loadingMoreReviews,
  } = useInfiniteQuery({
    queryKey: ['reviews', property?.id],
    queryFn: ({ pageParam }) => listPropertyReviews(property!.id, pageParam as string | undefined, 5),
    getNextPageParam: (last) => last.cursor ?? undefined,
    initialPageParam: undefined as string | undefined,
    enabled: !!property?.id,
  })
  const reviews = reviewsData?.pages.flatMap((p) => p.data) ?? []

  const handleUploadVerificationDoc = async (file: File) => {
    if (!property) return
    setVerificationUploading(true)
    try {
      await uploadVerificationDoc(property.id, file)
      await queryClient.invalidateQueries({ queryKey: ['property', slug] })
    } finally { setVerificationUploading(false) }
  }

  const handleGeocode = async () => {
    if (!property) return
    setGeoLoading(true); setGeoError(null)
    try {
      const result = await geocodeAddress(property.city, property.address ?? '', property.country ?? '')
      if (!result) { setGeoError(t('my_properties.geo_error_not_found')); return }
      await onSave('lat', result.lat)
      await onSave('lng', result.lng)
    } catch { setGeoError(t('my_properties.geo_error_network')) }
    finally { setGeoLoading(false) }
  }

  const handleUpload = async (files: File[]) => {
    if (!property) return
    const newPhotos = await uploadPhotos(property.id, files)
    queryClient.setQueryData(['property', slug], {
      ...property, photos: [...(property.photos ?? []), ...newPhotos],
    })
    void queryClient.invalidateQueries({ queryKey: ['property', slug] })
  }

  const handleReorder = async (ordered: PropertyPhoto[]) => {
    if (!property) return
    await reorderPhotos(property.id, ordered.map((p, i) => ({ id: p.id, sort_order: i })))
    queryClient.setQueryData(['property', slug], { ...property, photos: ordered })
  }

  const handleDeletePhoto = async (photoId: string) => {
    if (!property) return
    await deletePhoto(property.id, photoId)
    queryClient.setQueryData(['property', slug], {
      ...property, photos: (property.photos ?? []).filter((p) => p.id !== photoId),
    })
  }

  const handleSetCover = async (photoId: string) => {
    if (!property) return
    await onSave('cover_photo_id', photoId)
    queryClient.setQueryData(['property', slug], {
      ...property, photos: (property.photos ?? []).map((p) => ({ ...p, is_cover: p.id === photoId })),
    })
  }

  // ── Loading ──────────────────────────────────────────────────────────────

  if (status === 'pending') {
    return (
      <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div className="skeleton" style={{ height: '55vh' }} />
        <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: 'var(--space-8) var(--space-6)' }}>
          <Skeleton height="36px" width="55%" style={{ marginBottom: 'var(--space-4)' }} />
          <Skeleton height="20px" width="35%" />
        </div>
      </motion.div>
    )
  }

  if (status === 'error' || !property) {
    return (
      <motion.div
        variants={pageVariants} initial="initial" animate="animate" exit="exit"
        style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-4)', fontSize: 'var(--text-lg)' }}>
            {t('property_detail.not_found', 'Объект не найден')}
          </p>
          <button className="btn btn--outline" onClick={() => navigate(-1)}>
            {t('property_detail.back', 'Назад')}
          </button>
        </div>
      </motion.div>
    )
  }

  const bgUrl = getCountryBackground(property.country, property.city)
  const priceFormatted = new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: userCurrency, maximumFractionDigits: 0,
  }).format(displayPrice)

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <motion.div variants={pageVariants} initial="initial" animate="animate" exit="exit">
      {/* JSON-LD SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org', '@type': 'LodgingBusiness',
            name: property.title, description: property.description,
            url: window.location.href, image: property.photos?.[0]?.url,
            address: {
              '@type': 'PostalAddress',
              addressLocality: property.city, addressCountry: property.country,
              streetAddress: property.address,
            },
            geo: property.lat && property.lng
              ? { '@type': 'GeoCoordinates', latitude: property.lat, longitude: property.lng }
              : undefined,
            priceRange: `${property.price_per_night} ${property.currency}/ночь`,
            aggregateRating: property.rating && property.review_count > 0
              ? { '@type': 'AggregateRating', ratingValue: property.rating.toFixed(1), reviewCount: property.review_count }
              : undefined,
          }),
        }}
      />

      {/* ── CountryHero ─────────────────────────────────────────────────── */}
      <section style={{
        position: 'relative', height: '55vh', minHeight: 400,
        overflow: 'hidden', background: '#0F0F0E',
      }}>
        <img
          src={bgUrl}
          alt={property.country ?? property.city}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
        />
        {/* Gradient */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.72) 100%)',
        }} />

        {/* Кнопка назад */}
        <button
          onClick={() => navigate(-1)}
          style={{
            position: 'absolute', top: 'var(--space-6)', left: 'var(--space-6)',
            display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
            background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)',
            border: '1px solid rgba(255,255,255,0.25)', borderRadius: 'var(--radius-full)',
            color: '#FAFAF8', padding: '8px 16px', cursor: 'pointer',
            fontSize: 'var(--text-sm)', fontFamily: "'DM Sans', system-ui, sans-serif",
            transition: 'background var(--transition-fast)',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.25)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.15)')}
        >
          <ArrowLeft size={16} />
          {t('property_detail.back', 'Назад')}
        </button>

        {/* Контент hero — снизу */}
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          padding: 'var(--space-8)',
          maxWidth: 'calc(var(--container-xl) + var(--space-8) * 2)',
          margin: '0 auto',
        }}>
          {/* Бейджи */}
          <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: 'var(--text-xs)', textTransform: 'uppercase', letterSpacing: '0.14em',
              color: 'rgba(250,250,248,0.65)', fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {t(`property_types.${property.type}`, { defaultValue: property.type })}
            </span>
            {property.instant_book && (
              <span style={{
                display: 'flex', alignItems: 'center', gap: 4,
                background: 'var(--color-accent)', color: '#fff',
                padding: '2px 10px', borderRadius: 'var(--radius-full)',
                fontSize: 'var(--text-xs)', fontFamily: "'DM Sans', system-ui, sans-serif",
              }}>
                <Zap size={11} /> {t('filters.instant_book')}
              </span>
            )}
            {property.verification_status === 'verified' && (
              <span style={{
                display: 'flex', alignItems: 'center', gap: 4,
                background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(4px)',
                color: '#fff', padding: '2px 10px', borderRadius: 'var(--radius-full)',
                fontSize: 'var(--text-xs)', fontFamily: "'DM Sans', system-ui, sans-serif",
              }}>
                <BadgeCheck size={11} /> {t('property.verified')}
              </span>
            )}
          </div>

          {/* Заголовок */}
          <h1 style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'clamp(2rem, 5vw, 3.5rem)',
            fontWeight: 300, color: '#FAFAF8',
            lineHeight: 1.1, letterSpacing: '-0.01em',
            marginBottom: 'var(--space-3)',
          }}>
            {property.title}
          </h1>

          {/* Локация + рейтинг */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-6)', flexWrap: 'wrap' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
              color: 'rgba(250,250,248,0.75)', fontSize: 'var(--text-sm)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              <MapPin size={14} />
              {property.city}{property.country ? `, ${property.country}` : ''}
            </div>
            {property.rating && property.review_count > 0 && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
                color: 'rgba(250,250,248,0.75)', fontSize: 'var(--text-sm)',
                fontFamily: "'DM Sans', system-ui, sans-serif",
              }}>
                <Star size={14} fill="rgba(250,250,248,0.75)" color="rgba(250,250,248,0.75)" />
                {property.rating.toFixed(1)}
                <span style={{ opacity: 0.6 }}>({property.review_count})</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Тело страницы ───────────────────────────────────────────────── */}
      <div style={{ maxWidth: 'var(--container-xl)', margin: '0 auto', padding: '0 var(--space-6)' }}>

        {/* Галерея */}
        <div style={{ marginTop: 'var(--space-8)', marginBottom: 'var(--space-10)' }}>
          <PropertyGallery
            photos={property.photos ?? []}
            isOwner={isOwner}
            onUpload={isOwner ? handleUpload : undefined}
            onReorder={isOwner ? handleReorder : undefined}
            onDelete={isOwner ? handleDeletePhoto : undefined}
            onSetCover={isOwner ? handleSetCover : undefined}
          />
        </div>

        {/* 2-col grid: main + sidebar */}
        <div
          className="pd-grid"
          style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 'var(--space-12)', alignItems: 'start' }}
        >
          {/* ── Основной контент ── */}
          <main>
            {/* Характеристики */}
            <div style={{
              display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)',
              paddingBottom: 'var(--space-8)', borderBottom: '1px solid var(--color-border)',
              marginBottom: 'var(--space-8)',
            }}>
              <SpecItem icon={<Users size={18} />} label={t('property.guests', { count: property.capacity })} />
              <SpecItem icon={<BedDouble size={18} />} label={t('property.bedrooms', { count: property.bedrooms })} />
              <SpecItem icon={<Bath size={18} />} label={t('property.bathrooms', { count: property.bathrooms })} />
              {(isOwner || property.area_sqm) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
                  <span style={{ color: 'var(--color-text-muted)' }}><AreaChart size={18} /></span>
                  <InlineEditor field="area_sqm" value={property.area_sqm ?? 0} type="number" onSave={onSave} canEdit={isOwner} />
                  <span>м²</span>
                </div>
              )}
            </div>

            {/* Хозяин */}
            {property.host && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 'var(--space-4)',
                paddingBottom: 'var(--space-8)', borderBottom: '1px solid var(--color-border)',
                marginBottom: 'var(--space-8)',
              }}>
                {property.host.avatar_url ? (
                  <img src={property.host.avatar_url} alt={property.host.name}
                    width={52} height={52}
                    style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                ) : (
                  <div style={{
                    width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
                    background: 'var(--color-accent-subtle)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: "'Cormorant Garamond', serif", fontSize: 'var(--text-xl)',
                    color: 'var(--color-accent)', fontWeight: 300,
                  }}>
                    {property.host.name[0].toUpperCase()}
                  </div>
                )}
                <div>
                  <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', marginBottom: 2 }}>
                    {t('property_detail.hosted_by', 'Хозяин')}
                  </p>
                  <p style={{ fontSize: 'var(--text-base)', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                    <Link to={`/hosts/${property.host_id}`} style={{ color: 'var(--color-text-primary)', textDecoration: 'none' }}
                      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-accent)')}
                      onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-primary)')}
                    >
                      {property.host.name}
                    </Link>
                    {property.host.verified && (
                      <BadgeCheck size={14} style={{ marginLeft: 6, color: 'var(--color-accent)', verticalAlign: 'middle' } as React.CSSProperties} />
                    )}
                  </p>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                    {t('profile.registered_at')} {new Date(property.host.created_at).getFullYear()}
                  </p>
                </div>
              </div>
            )}

            {/* Владелец: редактирование заголовка и типа */}
            {isOwner && (
              <Section title={t('my_properties.edit_mode', 'Редактирование')}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  <FieldRow label={t('my_properties.type_label', 'Тип')}>
                    <InlineEditor field="type" value={property.type} type="select" options={PROPERTY_TYPE_OPTIONS} onSave={onSave} canEdit />
                  </FieldRow>
                  <FieldRow label={t('my_properties.title_label', 'Название')}>
                    <InlineEditor field="title" value={property.title} type="text" onSave={onSave} canEdit />
                  </FieldRow>
                  <FieldRow label={t('my_properties.price_label', 'Цена / ночь')}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <InlineEditor field="price_per_night" value={property.price_per_night} type="number" onSave={onSave} canEdit />
                      <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>{property.currency}</span>
                    </div>
                  </FieldRow>
                  <FieldRow label={t('filters.instant_book', 'Моментальное бронирование')}>
                    <InlineEditor field="instant_book" value={property.instant_book} type="toggle" onSave={onSave} canEdit />
                  </FieldRow>
                </div>
              </Section>
            )}

            {/* Описание */}
            <Section title={t('property.description', 'Описание')}>
              <InlineEditor
                field="description" value={property.description}
                type="textarea" onSave={onSave} canEdit={isOwner}
                className="property-detail__description"
              />
            </Section>

            {/* Удобства */}
            {Array.isArray(property.amenities) && property.amenities.length > 0 && (
              <Section title={t('amenities.title')}>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                  gap: 'var(--space-3)',
                }}>
                  {property.amenities.map((amenity) => (
                    <div key={amenity.id} style={{
                      display: 'flex', alignItems: 'center', gap: 'var(--space-3)',
                      fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)',
                      fontFamily: "'DM Sans', system-ui, sans-serif",
                    }}>
                      <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--color-accent)', flexShrink: 0 }} />
                      {t(`amenities.${amenity.id}`, { defaultValue: amenity.name })}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Политика отмены */}
            <Section title={t('cancellation.policy')}>
              <InlineEditor
                field="cancellation_policy" value={property.cancellation_policy}
                type="select" options={CANCELLATION_OPTIONS}
                onSave={onSave} canEdit={isOwner}
              />
            </Section>

            {/* 360° тур */}
            <Suspense fallback={null}>
              <VirtualTourSection propertyId={property.id} isOwner={isOwner} />
            </Suspense>

            {/* Правила ценообразования (хозяин) */}
            {isOwner && (
              <Section title={t('pricing.section_title')}>
                <Suspense fallback={<p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>{t('actions.loading')}</p>}>
                  <PricingRulesSection propertyId={property.id} />
                </Suspense>
              </Section>
            )}

            {/* iCal (хозяин) */}
            {isOwner && (
              <Suspense fallback={null}>
                <ICalSyncSection propertyId={property.id} />
              </Suspense>
            )}

            {/* Переводы (хозяин) */}
            {isOwner && slug && (
              <Suspense fallback={null}>
                <PropertyTranslationsSection propertyId={property.id} slug={slug} />
              </Suspense>
            )}

            {/* Промокоды (хозяин) */}
            {isOwner && (
              <Section title={t('pricing.promo_section', 'Промокоды')}>
                <PromoCodesManager />
              </Section>
            )}

            {/* Верификация (хозяин) */}
            {isOwner && (
              <Section title={t('my_properties.verification_title', 'Верификация объекта')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                  <span style={{
                    fontSize: 'var(--text-sm)', padding: '4px 14px', borderRadius: 'var(--radius-full)',
                    background: property.verification_status === 'verified'
                      ? 'var(--color-success-light)'
                      : property.verification_status === 'pending'
                      ? 'var(--color-warning-light)'
                      : 'var(--color-bg-secondary)',
                    color: property.verification_status === 'verified'
                      ? 'var(--color-success)'
                      : property.verification_status === 'pending'
                      ? 'var(--color-warning)'
                      : 'var(--color-text-muted)',
                  }}>
                    {property.verification_status === 'verified'
                      ? `✓ ${t('property.verified')}`
                      : property.verification_status === 'pending'
                      ? `⏳ ${t('my_properties.verification_pending', 'На рассмотрении')}`
                      : property.verification_status === 'rejected'
                      ? `✗ ${t('my_properties.verification_rejected', 'Отклонено')}`
                      : `○ ${t('my_properties.not_verified', 'Не верифицирован')}`}
                  </span>
                  {(property.verification_status === 'none' || property.verification_status === 'rejected') && (
                    <label style={{ cursor: 'pointer' }}>
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }}
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleUploadVerificationDoc(f) }} />
                      <span className="btn btn--outline btn--sm">
                        {verificationUploading && <Loader2 size={14} className="spin" />}
                        {t('my_properties.submit_docs', 'Подать документы')}
                      </span>
                    </label>
                  )}
                </div>
              </Section>
            )}

            {/* Карта */}
            <Section title={t('property_detail.location', 'Расположение')}>
              <div style={{ height: 300, borderRadius: 'var(--radius-xl)', overflow: 'hidden', marginBottom: isOwner ? 'var(--space-4)' : 0 }}>
                <Suspense fallback={<div className="skeleton" style={{ height: '100%' }} />}>
                  <PropertyMap
                    key={`${property.lat}-${property.lng}`}
                    properties={[property]}
                    singleProperty={property}
                    readonly
                  />
                </Suspense>
              </div>
              {isOwner && (
                <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
                  <InlineEditor field="city" value={property.city} type="text" onSave={onSave} canEdit />
                  <InlineEditor field="address" value={property.address ?? ''} type="text" onSave={onSave} canEdit />
                  <button className="btn btn--ghost btn--sm" onClick={() => void handleGeocode()} disabled={geoLoading}>
                    {geoLoading ? <Loader2 size={13} className="spin" /> : <MapPin size={13} />}
                    {geoLoading ? t('my_properties.geocode_searching') : t('my_properties.geocode_btn')}
                  </button>
                  {geoError && <p className="form-error">{geoError}</p>}
                </div>
              )}
            </Section>

            {/* Отзывы */}
            <Section title={t('review.title')}>
              {(property.rating ?? 0) > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
                  <Star size={20} fill="var(--color-accent)" color="var(--color-accent)" />
                  <span style={{
                    fontFamily: "'Cormorant Garamond', serif",
                    fontSize: 'var(--text-3xl)', fontWeight: 300,
                    color: 'var(--color-text-primary)',
                  }}>
                    {(property.rating ?? 0).toFixed(1)}
                  </span>
                  <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                    ({property.review_count} {t('review.avg_rating')})
                  </span>
                </div>
              )}
              {reviews.length === 0 ? (
                <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-sm)' }}>
                  {t('review.no_reviews')}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
                  {reviews.map((review) => (
                    <ReviewCard key={review.id} review={review} propertyHostId={property.host_id} />
                  ))}
                </div>
              )}
              {hasMoreReviews && (
                <button
                  className="btn btn--ghost btn--sm"
                  style={{ marginTop: 'var(--space-4)' }}
                  onClick={() => void fetchMoreReviews()}
                  disabled={loadingMoreReviews}
                >
                  {loadingMoreReviews ? t('actions.loading') : t('review.load_more')}
                </button>
              )}
            </Section>
          </main>

          {/* ── Sticky sidebar ────────────────────────────────────────── */}
          <aside style={{ position: 'sticky', top: 'calc(var(--navbar-height) + var(--space-6))' }}>
            {/* Ценовая карточка */}
            <div style={{
              background: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-xl)',
              padding: 'var(--space-6)',
              boxShadow: 'var(--shadow-lg)',
              marginBottom: 'var(--space-4)',
            }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)', marginBottom: 'var(--space-2)' }}>
                <span style={{
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: 'var(--text-3xl)', fontWeight: 300,
                  color: 'var(--color-text-primary)',
                }}>
                  {priceFormatted}
                </span>
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)' }}>
                  {t('property.per_night')}
                </span>
              </div>

              {userCurrency !== property.currency && (
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-3)' }}>
                  {property.price_per_night} {property.currency} {t('property.per_night')}
                </p>
              )}

              {property.rating && property.review_count > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <Star size={14} fill="var(--color-accent)" color="var(--color-accent)" />
                  <span style={{ fontSize: 'var(--text-sm)', fontWeight: 500 }}>{property.rating.toFixed(1)}</span>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)' }}>
                    ({property.review_count})
                  </span>
                </div>
              )}
            </div>

            {/* Форма бронирования */}
            {!isOwner && (
              <Suspense fallback={<Skeleton style={{ height: 320, borderRadius: 'var(--radius-xl)' }} />}>
                <BookingForm property={property} />
              </Suspense>
            )}

            {/* Хозяин — ссылка на профиль */}
            {isOwner && property.host && (
              <div style={{
                background: 'var(--color-bg-secondary)',
                borderRadius: 'var(--radius-xl)',
                padding: 'var(--space-5)',
                textAlign: 'center',
                marginTop: 'var(--space-4)',
              }}>
                <p style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-3)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  {t('property_detail.your_listing', 'Ваш объект')}
                </p>
                <Link to="/my-properties" className="btn btn--outline" style={{ width: '100%', justifyContent: 'center' }}>
                  {t('nav.my_properties')}
                </Link>
              </div>
            )}
          </aside>
        </div>

        <div style={{ height: 'var(--space-24)' }} />
      </div>

      {/* Responsive */}
      <style>{`
        @media (max-width: 1024px) {
          .pd-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </motion.div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{
      paddingBottom: 'var(--space-8)',
      borderBottom: '1px solid var(--color-border)',
      marginBottom: 'var(--space-8)',
    }}>
      <h2 style={{
        fontFamily: "'Cormorant Garamond', Georgia, serif",
        fontSize: 'var(--text-2xl)', fontWeight: 300,
        color: 'var(--color-text-primary)', letterSpacing: '-0.01em',
        marginBottom: 'var(--space-5)',
      }}>
        {title}
      </h2>
      {children}
    </section>
  )
}

function SpecItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 'var(--space-2)',
      color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)',
      fontFamily: "'DM Sans', system-ui, sans-serif",
    }}>
      <span style={{ color: 'var(--color-text-muted)' }}>{icon}</span>
      {label}
    </div>
  )
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
      <span style={{
        minWidth: 140, fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)',
        textTransform: 'uppercase', letterSpacing: '0.08em',
        fontFamily: "'DM Sans', system-ui, sans-serif",
      }}>
        {label}
      </span>
      {children}
    </div>
  )
}

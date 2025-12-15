// PropertyCard — карточка объекта для каталога

import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Star, Zap, BadgeCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cardVariants } from '@/animations/variants'
import Skeleton from '@/components/ui/Skeleton'
import { WishlistButton } from '@/components/ui/WishlistButton'
import type { Property } from '@/api/types'
import { useCurrencyStore } from '@/store/currencyStore'

interface PropertyCardProps {
  property: Property
  isLoading?: false
}

interface PropertyCardSkeletonProps {
  isLoading: true
}

type Props = PropertyCardProps | PropertyCardSkeletonProps

function SkeletonCard() {
  return (
    <div className="property-card property-card--skeleton" aria-hidden="true">
      <Skeleton height="220px" className="property-card__image" />
      <div className="property-card__body">
        <Skeleton height="18px" width="70%" className="mb-2" />
        <Skeleton height="14px" width="50%" className="mb-2" />
        <Skeleton height="14px" width="40%" />
      </div>
    </div>
  )
}

export default function PropertyCard(props: Props) {
  const { t } = useTranslation()
  const { convert, userCurrency } = useCurrencyStore()

  if ('isLoading' in props && props.isLoading) {
    return <SkeletonCard />
  }

  const { property } = props as PropertyCardProps
  const coverPhoto = property.photos?.find((p) => p.is_cover) ?? property.photos?.[0]

  const displayPrice = convert(property.price_per_night, property.currency)
  const displayCurrency = userCurrency

  return (
    <motion.article
      className="property-card"
      variants={cardVariants}
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
    >
      <Link to={`/properties/${property.slug}`} className="property-card__link">
        <div className="property-card__image-wrap">
          {coverPhoto ? (
            <img
              src={coverPhoto.thumbnail_url || coverPhoto.url}
              alt={property.title}
              className="property-card__image"
            />
          ) : (
            <div className="property-card__image--placeholder" />
          )}

          {/* Бейджи */}
          <div className="property-card__badges">
            {property.instant_book && (
              <span className="badge badge--instant" title={t('property.instant_book')}>
                <Zap size={12} />
              </span>
            )}
            {property.verification_status === 'verified' && (
              <span className="badge badge--verified" title={t('property.verified')}>
                <BadgeCheck size={12} />
              </span>
            )}
          </div>

          {/* Кнопка избранного */}
          <div style={{ position: 'absolute', top: 10, right: 10 }}>
            <WishlistButton propertyId={property.id} />
          </div>
        </div>

        <div className="property-card__body">
          <div className="property-card__meta">
            <span className="property-card__type">
              {t(`property_types.${property.type}`, { defaultValue: property.type })}
            </span>
            <span className="property-card__sep"> · </span>
            <span className="property-card__city">{property.city}</span>
          </div>

          <h3 className="property-card__title">{property.title}</h3>

          <div className="property-card__footer">
            <span className="property-card__price">
              <strong>{formatPrice(displayPrice, displayCurrency)}</strong>
              <span className="property-card__price-night"> {t('property.per_night')}</span>
            </span>

            {property.rating && (
              <span className="property-card__rating">
                <Star size={14} fill="currentColor" />
                {property.rating.toFixed(1)}
                {property.review_count > 0 && (
                  <span className="property-card__reviews"> ({property.review_count})</span>
                )}
              </span>
            )}
          </div>
        </div>
      </Link>
    </motion.article>
  )
}

function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(price)
}

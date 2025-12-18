// PropertyMap — Leaflet + OpenStreetMap карта с маркерами объектов

import { useEffect, useRef, useCallback } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Property } from '@/api/types'

interface PropertyMapProps {
  properties: Property[]
  selectedId?: string
  onBoundsChange?: (bbox: [number, number, number, number]) => void
  // Одиночный объект (страница детали)
  singleProperty?: Property
  readonly?: boolean
}

export default function PropertyMap({
  properties,
  selectedId,
  onBoundsChange,
  singleProperty,
  readonly = false,
}: PropertyMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersRef = useRef<L.Marker[]>([])

  // Инициализация карты
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const center: L.LatLngExpression = singleProperty
      ? [singleProperty.lat, singleProperty.lng]
      : [55.7558, 37.6173] // Москва по умолчанию

    const map = L.map(containerRef.current, { zoomControl: false }).setView(
      center,
      singleProperty ? 14 : 10,
    )

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map)

    L.control.zoom({ position: 'topright' }).addTo(map)

    // Событие изменения bbox (только для каталога)
    if (!readonly && onBoundsChange) {
      const handleMoveEnd = () => {
        const b = map.getBounds()
        onBoundsChange([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()])
      }
      map.on('moveend', handleMoveEnd)
    }

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Функция создания маркера с popup
  const addMarker = useCallback((map: L.Map, prop: Property) => {
    const icon = L.divIcon({
      html: `<div class="map-marker"><span>${formatPrice(prop.price_per_night, prop.currency)}</span></div>`,
      className: '',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [32, -8],
    })

    const popupHtml = `
      <div class="map-popup">
        <a href="/properties/${prop.slug}" class="map-popup__link">
          <strong class="map-popup__title">${escapeHtml(prop.title)}</strong>
          <span class="map-popup__price">${formatPrice(prop.price_per_night, prop.currency)} / ночь</span>
          <span class="map-popup__city">${escapeHtml(prop.city)}</span>
        </a>
      </div>`

    const marker = L.marker([prop.lat, prop.lng], { icon })
      .addTo(map)
      .bindPopup(popupHtml, { closeButton: false, maxWidth: 220 })

    markersRef.current.push(marker)
    return marker
  }, [])

  // Обновление маркеров при изменении properties
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    markersRef.current.forEach((m) => m.remove())
    markersRef.current = []

    const toRender = singleProperty ? [singleProperty] : properties
    toRender.forEach((prop) => addMarker(map, prop))
  }, [properties, singleProperty, addMarker])

  // flyTo при выборе объекта из списка
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedId) return

    const prop = properties.find((p) => p.id === selectedId)
    if (prop) {
      map.flyTo([prop.lat, prop.lng], 14, { duration: 0.8 })
    }
  }, [selectedId, properties])


  return <div ref={containerRef} className="property-map" />
}

function formatPrice(price: number, currency: string): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(price)
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

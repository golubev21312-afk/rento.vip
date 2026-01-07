// VirtualTour — 360° тур на базе Pannellum CDN
// Загружает equirectangular панораму, отображает hotspots, fullscreen, upload для хозяина

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Maximize2, Minimize2, Upload, Eye, EyeOff, Trash2, Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import api from '@/api/axios'
import type { VirtualTour, TourHotspot } from '@/api/types'

// Pannellum глобально загружен через CDN в index.html.
// Используем type assertion чтобы избежать конфликта с TourViewer.tsx.
interface PannellumConfig {
  type: string
  panorama: string
  autoLoad: boolean
  autoRotate?: number
  compass?: boolean
  showZoomCtrl?: boolean
  showFullscreenCtrl?: boolean
  showControls?: boolean
  hotSpots?: Array<{
    pitch: number
    yaw: number
    type: string
    text: string
    cssClass?: string
  }>
}

interface PannellumViewer {
  destroy(): void
  toggleFullscreen(): void
  getYaw(): number
  getPitch(): number
}

type PannellumGlobal = {
  viewer: (container: HTMLElement, config: PannellumConfig) => PannellumViewer
}

function getPannellum(): PannellumGlobal | undefined {
  return (window as unknown as { pannellum?: PannellumGlobal }).pannellum
}

async function getTour(propertyId: string): Promise<VirtualTour | null> {
  try {
    const { data } = await api.get<{ tour: VirtualTour | null }>(`/properties/${propertyId}/tour`)
    return data.tour
  } catch {
    return null
  }
}

async function uploadTour(propertyId: string, file: File): Promise<VirtualTour> {
  const form = new FormData()
  form.append('photo', file)
  const { data } = await api.post<{ tour: VirtualTour }>(`/properties/${propertyId}/tour`, form)
  return data.tour
}

async function toggleTour(propertyId: string, enabled: boolean): Promise<VirtualTour> {
  const { data } = await api.patch<{ tour: VirtualTour }>(`/properties/${propertyId}/tour/toggle`, { enabled })
  return data.tour
}

async function deleteTour(propertyId: string): Promise<void> {
  await api.delete(`/properties/${propertyId}/tour`)
}

async function saveHotspots(propertyId: string, hotspots: TourHotspot[]): Promise<VirtualTour> {
  const { data } = await api.patch<{ tour: VirtualTour }>(`/properties/${propertyId}/tour/hotspots`, { hotspots })
  return data.tour
}

interface VirtualTourProps {
  propertyId: string
  isOwner: boolean
}

export default function VirtualTourSection({ propertyId, isOwner }: VirtualTourProps) {
  const { t } = useTranslation('common')
  const queryClient = useQueryClient()
  const viewerContainerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<PannellumViewer | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const { data: tour, isLoading } = useQuery({
    queryKey: ['tour', propertyId],
    queryFn: () => getTour(propertyId),
  })

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadTour(propertyId, file),
    onSuccess: (newTour) => {
      queryClient.setQueryData(['tour', propertyId], newTour)
      setUploadError(null)
    },
    onError: (err: Error) => {
      setUploadError(err.message || t('tour.upload_error'))
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (enabled: boolean) => toggleTour(propertyId, enabled),
    onSuccess: (updated) => {
      queryClient.setQueryData(['tour', propertyId], updated)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteTour(propertyId),
    onSuccess: () => {
      queryClient.setQueryData(['tour', propertyId], null)
    },
  })

  const hotspotMutation = useMutation({
    mutationFn: (hotspots: TourHotspot[]) => saveHotspots(propertyId, hotspots),
    onSuccess: (updated) => {
      queryClient.setQueryData(['tour', propertyId], updated)
    },
  })

  // Инициализируем/обновляем Pannellum при смене тура
  useEffect(() => {
    if (!tour?.enabled || !tour.photo_url || !viewerContainerRef.current) {
      viewerRef.current?.destroy()
      viewerRef.current = null
      return
    }

    // Уничтожаем предыдущий viewer
    viewerRef.current?.destroy()

    const pannellum = getPannellum()
    if (!pannellum) return

    const hotspots = (tour.hotspots ?? []).map((h) => ({
      pitch: h.pitch,
      yaw: h.yaw,
      type: 'info',
      text: h.text ? `${h.title}: ${h.text}` : h.title,
      cssClass: 'tour-hotspot',
    }))

    viewerRef.current = pannellum.viewer(viewerContainerRef.current, {
      type: 'equirectangular',
      panorama: tour.photo_url,
      autoLoad: true,
      autoRotate: -2,
      compass: true,
      showZoomCtrl: true,
      showFullscreenCtrl: false, // используем свою кнопку
      hotSpots: hotspots,
    })

    return () => {
      viewerRef.current?.destroy()
      viewerRef.current = null
    }
  }, [tour?.photo_url, tour?.enabled, tour?.hotspots])

  const handleFileChange = (file: File) => {
    setUploadError(null)
    uploadMutation.mutate(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFileChange(file)
  }

  const handleAddHotspot = () => {
    if (!viewerRef.current) return
    const yaw = viewerRef.current.getYaw()
    const pitch = viewerRef.current.getPitch()
    const title = window.prompt(t('tour.hotspot_prompt'), t('tour.hotspot_default'))
    if (!title) return
    const newHotspot: TourHotspot = { pitch, yaw, title }
    const current = tour?.hotspots ?? []
    hotspotMutation.mutate([...current, newHotspot])
  }

  const toggleFullscreen = () => {
    const el = viewerContainerRef.current?.parentElement
    if (!el) return
    if (!document.fullscreenElement) {
      void el.requestFullscreen()
      setIsFullscreen(true)
    } else {
      void document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  // Escape — выход из полноэкранного режима
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        void document.exitFullscreen()
        setIsFullscreen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isFullscreen])

  if (isLoading) {
    return (
      <section className="property-detail__section">
        <h2 className="property-detail__section-title">{t('tour.title')}</h2>
        <div className="tour-loading">
          <Loader2 size={24} className="spin" />
        </div>
      </section>
    )
  }

  return (
    <section className="property-detail__section">
      <h2 className="property-detail__section-title">{t('tour.title')}</h2>

      {/* Панорама-вьювер */}
      {tour && tour.photo_url ? (
        <div className="tour-viewer-wrapper">
          {/* Контейнер Pannellum */}
          <div
            ref={viewerContainerRef}
            className={`tour-viewer ${!tour.enabled ? 'tour-viewer--disabled' : ''}`}
            style={{ width: '100%', height: 400, borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}
          />

          {!tour.enabled && (
            <div className="tour-viewer__overlay">
              <span>{t('tour.hidden_notice')}</span>
            </div>
          )}

          {/* Кнопки управления */}
          <div className="tour-controls">
            <button
              type="button"
              className="tour-ctrl-btn"
              onClick={toggleFullscreen}
              title={isFullscreen ? t('tour.btn_fullscreen_exit') : t('tour.btn_fullscreen')}
            >
              {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>

            {isOwner && (
              <>
                <button
                  type="button"
                  className="tour-ctrl-btn"
                  onClick={() => toggleMutation.mutate(!tour.enabled)}
                  disabled={toggleMutation.isPending}
                  title={tour.enabled ? t('tour.btn_hide') : t('tour.btn_show')}
                >
                  {tour.enabled ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>

                <button
                  type="button"
                  className="tour-ctrl-btn"
                  onClick={handleAddHotspot}
                  disabled={hotspotMutation.isPending}
                  title={t('tour.btn_add_hotspot')}
                >
                  +
                </button>

                <button
                  type="button"
                  className="tour-ctrl-btn tour-ctrl-btn--danger"
                  onClick={() => {
                    if (window.confirm(t('tour.confirm_delete'))) {
                      deleteMutation.mutate()
                    }
                  }}
                  disabled={deleteMutation.isPending}
                  title={t('tour.btn_delete')}
                >
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </div>

          {/* Список hotspots для хозяина */}
          {isOwner && tour.hotspots && tour.hotspots.length > 0 && (
            <div className="tour-hotspots-list">
              <p className="tour-hotspots-list__title">{t('tour.hotspots_title', { count: tour.hotspots.length })}</p>
              {tour.hotspots.map((h, i) => (
                <div key={i} className="tour-hotspot-item">
                  <span>{h.title}</span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      const updated = tour.hotspots.filter((_, idx) => idx !== i)
                      hotspotMutation.mutate(updated)
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : isOwner ? (
        /* Upload dropzone для хозяина */
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`tour-upload-zone ${isDragging ? 'tour-upload-zone--active' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            <input
              type="file"
              id="tour-file-input"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFileChange(file)
              }}
            />
            {uploadMutation.isPending ? (
              <div className="tour-upload-zone__content">
                <Loader2 size={32} className="spin" />
                <p>{t('tour.uploading')}</p>
              </div>
            ) : (
              <label htmlFor="tour-file-input" className="tour-upload-zone__content" style={{ cursor: 'pointer' }}>
                <Upload size={32} />
                <p>{t('tour.upload_hint')}</p>
                <span className="hint">{t('tour.upload_formats')}</span>
                {uploadError && <p className="form-error">{uploadError}</p>}
              </label>
            )}
            <div className="tour-tips">
              <p className="tour-tips__title">{t('tour.tips_title')}</p>
              <ul className="tour-tips__list">
                <li>{t('tour.tip_1')}</li>
                <li>{t('tour.tip_2')}</li>
                <li>{t('tour.tip_3')}</li>
                <li>{t('tour.tip_4')}</li>
                <li>{t('tour.tip_5')}</li>
              </ul>
            </div>
          </motion.div>
        </AnimatePresence>
      ) : null}
    </section>
  )
}

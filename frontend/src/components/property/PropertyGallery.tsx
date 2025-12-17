// PropertyGallery — галерея фотографий с DnD для хозяев и lightbox для гостей

import { useState, useCallback, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useDropzone } from 'react-dropzone'
import { X, Star, ChevronLeft, ChevronRight, Upload, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PropertyPhoto } from '@/api/types'
import { modalVariants, backdropVariants } from '@/animations/variants'

interface PropertyGalleryProps {
  photos: PropertyPhoto[]
  isOwner?: boolean
  onReorder?: (photos: PropertyPhoto[]) => Promise<void>
  onUpload?: (files: File[]) => Promise<void>
  onDelete?: (photoId: string) => Promise<void>
  onSetCover?: (photoId: string) => Promise<void>
}

// ── Sortable item ─────────────────────────────────────────────────────────

interface SortablePhotoProps {
  photo: PropertyPhoto
  onDelete?: (id: string) => void
  onSetCover?: (id: string) => void
  onOpen: (index: number) => void
  index: number
}

function SortablePhoto({ photo, onDelete, onSetCover, onOpen, index }: SortablePhotoProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: photo.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    cursor: isDragging ? 'grabbing' : 'grab',
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`gallery-item ${photo.is_cover ? 'gallery-item--cover' : ''}`}
    >
      <img
        src={photo.thumbnail_url || photo.url}
        alt=""
        className="gallery-item__img"
        onClick={() => onOpen(index)}
        draggable={false}
        loading="lazy"
        onLoad={(e) => e.currentTarget.classList.add('loaded')}
      />

      {(onDelete || onSetCover) && (
        <div className="gallery-item__controls">
          {onSetCover && !photo.is_cover && (
            <button
              className="gallery-ctrl btn-icon btn-icon--sm"
              onClick={(e) => { e.stopPropagation(); onSetCover(photo.id) }}
              title="Сделать обложкой"
            >
              <Star size={12} />
            </button>
          )}
          {photo.is_cover && (
            <span className="gallery-ctrl gallery-ctrl--cover" title="Обложка">
              <Star size={12} fill="currentColor" />
            </span>
          )}
          {onDelete && (
            <button
              className="gallery-ctrl btn-icon btn-icon--sm btn-icon--danger"
              onClick={(e) => { e.stopPropagation(); onDelete(photo.id) }}
              title="Удалить"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ── Lightbox ──────────────────────────────────────────────────────────────

interface LightboxProps {
  photos: PropertyPhoto[]
  index: number
  onClose: () => void
  onNav: (dir: -1 | 1) => void
}

function Lightbox({ photos, index, onClose, onNav }: LightboxProps) {
  const photo = photos[index]

  return (
    <AnimatePresence>
      <motion.div
        className="lightbox"
        variants={backdropVariants}
        initial="initial"
        animate="animate"
        exit="exit"
        onClick={onClose}
      >
        <motion.div
          className="lightbox__content"
          variants={modalVariants}
          onClick={(e) => e.stopPropagation()}
        >
          <button className="lightbox__close btn-icon" onClick={onClose} aria-label="Закрыть">
            <X size={24} />
          </button>

          <img src={photo.url} alt="" className="lightbox__img" />

          {photos.length > 1 && (
            <>
              <button
                className="lightbox__nav lightbox__nav--prev btn-icon"
                onClick={() => onNav(-1)}
                aria-label="Предыдущее фото"
                disabled={index === 0}
              >
                <ChevronLeft size={28} />
              </button>
              <button
                className="lightbox__nav lightbox__nav--next btn-icon"
                onClick={() => onNav(1)}
                aria-label="Следующее фото"
                disabled={index === photos.length - 1}
              >
                <ChevronRight size={28} />
              </button>
              <span className="lightbox__counter">
                {index + 1} / {photos.length}
              </span>
            </>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

// ── Main component ────────────────────────────────────────────────────────

export default function PropertyGallery({
  photos: initialPhotos,
  isOwner = false,
  onReorder,
  onUpload,
  onDelete,
  onSetCover,
}: PropertyGalleryProps) {
  const { t } = useTranslation('common')
  const [photos, setPhotos] = useState<PropertyPhoto[]>(initialPhotos)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  // Синхронизация локального стейта с props при изменении (после upload/delete)
  useEffect(() => {
    setPhotos(initialPhotos)
  }, [initialPhotos])

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return

      const oldIndex = photos.findIndex((p) => p.id === active.id)
      const newIndex = photos.findIndex((p) => p.id === over.id)
      const reordered = arrayMove(photos, oldIndex, newIndex).map((p, i) => ({
        ...p,
        sort_order: i,
      }))

      setPhotos(reordered)
      if (onReorder) {
        await onReorder(reordered)
      }
    },
    [photos, onReorder],
  )

  // Dropzone для загрузки новых фото
  const { getRootProps, getInputProps, isDragActive, isFileDialogActive } = useDropzone({
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
    },
    maxFiles: 10,
    disabled: !isOwner || !onUpload,
    onDrop: async (files) => {
      if (!onUpload || files.length === 0) return
      setUploadError(null)
      try {
        await onUpload(files)
      } catch (err: unknown) {
        const apiMsg =
          (err as { response?: { data?: { error?: string } } })?.response?.data?.error
        setUploadError(apiMsg ?? 'Ошибка загрузки. Попробуйте ещё раз.')
      }
    },
  })

  const handleOpenLightbox = useCallback((index: number) => {
    setLightboxIndex(index)
  }, [])

  const handleNavLightbox = useCallback(
    (dir: -1 | 1) => {
      setLightboxIndex((i) => {
        if (i === null) return null
        const next = i + dir
        if (next < 0 || next >= photos.length) return i
        return next
      })
    },
    [photos.length],
  )

  if (photos.length === 0 && !isOwner) {
    return <div className="gallery gallery--empty">Фотографии отсутствуют</div>
  }

  return (
    <div className="gallery">
      {/* Dropzone (только для хозяина) */}
      {isOwner && onUpload && (
        <>
          <div
            {...getRootProps()}
            className={`gallery-dropzone ${isDragActive ? 'gallery-dropzone--active' : ''} ${isFileDialogActive ? 'gallery-dropzone--active' : ''}`}
          >
            <input {...getInputProps()} />
            <Upload size={20} />
            <span>{isDragActive ? t('gallery.drop_active') : t('gallery.drop_hint')}</span>
          </div>
          {uploadError && (
            <p className="gallery-upload-error">{uploadError}</p>
          )}
        </>
      )}

      {/* Grid с DnD или без */}
      {isOwner && onReorder ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={(e) => void handleDragEnd(e)}
        >
          <SortableContext items={photos.map((p) => p.id)} strategy={rectSortingStrategy}>
            <div className="gallery-grid">
              {photos.map((photo, idx) => (
                <SortablePhoto
                  key={photo.id}
                  photo={photo}
                  index={idx}
                  onDelete={onDelete ? (id) => void onDelete(id) : undefined}
                  onSetCover={onSetCover ? (id) => void onSetCover(id) : undefined}
                  onOpen={handleOpenLightbox}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : (
        <div className="gallery-grid">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className={`gallery-item ${photo.is_cover ? 'gallery-item--cover' : ''}`}
              onClick={() => handleOpenLightbox(idx)}
            >
              <img
                src={photo.thumbnail_url || photo.url}
                alt=""
                className="gallery-item__img"
                loading="lazy"
                onLoad={(e) => e.currentTarget.classList.add('loaded')}
              />
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <Lightbox
          photos={photos}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNav={handleNavLightbox}
        />
      )}
    </div>
  )
}

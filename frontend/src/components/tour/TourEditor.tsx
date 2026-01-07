import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, Trash2, Plus, Eye, EyeOff } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import api from '../../api/axios'
import type { VirtualTour, TourHotspot } from '../../api/types'
import { TourViewer } from './TourViewer'

interface TourEditorProps {
  propertyId: string
  tour: VirtualTour | null | undefined
}

export function TourEditor({ propertyId, tour }: TourEditorProps) {
  const queryClient = useQueryClient()
  const [hotspots, setHotspots] = useState<TourHotspot[]>(() => {
    if (!tour?.hotspots) return []
    try {
      return Array.isArray(tour.hotspots)
        ? tour.hotspots
        : JSON.parse(tour.hotspots as unknown as string) || []
    } catch {
      return []
    }
  })
  const [newHotspot, setNewHotspot] = useState<Partial<TourHotspot>>({ pitch: 0, yaw: 0, title: '' })
  const [showAddForm, setShowAddForm] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('photo', file)
      const { data } = await api.post<{ tour: VirtualTour }>(`/properties/${propertyId}/tour`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data.tour
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property'] })
      setUploadError(null)
    },
    onError: (err: { response?: { data?: { error?: string } } }) => {
      setUploadError(err?.response?.data?.error || 'Ошибка загрузки')
    },
  })

  const hotspotsMutation = useMutation({
    mutationFn: async (spots: TourHotspot[]) => {
      const { data } = await api.patch<{ tour: VirtualTour }>(`/properties/${propertyId}/tour/hotspots`, {
        hotspots: spots,
      })
      return data.tour
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property'] })
    },
  })

  const toggleMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data } = await api.patch<{ tour: VirtualTour }>(`/properties/${propertyId}/tour/toggle`, { enabled })
      return data.tour
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await api.delete(`/properties/${propertyId}/tour`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['property'] })
    },
  })

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': ['.jpg', '.jpeg', '.png'] },
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024,
    onDrop: (accepted) => {
      if (accepted[0]) uploadMutation.mutate(accepted[0])
    },
  })

  const addHotspot = () => {
    if (!newHotspot.title?.trim()) return
    const spot: TourHotspot = {
      pitch: newHotspot.pitch ?? 0,
      yaw: newHotspot.yaw ?? 0,
      title: newHotspot.title,
      text: newHotspot.text,
    }
    const updated = [...hotspots, spot]
    setHotspots(updated)
    hotspotsMutation.mutate(updated)
    setNewHotspot({ pitch: 0, yaw: 0, title: '' })
    setShowAddForm(false)
  }

  const removeHotspot = (index: number) => {
    const updated = hotspots.filter((_, i) => i !== index)
    setHotspots(updated)
    hotspotsMutation.mutate(updated)
  }

  return (
    <div className="tour-editor">
      <div className="tour-editor__header">
        <h3 className="tour-editor__title">360° Виртуальный тур</h3>
        {tour && (
          <div className="tour-editor__actions">
            <button
              type="button"
              className={`btn btn--sm ${tour.enabled ? 'btn--outline' : 'btn--primary'}`}
              onClick={() => toggleMutation.mutate(!tour.enabled)}
              disabled={toggleMutation.isPending}
            >
              {tour.enabled ? <><EyeOff size={14} /> Скрыть</> : <><Eye size={14} /> Показать</>}
            </button>
            <button
              type="button"
              className="btn btn--sm btn--danger"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              <Trash2 size={14} /> Удалить тур
            </button>
          </div>
        )}
      </div>

      {!tour ? (
        <div
          {...getRootProps()}
          className={`tour-editor__dropzone${isDragActive ? ' tour-editor__dropzone--active' : ''}`}
        >
          <input {...getInputProps()} />
          <Upload size={32} />
          <p>Загрузите equirectangular панораму (2:1, минимум 2048px)</p>
          <p className="tour-editor__hint">JPEG или PNG, до 50 МБ</p>
          {uploadMutation.isPending && <p>Загрузка...</p>}
          {uploadError && <p className="tour-editor__error">{uploadError}</p>}
        </div>
      ) : (
        <>
          <TourViewer tour={tour} />

          <div className="tour-editor__hotspots">
            <div className="tour-editor__hotspots-header">
              <h4>Метки (hotspots): {hotspots.length}</h4>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                onClick={() => setShowAddForm(!showAddForm)}
              >
                <Plus size={14} /> Добавить метку
              </button>
            </div>

            <AnimatePresence>
              {showAddForm && (
                <motion.div
                  className="tour-editor__add-form"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <div className="tour-editor__form-row">
                    <label>
                      Pitch (вертикаль):
                      <input
                        type="number"
                        min={-90}
                        max={90}
                        step={1}
                        value={newHotspot.pitch ?? 0}
                        onChange={(e) => setNewHotspot({ ...newHotspot, pitch: Number(e.target.value) })}
                        className="input"
                      />
                    </label>
                    <label>
                      Yaw (горизонталь):
                      <input
                        type="number"
                        min={-180}
                        max={180}
                        step={1}
                        value={newHotspot.yaw ?? 0}
                        onChange={(e) => setNewHotspot({ ...newHotspot, yaw: Number(e.target.value) })}
                        className="input"
                      />
                    </label>
                  </div>
                  <label>
                    Заголовок *:
                    <input
                      type="text"
                      value={newHotspot.title ?? ''}
                      onChange={(e) => setNewHotspot({ ...newHotspot, title: e.target.value })}
                      className="input"
                      placeholder="Название метки"
                    />
                  </label>
                  <label>
                    Описание:
                    <textarea
                      value={newHotspot.text ?? ''}
                      onChange={(e) => setNewHotspot({ ...newHotspot, text: e.target.value })}
                      className="input"
                      placeholder="Дополнительное описание"
                    />
                  </label>
                  <div className="tour-editor__form-btns">
                    <button type="button" className="btn btn--primary" onClick={addHotspot}>
                      Добавить
                    </button>
                    <button type="button" className="btn btn--outline" onClick={() => setShowAddForm(false)}>
                      Отмена
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {hotspots.map((hs, i) => (
              <div key={i} className="tour-editor__hotspot-item">
                <div>
                  <strong>{hs.title}</strong>
                  {hs.text && <span> — {hs.text}</span>}
                  <small> (pitch: {hs.pitch}, yaw: {hs.yaw})</small>
                </div>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  onClick={() => removeHotspot(i)}
                  aria-label="Удалить метку"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

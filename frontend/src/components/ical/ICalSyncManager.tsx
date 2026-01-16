import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, RefreshCw, Download, ExternalLink } from 'lucide-react'
import { getICalSyncs, addICalSync, deleteICalSync, triggerICalSync } from '../../api/ical'
import type { ICalSync, AddICalSyncRequest } from '../../api/types'

interface ICalSyncManagerProps {
  propertyId: string
}

export function ICalSyncManager({ propertyId }: ICalSyncManagerProps) {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<AddICalSyncRequest>({ name: '', url: '', interval_hours: 6 })
  const [syncingId, setSyncingId] = useState<string | null>(null)

  const { data: syncs = [], isLoading } = useQuery({
    queryKey: ['ical-syncs', propertyId],
    queryFn: () => getICalSyncs(propertyId),
  })

  const addMutation = useMutation({
    mutationFn: (input: AddICalSyncRequest) => addICalSync(propertyId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ical-syncs', propertyId] })
      setShowForm(false)
      setForm({ name: '', url: '', interval_hours: 6 })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (syncId: string) => deleteICalSync(propertyId, syncId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ical-syncs', propertyId] })
    },
  })

  const triggerMutation = useMutation({
    mutationFn: async (syncId: string) => {
      setSyncingId(syncId)
      await triggerICalSync(propertyId, syncId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ical-syncs', propertyId] })
      setSyncingId(null)
    },
    onError: () => setSyncingId(null),
  })

  const calendarExportUrl = `/api/properties/${propertyId}/calendar.ics`

  const formatLastSynced = (sync: ICalSync) => {
    if (!sync.last_synced_at) return 'Ещё не синхронизировано'
    const d = new Date(sync.last_synced_at)
    return `Последняя синхронизация: ${d.toLocaleString('ru-RU')}`
  }

  return (
    <div className="ical-sync-manager">
      <div className="ical-sync-manager__header">
        <h3>iCal синхронизация</h3>
        <div className="ical-sync-manager__header-actions">
          <a
            href={calendarExportUrl}
            download="calendar.ics"
            className="btn btn--sm btn--outline"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Download size={14} /> Экспорт .ics
          </a>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            onClick={() => setShowForm(!showForm)}
          >
            <Plus size={14} /> Добавить URL
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            className="ical-sync-manager__form"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <label>
              Название:
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input"
                placeholder="Airbnb, Booking.com..."
              />
            </label>
            <label>
              URL календаря (.ics) *:
              <input
                type="url"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                className="input"
                placeholder="https://www.airbnb.com/calendar/ical/..."
              />
            </label>
            <label>
              Интервал синхронизации (часов):
              <input
                type="number"
                min={1}
                max={24}
                value={form.interval_hours ?? 6}
                onChange={(e) => setForm({ ...form, interval_hours: Number(e.target.value) })}
                className="input"
              />
            </label>
            <div className="ical-sync-manager__form-btns">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => addMutation.mutate(form)}
                disabled={!form.url || addMutation.isPending}
              >
                {addMutation.isPending ? 'Добавление...' : 'Добавить'}
              </button>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => setShowForm(false)}
              >
                Отмена
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isLoading ? (
        <p>Загрузка...</p>
      ) : syncs.length === 0 ? (
        <p className="ical-sync-manager__empty">Нет синхронизаций. Добавьте URL iCal-календаря.</p>
      ) : (
        <div className="ical-sync-manager__list">
          {syncs.map((sync) => (
            <div key={sync.id} className="ical-sync-item">
              <div className="ical-sync-item__info">
                <div className="ical-sync-item__name">{sync.name}</div>
                <a
                  href={sync.url}
                  className="ical-sync-item__url"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={12} /> {sync.url.length > 50 ? sync.url.slice(0, 50) + '...' : sync.url}
                </a>
                <div className="ical-sync-item__status">{formatLastSynced(sync)}</div>
              </div>
              <div className="ical-sync-item__actions">
                <button
                  type="button"
                  className="btn btn--sm btn--outline"
                  onClick={() => triggerMutation.mutate(sync.id)}
                  disabled={syncingId === sync.id}
                  title="Синхронизировать сейчас"
                >
                  <RefreshCw size={14} className={syncingId === sync.id ? 'spin' : ''} />
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  onClick={() => deleteMutation.mutate(sync.id)}
                  disabled={deleteMutation.isPending}
                  aria-label="Удалить"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

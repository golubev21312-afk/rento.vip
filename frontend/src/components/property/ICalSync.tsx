// ICalSync — управление синхронизацией iCal для хозяина объекта
// Список внешних calendar URL, добавление, ручной запуск, удаление

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, RefreshCw, Calendar, ExternalLink, Loader2, Copy, Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getICalSyncs, addICalSync, deleteICalSync, triggerICalSync } from '@/api/ical'
import type { ICalSync } from '@/api/types'

interface ICalSyncProps {
  propertyId: string
}

export default function ICalSyncSection({ propertyId }: ICalSyncProps) {
  const { t, i18n } = useTranslation('common')
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [hours, setHours] = useState(6)
  const [syncingId, setSyncingId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const exportUrl = `${window.location.origin}/api/properties/${propertyId}/calendar.ics`

  const { data: syncs = [], isLoading } = useQuery({
    queryKey: ['ical-syncs', propertyId],
    queryFn: () => getICalSyncs(propertyId),
  })

  const addMutation = useMutation({
    mutationFn: () => addICalSync(propertyId, { name, url, interval_hours: hours }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ical-syncs', propertyId] })
      setShowForm(false)
      setName('')
      setUrl('')
      setHours(6)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (syncId: string) => deleteICalSync(propertyId, syncId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ical-syncs', propertyId] })
    },
  })

  const handleTrigger = async (sync: ICalSync) => {
    setSyncingId(sync.id)
    try {
      await triggerICalSync(propertyId, sync.id)
      void queryClient.invalidateQueries({ queryKey: ['ical-syncs', propertyId] })
    } finally {
      setSyncingId(null)
    }
  }

  const handleCopyExport = () => {
    void navigator.clipboard.writeText(exportUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const formatLastSynced = (s: ICalSync): string => {
    if (!s.last_synced_at) return t('ical.never')
    const d = new Date(s.last_synced_at)
    return d.toLocaleString(i18n.language, { dateStyle: 'short', timeStyle: 'short' })
  }

  return (
    <section className="property-detail__section">
      <h2 className="property-detail__section-title">{t('ical.title')}</h2>

      {/* Экспорт ссылки для гостей */}
      <div className="ical-export-block">
        <div className="ical-export-block__label">
          <Calendar size={15} />
          {t('ical.export_label')}
        </div>
        <div className="ical-export-block__url">
          <code className="ical-url-code">{exportUrl}</code>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={handleCopyExport}
            title={t('ical.copy_link')}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
          <a
            href={exportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--ghost btn--sm"
            title={t('ical.open_ics')}
          >
            <ExternalLink size={14} />
          </a>
        </div>
      </div>

      {/* Заголовок + кнопка добавления */}
      <div className="ical-section__header">
        <h3 className="ical-section__title">{t('ical.external_calendars')}</h3>
        <button
          type="button"
          className="btn btn--sm btn--primary"
          onClick={() => setShowForm(!showForm)}
        >
          <Plus size={14} /> {t('ical.add')}
        </button>
      </div>

      {/* Форма добавления */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            className="ical-form"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <label className="form-label">
              {t('ical.source_name')}
              <input
                type="text"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Airbnb, Booking.com..."
              />
            </label>
            <label className="form-label">
              {t('ical.url_label')}
              <input
                type="url"
                className="input"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
              />
            </label>
            <label className="form-label">
              {t('ical.interval_label')}
              <input
                type="number"
                className="input"
                min={1}
                max={24}
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
              />
            </label>
            <div className="ical-form__btns">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => addMutation.mutate()}
                disabled={addMutation.isPending || !name || !url}
              >
                {addMutation.isPending ? (
                  <><Loader2 size={14} className="spin" /> {t('ical.adding')}</>
                ) : t('ical.add_sync')}
              </button>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => { setShowForm(false); setName(''); setUrl('') }}
              >
                {t('actions.cancel')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Список синков */}
      {isLoading ? (
        <div className="ical-loading">
          <Loader2 size={20} className="spin" />
        </div>
      ) : syncs.length === 0 ? (
        <p className="ical-empty">{t('ical.empty')}</p>
      ) : (
        <div className="ical-list">
          {syncs.map((sync) => (
            <motion.div
              key={sync.id}
              className="ical-item"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="ical-item__info">
                <span className="ical-item__name">{sync.name}</span>
                <span className="ical-item__url" title={sync.url}>{sync.url}</span>
                <span className="ical-item__meta">
                  {t('ical.synced_at')} {formatLastSynced(sync)} · {t('ical.every_hours', { n: sync.sync_interval_hours })}
                </span>
              </div>
              <div className="ical-item__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => handleTrigger(sync)}
                  disabled={syncingId === sync.id}
                  title={t('ical.sync_now')}
                >
                  {syncingId === sync.id
                    ? <Loader2 size={14} className="spin" />
                    : <RefreshCw size={14} />}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => deleteMutation.mutate(sync.id)}
                  disabled={deleteMutation.isPending}
                  title={t('actions.delete')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  )
}

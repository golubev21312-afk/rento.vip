// InlineEditor — inline-редактирование поля с AnimatePresence и optimistic update

import { useState, useRef, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Pencil, Check, X } from 'lucide-react'
import { inlineEditorVariants } from '@/animations/variants'

interface SelectOption {
  label: string
  value: string
}

interface InlineEditorProps {
  field: string
  value: string | number | boolean
  type?: 'text' | 'number' | 'textarea' | 'select' | 'toggle'
  options?: SelectOption[]
  onSave: (field: string, value: string | number | boolean) => Promise<void>
  canEdit: boolean
  label?: string
  className?: string
}

export default function InlineEditor({
  field,
  value,
  type = 'text',
  options,
  onSave,
  canEdit,
  label,
  className = '',
}: InlineEditorProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState<string | number | boolean>(value)
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>(null)

  // Фокус при входе в режим редактирования
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isEditing])

  // Обновляем draft при изменении внешнего value (после rollback или refresh)
  useEffect(() => {
    if (!isEditing) {
      setDraft(value)
    }
  }, [value, isEditing])

  const handleEdit = () => {
    setDraft(value)
    setIsEditing(true)
  }

  const handleCancel = () => {
    setDraft(value)
    setIsEditing(false)
  }

  const handleSave = async () => {
    if (draft === value) {
      setIsEditing(false)
      return
    }
    setSaving(true)
    try {
      await onSave(field, draft as string | number)
      setIsEditing(false)
    } catch {
      // rollback уже произведён в useInlineEdit
    } finally {
      setSaving(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && type !== 'textarea') {
      e.preventDefault()
      void handleSave()
    }
    if (e.key === 'Escape') {
      handleCancel()
    }
  }

  // Для toggle: немедленное сохранение без edit/cancel
  const handleToggle = async () => {
    if (!canEdit || saving) return
    setSaving(true)
    try {
      await onSave(field, !value)
    } finally {
      setSaving(false)
    }
  }

  if (type === 'toggle') {
    return (
      <div className={`inline-editor inline-editor--toggle ${className}`}>
        {label && <span className="inline-editor__label">{label}</span>}
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(value)}
          className={`toggle-switch ${value ? 'toggle-switch--on' : ''} ${saving ? 'toggle-switch--saving' : ''}`}
          onClick={() => void handleToggle()}
          disabled={!canEdit || saving}
          aria-label={label ?? field}
        >
          <span className="toggle-switch__thumb" />
        </button>
      </div>
    )
  }

  return (
    <div className={`inline-editor ${className}`}>
      {label && <span className="inline-editor__label">{label}</span>}

      <AnimatePresence mode="wait">
        {isEditing ? (
          <motion.div
            key="editing"
            className="inline-editor__editing"
            variants={inlineEditorVariants}
            initial="exit"
            animate="editing"
            exit="exit"
          >
            {type === 'textarea' ? (
              <textarea
                ref={inputRef as React.RefObject<HTMLTextAreaElement>}
                className="input inline-editor__input"
                value={String(draft)}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={4}
                disabled={saving}
              />
            ) : type === 'select' && options ? (
              <select
                ref={inputRef as React.RefObject<HTMLSelectElement>}
                className="input inline-editor__input"
                value={String(draft)}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={saving}
              >
                {options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                ref={inputRef as React.RefObject<HTMLInputElement>}
                type={type}
                className="input inline-editor__input"
                value={draft as string | number}
                onChange={(e) =>
                  setDraft(type === 'number' ? Number(e.target.value) : e.target.value)
                }
                onKeyDown={handleKeyDown}
                disabled={saving}
              />
            )}

            <div className="inline-editor__actions">
              <button
                className="btn-icon btn-icon--success"
                onClick={() => void handleSave()}
                disabled={saving}
                aria-label="Сохранить"
              >
                {saving ? (
                  <span className="spinner spinner--xs" />
                ) : (
                  <Check size={16} />
                )}
              </button>
              <button
                className="btn-icon btn-icon--danger"
                onClick={handleCancel}
                disabled={saving}
                aria-label="Отмена"
              >
                <X size={16} />
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="view"
            className="inline-editor__view"
            variants={inlineEditorVariants}
            initial="exit"
            animate="read"
            exit="exit"
          >
            <span className="inline-editor__value">
              {type === 'select' && options
                ? options.find((o) => o.value === String(value))?.label ?? String(value)
                : String(value)}
            </span>
            {canEdit && (
              <button
                className="btn-icon btn-icon--edit"
                onClick={handleEdit}
                aria-label={`Редактировать ${label ?? field}`}
              >
                <Pencil size={14} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

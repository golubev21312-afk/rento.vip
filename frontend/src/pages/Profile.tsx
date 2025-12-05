import { motion, AnimatePresence } from 'framer-motion'
import { useRef, useState, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Camera, Check, X, Edit2, AlertCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { pageVariants, inlineEditorVariants } from '@/animations/variants'
import { useAuthStore } from '@/store/authStore'
import { updateMe, uploadAvatar, uploadVerificationDocs } from '@/api/me'
import type { User } from '@/api/types'
import type { AxiosError } from 'axios'
import type { ApiError } from '@/api/types'

type ProfileForm = {
  name: string
  phone?: string
  locale: 'ru' | 'en' | 'de'
  timezone: string
}

const localeLabels: Record<string, string> = {
  ru: 'Русский',
  en: 'English',
  de: 'Deutsch',
}

export default function Profile() {
  const { t } = useTranslation()
  const { user, updateUser } = useAuthStore()
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const idDocRef = useRef<HTMLInputElement>(null)
  const selfieRef = useRef<HTMLInputElement>(null)
  const [avatarError, setAvatarError] = useState('')
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [verificationFiles, setVerificationFiles] = useState<{ idDoc?: File; selfie?: File }>({})
  const [verificationUploading, setVerificationUploading] = useState(false)
  const [verificationMsg, setVerificationMsg] = useState('')

  const handleVerificationSubmit = async () => {
    if (!verificationFiles.idDoc || !verificationFiles.selfie) return
    setVerificationUploading(true)
    setVerificationMsg('')
    try {
      await uploadVerificationDocs(verificationFiles.idDoc, verificationFiles.selfie)
      setVerificationMsg('Документы отправлены на проверку')
      setVerificationFiles({})
      await queryClient.invalidateQueries({ queryKey: ['me'] })
    } catch {
      setVerificationMsg('Ошибка загрузки документов')
    } finally {
      setVerificationUploading(false)
    }
  }

  const profileSchema = useMemo(
    () =>
      z.object({
        name: z.string().min(2, t('profile.name_min')).max(100),
        phone: z.string().max(50).optional(),
        locale: z.enum(['ru', 'en', 'de']),
        timezone: z.string().min(1),
      }),
    [t],
  )

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      locale: (user?.locale as 'ru' | 'en' | 'de') ?? 'ru',
      timezone: user?.timezone ?? 'Europe/Moscow',
    },
  })

  // ── Мутация обновления профиля ────────────────────────────
  const updateMutation = useMutation({
    mutationFn: (data: ProfileForm) =>
      updateMe({
        name: data.name,
        phone: data.phone || null,
        locale: data.locale,
        timezone: data.timezone,
      }),
    onSuccess: (updated: User) => {
      updateUser(updated)
      reset({
        name: updated.name,
        phone: updated.phone ?? '',
        locale: (updated.locale as 'ru' | 'en' | 'de') ?? 'ru',
        timezone: updated.timezone,
      })
      setEditMode(false)
      setSuccessMsg(t('profile.updated'))
      setTimeout(() => setSuccessMsg(''), 3000)
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  })

  // ── Мутация загрузки аватара ──────────────────────────────
  const avatarMutation = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: (data) => {
      updateUser({ avatar_url: data.avatar_url })
      setAvatarPreview(null)
      setAvatarError('')
    },
    onError: (err: AxiosError<ApiError>) => {
      setAvatarError(err.response?.data?.error ?? t('profile.avatar_error'))
      setAvatarPreview(null)
    },
  })

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError(t('profile.file_too_large'))
      return
    }

    const reader = new FileReader()
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string)
    reader.readAsDataURL(file)

    avatarMutation.mutate(file)
  }

  const onSubmit = (data: ProfileForm) => {
    updateMutation.mutate(data)
  }

  const handleCancel = () => {
    reset()
    setEditMode(false)
  }

  if (!user) return null

  const avatarSrc = avatarPreview ?? user.avatar_url

  const roleLabel =
    user.role === 'host'
      ? t('profile.role_host')
      : user.role === 'admin'
        ? t('profile.role_admin')
        : t('profile.role_guest')

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div
        style={{
          maxWidth: 720,
          margin: '0 auto',
          padding: 'var(--space-10) var(--space-6)',
        }}
      >
        <h1
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'var(--text-4xl)',
            fontWeight: 300,
            marginBottom: 'var(--space-8)',
            color: 'var(--color-text-primary)',
            letterSpacing: '-0.01em',
          }}
        >
          {t('profile.title')}
        </h1>

        {/* Карточка профиля */}
        <div
          style={{
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-2xl)',
            boxShadow: 'var(--shadow-md)',
            overflow: 'hidden',
          }}
        >
          {/* Шапка с аватаром */}
          <div
            style={{
              background: 'linear-gradient(135deg, var(--color-dark) 0%, var(--color-accent-dark) 100%)',
              padding: 'var(--space-10) var(--space-8)',
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-6)',
            }}
          >
            {/* Аватар */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '50%',
                  border: '3px solid rgba(255,255,255,0.3)',
                  overflow: 'hidden',
                  background: 'var(--color-bg-tertiary)',
                  position: 'relative',
                }}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={user.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 'var(--text-4xl)',
                      fontFamily: 'var(--font-heading)',
                      fontWeight: 700,
                      color: 'var(--color-accent)',
                    }}
                  >
                    {user.name[0]?.toUpperCase()}
                  </div>
                )}

                {/* Оверлей при загрузке */}
                {avatarMutation.isPending && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'rgba(0,0,0,0.5)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        border: '2px solid rgba(255,255,255,0.4)',
                        borderTopColor: '#fff',
                        borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite',
                        display: 'block',
                      }}
                    />
                  </div>
                )}
              </div>

              <button
                onClick={() => fileInputRef.current?.click()}
                aria-label={user.avatar_url ? t('profile.change_avatar') : t('profile.upload_avatar')}
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: 'var(--color-accent)',
                  border: '2px solid white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#fff',
                }}
              >
                <Camera size={14} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleAvatarChange}
                style={{ display: 'none' }}
                aria-label={t('profile.upload_avatar')}
              />
            </div>

            <div>
              <h2
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontSize: 'var(--text-2xl)',
                  fontWeight: 700,
                  color: '#ffffff',
                  marginBottom: 'var(--space-1)',
                }}
              >
                {user.name}
              </h2>
              <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 'var(--text-sm)' }}>
                {user.email}
              </p>
              <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '2px var(--space-3)',
                    borderRadius: 'var(--radius-full)',
                    background: 'rgba(255,255,255,0.15)',
                    color: 'rgba(255,255,255,0.9)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                  }}
                >
                  {roleLabel}
                </span>
                {user.verified && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '2px var(--space-3)',
                      borderRadius: 'var(--radius-full)',
                      background: 'rgba(45, 122, 79, 0.3)',
                      color: '#6fcf97',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                    }}
                  >
                    <Check size={10} /> {t('profile.verified')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Ошибка аватара */}
          <AnimatePresence>
            {avatarError && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                  padding: 'var(--space-3) var(--space-6)',
                  background: 'var(--color-error-light)',
                  color: 'var(--color-error)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                <AlertCircle size={16} />
                {avatarError}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Сообщение об успехе */}
          <AnimatePresence>
            {successMsg && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                  padding: 'var(--space-3) var(--space-6)',
                  background: 'var(--color-success-light)',
                  color: 'var(--color-success)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                <Check size={16} />
                {successMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Форма профиля */}
          <form onSubmit={handleSubmit(onSubmit)} style={{ padding: 'var(--space-8)' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 'var(--space-6)',
              }}
            >
              <h3
                style={{
                  fontSize: 'var(--text-lg)',
                  fontWeight: 600,
                  color: 'var(--color-text-primary)',
                }}
              >
                {t('profile.personal_data')}
              </h3>

              <AnimatePresence mode="wait">
                {!editMode ? (
                  <motion.button
                    key="edit"
                    variants={inlineEditorVariants}
                    initial="read"
                    animate="read"
                    exit="editing"
                    type="button"
                    onClick={() => setEditMode(true)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-2)',
                      padding: 'var(--space-2) var(--space-4)',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)',
                      background: 'none',
                      cursor: 'pointer',
                      color: 'var(--color-text-secondary)',
                      fontSize: 'var(--text-sm)',
                      fontWeight: 500,
                    }}
                  >
                    <Edit2 size={14} />
                    {t('actions.edit')}
                  </motion.button>
                ) : (
                  <motion.div
                    key="actions"
                    variants={inlineEditorVariants}
                    initial="read"
                    animate="editing"
                    exit="read"
                    style={{ display: 'flex', gap: 'var(--space-2)' }}
                  >
                    <button
                      type="button"
                      onClick={handleCancel}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--space-1)',
                        padding: 'var(--space-2) var(--space-3)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-border)',
                        background: 'none',
                        cursor: 'pointer',
                        color: 'var(--color-text-secondary)',
                        fontSize: 'var(--text-sm)',
                      }}
                    >
                      <X size={14} /> {t('actions.cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={!isDirty || updateMutation.isPending}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--space-1)',
                        padding: 'var(--space-2) var(--space-3)',
                        borderRadius: 'var(--radius-md)',
                        border: 'none',
                        background:
                          !isDirty || updateMutation.isPending
                            ? 'var(--color-text-muted)'
                            : 'var(--color-accent)',
                        cursor:
                          !isDirty || updateMutation.isPending ? 'not-allowed' : 'pointer',
                        color: '#fff',
                        fontSize: 'var(--text-sm)',
                        fontWeight: 600,
                      }}
                    >
                      <Check size={14} /> {t('actions.save')}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {updateMutation.isError && (
              <div
                role="alert"
                style={{
                  padding: 'var(--space-3) var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-error-light)',
                  color: 'var(--color-error)',
                  fontSize: 'var(--text-sm)',
                  marginBottom: 'var(--space-5)',
                  display: 'flex',
                  gap: 'var(--space-2)',
                  alignItems: 'center',
                }}
              >
                <AlertCircle size={16} />
                {(updateMutation.error as AxiosError<ApiError>)?.response?.data?.error ??
                  t('profile.update_error')}
              </div>
            )}

            <div style={{ display: 'grid', gap: 'var(--space-5)' }}>
              <div>
                <label style={labelStyle} htmlFor="profile-name">
                  {t('auth.name')}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  disabled={!editMode}
                  {...register('name')}
                  style={{
                    ...inputStyle,
                    background: editMode ? 'var(--color-bg-primary)' : 'var(--color-bg-secondary)',
                    borderColor: errors.name ? 'var(--color-error)' : 'var(--color-border)',
                    cursor: editMode ? 'text' : 'default',
                  }}
                />
                {errors.name && <p style={errorStyle}>{errors.name.message}</p>}
              </div>

              <div>
                <label style={labelStyle} htmlFor="profile-phone">
                  {t('profile.phone')}
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  placeholder={editMode ? '+7 (999) 999-99-99' : '—'}
                  disabled={!editMode}
                  {...register('phone')}
                  style={{
                    ...inputStyle,
                    background: editMode ? 'var(--color-bg-primary)' : 'var(--color-bg-secondary)',
                    borderColor: 'var(--color-border)',
                    cursor: editMode ? 'text' : 'default',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
                <div>
                  <label style={labelStyle} htmlFor="profile-locale">
                    {t('profile.language')}
                  </label>
                  <select
                    id="profile-locale"
                    disabled={!editMode}
                    {...register('locale')}
                    style={{
                      ...inputStyle,
                      background: editMode
                        ? 'var(--color-bg-primary)'
                        : 'var(--color-bg-secondary)',
                      cursor: editMode ? 'pointer' : 'default',
                    }}
                  >
                    {Object.entries(localeLabels).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle} htmlFor="profile-timezone">
                    {t('profile.timezone')}
                  </label>
                  <input
                    id="profile-timezone"
                    type="text"
                    disabled={!editMode}
                    placeholder="Europe/Moscow"
                    {...register('timezone')}
                    style={{
                      ...inputStyle,
                      background: editMode
                        ? 'var(--color-bg-primary)'
                        : 'var(--color-bg-secondary)',
                      cursor: editMode ? 'text' : 'default',
                    }}
                  />
                </div>
              </div>
            </div>
          </form>

          {/* Статическая информация */}
          <div
            style={{
              padding: 'var(--space-6) var(--space-8)',
              borderTop: '1px solid var(--color-divider)',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 'var(--space-4)',
            }}
          >
            <InfoItem label="Email" value={user.email} />
            <InfoItem label={t('profile.role')} value={roleLabel} />
            <InfoItem
              label={t('profile.email_verified')}
              value={user.verified ? t('profile.email_yes') : t('profile.email_no')}
              valueColor={user.verified ? 'var(--color-success)' : 'var(--color-warning)'}
            />
            <InfoItem
              label={t('profile.registered_at')}
              value={new Date(user.created_at).toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            />
          </div>
        </div>
      </div>

      {/* Верификация гостя */}
      {user.role === 'guest' && (
        <div style={{
          maxWidth: 720,
          margin: '0 auto',
          background: 'var(--color-bg-elevated)',
          borderRadius: 'var(--radius-2xl)',
          border: '1px solid var(--color-border)',
          padding: 'var(--space-6) var(--space-8)',
          marginTop: 'var(--space-6)',
        }}>
          <h2 style={{ fontSize: 'var(--text-xl)', fontWeight: 600, margin: '0 0 var(--space-4)' }}>
            Верификация личности
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <span style={{
              fontSize: 13, padding: '4px 10px', borderRadius: 20,
              background: user.guest_verification_status === 'verified' ? '#dcfce7' : user.guest_verification_status === 'pending' ? '#fef9c3' : '#f3f4f6',
              color: user.guest_verification_status === 'verified' ? '#166534' : user.guest_verification_status === 'pending' ? '#854d0e' : '#374151',
            }}>
              {user.guest_verification_status === 'verified' ? '✓ Верифицирован' :
               user.guest_verification_status === 'pending' ? '⏳ На рассмотрении' :
               user.guest_verification_status === 'rejected' ? '✗ Отклонено — загрузите снова' : '○ Не верифицирован'}
            </span>
          </div>
          {(user.guest_verification_status === 'none' || user.guest_verification_status === 'rejected' || !user.guest_verification_status) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={labelStyle}>Документ (паспорт/ID) *</label>
                <input
                  ref={idDocRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  style={{ display: 'none' }}
                  onChange={(e) => setVerificationFiles((f) => ({ ...f, idDoc: e.target.files?.[0] }))}
                />
                <button className="btn btn--ghost btn--sm" onClick={() => idDocRef.current?.click()}>
                  {verificationFiles.idDoc ? verificationFiles.idDoc.name : 'Выбрать файл'}
                </button>
              </div>
              <div>
                <label style={labelStyle}>Селфи с документом *</label>
                <input
                  ref={selfieRef}
                  type="file"
                  accept=".jpg,.jpeg,.png"
                  style={{ display: 'none' }}
                  onChange={(e) => setVerificationFiles((f) => ({ ...f, selfie: e.target.files?.[0] }))}
                />
                <button className="btn btn--ghost btn--sm" onClick={() => selfieRef.current?.click()}>
                  {verificationFiles.selfie ? verificationFiles.selfie.name : 'Выбрать файл'}
                </button>
              </div>
              {verificationMsg && (
                <p style={{ fontSize: 13, color: verificationMsg.includes('Ошибка') ? 'var(--color-error)' : 'var(--color-success)' }}>
                  {verificationMsg}
                </p>
              )}
              <button
                className="btn btn--primary btn--sm"
                disabled={!verificationFiles.idDoc || !verificationFiles.selfie || verificationUploading}
                onClick={() => void handleVerificationSubmit()}
              >
                {verificationUploading ? 'Отправка...' : 'Отправить на проверку'}
              </button>
            </div>
          )}
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </motion.main>
  )
}

function InfoItem({
  label,
  value,
  valueColor,
}: {
  label: string
  value: string
  valueColor?: string
}) {
  return (
    <div>
      <p
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--color-text-muted)',
          marginBottom: 4,
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        {label}
      </p>
      <p
        style={{
          fontSize: 'var(--text-sm)',
          color: valueColor ?? 'var(--color-text-primary)',
          fontWeight: 500,
        }}
      >
        {value}
      </p>
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 'var(--text-sm)',
  fontWeight: 500,
  color: 'var(--color-text-secondary)',
  marginBottom: 'var(--space-2)',
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: 'var(--space-3) var(--space-4)',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--color-border)',
  color: 'var(--color-text-primary)',
  fontSize: 'var(--text-sm)',
  outline: 'none',
  transition: 'border-color var(--transition-fast), background-color var(--transition-fast)',
  boxSizing: 'border-box',
}

const errorStyle: React.CSSProperties = {
  marginTop: 'var(--space-1)',
  fontSize: 'var(--text-xs)',
  color: 'var(--color-error)',
}

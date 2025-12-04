import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState, useMemo } from 'react'
import { Eye, EyeSlash, House, Key } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { pageVariants } from '@/animations/variants'
import { useAuthStore } from '@/store/authStore'
import { register as apiRegister, login } from '@/api/auth'
import type { AxiosError } from 'axios'
import type { ApiError } from '@/api/types'

type FormValues = {
  name: string
  email: string
  password: string
  confirmPassword: string
  role: 'guest' | 'host'
}

export default function Register() {
  const { t } = useTranslation('common')
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)

  const schema = useMemo(
    () =>
      z
        .object({
          name: z.string().min(2, t('auth.name_min')).max(100),
          email: z.string().email(t('auth.email_invalid')),
          password: z.string().min(8, t('auth.password_min')).max(128),
          confirmPassword: z.string(),
          role: z.enum(['guest', 'host']),
        })
        .refine((d) => d.password === d.confirmPassword, {
          message: t('auth.passwords_mismatch'),
          path: ['confirmPassword'],
        }),
    [t],
  )

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    watch,
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'guest' },
  })

  const role = watch('role')

  const onSubmit = async (values: FormValues) => {
    setServerError('')
    try {
      await apiRegister({
        email: values.email,
        password: values.password,
        name: values.name,
        role: values.role,
      })
      try {
        const loginData = await login({ email: values.email, password: values.password })
        setAuth(loginData.user, loginData.access_token)
        navigate('/')
      } catch {
        setSuccess(true)
      }
    } catch (err) {
      const axiosErr = err as AxiosError<ApiError>
      setServerError(axiosErr.response?.data?.error ?? t('auth.register_error'))
    }
  }

  // Экран успеха
  if (success) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--space-8) var(--space-6)',
          background: 'var(--color-bg)',
        }}>
          <div style={{ textAlign: 'center', maxWidth: 400 }}>
            <div style={{
              width: 72, height: 72,
              borderRadius: '50%',
              background: 'var(--color-accent-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto var(--space-8)',
            }}>
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <path d="M6 16l8 8 12-14" stroke="var(--color-accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h1 style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'var(--text-4xl)',
              fontWeight: 300,
              color: 'var(--color-text-primary)',
              marginBottom: 'var(--space-4)',
              letterSpacing: '-0.01em',
            }}>
              {t('auth.account_created')}
            </h1>
            <p style={{
              color: 'var(--color-text-secondary)',
              marginBottom: 'var(--space-8)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {t('auth.check_email')}
            </p>
            <Link to="/login" style={{
              display: 'inline-block',
              padding: 'var(--space-3) var(--space-8)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-accent)',
              color: '#fff',
              fontWeight: 500,
              textDecoration: 'none',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {t('auth.login_link')}
            </Link>
          </div>
        </div>
      </motion.main>
    )
  }

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ minHeight: '100vh', display: 'flex' }}
    >
      {/* Левая панель — фото */}
      <div className="auth-photo-panel" style={{
        flex: '0 0 40%',
        position: 'relative',
        overflow: 'hidden',
        background: 'var(--color-dark)',
      }}>
        <img
          src="/images/греция.jpg"
          alt=""
          aria-hidden="true"
          style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.55 }}
        />
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to bottom, rgba(15,15,14,0.2) 0%, rgba(15,15,14,0.75) 100%)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: 'var(--space-12)',
        }}>
          <Link to="/" style={{ textDecoration: 'none' }}>
            <span style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'var(--text-2xl)',
              fontWeight: 300,
              color: '#FAFAF8',
              letterSpacing: '0.02em',
            }}>
              Rentfolio<span style={{ color: 'var(--color-accent-light)' }}>·</span>
            </span>
          </Link>
          <p style={{
            marginTop: 'var(--space-6)',
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 'var(--text-3xl)',
            fontWeight: 300,
            color: '#FAFAF8',
            lineHeight: 1.3,
            letterSpacing: '-0.01em',
          }}>
            {t('auth.register_tagline', 'Начни своё путешествие с Rentfolio')}
          </p>
        </div>
      </div>

      {/* Правая панель — форма */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-10) var(--space-8)',
        background: 'var(--color-bg)',
        overflowY: 'auto',
      }}>
        {/* Лого на мобайле */}
        <div className="auth-mobile-logo">
          <Link to="/" style={{ textDecoration: 'none' }}>
            <span style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'var(--text-2xl)',
              fontWeight: 300,
              color: 'var(--color-text-primary)',
            }}>
              Rentfolio<span style={{ color: 'var(--color-accent)' }}>·</span>
            </span>
          </Link>
        </div>

        <div style={{ width: '100%', maxWidth: 440 }}>
          {/* Заголовок */}
          <div style={{ marginBottom: 'var(--space-8)' }}>
            <h1 style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'var(--text-4xl)',
              fontWeight: 300,
              color: 'var(--color-text-primary)',
              marginBottom: 'var(--space-2)',
              letterSpacing: '-0.01em',
            }}>
              {t('auth.create_account')}
            </h1>
            <p style={{
              color: 'var(--color-text-secondary)',
              fontSize: 'var(--text-sm)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {t('auth.register_subtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            {/* Тип аккаунта */}
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <label style={labelStyle}>{t('auth.account_type')}</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                {(['guest', 'host'] as const).map((r) => (
                  <label key={r} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-3)',
                    padding: 'var(--space-4)',
                    borderRadius: 'var(--radius-md)',
                    border: `1.5px solid ${role === r ? 'var(--color-accent)' : 'var(--color-border)'}`,
                    background: role === r ? 'var(--color-accent-subtle)' : 'var(--color-surface)',
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)',
                  }}>
                    <input type="radio" value={r} {...register('role')} style={{ display: 'none' }} />
                    <span style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: role === r ? 'var(--color-accent)' : 'var(--color-bg-secondary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0, transition: 'all var(--transition-fast)',
                    }}>
                      {r === 'guest'
                        ? <House size={18} weight="regular" color={role === r ? '#fff' : 'var(--color-text-muted)'} />
                        : <Key size={18} weight="regular" color={role === r ? '#fff' : 'var(--color-text-muted)'} />}
                    </span>
                    <div>
                      <div style={{ fontSize: 'var(--text-sm)', fontWeight: 500, color: 'var(--color-text-primary)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
                        {r === 'guest' ? t('auth.role_guest') : t('auth.role_host')}
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
                        {r === 'guest' ? t('auth.role_guest_desc') : t('auth.role_host_desc')}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Имя */}
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={labelStyle} htmlFor="name">{t('auth.name')}</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                placeholder={t('auth.name_placeholder')}
                {...register('name')}
                style={{
                  ...inputStyle,
                  borderColor: errors.name ? 'var(--color-error)' : 'var(--color-border)',
                }}
                aria-invalid={!!errors.name}
              />
              {errors.name && <p style={errorStyle}>{errors.name.message}</p>}
            </div>

            {/* Email */}
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={labelStyle} htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                {...register('email')}
                style={{
                  ...inputStyle,
                  borderColor: errors.email ? 'var(--color-error)' : 'var(--color-border)',
                }}
                aria-invalid={!!errors.email}
              />
              {errors.email && <p style={errorStyle}>{errors.email.message}</p>}
            </div>

            {/* Пароль */}
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={labelStyle} htmlFor="password">{t('auth.password')}</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('auth.password_placeholder')}
                  {...register('password')}
                  style={{
                    ...inputStyle,
                    paddingRight: 44,
                    borderColor: errors.password ? 'var(--color-error)' : 'var(--color-border)',
                  }}
                  aria-invalid={!!errors.password}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t('auth.hide_password') : t('auth.show_password')}
                  style={eyeBtn}
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p style={errorStyle}>{errors.password.message}</p>}
            </div>

            {/* Подтверждение пароля */}
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <label style={labelStyle} htmlFor="confirmPassword">{t('auth.confirm_password')}</label>
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder={t('auth.repeat_placeholder')}
                {...register('confirmPassword')}
                style={{
                  ...inputStyle,
                  borderColor: errors.confirmPassword ? 'var(--color-error)' : 'var(--color-border)',
                }}
                aria-invalid={!!errors.confirmPassword}
              />
              {errors.confirmPassword && <p style={errorStyle}>{errors.confirmPassword.message}</p>}
            </div>

            {serverError && (
              <div role="alert" style={alertStyle}>{serverError}</div>
            )}

            <button type="submit" disabled={isSubmitting} style={submitBtn(isSubmitting)}>
              {isSubmitting ? <Spinner /> : t('auth.create_account')}
            </button>
          </form>

          {/* Разделитель */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', margin: 'var(--space-6) 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
              {t('auth.or', 'или')}
            </span>
            <div style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
          </div>

          <p style={{ textAlign: 'center', fontSize: 'var(--text-sm)', color: 'var(--color-text-secondary)', fontFamily: "'DM Sans', system-ui, sans-serif" }}>
            {t('auth.have_account')}{' '}
            <Link to="/login" style={{ color: 'var(--color-accent)', fontWeight: 500, textDecoration: 'none' }}>
              {t('auth.login_link')}
            </Link>
          </p>
        </div>
      </div>

      <style>{`
        .auth-photo-panel { display: flex; }
        .auth-mobile-logo { display: none; margin-bottom: var(--space-8); }
        @media (max-width: 768px) {
          .auth-photo-panel { display: none !important; }
          .auth-mobile-logo { display: block; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </motion.main>
  )
}

// ── Утилиты ──────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <span style={{
      width: 18, height: 18,
      border: '2px solid rgba(255,255,255,0.35)',
      borderTopColor: '#fff',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite',
      display: 'inline-block',
    }} />
  )
}

// ── Стили ─────────────────────────────────────────────────────────────────────

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 'var(--text-xs)',
  fontWeight: 500,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: 'var(--color-text-muted)',
  marginBottom: 'var(--space-2)',
  fontFamily: "'DM Sans', system-ui, sans-serif",
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: 'var(--space-3) var(--space-4)',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--color-border)',
  background: 'var(--color-surface)',
  color: 'var(--color-text-primary)',
  fontSize: 'var(--text-base)',
  outline: 'none',
  transition: 'border-color var(--transition-fast)',
  boxSizing: 'border-box',
  fontFamily: "'DM Sans', system-ui, sans-serif",
}

const errorStyle: React.CSSProperties = {
  marginTop: 'var(--space-1)',
  fontSize: 'var(--text-xs)',
  color: 'var(--color-error)',
  fontFamily: "'DM Sans', system-ui, sans-serif",
}

const alertStyle: React.CSSProperties = {
  padding: 'var(--space-3) var(--space-4)',
  borderRadius: 'var(--radius-md)',
  background: '#FEF2F2',
  color: '#DC2626',
  fontSize: 'var(--text-sm)',
  marginBottom: 'var(--space-5)',
  fontFamily: "'DM Sans', system-ui, sans-serif",
}

const eyeBtn: React.CSSProperties = {
  position: 'absolute',
  right: 12,
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'none',
  border: 'none',
  cursor: 'pointer',
  color: 'var(--color-text-muted)',
  padding: 0,
  display: 'flex',
  alignItems: 'center',
}

function submitBtn(disabled: boolean): React.CSSProperties {
  return {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--space-2)',
    padding: 'var(--space-4)',
    borderRadius: 'var(--radius-md)',
    background: disabled ? 'var(--color-text-muted)' : 'var(--color-accent)',
    color: '#ffffff',
    fontWeight: 500,
    fontSize: 'var(--text-base)',
    border: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'background-color var(--transition-fast)',
    fontFamily: "'DM Sans', system-ui, sans-serif",
    letterSpacing: '0.02em',
  }
}

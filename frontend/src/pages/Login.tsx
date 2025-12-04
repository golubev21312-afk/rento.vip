import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState, useMemo } from 'react'
import { Eye, EyeSlash } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import { pageVariants } from '@/animations/variants'
import { useAuthStore } from '@/store/authStore'
import { login } from '@/api/auth'
import type { AxiosError } from 'axios'
import type { ApiError } from '@/api/types'

type FormValues = { email: string; password: string }

export default function Login() {
  const { t } = useTranslation('common')
  const navigate = useNavigate()
  const location = useLocation()
  const { setAuth } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState('')

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/'

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().email(t('auth.email_invalid')),
        password: z.string().min(8, t('auth.password_min')),
      }),
    [t],
  )

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormValues) => {
    setServerError('')
    try {
      const data = await login(values)
      setAuth(data.user, data.access_token)
      navigate(from, { replace: true })
    } catch (err) {
      const axiosErr = err as AxiosError<ApiError>
      setServerError(axiosErr.response?.data?.error ?? t('auth.login_error'))
    }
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
      {/* Левая панель — атмосферное фото */}
      <div className="auth-photo-panel" style={{
        flex: '0 0 45%',
        position: 'relative',
        overflow: 'hidden',
        background: 'var(--color-dark)',
      }}>
        <img
          src="/images/default.jpg"
          alt=""
          aria-hidden="true"
          style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.6 }}
        />
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to bottom, rgba(15,15,14,0.3) 0%, rgba(15,15,14,0.7) 100%)',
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
            fontSize: 'var(--text-4xl)',
            fontWeight: 300,
            color: '#FAFAF8',
            lineHeight: 1.2,
            letterSpacing: '-0.01em',
          }}>
            {t('auth.photo_tagline', 'Найди своё идеальное место')}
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
        padding: 'var(--space-12) var(--space-8)',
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
              letterSpacing: '0.02em',
            }}>
              Rentfolio<span style={{ color: 'var(--color-accent)' }}>·</span>
            </span>
          </Link>
        </div>

        <div style={{ width: '100%', maxWidth: 400 }}>
          {/* Заголовок */}
          <div style={{ marginBottom: 'var(--space-10)' }}>
            <h1 style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: 'var(--text-4xl)',
              fontWeight: 300,
              color: 'var(--color-text-primary)',
              marginBottom: 'var(--space-2)',
              letterSpacing: '-0.01em',
            }}>
              {t('auth.welcome')}
            </h1>
            <p style={{
              color: 'var(--color-text-secondary)',
              fontSize: 'var(--text-sm)',
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {t('auth.login_subtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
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
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-2)' }}>
                <label style={{ ...labelStyle, marginBottom: 0 }} htmlFor="password">
                  {t('auth.password')}
                </label>
                <Link to="/forgot-password" style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--color-accent)',
                  textDecoration: 'none',
                  fontFamily: "'DM Sans', system-ui, sans-serif",
                }}>
                  {t('auth.forgot_password')}
                </Link>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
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

            {/* Серверная ошибка */}
            {serverError && (
              <div role="alert" style={alertStyle}>{serverError}</div>
            )}

            {/* Кнопка */}
            <button type="submit" disabled={isSubmitting} style={submitBtn(isSubmitting)}>
              {isSubmitting ? <Spinner /> : t('nav.login')}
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
            {t('auth.no_account')}{' '}
            <Link to="/register" style={{ color: 'var(--color-accent)', fontWeight: 500, textDecoration: 'none' }}>
              {t('auth.register_link')}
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

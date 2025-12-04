import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { Eye, EyeOff, KeyRound, CheckCircle, XCircle } from 'lucide-react'
import { pageVariants } from '@/animations/variants'
import { resetPassword } from '@/api/auth'
import type { AxiosError } from 'axios'
import type { ApiError } from '@/api/types'

const schema = z
  .object({
    password: z.string().min(8, 'Пароль не менее 8 символов').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Пароли не совпадают',
    path: ['confirmPassword'],
  })

type FormValues = z.infer<typeof schema>

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') ?? ''
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState('')
  const [success, setSuccess] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  if (!token) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div style={centeredLayout}>
          <XCircle size={48} color="var(--color-error)" style={{ marginBottom: 'var(--space-4)' }} />
          <h1 style={headingStyle}>Недействительная ссылка</h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
            Ссылка для сброса пароля недействительна или устарела.
          </p>
          <Link to="/forgot-password" style={accentLinkStyle}>
            Запросить новую ссылку
          </Link>
        </div>
      </motion.main>
    )
  }

  if (success) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div style={centeredLayout}>
          <CheckCircle size={48} color="var(--color-success)" style={{ marginBottom: 'var(--space-4)' }} />
          <h1 style={headingStyle}>Пароль изменён</h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)' }}>
            Новый пароль успешно установлен. Войдите в аккаунт.
          </p>
          <button
            onClick={() => navigate('/login', { replace: true })}
            style={primaryBtnStyle}
          >
            Войти
          </button>
        </div>
      </motion.main>
    )
  }

  const onSubmit = async (values: FormValues) => {
    setServerError('')
    try {
      await resetPassword(token, values.password)
      setSuccess(true)
    } catch (err) {
      const axiosErr = err as AxiosError<ApiError>
      setServerError(axiosErr.response?.data?.error ?? 'Ошибка сброса пароля')
    }
  }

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
          minHeight: 'calc(100vh - var(--navbar-height))',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'var(--space-8) var(--space-6)',
          background: 'var(--color-bg-secondary)',
        }}
      >
        <div style={cardStyle}>
          <div style={{ textAlign: 'center', marginBottom: 'var(--space-8)' }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: 'var(--color-accent-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto var(--space-4)',
              }}
            >
              <KeyRound size={22} color="var(--color-accent)" />
            </div>
            <h1 style={headingStyle}>Новый пароль</h1>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
              Введите новый пароль для вашего аккаунта
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            {/* Новый пароль */}
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label style={labelStyle} htmlFor="password">
                Новый пароль
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Минимум 8 символов"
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
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  style={eyeBtnStyle}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password && <p style={errorStyle}>{errors.password.message}</p>}
            </div>

            {/* Подтверждение */}
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <label style={labelStyle} htmlFor="confirmPassword">
                Подтвердите пароль
              </label>
              <input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Повторите пароль"
                {...register('confirmPassword')}
                style={{
                  ...inputStyle,
                  borderColor: errors.confirmPassword ? 'var(--color-error)' : 'var(--color-border)',
                }}
                aria-invalid={!!errors.confirmPassword}
              />
              {errors.confirmPassword && (
                <p style={errorStyle}>{errors.confirmPassword.message}</p>
              )}
            </div>

            {serverError && (
              <div role="alert" style={alertStyle}>
                {serverError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                ...primaryBtnStyle,
                width: '100%',
                opacity: isSubmitting ? 0.7 : 1,
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
              }}
            >
              {isSubmitting ? <span style={spinnerStyle} /> : 'Сохранить пароль'}
            </button>
          </form>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </motion.main>
  )
}

// ── Стили ─────────────────────────────────────────────────────

const centeredLayout: React.CSSProperties = {
  minHeight: 'calc(100vh - var(--navbar-height))',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 'var(--space-8) var(--space-6)',
  textAlign: 'center',
}

const cardStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: 440,
  background: 'var(--color-bg-elevated)',
  borderRadius: 'var(--radius-2xl)',
  border: '1px solid var(--color-border)',
  boxShadow: 'var(--shadow-lg)',
  padding: 'var(--space-10) var(--space-8)',
}

const headingStyle: React.CSSProperties = {
  fontFamily: 'var(--font-heading)',
  fontSize: 'var(--text-3xl)',
  fontWeight: 700,
  color: 'var(--color-text-primary)',
  marginBottom: 'var(--space-2)',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 'var(--text-sm)',
  fontWeight: 500,
  color: 'var(--color-text-primary)',
  marginBottom: 'var(--space-2)',
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: 'var(--space-3) var(--space-4)',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--color-border)',
  background: 'var(--color-bg-primary)',
  color: 'var(--color-text-primary)',
  fontSize: 'var(--text-base)',
  outline: 'none',
  transition: 'border-color var(--transition-fast)',
  boxSizing: 'border-box',
}

const errorStyle: React.CSSProperties = {
  marginTop: 'var(--space-1)',
  fontSize: 'var(--text-xs)',
  color: 'var(--color-error)',
}

const alertStyle: React.CSSProperties = {
  padding: 'var(--space-3) var(--space-4)',
  borderRadius: 'var(--radius-md)',
  background: 'var(--color-error-light)',
  color: 'var(--color-error)',
  fontSize: 'var(--text-sm)',
  marginBottom: 'var(--space-5)',
}

const primaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 'var(--space-2)',
  padding: 'var(--space-3) var(--space-8)',
  borderRadius: 'var(--radius-lg)',
  background: 'var(--color-accent)',
  color: '#ffffff',
  fontWeight: 600,
  fontSize: 'var(--text-base)',
  border: 'none',
  cursor: 'pointer',
  transition: 'background-color var(--transition-fast)',
}

const accentLinkStyle: React.CSSProperties = {
  color: 'var(--color-accent)',
  fontWeight: 600,
  textDecoration: 'none',
  fontSize: 'var(--text-sm)',
}

const eyeBtnStyle: React.CSSProperties = {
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
}

const spinnerStyle: React.CSSProperties = {
  width: 20,
  height: 20,
  border: '2px solid rgba(255,255,255,0.4)',
  borderTopColor: '#fff',
  borderRadius: '50%',
  animation: 'spin 0.8s linear infinite',
  display: 'block',
}

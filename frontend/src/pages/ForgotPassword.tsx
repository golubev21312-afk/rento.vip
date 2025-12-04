import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useState } from 'react'
import { Mail, ArrowLeft } from 'lucide-react'
import { pageVariants } from '@/animations/variants'
import { forgotPassword } from '@/api/auth'

const schema = z.object({
  email: z.string().email('Неверный формат email'),
})

type FormValues = z.infer<typeof schema>

export default function ForgotPassword() {
  const [sent, setSent] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormValues) => {
    await forgotPassword(values.email)
    // Всегда показываем success — сервер не раскрывает наличие email
    setSent(true)
  }

  if (sent) {
    return (
      <motion.main variants={pageVariants} initial="initial" animate="animate" exit="exit">
        <div style={centeredLayout}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'var(--color-accent-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto var(--space-6)',
            }}
          >
            <Mail size={28} color="var(--color-accent)" />
          </div>
          <h1 style={headingStyle}>Проверьте почту</h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: 'var(--space-6)', textAlign: 'center' }}>
            Если этот email зарегистрирован, мы отправили ссылку для сброса пароля.
          </p>
          <Link to="/login" style={backLinkStyle}>
            <ArrowLeft size={16} />
            Вернуться ко входу
          </Link>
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
              <Mail size={22} color="var(--color-accent)" />
            </div>
            <h1 style={headingStyle}>Забыли пароль?</h1>
            <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)' }}>
              Введите email — мы пришлём ссылку для сброса
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <div style={{ marginBottom: 'var(--space-6)' }}>
              <label style={labelStyle} htmlFor="email">
                Email
              </label>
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

            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                width: '100%',
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-lg)',
                background: isSubmitting ? 'var(--color-text-muted)' : 'var(--color-accent)',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: 'var(--text-base)',
                border: 'none',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                transition: 'background-color var(--transition-fast)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isSubmitting ? (
                <span style={spinnerStyle} />
              ) : (
                'Отправить ссылку'
              )}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: 'var(--space-6)' }}>
            <Link to="/login" style={backLinkStyle}>
              <ArrowLeft size={14} />
              Вернуться ко входу
            </Link>
          </div>
        </div>
      </div>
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

const backLinkStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 'var(--space-2)',
  fontSize: 'var(--text-sm)',
  color: 'var(--color-text-secondary)',
  textDecoration: 'none',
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

import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle, XCircle, Loader } from 'lucide-react'
import { pageVariants } from '@/animations/variants'
import { verifyEmail } from '@/api/auth'

type Status = 'loading' | 'success' | 'error'

export default function VerifyEmail() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [status, setStatus] = useState<Status>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const called = useRef(false)

  useEffect(() => {
    if (called.current) return
    called.current = true

    if (!token) {
      setStatus('error')
      setErrorMsg('Токен не указан')
      return
    }

    verifyEmail(token)
      .then(() => setStatus('success'))
      .catch(() => {
        setStatus('error')
        setErrorMsg('Ссылка недействительна или истекла')
      })
  }, [token])

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
    >
      <div style={centeredLayout}>
        {status === 'loading' && (
          <>
            <Loader
              size={48}
              color="var(--color-accent)"
              style={{ marginBottom: 'var(--space-4)', animation: 'spin 1s linear infinite' }}
            />
            <h1 style={headingStyle}>Проверяем ссылку...</h1>
            <p style={subtitleStyle}>Подождите, это займёт секунду</p>
          </>
        )}

        {status === 'success' && (
          <>
            <CheckCircle
              size={56}
              color="var(--color-success)"
              style={{ marginBottom: 'var(--space-4)' }}
            />
            <h1 style={headingStyle}>Email подтверждён!</h1>
            <p style={{ ...subtitleStyle, marginBottom: 'var(--space-6)' }}>
              Ваш аккаунт активирован. Теперь вы можете войти.
            </p>
            <Link to="/login" style={primaryBtnStyle}>
              Войти в аккаунт
            </Link>
          </>
        )}

        {status === 'error' && (
          <>
            <XCircle
              size={56}
              color="var(--color-error)"
              style={{ marginBottom: 'var(--space-4)' }}
            />
            <h1 style={headingStyle}>Ошибка верификации</h1>
            <p style={{ ...subtitleStyle, marginBottom: 'var(--space-6)' }}>{errorMsg}</p>
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <Link to="/login" style={secondaryBtnStyle}>
                Войти
              </Link>
              <Link to="/register" style={primaryBtnStyle}>
                Зарегистрироваться заново
              </Link>
            </div>
          </>
        )}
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

const headingStyle: React.CSSProperties = {
  fontFamily: 'var(--font-heading)',
  fontSize: 'var(--text-3xl)',
  fontWeight: 700,
  color: 'var(--color-text-primary)',
  marginBottom: 'var(--space-2)',
}

const subtitleStyle: React.CSSProperties = {
  color: 'var(--color-text-secondary)',
  fontSize: 'var(--text-base)',
}

const primaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: 'var(--space-3) var(--space-8)',
  borderRadius: 'var(--radius-lg)',
  background: 'var(--color-accent)',
  color: '#ffffff',
  fontWeight: 600,
  textDecoration: 'none',
  fontSize: 'var(--text-sm)',
  transition: 'background-color var(--transition-fast)',
}

const secondaryBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: 'var(--space-3) var(--space-8)',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--color-border)',
  color: 'var(--color-text-primary)',
  fontWeight: 500,
  textDecoration: 'none',
  fontSize: 'var(--text-sm)',
  transition: 'border-color var(--transition-fast)',
}

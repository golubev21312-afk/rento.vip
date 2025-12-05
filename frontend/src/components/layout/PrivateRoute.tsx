import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'

interface PrivateRouteProps {
  children: React.ReactNode
  roles?: string[]
}

// PrivateRoute — защищённый маршрут.
// Пока isLoading=true (идёт silent refresh) — показывает ничего (предотвращает мигание).
// Если не авторизован — редиректит на /login с сохранением текущего пути.
// Если авторизован, но роль не подходит — 403 страница.
export default function PrivateRoute({ children, roles }: PrivateRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuthStore()
  const location = useLocation()

  if (isLoading) {
    return null
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (roles && user && !roles.includes(user.role)) {
    return (
      <div
        style={{
          minHeight: '60vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 'var(--space-4)',
        }}
      >
        <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: 'var(--text-4xl)' }}>403</h1>
        <p style={{ color: 'var(--color-text-secondary)' }}>Недостаточно прав для этой страницы</p>
      </div>
    )
  }

  return <>{children}</>
}

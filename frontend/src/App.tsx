import { Routes, Route, Navigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Suspense, lazy, useEffect } from 'react'
import { useAuthInit } from '@/hooks/useAuth'
import Header from '@/components/layout/Header'
import Preloader from '@/components/ui/Preloader'
import PrivateRoute from '@/components/layout/PrivateRoute'
import PublicRoute from '@/components/layout/PublicRoute'
import { getCurrencyRates } from '@/api/currency'
import { useCurrencyStore } from '@/store/currencyStore'

// Lazy-loaded pages — code splitting
const Home = lazy(() => import('@/pages/Home'))
const Catalog = lazy(() => import('@/pages/Catalog'))
const PropertyDetail = lazy(() => import('@/pages/PropertyDetail'))
const Login = lazy(() => import('@/pages/Login'))
const Register = lazy(() => import('@/pages/Register'))
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const MyProperties = lazy(() => import('@/pages/MyProperties'))
const Analytics = lazy(() => import('@/pages/Analytics'))
const DashboardLayout = lazy(() => import('@/components/layout/DashboardLayout'))
const BookingDetail = lazy(() => import('@/pages/BookingDetail'))
const Chat = lazy(() => import('@/pages/Chat'))
const Profile = lazy(() => import('@/pages/Profile'))
const Wishlist = lazy(() => import('@/pages/Wishlist'))
const Admin = lazy(() => import('@/pages/Admin'))
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'))
const ResetPassword = lazy(() => import('@/pages/ResetPassword'))
const VerifyEmail = lazy(() => import('@/pages/VerifyEmail'))
const NotFound = lazy(() => import('@/pages/NotFound'))
const HostProfile = lazy(() => import('@/pages/HostProfile'))
const SharedCollection = lazy(() => import('@/pages/SharedCollection'))
const PaymentSuccess = lazy(() => import('@/pages/PaymentSuccess'))
const PaymentCancel = lazy(() => import('@/pages/PaymentCancel'))

function PageLoader() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '60vh',
      }}
    >
      <div
        className="animate-spin"
        style={{
          width: 32,
          height: 32,
          borderRadius: '50%',
          border: '3px solid var(--color-border)',
          borderTopColor: 'var(--color-accent)',
        }}
      />
    </div>
  )
}

export default function App() {
  // Инициализация сессии при старте — silent refresh через httpOnly cookie
  useAuthInit()

  // Загружаем курсы валют при старте приложения (TTL 1h на сервере)
  const setRates = useCurrencyStore((s) => s.setRates)
  const lastFetched = useCurrencyStore((s) => s.lastFetched)
  useEffect(() => {
    const ONE_HOUR = 60 * 60 * 1000
    if (lastFetched && Date.now() - lastFetched < ONE_HOUR) return
    getCurrencyRates()
      .then((res) => setRates(res.rates))
      .catch(() => { /* молча используем fallback значения */ })
  }, [setRates, lastFetched])

  return (
    <>
      <Preloader />
      <Header />
      {/* Отступ под fixed header для всех страниц кроме Home (fullBleed компенсирует сам) */}
      <div style={{ paddingTop: 'var(--navbar-height)' }}>
      <AnimatePresence mode="wait">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Публичные маршруты */}
            <Route path="/" element={<Home />} />
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/properties/:slug" element={<PropertyDetail />} />
            <Route path="/collections/shared/:token" element={<SharedCollection />} />
            <Route path="/hosts/:id" element={<HostProfile />} />

            {/* Payment (Фаза 08) */}
            <Route path="/payment/success" element={<PaymentSuccess />} />
            <Route path="/payment/cancel" element={<PaymentCancel />} />

            {/* Только для неавторизованных */}
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <Login />
                </PublicRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicRoute>
                  <Register />
                </PublicRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicRoute>
                  <ForgotPassword />
                </PublicRoute>
              }
            />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />

            {/* Защищённые маршруты */}
            <Route
              path="/wishlist"
              element={
                <PrivateRoute>
                  <Wishlist />
                </PrivateRoute>
              }
            />
            <Route
              path="/bookings/:id"
              element={
                <PrivateRoute>
                  <BookingDetail />
                </PrivateRoute>
              }
            />
            <Route
              path="/chat"
              element={
                <PrivateRoute>
                  <Chat />
                </PrivateRoute>
              }
            />
            <Route
              path="/chat/:conversationId"
              element={
                <PrivateRoute>
                  <Chat />
                </PrivateRoute>
              }
            />

            {/* Dashboard — единый layout с вкладками */}
            <Route
              path="/dashboard"
              element={
                <PrivateRoute>
                  <DashboardLayout />
                </PrivateRoute>
              }
            >
              <Route index element={<Navigate to="bookings" replace />} />
              <Route path="bookings" element={<Dashboard />} />
              <Route path="properties" element={
                <PrivateRoute roles={['host', 'admin']}>
                  <MyProperties />
                </PrivateRoute>
              } />
              <Route path="analytics" element={
                <PrivateRoute roles={['host', 'admin']}>
                  <Analytics />
                </PrivateRoute>
              } />
              <Route path="profile" element={<Profile />} />
              <Route path="admin/*" element={
                <PrivateRoute roles={['admin']}>
                  <Admin />
                </PrivateRoute>
              } />
            </Route>

            {/* Редиректы старых URL → новые */}
            <Route path="/profile" element={<Navigate to="/dashboard/profile" replace />} />
            <Route path="/my-properties" element={<Navigate to="/dashboard/properties" replace />} />
            <Route path="/analytics" element={<Navigate to="/dashboard/analytics" replace />} />
            <Route path="/admin/*" element={<Navigate to="/dashboard/admin" replace />} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </AnimatePresence>
      </div>
    </>
  )
}

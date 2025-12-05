import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useState, useEffect } from 'react'
import { LogOut, User, LayoutDashboard, Moon, Sun, Menu, X, Globe, HelpCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/store/authStore'
import { useUIStore } from '@/store/uiStore'
import { logout } from '@/api/auth'
import { dropdownVariants } from '@/animations/variants'
import { useCurrencyStore, SUPPORTED_CURRENCIES } from '@/store/currencyStore'
import NotificationBell from '@/components/ui/NotificationBell'
import { startSupportChat } from '@/api/admin'

const LANGUAGES = [
  { code: 'ru', label: 'Русский', flag: '🇷🇺' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
] as const

export default function Header() {
  const navigate = useNavigate()
  const location = useLocation()
  const { t, i18n } = useTranslation('common')
  const { user, isAuthenticated, clearAuth } = useAuthStore()
  const { darkMode, toggleDarkMode } = useUIStore()
  const { userCurrency, setUserCurrency } = useCurrencyStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  const isHome = location.pathname === '/'
  const isTransparent = isHome && !scrolled && !darkMode

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Закрываем мобильное меню при смене страницы
  useEffect(() => { setMobileOpen(false) }, [location.pathname])

  const handleLogout = async () => {
    try { await logout() } finally {
      clearAuth()
      navigate('/login')
    }
  }

  const handleSupportChat = async () => {
    try {
      const conv = await startSupportChat()
      navigate(`/chat/${conv.id}`)
    } catch { /* silent */ }
  }

  const handleLangChange = (lng: string) => { void i18n.changeLanguage(lng) }

  const textColor = isTransparent ? '#FAFAF8' : 'var(--color-text-primary)'
  const textSecondary = isTransparent ? 'rgba(250,250,248,0.75)' : 'var(--color-text-secondary)'

  return (
    <header
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 'var(--z-sticky)' as unknown as number,
        height: 'var(--navbar-height)',
        background: isTransparent
          ? 'transparent'
          : 'rgba(250,250,248,0.95)',
        backdropFilter: isTransparent ? 'none' : 'blur(12px)',
        WebkitBackdropFilter: isTransparent ? 'none' : 'blur(12px)',
        borderBottom: isTransparent ? 'none' : '1px solid var(--color-border)',
        boxShadow: isTransparent ? 'none' : 'var(--shadow-sm)',
        transition: 'background 300ms ease, border-color 300ms ease, box-shadow 300ms ease',
      }}
    >
      <div
        style={{
          maxWidth: 'var(--container-xl)',
          margin: '0 auto',
          padding: '0 var(--space-6)',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-4)',
        }}
      >
        {/* ── Логотип ── */}
        <Link
          to="/"
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: '1.5rem',
            fontWeight: 300,
            color: textColor,
            textDecoration: 'none',
            letterSpacing: '0.04em',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'baseline',
            gap: '3px',
            transition: 'color 300ms ease',
          }}
        >
          Rentfolio
          <span style={{ color: 'var(--color-accent)', lineHeight: 1, fontSize: '0.5em', marginBottom: '2px' }}>●</span>
        </Link>

        {/* ── Навигация — десктоп ── */}
        <nav
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', flex: 1, justifyContent: 'center' }}
          className="desktop-nav"
        >
          <NavLink to="/" label={t('nav.home')} transparent={isTransparent} />
          <NavLink to="/catalog" label={t('nav.catalog', 'Каталог')} transparent={isTransparent} />

          {isAuthenticated && (
            <NavLink to="/dashboard/bookings" label={t('nav.bookings')} transparent={isTransparent} />
          )}
          {isAuthenticated && (user?.role === 'host' || user?.role === 'admin') && (
            <NavLink to="/dashboard/properties" label={t('nav.my_properties')} transparent={isTransparent} />
          )}
          {isAuthenticated && (
            <NavLink to="/chat" label={t('nav.chat')} transparent={isTransparent} />
          )}
          {isAuthenticated && (
            <NavLink to="/wishlist" label={t('nav.wishlist')} transparent={isTransparent} />
          )}
        </nav>

        {/* ── Правая часть ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexShrink: 0 }}>
          <div className="header-right-desktop" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          {/* Выбор валюты */}
          <select
            value={userCurrency}
            onChange={(e) => setUserCurrency(e.target.value)}
            className="currency-selector"
            aria-label="Currency"
            style={{
              color: textSecondary,
              background: 'transparent',
              border: 'none',
              transition: 'color 300ms ease',
            }}
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code} style={{ color: 'var(--color-text-primary)', background: 'var(--color-bg)' }}>
                {c.code}
              </option>
            ))}
          </select>

          {/* Языковой переключатель */}
          <select
            value={i18n.language}
            onChange={(e) => handleLangChange(e.target.value)}
            className="currency-selector lang-selector"
            aria-label="Language"
            style={{
              color: textSecondary,
              background: 'transparent',
              border: 'none',
              transition: 'color 300ms ease',
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} style={{ color: 'var(--color-text-primary)', background: 'var(--color-bg)' }}>
                {l.flag} {l.code.toUpperCase()}
              </option>
            ))}
          </select>

          {/* Поддержка */}
          {isAuthenticated && user?.role !== 'admin' && (
            <button
              onClick={handleSupportChat}
              aria-label={t('admin_panel.contact_support')}
              title={t('admin_panel.contact_support')}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: textSecondary,
                display: 'flex',
                alignItems: 'center',
                padding: 'var(--space-2)',
                borderRadius: 'var(--radius-md)',
                transition: 'color 300ms ease',
              }}
            >
              <HelpCircle size={18} />
            </button>
          )}

          {/* Уведомления */}
          {isAuthenticated && <NotificationBell />}

          {/* Dark mode */}
          <button
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Light mode' : 'Dark mode'}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: textSecondary,
              padding: 'var(--space-2)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              transition: 'color 300ms ease',
            }}
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Аватар / Войти */}
          {isAuthenticated ? (
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={t('nav.profile')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 'var(--space-2)',
                  background: isTransparent ? 'rgba(255,255,255,0.15)' : 'none',
                  border: '1px solid',
                  borderColor: isTransparent ? 'rgba(255,255,255,0.3)' : 'var(--color-border)',
                  borderRadius: 'var(--radius-full)',
                  padding: '6px var(--space-3)',
                  cursor: 'pointer',
                  color: textColor,
                  transition: 'all 300ms ease',
                }}
              >
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.name}
                    width={26}
                    height={26}
                    style={{ borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      background: 'var(--color-accent-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 'var(--text-xs)',
                      fontWeight: 600,
                      color: 'var(--color-accent)',
                    }}
                  >
                    {user?.name?.[0]?.toUpperCase() ?? 'U'}
                  </div>
                )}
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 400 }}>
                  {user?.name?.split(' ')[0]}
                </span>
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <>
                    <div
                      style={{ position: 'fixed', inset: 0, zIndex: 'var(--z-dropdown)' as unknown as number }}
                      onClick={() => setMenuOpen(false)}
                    />
                    <motion.div
                      variants={dropdownVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        right: 0,
                        background: 'var(--color-surface)',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-lg)',
                        boxShadow: 'var(--shadow-lg)',
                        minWidth: 200,
                        zIndex: 'calc(var(--z-dropdown) + 1)' as unknown as number,
                        overflow: 'hidden',
                      }}
                    >
                      <DropdownItem
                        to="/dashboard/profile"
                        icon={<User size={16} />}
                        label={t('nav.profile')}
                        onClick={() => setMenuOpen(false)}
                      />
                      <DropdownItem
                        to="/dashboard/bookings"
                        icon={<LayoutDashboard size={16} />}
                        label={t('nav.bookings')}
                        onClick={() => setMenuOpen(false)}
                      />
                      <div style={{ height: 1, background: 'var(--color-border)', margin: '4px 0' }} />
                      <button
                        onClick={() => { setMenuOpen(false); handleLogout() }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-3)',
                          padding: 'var(--space-3) var(--space-4)',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--color-error)',
                          fontSize: 'var(--text-sm)',
                          textAlign: 'left',
                          transition: 'background-color var(--transition-fast)',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-error-light)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
                      >
                        <LogOut size={16} />
                        {t('nav.logout')}
                      </button>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Link
                to="/login"
                style={{
                  padding: '8px var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid',
                  borderColor: isTransparent ? 'rgba(255,255,255,0.4)' : 'var(--color-border)',
                  color: textColor,
                  textDecoration: 'none',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 400,
                  transition: 'all 300ms ease',
                }}
              >
                {t('nav.login')}
              </Link>
              <Link
                to="/register"
                style={{
                  padding: '8px var(--space-4)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-accent)',
                  color: '#ffffff',
                  textDecoration: 'none',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 500,
                  transition: 'background-color var(--transition-fast)',
                }}
              >
                {t('nav.register')}
              </Link>
            </div>
          )}

          </div>{/* /header-right-desktop */}

          {/* Мобильный бургер */}
          <button
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Меню"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: textColor,
              display: 'none',
              padding: 'var(--space-2)',
              transition: 'color 300ms ease',
            }}
          >
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* ── Мобильное меню ── */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{
              overflow: 'hidden',
              background: 'var(--color-surface)',
              borderBottom: '1px solid var(--color-border)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <div
              style={{
                padding: 'var(--space-4) var(--space-6) var(--space-6)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-2)',
              }}
            >
              <MobileLink to="/" label={t('nav.home')} />
              <MobileLink to="/catalog" label={t('nav.catalog', 'Каталог')} />
              {isAuthenticated && <MobileLink to="/dashboard/bookings" label={t('nav.bookings')} />}
              {isAuthenticated && <MobileLink to="/wishlist" label={t('nav.wishlist')} />}
              {isAuthenticated && <MobileLink to="/chat" label={t('nav.chat')} />}
              {isAuthenticated && <MobileLink to="/dashboard/profile" label={t('nav.profile')} />}
              {isAuthenticated && (user?.role === 'host' || user?.role === 'admin') && (
                <MobileLink to="/dashboard/properties" label={t('nav.my_properties')} />
              )}

              {/* Язык */}
              <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', marginTop: 'var(--space-2)' }}>
                <Globe size={16} style={{ color: 'var(--color-text-muted)' } as React.CSSProperties} />
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => handleLangChange(l.code)}
                    style={{
                      background: i18n.language === l.code ? 'var(--color-accent-subtle)' : 'none',
                      border: '1px solid',
                      borderColor: i18n.language === l.code ? 'var(--color-accent)' : 'var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '2px 8px',
                      cursor: 'pointer',
                      fontSize: 'var(--text-sm)',
                      color: i18n.language === l.code ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                    }}
                  >
                    {l.flag} {l.code.toUpperCase()}
                  </button>
                ))}
              </div>

              {isAuthenticated ? (
                <button
                  onClick={() => { setMobileOpen(false); handleLogout() }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 'var(--space-2)',
                    padding: 'var(--space-3)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-error)',
                    fontSize: 'var(--text-base)',
                    borderRadius: 'var(--radius-md)',
                    textAlign: 'left',
                    marginTop: 'var(--space-2)',
                  }}
                >
                  <LogOut size={16} />
                  {t('nav.logout')}
                </button>
              ) : (
                <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      padding: '10px',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--color-text-primary)',
                      textDecoration: 'none',
                      fontSize: 'var(--text-sm)',
                    }}
                  >
                    {t('nav.login')}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      padding: '10px',
                      background: 'var(--color-accent)',
                      borderRadius: 'var(--radius-md)',
                      color: '#fff',
                      textDecoration: 'none',
                      fontSize: 'var(--text-sm)',
                    }}
                  >
                    {t('nav.register')}
                  </Link>
                </div>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  )
}

// ── Sub-components ────────────────────────────────────────────

function NavLink({ to, label, transparent }: { to: string; label: string; transparent: boolean }) {
  return (
    <Link
      to={to}
      style={{
        position: 'relative',
        padding: '6px var(--space-3)',
        color: transparent ? 'rgba(250,250,248,0.85)' : 'var(--color-text-secondary)',
        textDecoration: 'none',
        fontSize: 'var(--text-sm)',
        fontWeight: 400,
        transition: 'color 300ms ease',
        letterSpacing: '0.01em',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = transparent ? '#FAFAF8' : 'var(--color-text-primary)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = transparent ? 'rgba(250,250,248,0.85)' : 'var(--color-text-secondary)'
      }}
    >
      {label}
    </Link>
  )
}

function MobileLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      style={{
        display: 'block',
        padding: 'var(--space-3)',
        color: 'var(--color-text-primary)',
        textDecoration: 'none',
        fontSize: 'var(--text-base)',
        borderRadius: 'var(--radius-md)',
        fontWeight: 400,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-bg-secondary)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      {label}
    </Link>
  )
}

function DropdownItem({
  to,
  icon,
  label,
  onClick,
}: {
  to: string
  icon: React.ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-3)',
        padding: 'var(--space-3) var(--space-4)',
        color: 'var(--color-text-primary)',
        textDecoration: 'none',
        fontSize: 'var(--text-sm)',
        transition: 'background-color var(--transition-fast)',
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--color-bg-secondary)')}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      {icon}
      {label}
    </Link>
  )
}

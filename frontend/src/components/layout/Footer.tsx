// Footer — минималистичный подвал сайта

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export default function Footer() {
  const { t } = useTranslation('common')
  const year = new Date().getFullYear()

  return (
    <footer
      style={{
        background: 'var(--color-dark)',
        color: 'var(--color-text-inverse)',
        padding: 'var(--space-16) 0 var(--space-8)',
        marginTop: 'auto',
      }}
    >
      <div
        style={{
          maxWidth: 'var(--container-xl)',
          margin: '0 auto',
          padding: '0 var(--space-6)',
        }}
      >
        {/* Верхний ряд */}
        <div
          className="footer-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr 1fr',
            gap: 'var(--space-12)',
            marginBottom: 'var(--space-12)',
          }}
        >
          {/* Бренд */}
          <div>
            <div
              style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: 'var(--text-2xl)',
                fontWeight: 300,
                letterSpacing: '0.04em',
                marginBottom: 'var(--space-4)',
                display: 'flex',
                alignItems: 'baseline',
                gap: '3px',
              }}
            >
              Rentfolio
              <span style={{ color: 'var(--color-accent)', fontSize: '0.5em', marginBottom: '2px' }}>●</span>
            </div>
            <p
              style={{
                color: 'rgba(250,250,248,0.5)',
                fontSize: 'var(--text-sm)',
                lineHeight: 'var(--leading-relaxed)',
                maxWidth: 280,
              }}
            >
              {t('footer.description', 'Премиальная платформа аренды жилья по всему миру')}
            </p>
          </div>

          {/* Платформа */}
          <div>
            <p
              style={{
                fontSize: 'var(--text-xs)',
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: 'rgba(250,250,248,0.35)',
                marginBottom: 'var(--space-4)',
              }}
            >
              {t('footer.platform', 'Платформа')}
            </p>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <FooterLink to="/" label={t('nav.home')} />
              <FooterLink to="/dashboard" label={t('nav.bookings')} />
              <FooterLink to="/wishlist" label={t('nav.wishlist')} />
            </ul>
          </div>

          {/* Хозяевам */}
          <div>
            <p
              style={{
                fontSize: 'var(--text-xs)',
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: 'rgba(250,250,248,0.35)',
                marginBottom: 'var(--space-4)',
              }}
            >
              {t('footer.hosts', 'Хозяевам')}
            </p>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <FooterLink to="/my-properties" label={t('nav.my_properties')} />
              <FooterLink to="/analytics" label={t('nav.analytics')} />
              <FooterLink to="/register" label={t('footer.become_host', 'Зарегистрироваться')} />
            </ul>
          </div>

          {/* Аккаунт */}
          <div>
            <p
              style={{
                fontSize: 'var(--text-xs)',
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: 'rgba(250,250,248,0.35)',
                marginBottom: 'var(--space-4)',
              }}
            >
              {t('footer.account', 'Аккаунт')}
            </p>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <FooterLink to="/login" label={t('nav.login')} />
              <FooterLink to="/register" label={t('nav.register')} />
              <FooterLink to="/profile" label={t('nav.profile')} />
            </ul>
          </div>
        </div>

        {/* Разделитель */}
        <div style={{ height: 1, background: 'var(--color-dark-border)', marginBottom: 'var(--space-6)' }} />

        {/* Нижний ряд */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-4)',
            flexWrap: 'wrap',
          }}
        >
          <p style={{ fontSize: 'var(--text-xs)', color: 'rgba(250,250,248,0.35)' }}>
            © {year} Rentfolio. {t('footer.rights', 'Все права защищены')}
          </p>
          <div style={{ display: 'flex', gap: 'var(--space-6)' }}>
            <a href="#" style={{ fontSize: 'var(--text-xs)', color: 'rgba(250,250,248,0.35)', textDecoration: 'none' }}>
              {t('footer.privacy', 'Конфиденциальность')}
            </a>
            <a href="#" style={{ fontSize: 'var(--text-xs)', color: 'rgba(250,250,248,0.35)', textDecoration: 'none' }}>
              {t('footer.terms', 'Условия')}
            </a>
          </div>
        </div>
      </div>

      {/* Mobile responsive */}
      <style>{`
        @media (max-width: 768px) {
          .footer-grid { grid-template-columns: 1fr 1fr !important; gap: var(--space-8) !important; }
        }
        @media (max-width: 480px) {
          .footer-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </footer>
  )
}

function FooterLink({ to, label }: { to: string; label: string }) {
  return (
    <li>
      <Link
        to={to}
        style={{
          color: 'rgba(250,250,248,0.55)',
          textDecoration: 'none',
          fontSize: 'var(--text-sm)',
          transition: 'color var(--transition-fast)',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = '#FAFAF8')}
        onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(250,250,248,0.55)')}
      >
        {label}
      </Link>
    </li>
  )
}

// TypingIndicator — пульсирующие точки «печатает...»
import { useTranslation } from 'react-i18next'

interface Props {
  name?: string
}

export default function TypingIndicator({ name }: Props) {
  const { t } = useTranslation('common')

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px' }}>
      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: 'var(--color-text-secondary)',
              display: 'inline-block',
              animation: `typing-pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
      </div>
      {name && (
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-secondary)' }}>
          {t('chat.typing', { name })}
        </span>
      )}
      <style>{`
        @keyframes typing-pulse {
          0%, 60%, 100% { opacity: 0.3; transform: scale(1); }
          30% { opacity: 1; transform: scale(1.2); }
        }
      `}</style>
    </div>
  )
}

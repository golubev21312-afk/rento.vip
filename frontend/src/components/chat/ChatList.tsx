// ChatList — список разговоров
import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'
import type { Conversation } from '@/api/types'
import { useAuthStore } from '@/store/authStore'
import { deleteConversation } from '@/api/chat'

interface Props {
  conversations: Conversation[]
  activeId: string | null
  onSelect: (id: string) => void
  onDeleted?: (id: string) => void
}

export default function ChatList({ conversations, activeId, onSelect, onDeleted }: Props) {
  const { t, i18n } = useTranslation('common')
  const { user } = useAuthStore()

  if (conversations.length === 0) {
    return (
      <div
        style={{
          padding: 'var(--space-6)',
          textAlign: 'center',
          color: 'var(--color-text-secondary)',
          fontSize: 'var(--text-sm)',
        }}
      >
        {t('chat.no_conversations')}
      </div>
    )
  }

  return (
    <div style={{ overflow: 'auto', flex: 1 }}>
      {conversations.map((conv) => {
        const other = conv.other_user
        const isActive = conv.id === activeId
        const lastTime = conv.last_message_at
          ? new Date(conv.last_message_at).toLocaleTimeString(i18n.language, {
              hour: '2-digit',
              minute: '2-digit',
            })
          : ''
        const isUnread = (conv.unread_count ?? 0) > 0

        return (
          <div
            key={conv.id}
            style={{
              position: 'relative',
              borderBottom: '1px solid var(--color-border)',
              display: 'flex',
              alignItems: 'stretch',
            }}
          >
          <button
            onClick={() => onSelect(conv.id)}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-3)',
              padding: 'var(--space-3) var(--space-4)',
              background: isActive ? 'var(--color-accent-light)' : 'none',
              border: 'none',
              cursor: 'pointer',
              textAlign: 'left',
              transition: 'background var(--transition-fast)',
            }}
            onMouseEnter={(e) => {
              if (!isActive) e.currentTarget.style.background = 'var(--color-bg-secondary)'
            }}
            onMouseLeave={(e) => {
              if (!isActive) e.currentTarget.style.background = 'none'
            }}
          >
            {/* Аватар */}
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: 'var(--color-accent-light)',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
                color: 'var(--color-accent)',
                overflow: 'hidden',
              }}
            >
              {other?.avatar_url ? (
                <img
                  src={other.avatar_url}
                  alt={other.name}
                  width={40}
                  height={40}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onLoad={(e) => e.currentTarget.classList.add('loaded')}
                  loading="lazy"
                />
              ) : (
                (other?.name?.[0] ?? '?').toUpperCase()
              )}
            </div>

            {/* Имя + последнее сообщение */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span
                  style={{
                    fontSize: 'var(--text-sm)',
                    fontWeight: isUnread ? 700 : 500,
                    color: 'var(--color-text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {other?.name ?? (
                    conv.host_id === user?.id ? t('chat.guest') : t('chat.host')
                  )}
                </span>
                <span style={{ fontSize: 11, color: 'var(--color-text-secondary)', flexShrink: 0, marginLeft: 4 }}>
                  {lastTime}
                </span>
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: 2,
                }}
              >
                <span
                  style={{
                    fontSize: 'var(--text-xs)',
                    color: 'var(--color-text-secondary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    flex: 1,
                  }}
                >
                  {conv.property_title ?? conv.property?.title ?? ''}
                </span>
                {isUnread && (
                  <span
                    style={{
                      minWidth: 18,
                      height: 18,
                      borderRadius: 'var(--radius-full)',
                      background: 'var(--color-accent)',
                      color: '#fff',
                      fontSize: 11,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 5px',
                      flexShrink: 0,
                      marginLeft: 4,
                    }}
                  >
                    {conv.unread_count}
                  </span>
                )}
              </div>
            </div>
          </button>
          {onDeleted && (
            <button
              onClick={async (e) => {
                e.stopPropagation()
                if (!confirm(t('chat.delete_confirm'))) return
                onDeleted(conv.id)
                deleteConversation(conv.id).catch(() => {})
              }}
              title={t('chat.delete')}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '0 12px',
                color: 'var(--color-text-secondary)',
                display: 'flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-error)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-secondary)')}
            >
              <Trash2 size={14} />
            </button>
          )}
          </div>
        )
      })}
    </div>
  )
}

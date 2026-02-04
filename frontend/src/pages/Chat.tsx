// Chat — страница чата: список разговоров + активное окно
import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { pageVariants } from '@/animations/variants'
import { listConversations } from '@/api/chat'
import { useChatStore } from '@/store/chatStore'
import ChatList from '@/components/chat/ChatList'
import ChatWindow from '@/components/chat/ChatWindow'

export default function Chat() {
  const { t } = useTranslation('common')
  const navigate = useNavigate()
  const { conversationId: convId } = useParams<{ conversationId?: string }>()

  const { conversations, setConversations, setActiveConv } = useChatStore()

  const { data } = useQuery({
    queryKey: ['conversations'],
    queryFn: listConversations,
    refetchInterval: 15_000,
  })

  useEffect(() => {
    if (data?.data) {
      setConversations(data.data)
    }
  }, [data, setConversations])

  useEffect(() => {
    setActiveConv(convId ?? null)
  }, [convId, setActiveConv])

  const handleSelect = (id: string) => {
    navigate(`/chat/${id}`) // matches /chat/:conversationId
  }

  return (
    <motion.main
      id="main-content"
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      style={{ height: 'calc(100vh - var(--navbar-height))' }}
    >
      <div
        style={{
          display: 'flex',
          height: '100%',
          maxWidth: 'var(--container-xl)',
          margin: '0 auto',
          border: '1px solid var(--color-border)',
          borderTop: 'none',
          borderBottom: 'none',
        }}
      >
        {/* Список разговоров */}
        <div
          style={{
            width: 300,
            flexShrink: 0,
            borderRight: '1px solid var(--color-border)',
            display: 'flex',
            flexDirection: 'column',
          }}
          className="chat-list-panel"
        >
          <div
            style={{
              padding: 'var(--space-4)',
              borderBottom: '1px solid var(--color-border)',
              fontWeight: 700,
              fontSize: 'var(--text-lg)',
            }}
          >
            {t('chat.title')}
          </div>
          <ChatList
            conversations={conversations}
            activeId={convId ?? null}
            onSelect={handleSelect}
            onDeleted={(id) => {
              setConversations(conversations.filter((c) => c.id !== id))
              if (convId === id) navigate('/chat')
            }}
          />
        </div>

        {/* Окно чата */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {convId ? (
            <ChatWindow convId={convId} />
          ) : (
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
                gap: 'var(--space-4)',
                color: 'var(--color-text-secondary)',
              }}
            >
              <div style={{ fontSize: 48 }}>💬</div>
              <p style={{ fontSize: 'var(--text-base)' }}>
                {t('chat.select_conversation')}
              </p>
            </div>
          )}
        </div>
      </div>
    </motion.main>
  )
}

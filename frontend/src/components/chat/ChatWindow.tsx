// ChatWindow — окно чата с WebSocket, пагинацией вверх, индикатором печати
import { useState, useEffect, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Send } from 'lucide-react'
import { AnimatePresence } from 'framer-motion'
import { listMessages, sendMessageHTTP } from '@/api/chat'
import { useChatStore } from '@/store/chatStore'
import { useAuthStore } from '@/store/authStore'
import { useWS } from '@/hooks/useWS'
import MessageBubble from './MessageBubble'
import TypingIndicator from './TypingIndicator'

interface Props {
  convId: string
}

export default function ChatWindow({ convId }: Props) {
  const { t } = useTranslation('common')
  const { user } = useAuthStore()
  const { messages, setMessages, prependMessages, typingUsers, markConvRead } = useChatStore()

  const [input, setInput] = useState('')
  const [cursor, setCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const { sendMessage, sendTyping, sendRead, connected: wsConnected } = useWS({ convId, enabled: true })

  const convMessages = messages[convId] ?? []
  const typingList = typingUsers[convId] ?? []
  const typingOthers = typingList.filter((id) => id !== user?.id)

  // Загрузка первой порции сообщений
  useEffect(() => {
    setCursor(null)
    setHasMore(true)
    listMessages(convId).then((res) => {
      setMessages(convId, res.data)
      setCursor(res.cursor || null)
      setHasMore(res.has_more)
    }).catch(() => {})
    markConvRead(convId)
    sendRead()
  }, [convId, setMessages, markConvRead, sendRead])

  // Скролл вниз при новых сообщениях
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [convMessages.length])

  // Загрузка старых сообщений при прокрутке вверх
  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || !cursor) return
    setLoadingMore(true)
    const prev = scrollRef.current
    const prevScrollHeight = prev?.scrollHeight ?? 0

    try {
      const res = await listMessages(convId, cursor)
      prependMessages(convId, res.data)
      setCursor(res.cursor || null)
      setHasMore(res.has_more)

      // Восстановить позицию скролла
      requestAnimationFrame(() => {
        if (prev) {
          prev.scrollTop = prev.scrollHeight - prevScrollHeight
        }
      })
    } finally {
      setLoadingMore(false)
    }
  }, [convId, cursor, hasMore, loadingMore, prependMessages])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    if (el.scrollTop < 60) {
      void loadMore()
    }
  }, [loadMore])

  const handleSend = async () => {
    const text = input.trim()
    if (!text) return
    setInput('')
    if (wsConnected) {
      sendMessage(text)
    } else {
      // HTTP фоллбэк если WS не подключён
      try {
        const msg = await sendMessageHTTP(convId, text)
        useChatStore.getState().addMessage(convId, msg)
      } catch {
        setInput(text) // вернём текст при ошибке
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: 'var(--color-bg-primary)',
      }}
    >
      {/* Список сообщений */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflow: 'auto',
          padding: 'var(--space-4)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {loadingMore && (
          <div style={{ textAlign: 'center', color: 'var(--color-text-secondary)', fontSize: 'var(--text-xs)', marginBottom: 8 }}>
            {t('actions.loading')}
          </div>
        )}

        {hasMore && !loadingMore && cursor && (
          <button
            onClick={loadMore}
            style={{
              alignSelf: 'center',
              padding: '4px 12px',
              background: 'none',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              cursor: 'pointer',
              fontSize: 'var(--text-xs)',
              color: 'var(--color-text-secondary)',
              marginBottom: 8,
            }}
          >
            {t('chat.load_older')}
          </button>
        )}

        <AnimatePresence initial={false}>
          {convMessages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isMine={msg.sender_id === user?.id}
            />
          ))}
        </AnimatePresence>

        {/* Typing indicator */}
        <AnimatePresence>
          {typingOthers.length > 0 && (
            <TypingIndicator key="typing" />
          )}
        </AnimatePresence>

        <div ref={messagesEndRef} />
      </div>

      {/* Поле ввода */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: 'var(--space-3) var(--space-4)',
          borderTop: '1px solid var(--color-border)',
          background: 'var(--color-bg-elevated)',
        }}
      >
        <textarea
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            sendTyping()
          }}
          onKeyDown={handleKeyDown}
          placeholder={t('chat.message_placeholder')}
          rows={1}
          style={{
            flex: 1,
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            padding: '10px 14px',
            fontSize: 'var(--text-sm)',
            resize: 'none',
            background: 'var(--color-bg-secondary)',
            color: 'var(--color-text-primary)',
            outline: 'none',
            maxHeight: 120,
            overflowY: 'auto',
          }}
        />
        <button
          onClick={() => void handleSend()}
          disabled={!input.trim()}
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            background: input.trim() ? 'var(--color-accent)' : 'var(--color-border)',
            border: 'none',
            cursor: input.trim() ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            transition: 'background var(--transition-fast)',
          }}
        >
          <Send size={16} color="#fff" />
        </button>
      </div>
    </div>
  )
}

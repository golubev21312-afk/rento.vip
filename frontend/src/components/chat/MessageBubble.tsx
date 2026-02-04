// MessageBubble — пузырёк сообщения
import { motion } from 'framer-motion'
import { messageVariants } from '@/animations/variants'
import { CheckCheck, Check } from 'lucide-react'
import type { Message } from '@/api/types'

interface Props {
  message: Message
  isMine: boolean
}

export default function MessageBubble({ message, isMine }: Props) {
  const time = new Date(message.created_at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <motion.div
      variants={messageVariants}
      initial="initial"
      animate="animate"
      style={{
        display: 'flex',
        justifyContent: isMine ? 'flex-end' : 'flex-start',
        marginBottom: 'var(--space-2)',
      }}
    >
      <div
        style={{
          maxWidth: '70%',
          padding: '10px 14px',
          borderRadius: isMine
            ? 'var(--radius-xl) var(--radius-sm) var(--radius-xl) var(--radius-xl)'
            : 'var(--radius-sm) var(--radius-xl) var(--radius-xl) var(--radius-xl)',
          background: isMine ? 'var(--color-accent)' : 'var(--color-bg-secondary)',
          color: isMine ? '#fff' : 'var(--color-text-primary)',
          boxShadow: 'var(--shadow-sm)',
          position: 'relative',
        }}
      >
        <p style={{ margin: 0, fontSize: 'var(--text-sm)', lineHeight: 1.5, wordBreak: 'break-word' }}>
          {message.body}
        </p>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            justifyContent: 'flex-end',
            marginTop: 4,
          }}
        >
          <span
            style={{
              fontSize: 11,
              opacity: 0.7,
              color: isMine ? 'rgba(255,255,255,0.8)' : 'var(--color-text-secondary)',
            }}
          >
            {time}
          </span>
          {isMine && (
            message.read_at
              ? <CheckCheck size={12} style={{ opacity: 0.9 }} />
              : <Check size={12} style={{ opacity: 0.6 }} />
          )}
        </div>
      </div>
    </motion.div>
  )
}

// Zustand хранилище чата — RentFolio
import { create } from 'zustand'
import type { Conversation, Message } from '@/api/types'

interface ChatState {
  conversations: Conversation[]
  activeConvId: string | null
  messages: Record<string, Message[]>
  typingUsers: Record<string, string[]> // convId → [userId]

  setConversations: (convs: Conversation[]) => void
  setActiveConv: (id: string | null) => void
  addMessage: (convId: string, msg: Message) => void
  prependMessages: (convId: string, msgs: Message[]) => void
  setMessages: (convId: string, msgs: Message[]) => void
  setTyping: (convId: string, userId: string, isTyping: boolean) => void
  markConvRead: (convId: string) => void
  updateLastMessage: (convId: string, msg: Message) => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConvId: null,
  messages: {},
  typingUsers: {},

  setConversations: (convs) => set({ conversations: convs }),

  setActiveConv: (id) => set({ activeConvId: id }),

  addMessage: (convId, msg) => {
    set((state) => {
      const existing = state.messages[convId] ?? []
      // Избегаем дубликатов
      if (existing.find((m) => m.id === msg.id)) return state
      return {
        messages: { ...state.messages, [convId]: [...existing, msg] },
      }
    })
    get().updateLastMessage(convId, msg)
  },

  prependMessages: (convId, msgs) => {
    set((state) => {
      const existing = state.messages[convId] ?? []
      const existingIds = new Set(existing.map((m) => m.id))
      const newMsgs = msgs.filter((m) => !existingIds.has(m.id))
      return {
        messages: { ...state.messages, [convId]: [...newMsgs, ...existing] },
      }
    })
  },

  setMessages: (convId, msgs) => {
    set((state) => ({
      messages: { ...state.messages, [convId]: msgs },
    }))
  },

  setTyping: (convId, userId, isTyping) => {
    set((state) => {
      const current = state.typingUsers[convId] ?? []
      const updated = isTyping
        ? current.includes(userId) ? current : [...current, userId]
        : current.filter((id) => id !== userId)
      return { typingUsers: { ...state.typingUsers, [convId]: updated } }
    })
  },

  markConvRead: (convId) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === convId ? { ...c, unread_count: 0 } : c
      ),
    }))
  },

  updateLastMessage: (convId, msg) => {
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === convId ? { ...c, last_message_at: msg.created_at } : c
      ),
    }))
  },
}))

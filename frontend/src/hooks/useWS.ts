// WebSocket hook с auto-reconnect и JWT авторизацией — RentFolio
import { useEffect, useRef, useCallback, useState } from 'react'
import { useChatStore } from '@/store/chatStore'
import { getAccessToken } from '@/api/axios'
import type { Message } from '@/api/types'

const WS_BASE = import.meta.env.VITE_WS_URL ?? `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/api/ws`

interface UseWSOptions {
  convId: string
  enabled?: boolean
}

interface UseWSReturn {
  sendMessage: (body: string) => void
  sendTyping: () => void
  sendRead: () => void
  connected: boolean
}

export function useWS({ convId, enabled = true }: UseWSOptions): UseWSReturn {
  const wsRef = useRef<WebSocket | null>(null)
  const connectedRef = useRef(false)
  const [connected, setConnected] = useState(false)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reconnectAttemptsRef = useRef(0)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const unmountedRef = useRef(false)

  const { addMessage, setTyping } = useChatStore()

  const getToken = () => getAccessToken() ?? ''

  const connect = useCallback(() => {
    if (unmountedRef.current || !enabled) return

    const token = getToken()
    if (!token) {
      // Повторим через 1s (ждём auth init)
      reconnectTimerRef.current = setTimeout(connect, 1000)
      return
    }

    const url = `${WS_BASE}/${convId}`
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => {
      connectedRef.current = true
      setConnected(true)
      reconnectAttemptsRef.current = 0
      // Первый фрейм — авторизация
      ws.send(JSON.stringify({
        type: 'auth',
        payload: { token },
      }))
    }

    ws.onmessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as {
          type: string
          payload: unknown
        }
        switch (msg.type) {
          case 'message': {
            const m = msg.payload as Message
            addMessage(convId, m)
            break
          }
          case 'typing': {
            const p = msg.payload as { user_id: string }
            setTyping(convId, p.user_id, true)
            // Убираем через 3s
            setTimeout(() => setTyping(convId, p.user_id, false), 3000)
            break
          }
          case 'read':
            useChatStore.getState().markConvRead(convId)
            break
          default:
            break
        }
      } catch {
        // ignore malformed frames
      }
    }

    ws.onclose = () => {
      connectedRef.current = false
      setConnected(false)
      wsRef.current = null
      if (unmountedRef.current) return

      // Exponential backoff: 1s, 2s, 4s, 8s, max 30s
      const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30_000)
      reconnectAttemptsRef.current += 1
      reconnectTimerRef.current = setTimeout(connect, delay)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [convId, enabled, addMessage, setTyping])

  useEffect(() => {
    unmountedRef.current = false
    if (enabled) connect()

    return () => {
      unmountedRef.current = true
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [connect, enabled])

  const sendMessage = useCallback((body: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'message', payload: { body } }))
    }
  }, [])

  const sendTyping = useCallback(() => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    // Debounce — отправляем не чаще раза в 1s
    if (typingTimerRef.current) return
    wsRef.current.send(JSON.stringify({ type: 'typing', payload: {} }))
    typingTimerRef.current = setTimeout(() => {
      typingTimerRef.current = null
    }, 1000)
  }, [])

  const sendRead = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'read', payload: {} }))
    }
  }, [])

  return {
    sendMessage,
    sendTyping,
    sendRead,
    connected,
  }
}


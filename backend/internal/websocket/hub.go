package websocket

import (
	"sync"
	"time"

	fwebsocket "github.com/fasthttp/websocket"
	"go.uber.org/zap"
)

// safeClose закрывает канал ровно один раз — паника не возникает при повторном вызове.
func safeClose(ch chan []byte) {
	defer func() { recover() }() //nolint:errcheck
	close(ch)
}

const (
	pingInterval   = 30 * time.Second
	pongWait       = 60 * time.Second
	writeWait      = 10 * time.Second
	maxMessageSize = 4096
)

// Client — одно WebSocket соединение.
type Client struct {
	ID   string
	Room string // conversation_id
	Conn *fwebsocket.Conn
	Send chan []byte
}

// Hub управляет всеми активными соединениями.
type Hub struct {
	mu         sync.RWMutex
	rooms      map[string]map[*Client]struct{} // room → set of clients
	log        *zap.Logger
	register   chan *Client
	unregister chan *Client
	broadcast  chan *BroadcastMsg
}

// BroadcastMsg — сообщение для рассылки в комнату.
type BroadcastMsg struct {
	Room    string
	Payload []byte
}

// New создаёт Hub и запускает фоновый goroutine.
func New(log *zap.Logger) *Hub {
	h := &Hub{
		rooms:      make(map[string]map[*Client]struct{}),
		log:        log,
		register:   make(chan *Client, 256),
		unregister: make(chan *Client, 256),
		broadcast:  make(chan *BroadcastMsg, 512),
	}
	go h.run()
	return h
}

// run — главный event loop Hub.
func (h *Hub) run() {
	for {
		select {
		case client := <-h.register:
			h.mu.Lock()
			if h.rooms[client.Room] == nil {
				h.rooms[client.Room] = make(map[*Client]struct{})
			}
			h.rooms[client.Room][client] = struct{}{}
			h.mu.Unlock()
			h.log.Info("ws: client joined", zap.String("room", client.Room), zap.String("client", client.ID))

		case client := <-h.unregister:
			h.mu.Lock()
			if clients, ok := h.rooms[client.Room]; ok {
				if _, exists := clients[client]; exists {
					delete(clients, client)
					if len(clients) == 0 {
						delete(h.rooms, client.Room)
					}
					h.mu.Unlock()
					safeClose(client.Send)
					h.log.Info("ws: client left", zap.String("room", client.Room), zap.String("client", client.ID))
				} else {
					h.mu.Unlock()
				}
			} else {
				h.mu.Unlock()
			}

		case msg := <-h.broadcast:
			h.mu.RLock()
			clients := make([]*Client, 0, len(h.rooms[msg.Room]))
			for c := range h.rooms[msg.Room] {
				clients = append(clients, c)
			}
			h.mu.RUnlock()
			for _, c := range clients {
				select {
				case c.Send <- msg.Payload:
				default:
					// канал полон — отключаем клиента
					h.mu.Lock()
					if room, ok := h.rooms[c.Room]; ok {
						delete(room, c)
						if len(room) == 0 {
							delete(h.rooms, c.Room)
						}
					}
					h.mu.Unlock()
					safeClose(c.Send)
				}
			}
		}
	}
}

// Register добавляет клиента в Hub.
func (h *Hub) Register(c *Client) {
	h.register <- c
}

// Unregister удаляет клиента из Hub.
func (h *Hub) Unregister(c *Client) {
	h.unregister <- c
}

// Broadcast рассылает payload всем клиентам комнаты.
func (h *Hub) Broadcast(room string, payload []byte) {
	h.broadcast <- &BroadcastMsg{Room: room, Payload: payload}
}

// ServeClient обслуживает одно WebSocket соединение.
func (h *Hub) ServeClient(c *Client, onMessage func(payload []byte)) {
	conn := c.Conn
	conn.SetReadLimit(maxMessageSize)
	_ = conn.SetReadDeadline(time.Now().Add(pongWait))
	conn.SetPongHandler(func(string) error {
		return conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	// Goroutine чтения
	go func() {
		defer func() {
			h.Unregister(c)
			conn.Close()
		}()
		for {
			_, msg, err := conn.ReadMessage()
			if err != nil {
				break
			}
			onMessage(msg)
		}
	}()

	// Goroutine записи + ping/pong
	ticker := time.NewTicker(pingInterval)
	defer func() {
		ticker.Stop()
		conn.Close()
	}()
	for {
		select {
		case msg, ok := <-c.Send:
			_ = conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				_ = conn.WriteMessage(fwebsocket.CloseMessage, fwebsocket.FormatCloseMessage(fwebsocket.CloseNormalClosure, ""))
				return
			}
			if err := conn.WriteMessage(fwebsocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			_ = conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := conn.WriteMessage(fwebsocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

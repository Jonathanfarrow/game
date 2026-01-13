package network

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"github.com/vmihailenco/msgpack/v5"

	"game-server/internal/types"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		// Allow all origins for now (TODO: implement proper CORS)
		return true
	},
}

// Connection represents a client WebSocket connection
type Connection struct {
	conn     *websocket.Conn
	playerID uint64
	send     chan []byte
	hub      *Hub
	
	// Message sequencing
	lastSeq uint64
	mu      sync.RWMutex
}

// Hub manages all client connections
type Hub struct {
	// Connected clients
	connections map[uint64]*Connection
	mu          sync.RWMutex
	
	// Message handling
	messageHandler func(playerID uint64, cmd *types.Command)
	
	// Connection events
	onConnect    func(playerID uint64)
	onDisconnect func(playerID uint64)
	
	// Player ID counter
	nextPlayerID uint64
	playerMu     sync.Mutex
}

// NewHub creates a new connection hub
func NewHub() *Hub {
	return &Hub{
		connections:  make(map[uint64]*Connection),
		nextPlayerID: 1,
	}
}

// SetMessageHandler sets the callback for handling incoming messages
func (h *Hub) SetMessageHandler(handler func(playerID uint64, cmd *types.Command)) {
	h.messageHandler = handler
}

// SetConnectionCallbacks sets callbacks for connection events
func (h *Hub) SetConnectionCallbacks(onConnect, onDisconnect func(playerID uint64)) {
	h.onConnect = onConnect
	h.onDisconnect = onDisconnect
}

// HandleWebSocket handles incoming WebSocket connections
func (h *Hub) HandleWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WebSocket upgrade failed: %v", err)
		return
	}

	// Generate player ID
	h.playerMu.Lock()
	playerID := h.nextPlayerID
	h.nextPlayerID++
	h.playerMu.Unlock()

	// Create connection
	connection := &Connection{
		conn:     conn,
		playerID: playerID,
		send:     make(chan []byte, 256),
		hub:      h,
	}

	// Register connection
	h.mu.Lock()
	h.connections[playerID] = connection
	h.mu.Unlock()

	log.Printf("Player %d connected from %s", playerID, r.RemoteAddr)

	// Start connection goroutines
	go connection.writePump()
	go connection.readPump()

	// Notify about new connection
	if h.onConnect != nil {
		h.onConnect(playerID)
	}
}

// SendToPlayer sends a message to a specific player
func (h *Hub) SendToPlayer(playerID uint64, msgType string, payload interface{}) error {
	h.mu.RLock()
	conn, exists := h.connections[playerID]
	h.mu.RUnlock()

	if !exists {
		return nil // Player not connected, ignore
	}

	envelope := types.Envelope{
		Type:    msgType,
		Payload: payload,
	}

	data, err := msgpack.Marshal(envelope)
	if err != nil {
		log.Printf("Failed to marshal message: %v", err)
		return err
	}

	select {
	case conn.send <- data:
		return nil
	default:
		// Channel is full, close connection
		h.disconnectPlayer(playerID)
		return nil
	}
}

// BroadcastToAll sends a message to all connected players
func (h *Hub) BroadcastToAll(msgType string, payload interface{}) {
	h.mu.RLock()
	connections := make([]*Connection, 0, len(h.connections))
	for _, conn := range h.connections {
		connections = append(connections, conn)
	}
	h.mu.RUnlock()

	envelope := types.Envelope{
		Type:    msgType,
		Payload: payload,
	}

	data, err := msgpack.Marshal(envelope)
	if err != nil {
		log.Printf("Failed to marshal broadcast message: %v", err)
		return
	}

	for _, conn := range connections {
		select {
		case conn.send <- data:
		default:
			// Channel is full, close connection
			h.disconnectPlayer(conn.playerID)
		}
	}
}

// GetConnectionCount returns the number of active connections
func (h *Hub) GetConnectionCount() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.connections)
}

// disconnectPlayer removes a player connection
func (h *Hub) disconnectPlayer(playerID uint64) {
	h.mu.Lock()
	conn, exists := h.connections[playerID]
	if exists {
		delete(h.connections, playerID)
		close(conn.send)
	}
	h.mu.Unlock()

	if exists {
		conn.conn.Close()
		log.Printf("Player %d disconnected", playerID)
		
		if h.onDisconnect != nil {
			h.onDisconnect(playerID)
		}
	}
}

// readPump handles incoming messages from the WebSocket connection
func (c *Connection) readPump() {
	defer func() {
		c.hub.disconnectPlayer(c.playerID)
	}()

	// Set connection timeouts
	c.conn.SetReadLimit(512)
	c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
	c.conn.SetPongHandler(func(string) error {
		c.conn.SetReadDeadline(time.Now().Add(60 * time.Second))
		return nil
	})

	for {
		// Read message
		_, message, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("WebSocket error for player %d: %v", c.playerID, err)
			}
			break
		}

		// Try to unmarshal as MessagePack first
		var envelope types.Envelope
		if err := msgpack.Unmarshal(message, &envelope); err != nil {
			// Fallback to JSON for debugging/browser testing
			if err2 := json.Unmarshal(message, &envelope); err2 != nil {
				log.Printf("Failed to unmarshal message from player %d: %v", c.playerID, err)
				continue
			}
		}

		// Process message
		c.processMessage(&envelope)
	}
}

// writePump handles outgoing messages to the WebSocket connection
func (c *Connection) writePump() {
	ticker := time.NewTicker(54 * time.Second)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.send:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			if err := c.conn.WriteMessage(websocket.BinaryMessage, message); err != nil {
				log.Printf("Write error for player %d: %v", c.playerID, err)
				return
			}

		case <-ticker.C:
			c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

// processMessage processes incoming messages and converts them to commands
func (c *Connection) processMessage(envelope *types.Envelope) {
	if c.hub.messageHandler == nil {
		return
	}

	// Update sequence number
	c.mu.Lock()
	if envelope.Seq > 0 {
		c.lastSeq = envelope.Seq
	}
	c.mu.Unlock()

	// Convert payload based on message type
	var data interface{}
	
	switch envelope.Type {
	case types.MsgAuthenticate:
		data = &types.Authenticate{}
	case types.MsgJoinScene:
		data = &types.JoinScene{}
	case types.MsgPlayerMove:
		data = &types.PlayerMove{}
	case types.MsgPlayerAttack:
		data = &types.PlayerAttack{}
	case types.MsgChatSend:
		data = &types.ChatSend{}
	default:
		log.Printf("Unknown message type from player %d: %s", c.playerID, envelope.Type)
		return
	}

	// Unmarshal payload into the appropriate struct
	if payloadBytes, err := msgpack.Marshal(envelope.Payload); err == nil {
		if err := msgpack.Unmarshal(payloadBytes, data); err != nil {
			log.Printf("Failed to unmarshal payload for player %d: %v", c.playerID, err)
			return
		}
	} else {
		log.Printf("Failed to re-marshal payload for player %d: %v", c.playerID, err)
		return
	}

	// Create command
	cmd := &types.Command{
		PlayerID: c.playerID,
		Type:     envelope.Type,
		Data:     data,
		Seq:      envelope.Seq,
	}

	// Send to message handler
	c.hub.messageHandler(c.playerID, cmd)
}
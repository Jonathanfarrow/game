# Game Server (Go)

Clean, performant Go implementation of the multiplayer game server.

## Architecture

### Core Components
- **Scene Manager**: Manages scene lifecycle and player assignments
- **Scene Instance**: Independent simulation per scene (goroutine per scene)
- **Network Hub**: WebSocket + MessagePack communication
- **Clean Separation**: No God objects, single responsibilities

### Key Features
- **Authoritative Server**: All game logic validated server-side
- **Real-time Networking**: 20Hz simulation tick, delta updates
- **Per-Scene Isolation**: Each scene runs in its own goroutine
- **Protocol**: MessagePack over WebSocket for efficiency

## Quick Start

```bash
# Install dependencies
go mod tidy

# Run server
go run main.go

# Server starts on localhost:8081
# WebSocket endpoint: ws://localhost:8081/ws
# Health check: http://localhost:8081/health
# Stats: http://localhost:8081/stats
```

## Protocol

### Client -> Server
```go
// Authenticate first
{type: "authenticate", payload: {username: "Player1"}}

// Join scene (automatic after auth)
{type: "join_scene", payload: {scene_id: "default_scene"}}

// Send movement input
{type: "player_move", payload: {input: {x: 1.0, y: 0.0}, seq: 123}}

// Send chat
{type: "chat_send", payload: {text: "Hello world!"}}
```

### Server -> Client
```go
// Welcome message
{type: "welcome", payload: {player_id: 1, tick: 0, scene_id: "default_scene"}}

// Scene configuration
{type: "scene_load", payload: {scene_id: "default_scene", name: "Default Scene", ...}}

// Real-time updates
{type: "scene_delta", payload: {tick: 123, update: [{id: 1, position: {x: 100, y: 200}}]}}

// Chat messages
{type: "chat", payload: {player_id: 1, username: "Player1", text: "Hello!"}}
```

## Current Implementation Status

### ✅ Stage 1 Complete
- [x] Scene Manager + Scene Instance
- [x] Player connection + authentication  
- [x] Basic MessagePack protocol
- [x] Scene loading (map data)
- [x] Player movement with collision
- [x] Chat system
- [x] Delta updates

### 🔄 Next Stages
- [ ] Database integration (player persistence)
- [ ] Scene transitions
- [ ] NPCs + AI systems
- [ ] Combat system
- [ ] Quest framework

## Testing

```bash
# Test WebSocket connection
wscat -c ws://localhost:8081/ws

# Send authentication
{"type":"authenticate","payload":{"username":"TestPlayer"}}

# Send movement
{"type":"player_move","payload":{"input":{"x":1,"y":0},"seq":1}}
```

## Performance Notes

- **20Hz simulation** (50ms tick budget per scene)
- **Goroutine per scene** for true isolation
- **MessagePack binary protocol** for efficiency
- **Channel-based communication** (no shared mutable state)
- **GC-aware design** (minimal allocations in hot paths)
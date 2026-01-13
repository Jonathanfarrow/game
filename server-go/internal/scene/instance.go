package scene

import (
	"context"
	"fmt"
	"log"
	"math"
	"sync"
	"time"

	"game-server/internal/systems"
	"game-server/internal/types"
)

const (
	TickRate = 20                      // 20Hz simulation
	TickMS   = 1000 / TickRate         // 50ms per tick
)

// Instance represents a single scene with its own simulation loop
type Instance struct {
	config *types.SceneConfig
	
	// Entity storage
	mu       sync.RWMutex
	players  map[uint64]*types.Player
	npcs     map[uint64]*types.NPC
	nextNPCID uint64
	tick     uint64
	
	// Network state tracking
	lastSentNPCs map[uint64]*types.NPC // NPCs that were sent to clients last tick
	
	// Systems
	aiSystem     *systems.AISystem
	combatSystem *systems.CombatSystem
	spawnManager *systems.SpawnManager
	
	// Communication channels
	commandQueue chan *types.Command
	playerEvents chan PlayerEvent
	
	// Network callback to send messages to players
	sendMessage func(playerID uint64, msgType string, payload interface{}) error
}

type PlayerEvent struct {
	Type     string // "join" or "leave"
	PlayerID uint64
	Player   *types.Player // nil for leave events
}

// NewInstance creates a new scene instance
func NewInstance(config *types.SceneConfig) *Instance {
	instance := &Instance{
		config:       config,
		players:      make(map[uint64]*types.Player),
		npcs:         make(map[uint64]*types.NPC),
		lastSentNPCs: make(map[uint64]*types.NPC),
		nextNPCID:    1000, // Start NPC IDs at 1000
		aiSystem:     systems.NewAISystem(),
		combatSystem: systems.NewCombatSystem(),
		spawnManager: systems.NewSpawnManager(),
		commandQueue: make(chan *types.Command, 100),
		playerEvents: make(chan PlayerEvent, 50),
	}
	
	// Configure spawn points from scene config (but don't spawn NPCs yet)
	instance.configureSpawnPoints()
	
	return instance
}

// SetMessageSender sets the callback for sending messages to players
func (s *Instance) SetMessageSender(sender func(playerID uint64, msgType string, payload interface{}) error) {
	s.sendMessage = sender
}

// Run starts the scene's simulation loop (one goroutine per scene)
func (s *Instance) Run(ctx context.Context) {
	ticker := time.NewTicker(TickMS * time.Millisecond)
	defer ticker.Stop()

	log.Printf("Scene %s simulation started", s.config.ID)

	for {
		select {
		case <-ctx.Done():
			log.Printf("Scene %s stopping due to context cancellation", s.config.ID)
			return

		case cmd := <-s.commandQueue:
			s.processCommand(cmd)

		case event := <-s.playerEvents:
			s.processPlayerEvent(event)

		case <-ticker.C:
			s.simulationTick()
		}
	}
}

// AddPlayer adds a player to this scene
func (s *Instance) AddPlayer(playerID uint64) error {
	select {
	case s.playerEvents <- PlayerEvent{
		Type:     "join",
		PlayerID: playerID,
		Player: &types.Player{
			ID:        playerID,
			Username:  fmt.Sprintf("Player%d", playerID), // TODO: Get from database
			Position:  s.config.SpawnPoint,
			Velocity:  types.Vec2{X: 0, Y: 0},
			SceneID:   s.config.ID,
			LastSeen:  time.Now(),
			Health:    100.0,
			MaxHealth: 100.0,
		},
	}:
		return nil
	default:
		return fmt.Errorf("scene %s player event queue is full", s.config.ID)
	}
}

// RemovePlayer removes a player from this scene
func (s *Instance) RemovePlayer(playerID uint64) {
	select {
	case s.playerEvents <- PlayerEvent{
		Type:     "leave",
		PlayerID: playerID,
	}:
	default:
		log.Printf("Failed to queue leave event for player %d in scene %s", playerID, s.config.ID)
	}
}

// HandleCommand queues a command for processing
func (s *Instance) HandleCommand(cmd *types.Command) error {
	select {
	case s.commandQueue <- cmd:
		return nil
	default:
		return fmt.Errorf("scene %s command queue is full", s.config.ID)
	}
}

// processPlayerEvent handles player join/leave events
func (s *Instance) processPlayerEvent(event PlayerEvent) {
	s.mu.Lock()
	defer s.mu.Unlock()

	switch event.Type {
	case "join":
		if event.Player != nil {
			s.players[event.PlayerID] = event.Player
			log.Printf("Player %d joined scene %s", event.PlayerID, s.config.ID)
			
			// Send scene load message to the joining player
			if s.sendMessage != nil {
				s.sendSceneLoad(event.PlayerID)
				s.sendFullSnapshot(event.PlayerID)
			}
			
			// Notify all other players about the new player
			s.broadcastPlayerJoin(event.PlayerID)
		}

	case "leave":
		if _, exists := s.players[event.PlayerID]; exists {
			delete(s.players, event.PlayerID)
			log.Printf("Player %d left scene %s", event.PlayerID, s.config.ID)
			
			// Notify other players about the disconnect
			s.broadcastPlayerLeave(event.PlayerID)
		}
	}
}

// processCommand handles incoming player commands
func (s *Instance) processCommand(cmd *types.Command) {
	s.mu.Lock()
	defer s.mu.Unlock()

	player, exists := s.players[cmd.PlayerID]
	if !exists {
		return
	}

	switch cmd.Type {
	case types.MsgPlayerMove:
		if moveData, ok := cmd.Data.(*types.PlayerMove); ok {
			s.handlePlayerMove(player, moveData)
		}
		
	case types.MsgPlayerAttack:
		if attackData, ok := cmd.Data.(*types.PlayerAttack); ok {
			s.handlePlayerAttack(player, attackData)
		}
		
	case types.MsgChatSend:
		if chatData, ok := cmd.Data.(*types.ChatSend); ok {
			s.handleChat(player, chatData)
		}
	}
}

// handlePlayerMove processes player movement
func (s *Instance) handlePlayerMove(player *types.Player, move *types.PlayerMove) {
	// If player is attacking, ignore movement input to preserve momentum
	if player.IsAttacking {
		return
	}
	
	// If there's movement input, clear any momentum decay
	inputMagnitude := move.Input.X*move.Input.X + move.Input.Y*move.Input.Y
	if inputMagnitude > 0.01 { // Small threshold to avoid float precision issues
		player.MomentumDecay = 0.0
	}
	
	// Simple movement: set velocity based on input
	maxSpeed := 200.0 // pixels per second
	
	// Normalize input and apply max speed
	input := move.Input
	lengthSquared := input.X*input.X + input.Y*input.Y
	if lengthSquared > 1.0 {
		length := math.Sqrt(lengthSquared)
		input.X /= length
		input.Y /= length
	}
	
	player.Velocity.X = input.X * maxSpeed
	player.Velocity.Y = input.Y * maxSpeed
	player.LastSeen = time.Now()
}

// handlePlayerAttack processes player attack
func (s *Instance) handlePlayerAttack(player *types.Player, attack *types.PlayerAttack) {
	// Normalize attack direction
	dir := attack.Direction
	lengthSquared := dir.X*dir.X + dir.Y*dir.Y
	if lengthSquared > 0 {
		length := math.Sqrt(lengthSquared)
		dir.X /= length
		dir.Y /= length
	}
	
	// Set attack state
	player.IsAttacking = true
	player.AttackStartTime = time.Now()
	player.AttackDirection = dir
	
	// Preserve current velocity for momentum but start decay
	player.MomentumDecay = 1.0 // Start at full momentum
	
	// Apply damage using combat system
	s.combatSystem.ApplyPlayerAttack(player, s.npcs, dir)
	
	player.LastSeen = time.Now()
}

// handleChat processes chat messages
func (s *Instance) handleChat(player *types.Player, chat *types.ChatSend) {
	if s.sendMessage == nil {
		return
	}

	// Broadcast chat message to all players in scene
	chatMsg := &types.ChatMessage{
		PlayerID:  player.ID,
		Username:  player.Username,
		Text:      chat.Text,
		Timestamp: time.Now().Unix(),
	}

	for playerID := range s.players {
		s.sendMessage(playerID, types.MsgChat, chatMsg)
	}
}

// simulationTick runs the scene simulation
func (s *Instance) simulationTick() {
	s.mu.Lock()
	s.tick++
	
	// Update player positions based on velocity
	deltaTime := float64(TickMS) / 1000.0 // Convert to seconds
	changed := false
	
	const attackDuration = 0.5 // Attack duration in seconds
	const momentumDecayRate = 50.0 // How fast momentum decays per second
	
	for _, player := range s.players {
		// Handle attack state timing
		if player.IsAttacking {
			attackElapsed := time.Since(player.AttackStartTime).Seconds()
			if attackElapsed >= attackDuration {
				// Attack finished
				player.IsAttacking = false
				player.AttackDirection = types.Vec2{X: 0, Y: 0}
				changed = true
			}
		}
		
		// Handle momentum decay during attacks
		if player.MomentumDecay > 0 {
			// Decay the momentum over time
			player.MomentumDecay -= momentumDecayRate * deltaTime
			if player.MomentumDecay < 0 {
				player.MomentumDecay = 0
				// Stop velocity when momentum is fully decayed
				player.Velocity.X = 0
				player.Velocity.Y = 0
			} else {
				// Apply momentum decay to velocity
				player.Velocity.X *= player.MomentumDecay
				player.Velocity.Y *= player.MomentumDecay
			}
			changed = true
		}
		
		// Apply velocity to position
		if player.Velocity.X != 0 || player.Velocity.Y != 0 {
			player.Position.X += player.Velocity.X * deltaTime
			player.Position.Y += player.Velocity.Y * deltaTime
			
			// Simple boundary checking
			if player.Position.X < 0 {
				player.Position.X = 0
			} else if player.Position.X > s.config.WorldBounds.X {
				player.Position.X = s.config.WorldBounds.X
			}
			
			if player.Position.Y < 0 {
				player.Position.Y = 0
			} else if player.Position.Y > s.config.WorldBounds.Y {
				player.Position.Y = s.config.WorldBounds.Y
			}
			
			changed = true
		}
	}
	
	// Update spawn manager first - this may add/remove NPCs
	newNPCs, spawnChanged := s.spawnManager.Update(s.players, s.npcs, deltaTime)
	if spawnChanged {
		s.npcs = newNPCs // Update NPC map with spawn changes
		changed = true
	}
	
	// Update NPCs using AI system
	npcChanged := s.aiSystem.Update(s.npcs, s.players, deltaTime)
	if npcChanged {
		changed = true
	}
	
	// Process NPC attacks using combat system  
	npcCombatChanged := s.combatSystem.ProcessNPCAttacks(s.npcs, s.players)
	if npcCombatChanged {
		changed = true
	}
	
	// Apply NPC velocity to position
	for _, npc := range s.npcs {
		if npc.Velocity.X != 0 || npc.Velocity.Y != 0 {
			npc.Position.X += npc.Velocity.X * deltaTime
			npc.Position.Y += npc.Velocity.Y * deltaTime
			
			// Boundary checking for NPCs
			if npc.Position.X < 0 {
				npc.Position.X = 0
			} else if npc.Position.X > s.config.WorldBounds.X {
				npc.Position.X = s.config.WorldBounds.X
			}
			
			if npc.Position.Y < 0 {
				npc.Position.Y = 0
			} else if npc.Position.Y > s.config.WorldBounds.Y {
				npc.Position.Y = s.config.WorldBounds.Y
			}
			
			changed = true
		}
	}
	s.mu.Unlock()

	// Send delta updates if anything changed
	if changed && s.sendMessage != nil {
		s.sendDeltaUpdate()
	}
}

// sendSceneLoad sends scene configuration to a player
func (s *Instance) sendSceneLoad(playerID uint64) {
	sceneLoad := &types.SceneLoad{
		SceneID:     s.config.ID,
		Name:        s.config.Name,
		MapData:     s.config.Metadata,
		SpawnPos:    s.config.SpawnPoint,
		WorldBounds: s.config.WorldBounds,
	}
	
	s.sendMessage(playerID, types.MsgSceneLoad, sceneLoad)
}

// sendFullSnapshot sends complete scene state to a player
func (s *Instance) sendFullSnapshot(playerID uint64) {
	var snapshots []types.PlayerSnapshot
	var npcAdd []types.NPCSnapshot
	
	log.Printf("FULL SNAPSHOT: Sending full snapshot to player %d", playerID)
	log.Printf("FULL SNAPSHOT: Scene has %d players and %d NPCs", len(s.players), len(s.npcs))
	
	for _, player := range s.players {
		snapshots = append(snapshots, types.PlayerSnapshot{
			ID:              player.ID,
			Username:        player.Username,
			Position:        player.Position,
			Velocity:        player.Velocity,
			Health:          player.Health,
			MaxHealth:       player.MaxHealth,
			IsAttacking:     player.IsAttacking,
			AttackDirection: player.AttackDirection,
		})
	}
	
	// Send all existing NPCs as "new" to the joining player via NPCAdd
	for _, npc := range s.npcs {
		log.Printf("FULL SNAPSHOT: Adding NPC %d (%s) at position (%.1f, %.1f) for player %d", 
			npc.ID, npc.Type, npc.Position.X, npc.Position.Y, playerID)
		npcAdd = append(npcAdd, types.NPCSnapshot{
			ID:        npc.ID,
			Type:      npc.Type,
			Position:  npc.Position,
			Velocity:  npc.Velocity,
			Health:    npc.Health,
			MaxHealth: npc.MaxHealth,
			State:     npc.State,
		})
	}

	delta := &types.SceneDelta{
		Tick:      s.tick,
		Players:   snapshots,
		NPCAdd:    npcAdd, // Use NPCAdd instead of NPCs for initial load
	}
	
	log.Printf("FULL SNAPSHOT: Sending delta with %d players, %d NPCs in NPCAdd field", len(snapshots), len(npcAdd))
	s.sendMessage(playerID, types.MsgSceneDelta, delta)
}

// sendDeltaUpdate sends incremental updates to all players
func (s *Instance) sendDeltaUpdate() {
	var snapshots []types.PlayerSnapshot
	var npcAdd []types.NPCSnapshot
	var npcUpdate []types.NPCSnapshot
	var npcRemove []uint64
	
	// Always send all players in Update (for simplicity)
	for _, player := range s.players {
		snapshots = append(snapshots, types.PlayerSnapshot{
			ID:              player.ID,
			Username:        player.Username,
			Position:        player.Position,
			Velocity:        player.Velocity,
			Health:          player.Health,
			MaxHealth:       player.MaxHealth,
			IsAttacking:     player.IsAttacking,
			AttackDirection: player.AttackDirection,
		})
	}
	
	// Check for new NPCs (in current npcs but not in lastSentNPCs)
	for npcID, npc := range s.npcs {
		if _, existed := s.lastSentNPCs[npcID]; !existed {
			// This is a new NPC
			log.Printf("DELTA UPDATE: Sending new NPC %d (%s) at (%.1f, %.1f) to clients", npcID, npc.Type, npc.Position.X, npc.Position.Y)
			npcAdd = append(npcAdd, types.NPCSnapshot{
				ID:        npc.ID,
				Type:      npc.Type,
				Position:  npc.Position,
				Velocity:  npc.Velocity,
				Health:    npc.Health,
				MaxHealth: npc.MaxHealth,
				State:     npc.State,
			})
		} else {
			// This is an existing NPC - send as update
			npcUpdate = append(npcUpdate, types.NPCSnapshot{
				ID:        npc.ID,
				Type:      npc.Type,
				Position:  npc.Position,
				Velocity:  npc.Velocity,
				Health:    npc.Health,
				MaxHealth: npc.MaxHealth,
				State:     npc.State,
			})
		}
	}
	
	// Check for removed NPCs (in lastSentNPCs but not in current npcs)
	for npcID := range s.lastSentNPCs {
		if _, exists := s.npcs[npcID]; !exists {
			log.Printf("DELTA UPDATE: Sending NPC removal %d to clients", npcID)
			npcRemove = append(npcRemove, npcID)
		}
	}
	
	// Build delta message
	delta := &types.SceneDelta{
		Tick:      s.tick,
		Update:    snapshots,
		NPCAdd:    npcAdd,
		NPCUpdate: npcUpdate,
		NPCRemove: npcRemove,
	}
	
	// Log what we're sending
	if len(npcAdd) > 0 || len(npcUpdate) > 0 || len(npcRemove) > 0 {
		log.Printf("DELTA UPDATE: Sending to %d players: %d NPCAdd, %d NPCUpdate, %d NPCRemove", 
			len(s.players), len(npcAdd), len(npcUpdate), len(npcRemove))
	}
	
	// Send to all players in scene
	for playerID := range s.players {
		s.sendMessage(playerID, types.MsgSceneDelta, delta)
	}
	
	// Update lastSentNPCs for next tick
	s.lastSentNPCs = make(map[uint64]*types.NPC)
	for npcID, npc := range s.npcs {
		s.lastSentNPCs[npcID] = npc
	}
}

// broadcastPlayerJoin notifies existing players about a new player joining
func (s *Instance) broadcastPlayerJoin(newPlayerID uint64) {
	newPlayer := s.players[newPlayerID]
	if newPlayer == nil {
		return
	}
	
	snapshot := types.PlayerSnapshot{
		ID:              newPlayer.ID,
		Username:        newPlayer.Username,
		Position:        newPlayer.Position,
		Velocity:        newPlayer.Velocity,
		Health:          newPlayer.Health,
		MaxHealth:       newPlayer.MaxHealth,
		IsAttacking:     newPlayer.IsAttacking,
		AttackDirection: newPlayer.AttackDirection,
	}
	
	delta := &types.SceneDelta{
		Tick: s.tick,
		Add:  []types.PlayerSnapshot{snapshot},
	}
	
	// Send to all players except the new one
	for playerID := range s.players {
		if playerID != newPlayerID {
			s.sendMessage(playerID, types.MsgSceneDelta, delta)
		}
	}
}

// broadcastPlayerLeave notifies existing players about a player leaving
func (s *Instance) broadcastPlayerLeave(leftPlayerID uint64) {
	delta := &types.SceneDelta{
		Tick:   s.tick,
		Remove: []uint64{leftPlayerID},
	}
	
	// Send to all remaining players
	for playerID := range s.players {
		s.sendMessage(playerID, types.MsgSceneDelta, delta)
	}
}

// GetPlayerCount returns the current number of players in the scene
func (s *Instance) GetPlayerCount() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return len(s.players)
}

// configureSpawnPoints sets up spawn points from scene configuration
func (s *Instance) configureSpawnPoints() {
	for _, npcConfig := range s.config.NPCs {
		spawnPointID := s.spawnManager.AddSpawnPoint(npcConfig)
		log.Printf("Configured spawn point %d for %s %s at (%.0f, %.0f)", 
			spawnPointID, npcConfig.Type, npcConfig.Name, npcConfig.Position.X, npcConfig.Position.Y)
	}
	log.Printf("Scene %s configured with %d spawn points", s.config.ID, s.spawnManager.GetSpawnPointCount())
}


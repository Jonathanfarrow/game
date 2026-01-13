package systems

import (
	"log"
	"time"

	"game-server/internal/types"
)

// SpawnPoint represents a configured spawn location
type SpawnPoint struct {
	ID           uint64                `json:"id"`
	Config       types.NPCSpawnConfig  `json:"config"`
	SpawnRadius  float64               `json:"spawn_radius"`  // Radius around position where NPC can spawn
	AggroRadius  float64               `json:"aggro_radius"`  // Radius to detect players for spawning
	MaxPopulation int                  `json:"max_population"` // Max NPCs that can be spawned from this point
	RespawnTime  time.Duration         `json:"respawn_time"`   // Time to respawn after death
	
	// Runtime state
	ActiveNPCs    map[uint64]*types.NPC `json:"-"` // Currently spawned NPCs from this spawn point
	RespawnTimers map[uint64]time.Time  `json:"-"` // Death time of NPCs waiting to respawn
	LastPlayerSeen time.Time            `json:"-"` // When players were last near this spawn point
}

// SpawnManager handles dynamic NPC spawning and despawning
type SpawnManager struct {
	spawnPoints      map[uint64]*SpawnPoint // All configured spawn points
	nextSpawnPointID uint64
	
	// Configuration
	despawnDelay     time.Duration // How long to wait before despawning when no players nearby
	proximityRadius  float64       // Default proximity radius for spawning
	maxNPCsPerArea   int          // Global limit per scene area
}

// NewSpawnManager creates a new spawn manager
func NewSpawnManager() *SpawnManager {
	return &SpawnManager{
		spawnPoints:      make(map[uint64]*SpawnPoint),
		nextSpawnPointID: 1,
		despawnDelay:     5 * time.Minute, // 5 minutes before despawn
		proximityRadius:  200.0,           // 200 pixels default proximity
		maxNPCsPerArea:   20,              // Max 20 NPCs in any area
	}
}

// AddSpawnPoint adds a new spawn point from configuration
func (sm *SpawnManager) AddSpawnPoint(config types.NPCSpawnConfig) uint64 {
	now := time.Now()
	spawnPoint := &SpawnPoint{
		ID:            sm.nextSpawnPointID,
		Config:        config,
		SpawnRadius:   50.0,                    // NPCs can spawn within 50 pixels of the point
		AggroRadius:   sm.proximityRadius,      // Players detected within 200 pixels
		MaxPopulation: 1,                       // Default: 1 NPC per spawn point
		RespawnTime:   30 * time.Second,        // 30 second respawn timer
		ActiveNPCs:    make(map[uint64]*types.NPC),
		RespawnTimers: make(map[uint64]time.Time),
		LastPlayerSeen: now,                   // Initialize to current time
	}
	
	// Configure based on NPC type
	switch config.Type {
	case "swordman":
		spawnPoint.RespawnTime = 45 * time.Second
		spawnPoint.MaxPopulation = 1
	case "spearman":
		spawnPoint.RespawnTime = 60 * time.Second // Stronger NPCs take longer to respawn
		spawnPoint.MaxPopulation = 1
	}
	
	sm.spawnPoints[sm.nextSpawnPointID] = spawnPoint
	sm.nextSpawnPointID++
	
	return spawnPoint.ID
}

// Update processes spawning, despawning, and respawn timers
func (sm *SpawnManager) Update(players map[uint64]*types.Player, activeNPCs map[uint64]*types.NPC, deltaTime float64) (map[uint64]*types.NPC, bool) {
	changed := false
	newNPCs := make(map[uint64]*types.NPC)
	
	log.Printf("SPAWN MANAGER: Update called with %d players, %d activeNPCs", len(players), len(activeNPCs))
	
	// Copy existing NPCs that are still alive
	for id, npc := range activeNPCs {
		if npc.State != "dead" {
			newNPCs[id] = npc
		}
	}
	
	now := time.Now()
	
	for _, spawnPoint := range sm.spawnPoints {
		// Check if players are nearby
		hasPlayersNearby := sm.hasPlayersInRange(spawnPoint.Config.Position, spawnPoint.AggroRadius, players)
		
		if hasPlayersNearby {
			spawnPoint.LastPlayerSeen = now
			
			// Try to spawn NPCs if under population limit
			currentPop := sm.countActiveNPCs(spawnPoint, activeNPCs)
			log.Printf("Spawn point %d (%s): players nearby, currentPop=%d, maxPop=%d", 
				spawnPoint.ID, spawnPoint.Config.Name, currentPop, spawnPoint.MaxPopulation)
			
			if currentPop < spawnPoint.MaxPopulation {
				// Check respawn timers
				for npcID, deathTime := range spawnPoint.RespawnTimers {
					if now.Sub(deathTime) >= spawnPoint.RespawnTime {
						// Respawn this NPC
						if newNPC := sm.spawnNPCAtPoint(spawnPoint, npcID); newNPC != nil {
							newNPCs[npcID] = newNPC
							delete(spawnPoint.RespawnTimers, npcID)
							changed = true
						}
					}
				}
				
				// Spawn new NPCs if still under limit
				currentPop = sm.countActiveNPCs(spawnPoint, newNPCs)
				if currentPop < spawnPoint.MaxPopulation && len(spawnPoint.RespawnTimers) == 0 {
					log.Printf("Spawning new NPC at spawn point %d (%s)", spawnPoint.ID, spawnPoint.Config.Name)
					if newNPC := sm.spawnNPCAtPoint(spawnPoint, 0); newNPC != nil {
						newNPCs[newNPC.ID] = newNPC
						spawnPoint.ActiveNPCs[newNPC.ID] = newNPC
						log.Printf("Successfully spawned NPC %d (%s) at (%.1f, %.1f)", 
							newNPC.ID, newNPC.Type, newNPC.Position.X, newNPC.Position.Y)
						changed = true
					} else {
						log.Printf("Failed to spawn NPC at spawn point %d", spawnPoint.ID)
					}
				} else {
					log.Printf("Cannot spawn at point %d: currentPop=%d, maxPop=%d, respawnTimers=%d", 
						spawnPoint.ID, currentPop, spawnPoint.MaxPopulation, len(spawnPoint.RespawnTimers))
				}
			}
		} else {
			// No players nearby - handle despawning after delay
			if now.Sub(spawnPoint.LastPlayerSeen) > sm.despawnDelay {
				// Despawn NPCs from this spawn point
				for npcID := range spawnPoint.ActiveNPCs {
					if _, exists := newNPCs[npcID]; exists {
						delete(newNPCs, npcID)
						changed = true
					}
				}
				// Clear active NPCs but keep respawn timers
				spawnPoint.ActiveNPCs = make(map[uint64]*types.NPC)
			}
		}
	}
	
	// Handle NPC deaths - move to respawn timers
	for _, spawnPoint := range sm.spawnPoints {
		for npcID, npc := range spawnPoint.ActiveNPCs {
			if npc.State == "dead" {
				// Move to respawn timer
				spawnPoint.RespawnTimers[npcID] = now
				delete(spawnPoint.ActiveNPCs, npcID)
				changed = true
			}
		}
	}
	
	return newNPCs, changed
}

// hasPlayersInRange checks if any players are within the given range of a position
func (sm *SpawnManager) hasPlayersInRange(position types.Vec2, radius float64, players map[uint64]*types.Player) bool {
	radiusSquared := radius * radius
	
	for playerID, player := range players {
		if player.Health <= 0 {
			continue // Skip dead players
		}
		
		dx := player.Position.X - position.X
		dy := player.Position.Y - position.Y
		distanceSquared := dx*dx + dy*dy
		distance := distanceSquared // For logging (approximation)
		
		if distanceSquared <= radiusSquared {
			log.Printf("Player %d is within range (%.1f <= %.1f) of spawn point at (%.1f, %.1f)", 
				playerID, distance, radiusSquared, position.X, position.Y)
			return true
		}
	}
	
	return false
}

// countActiveNPCs counts how many NPCs are currently active from a spawn point
func (sm *SpawnManager) countActiveNPCs(spawnPoint *SpawnPoint, activeNPCs map[uint64]*types.NPC) int {
	count := 0
	for npcID := range spawnPoint.ActiveNPCs {
		if npc, exists := activeNPCs[npcID]; exists && npc.State != "dead" {
			count++
		}
	}
	return count
}

// spawnNPCAtPoint spawns a new NPC at the given spawn point
func (sm *SpawnManager) spawnNPCAtPoint(spawnPoint *SpawnPoint, npcID uint64) *types.NPC {
	// Generate spawn position within spawn radius
	spawnPos := sm.generateSpawnPosition(spawnPoint.Config.Position, spawnPoint.SpawnRadius)
	
	// Get NPC stats
	health, maxHealth, damage := sm.getDefaultNPCStats(spawnPoint.Config.Type)
	
	// Override with config if provided
	if spawnPoint.Config.Health > 0 {
		health = spawnPoint.Config.Health
		maxHealth = spawnPoint.Config.Health
	}
	if spawnPoint.Config.Damage > 0 {
		damage = spawnPoint.Config.Damage
	}
	
	// Use provided ID or generate new one
	if npcID == 0 {
		npcID = uint64(time.Now().UnixNano()) // Simple ID generation
	}
	
	npc := &types.NPC{
		ID:         npcID,
		Type:       spawnPoint.Config.Type,
		Position:   spawnPos,
		Velocity:   types.Vec2{X: 0, Y: 0},
		Health:     health,
		MaxHealth:  maxHealth,
		Damage:     damage,
		State:      "idle",
		LastUpdate: time.Now(),
	}
	
	return npc
}

// generateSpawnPosition generates a random position within spawn radius
func (sm *SpawnManager) generateSpawnPosition(center types.Vec2, radius float64) types.Vec2 {
	// For now, just return the center position
	// In a real implementation, you'd add random offset within radius
	return center
}

// getDefaultNPCStats returns default stats for NPC types
func (sm *SpawnManager) getDefaultNPCStats(npcType string) (health, maxHealth, damage float64) {
	switch npcType {
	case "swordman":
		return 80.0, 80.0, 20.0
	case "spearman":
		return 100.0, 100.0, 25.0
	default:
		return 50.0, 50.0, 15.0
	}
}

// GetActiveSpawnPoints returns all spawn points for debugging/monitoring
func (sm *SpawnManager) GetActiveSpawnPoints() map[uint64]*SpawnPoint {
	return sm.spawnPoints
}

// GetSpawnPointCount returns the total number of configured spawn points
func (sm *SpawnManager) GetSpawnPointCount() int {
	return len(sm.spawnPoints)
}
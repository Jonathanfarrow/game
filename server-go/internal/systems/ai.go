package systems

import (
	"math"
	"time"

	"game-server/internal/types"
)

// AISystem handles NPC artificial intelligence
type AISystem struct{}

// NewAISystem creates a new AI system
func NewAISystem() *AISystem {
	return &AISystem{}
}

// Update processes AI for all NPCs in a scene
func (ai *AISystem) Update(npcs map[uint64]*types.NPC, players map[uint64]*types.Player, deltaTime float64) bool {
	changed := false
	
	for _, npc := range npcs {
		if npc.State == "dead" {
			continue
		}
		
		npcChanged := ai.updateNPCAI(npc, players, deltaTime)
		if npcChanged {
			changed = true
		}
	}
	
	return changed
}

// updateNPCAI handles individual NPC AI logic
func (ai *AISystem) updateNPCAI(npc *types.NPC, players map[uint64]*types.Player, deltaTime float64) bool {
	changed := false
	now := time.Now()
	
	const aggroRange = 150.0  // Range at which NPCs notice players
	const attackRange = 60.0   // Range at which NPCs can attack
	const npcSpeed = 100.0     // NPC movement speed
	const attackCooldown = 2.0 // Seconds between attacks
	
	// Handle attack cooldown
	if npc.IsAttacking && now.Sub(npc.AttackStartTime).Seconds() >= 0.8 {
		npc.IsAttacking = false
		changed = true
	}
	
	// Find closest player
	var closestPlayer *types.Player
	closestDistance := math.Inf(1)
	
	for _, player := range players {
		if player.Health <= 0 {
			continue
		}
		
		dx := player.Position.X - npc.Position.X
		dy := player.Position.Y - npc.Position.Y
		distance := math.Sqrt(dx*dx + dy*dy)
		
		if distance < closestDistance {
			closestDistance = distance
			closestPlayer = player
		}
	}
	
	// Update AI state based on closest player
	if closestPlayer != nil && closestDistance < aggroRange {
		// Player in range
		if npc.State == "idle" {
			npc.State = "chasing"
			npc.Target = closestPlayer.ID
			changed = true
		}
		
		if closestDistance <= attackRange {
			// Close enough to attack
			if npc.State != "attacking" && now.Sub(npc.AttackCooldown).Seconds() >= attackCooldown {
				npc.State = "attacking"
				npc.IsAttacking = true
				npc.AttackStartTime = now
				npc.AttackCooldown = now
				npc.Velocity.X = 0
				npc.Velocity.Y = 0
				changed = true
			}
		} else if npc.State == "chasing" || npc.State == "attacking" {
			// Move toward player
			npc.State = "chasing"
			dx := closestPlayer.Position.X - npc.Position.X
			dy := closestPlayer.Position.Y - npc.Position.Y
			
			// Normalize and apply speed
			length := math.Sqrt(dx*dx + dy*dy)
			if length > 0 {
				npc.Velocity.X = (dx / length) * npcSpeed
				npc.Velocity.Y = (dy / length) * npcSpeed
				changed = true
			}
		}
	} else {
		// No player in range, go idle
		if npc.State != "idle" {
			npc.State = "idle"
			npc.Target = 0
			npc.Velocity.X = 0
			npc.Velocity.Y = 0
			changed = true
		}
	}
	
	npc.LastUpdate = now
	return changed
}
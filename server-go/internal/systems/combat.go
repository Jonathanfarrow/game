package systems

import (
	"math"

	"game-server/internal/types"
)

// CombatSystem handles damage calculations and combat mechanics
type CombatSystem struct{}

// NewCombatSystem creates a new combat system
func NewCombatSystem() *CombatSystem {
	return &CombatSystem{}
}

// ApplyPlayerAttack handles player attacking NPCs
func (cs *CombatSystem) ApplyPlayerAttack(player *types.Player, npcs map[uint64]*types.NPC, attackDirection types.Vec2) bool {
	const playerDamage = 25.0
	const attackRange = 80.0
	damaged := false
	
	for _, npc := range npcs {
		if npc.State == "dead" {
			continue
		}
		
		// Check if NPC is in attack range and direction
		dx := npc.Position.X - player.Position.X
		dy := npc.Position.Y - player.Position.Y
		distance := math.Sqrt(dx*dx + dy*dy)
		
		if distance <= attackRange {
			// Check if NPC is roughly in attack direction
			lengthSquared := attackDirection.X*attackDirection.X + attackDirection.Y*attackDirection.Y
			if lengthSquared > 0 {
				npcDir := types.Vec2{X: dx / distance, Y: dy / distance}
				dot := attackDirection.X*npcDir.X + attackDirection.Y*npcDir.Y
				if dot > 0.5 { // ~60 degree cone
					if cs.applyDamageToNPC(npc, playerDamage) {
						damaged = true
					}
				}
			}
		}
	}
	
	return damaged
}

// ApplyNPCAttack handles NPC attacking a player
func (cs *CombatSystem) ApplyNPCAttack(npc *types.NPC, player *types.Player) bool {
	const attackRange = 80.0
	
	// Check distance
	dx := player.Position.X - npc.Position.X
	dy := player.Position.Y - npc.Position.Y
	distance := math.Sqrt(dx*dx + dy*dy)
	
	if distance <= attackRange {
		return cs.applyDamageToPlayer(player, npc.Damage)
	}
	
	return false
}

// ProcessNPCAttacks handles all NPC attacks for the current tick
func (cs *CombatSystem) ProcessNPCAttacks(npcs map[uint64]*types.NPC, players map[uint64]*types.Player) bool {
	damaged := false
	
	for _, npc := range npcs {
		if npc.State != "attacking" || !npc.IsAttacking {
			continue
		}
		
		// Find target player
		if targetPlayer, exists := players[npc.Target]; exists {
			if cs.ApplyNPCAttack(npc, targetPlayer) {
				damaged = true
			}
		}
	}
	
	return damaged
}

// applyDamageToNPC applies damage to an NPC
func (cs *CombatSystem) applyDamageToNPC(npc *types.NPC, damage float64) bool {
	npc.Health -= damage
	if npc.Health <= 0 {
		npc.Health = 0
		npc.State = "dead"
	}
	return true
}

// applyDamageToPlayer applies damage to a player
func (cs *CombatSystem) applyDamageToPlayer(player *types.Player, damage float64) bool {
	player.Health -= damage
	if player.Health <= 0 {
		player.Health = 0
		// TODO: Handle player death
	}
	return true
}

// ValidateAttackRange checks if an attack is within valid range
func (cs *CombatSystem) ValidateAttackRange(attackerPos, targetPos types.Vec2, maxRange float64) bool {
	dx := targetPos.X - attackerPos.X
	dy := targetPos.Y - attackerPos.Y
	distance := math.Sqrt(dx*dx + dy*dy)
	return distance <= maxRange
}
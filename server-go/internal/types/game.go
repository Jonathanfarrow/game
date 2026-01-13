package types

import "time"

// Basic vector for positions and movement
type Vec2 struct {
	X float64 `msgpack:"x"`
	Y float64 `msgpack:"y"`
}

// Player represents a connected player
type Player struct {
	ID       uint64    `msgpack:"id"`
	Username string    `msgpack:"username"`
	Position Vec2      `msgpack:"position"`
	Velocity Vec2      `msgpack:"velocity"`
	SceneID  string    `msgpack:"scene_id"`
	LastSeen time.Time `msgpack:"-"`
	
	// Combat stats
	Health    float64 `msgpack:"health"`
	MaxHealth float64 `msgpack:"max_health"`
	
	// Attack state
	IsAttacking     bool      `msgpack:"-"`
	AttackStartTime time.Time `msgpack:"-"`
	AttackDirection Vec2      `msgpack:"-"`
	MomentumDecay   float64   `msgpack:"-"` // For gradual movement stopping after attack
}

// NPC represents a non-player character
type NPC struct {
	ID       uint64 `msgpack:"id"`
	Type     string `msgpack:"type"` // "goblin", "orc", etc
	Position Vec2   `msgpack:"position"`
	Velocity Vec2   `msgpack:"velocity"`
	SceneID  string `msgpack:"scene_id"`
	
	// Combat stats
	Health    float64 `msgpack:"health"`
	MaxHealth float64 `msgpack:"max_health"`
	Damage    float64 `msgpack:"damage"`
	
	// AI state
	State       string    `msgpack:"state"` // "idle", "chasing", "attacking", "dead"
	Target      uint64    `msgpack:"target,omitempty"` // Target player ID
	LastUpdate  time.Time `msgpack:"-"`
	
	// Attack state
	IsAttacking     bool      `msgpack:"-"`
	AttackStartTime time.Time `msgpack:"-"`
	AttackCooldown  time.Time `msgpack:"-"`
}

// PlayerSnapshot is the network representation of a player
type PlayerSnapshot struct {
	ID              uint64  `msgpack:"id"`
	Username        string  `msgpack:"username"`
	Position        Vec2    `msgpack:"position"`
	Velocity        Vec2    `msgpack:"velocity,omitempty"`
	Health          float64 `msgpack:"health"`
	MaxHealth       float64 `msgpack:"max_health"`
	IsAttacking     bool    `msgpack:"is_attacking,omitempty"`
	AttackDirection Vec2    `msgpack:"attack_direction,omitempty"`
}

// NPCSnapshot is the network representation of an NPC
type NPCSnapshot struct {
	ID        uint64  `msgpack:"id"`
	Type      string  `msgpack:"type"`
	Position  Vec2    `msgpack:"position"`
	Velocity  Vec2    `msgpack:"velocity,omitempty"`
	Health    float64 `msgpack:"health"`
	MaxHealth float64 `msgpack:"max_health"`
	State     string  `msgpack:"state"`
}

// Scene configuration
type SceneConfig struct {
	ID          string            `json:"id"`
	Name        string            `json:"name"`
	MapPath     string            `json:"map_path"`
	TilesetPath string            `json:"tileset_path"`
	SpawnPoint  Vec2              `json:"spawn_point"`
	WorldBounds Vec2              `json:"world_bounds"`
	Metadata    map[string]string `json:"metadata"`
	NPCs        []NPCSpawnConfig  `json:"npcs"`
}

// NPCSpawnConfig defines how to spawn an NPC in a scene
type NPCSpawnConfig struct {
	Type      string  `json:"type"`      // "swordman", "spearman", etc
	Position  Vec2    `json:"position"`
	Name      string  `json:"name,omitempty"`
	Health    float64 `json:"health,omitempty"`    // Override default health
	Damage    float64 `json:"damage,omitempty"`    // Override default damage
	Behavior  string  `json:"behavior,omitempty"`  // "aggressive", "patrol", etc
}

// Command represents a player input command
type Command struct {
	PlayerID uint64
	Type     string
	Data     interface{}
	Seq      uint64
}
export type EntityKind = 0 | 1
export type EquipSlot =
  | 'head' | 'chest' | 'legs' | 'feet' | 'hands' | 'mainhand' | 'offhand' | 'cape' | 'neck'

export interface EquipmentSlots {
  head?: number; chest?: number; legs?: number; feet?: number; hands?: number;
  mainhand?: number; offhand?: number; cape?: number; neck?: number
}
export interface Appearance { body: number; hair: number; hairColor: number; skin: number }

export interface EntityState {
  id: number | string; kind: EntityKind; x: number; y: number; dir: number; anim?: number;
  hp: number; maxHp: number; name?: string; model?: string; eq?: EquipmentSlots; ap?: Appearance;
  metadata?: any;
}
export interface SnapshotFull { tick: number; you: number; entities: EntityState[] }
export interface SnapshotDelta {
  tick: number
  add?: EntityState[]
  upd?: Array<Partial<EntityState> & { id: number | string }>
  del?: (number | string)[]
}

// New Go server protocol types
export interface Vec2 {
  x: number
  y: number
}

export interface PlayerSnapshot {
  id: number
  username: string
  position: Vec2
  velocity?: Vec2
}

export interface NPCSnapshot {
  id: number
  type: string
  position: Vec2
  velocity?: Vec2
  health: number
  max_health: number
  state: string
}

export interface GoSceneDelta {
  tick: number
  players?: PlayerSnapshot[]
  add?: PlayerSnapshot[]
  update?: PlayerSnapshot[]
  remove?: number[]
  npcs?: NPCSnapshot[]
  npc_add?: NPCSnapshot[]
  npc_update?: NPCSnapshot[]
  npc_remove?: number[]
}

export interface GoSceneLoad {
  scene_id: string
  name: string
  map_data: Record<string, string>
  spawn_pos: Vec2
  world_bounds: Vec2
}

export interface GoWelcome {
  player_id: number
  tick: number
  scene_id: string
}

export const C = {
  // Core client messages (matching Go server)
  Authenticate: 'authenticate',
  JoinScene: 'join_scene', 
  MoveIntent: 'player_move',
  Chat: 'chat_send',
  Ping: 'ping',
  
  // Legacy constants (for backward compatibility)
  Login: 1, CreateCharacter: 2, JoinWorld: 3, AbilityUse: 5,
  InventoryMove: 6, EquipItem: 7, UnequipItem: 8, 
  
  // Quest System
  QuestAccept: 11, QuestAbandon: 12, QuestObjectiveUpdate: 13,
  
  // World Events
  WorldEventParticipate: 14, WorldEventAction: 15,
  
  // NPCs & Entities
  NPCInteract: 16, EntityInteract: 17,
  
  // Items
  ItemPickup: 18, ItemDrop: 19, ItemUse: 20,
  
  // Scene Management
  SceneTransition: 21,
} as const

export const S = {
  // Core server messages (matching Go server)
  Welcome: 'welcome',
  SceneLoad: 'scene_load', 
  SnapshotFull: 'scene_delta', // Go server uses scene_delta for all snapshots
  SnapshotDelta: 'scene_delta',
  Chat: 'chat',
  Error: 'error',
  Pong: 'pong',
  
  // Legacy constants (for backward compatibility)
  Events: 104, 
  
  // Quest System
  QuestStart: 108, QuestProgress: 109, QuestComplete: 110, QuestFail: 111, QuestList: 112, QuestObjectiveUpdate: 113,
  
  // World Events
  WorldEventStart: 114, WorldEventUpdate: 115, WorldEventPhaseChange: 116, WorldEventComplete: 117, WorldEventList: 118,
  
  // NPCs & Entities
  NPCDialogue: 119, NPCUpdate: 120, EntitySpawn: 121, EntityDespawn: 122, EntityUpdate: 123,
  
  // Scene Management
  SceneUnload: 125, SceneUpdate: 126,
  
  // World State
  WorldStateUpdate: 127, FlagUpdate: 128,
  
  // Notifications
  Notification: 129,
} as const

export interface Envelope<T = unknown> { 
  type: string; 
  seq?: number; 
  payload: T 
}

// Legacy envelope format (for backward compatibility)
export interface LegacyEnvelope<T = unknown> { v: 1; t: number; seq: number; ack?: number; p: T }



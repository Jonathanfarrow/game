export type EntityKind = 0 | 1 // 0=player, 1=npc

export type EquipSlot =
  | 'head'
  | 'chest'
  | 'legs'
  | 'feet'
  | 'hands'
  | 'mainhand'
  | 'offhand'
  | 'cape'
  | 'neck'

export interface EquipmentSlots {
  head?: number
  chest?: number
  legs?: number
  feet?: number
  hands?: number
  mainhand?: number
  offhand?: number
  cape?: number
  neck?: number
}

export interface Appearance {
  body: number
  hair: number
  hairColor: number
  skin: number
}

export interface EntityState {
  id: number | string
  kind: EntityKind
  x: number
  y: number
  dir: number
  anim?: number
  hp: number
  maxHp: number
  name?: string
  model?: string
  eq?: EquipmentSlots
  ap?: Appearance
  metadata?: any // For NPC config, quests, dialog, etc.
  lastMoveTime?: number
  moveSpeed?: number
}

export interface SnapshotFull {
  tick: number
  you: number
  entities: EntityState[]
}

export interface SnapshotDelta {
  tick: number
  add?: EntityState[]
  upd?: Array<Partial<EntityState> & { id: number | string }>
  del?: (number | string)[]
}

export interface Inventory {
  slots: number[] // 0 means empty
}

export type ClientMsg =
  | { t: typeof C.Login; p: { token?: string } }
  | { t: typeof C.CreateCharacter; p: { name: string; appearance: Appearance } }
  | { t: typeof C.JoinWorld; p: { characterId: number } }
  | { t: typeof C.MoveIntent; p: { x: number; y: number } }
  | {
      t: typeof C.AbilityUse
      p: { abilityId: number; targetId?: number; x?: number; y?: number }
    }
  | { t: typeof C.InventoryMove; p: { fromIdx: number; toIdx: number } }
  | { t: typeof C.EquipItem; p: { fromIdx: number; slot: EquipSlot } }
  | { t: typeof C.UnequipItem; p: { slot: EquipSlot; toIdx?: number } }
  | { t: typeof C.Chat; p: { channel: 0 | 1; msg: string } }
  | { t: typeof C.Ping; p: { time: number } }

export type ServerMsg =
  | { t: typeof S.Welcome; p: { you: number; tick: number } }
  | { t: typeof S.SnapshotFull; p: SnapshotFull }
  | { t: typeof S.SnapshotDelta; p: SnapshotDelta }
  | { t: typeof S.Events; p: Event[] }
  | { t: typeof S.Chat; p: { fromName: string; msg: string; channel: 0 | 1 } }
  | { t: typeof S.Error; p: { code: number; msg?: string } }
  | { t: typeof S.Pong; p: { time: number; rtt?: number } }

export type Event =
  | { t: 1; id: number; dmg: number; hp: number; src?: number } // Damage
  | { t: 2; id: number } // Death
  | { t: 3; id: number; eq: Partial<EquipmentSlots> } // EquipChange
  | { t: 4; id: number; itemId: number; count: number } // Loot

export const C = {
  Login: 1,
  CreateCharacter: 2,
  JoinWorld: 3,
  MoveIntent: 4,
  AbilityUse: 5,
  InventoryMove: 6,
  EquipItem: 7,
  UnequipItem: 8,
  Chat: 9,
  Ping: 10,
  
  // Quest System
  QuestAccept: 11,
  QuestAbandon: 12,
  QuestObjectiveUpdate: 13,
  
  // World Events
  WorldEventParticipate: 14,
  WorldEventAction: 15,
  
  // NPCs & Entities
  NPCInteract: 16,
  EntityInteract: 17,
  
  // Items
  ItemPickup: 18,
  ItemDrop: 19,
  ItemUse: 20,
  
  // Scene Management
  SceneTransition: 21,
} as const

export const S = {
  Welcome: 101,
  SnapshotFull: 102,
  SnapshotDelta: 103,
  Events: 104,
  Chat: 105,
  Error: 106,
  Pong: 107,
  
  // Quest System
  QuestStart: 108,
  QuestProgress: 109,
  QuestComplete: 110,
  QuestFail: 111,
  QuestList: 112,
  QuestObjectiveUpdate: 113,
  
  // World Events
  WorldEventStart: 114,
  WorldEventUpdate: 115,
  WorldEventPhaseChange: 116,
  WorldEventComplete: 117,
  WorldEventList: 118,
  
  // NPCs & Entities
  NPCDialogue: 119,
  NPCUpdate: 120,
  EntitySpawn: 121,
  EntityDespawn: 122,
  EntityUpdate: 123,
  
  // Scene Management
  SceneLoad: 124,
  SceneUnload: 125,
  SceneUpdate: 126,
  
  // World State
  WorldStateUpdate: 127,
  FlagUpdate: 128,
  
  // Notifications
  Notification: 129,
} as const

export interface Envelope<T = unknown> {
  v: 1
  t: number
  seq: number
  ack?: number
  p: T
}



import type { Stats, Faction, AIType } from './Stats'

export class NPC {
  readonly id: string
  name: string
  kind: string
  spriteKey: string
  stats: Stats
  aiType: AIType
  faction: Faction
  lootTable?: string
  spawnAt: { x: number; y: number }

  constructor(params: {
    id?: string
    name: string
    kind: string
    spriteKey: string
    stats?: Partial<Stats>
    aiType?: AIType
    faction?: Faction
    lootTable?: string
    spawnAt: { x: number; y: number }
  }) {
    this.id = params.id || `npc_${Date.now()}_${Math.random().toString(36).slice(2)}`
    this.name = params.name
    this.kind = params.kind
    this.spriteKey = params.spriteKey
    this.stats = { hp: 100, attack: 10, speed: 60, ...params.stats }
    this.aiType = params.aiType || 'idle'
    this.faction = params.faction || 'neutral'
    this.lootTable = params.lootTable
    this.spawnAt = { ...params.spawnAt }
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      kind: this.kind,
      spriteKey: this.spriteKey,
      stats: this.stats,
      aiType: this.aiType,
      faction: this.faction,
      lootTable: this.lootTable,
      spawnAt: this.spawnAt,
    }
  }

  static fromJSON(json: any): NPC {
    return new NPC({
      id: json.id,
      name: json.name,
      kind: json.kind,
      spriteKey: json.spriteKey,
      stats: json.stats,
      aiType: json.aiType,
      faction: json.faction,
      lootTable: json.lootTable,
      spawnAt: json.spawnAt,
    })
  }
}




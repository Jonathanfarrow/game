import type { Stats, Faction } from './Stats'

export class Character {
  readonly id: string
  name: string
  className: string
  spriteKey: string
  stats: Stats
  faction: Faction
  spawnAt: { x: number; y: number }

  constructor(params: {
    id?: string
    name: string
    className: string
    spriteKey: string
    stats?: Partial<Stats>
    faction?: Faction
    spawnAt: { x: number; y: number }
  }) {
    this.id = params.id || `char_${Date.now()}_${Math.random().toString(36).slice(2)}`
    this.name = params.name
    this.className = params.className
    this.spriteKey = params.spriteKey
    this.stats = { hp: 100, attack: 10, speed: 60, ...params.stats }
    this.faction = params.faction || 'ally'
    this.spawnAt = { ...params.spawnAt }
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      className: this.className,
      spriteKey: this.spriteKey,
      stats: this.stats,
      faction: this.faction,
      spawnAt: this.spawnAt,
    }
  }

  static fromJSON(json: any): Character {
    return new Character({
      id: json.id,
      name: json.name,
      className: json.className,
      spriteKey: json.spriteKey,
      stats: json.stats,
      faction: json.faction,
      spawnAt: json.spawnAt,
    })
  }
}




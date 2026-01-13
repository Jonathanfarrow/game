export type PlayerSpawn = { x: number; y: number }
export type NpcSpawn = {
  id: string
  x: number
  y: number
  kind: string
  spriteKey: string
  stats: { hp: number; attack: number; speed: number }
  aiType: 'idle' | 'patrol' | 'aggressive'
  faction: 'neutral' | 'ally' | 'enemy'
  lootTable?: string
}

export class SpawnModel {
  playerSpawns: PlayerSpawn[] = []
  npcSpawns: NpcSpawn[] = []

  addPlayer(x: number, y: number): void {
    this.playerSpawns.push({ x, y })
  }
  removePlayer(index: number): void {
    this.playerSpawns.splice(index, 1)
  }
  addNpc(npc: NpcSpawn): void {
    this.npcSpawns.push(npc)
  }
  updateNpc(id: string, update: Partial<NpcSpawn>): void {
    const i = this.npcSpawns.findIndex(n => n.id === id)
    if (i >= 0) this.npcSpawns[i] = { ...this.npcSpawns[i], ...update }
  }
  removeNpc(id: string): void {
    this.npcSpawns = this.npcSpawns.filter(n => n.id !== id)
  }
}



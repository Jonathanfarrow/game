import { Tool } from './Tool'
import { SpawnModel, NpcSpawn } from '../model/SpawnModel'

export class NpcSpawnTool implements Tool {
  private kind: string
  private spriteKey: string
  constructor(private spawns: SpawnModel, opts?: { kind?: string; spriteKey?: string }) {
    this.kind = opts?.kind || 'warrior'
    this.spriteKey = opts?.spriteKey || 'b_house1'
  }
  onPointerDown(tileX: number, tileY: number): void {
    const id = `npc_${Date.now()}_${Math.random().toString(36).slice(2)}`
    const npc: NpcSpawn = {
      id, x: tileX, y: tileY, kind: this.kind, spriteKey: this.spriteKey,
      stats: { hp: 100, attack: 10, speed: 60 },
      aiType: 'idle',
      faction: 'neutral'
    }
    this.spawns.addNpc(npc)
    window.dispatchEvent(new CustomEvent('editor:spawnsChanged'))
  }
  onPointerMove(): void {}
  onPointerUp(): void {}
}



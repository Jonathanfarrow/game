import { Tool } from './Tool'
import { SpawnModel } from '../model/SpawnModel'

export class PlayerSpawnTool implements Tool {
  constructor(private spawns: SpawnModel) {}
  onPointerDown(tileX: number, tileY: number): void {
    this.spawns.addPlayer(tileX, tileY)
    window.dispatchEvent(new CustomEvent('editor:spawnsChanged'))
  }
  onPointerMove(): void {}
  onPointerUp(): void {}
}



import { Tool } from './Tool'
import { ObjectRenderer } from '../render/ObjectRenderer'

export class StampTool implements Tool {
  constructor(private objectRenderer: ObjectRenderer, private getKey: () => string | undefined) {}
  onPointerDown(tileX: number, tileY: number): void {
    const key = this.getKey()
    if (!key) return
    const x = (tileX + 0.5) * 64
    const y = (tileY + 1) * 64
    this.objectRenderer.add({ x, y, key, depth: y })
  }
  onPointerMove(): void {}
  onPointerUp(): void {}
}



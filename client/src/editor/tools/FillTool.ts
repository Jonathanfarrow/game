import { Tool } from './Tool'
import { TileMapModel } from '../model/TileMapModel'
import { EditorState } from '../state/EditorState'
import { ChunkRenderer } from '../render/ChunkRenderer'
import { UndoRedoManager } from '../state/UndoRedo'

export class FillTool implements Tool {
  constructor(
    private state: EditorState,
    private model: TileMapModel,
    private renderer: ChunkRenderer,
    private undo: UndoRedoManager
  ) {}

  private floodFill(layer: number, sx: number, sy: number, target: number, replacement: number): void {
    if (target === replacement) return
    const w = this.model.width
    const h = this.model.height
    const q: Array<[number, number]> = []
    const seen = new Uint8Array(w * h)
    const idx = (x: number, y: number) => y * w + x
    q.push([sx, sy])
    seen[idx(sx, sy)] = 1
    this.undo.begin()
    while (q.length) {
      const [x, y] = q.pop() as [number, number]
      const cur = this.model.getTile(layer, x, y)
      if (cur !== target) continue
      this.undo.record({ layer, x, y, from: cur, to: replacement })
      this.model.setTile(layer, x, y, replacement)
      if (x > 0 && !seen[idx(x - 1, y)]) { seen[idx(x - 1, y)] = 1; q.push([x - 1, y]) }
      if (x + 1 < w && !seen[idx(x + 1, y)]) { seen[idx(x + 1, y)] = 1; q.push([x + 1, y]) }
      if (y > 0 && !seen[idx(x, y - 1)]) { seen[idx(x, y - 1)] = 1; q.push([x, y - 1]) }
      if (y + 1 < h && !seen[idx(x, y + 1)]) { seen[idx(x, y + 1)] = 1; q.push([x, y + 1]) }
    }
    this.undo.commit()
    // Redraw whole layer for simplicity; later optimize dirty rects
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        this.renderer.redrawTile(layer, x, y)
      }
    }
  }

  onPointerDown(tileX: number, tileY: number): void {
    if (tileX < 0 || tileY < 0 || tileX >= this.model.width || tileY >= this.model.height) return
    const layer = this.state.activeLayerIndex
    const from = this.model.getTile(layer, tileX, tileY)
    const to = this.state.currentTile
    this.floodFill(layer, tileX, tileY, from, to)
  }
  onPointerMove(): void {}
  onPointerUp(): void {}
}



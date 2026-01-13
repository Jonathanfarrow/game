import { Tool } from './Tool'
import { TileMapModel } from '../model/TileMapModel'
import { EditorState } from '../state/EditorState'
import { ChunkRenderer } from '../render/ChunkRenderer'
import { UndoRedoManager } from '../state/UndoRedo'

export class BrushTool implements Tool {
  private lastPaintX = -1
  private lastPaintY = -1
  constructor(
    private state: EditorState,
    private model: TileMapModel,
    private renderer: ChunkRenderer,
    private undo: UndoRedoManager
  ) {}

  private paint(tileX: number, tileY: number): void {
    if (tileX < 0 || tileY < 0 || tileX >= this.model.width || tileY >= this.model.height) return
    // Avoid redundant writes when dragging inside same tile
    if (tileX === this.lastPaintX && tileY === this.lastPaintY) return
    this.lastPaintX = tileX
    this.lastPaintY = tileY
    const layer = this.state.activeLayerIndex
    const from = this.model.getTile(layer, tileX, tileY)
    const to = this.state.currentTile
    if (from === to) return
    this.model.setTile(layer, tileX, tileY, to)
    this.undo.record({ layer, x: tileX, y: tileY, from, to })
    this.renderer.redrawTile(this.state.activeLayerIndex, tileX, tileY)
  }

  onPointerDown(tileX: number, tileY: number): void {
    this.undo.begin()
    this.paint(tileX, tileY)
  }
  onPointerMove(tileX: number, tileY: number): void {
    this.paint(tileX, tileY)
  }
  onPointerUp(): void {
    this.lastPaintX = -1
    this.lastPaintY = -1
    this.undo.commit()
  }
}


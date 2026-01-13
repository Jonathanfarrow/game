import { Tool } from './Tool'
import { TileMapModel } from '../model/TileMapModel'
import { EditorState } from '../state/EditorState'
import { ChunkRenderer } from '../render/ChunkRenderer'
import { UndoRedoManager } from '../state/UndoRedo'

export class EraserTool implements Tool {
  private lastX = -1
  private lastY = -1
  constructor(
    private state: EditorState,
    private model: TileMapModel,
    private renderer: ChunkRenderer,
    private undo: UndoRedoManager
  ) {}

  private erase(tileX: number, tileY: number): void {
    if (tileX < 0 || tileY < 0 || tileX >= this.model.width || tileY >= this.model.height) return
    if (tileX === this.lastX && tileY === this.lastY) return
    this.lastX = tileX
    this.lastY = tileY
    const layer = this.state.activeLayerIndex
    const from = this.model.getTile(layer, tileX, tileY)
    const to = this.model.getDefaultTile()
    if (from === to) return
    this.model.setTile(layer, tileX, tileY, to)
    this.undo.record({ layer, x: tileX, y: tileY, from, to })
    this.renderer.redrawTile(layer, tileX, tileY)
  }

  onPointerDown(tileX: number, tileY: number): void {
    this.undo.begin()
    this.erase(tileX, tileY)
  }
  onPointerMove(tileX: number, tileY: number): void {
    this.erase(tileX, tileY)
  }
  onPointerUp(): void {
    this.lastX = -1
    this.lastY = -1
    this.undo.commit()
  }
}



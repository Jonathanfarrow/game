import { TileMapModel } from '../model/TileMapModel'
import { ChunkRenderer } from '../render/ChunkRenderer'

export interface TileChange {
  layer: number
  x: number
  y: number
  from: number
  to: number
}

export class UndoRedoManager {
  private undoStack: TileChange[][] = []
  private redoStack: TileChange[][] = []
  private current: TileChange[] | null = null
  private readonly limit = 200

  begin(): void {
    this.current = []
  }

  record(change: TileChange): void {
    if (!this.current) return
    // Deduplicate: if last change targets same cell, overwrite
    const last = this.current[this.current.length - 1]
    if (last && last.layer === change.layer && last.x === change.x && last.y === change.y) {
      last.to = change.to
    } else {
      this.current.push(change)
    }
  }

  commit(): void {
    if (!this.current || this.current.length === 0) { this.current = null; return }
    this.undoStack.push(this.current)
    if (this.undoStack.length > this.limit) this.undoStack.shift()
    this.current = null
    this.redoStack.length = 0
  }

  undo(model: TileMapModel, renderer: ChunkRenderer): void {
    const batch = this.undoStack.pop()
    if (!batch) return
    // Apply inverse in reverse order
    for (let i = batch.length - 1; i >= 0; i--) {
      const c = batch[i]
      model.setTile(c.layer, c.x, c.y, c.from)
      renderer.redrawTile(c.layer, c.x, c.y)
    }
    this.redoStack.push(batch)
  }

  redo(model: TileMapModel, renderer: ChunkRenderer): void {
    const batch = this.redoStack.pop()
    if (!batch) return
    for (const c of batch) {
      model.setTile(c.layer, c.x, c.y, c.to)
      renderer.redrawTile(c.layer, c.x, c.y)
    }
    this.undoStack.push(batch)
  }
}



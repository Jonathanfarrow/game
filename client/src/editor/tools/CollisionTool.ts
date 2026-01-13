import { Tool } from './Tool'
import { CollisionGrid } from '../model/CollisionGrid'
import { ChunkRenderer } from '../render/ChunkRenderer'
import Phaser from 'phaser'

export class CollisionTool implements Tool {
  private grid: CollisionGrid
  private overlay: Phaser.GameObjects.Graphics
  private tileW: number
  private tileH: number
  private painting = false
  private paintValue = true

  constructor(grid: CollisionGrid, overlay: Phaser.GameObjects.Graphics, tileWidth: number, tileHeight: number) {
    this.grid = grid
    this.overlay = overlay
    this.tileW = tileWidth
    this.tileH = tileHeight
  }

  private drawCell(x: number, y: number): void {
    const gx = x * this.tileW
    const gy = y * this.tileH
    this.overlay.fillStyle(0xff3b30, 0.35)
    this.overlay.fillRect(gx, gy, this.tileW, this.tileH)
    this.overlay.lineStyle(1, 0xff3b30, 0.6)
    this.overlay.strokeRect(gx + 0.5, gy + 0.5, this.tileW - 1, this.tileH - 1)
  }

  private redrawDirty(x: number, y: number): void {
    // For simplicity, clear and redraw whole overlay; optimize later
    this.overlay.clear()
    for (let yy = 0; yy < this.grid.height; yy++) {
      for (let xx = 0; xx < this.grid.width; xx++) {
        if (this.grid.get(xx, yy)) this.drawCell(xx, yy)
      }
    }
  }

  onPointerDown(tileX: number, tileY: number): void {
    if (tileX < 0 || tileY < 0 || tileX >= this.grid.width || tileY >= this.grid.height) return
    // Determine paint value based on current cell (left-drag to flip consistently)
    this.paintValue = !this.grid.get(tileX, tileY)
    this.painting = true
    this.grid.set(tileX, tileY, this.paintValue)
    this.redrawDirty(tileX, tileY)
  }
  onPointerMove(tileX: number, tileY: number): void {
    if (!this.painting) return
    if (tileX < 0 || tileY < 0 || tileX >= this.grid.width || tileY >= this.grid.height) return
    if (this.grid.get(tileX, tileY) !== this.paintValue) {
      this.grid.set(tileX, tileY, this.paintValue)
      this.redrawDirty(tileX, tileY)
    }
  }
  onPointerUp(): void {
    this.painting = false
  }
}



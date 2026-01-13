import Phaser from 'phaser'
import { TileMapModel } from '../model/TileMapModel'
import type { TilesetDef } from '../state/EditorState'

export class ChunkRenderer {
  private scene: Phaser.Scene
  private model: TileMapModel
  private tilesets: TilesetDef[] = []
  private layers: Phaser.Tilemaps.TilemapLayer[] = []
  private map?: Phaser.Tilemaps.Tilemap
  constructor(scene: Phaser.Scene, model: TileMapModel, tilesets: TilesetDef[] | string) {
    this.scene = scene
    this.model = model
    if (Array.isArray(tilesets)) {
      this.tilesets = tilesets
    } else {
      this.tilesets = [{
        key: tilesets,
        src: '',
        tileWidth: this.model.tileWidth,
        tileHeight: this.model.tileHeight,
        columns: 1,
        rows: 1,
        firstgid: 1,
        tilecount: 1
      }]
    }
    this.init()
  }
  private init(): void {
    // For scaffold: use a Phaser tilemap as a backing layer; replace with chunked renderer later
    this.map = this.scene.make.tilemap({
      width: this.model.width,
      height: this.model.height,
      tileWidth: this.model.tileWidth,
      tileHeight: this.model.tileHeight
    })
    const tilesets = []
    for (const ts of this.tilesets) {
      const t = this.map.addTilesetImage(
        ts.key,
        ts.key,
        ts.tileWidth,
        ts.tileHeight,
        0,
        0,
        ts.firstgid
      )
      if (t) tilesets.push(t)
    }
    if (tilesets.length === 0) throw new Error('No tilesets found')
    // Create initial layer set supporting mixing tilesets
    this.syncLayers(tilesets as any)
  }
  recreate(): void {
    // Dispose existing
    for (const l of this.layers) l.destroy()
    this.layers = []
    if (this.map) this.map.destroy()
    this.init()
  }
  setTilesets(ts: TilesetDef[]): void {
    this.tilesets = ts.slice()
  }
  private syncLayers(tiles: Phaser.Tilemaps.Tileset[] | Phaser.Tilemaps.Tileset): void {
    if (!this.map) return
    // Ensure we have at least model.layerCount layers
    for (let i = this.layers.length; i < this.model.layerCount; i++) {
      const layer = this.map.createBlankLayer(`layer${i}`, tiles as any, 0, 0) as Phaser.Tilemaps.TilemapLayer
      layer.setVisible(true)
      layer.setDepth(i)
      this.layers.push(layer)
    }
    // If there are more render layers than model layers, hide extras
    for (let i = this.model.layerCount; i < this.layers.length; i++) {
      this.layers[i].setVisible(false)
    }
  }
  redrawAll(): void {
    if (!this.map) return
    const ts = this.tilesets
      .map(t => this.map?.getTileset(t.key))
      .filter(Boolean) as Phaser.Tilemaps.Tileset[]
    if (ts.length === 0) return
    this.syncLayers(ts)
    for (let li = 0; li < this.model.layerCount; li++) {
      const layer = this.layers[li]
      if (!layer) continue
      layer.setVisible(true)
      for (let y = 0; y < this.model.height; y++) {
        for (let x = 0; x < this.model.width; x++) {
          let id = this.model.getTile(li, x, y)
          if (id <= 0) {
            layer.putTileAt(-1, x, y)
          } else {
            layer.putTileAt(id, x, y)
          }
        }
      }
    }
  }
  redrawTile(layerIndex: number, x: number, y: number): void {
    const layer = this.layers[layerIndex]
    if (!layer) return
    let id = this.model.getTile(layerIndex, x, y)
    if (id <= 0) {
      layer.putTileAt(-1, x, y)
    } else {
      layer.putTileAt(id, x, y)
    }
  }
}


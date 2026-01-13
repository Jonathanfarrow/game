import { ChunkStore } from './ChunkStore'

export interface TileMapInit {
  tileWidth: number
  tileHeight: number
  width: number
  height: number
  defaultTile: number
  chunkSize?: number
  layers?: number
}

export class TileLayer {
  readonly chunkSize: number
  private chunks: ChunkStore<Uint16Array>
  private defaultTile: number
  constructor(defaultTile: number, chunkSize: number) {
    this.defaultTile = defaultTile
    this.chunkSize = chunkSize
    this.chunks = new ChunkStore<Uint16Array>()
  }
  getChunk(cx: number, cy: number): Uint16Array {
    let c = this.chunks.get(cx, cy)
    if (!c) {
      c = new Uint16Array(this.chunkSize * this.chunkSize)
      c.fill(this.defaultTile)
      this.chunks.set(cx, cy, c)
    }
    return c
  }
}

export class TileMapModel {
  readonly tileWidth: number
  readonly tileHeight: number
  private _width: number
  private _height: number
  readonly chunkSize: number
  private _layers: TileLayer[]
  private readonly defaultTile: number

  constructor(init: TileMapInit) {
    this.tileWidth = init.tileWidth
    this.tileHeight = init.tileHeight
    this._width = init.width
    this._height = init.height
    this.chunkSize = init.chunkSize ?? 64
    const layerCount = init.layers ?? 1
    this.defaultTile = init.defaultTile
    this._layers = Array.from({ length: layerCount }, () => new TileLayer(this.defaultTile, this.chunkSize))
  }

  private tileToChunk(t: number): { c: number; r: number } {
    const c = Math.floor(t / this.chunkSize)
    const r = t % this.chunkSize
    return { c, r }
  }

  getTile(layerIndex: number, x: number, y: number): number {
    const layer = this._layers[layerIndex]
    const { c: cx, r: rx } = this.tileToChunk(x)
    const { c: cy, r: ry } = this.tileToChunk(y)
    const chunk = layer.getChunk(cx, cy)
    return chunk[ry * this.chunkSize + rx]
  }

  setTile(layerIndex: number, x: number, y: number, tileId: number): void {
    const layer = this._layers[layerIndex]
    const { c: cx, r: rx } = this.tileToChunk(x)
    const { c: cy, r: ry } = this.tileToChunk(y)
    const chunk = layer.getChunk(cx, cy)
    chunk[ry * this.chunkSize + rx] = tileId
  }

  get layerCount(): number {
    return this._layers.length
  }
  get width(): number { return this._width }
  get height(): number { return this._height }
  getDefaultTile(): number { return this.defaultTile }

  addLayer(): number {
    this._layers.push(new TileLayer(this.defaultTile, this.chunkSize))
    return this._layers.length - 1
  }

  removeLayer(index: number): void {
    if (index < 0 || index >= this._layers.length) return
    this._layers.splice(index, 1)
  }

  resize(width: number, height: number): void {
    this._width = Math.max(1, Math.floor(width))
    this._height = Math.max(1, Math.floor(height))
    // Chunks are lazy; no need to rebuild here
  }
}


export type TilesetDef = {
  key: string
  src: string
  tileWidth: number
  tileHeight: number
  columns: number
  rows: number
  firstgid: number
  tilecount: number
}

export class TilesetRegistry {
  private defs: TilesetDef[] = []
  add(def: TilesetDef): void {
    this.defs.push(def)
  }
  all(): TilesetDef[] {
    return this.defs.slice()
  }
  replace(defs: TilesetDef[]): void {
    this.defs = defs.slice()
  }
}

export class EditorState {
  tilesets = new TilesetRegistry()
  currentTile = 0
  activeLayerIndex = 0
  private _map: any
  private selectedTilesetIndex = 0
  private tilesetListeners: Array<(index: number) => void> = []
  private pinned: Array<{ key: string; src: string; name: string; category: string }> = []
  private pinnedListeners: Array<() => void> = []

  setActiveMap(map: any): void {
    this._map = map
    this.activeLayerIndex = 0
  }
  get map(): any {
    return this._map
  }

  setSelectedTileset(index: number): void {
    this.selectedTilesetIndex = Math.max(0, Math.min(index, this.tilesets.all().length - 1))
    for (const l of this.tilesetListeners) l(this.selectedTilesetIndex)
  }
  getSelectedTileset(): number {
    return this.selectedTilesetIndex
  }
  onSelectedTilesetChange(cb: (index: number) => void): () => void {
    this.tilesetListeners.push(cb)
    return () => {
      const i = this.tilesetListeners.indexOf(cb)
      if (i >= 0) this.tilesetListeners.splice(i, 1)
    }
  }
  addPinned(asset: { key: string; src: string; name: string; category: string }): void {
    // De-dup
    this.pinned = this.pinned.filter(p => p.key !== asset.key)
    this.pinned.unshift(asset)
    if (this.pinned.length > 3) this.pinned = this.pinned.slice(0, 3)
    for (const l of this.pinnedListeners) l()
  }
  removePinned(key: string): void {
    this.pinned = this.pinned.filter(p => p.key !== key)
    for (const l of this.pinnedListeners) l()
  }
  getPinned(): Array<{ key: string; src: string; name: string; category: string }> {
    return this.pinned.slice()
  }
  onPinnedChange(cb: () => void): () => void {
    this.pinnedListeners.push(cb)
    return () => {
      const i = this.pinnedListeners.indexOf(cb)
      if (i >= 0) this.pinnedListeners.splice(i, 1)
    }
  }
}


import { EditorState, TilesetDef } from '../state/EditorState'
import type { PlacedObject } from '../render/ObjectRenderer'
import { TileMapModel } from '../model/TileMapModel'

export type SavedMap = {
  tileWidth: number
  tileHeight: number
  width: number
  height: number
  version?: number
  tilesets: TilesetDef[]
  layers: number[][] // flattened y*width+x arrays per layer
  objects?: PlacedObject[]
  collisions?: number[][] // RLE rows [v,count,...] per row
  playerSpawns?: Array<{ x: number; y: number }>
  npcs?: Array<{
    id: string
    x: number
    y: number
    kind: string
    spriteKey: string
    stats: { hp: number; attack: number; speed: number }
    aiType: 'idle' | 'patrol' | 'aggressive'
    faction: 'neutral' | 'ally' | 'enemy'
    lootTable?: string
  }>
}

export function exportMap(state: EditorState, model: TileMapModel): SavedMap {
  const layers: number[][] = []
  for (let li = 0; li < model.layerCount; li++) {
    const arr: number[] = new Array(model.width * model.height)
    let k = 0
    for (let y = 0; y < model.height; y++) {
      for (let x = 0; x < model.width; x++) {
        arr[k++] = model.getTile(li, x, y)
      }
    }
    layers.push(arr)
  }
  return {
    tileWidth: model.tileWidth,
    tileHeight: model.tileHeight,
    width: model.width,
    height: model.height,
    tilesets: state.tilesets.all(),
    layers
  }
}

export function downloadJSON(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export async function importMap(file: File, state: EditorState, model: TileMapModel): Promise<SavedMap> {
  const text = await file.text()
  const json = JSON.parse(text) as SavedMap
  // Resize model
  model.resize(json.width, json.height)
  // TODO: reconcile tilesets if needed; for now assume same tileset suite exists and GIDs match
  // Load layers
  for (let li = 0; li < json.layers.length; li++) {
    const arr = json.layers[li]
    for (let y = 0; y < json.height; y++) {
      for (let x = 0; x < json.width; x++) {
        const id = arr[y * json.width + x] ?? 0
        // Add layers if needed
        if (li >= model.layerCount) model.addLayer()
        model.setTile(li, x, y, id)
      }
    }
  }
  return json
}


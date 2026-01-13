import { EditorState } from '../state/EditorState'
import { TileMapModel } from '../model/TileMapModel'

export class LayersPanel {
  private root: HTMLElement
  private state: EditorState
  private onChange: () => void
  constructor(elementId: string, state: EditorState, onChange: () => void) {
    this.root = document.getElementById(elementId)!
    this.state = state
    this.onChange = onChange
    this.render()
    this.bindButtons()
  }
  private render(): void {
    this.root.innerHTML = ''
    const map = this.state.map as TileMapModel
    const list = document.createElement('div')
    for (let i = map.layerCount - 1; i >= 0; i--) {
      const item = document.createElement('div')
      item.textContent = i === 0 ? `Layer ${i} (Ground)` : `Layer ${i}`
      item.style.padding = '6px'
      item.style.cursor = 'pointer'
      item.style.background = this.state.activeLayerIndex === i ? '#1b2433' : '#121722'
      item.style.border = '1px solid #2b3547'
      item.style.marginBottom = '4px'
      item.addEventListener('click', () => {
        this.state.activeLayerIndex = i
        this.render()
        this.onChange()
      })
      list.appendChild(item)
    }
    this.root.appendChild(list)
  }
  private bindButtons(): void {
    const addBtn = document.getElementById('btnAddLayer')
    const removeBtn = document.getElementById('btnRemoveLayer')
    addBtn?.addEventListener('click', () => {
      const map = this.state.map as TileMapModel
      const newIndex = map.addLayer()
      this.state.activeLayerIndex = newIndex
      this.render()
      this.onChange()
    })
    removeBtn?.addEventListener('click', () => {
      const map = this.state.map as TileMapModel
      const idx = this.state.activeLayerIndex
      if (map.layerCount <= 1) return
      map.removeLayer(idx)
      this.state.activeLayerIndex = Math.max(0, idx - 1)
      this.render()
      this.onChange()
    })
  }
}


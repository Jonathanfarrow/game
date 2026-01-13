import { EditorState } from '../state/EditorState'

export class TilesetList {
  private root: HTMLElement
  private state: EditorState
  private onChange?: () => void
  constructor(elementId: string, state: EditorState, onChange?: () => void) {
    this.root = document.getElementById(elementId)!
    this.state = state
    this.onChange = onChange
    this.render()
    state.onSelectedTilesetChange(() => this.render())
    // Re-render if tilesets change in the future (not wired here; could add event)
  }
  private render(): void {
    this.root.innerHTML = ''
    const all = this.state.tilesets.all()
    const sel = this.state.getSelectedTileset()
    all.forEach((ts, idx) => {
      const item = document.createElement('div')
      item.textContent = ts.key
      item.style.padding = '6px'
      item.style.cursor = 'pointer'
      item.style.background = sel === idx ? '#1b2433' : '#121722'
      item.style.border = '1px solid #2b3547'
      item.style.marginBottom = '4px'
      item.addEventListener('click', () => {
        this.state.setSelectedTileset(idx)
        this.onChange?.()
      })
      this.root.appendChild(item)
    })
  }
}


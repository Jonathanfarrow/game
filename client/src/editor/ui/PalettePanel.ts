import { EditorState } from '../state/EditorState'

export class PalettePanel {
  private root: HTMLElement
  private state: EditorState
  private resizeHandler?: () => void
  constructor(elementId: string, state: EditorState) {
    this.root = document.getElementById(elementId)!
    this.state = state
    this.render()
    // Recompute responsive columns on resize
    const onResize = () => this.updateGridColumns()
    window.addEventListener('resize', onResize)
    this.resizeHandler = onResize
    // Refresh palette when tileset selection changes
    this.state.onSelectedTilesetChange(() => this.refresh())
  }
  private render(): void {
    this.root.innerHTML = ''
    const all = this.state.tilesets.all()
    const sel = this.state.getSelectedTileset()
    const ts = all[sel] ?? all[0]
    if (!ts) return
    const imgUrl = ts.src
    const tileW = ts.tileWidth
    const tileH = ts.tileHeight
    const columns = ts.columns
    const rows = ts.rows
    const total = ts.tilecount
    const cell = 28
    const scaleX = cell / tileW
    const scaleY = cell / tileH
    const bgSize = `${(columns * tileW) * scaleX}px ${(rows * tileH) * scaleY}px`
    // Build tiles
    for (let i = 0; i < total; i++) {
      const tx = i % columns
      const ty = Math.floor(i / columns)
      const el = document.createElement('div')
      el.className = 'tile'
      el.title = `Tile ${i}`
      el.style.backgroundImage = `url("${imgUrl}")`
      el.style.backgroundRepeat = 'no-repeat'
      el.style.imageRendering = 'pixelated'
      el.style.backgroundSize = bgSize
      el.style.backgroundPosition = `-${tx * tileW * scaleX}px -${ty * tileH * scaleY}px`
      el.addEventListener('click', () => {
        // Paint as global gid so mixing works on same layer
        this.state.currentTile = ts.firstgid + i
        
        // Update visual selection
        this.root.querySelectorAll('.tile').forEach(tile => tile.classList.remove('selected'))
        el.classList.add('selected')
      })
      this.root.appendChild(el)
    }
    // Apply responsive columns after content exists
    this.updateGridColumns()
    
    // Select first tile by default
    if (total > 0) {
      this.state.currentTile = ts.firstgid + 0 // First tile (index 0)
      const firstTile = this.root.querySelector('.tile')
      if (firstTile) {
        firstTile.classList.add('selected')
      }
    }
  }
  private updateGridColumns(): void {
    const gap = 6
    const cell = 28
    const panel = this.root.parentElement as HTMLElement | null
    const width = (panel?.clientWidth ?? this.root.clientWidth) - 16 // account for padding
    const cols = Math.max(1, Math.floor((width + gap) / (cell + gap)))
    this.root.style.gridTemplateColumns = `repeat(${cols}, ${cell}px)`
  }
  public refresh(): void {
    this.render()
  }
}


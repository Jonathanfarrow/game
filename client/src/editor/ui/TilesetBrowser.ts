import { EditorState } from '../state/EditorState'

export class TilesetBrowser {
  private root: HTMLElement
  private state: EditorState
  constructor(elementId: string, state: EditorState) {
    this.root = document.getElementById(elementId)!
    this.state = state
    this.render()
    state.onSelectedTilesetChange(() => this.render())
  }
  private render(): void {
    this.root.innerHTML = ''
    const all = this.state.tilesets.all()
    const sel = this.state.getSelectedTileset()
    all.forEach((ts, idx) => {
      const div = document.createElement('div')
      div.className = 'ts-thumb' + (sel === idx ? ' sel' : '')
      div.style.backgroundImage = `url("${ts.src}")`
      div.title = ts.key
      div.addEventListener('click', () => this.state.setSelectedTileset(idx))
      this.root.appendChild(div)
    })
  }
}



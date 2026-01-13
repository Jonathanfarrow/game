import { EditorState } from '../state/EditorState'

export class PinnedPanel {
  private root: HTMLElement
  private state: EditorState
  private unlisten?: () => void
  constructor(elementId: string, state: EditorState) {
    this.root = document.getElementById(elementId)!
    this.state = state
    this.render()
    this.unlisten = state.onPinnedChange(() => this.render())
  }
  private render(): void {
    this.root.innerHTML = ''
    const list = document.createElement('div')
    const pinned = this.state.getPinned()
    for (const p of pinned) {
      const row = document.createElement('div')
      row.style.display = 'flex'
      row.style.alignItems = 'center'
      row.style.gap = '8px'
      row.style.marginBottom = '6px'
      const thumb = document.createElement('div')
      thumb.style.width = '32px'
      thumb.style.height = '32px'
      thumb.style.backgroundImage = `url("${p.src}")`
      thumb.style.backgroundSize = 'cover'
      thumb.style.border = '1px solid #2b3547'
      thumb.style.borderRadius = '4px'
      const label = document.createElement('div')
      label.textContent = p.name
      label.style.flex = '1'
      label.style.fontSize = '12px'
      label.style.whiteSpace = 'nowrap'
      label.style.overflow = 'hidden'
      label.style.textOverflow = 'ellipsis'
      const unpin = document.createElement('button')
      unpin.textContent = 'Unpin'
      unpin.className = 'btn'
      unpin.style.padding = '4px 6px'
      unpin.addEventListener('click', () => this.state.removePinned(p.key))
      row.appendChild(thumb)
      row.appendChild(label)
      row.appendChild(unpin)
      list.appendChild(row)
    }
    this.root.appendChild(list)
  }
}



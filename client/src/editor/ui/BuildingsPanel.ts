export class BuildingsPanel {
  private root: HTMLElement
  private selectedKey?: string
  constructor(elementId: string, onSelect: (key: string) => void) {
    this.root = document.getElementById(elementId)!
    this.render(onSelect)
  }
  private render(onSelect: (key: string) => void): void {
    this.root.innerHTML = ''
    const keys = [
      { key: 'b_house1', name: 'House 1' },
      { key: 'b_house2', name: 'House 2' },
      { key: 'b_castle', name: 'Castle' },
      { key: 'b_tower', name: 'Tower' },
    ]
    for (const k of keys) {
      const item = document.createElement('div')
      item.textContent = k.name
      item.style.padding = '6px'
      item.style.cursor = 'pointer'
      item.style.background = this.selectedKey === k.key ? '#1b2433' : '#121722'
      item.style.border = '1px solid #2b3547'
      item.style.marginBottom = '4px'
      item.addEventListener('click', () => {
        this.selectedKey = k.key
        onSelect(k.key)
        this.render(onSelect)
      })
      this.root.appendChild(item)
    }
  }
}



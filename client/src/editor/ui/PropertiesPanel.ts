import { SpawnModel } from '../model/SpawnModel'

type Selection =
  | { type: 'player'; index: number; x: number; y: number }
  | { type: 'npc'; id: string; kind: string; spriteKey: string; hp: number; attack: number; speed: number; aiType: string; faction: string; lootTable?: string }
  | null

export class PropertiesPanel {
  private body: HTMLElement
  private selection: Selection = null

  constructor(containerId: string) {
    this.body = document.getElementById(containerId)!
    window.addEventListener('editor:selectSpawn', (e: Event) => {
      this.selection = (e as CustomEvent).detail as Selection
      this.render()
    })
    // Removed auto-refresh on spawnsChanged to prevent form resets
    this.render()
  }

  private render(): void {
    this.body.innerHTML = ''
    if (!this.selection) {
      this.body.textContent = 'No selection'
      return
    }
    if (this.selection.type === 'player') {
      const title = document.createElement('div')
      title.textContent = 'Player Spawn'
      const pos = document.createElement('div')
      pos.style.fontSize = '12px'
      pos.style.opacity = '0.8'
      pos.textContent = `Tile: (${this.selection.x}, ${this.selection.y})`
      const del = document.createElement('button')
      del.textContent = 'Delete'
      del.className = 'btn'
      del.style.marginTop = '8px'
      del.onclick = () => {
        window.dispatchEvent(new CustomEvent('editor:deleteSpawn', { detail: { type: 'player', index: this.selection && (this.selection as any).index } }))
      }
      this.body.appendChild(title)
      this.body.appendChild(pos)
      this.body.appendChild(del)
      return
    }
    if (this.selection.type === 'npc') {
      const sel = this.selection
      this.body.appendChild(this.makeHeader('NPC'))
      this.body.appendChild(this.makeText('Kind', sel.kind, v => this.updateNpc({ kind: v })))
      this.body.appendChild(this.makeText('Sprite Key', sel.spriteKey, v => this.updateNpc({ spriteKey: v })))
      this.body.appendChild(this.makeNumber('HP', sel.hp, v => this.updateNpc({ stats: { hp: v } })))
      this.body.appendChild(this.makeNumber('Attack', sel.attack, v => this.updateNpc({ stats: { attack: v } })))
      this.body.appendChild(this.makeNumber('Speed', sel.speed, v => this.updateNpc({ stats: { speed: v } })))
      this.body.appendChild(this.makeSelect('AI', sel.aiType, ['idle', 'patrol', 'aggressive'], v => this.updateNpc({ aiType: v })))
      this.body.appendChild(this.makeSelect('Faction', sel.faction, ['neutral', 'ally', 'enemy'], v => this.updateNpc({ faction: v })))
      this.body.appendChild(this.makeText('Loot Table', sel.lootTable || '', v => this.updateNpc({ lootTable: v })))
      const del = document.createElement('button')
      del.textContent = 'Delete'
      del.className = 'btn'
      del.style.marginTop = '8px'
      del.onclick = () => {
        window.dispatchEvent(new CustomEvent('editor:deleteSpawn', { detail: { type: 'npc', id: sel.id } }))
      }
      this.body.appendChild(del)
    }
  }

  private updateNpc(partial: any): void {
    if (!this.selection || this.selection.type !== 'npc') return
    window.dispatchEvent(new CustomEvent('editor:updateNpc', { detail: { id: this.selection.id, update: partial } }))
  }

  private makeHeader(text: string): HTMLElement {
    const el = document.createElement('div')
    el.textContent = text
    return el
  }
  private makeText(label: string, val: string, onChange: (v: string) => void): HTMLElement {
    const row = document.createElement('div')
    row.style.display = 'flex'
    row.style.flexDirection = 'column'
    const l = document.createElement('label')
    l.textContent = label
    l.style.fontSize = '12px'
    const input = document.createElement('input')
    input.value = val
    input.oninput = () => onChange(input.value)
    input.style.background = '#111621'
    input.style.color = '#e7e9ee'
    input.style.border = '1px solid #2a3142'
    input.style.borderRadius = '6px'
    input.style.padding = '6px 8px'
    row.appendChild(l)
    row.appendChild(input)
    return row
  }
  private makeNumber(label: string, val: number, onChange: (v: number) => void): HTMLElement {
    const el = this.makeText(label, String(val), v => onChange(Number(v) || 0))
    return el
  }
  private makeSelect(label: string, val: string, options: string[], onChange: (v: string) => void): HTMLElement {
    const row = document.createElement('div')
    row.style.display = 'flex'
    row.style.flexDirection = 'column'
    const l = document.createElement('label')
    l.textContent = label
    l.style.fontSize = '12px'
    const sel = document.createElement('select')
    for (const o of options) {
      const opt = document.createElement('option')
      opt.value = o
      opt.textContent = o
      if (o === val) opt.selected = true
      sel.appendChild(opt)
    }
    sel.onchange = () => onChange(sel.value)
    sel.style.background = '#111621'
    sel.style.color = '#e7e9ee'
    sel.style.border = '1px solid #2a3142'
    sel.style.borderRadius = '6px'
    sel.style.padding = '6px 8px'
    row.appendChild(l)
    row.appendChild(sel)
    return row
  }
}



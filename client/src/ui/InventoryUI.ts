export type EquipSlot =
  | 'head' | 'chest' | 'legs' | 'feet' | 'hands' | 'mainhand' | 'offhand' | 'cape' | 'neck'

export class InventoryUI {
  private invGrid: HTMLElement
  private equipGrid: HTMLElement
  private numSlots = 32
  private draggingEl?: HTMLElement
  private dragFrom?: { type: 'inv'|'equip', index?: number, slot?: EquipSlot }

  constructor() {
    this.invGrid = document.getElementById('inventoryGrid')!
    this.equipGrid = document.getElementById('equipGrid')!
    this.setupInventory()
    this.setupEquip()
  }

  setupInventory(): void {
    for (let i = 0; i < this.numSlots; i++) {
      const slot = document.createElement('div')
      slot.className = 'slot'
      slot.dataset.index = String(i)
      slot.textContent = ''
      this.makeDraggable(slot, 'inv', i)
      this.invGrid.appendChild(slot)
    }
  }

  setupEquip(): void {
    for (const el of Array.from(this.equipGrid.querySelectorAll('.equip-slot'))) {
      const slot = el as HTMLElement
      const slotName = slot.dataset.slot as EquipSlot
      this.makeDraggable(slot, 'equip', undefined, slotName)
    }
  }

  private makeDraggable(el: HTMLElement, type: 'inv'|'equip', index?: number, slot?: EquipSlot): void {
    el.draggable = true
    el.addEventListener('dragstart', (e) => {
      this.draggingEl = el
      this.dragFrom = { type, index, slot }
      el.classList.add('dragging')
      e.dataTransfer?.setData('text/plain', 'drag')
    })
    el.addEventListener('dragend', () => {
      el.classList.remove('dragging')
      this.draggingEl = undefined
      this.dragFrom = undefined
    })
    el.addEventListener('dragover', (e) => {
      e.preventDefault()
    })
    el.addEventListener('drop', (_e) => {
      if (!this.dragFrom) return
      const toType = type
      const toIndex = index
      const toSlot = slot
      // For MVP, simply swap text labels to visualize movement
      const fromEl = this.draggingEl!
      const tmp = el.textContent
      el.textContent = fromEl.textContent
      fromEl.textContent = tmp || ''
      // Hook: send InventoryMove/EquipItem here later
    })
  }
}



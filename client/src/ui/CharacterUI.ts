import { setAppearance } from '../state/appearance'

export class CharacterUI {
  private nameInput = document.getElementById('nameInput') as HTMLInputElement
  private hairSelect = document.getElementById('hairSelect') as HTMLSelectElement
  private hairColorSelect = document.getElementById('hairColorSelect') as HTMLSelectElement
  private applyBtn = document.getElementById('applyBtn') as HTMLButtonElement

  constructor(onApply: (data: { name: string; hair: number; hairColor: number }) => void) {
    this.applyBtn.addEventListener('click', () => {
      const name = this.nameInput.value || `Hero${Math.floor(Math.random() * 1000)}`
      const hair = Number(this.hairSelect.value) | 0
      const hairColor = Number(this.hairColorSelect.value) | 0
      onApply({ name, hair, hairColor })
      setAppearance({ name, hair, hairColor })
      // Hide character panel after creation (not permanent UI)
      const panel = document.getElementById('characterPanel')
      if (panel) panel.style.display = 'none'
    })
  }
}


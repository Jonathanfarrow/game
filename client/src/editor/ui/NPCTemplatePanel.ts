import { NPCTemplateManager } from '../../game/npc/templates/NPCTemplate'

export class NPCTemplatePanel {
  private root: HTMLElement
  private selectedTemplateId: string | null = null
  private onTemplateSelect?: (templateId: string | null) => void

  constructor(elementId: string) {
    this.root = document.getElementById(elementId)!
    this.render()
  }

  setOnTemplateSelect(callback: (templateId: string | null) => void): void {
    this.onTemplateSelect = callback
  }

  private render(): void {
    this.root.innerHTML = ''
    
    // Add "Basic NPC" option (no template)
    const basicOption = this.createTemplateOption(null, 'Basic NPC', 'A simple NPC with basic dialog')
    this.root.appendChild(basicOption)

    // Add all available templates
    const templates = NPCTemplateManager.getAllTemplates()
    for (const template of templates) {
      const option = this.createTemplateOption(
        template.data.id, 
        template.data.name, 
        template.data.description,
        template.data.category
      )
      this.root.appendChild(option)
    }

    // Select first option by default
    if (this.root.children.length > 0) {
      this.selectTemplate(null)
    }
  }

  private createTemplateOption(
    templateId: string | null, 
    name: string, 
    description: string,
    category?: string
  ): HTMLElement {
    const option = document.createElement('div')
    option.className = 'npc-template-option'
    option.style.cssText = `
      padding: 8px;
      margin-bottom: 4px;
      background: #1b2230;
      border: 1px solid #2b3547;
      border-radius: 4px;
      cursor: pointer;
      transition: all 0.2s;
    `

    const nameEl = document.createElement('div')
    nameEl.style.cssText = `
      font-weight: 600;
      color: #e7e9ee;
      font-size: 12px;
      margin-bottom: 2px;
    `
    nameEl.textContent = name

    const descEl = document.createElement('div')
    descEl.style.cssText = `
      font-size: 10px;
      color: #a8b3c7;
      line-height: 1.3;
    `
    descEl.textContent = description

    if (category) {
      const categoryEl = document.createElement('span')
      categoryEl.style.cssText = `
        display: inline-block;
        background: #2a3142;
        color: #a8b3c7;
        padding: 2px 6px;
        border-radius: 3px;
        font-size: 9px;
        margin-top: 4px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      `
      categoryEl.textContent = category
      option.appendChild(nameEl)
      option.appendChild(descEl)
      option.appendChild(categoryEl)
    } else {
      option.appendChild(nameEl)
      option.appendChild(descEl)
    }

    option.addEventListener('click', () => {
      this.selectTemplate(templateId)
    })

    option.addEventListener('mouseenter', () => {
      option.style.background = '#253142'
      option.style.borderColor = '#4a5568'
    })

    option.addEventListener('mouseleave', () => {
      if (this.selectedTemplateId !== templateId) {
        option.style.background = '#1b2230'
        option.style.borderColor = '#2b3547'
      }
    })

    return option
  }

  private selectTemplate(templateId: string | null): void {
    // Update visual selection
    const options = this.root.querySelectorAll('.npc-template-option')
    options.forEach((option, index) => {
      const isSelected = (index === 0 && templateId === null) || 
                        (index > 0 && templateId === this.getTemplateIdForIndex(index))
      
      if (isSelected) {
        option.setAttribute('style', option.getAttribute('style') + `
          background: #4ca3ff !important;
          border-color: #4ca3ff !important;
          color: #ffffff !important;
        `)
        // Also update text colors for selected state
        const nameEl = option.querySelector('div:first-child') as HTMLElement
        const descEl = option.querySelector('div:nth-child(2)') as HTMLElement
        if (nameEl) nameEl.style.color = '#ffffff'
        if (descEl) descEl.style.color = '#e0e0e0'
      } else {
        option.setAttribute('style', option.getAttribute('style')?.replace(/background:[^;]+;/g, 'background: #1b2230;') || '')
        option.setAttribute('style', option.getAttribute('style')?.replace(/border-color:[^;]+;/g, 'border-color: #2b3547;') || '')
        // Reset text colors
        const nameEl = option.querySelector('div:first-child') as HTMLElement
        const descEl = option.querySelector('div:nth-child(2)') as HTMLElement
        if (nameEl) nameEl.style.color = '#e7e9ee'
        if (descEl) descEl.style.color = '#a8b3c7'
      }
    })

    this.selectedTemplateId = templateId
    this.onTemplateSelect?.(templateId)
  }

  private getTemplateIdForIndex(index: number): string | null {
    if (index === 0) return null
    const templates = NPCTemplateManager.getAllTemplates()
    return templates[index - 1]?.data.id || null
  }

  getSelectedTemplate(): string | null {
    return this.selectedTemplateId
  }

  refresh(): void {
    this.render()
  }
}
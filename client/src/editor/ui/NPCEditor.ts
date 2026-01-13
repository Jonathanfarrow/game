import { EnhancedNPC } from '../../game/npc/EnhancedNPC'
import { NPCTemplate, NPCTemplateManager } from '../../game/npc/templates/NPCTemplate'
import { ComponentRegistry } from '../../game/npc/core/ComponentRegistry'
import type { NPCComponent } from '../../game/npc/core/NPCComponent'

export class NPCEditor {
  private container: HTMLElement
  private currentNPC: EnhancedNPC | null = null
  private currentTemplate: NPCTemplate | null = null
  private isEditingTemplate: boolean = false
  
  // UI Elements
  private sidebar: HTMLElement
  private propertyPanel: HTMLElement
  private componentPanel: HTMLElement
  private previewPanel: HTMLElement
  
  constructor(container: HTMLElement) {
    this.container = container
    this.initializeUI()
  }
  
  private initializeUI(): void {
    this.container.innerHTML = `
      <div class="npc-editor">
        <div class="npc-editor-sidebar">
          <div class="toolbar">
            <button id="newNPCBtn" class="btn">New NPC</button>
            <button id="newTemplateBtn" class="btn">New Template</button>
            <button id="loadTemplateBtn" class="btn">Load Template</button>
            <button id="saveTemplateBtn" class="btn">Save Template</button>
          </div>
          
          <div class="template-browser">
            <h3>Templates</h3>
            <div id="templateList" class="template-list"></div>
          </div>
          
          <div class="npc-browser">
            <h3>NPCs</h3>
            <div id="npcList" class="npc-list"></div>
          </div>
        </div>
        
        <div class="npc-editor-main">
          <div class="property-panel">
            <h3>Properties</h3>
            <div id="basicProperties" class="property-group">
              <h4>Basic</h4>
              <div class="form-group">
                <label>Name:</label>
                <input type="text" id="npcName" placeholder="NPC Name">
              </div>
              <div class="form-group">
                <label>Kind:</label>
                <input type="text" id="npcKind" placeholder="NPC Kind">
              </div>
              <div class="form-group">
                <label>Sprite:</label>
                <input type="text" id="npcSprite" placeholder="Sprite Key">
              </div>
              <div class="form-group">
                <label>Faction:</label>
                <select id="npcFaction">
                  <option value="neutral">Neutral</option>
                  <option value="friendly">Friendly</option>
                  <option value="hostile">Hostile</option>
                  <option value="player">Player</option>
                </select>
              </div>
            </div>
            
            <div id="statsProperties" class="property-group">
              <h4>Stats</h4>
              <div class="form-group">
                <label>HP:</label>
                <input type="number" id="npcHp" min="1" value="100">
              </div>
              <div class="form-group">
                <label>Attack:</label>
                <input type="number" id="npcAttack" min="0" value="10">
              </div>
              <div class="form-group">
                <label>Speed:</label>
                <input type="number" id="npcSpeed" min="0" value="60">
              </div>
            </div>
            
            <div id="transformProperties" class="property-group">
              <h4>Transform</h4>
              <div class="form-group">
                <label>X:</label>
                <input type="number" id="npcX" value="0" step="1">
              </div>
              <div class="form-group">
                <label>Y:</label>
                <input type="number" id="npcY" value="0" step="1">
              </div>
              <div class="form-group">
                <label>Rotation:</label>
                <input type="number" id="npcRotation" value="0" step="0.1">
              </div>
            </div>
          </div>
          
          <div class="component-panel">
            <h3>Components</h3>
            <div class="component-toolbar">
              <select id="componentSelect">
                <option value="">Select Component...</option>
              </select>
              <button id="addComponentBtn" class="btn">Add</button>
            </div>
            <div id="componentList" class="component-list"></div>
          </div>
          
          <div class="preview-panel">
            <h3>Preview</h3>
            <div id="npcPreview" class="npc-preview">
              <div class="preview-placeholder">Select or create an NPC to preview</div>
            </div>
            <div class="validation-panel">
              <h4>Validation</h4>
              <div id="validationResults" class="validation-results"></div>
            </div>
          </div>
        </div>
      </div>
    `
    
    this.sidebar = this.container.querySelector('.npc-editor-sidebar')!
    this.propertyPanel = this.container.querySelector('.property-panel')!
    this.componentPanel = this.container.querySelector('.component-panel')!
    this.previewPanel = this.container.querySelector('.preview-panel')!
    
    this.setupEventListeners()
    this.populateComponentSelect()
    this.refreshTemplateBrowser()
    
    // Add CSS styles
    this.addStyles()
  }
  
  private setupEventListeners(): void {
    // Toolbar buttons
    document.getElementById('newNPCBtn')?.addEventListener('click', () => this.createNewNPC())
    document.getElementById('newTemplateBtn')?.addEventListener('click', () => this.createNewTemplate())
    document.getElementById('loadTemplateBtn')?.addEventListener('click', () => this.loadTemplate())
    document.getElementById('saveTemplateBtn')?.addEventListener('click', () => this.saveTemplate())
    
    // Component management
    document.getElementById('addComponentBtn')?.addEventListener('click', () => this.addComponent())
    
    // Property change listeners
    const propertyInputs = this.propertyPanel.querySelectorAll('input, select')
    propertyInputs.forEach(input => {
      input.addEventListener('input', () => this.updateNPCFromProperties())
      input.addEventListener('change', () => this.updateNPCFromProperties())
    })
  }
  
  private populateComponentSelect(): void {
    const select = document.getElementById('componentSelect') as HTMLSelectElement
    const availableTypes = ComponentRegistry.getAvailableTypes()
    
    availableTypes.forEach(type => {
      const option = document.createElement('option')
      option.value = type
      option.textContent = type.charAt(0).toUpperCase() + type.slice(1)
      select.appendChild(option)
    })
  }
  
  private refreshTemplateBrowser(): void {
    const templateList = document.getElementById('templateList')!
    const templates = NPCTemplateManager.getAllTemplates()
    
    templateList.innerHTML = ''
    
    templates.forEach(template => {
      const item = document.createElement('div')
      item.className = 'template-item'
      item.innerHTML = `
        <div class="template-name">${template.data.name}</div>
        <div class="template-category">${template.data.category}</div>
      `
      
      item.addEventListener('click', () => this.selectTemplate(template))
      templateList.appendChild(item)
    })
  }
  
  private createNewNPC(): void {
    // Create a mock scene for the editor - editor doesn't need actual Phaser scene
    const mockScene = {} as any;
    this.currentNPC = new EnhancedNPC(mockScene, 0, 0, {
      name: 'New NPC',
      kind: 'civilian'
    })
    this.isEditingTemplate = false
    this.updatePropertyPanel()
    this.updateComponentPanel()
    this.updatePreview()
  }
  
  private createNewTemplate(): void {
    this.currentTemplate = new NPCTemplate({
      name: 'New Template',
      category: 'civilian'
    })
    this.isEditingTemplate = true
    this.updatePropertyPanelForTemplate()
    this.updateComponentPanel()
    this.updatePreview()
  }
  
  private selectTemplate(template: NPCTemplate): void {
    this.currentTemplate = template
    const mockScene = {} as any;
    this.currentNPC = template.createNPC(mockScene)
    this.isEditingTemplate = false
    this.updatePropertyPanel()
    this.updateComponentPanel()
    this.updatePreview()
  }
  
  private updatePropertyPanel(): void {
    if (!this.currentNPC) return
    
    // Update basic properties
    (document.getElementById('npcName') as HTMLInputElement).value = this.currentNPC.name
    (document.getElementById('npcKind') as HTMLInputElement).value = this.currentNPC.kind
    (document.getElementById('npcSprite') as HTMLInputElement).value = this.currentNPC.visual.spriteKey
    (document.getElementById('npcFaction') as HTMLSelectElement).value = this.currentNPC.faction
    
    // Update stats
    (document.getElementById('npcHp') as HTMLInputElement).value = this.currentNPC.stats.hp.toString()
    (document.getElementById('npcAttack') as HTMLInputElement).value = this.currentNPC.stats.attack.toString()
    (document.getElementById('npcSpeed') as HTMLInputElement).value = this.currentNPC.stats.speed.toString()
    
    // Update transform
    (document.getElementById('npcX') as HTMLInputElement).value = this.currentNPC.transform.x.toString()
    (document.getElementById('npcY') as HTMLInputElement).value = this.currentNPC.transform.y.toString()
    (document.getElementById('npcRotation') as HTMLInputElement).value = this.currentNPC.transform.rotation.toString()
  }
  
  private updatePropertyPanelForTemplate(): void {
    if (!this.currentTemplate) return
    
    const data = this.currentTemplate.data
    
    // Update basic properties
    (document.getElementById('npcName') as HTMLInputElement).value = data.name
    (document.getElementById('npcKind') as HTMLInputElement).value = data.category
    (document.getElementById('npcSprite') as HTMLInputElement).value = data.spriteKey
    (document.getElementById('npcFaction') as HTMLSelectElement).value = data.faction
    
    // Update stats
    (document.getElementById('npcHp') as HTMLInputElement).value = data.baseStats.hp.toString()
    (document.getElementById('npcAttack') as HTMLInputElement).value = data.baseStats.attack.toString()
    (document.getElementById('npcSpeed') as HTMLInputElement).value = data.baseStats.speed.toString()
    
    // Reset transform for templates
    (document.getElementById('npcX') as HTMLInputElement).value = '0'
    (document.getElementById('npcY') as HTMLInputElement).value = '0'
    (document.getElementById('npcRotation') as HTMLInputElement).value = '0'
  }
  
  private updateNPCFromProperties(): void {
    if (this.isEditingTemplate && this.currentTemplate) {
      this.updateTemplateFromProperties()
      return
    }
    
    if (!this.currentNPC) return
    
    // Update basic properties
    this.currentNPC.name = (document.getElementById('npcName') as HTMLInputElement).value
    this.currentNPC.kind = (document.getElementById('npcKind') as HTMLInputElement).value
    this.currentNPC.setSpriteKey((document.getElementById('npcSprite') as HTMLInputElement).value)
    this.currentNPC.faction = (document.getElementById('npcFaction') as HTMLSelectElement).value as any
    
    // Update stats
    this.currentNPC.stats.hp = parseInt((document.getElementById('npcHp') as HTMLInputElement).value)
    this.currentNPC.stats.attack = parseInt((document.getElementById('npcAttack') as HTMLInputElement).value)
    this.currentNPC.stats.speed = parseInt((document.getElementById('npcSpeed') as HTMLInputElement).value)
    
    // Update transform
    this.currentNPC.setPosition(
      parseFloat((document.getElementById('npcX') as HTMLInputElement).value),
      parseFloat((document.getElementById('npcY') as HTMLInputElement).value)
    )
    this.currentNPC.setRotation(parseFloat((document.getElementById('npcRotation') as HTMLInputElement).value))
    
    this.updatePreview()
  }
  
  private updateTemplateFromProperties(): void {
    if (!this.currentTemplate) return
    
    this.currentTemplate.update({
      name: (document.getElementById('npcName') as HTMLInputElement).value,
      category: (document.getElementById('npcKind') as HTMLInputElement).value as any,
      spriteKey: (document.getElementById('npcSprite') as HTMLInputElement).value,
      faction: (document.getElementById('npcFaction') as HTMLSelectElement).value as any,
      baseStats: {
        hp: parseInt((document.getElementById('npcHp') as HTMLInputElement).value),
        attack: parseInt((document.getElementById('npcAttack') as HTMLInputElement).value),
        speed: parseInt((document.getElementById('npcSpeed') as HTMLInputElement).value)
      }
    })
    
    this.updatePreview()
  }
  
  private updateComponentPanel(): void {
    const componentList = document.getElementById('componentList')!
    componentList.innerHTML = ''
    
    const components = this.isEditingTemplate && this.currentTemplate 
      ? this.currentTemplate.data.components.map(c => ({ type: c.type, config: c.config }))
      : this.currentNPC?.getAllComponents() || []
    
    components.forEach((component: any, index: number) => {
      const item = document.createElement('div')
      item.className = 'component-item'
      item.innerHTML = `
        <div class="component-header">
          <span class="component-type">${component.type}</span>
          <button class="remove-btn" data-type="${component.type}">×</button>
        </div>
        <div class="component-config" id="component-${component.type}">
          <!-- Component-specific UI will be added here -->
        </div>
      `
      
      item.querySelector('.remove-btn')?.addEventListener('click', () => this.removeComponent(component.type))
      componentList.appendChild(item)
      
      // Add component-specific configuration UI
      this.addComponentConfigUI(component.type, component.config || component)
    })
  }
  
  private addComponentConfigUI(componentType: string, component: any): void {
    const configPanel = document.getElementById(`component-${componentType}`)!
    
    switch (componentType) {
      case 'behavior':
        configPanel.innerHTML = `
          <div class="form-group">
            <label>Default State:</label>
            <select class="component-input" data-field="defaultState">
              <option value="idle" ${component.currentState === 'idle' ? 'selected' : ''}>Idle</option>
              <option value="patrol" ${component.currentState === 'patrol' ? 'selected' : ''}>Patrol</option>
              <option value="chase" ${component.currentState === 'chase' ? 'selected' : ''}>Chase</option>
            </select>
          </div>
        `
        break
        
      case 'inventory':
        configPanel.innerHTML = `
          <div class="form-group">
            <label>Max Slots:</label>
            <input type="number" class="component-input" data-field="maxSlots" 
                   value="${component.maxSlots || 20}" min="1">
          </div>
          <div class="form-group">
            <label>Is Shop:</label>
            <input type="checkbox" class="component-input" data-field="isShop" 
                   ${component.isShop ? 'checked' : ''}>
          </div>
        `
        break
        
      case 'dialog':
        configPanel.innerHTML = `
          <div class="form-group">
            <label>Dialog Tree:</label>
            <textarea class="component-input" data-field="dialogTree" rows="4" 
                      placeholder="Dialog configuration...">${JSON.stringify(component.dialogTree || [], null, 2)}</textarea>
          </div>
        `
        break
    }
    
    // Add event listeners for component inputs
    configPanel.querySelectorAll('.component-input').forEach(input => {
      input.addEventListener('input', () => this.updateComponentConfig(componentType))
      input.addEventListener('change', () => this.updateComponentConfig(componentType))
    })
  }
  
  private updateComponentConfig(componentType: string): void {
    // Implementation would update the component configuration
    // This is a placeholder for the actual component config updates
    this.updatePreview()
  }
  
  private addComponent(): void {
    const select = document.getElementById('componentSelect') as HTMLSelectElement
    const componentType = select.value
    if (!componentType) return
    
    if (this.isEditingTemplate && this.currentTemplate) {
      this.currentTemplate.addComponent(componentType, {})
    } else if (this.currentNPC) {
      const component = ComponentRegistry.create(componentType)
      if (component) {
        this.currentNPC.addComponent(component)
      }
    }
    
    this.updateComponentPanel()
    this.updatePreview()
    select.value = '' // Reset selection
  }
  
  private removeComponent(componentType: string): void {
    if (this.isEditingTemplate && this.currentTemplate) {
      this.currentTemplate.removeComponent(componentType)
    } else if (this.currentNPC) {
      this.currentNPC.removeComponentsByType(componentType)
    }
    
    this.updateComponentPanel()
    this.updatePreview()
  }
  
  private updatePreview(): void {
    const preview = document.getElementById('npcPreview')!
    const validation = document.getElementById('validationResults')!
    
    if (this.isEditingTemplate && this.currentTemplate) {
      const errors = this.currentTemplate.validate()
      preview.innerHTML = `
        <div class="template-preview">
          <h4>${this.currentTemplate.data.name}</h4>
          <p><strong>Category:</strong> ${this.currentTemplate.data.category}</p>
          <p><strong>Sprite:</strong> ${this.currentTemplate.data.spriteKey}</p>
          <p><strong>Components:</strong> ${this.currentTemplate.data.components.length}</p>
        </div>
      `
      
      validation.innerHTML = errors.length === 0 
        ? '<div class="validation-success">✓ Template is valid</div>'
        : `<div class="validation-errors">${errors.map(e => `• ${e}`).join('<br>')}</div>`
        
    } else if (this.currentNPC) {
      const errors = this.currentNPC.validate()
      preview.innerHTML = `
        <div class="npc-preview">
          <h4>${this.currentNPC.name}</h4>
          <p><strong>Kind:</strong> ${this.currentNPC.kind}</p>
          <p><strong>HP:</strong> ${this.currentNPC.stats.hp}</p>
          <p><strong>Components:</strong> ${this.currentNPC.getAllComponents().length}</p>
          <p><strong>Position:</strong> (${this.currentNPC.transform.x}, ${this.currentNPC.transform.y})</p>
        </div>
      `
      
      validation.innerHTML = errors.length === 0 
        ? '<div class="validation-success">✓ NPC is valid</div>'
        : `<div class="validation-errors">${errors.map(e => `• ${e}`).join('<br>')}</div>`
    }
  }
  
  private loadTemplate(): void {
    // In a real implementation, this would open a file dialog or template library
    console.log('Load template functionality would be implemented here')
  }
  
  private saveTemplate(): void {
    if (this.isEditingTemplate && this.currentTemplate) {
      NPCTemplateManager.registerTemplate(this.currentTemplate)
      this.refreshTemplateBrowser()
      console.log('Template saved:', this.currentTemplate.data.name)
    } else if (this.currentNPC) {
      // Create template from current NPC
      const template = new NPCTemplate({
        name: `${this.currentNPC.name} Template`,
        baseStats: { ...this.currentNPC.stats },
        faction: this.currentNPC.faction,
        spriteKey: this.currentNPC.visual.spriteKey,
        components: this.currentNPC.getAllComponents().map(c => ({
          type: c.type,
          config: c.serialize()
        }))
      })
      
      NPCTemplateManager.registerTemplate(template)
      this.refreshTemplateBrowser()
      console.log('Template created from NPC:', template.data.name)
    }
  }
  
  private addStyles(): void {
    const style = document.createElement('style')
    style.textContent = `
      .npc-editor {
        display: flex;
        height: 100%;
        font-family: Arial, sans-serif;
        background: #2a2a2a;
        color: #fff;
      }
      
      .npc-editor-sidebar {
        width: 250px;
        background: #3a3a3a;
        border-right: 1px solid #555;
        overflow-y: auto;
      }
      
      .npc-editor-main {
        flex: 1;
        display: grid;
        grid-template-columns: 1fr 1fr 1fr;
        gap: 10px;
        padding: 10px;
      }
      
      .toolbar {
        padding: 10px;
        border-bottom: 1px solid #555;
      }
      
      .btn {
        background: #4CAF50;
        color: white;
        border: none;
        padding: 8px 12px;
        margin: 2px;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
      }
      
      .btn:hover {
        background: #45a049;
      }
      
      .template-list, .npc-list {
        max-height: 300px;
        overflow-y: auto;
      }
      
      .template-item {
        padding: 8px;
        border-bottom: 1px solid #555;
        cursor: pointer;
      }
      
      .template-item:hover {
        background: #4a4a4a;
      }
      
      .template-name {
        font-weight: bold;
      }
      
      .template-category {
        font-size: 12px;
        color: #aaa;
      }
      
      .property-panel, .component-panel, .preview-panel {
        background: #3a3a3a;
        border-radius: 5px;
        padding: 15px;
        overflow-y: auto;
      }
      
      .property-group {
        margin-bottom: 20px;
        border: 1px solid #555;
        border-radius: 5px;
        padding: 10px;
      }
      
      .property-group h4 {
        margin: 0 0 10px 0;
        color: #4CAF50;
      }
      
      .form-group {
        margin-bottom: 10px;
      }
      
      .form-group label {
        display: block;
        margin-bottom: 5px;
        font-size: 12px;
        color: #ccc;
      }
      
      .form-group input, .form-group select, .form-group textarea {
        width: 100%;
        padding: 6px;
        background: #2a2a2a;
        border: 1px solid #555;
        border-radius: 3px;
        color: #fff;
        font-size: 12px;
      }
      
      .component-toolbar {
        display: flex;
        gap: 10px;
        margin-bottom: 15px;
      }
      
      .component-item {
        background: #2a2a2a;
        border-radius: 5px;
        margin-bottom: 10px;
        overflow: hidden;
      }
      
      .component-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px;
        background: #4a4a4a;
      }
      
      .component-type {
        font-weight: bold;
      }
      
      .remove-btn {
        background: #f44336;
        color: white;
        border: none;
        padding: 2px 8px;
        border-radius: 3px;
        cursor: pointer;
        font-size: 14px;
      }
      
      .component-config {
        padding: 8px;
      }
      
      .validation-success {
        color: #4CAF50;
        font-size: 12px;
      }
      
      .validation-errors {
        color: #f44336;
        font-size: 12px;
      }
      
      .preview-placeholder {
        color: #aaa;
        text-align: center;
        padding: 20px;
      }
    `
    
    document.head.appendChild(style)
  }
  
  // Public API
  getCurrentNPC(): EnhancedNPC | null {
    return this.currentNPC
  }
  
  getCurrentTemplate(): NPCTemplate | null {
    return this.currentTemplate
  }
  
  loadNPC(npc: EnhancedNPC): void {
    this.currentNPC = npc
    this.isEditingTemplate = false
    this.updatePropertyPanel()
    this.updateComponentPanel()
    this.updatePreview()
  }
  
  loadTemplate(template: NPCTemplate): void {
    this.selectTemplate(template)
  }
}
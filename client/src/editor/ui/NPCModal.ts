import { EnhancedNPC, DialogNode, DialogOption } from '../../game/npc'
import { QuestDesignerPage } from './QuestDesignerPage'

export class NPCModal {
  private modal: HTMLElement
  private backdrop: HTMLElement
  private currentNPC: any = null
  private questDesigner: QuestDesignerPage
  
  constructor() {
    this.createModal()
    this.setupEventListeners()
    this.questDesigner = new QuestDesignerPage()
  }
  
  private createModal(): void {
    // Create backdrop
    this.backdrop = document.createElement('div')
    this.backdrop.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.7);
      display: none;
      z-index: 1000;
      justify-content: center;
      align-items: center;
    `
    
    // Create modal
    this.modal = document.createElement('div')
    this.modal.style.cssText = `
      background: #1a1f2e;
      border: 2px solid #4a5568;
      border-radius: 12px;
      width: 80vw;
      max-width: 900px;
      max-height: 80vh;
      overflow-y: auto;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
      color: #e7e9ee;
      font-family: ui-sans-serif, system-ui, -apple-system;
    `
    
    this.backdrop.appendChild(this.modal)
    document.body.appendChild(this.backdrop)
    
    // Close on backdrop click
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close()
      }
    })
  }
  
  private setupEventListeners(): void {
    window.addEventListener('editor:selectSpawn', (e: any) => {
      const selection = e.detail
      if (selection && selection.type === 'npc') {
        this.openForNPC(selection)
      }
    })
    
    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.close()
      }
    })
  }
  
  private openForNPC(npcData: any): void {
    this.currentNPC = npcData
    this.render()
    this.backdrop.style.display = 'flex'
  }
  
  private close(): void {
    this.backdrop.style.display = 'none'
    this.currentNPC = null
  }
  
  private render(): void {
    if (!this.currentNPC) return
    
    this.modal.innerHTML = `
      <div style="padding: 24px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
          <h2 style="margin: 0; color: #4ca3ff; font-size: 24px;">NPC Editor: ${this.currentNPC.kind}</h2>
          <button id="closeModal" style="
            background: none;
            border: 2px solid #666;
            color: #ccc;
            width: 32px;
            height: 32px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 18px;
          ">×</button>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
          <!-- Basic Properties -->
          <div style="background: #2a3142; padding: 16px; border-radius: 8px;">
            <h3 style="margin: 0 0 16px 0; color: #a8b3c7; font-size: 16px;">Basic Properties</h3>
            ${this.renderBasicProperties()}
          </div>
          
          <!-- Advanced Properties -->
          <div style="background: #2a3142; padding: 16px; border-radius: 8px;">
            <h3 style="margin: 0 0 16px 0; color: #a8b3c7; font-size: 16px;">Advanced Properties</h3>
            ${this.renderAdvancedProperties()}
          </div>
        </div>
        
        <!-- Dialogue System -->
        <div style="background: #2a3142; padding: 16px; border-radius: 8px; margin-top: 24px;">
          <h3 style="margin: 0 0 16px 0; color: #a8b3c7; font-size: 16px;">Dialogue System</h3>
          ${this.renderDialogueSystem()}
        </div>
        
        <!-- Quest System -->
        <div style="background: #2a3142; padding: 16px; border-radius: 8px; margin-top: 24px;">
          <h3 style="margin: 0 0 16px 0; color: #a8b3c7; font-size: 16px;">Quest System</h3>
          ${this.renderQuestSystem()}
        </div>
        
        <!-- Inventory & Shop -->
        <div style="background: #2a3142; padding: 16px; border-radius: 8px; margin-top: 24px;">
          <h3 style="margin: 0 0 16px 0; color: #a8b3c7; font-size: 16px;">Inventory & Shop</h3>
          ${this.renderInventorySystem()}
        </div>
        
        <!-- Action Buttons -->
        <div style="display: flex; gap: 12px; margin-top: 24px; justify-content: flex-end;">
          <button id="saveNPC" style="
            background: #4ca3ff;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 6px;
            cursor: pointer;
            font-weight: 600;
          ">Save Changes</button>
          <button id="cancelNPC" style="
            background: #666;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 6px;
            cursor: pointer;
          ">Cancel</button>
        </div>
      </div>
    `
    
    this.attachEventHandlers()
  }
  
  private renderBasicProperties(): string {
    const npc = this.currentNPC
    return `
      <div style="display: grid; gap: 12px;">
        <div>
          <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Kind</label>
          <input id="npc-kind" value="${npc.kind}" style="
            width: 100%;
            background: #111621;
            color: #e7e9ee;
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 8px;
          ">
        </div>
        
        <div>
          <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Sprite Key</label>
          <input id="npc-sprite" value="${npc.spriteKey}" style="
            width: 100%;
            background: #111621;
            color: #e7e9ee;
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 8px;
          ">
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
          <div>
            <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">HP</label>
            <input id="npc-hp" type="number" value="${npc.hp}" style="
              width: 100%;
              background: #111621;
              color: #e7e9ee;
              border: 1px solid #4a5568;
              border-radius: 4px;
              padding: 8px;
            ">
          </div>
          
          <div>
            <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Attack</label>
            <input id="npc-attack" type="number" value="${npc.attack}" style="
              width: 100%;
              background: #111621;
              color: #e7e9ee;
              border: 1px solid #4a5568;
              border-radius: 4px;
              padding: 8px;
            ">
          </div>
        </div>
        
        <div>
          <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Speed</label>
          <input id="npc-speed" type="number" value="${npc.speed}" style="
            width: 100%;
            background: #111621;
            color: #e7e9ee;
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 8px;
          ">
        </div>
      </div>
    `
  }
  
  private renderAdvancedProperties(): string {
    const npc = this.currentNPC
    return `
      <div style="display: grid; gap: 12px;">
        <div>
          <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">AI Type</label>
          <select id="npc-ai" style="
            width: 100%;
            background: #111621;
            color: #e7e9ee;
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 8px;
          ">
            <option value="idle" ${npc.aiType === 'idle' ? 'selected' : ''}>Idle</option>
            <option value="patrol" ${npc.aiType === 'patrol' ? 'selected' : ''}>Patrol</option>
            <option value="aggressive" ${npc.aiType === 'aggressive' ? 'selected' : ''}>Aggressive</option>
            <option value="friendly" ${npc.aiType === 'friendly' ? 'selected' : ''}>Friendly</option>
          </select>
        </div>
        
        <div>
          <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Faction</label>
          <select id="npc-faction" style="
            width: 100%;
            background: #111621;
            color: #e7e9ee;
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 8px;
          ">
            <option value="neutral" ${npc.faction === 'neutral' ? 'selected' : ''}>Neutral</option>
            <option value="ally" ${npc.faction === 'ally' ? 'selected' : ''}>Ally</option>
            <option value="enemy" ${npc.faction === 'enemy' ? 'selected' : ''}>Enemy</option>
          </select>
        </div>
        
        <div>
          <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Loot Table</label>
          <input id="npc-loot" value="${npc.lootTable || ''}" style="
            width: 100%;
            background: #111621;
            color: #e7e9ee;
            border: 1px solid #4a5568;
            border-radius: 4px;
            padding: 8px;
          ">
        </div>
      </div>
    `
  }
  
  private renderDialogueSystem(): string {
    return `
      <div style="display: grid; gap: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="font-size: 14px; color: #a8b3c7;">Dialogue Nodes</span>
          <button id="add-dialogue-node" style="
            background: #4ca3ff;
            color: white;
            border: none;
            padding: 6px 12px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
          ">Add Node</button>
        </div>
        
        <div id="dialogue-nodes" style="
          background: #1a1f2e;
          border: 1px solid #4a5568;
          border-radius: 6px;
          padding: 12px;
          min-height: 120px;
          max-height: 200px;
          overflow-y: auto;
        ">
          <div style="color: #666; text-align: center; margin-top: 40px;">
            No dialogue nodes yet. Click "Add Node" to create your first dialogue.
          </div>
        </div>
        
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div>
            <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Default Greeting</label>
            <textarea id="npc-greeting" rows="3" style="
              width: 100%;
              background: #111621;
              color: #e7e9ee;
              border: 1px solid #4a5568;
              border-radius: 4px;
              padding: 8px;
              resize: vertical;
            " placeholder="Hello there, traveler!"></textarea>
          </div>
          
          <div>
            <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Default Farewell</label>
            <textarea id="npc-farewell" rows="3" style="
              width: 100%;
              background: #111621;
              color: #e7e9ee;
              border: 1px solid #4a5568;
              border-radius: 4px;
              padding: 8px;
              resize: vertical;
            " placeholder="Safe travels!"></textarea>
          </div>
        </div>
      </div>
    `
  }
  
  private renderQuestSystem(): string {
    return `
      <div style="display: grid; gap: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="font-size: 14px; color: #a8b3c7;">Quest Management</span>
          <div style="display: flex; gap: 8px;">
            <button id="open-quest-editor" style="
              background: #ff6b35;
              color: white;
              border: none;
              padding: 6px 12px;
              border-radius: 4px;
              cursor: pointer;
              font-size: 12px;
            ">Open Quest Editor</button>
            <button id="assign-quest" style="
              background: #4ca3ff;
              color: white;
              border: none;
              padding: 6px 12px;
              border-radius: 4px;
              cursor: pointer;
              font-size: 12px;
            ">Assign Quest</button>
          </div>
        </div>
        
        <!-- Assigned Quests -->
        <div>
          <h4 style="margin: 0 0 8px 0; color: #a8b3c7; font-size: 13px;">Assigned Quests</h4>
          <div id="quest-list" style="
            background: #1a1f2e;
            border: 1px solid #4a5568;
            border-radius: 6px;
            padding: 12px;
            min-height: 100px;
            max-height: 200px;
            overflow-y: auto;
          ">
            <div style="color: #666; text-align: center; margin-top: 30px;">
              No quests assigned. Use the Quest Editor to create quests, then assign them here.
            </div>
          </div>
        </div>
        
        <!-- Quest Assignment Options -->
        <div style="background: #1a1f2e; border: 1px solid #4a5568; border-radius: 6px; padding: 12px;">
          <h4 style="margin: 0 0 12px 0; color: #a8b3c7; font-size: 13px;">NPC Quest Settings</h4>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px;">
            <label style="display: flex; align-items: center; gap: 8px; color: #e7e9ee; cursor: pointer;">
              <input id="npc-quest-giver" type="checkbox">
              Quest Giver
            </label>
            <label style="display: flex; align-items: center; gap: 8px; color: #e7e9ee; cursor: pointer;">
              <input id="npc-quest-completer" type="checkbox">
              Quest Completer
            </label>
          </div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Max Active Quests</label>
              <input id="npc-max-quests" type="number" value="3" min="1" max="10" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 6px;
              ">
            </div>
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Quest Refresh (hours)</label>
              <input id="npc-quest-refresh" type="number" value="24" min="1" max="168" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 6px;
              ">
            </div>
          </div>
        </div>
      </div>
    `
  }
  
  private renderInventorySystem(): string {
    return `
      <div style="display: grid; gap: 16px;">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div>
            <label style="display: block; margin-bottom: 8px; font-size: 14px; color: #a8b3c7;">Shop Items</label>
            <div id="shop-items" style="
              background: #1a1f2e;
              border: 1px solid #4a5568;
              border-radius: 6px;
              padding: 12px;
              min-height: 120px;
              max-height: 150px;
              overflow-y: auto;
            ">
              <div style="color: #666; text-align: center; margin-top: 40px;">
                No items in shop inventory
              </div>
            </div>
            <button id="add-shop-item" style="
              background: #4ca3ff;
              color: white;
              border: none;
              padding: 6px 12px;
              border-radius: 4px;
              cursor: pointer;
              font-size: 12px;
              margin-top: 8px;
              width: 100%;
            ">Add Shop Item</button>
          </div>
          
          <div>
            <label style="display: block; margin-bottom: 8px; font-size: 14px; color: #a8b3c7;">NPC Inventory</label>
            <div id="npc-inventory" style="
              background: #1a1f2e;
              border: 1px solid #4a5568;
              border-radius: 6px;
              padding: 12px;
              min-height: 120px;
              max-height: 150px;
              overflow-y: auto;
            ">
              <div style="color: #666; text-align: center; margin-top: 40px;">
                No items in inventory
              </div>
            </div>
            <button id="add-inventory-item" style="
              background: #4ca3ff;
              color: white;
              border: none;
              padding: 6px 12px;
              border-radius: 4px;
              cursor: pointer;
              font-size: 12px;
              margin-top: 8px;
              width: 100%;
            ">Add Inventory Item</button>
          </div>
        </div>
      </div>
    `
  }
  
  private attachEventHandlers(): void {
    // Close button
    const closeBtn = this.modal.querySelector('#closeModal')
    closeBtn?.addEventListener('click', () => this.close())
    
    // Cancel button
    const cancelBtn = this.modal.querySelector('#cancelNPC')
    cancelBtn?.addEventListener('click', () => this.close())
    
    // Save button
    const saveBtn = this.modal.querySelector('#saveNPC')
    saveBtn?.addEventListener('click', () => this.saveChanges())
    
    // Add dialogue node
    const addDialogueBtn = this.modal.querySelector('#add-dialogue-node')
    addDialogueBtn?.addEventListener('click', () => this.addDialogueNode())
    
    // Quest system buttons
    const openQuestEditorBtn = this.modal.querySelector('#open-quest-editor')
    const assignQuestBtn = this.modal.querySelector('#assign-quest')
    
    openQuestEditorBtn?.addEventListener('click', () => this.openQuestEditor())
    assignQuestBtn?.addEventListener('click', () => this.showQuestAssignmentModal())
    
    // Add shop item
    const addShopBtn = this.modal.querySelector('#add-shop-item')
    addShopBtn?.addEventListener('click', () => this.addShopItem())
    
    // Add inventory item
    const addInvBtn = this.modal.querySelector('#add-inventory-item')
    addInvBtn?.addEventListener('click', () => this.addInventoryItem())
  }
  
  private saveChanges(): void {
    const formData = {
      kind: (this.modal.querySelector('#npc-kind') as HTMLInputElement)?.value,
      spriteKey: (this.modal.querySelector('#npc-sprite') as HTMLInputElement)?.value,
      hp: Number((this.modal.querySelector('#npc-hp') as HTMLInputElement)?.value),
      attack: Number((this.modal.querySelector('#npc-attack') as HTMLInputElement)?.value),
      speed: Number((this.modal.querySelector('#npc-speed') as HTMLInputElement)?.value),
      aiType: (this.modal.querySelector('#npc-ai') as HTMLSelectElement)?.value,
      faction: (this.modal.querySelector('#npc-faction') as HTMLSelectElement)?.value,
      lootTable: (this.modal.querySelector('#npc-loot') as HTMLInputElement)?.value,
    }
    
    // Dispatch update event
    window.dispatchEvent(new CustomEvent('editor:updateNpc', { 
      detail: { 
        id: this.currentNPC.id, 
        update: formData 
      } 
    }))
    
    this.close()
  }
  
  private addDialogueNode(): void {
    const nodeId = `node_${Date.now()}`
    const nodeText = prompt('Enter dialogue text:')
    if (!nodeText) return
    
    const speaker = this.currentNPC.kind || 'NPC'
    
    // Create a simple dialogue node
    const node = {
      id: nodeId,
      text: nodeText,
      speaker: speaker,
      options: [],
      isEnd: false
    }
    
    // Add to dialogue nodes display
    const dialogueNodes = this.modal.querySelector('#dialogue-nodes')
    if (dialogueNodes) {
      // Remove placeholder if it exists
      const placeholder = dialogueNodes.querySelector('div[style*="color: #666"]')
      if (placeholder) placeholder.remove()
      
      // Add the new node
      const nodeElement = document.createElement('div')
      nodeElement.style.cssText = `
        background: #2a3142;
        border: 1px solid #4a5568;
        border-radius: 6px;
        padding: 12px;
        margin-bottom: 8px;
        position: relative;
      `
      
      nodeElement.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div style="flex: 1;">
            <div style="font-weight: 600; color: #4ca3ff; margin-bottom: 4px;">${speaker}</div>
            <div style="color: #e7e9ee; margin-bottom: 8px;">${nodeText}</div>
            <button onclick="this.parentElement.parentElement.parentElement.remove()" style="
              background: #ff4444;
              color: white;
              border: none;
              padding: 4px 8px;
              border-radius: 3px;
              cursor: pointer;
              font-size: 11px;
            ">Remove</button>
          </div>
        </div>
      `
      
      dialogueNodes.appendChild(nodeElement)
    }
  }
  
  private openQuestEditor(): void {
    // Open the quest editor in a new tab/window
    window.open('/editor/quests', '_blank')
  }
  
  private showQuestAssignmentModal(): void {
    // Load available quests from localStorage
    const questsData = localStorage.getItem('gameQuests')
    let availableQuests: any[] = []
    
    if (questsData) {
      try {
        const questsMap = new Map(JSON.parse(questsData))
        availableQuests = Array.from(questsMap.values())
      } catch (e) {
        console.error('Failed to load quests:', e)
      }
    }
    
    if (availableQuests.length === 0) {
      alert('No quests available. Please use the Quest Editor to create quests first.')
      return
    }
    
    // Create quest selection modal
    const selectionModal = document.createElement('div')
    selectionModal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.8);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1100;
    `
    
    const modalContent = document.createElement('div')
    modalContent.style.cssText = `
      background: #1a1f2e;
      border: 2px solid #4ca3ff;
      border-radius: 12px;
      width: 60vw;
      max-width: 700px;
      max-height: 70vh;
      overflow-y: auto;
      color: #e7e9ee;
      font-family: ui-sans-serif, system-ui, -apple-system;
    `
    
    modalContent.innerHTML = `
      <div style="padding: 24px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
          <h2 style="margin: 0; color: #4ca3ff;">Select Quest to Assign</h2>
          <button id="closeQuestSelection" style="
            background: none;
            border: 2px solid #666;
            color: #ccc;
            width: 32px;
            height: 32px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 18px;
          ">×</button>
        </div>
        
        <div style="margin-bottom: 16px;">
          <input id="questSearchInput" placeholder="Search quests..." style="
            width: 100%;
            background: #111621;
            color: #e7e9ee;
            border: 1px solid #4a5568;
            border-radius: 6px;
            padding: 10px 12px;
          ">
        </div>
        
        <div id="questSelectionList" style="
          max-height: 400px;
          overflow-y: auto;
          border: 1px solid #4a5568;
          border-radius: 6px;
          background: #0f1419;
          padding: 12px;
        ">
          ${availableQuests.map(quest => `
            <div class="quest-selection-item" data-quest-id="${quest.id}" style="
              background: #2a3142;
              border: 1px solid #4a5568;
              border-radius: 6px;
              padding: 12px;
              margin-bottom: 8px;
              cursor: pointer;
              transition: all 0.2s;
            " onmouseover="this.style.background='#3a4152'" onmouseout="this.style.background='#2a3142'">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                <span style="font-weight: 600; color: #4ca3ff;">${quest.title || 'Untitled Quest'}</span>
                <span style="background: ${quest.type === 'dynamic' ? '#ff6b35' : '#4ca3ff'}; color: white; padding: 2px 6px; border-radius: 3px; font-size: 10px;">
                  ${quest.type.toUpperCase()}
                </span>
              </div>
              <div style="color: #a8b3c7; font-size: 12px; margin-bottom: 4px;">
                Type: ${quest.questType} | Priority: ${quest.priority}
                ${quest.type === 'dynamic' ? ` | Level ${quest.levelRequirement?.min}-${quest.levelRequirement?.max}` : ''}
              </div>
              <div style="color: #e7e9ee; font-size: 12px;">
                ${quest.description || 'No description provided'}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `
    
    selectionModal.appendChild(modalContent)
    document.body.appendChild(selectionModal)
    
    // Close handlers
    const closeModal = () => {
      document.body.removeChild(selectionModal)
    }
    
    modalContent.querySelector('#closeQuestSelection')?.addEventListener('click', closeModal)
    selectionModal.addEventListener('click', (e) => {
      if (e.target === selectionModal) closeModal()
    })
    
    // Quest selection handlers
    modalContent.querySelectorAll('.quest-selection-item').forEach(item => {
      item.addEventListener('click', () => {
        const questId = item.getAttribute('data-quest-id')
        const selectedQuest = availableQuests.find(q => q.id === questId)
        if (selectedQuest) {
          this.assignQuestToNPC(selectedQuest)
          closeModal()
        }
      })
    })
    
    // Search functionality
    const searchInput = modalContent.querySelector('#questSearchInput') as HTMLInputElement
    searchInput?.addEventListener('input', () => {
      const searchTerm = searchInput.value.toLowerCase()
      modalContent.querySelectorAll('.quest-selection-item').forEach(item => {
        const text = item.textContent?.toLowerCase() || ''
        const shouldShow = text.includes(searchTerm)
        ;(item as HTMLElement).style.display = shouldShow ? 'block' : 'none'
      })
    })
  }
  
  private assignQuestToNPC(quest: any): void {
    const questList = this.modal.querySelector('#quest-list')
    if (questList) {
      // Remove placeholder
      const placeholder = questList.querySelector('div[style*="color: #666"]')
      if (placeholder) placeholder.remove()
      
      const questElement = document.createElement('div')
      questElement.style.cssText = `
        background: #2a3142;
        border: 1px solid #4a5568;
        border-radius: 6px;
        padding: 12px;
        margin-bottom: 8px;
      `
      
      const typeColor = quest.type === 'dynamic' ? '#ff6b35' : '#4ca3ff'
      
      questElement.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div style="flex: 1;">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
              <span style="font-weight: 600; color: #4ca3ff;">${quest.title}</span>
              <span style="background: ${typeColor}; color: white; padding: 2px 6px; border-radius: 3px; font-size: 10px;">
                ${quest.type.toUpperCase()}
              </span>
            </div>
            <div style="color: #a8b3c7; font-size: 12px; margin-bottom: 4px;">
              Type: ${quest.questType} | Priority: ${quest.priority}
            </div>
            <div style="color: #e7e9ee; font-size: 12px;">
              ${quest.description}
            </div>
          </div>
          <button onclick="this.parentElement.parentElement.remove()" style="
            background: #ff4444;
            color: white;
            border: none;
            padding: 4px 8px;
            border-radius: 3px;
            cursor: pointer;
            font-size: 11px;
            margin-left: 8px;
          ">Remove</button>
        </div>
      `
      
      questList.appendChild(questElement)
    }
  }
  
  private addShopItem(): void {
    console.log('Add shop item - TODO: Implement shop item editor')
  }
  
  private addInventoryItem(): void {
    console.log('Add inventory item - TODO: Implement inventory item editor')
  }
}
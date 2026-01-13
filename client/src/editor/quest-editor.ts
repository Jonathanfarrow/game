interface Quest {
  id: string
  type: 'fixed' | 'dynamic'
  title: string
  description: string
  questType: 'kill' | 'collect' | 'deliver' | 'talk' | 'escort' | 'explore'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  objectives: string[]
  rewards: string[]
  // Dynamic quest specific properties
  levelRequirement?: { min: number; max: number }
  cooldown?: { hours: number }
  timeLimit?: { minutes: number }
  repeatable?: boolean
  scalingRewards?: boolean
  randomObjectives?: boolean
  conditions?: string[]
  createdAt: number
  updatedAt: number
}

class QuestEditor {
  private questDatabase: Map<string, Quest> = new Map()
  private currentQuest: Quest | null = null
  private isModified = false
  
  constructor() {
    this.initializeUI()
    this.loadSampleQuests()
    this.refreshQuestList()
  }
  
  private initializeUI(): void {
    // Header buttons
    document.getElementById('newFixedQuest')?.addEventListener('click', () => this.createNewQuest('fixed'))
    document.getElementById('newDynamicQuest')?.addEventListener('click', () => this.createNewQuest('dynamic'))
    document.getElementById('backToEditor')?.addEventListener('click', () => this.goBackToEditor())
    document.getElementById('createFirstQuest')?.addEventListener('click', () => this.createNewQuest('fixed'))
    
    // Search and filter
    document.getElementById('questSearch')?.addEventListener('input', () => this.filterQuests())
    document.getElementById('questFilter')?.addEventListener('change', () => this.filterQuests())
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 's') {
          e.preventDefault()
          this.saveCurrentQuest()
        }
        if (e.key === 'n') {
          e.preventDefault()
          this.createNewQuest('fixed')
        }
      }
    })
  }
  
  private createNewQuest(type: 'fixed' | 'dynamic'): void {
    const quest: Quest = {
      id: `quest_${type}_${Date.now()}`,
      type: type,
      title: '',
      description: '',
      questType: 'kill',
      priority: 'medium',
      objectives: [],
      rewards: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    
    // Add dynamic quest specific properties
    if (type === 'dynamic') {
      quest.levelRequirement = { min: 1, max: 100 }
      quest.cooldown = { hours: 24 }
      quest.timeLimit = { minutes: 60 }
      quest.repeatable = true
      quest.scalingRewards = true
      quest.randomObjectives = false
      quest.conditions = []
    }
    
    this.questDatabase.set(quest.id, quest)
    this.selectQuest(quest.id)
    this.refreshQuestList()
  }
  
  private selectQuest(questId: string): void {
    const quest = this.questDatabase.get(questId)
    if (!quest) return
    
    // Save current quest if modified
    if (this.isModified && this.currentQuest) {
      this.saveCurrentQuest()
    }
    
    this.currentQuest = quest
    this.isModified = false
    this.renderQuestEditor()
    this.updateQuestListSelection(questId)
  }
  
  private renderQuestEditor(): void {
    if (!this.currentQuest) return
    
    const editorContent = document.getElementById('editorContent')
    if (!editorContent) return
    
    const quest = this.currentQuest
    const isDynamic = quest.type === 'dynamic'
    
    editorContent.innerHTML = `
      <div style="max-width: 800px;">
        <!-- Quest Header -->
        <div style="margin-bottom: 24px;">
          <h2 style="color: var(--primary); margin-bottom: 8px; display: flex; align-items: center; gap: 12px;">
            ${quest.title || 'Untitled Quest'}
            <span class="quest-type-badge quest-type-${quest.type}">${quest.type}</span>
          </h2>
          <p style="color: var(--text-muted); margin: 0;">
            Created: ${new Date(quest.createdAt).toLocaleDateString()} | 
            Modified: ${new Date(quest.updatedAt).toLocaleDateString()}
          </p>
        </div>
        
        <!-- Basic Information -->
        <div class="form-section">
          <h3>Basic Information</h3>
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Quest Title</label>
              <input id="questTitle" class="form-input" value="${quest.title}" placeholder="Enter quest title...">
            </div>
          </div>
          
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Description</label>
              <textarea id="questDescription" class="form-textarea" placeholder="Describe what the player needs to do...">${quest.description}</textarea>
            </div>
          </div>
          
          <div class="form-row two-col">
            <div class="form-group">
              <label class="form-label">Quest Type</label>
              <select id="questType" class="form-input">
                <option value="kill" ${quest.questType === 'kill' ? 'selected' : ''}>Kill Enemies</option>
                <option value="collect" ${quest.questType === 'collect' ? 'selected' : ''}>Collect Items</option>
                <option value="deliver" ${quest.questType === 'deliver' ? 'selected' : ''}>Deliver Item</option>
                <option value="talk" ${quest.questType === 'talk' ? 'selected' : ''}>Talk to NPC</option>
                <option value="escort" ${quest.questType === 'escort' ? 'selected' : ''}>Escort NPC</option>
                <option value="explore" ${quest.questType === 'explore' ? 'selected' : ''}>Explore Area</option>
              </select>
            </div>
            
            <div class="form-group">
              <label class="form-label">Priority</label>
              <select id="questPriority" class="form-input">
                <option value="low" ${quest.priority === 'low' ? 'selected' : ''}>Low Priority</option>
                <option value="medium" ${quest.priority === 'medium' ? 'selected' : ''}>Medium Priority</option>
                <option value="high" ${quest.priority === 'high' ? 'selected' : ''}>High Priority</option>
                <option value="urgent" ${quest.priority === 'urgent' ? 'selected' : ''}>Urgent</option>
              </select>
            </div>
          </div>
        </div>
        
        ${isDynamic ? this.renderDynamicQuestSection(quest) : ''}
        
        <!-- Quest Objectives -->
        <div class="form-section">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="margin: 0;">Quest Objectives</h3>
            <button id="addObjective" class="btn">Add Objective</button>
          </div>
          
          <div id="objectivesList" class="list-container">
            ${quest.objectives.length > 0 ? 
              quest.objectives.map((objective, index) => `
                <div class="list-item">
                  <span>${objective}</span>
                  <button class="btn-small danger" onclick="window.questEditor.removeObjective(${index})">Remove</button>
                </div>
              `).join('') :
              '<div class="list-empty">No objectives yet. Click "Add Objective" to create quest goals.</div>'
            }
          </div>
        </div>
        
        <!-- Quest Rewards -->
        <div class="form-section">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="margin: 0;">Quest Rewards</h3>
            <button id="addReward" class="btn">Add Reward</button>
          </div>
          
          <div id="rewardsList" class="list-container">
            ${quest.rewards.length > 0 ? 
              quest.rewards.map((reward, index) => `
                <div class="list-item">
                  <span>${reward}</span>
                  <button class="btn-small danger" onclick="window.questEditor.removeReward(${index})">Remove</button>
                </div>
              `).join('') :
              '<div class="list-empty">No rewards yet. Click "Add Reward" to define quest rewards.</div>'
            }
          </div>
        </div>
        
        <!-- Editor Actions -->
        <div class="editor-actions">
          <button id="saveQuest" class="btn">Save Quest</button>
          <button id="duplicateQuest" class="btn btn-secondary">Duplicate</button>
          <button id="deleteQuest" class="btn btn-danger">Delete Quest</button>
        </div>
      </div>
    `
    
    this.attachEditorEventListeners()
  }
  
  private renderDynamicQuestSection(quest: Quest): string {
    return `
      <div class="form-section dynamic-section">
        <h3>Dynamic Quest Settings</h3>
        
        <div class="form-row two-col">
          <div class="form-group">
            <label class="form-label">Minimum Level</label>
            <input id="minLevel" type="number" class="form-input" value="${quest.levelRequirement?.min || 1}" min="1" max="999">
          </div>
          <div class="form-group">
            <label class="form-label">Maximum Level</label>
            <input id="maxLevel" type="number" class="form-input" value="${quest.levelRequirement?.max || 100}" min="1" max="999">
          </div>
        </div>
        
        <div class="form-row two-col">
          <div class="form-group">
            <label class="form-label">Cooldown (hours)</label>
            <input id="cooldown" type="number" class="form-input" value="${quest.cooldown?.hours || 24}" min="0" max="168">
          </div>
          <div class="form-group">
            <label class="form-label">Time Limit (minutes)</label>
            <input id="timeLimit" type="number" class="form-input" value="${quest.timeLimit?.minutes || 60}" min="1" max="10080">
          </div>
        </div>
        
        <div class="form-row">
          <div class="checkbox-group">
            <input id="repeatable" type="checkbox" ${quest.repeatable ? 'checked' : ''}>
            <label for="repeatable">Repeatable Quest</label>
          </div>
          <div class="checkbox-group">
            <input id="scalingRewards" type="checkbox" ${quest.scalingRewards ? 'checked' : ''}>
            <label for="scalingRewards">Scaling Rewards (based on player level)</label>
          </div>
          <div class="checkbox-group">
            <input id="randomObjectives" type="checkbox" ${quest.randomObjectives ? 'checked' : ''}>
            <label for="randomObjectives">Random Objectives (vary each time)</label>
          </div>
        </div>
      </div>
    `
  }
  
  private attachEditorEventListeners(): void {
    // Form change detection
    const inputs = ['questTitle', 'questDescription', 'questType', 'questPriority', 'minLevel', 'maxLevel', 'cooldown', 'timeLimit']
    inputs.forEach(id => {
      const element = document.getElementById(id)
      element?.addEventListener('input', () => this.markModified())
    })
    
    const checkboxes = ['repeatable', 'scalingRewards', 'randomObjectives']
    checkboxes.forEach(id => {
      const element = document.getElementById(id)
      element?.addEventListener('change', () => this.markModified())
    })
    
    // Action buttons
    document.getElementById('addObjective')?.addEventListener('click', () => this.addObjective())
    document.getElementById('addReward')?.addEventListener('click', () => this.addReward())
    document.getElementById('saveQuest')?.addEventListener('click', () => this.saveCurrentQuest())
    document.getElementById('duplicateQuest')?.addEventListener('click', () => this.duplicateQuest())
    document.getElementById('deleteQuest')?.addEventListener('click', () => this.deleteQuest())
  }
  
  private markModified(): void {
    this.isModified = true
    const saveBtn = document.getElementById('saveQuest') as HTMLButtonElement
    if (saveBtn) {
      saveBtn.textContent = 'Save Quest *'
      saveBtn.style.background = '#ff6b35'
    }
  }
  
  private addObjective(): void {
    const text = prompt('Enter objective description:')
    if (!text || !this.currentQuest) return
    
    this.currentQuest.objectives.push(text)
    this.markModified()
    this.renderObjectivesList()
  }
  
  private addReward(): void {
    const type = prompt('Enter reward type (xp, gold, item):')
    const amount = prompt('Enter amount/item name:')
    if (!type || !amount || !this.currentQuest) return
    
    this.currentQuest.rewards.push(`${type}: ${amount}`)
    this.markModified()
    this.renderRewardsList()
  }
  
  private removeObjective(index: number): void {
    if (!this.currentQuest) return
    this.currentQuest.objectives.splice(index, 1)
    this.markModified()
    this.renderObjectivesList()
  }
  
  private removeReward(index: number): void {
    if (!this.currentQuest) return
    this.currentQuest.rewards.splice(index, 1)
    this.markModified()
    this.renderRewardsList()
  }
  
  private renderObjectivesList(): void {
    const container = document.getElementById('objectivesList')
    if (!container || !this.currentQuest) return
    
    container.innerHTML = this.currentQuest.objectives.length > 0 ? 
      this.currentQuest.objectives.map((objective, index) => `
        <div class="list-item">
          <span>${objective}</span>
          <button class="btn-small danger" onclick="window.questEditor.removeObjective(${index})">Remove</button>
        </div>
      `).join('') :
      '<div class="list-empty">No objectives yet.</div>'
  }
  
  private renderRewardsList(): void {
    const container = document.getElementById('rewardsList')
    if (!container || !this.currentQuest) return
    
    container.innerHTML = this.currentQuest.rewards.length > 0 ? 
      this.currentQuest.rewards.map((reward, index) => `
        <div class="list-item">
          <span>${reward}</span>
          <button class="btn-small danger" onclick="window.questEditor.removeReward(${index})">Remove</button>
        </div>
      `).join('') :
      '<div class="list-empty">No rewards yet.</div>'
  }
  
  private saveCurrentQuest(): void {
    if (!this.currentQuest) return
    
    // Update quest from form
    const titleEl = document.getElementById('questTitle') as HTMLInputElement
    const descEl = document.getElementById('questDescription') as HTMLTextAreaElement
    const typeEl = document.getElementById('questType') as HTMLSelectElement
    const priorityEl = document.getElementById('questPriority') as HTMLSelectElement
    
    if (titleEl) this.currentQuest.title = titleEl.value
    if (descEl) this.currentQuest.description = descEl.value
    if (typeEl) this.currentQuest.questType = typeEl.value as any
    if (priorityEl) this.currentQuest.priority = priorityEl.value as any
    
    // Update dynamic quest settings
    if (this.currentQuest.type === 'dynamic') {
      const minLevelEl = document.getElementById('minLevel') as HTMLInputElement
      const maxLevelEl = document.getElementById('maxLevel') as HTMLInputElement
      const cooldownEl = document.getElementById('cooldown') as HTMLInputElement
      const timeLimitEl = document.getElementById('timeLimit') as HTMLInputElement
      const repeatableEl = document.getElementById('repeatable') as HTMLInputElement
      const scalingEl = document.getElementById('scalingRewards') as HTMLInputElement
      const randomEl = document.getElementById('randomObjectives') as HTMLInputElement
      
      if (minLevelEl && maxLevelEl) {
        this.currentQuest.levelRequirement = {
          min: parseInt(minLevelEl.value) || 1,
          max: parseInt(maxLevelEl.value) || 100
        }
      }
      if (cooldownEl) this.currentQuest.cooldown = { hours: parseInt(cooldownEl.value) || 24 }
      if (timeLimitEl) this.currentQuest.timeLimit = { minutes: parseInt(timeLimitEl.value) || 60 }
      if (repeatableEl) this.currentQuest.repeatable = repeatableEl.checked
      if (scalingEl) this.currentQuest.scalingRewards = scalingEl.checked
      if (randomEl) this.currentQuest.randomObjectives = randomEl.checked
    }
    
    this.currentQuest.updatedAt = Date.now()
    this.questDatabase.set(this.currentQuest.id, this.currentQuest)
    
    // Save to localStorage
    this.saveToStorage()
    
    // Update UI
    this.isModified = false
    const saveBtn = document.getElementById('saveQuest') as HTMLButtonElement
    if (saveBtn) {
      saveBtn.textContent = 'Saved!'
      saveBtn.style.background = '#4ade80'
      setTimeout(() => {
        saveBtn.textContent = 'Save Quest'
        saveBtn.style.background = 'var(--primary)'
      }, 1500)
    }
    
    this.refreshQuestList()
  }
  
  private duplicateQuest(): void {
    if (!this.currentQuest) return
    
    const newQuest: Quest = {
      ...this.currentQuest,
      id: `quest_${this.currentQuest.type}_${Date.now()}`,
      title: `${this.currentQuest.title} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      objectives: [...this.currentQuest.objectives],
      rewards: [...this.currentQuest.rewards]
    }
    
    this.questDatabase.set(newQuest.id, newQuest)
    this.selectQuest(newQuest.id)
    this.refreshQuestList()
  }
  
  private deleteQuest(): void {
    if (!this.currentQuest) return
    
    if (confirm(`Are you sure you want to delete "${this.currentQuest.title}"?`)) {
      this.questDatabase.delete(this.currentQuest.id)
      this.currentQuest = null
      this.isModified = false
      
      const editorContent = document.getElementById('editorContent')
      if (editorContent) {
        editorContent.innerHTML = `
          <div class="editor-empty">
            <h2>Quest Deleted</h2>
            <p>Select another quest from the library or create a new one.</p>
          </div>
        `
      }
      
      this.saveToStorage()
      this.refreshQuestList()
    }
  }
  
  private refreshQuestList(): void {
    const questList = document.getElementById('questList')
    if (!questList) return
    
    const quests = Array.from(this.questDatabase.values())
      .sort((a, b) => b.updatedAt - a.updatedAt)
    
    if (quests.length === 0) {
      questList.innerHTML = `
        <div class="list-empty">
          No quests created yet.<br>
          Click "New Fixed Quest" or "New Dynamic Quest" to get started.
        </div>
      `
      return
    }
    
    questList.innerHTML = quests.map(quest => `
      <div class="quest-card" data-quest-id="${quest.id}" onclick="window.questEditor.selectQuest('${quest.id}')">
        <div class="quest-title">
          ${quest.title || 'Untitled Quest'}
          <span class="quest-type-badge quest-type-${quest.type}">${quest.type}</span>
        </div>
        <div class="quest-meta">
          Type: ${quest.questType} | Priority: ${quest.priority}
          ${quest.type === 'dynamic' ? ` | Level ${quest.levelRequirement?.min}-${quest.levelRequirement?.max}` : ''}
        </div>
        <div class="quest-description">
          ${quest.description || 'No description provided'}
        </div>
      </div>
    `).join('')
  }
  
  private updateQuestListSelection(selectedId: string): void {
    const cards = document.querySelectorAll('.quest-card')
    cards.forEach(card => {
      if (card.getAttribute('data-quest-id') === selectedId) {
        card.classList.add('active')
      } else {
        card.classList.remove('active')
      }
    })
  }
  
  private filterQuests(): void {
    const searchInput = document.getElementById('questSearch') as HTMLInputElement
    const filterSelect = document.getElementById('questFilter') as HTMLSelectElement
    
    const searchTerm = searchInput?.value.toLowerCase() || ''
    const filterType = filterSelect?.value || 'all'
    
    const quests = Array.from(this.questDatabase.values()).filter(quest => {
      const matchesSearch = quest.title.toLowerCase().includes(searchTerm) ||
                           quest.description.toLowerCase().includes(searchTerm)
      
      const matchesFilter = filterType === 'all' || 
                           quest.type === filterType ||
                           quest.questType === filterType
      
      return matchesSearch && matchesFilter
    }).sort((a, b) => b.updatedAt - a.updatedAt)
    
    const questList = document.getElementById('questList')
    if (!questList) return
    
    if (quests.length === 0) {
      questList.innerHTML = '<div class="list-empty">No quests match your search criteria.</div>'
      return
    }
    
    questList.innerHTML = quests.map(quest => `
      <div class="quest-card" data-quest-id="${quest.id}" onclick="window.questEditor.selectQuest('${quest.id}')">
        <div class="quest-title">
          ${quest.title || 'Untitled Quest'}
          <span class="quest-type-badge quest-type-${quest.type}">${quest.type}</span>
        </div>
        <div class="quest-meta">
          Type: ${quest.questType} | Priority: ${quest.priority}
          ${quest.type === 'dynamic' ? ` | Level ${quest.levelRequirement?.min}-${quest.levelRequirement?.max}` : ''}
        </div>
        <div class="quest-description">
          ${quest.description || 'No description provided'}
        </div>
      </div>
    `).join('')
  }
  
  private goBackToEditor(): void {
    if (this.isModified && confirm('You have unsaved changes. Are you sure you want to leave?')) {
      window.location.href = '/editor.html'
    } else if (!this.isModified) {
      window.location.href = '/editor.html'
    }
  }
  
  private saveToStorage(): void {
    const questsData = Array.from(this.questDatabase.entries())
    localStorage.setItem('gameQuests', JSON.stringify(questsData))
  }
  
  private loadFromStorage(): void {
    const stored = localStorage.getItem('gameQuests')
    if (stored) {
      try {
        const questsData = JSON.parse(stored)
        this.questDatabase = new Map(questsData)
      } catch (e) {
        console.error('Failed to load quests from storage:', e)
      }
    }
  }
  
  private loadSampleQuests(): void {
    // Load from storage first
    this.loadFromStorage()
    
    // Add sample quests if none exist
    if (this.questDatabase.size === 0) {
      const sampleQuests: Quest[] = [
        {
          id: 'quest_fixed_sample_1',
          type: 'fixed',
          title: 'Village Protector',
          description: 'Defend the peaceful village from a goblin raid threatening the innocent villagers.',
          questType: 'kill',
          priority: 'high',
          objectives: ['Kill 10 goblin raiders', 'Protect all villagers', 'Report to village elder'],
          rewards: ['xp: 500', 'gold: 150', 'item: Village Defender Badge'],
          createdAt: Date.now() - 86400000,
          updatedAt: Date.now() - 86400000
        },
        {
          id: 'quest_dynamic_sample_1',
          type: 'dynamic',
          title: 'Daily Herb Gathering',
          description: 'Collect medicinal herbs for the village healer. Difficulty and rewards scale with your level.',
          questType: 'collect',
          priority: 'medium',
          objectives: ['Collect healing herbs from the forest'],
          rewards: ['xp: 100', 'gold: 25'],
          levelRequirement: { min: 1, max: 50 },
          cooldown: { hours: 24 },
          timeLimit: { minutes: 30 },
          repeatable: true,
          scalingRewards: true,
          randomObjectives: false,
          conditions: [],
          createdAt: Date.now() - 43200000,
          updatedAt: Date.now() - 43200000
        }
      ]
      
      sampleQuests.forEach(quest => {
        this.questDatabase.set(quest.id, quest)
      })
      
      this.saveToStorage()
    }
  }
  
  // Public methods for global access
  public selectQuest = this.selectQuest.bind(this)
  public removeObjective = this.removeObjective.bind(this)
  public removeReward = this.removeReward.bind(this)
}

// Initialize the quest editor
const questEditor = new QuestEditor()

// Make it globally accessible for onclick handlers
;(window as any).questEditor = questEditor
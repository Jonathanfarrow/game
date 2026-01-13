export class QuestDesignerPage {
  private container: HTMLElement
  private questDatabase: Map<string, any> = new Map()
  
  constructor() {
    this.createPage()
    this.loadExistingQuests()
  }
  
  private createPage(): void {
    // Create full-page overlay
    this.container = document.createElement('div')
    this.container.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: #0b0e14;
      z-index: 2000;
      overflow-y: auto;
      display: none;
    `
    
    this.container.innerHTML = `
      <div style="min-height: 100vh; padding: 24px;">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; background: #1a1f2e; padding: 20px; border-radius: 12px; border: 2px solid #4ca3ff;">
          <div>
            <h1 style="margin: 0; color: #4ca3ff; font-size: 32px;">Quest Designer Studio</h1>
            <p style="margin: 8px 0 0 0; color: #a8b3c7; font-size: 16px;">Design, manage, and assign quests to NPCs</p>
          </div>
          <button id="closeQuestDesigner" style="
            background: #ff4444;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 6px;
            cursor: pointer;
            font-weight: 600;
            font-size: 16px;
          ">Close Designer</button>
        </div>
        
        <!-- Main Content Grid -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 24px;">
          <!-- Quest Library -->
          <div style="background: #1a1f2e; padding: 20px; border-radius: 12px; border: 1px solid #4a5568;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
              <h2 style="margin: 0; color: #4ca3ff; font-size: 24px;">Quest Library</h2>
              <div style="display: flex; gap: 8px;">
                <button id="newFixedQuest" style="
                  background: #4ca3ff;
                  color: white;
                  border: none;
                  padding: 8px 16px;
                  border-radius: 6px;
                  cursor: pointer;
                  font-size: 14px;
                ">New Fixed Quest</button>
                <button id="newDynamicQuest" style="
                  background: #ff6b35;
                  color: white;
                  border: none;
                  padding: 8px 16px;
                  border-radius: 6px;
                  cursor: pointer;
                  font-size: 14px;
                ">New Dynamic Quest</button>
              </div>
            </div>
            
            <div style="display: flex; gap: 12px; margin-bottom: 16px;">
              <input id="questSearch" placeholder="Search quests..." style="
                flex: 1;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 6px;
                padding: 8px 12px;
              ">
              <select id="questFilter" style="
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 6px;
                padding: 8px 12px;
              ">
                <option value="all">All Quests</option>
                <option value="fixed">Fixed Quests</option>
                <option value="dynamic">Dynamic Quests</option>
                <option value="kill">Kill Quests</option>
                <option value="collect">Collect Quests</option>
                <option value="deliver">Deliver Quests</option>
              </select>
            </div>
            
            <div id="questLibrary" style="
              max-height: 600px;
              overflow-y: auto;
              border: 1px solid #4a5568;
              border-radius: 6px;
              padding: 12px;
              background: #0f1419;
            ">
              <div style="color: #666; text-align: center; padding: 40px;">
                No quests yet. Create your first quest using the buttons above.
              </div>
            </div>
          </div>
          
          <!-- Quest Editor -->
          <div style="background: #1a1f2e; padding: 20px; border-radius: 12px; border: 1px solid #4a5568;">
            <h2 style="margin: 0 0 20px 0; color: #4ca3ff; font-size: 24px;">Quest Editor</h2>
            <div id="questEditor">
              <div style="color: #666; text-align: center; padding: 40px;">
                Select a quest from the library or create a new one to edit.
              </div>
            </div>
          </div>
        </div>
        
        <!-- NPC Assignment Panel -->
        <div style="background: #1a1f2e; padding: 20px; border-radius: 12px; border: 1px solid #4a5568;">
          <h2 style="margin: 0 0 20px 0; color: #4ca3ff; font-size: 24px;">NPC Quest Assignments</h2>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 24px;">
            <!-- Available NPCs -->
            <div>
              <h3 style="margin: 0 0 12px 0; color: #a8b3c7;">Available NPCs</h3>
              <div id="availableNPCs" style="
                background: #0f1419;
                border: 1px solid #4a5568;
                border-radius: 6px;
                padding: 12px;
                max-height: 300px;
                overflow-y: auto;
              ">
                <div style="color: #666; text-align: center; padding: 20px;">
                  No NPCs found. Create NPCs in the main editor first.
                </div>
              </div>
            </div>
            
            <!-- Quest Assignments -->
            <div>
              <h3 style="margin: 0 0 12px 0; color: #a8b3c7;">Quest Assignments</h3>
              <div id="questAssignments" style="
                background: #0f1419;
                border: 1px solid #4a5568;
                border-radius: 6px;
                padding: 12px;
                max-height: 300px;
                overflow-y: auto;
              ">
                <div style="color: #666; text-align: center; padding: 20px;">
                  No assignments yet. Select an NPC and quest to create assignments.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `
    
    document.body.appendChild(this.container)
    this.attachEventListeners()
  }
  
  private attachEventListeners(): void {
    // Close button
    const closeBtn = this.container.querySelector('#closeQuestDesigner')
    closeBtn?.addEventListener('click', () => this.close())
    
    // New quest buttons
    const newFixedBtn = this.container.querySelector('#newFixedQuest')
    const newDynamicBtn = this.container.querySelector('#newDynamicQuest')
    
    newFixedBtn?.addEventListener('click', () => this.createNewQuest('fixed'))
    newDynamicBtn?.addEventListener('click', () => this.createNewQuest('dynamic'))
    
    // Search and filter
    const searchInput = this.container.querySelector('#questSearch')
    const filterSelect = this.container.querySelector('#questFilter')
    
    searchInput?.addEventListener('input', () => this.filterQuests())
    filterSelect?.addEventListener('change', () => this.filterQuests())
  }
  
  private createNewQuest(type: 'fixed' | 'dynamic'): void {
    const questId = `quest_${type}_${Date.now()}`
    const questData = {
      id: questId,
      type: type,
      title: '',
      description: '',
      questType: 'kill',
      priority: 'medium',
      objectives: [],
      rewards: [],
      // Dynamic quest specific fields
      ...(type === 'dynamic' && {
        levelRequirement: { min: 1, max: 100 },
        cooldown: { hours: 24 },
        repeatable: true,
        scalingRewards: true,
        randomObjectives: false,
        timeLimit: { minutes: 60 },
        conditions: []
      })
    }
    
    this.questDatabase.set(questId, questData)
    this.refreshQuestLibrary()
    this.editQuest(questId)
  }
  
  private editQuest(questId: string): void {
    const quest = this.questDatabase.get(questId)
    if (!quest) return
    
    const editor = this.container.querySelector('#questEditor')
    if (!editor) return
    
    editor.innerHTML = this.renderQuestEditor(quest)
    this.attachQuestEditorListeners(questId)
  }
  
  private renderQuestEditor(quest: any): string {
    const isDynamic = quest.type === 'dynamic'
    
    return `
      <div style="display: grid; gap: 20px;">
        <!-- Basic Information -->
        <div style="background: #2a3142; padding: 16px; border-radius: 8px;">
          <h3 style="margin: 0 0 16px 0; color: #a8b3c7;">
            ${isDynamic ? 'Dynamic' : 'Fixed'} Quest Information
            <span style="background: ${isDynamic ? '#ff6b35' : '#4ca3ff'}; color: white; padding: 2px 8px; border-radius: 4px; font-size: 10px; margin-left: 8px;">
              ${quest.type.toUpperCase()}
            </span>
          </h3>
          
          <div style="display: grid; gap: 12px;">
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Quest Title</label>
              <input id="edit-title" value="${quest.title}" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 8px;
              ">
            </div>
            
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Description</label>
              <textarea id="edit-description" rows="3" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 8px;
                resize: vertical;
              ">${quest.description}</textarea>
            </div>
            
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
              <div>
                <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Quest Type</label>
                <select id="edit-questType" style="
                  width: 100%;
                  background: #111621;
                  color: #e7e9ee;
                  border: 1px solid #4a5568;
                  border-radius: 4px;
                  padding: 8px;
                ">
                  <option value="kill" ${quest.questType === 'kill' ? 'selected' : ''}>Kill Enemies</option>
                  <option value="collect" ${quest.questType === 'collect' ? 'selected' : ''}>Collect Items</option>
                  <option value="deliver" ${quest.questType === 'deliver' ? 'selected' : ''}>Deliver Item</option>
                  <option value="talk" ${quest.questType === 'talk' ? 'selected' : ''}>Talk to NPC</option>
                  <option value="escort" ${quest.questType === 'escort' ? 'selected' : ''}>Escort NPC</option>
                  <option value="explore" ${quest.questType === 'explore' ? 'selected' : ''}>Explore Area</option>
                </select>
              </div>
              
              <div>
                <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Priority</label>
                <select id="edit-priority" style="
                  width: 100%;
                  background: #111621;
                  color: #e7e9ee;
                  border: 1px solid #4a5568;
                  border-radius: 4px;
                  padding: 8px;
                ">
                  <option value="low" ${quest.priority === 'low' ? 'selected' : ''}>Low</option>
                  <option value="medium" ${quest.priority === 'medium' ? 'selected' : ''}>Medium</option>
                  <option value="high" ${quest.priority === 'high' ? 'selected' : ''}>High</option>
                  <option value="urgent" ${quest.priority === 'urgent' ? 'selected' : ''}>Urgent</option>
                </select>
              </div>
            </div>
          </div>
        </div>
        
        ${isDynamic ? this.renderDynamicQuestOptions(quest) : ''}
        
        <!-- Objectives -->
        <div style="background: #2a3142; padding: 16px; border-radius: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="margin: 0; color: #a8b3c7;">Quest Objectives</h3>
            <button id="add-objective" style="
              background: #4ca3ff;
              color: white;
              border: none;
              padding: 6px 12px;
              border-radius: 4px;
              cursor: pointer;
              font-size: 12px;
            ">Add Objective</button>
          </div>
          
          <div id="objectives-list" style="
            min-height: 80px;
            border: 1px solid #4a5568;
            border-radius: 6px;
            padding: 12px;
            background: #1a1f2e;
          ">
            ${quest.objectives.length > 0 ? 
              quest.objectives.map((obj: string, index: number) => `
                <div style="
                  background: #2a3142;
                  border: 1px solid #4a5568;
                  border-radius: 4px;
                  padding: 8px;
                  margin-bottom: 8px;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                ">
                  <span>${obj}</span>
                  <button onclick="this.parentElement.remove()" style="
                    background: #ff4444;
                    color: white;
                    border: none;
                    padding: 4px 8px;
                    border-radius: 3px;
                    cursor: pointer;
                    font-size: 11px;
                  ">Remove</button>
                </div>
              `).join('') :
              '<div style="color: #666; text-align: center; margin-top: 20px;">No objectives yet.</div>'
            }
          </div>
        </div>
        
        <!-- Rewards -->
        <div style="background: #2a3142; padding: 16px; border-radius: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="margin: 0; color: #a8b3c7;">Quest Rewards</h3>
            <button id="add-reward" style="
              background: #4ca3ff;
              color: white;
              border: none;
              padding: 6px 12px;
              border-radius: 4px;
              cursor: pointer;
              font-size: 12px;
            ">Add Reward</button>
          </div>
          
          <div id="rewards-list" style="
            min-height: 80px;
            border: 1px solid #4a5568;
            border-radius: 6px;
            padding: 12px;
            background: #1a1f2e;
          ">
            ${quest.rewards.length > 0 ? 
              quest.rewards.map((reward: string) => `
                <div style="
                  background: #2a3142;
                  border: 1px solid #4a5568;
                  border-radius: 4px;
                  padding: 8px;
                  margin-bottom: 8px;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                ">
                  <span>${reward}</span>
                  <button onclick="this.parentElement.remove()" style="
                    background: #ff4444;
                    color: white;
                    border: none;
                    padding: 4px 8px;
                    border-radius: 3px;
                    cursor: pointer;
                    font-size: 11px;
                  ">Remove</button>
                </div>
              `).join('') :
              '<div style="color: #666; text-align: center; margin-top: 20px;">No rewards yet.</div>'
            }
          </div>
        </div>
        
        <!-- Save Button -->
        <div style="display: flex; gap: 12px; justify-content: flex-end;">
          <button id="saveQuest" style="
            background: #4ca3ff;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 6px;
            cursor: pointer;
            font-weight: 600;
          ">Save Quest</button>
          <button id="deleteQuest" style="
            background: #ff4444;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 6px;
            cursor: pointer;
          ">Delete Quest</button>
        </div>
      </div>
    `
  }
  
  private renderDynamicQuestOptions(quest: any): string {
    return `
      <div style="background: #2a3142; padding: 16px; border-radius: 8px; border: 2px solid #ff6b35;">
        <h3 style="margin: 0 0 16px 0; color: #ff6b35;">Dynamic Quest Settings</h3>
        
        <div style="display: grid; gap: 16px;">
          <!-- Level Requirements -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Min Level</label>
              <input id="edit-minLevel" type="number" value="${quest.levelRequirement?.min || 1}" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 8px;
              ">
            </div>
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Max Level</label>
              <input id="edit-maxLevel" type="number" value="${quest.levelRequirement?.max || 100}" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 8px;
              ">
            </div>
          </div>
          
          <!-- Timing Options -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Cooldown (hours)</label>
              <input id="edit-cooldown" type="number" value="${quest.cooldown?.hours || 24}" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 8px;
              ">
            </div>
            <div>
              <label style="display: block; margin-bottom: 4px; font-size: 12px; color: #a8b3c7;">Time Limit (minutes)</label>
              <input id="edit-timeLimit" type="number" value="${quest.timeLimit?.minutes || 60}" style="
                width: 100%;
                background: #111621;
                color: #e7e9ee;
                border: 1px solid #4a5568;
                border-radius: 4px;
                padding: 8px;
              ">
            </div>
          </div>
          
          <!-- Dynamic Options -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <label style="display: flex; align-items: center; gap: 8px; color: #e7e9ee; cursor: pointer;">
              <input id="edit-repeatable" type="checkbox" ${quest.repeatable ? 'checked' : ''}>
              Repeatable Quest
            </label>
            <label style="display: flex; align-items: center; gap: 8px; color: #e7e9ee; cursor: pointer;">
              <input id="edit-scalingRewards" type="checkbox" ${quest.scalingRewards ? 'checked' : ''}>
              Scaling Rewards
            </label>
          </div>
        </div>
      </div>
    `
  }
  
  private attachQuestEditorListeners(questId: string): void {
    // Save quest
    const saveBtn = this.container.querySelector('#saveQuest')
    saveBtn?.addEventListener('click', () => this.saveQuest(questId))
    
    // Delete quest
    const deleteBtn = this.container.querySelector('#deleteQuest')
    deleteBtn?.addEventListener('click', () => this.deleteQuest(questId))
    
    // Add objective
    const addObjectiveBtn = this.container.querySelector('#add-objective')
    addObjectiveBtn?.addEventListener('click', () => this.addObjective(questId))
    
    // Add reward
    const addRewardBtn = this.container.querySelector('#add-reward')
    addRewardBtn?.addEventListener('click', () => this.addReward(questId))
  }
  
  private saveQuest(questId: string): void {
    const quest = this.questDatabase.get(questId)
    if (!quest) return
    
    // Update quest data from form
    quest.title = (this.container.querySelector('#edit-title') as HTMLInputElement)?.value || ''
    quest.description = (this.container.querySelector('#edit-description') as HTMLTextAreaElement)?.value || ''
    quest.questType = (this.container.querySelector('#edit-questType') as HTMLSelectElement)?.value || 'kill'
    quest.priority = (this.container.querySelector('#edit-priority') as HTMLSelectElement)?.value || 'medium'
    
    // Update dynamic quest settings
    if (quest.type === 'dynamic') {
      quest.levelRequirement = {
        min: Number((this.container.querySelector('#edit-minLevel') as HTMLInputElement)?.value) || 1,
        max: Number((this.container.querySelector('#edit-maxLevel') as HTMLInputElement)?.value) || 100
      }
      quest.cooldown = {
        hours: Number((this.container.querySelector('#edit-cooldown') as HTMLInputElement)?.value) || 24
      }
      quest.timeLimit = {
        minutes: Number((this.container.querySelector('#edit-timeLimit') as HTMLInputElement)?.value) || 60
      }
      quest.repeatable = (this.container.querySelector('#edit-repeatable') as HTMLInputElement)?.checked || false
      quest.scalingRewards = (this.container.querySelector('#edit-scalingRewards') as HTMLInputElement)?.checked || false
    }
    
    this.questDatabase.set(questId, quest)
    this.refreshQuestLibrary()
    
    // Show success message
    const saveBtn = this.container.querySelector('#saveQuest') as HTMLButtonElement
    if (saveBtn) {
      const originalText = saveBtn.textContent
      saveBtn.textContent = 'Saved!'
      saveBtn.style.background = '#4ade80'
      setTimeout(() => {
        saveBtn.textContent = originalText
        saveBtn.style.background = '#4ca3ff'
      }, 1500)
    }
  }
  
  private deleteQuest(questId: string): void {
    if (confirm('Are you sure you want to delete this quest?')) {
      this.questDatabase.delete(questId)
      this.refreshQuestLibrary()
      
      // Clear editor
      const editor = this.container.querySelector('#questEditor')
      if (editor) {
        editor.innerHTML = `
          <div style="color: #666; text-align: center; padding: 40px;">
            Quest deleted. Select another quest or create a new one.
          </div>
        `
      }
    }
  }
  
  private addObjective(questId: string): void {
    const objectiveText = prompt('Enter objective description:')
    if (!objectiveText) return
    
    const quest = this.questDatabase.get(questId)
    if (quest) {
      quest.objectives.push(objectiveText)
      this.editQuest(questId) // Refresh editor
    }
  }
  
  private addReward(questId: string): void {
    const rewardType = prompt('Enter reward type (xp, gold, item):')
    const rewardAmount = prompt('Enter reward amount/item name:')
    if (!rewardType || !rewardAmount) return
    
    const quest = this.questDatabase.get(questId)
    if (quest) {
      quest.rewards.push(`${rewardType}: ${rewardAmount}`)
      this.editQuest(questId) // Refresh editor
    }
  }
  
  private refreshQuestLibrary(): void {
    const library = this.container.querySelector('#questLibrary')
    if (!library) return
    
    const quests = Array.from(this.questDatabase.values())
    
    if (quests.length === 0) {
      library.innerHTML = `
        <div style="color: #666; text-align: center; padding: 40px;">
          No quests yet. Create your first quest using the buttons above.
        </div>
      `
      return
    }
    
    library.innerHTML = quests.map(quest => `
      <div onclick="window.questDesigner.editQuest('${quest.id}')" style="
        background: #2a3142;
        border: 1px solid #4a5568;
        border-radius: 6px;
        padding: 12px;
        margin-bottom: 8px;
        cursor: pointer;
        transition: all 0.2s;
      " onmouseover="this.style.background='#3a4152'" onmouseout="this.style.background='#2a3142'">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <div style="flex: 1;">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
              <span style="font-weight: 600; color: #4ca3ff;">${quest.title || 'Untitled Quest'}</span>
              <span style="background: ${quest.type === 'dynamic' ? '#ff6b35' : '#4ca3ff'}; color: white; padding: 2px 6px; border-radius: 3px; font-size: 10px;">
                ${quest.type.toUpperCase()}
              </span>
            </div>
            <div style="color: #a8b3c7; font-size: 12px; margin-bottom: 4px;">
              Type: ${quest.questType} | Priority: ${quest.priority}
            </div>
            <div style="color: #e7e9ee; font-size: 12px;">
              ${quest.description || 'No description'}
            </div>
          </div>
        </div>
      </div>
    `).join('')
  }
  
  private filterQuests(): void {
    // TODO: Implement search and filter functionality
    this.refreshQuestLibrary()
  }
  
  private loadExistingQuests(): void {
    // TODO: Load quests from storage/database
    // For now, create some sample quests
    const sampleQuests = [
      {
        id: 'quest_sample_1',
        type: 'fixed',
        title: 'Village Protector',
        description: 'Defend the village from goblin raiders',
        questType: 'kill',
        priority: 'high',
        objectives: ['Kill 10 goblins', 'Protect the villagers'],
        rewards: ['xp: 500', 'gold: 100', 'item: Village Guard Badge']
      },
      {
        id: 'quest_sample_2',
        type: 'dynamic',
        title: 'Daily Herb Gathering',
        description: 'Collect herbs for the village healer',
        questType: 'collect',
        priority: 'medium',
        objectives: ['Collect 5 healing herbs'],
        rewards: ['xp: 100', 'gold: 25'],
        levelRequirement: { min: 1, max: 10 },
        cooldown: { hours: 24 },
        repeatable: true,
        scalingRewards: true,
        timeLimit: { minutes: 30 }
      }
    ]
    
    sampleQuests.forEach(quest => {
      this.questDatabase.set(quest.id, quest)
    })
  }
  
  public open(): void {
    this.container.style.display = 'block'
    this.refreshQuestLibrary()
    // Make this available globally for onclick handlers
    (window as any).questDesigner = this
  }
  
  public close(): void {
    this.container.style.display = 'none'
    delete (window as any).questDesigner
  }
  
  public editQuest(questId: string): void {
    this.editQuest(questId)
  }
}
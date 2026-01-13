// Player State Management System

export interface PlayerStats {
  level: number
  experience: number
  health: number
  maxHealth: number
  attack: number
  defense: number
  speed: number
}

export interface InventoryItem {
  itemId: string
  quantity: number
}

export interface PlayerInventory {
  items: Map<string, number>
  maxSlots: number
  gold: number
}

export interface PlayerQuestData {
  activeQuests: string[]
  completedQuests: string[]
  questProgress: Map<string, any>
}

export interface PlayerStateData {
  stats: PlayerStats
  inventory: PlayerInventory
  quests: PlayerQuestData
  position: { x: number; y: number; sceneId: string }
  flags: Set<string>
  variables: Map<string, any>
}

export class PlayerState {
  private static instance: PlayerState
  
  private stats: PlayerStats = {
    level: 1,
    experience: 0,
    health: 100,
    maxHealth: 100,
    attack: 10,
    defense: 5,
    speed: 100
  }
  
  private inventory: PlayerInventory = {
    items: new Map(),
    maxSlots: 30,
    gold: 0
  }
  
  private quests: PlayerQuestData = {
    activeQuests: [],
    completedQuests: [],
    questProgress: new Map()
  }
  
  private position = { x: 0, y: 0, sceneId: 'starting_area' }
  private flags: Set<string> = new Set()
  private variables: Map<string, any> = new Map()
  
  static getInstance(): PlayerState {
    if (!PlayerState.instance) {
      PlayerState.instance = new PlayerState()
    }
    return PlayerState.instance
  }
  
  // === Stats Management ===
  
  getStats(): PlayerStats {
    return { ...this.stats }
  }
  
  setStats(stats: Partial<PlayerStats>): void {
    this.stats = { ...this.stats, ...stats }
    this.validateStats()
  }
  
  addExperience(amount: number): boolean {
    this.stats.experience += amount
    return this.checkLevelUp()
  }
  
  private checkLevelUp(): boolean {
    const requiredXP = this.getRequiredExperience(this.stats.level + 1)
    if (this.stats.experience >= requiredXP) {
      this.levelUp()
      return true
    }
    return false
  }
  
  private levelUp(): void {
    this.stats.level++
    this.stats.maxHealth += 10
    this.stats.health = this.stats.maxHealth // Full heal on level up
    this.stats.attack += 2
    this.stats.defense += 1
    
    console.log(`Level up! Now level ${this.stats.level}`)
  }
  
  private getRequiredExperience(level: number): number {
    return level * 100 + (level - 1) * 50 // Exponential XP curve
  }
  
  private validateStats(): void {
    this.stats.health = Math.max(0, Math.min(this.stats.health, this.stats.maxHealth))
    this.stats.level = Math.max(1, this.stats.level)
  }
  
  // === Inventory Management ===
  
  getInventory(): PlayerInventory {
    return {
      items: new Map(this.inventory.items),
      maxSlots: this.inventory.maxSlots,
      gold: this.inventory.gold
    }
  }
  
  addItem(itemId: string, quantity: number = 1): boolean {
    const currentQuantity = this.inventory.items.get(itemId) || 0
    
    // Check if we have space (assuming each unique item takes one slot)
    if (currentQuantity === 0 && this.inventory.items.size >= this.inventory.maxSlots) {
      return false // Inventory full
    }
    
    this.inventory.items.set(itemId, currentQuantity + quantity)
    return true
  }
  
  removeItem(itemId: string, quantity: number = 1): boolean {
    const currentQuantity = this.inventory.items.get(itemId) || 0
    
    if (currentQuantity < quantity) {
      return false // Not enough items
    }
    
    if (currentQuantity === quantity) {
      this.inventory.items.delete(itemId)
    } else {
      this.inventory.items.set(itemId, currentQuantity - quantity)
    }
    
    return true
  }
  
  hasItem(itemId: string, quantity: number = 1): boolean {
    const currentQuantity = this.inventory.items.get(itemId) || 0
    return currentQuantity >= quantity
  }
  
  addGold(amount: number): void {
    this.inventory.gold = Math.max(0, this.inventory.gold + amount)
  }
  
  removeGold(amount: number): boolean {
    if (this.inventory.gold < amount) {
      return false
    }
    this.inventory.gold -= amount
    return true
  }
  
  // === Position Management ===
  
  getPosition(): { x: number; y: number; sceneId: string } {
    return { ...this.position }
  }
  
  setPosition(x: number, y: number, sceneId?: string): void {
    this.position.x = x
    this.position.y = y
    if (sceneId) {
      this.position.sceneId = sceneId
    }
  }
  
  // === Quest Management ===
  
  getQuestData(): PlayerQuestData {
    return {
      activeQuests: [...this.quests.activeQuests],
      completedQuests: [...this.quests.completedQuests],
      questProgress: new Map(this.quests.questProgress)
    }
  }
  
  addActiveQuest(questId: string): void {
    if (!this.quests.activeQuests.includes(questId)) {
      this.quests.activeQuests.push(questId)
      this.quests.questProgress.set(questId, {})
    }
  }
  
  removeActiveQuest(questId: string): void {
    this.quests.activeQuests = this.quests.activeQuests.filter(id => id !== questId)
  }
  
  completeQuest(questId: string): void {
    this.removeActiveQuest(questId)
    if (!this.quests.completedQuests.includes(questId)) {
      this.quests.completedQuests.push(questId)
    }
  }
  
  setQuestProgress(questId: string, progress: any): void {
    this.quests.questProgress.set(questId, progress)
  }
  
  getQuestProgress(questId: string): any {
    return this.quests.questProgress.get(questId) || {}
  }
  
  isQuestActive(questId: string): boolean {
    return this.quests.activeQuests.includes(questId)
  }
  
  isQuestCompleted(questId: string): boolean {
    return this.quests.completedQuests.includes(questId)
  }
  
  // === Flags and Variables ===
  
  setFlag(flag: string): void {
    this.flags.add(flag)
  }
  
  clearFlag(flag: string): void {
    this.flags.delete(flag)
  }
  
  hasFlag(flag: string): boolean {
    return this.flags.has(flag)
  }
  
  setVariable(name: string, value: any): void {
    this.variables.set(name, value)
  }
  
  getVariable(name: string): any {
    return this.variables.get(name)
  }
  
  // === State Persistence ===
  
  getState(): PlayerStateData {
    return {
      stats: { ...this.stats },
      inventory: {
        items: new Map(this.inventory.items),
        maxSlots: this.inventory.maxSlots,
        gold: this.inventory.gold
      },
      quests: {
        activeQuests: [...this.quests.activeQuests],
        completedQuests: [...this.quests.completedQuests],
        questProgress: new Map(this.quests.questProgress)
      },
      position: { ...this.position },
      flags: new Set(this.flags),
      variables: new Map(this.variables)
    }
  }
  
  loadState(data: any): void {
    if (!data) return
    
    // Load stats
    if (data.stats) {
      this.stats = { ...this.stats, ...data.stats }
      this.validateStats()
    }
    
    // Load inventory
    if (data.inventory) {
      this.inventory.maxSlots = data.inventory.maxSlots || this.inventory.maxSlots
      this.inventory.gold = data.inventory.gold || 0
      
      if (data.inventory.items) {
        this.inventory.items = new Map(
          Array.isArray(data.inventory.items) 
            ? data.inventory.items 
            : Object.entries(data.inventory.items)
        )
      }
    }
    
    // Load quests
    if (data.quests) {
      this.quests.activeQuests = data.quests.activeQuests || []
      this.quests.completedQuests = data.quests.completedQuests || []
      this.quests.questProgress = new Map(
        Array.isArray(data.quests.questProgress)
          ? data.quests.questProgress
          : Object.entries(data.quests.questProgress || {})
      )
    }
    
    // Load position
    if (data.position) {
      this.position = { ...this.position, ...data.position }
    }
    
    // Load flags
    if (data.flags) {
      this.flags = new Set(Array.isArray(data.flags) ? data.flags : [])
    }
    
    // Load variables
    if (data.variables) {
      this.variables = new Map(
        Array.isArray(data.variables)
          ? data.variables
          : Object.entries(data.variables || {})
      )
    }
  }
  
  saveToStorage(): void {
    const state = this.getState()
    
    // Convert Maps and Sets to arrays for JSON serialization
    const serializable = {
      ...state,
      inventory: {
        ...state.inventory,
        items: Array.from(state.inventory.items.entries())
      },
      quests: {
        ...state.quests,
        questProgress: Array.from(state.quests.questProgress.entries())
      },
      flags: Array.from(state.flags),
      variables: Array.from(state.variables.entries())
    }
    
    localStorage.setItem('playerState', JSON.stringify(serializable))
  }
  
  loadFromStorage(): void {
    const stored = localStorage.getItem('playerState')
    if (stored) {
      try {
        const data = JSON.parse(stored)
        this.loadState(data)
      } catch (e) {
        console.error('Failed to load player state:', e)
      }
    }
  }
}
// Quest Runtime Management System

import { GameRegistry, GameObjectRef } from '../core/GameRegistry'
import { LootSystem, ItemData } from '../core/LootSystem'
import { PlayerState } from '../core/PlayerState'

export interface QuestObjective {
  id: string
  type: 'kill' | 'collect' | 'deliver' | 'talk' | 'escort' | 'explore' | 'reach_level'
  description: string
  targetId?: string
  targetType?: string
  quantity: number
  currentProgress: number
  completed: boolean
  
  // Location tracking
  sceneId?: string
  position?: { x: number; y: number; radius?: number }
  
  // Conditional requirements
  conditions?: {
    hasItem?: string
    questCompleted?: string
    flagSet?: string
    variableEquals?: { name: string; value: any }
  }
}

export interface ActiveQuest {
  id: string
  type: 'fixed' | 'dynamic'
  title: string
  description: string
  questType: 'kill' | 'collect' | 'deliver' | 'talk' | 'escort' | 'explore'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  objectives: QuestObjective[]
  rewards: {
    xp: number
    gold: number
    items: string[]
  }
  
  // Quest state
  status: 'available' | 'active' | 'completed' | 'failed'
  startTime?: number
  timeLimit?: number
  cooldownUntil?: number
  
  // NPC associations
  questGiver?: string
  questCompleter?: string
  
  // Requirements
  levelRequirement?: { min: number; max: number }
  prerequisiteQuests?: string[]
}

export interface QuestEvent {
  type: 'enemy_killed' | 'item_collected' | 'npc_talked' | 'location_reached' | 'item_delivered' | 'level_gained'
  targetId?: string
  targetType?: string
  sceneId?: string
  position?: { x: number; y: number }
  data?: any
}

export class QuestManager {
  private static instance: QuestManager
  private gameRegistry: GameRegistry
  private lootSystem: LootSystem
  private playerState: PlayerState
  
  private questDefinitions: Map<string, any> = new Map()
  private activeQuests: Map<string, ActiveQuest> = new Map()
  private availableQuests: Map<string, ActiveQuest> = new Map()
  private completedQuests: Set<string> = new Set()
  
  private questCooldowns: Map<string, number> = new Map()
  private questListeners: Map<string, (quest: ActiveQuest) => void> = new Map()
  
  static getInstance(): QuestManager {
    if (!QuestManager.instance) {
      QuestManager.instance = new QuestManager()
    }
    return QuestManager.instance
  }
  
  constructor() {
    this.gameRegistry = GameRegistry.getInstance()
    this.lootSystem = LootSystem.getInstance()
    this.playerState = PlayerState.getInstance()
    
    this.loadQuestDefinitions()
    this.generateDynamicQuests()
  }
  
  // === Quest Loading ===
  
  private loadQuestDefinitions(): void {
    const stored = localStorage.getItem('gameQuests')
    if (stored) {
      try {
        const questsData = JSON.parse(stored)
        questsData.forEach((quest: any) => {
          this.questDefinitions.set(quest.id, quest)
          
          if (quest.type === 'fixed') {
            this.createQuestInstance(quest)
          }
        })
      } catch (e) {
        console.error('Failed to load quest definitions:', e)
      }
    }
  }
  
  private createQuestInstance(questDef: any): ActiveQuest {
    const playerStats = this.playerState.getStats()
    
    const quest: ActiveQuest = {
      id: questDef.id,
      type: questDef.type,
      title: questDef.title,
      description: questDef.description,
      questType: questDef.questType,
      priority: questDef.priority,
      objectives: this.createObjectives(questDef),
      rewards: this.generateRewards(questDef, playerStats.level),
      status: 'available',
      levelRequirement: questDef.levelRequirement,
      questGiver: questDef.questGiver,
      questCompleter: questDef.questCompleter,
      prerequisiteQuests: questDef.prerequisiteQuests
    }
    
    if (questDef.timeLimit?.minutes) {
      quest.timeLimit = questDef.timeLimit.minutes * 60 * 1000 // Convert to milliseconds
    }
    
    return quest
  }
  
  private createObjectives(questDef: any): QuestObjective[] {
    const objectives: QuestObjective[] = []
    
    questDef.objectives.forEach((objText: string, index: number) => {
      const objective = this.parseObjective(objText, `${questDef.id}_obj_${index}`)
      if (objective) {
        objectives.push(objective)
      }
    })
    
    return objectives
  }
  
  private parseObjective(description: string, id: string): QuestObjective | null {
    const lowerDesc = description.toLowerCase()
    
    let objective: QuestObjective = {
      id,
      type: 'talk',
      description,
      quantity: 1,
      currentProgress: 0,
      completed: false
    }
    
    // Parse kill objectives
    if (lowerDesc.includes('kill') || lowerDesc.includes('defeat')) {
      objective.type = 'kill'
      const match = description.match(/(\d+)\s+(\w+)/i)
      if (match) {
        objective.quantity = parseInt(match[1])
        const enemyType = match[2]
        const enemy = this.gameRegistry.getKillableEnemies().find(e => 
          e.name.toLowerCase().includes(enemyType.toLowerCase())
        )
        if (enemy) {
          objective.targetId = enemy.id
          objective.targetType = enemy.name
        }
      }
    }
    
    // Parse collect objectives
    else if (lowerDesc.includes('collect') || lowerDesc.includes('gather')) {
      objective.type = 'collect'
      const match = description.match(/(\d+)\s+(\w+)/i)
      if (match) {
        objective.quantity = parseInt(match[1])
        const itemName = match[2]
        const item = this.gameRegistry.getCollectibleItems().find(i => 
          i.name.toLowerCase().includes(itemName.toLowerCase())
        )
        if (item) {
          objective.targetId = item.id
          objective.targetType = item.name
        }
      }
    }
    
    // Parse talk objectives
    else if (lowerDesc.includes('talk') || lowerDesc.includes('speak')) {
      objective.type = 'talk'
      const npcMatch = description.match(/talk to (\w+)/i)
      if (npcMatch) {
        const npcName = npcMatch[1]
        const npc = this.gameRegistry.getTalkableNPCs().find(n => 
          n.name.toLowerCase().includes(npcName.toLowerCase())
        )
        if (npc) {
          objective.targetId = npc.id
          objective.targetType = npc.name
        }
      }
    }
    
    // Parse explore objectives
    else if (lowerDesc.includes('explore') || lowerDesc.includes('visit')) {
      objective.type = 'explore'
      const locationMatch = description.match(/explore (\w+)/i)
      if (locationMatch) {
        const locationName = locationMatch[1]
        const location = this.gameRegistry.getExplorableLocations().find(l => 
          l.name.toLowerCase().includes(locationName.toLowerCase())
        )
        if (location) {
          objective.targetId = location.id
          objective.targetType = location.name
          objective.sceneId = location.sceneId
          objective.position = location.position
        }
      }
    }
    
    return objective
  }
  
  private generateRewards(questDef: any, playerLevel: number): ActiveQuest['rewards'] {
    // Generate rewards using the loot system
    const items = this.lootSystem.generateQuestRewards(
      questDef.questType,
      questDef.priority,
      playerLevel
    )
    
    // Calculate XP and gold from items
    let xp = 0
    let gold = 0
    const itemIds: string[] = []
    
    items.forEach(item => {
      if (item.id === 'currency_xp') {
        xp++
      } else if (item.id === 'currency_gold') {
        gold++
      } else {
        itemIds.push(item.id)
      }
    })
    
    return { xp, gold, items: itemIds }
  }
  
  // === Dynamic Quest Generation ===
  
  private generateDynamicQuests(): void {
    const playerStats = this.playerState.getStats()
    const playerLevel = playerStats.level
    
    // Generate dynamic quests based on available game objects
    this.generateKillQuests(playerLevel)
    this.generateCollectQuests(playerLevel)
    this.generateExploreQuests(playerLevel)
    this.generateTalkQuests(playerLevel)
  }
  
  private generateKillQuests(playerLevel: number): void {
    const enemies = this.gameRegistry.getKillableEnemies()
    
    enemies.forEach(enemy => {
      const questId = `dynamic_kill_${enemy.id}_${Date.now()}`
      const quantity = Math.floor(Math.random() * 5) + 3 // 3-7 kills
      
      const quest: ActiveQuest = {
        id: questId,
        type: 'dynamic',
        title: `Eliminate ${enemy.name}s`,
        description: `The local area is overrun with ${enemy.name}s. Help clear them out!`,
        questType: 'kill',
        priority: Math.random() > 0.7 ? 'high' : 'medium',
        objectives: [{
          id: `${questId}_obj_1`,
          type: 'kill',
          description: `Kill ${quantity} ${enemy.name}s`,
          targetId: enemy.id,
          targetType: enemy.name,
          quantity,
          currentProgress: 0,
          completed: false
        }],
        rewards: this.generateRewards({
          questType: 'kill',
          priority: Math.random() > 0.7 ? 'high' : 'medium'
        }, playerLevel),
        status: 'available'
      }
      
      // Add cooldown for dynamic quests
      const cooldownHours = 2 + Math.random() * 4 // 2-6 hour cooldown
      quest.cooldownUntil = Date.now() + (cooldownHours * 60 * 60 * 1000)
      
      this.availableQuests.set(questId, quest)
    })
  }
  
  private generateCollectQuests(playerLevel: number): void {
    const items = this.gameRegistry.getCollectibleItems()
    
    items.slice(0, 3).forEach(item => { // Limit to 3 collect quests
      const questId = `dynamic_collect_${item.id}_${Date.now()}`
      const quantity = Math.floor(Math.random() * 8) + 2 // 2-10 items
      
      const quest: ActiveQuest = {
        id: questId,
        type: 'dynamic',
        title: `Gather ${item.name}s`,
        description: `We need ${item.name}s for our supplies. Can you help gather some?`,
        questType: 'collect',
        priority: 'medium',
        objectives: [{
          id: `${questId}_obj_1`,
          type: 'collect',
          description: `Collect ${quantity} ${item.name}s`,
          targetId: item.id,
          targetType: item.name,
          quantity,
          currentProgress: 0,
          completed: false
        }],
        rewards: this.generateRewards({
          questType: 'collect',
          priority: 'medium'
        }, playerLevel),
        status: 'available'
      }
      
      this.availableQuests.set(questId, quest)
    })
  }
  
  private generateExploreQuests(playerLevel: number): void {
    const locations = this.gameRegistry.getExplorableLocations()
    
    locations.slice(0, 2).forEach(location => { // Limit to 2 explore quests
      const questId = `dynamic_explore_${location.id}_${Date.now()}`
      
      const quest: ActiveQuest = {
        id: questId,
        type: 'dynamic',
        title: `Explore ${location.name}`,
        description: `We need someone to scout ${location.name} and report back.`,
        questType: 'explore',
        priority: 'low',
        objectives: [{
          id: `${questId}_obj_1`,
          type: 'explore',
          description: `Visit ${location.name}`,
          targetId: location.id,
          targetType: location.name,
          sceneId: location.sceneId,
          position: location.position,
          quantity: 1,
          currentProgress: 0,
          completed: false
        }],
        rewards: this.generateRewards({
          questType: 'explore',
          priority: 'low'
        }, playerLevel),
        status: 'available'
      }
      
      this.availableQuests.set(questId, quest)
    })
  }
  
  private generateTalkQuests(playerLevel: number): void {
    const npcs = this.gameRegistry.getTalkableNPCs()
    
    npcs.slice(0, 2).forEach(npc => { // Limit to 2 talk quests
      const questId = `dynamic_talk_${npc.id}_${Date.now()}`
      
      const quest: ActiveQuest = {
        id: questId,
        type: 'dynamic',
        title: `Speak with ${npc.name}`,
        description: `${npc.name} has requested to speak with adventurers.`,
        questType: 'talk',
        priority: 'low',
        objectives: [{
          id: `${questId}_obj_1`,
          type: 'talk',
          description: `Talk to ${npc.name}`,
          targetId: npc.id,
          targetType: npc.name,
          quantity: 1,
          currentProgress: 0,
          completed: false
        }],
        rewards: this.generateRewards({
          questType: 'talk',
          priority: 'low'
        }, playerLevel),
        status: 'available'
      }
      
      this.availableQuests.set(questId, quest)
    })
  }
  
  // === Quest Management ===
  
  getAvailableQuests(): ActiveQuest[] {
    const playerStats = this.playerState.getStats()
    const now = Date.now()
    
    return Array.from(this.availableQuests.values()).filter(quest => {
      // Check cooldowns
      if (quest.cooldownUntil && now < quest.cooldownUntil) {
        return false
      }
      
      // Check level requirements
      if (quest.levelRequirement) {
        if (playerStats.level < quest.levelRequirement.min || 
            (quest.levelRequirement.max && playerStats.level > quest.levelRequirement.max)) {
          return false
        }
      }
      
      // Check prerequisite quests
      if (quest.prerequisiteQuests) {
        const hasPrerequisites = quest.prerequisiteQuests.every(questId => 
          this.completedQuests.has(questId)
        )
        if (!hasPrerequisites) {
          return false
        }
      }
      
      return true
    })
  }
  
  getActiveQuests(): ActiveQuest[] {
    return Array.from(this.activeQuests.values())
  }
  
  acceptQuest(questId: string): boolean {
    const quest = this.availableQuests.get(questId)
    if (!quest) return false
    
    // Move from available to active
    quest.status = 'active'
    quest.startTime = Date.now()
    
    this.activeQuests.set(questId, quest)
    this.availableQuests.delete(questId)
    
    // Add to player state
    this.playerState.addActiveQuest(questId)
    
    console.log(`Quest accepted: ${quest.title}`)
    this.notifyQuestUpdate(quest)
    
    return true
  }
  
  abandonQuest(questId: string): boolean {
    const quest = this.activeQuests.get(questId)
    if (!quest) return false
    
    // Move back to available (for repeatable quests)
    quest.status = 'available'
    quest.startTime = undefined
    
    // Reset objectives
    quest.objectives.forEach(obj => {
      obj.currentProgress = 0
      obj.completed = false
    })
    
    this.activeQuests.delete(questId)
    this.availableQuests.set(questId, quest)
    
    // Remove from player state
    this.playerState.removeActiveQuest(questId)
    
    console.log(`Quest abandoned: ${quest.title}`)
    return true
  }
  
  // === Quest Events ===
  
  handleQuestEvent(event: QuestEvent): void {
    this.activeQuests.forEach(quest => {
      quest.objectives.forEach(objective => {
        if (objective.completed) return
        
        if (this.checkObjectiveEvent(objective, event)) {
          objective.currentProgress++
          
          if (objective.currentProgress >= objective.quantity) {
            objective.completed = true
            console.log(`Objective completed: ${objective.description}`)
          }
          
          this.checkQuestCompletion(quest)
          this.notifyQuestUpdate(quest)
        }
      })
    })
  }
  
  private checkObjectiveEvent(objective: QuestObjective, event: QuestEvent): boolean {
    if (objective.type !== event.type) return false
    
    // Check target matching
    if (objective.targetId && objective.targetId !== event.targetId) return false
    if (objective.targetType && objective.targetType !== event.targetType) return false
    
    // Check scene requirements
    if (objective.sceneId && objective.sceneId !== event.sceneId) return false
    
    // Check position requirements (for exploration quests)
    if (objective.position && event.position) {
      const distance = Math.sqrt(
        Math.pow(objective.position.x - event.position.x, 2) +
        Math.pow(objective.position.y - event.position.y, 2)
      )
      const radius = objective.position.radius || 50
      if (distance > radius) return false
    }
    
    // Check conditions
    if (objective.conditions) {
      if (objective.conditions.hasItem && !this.playerState.hasItem(objective.conditions.hasItem)) {
        return false
      }
      if (objective.conditions.questCompleted && !this.completedQuests.has(objective.conditions.questCompleted)) {
        return false
      }
      if (objective.conditions.flagSet && !this.playerState.hasFlag(objective.conditions.flagSet)) {
        return false
      }
      if (objective.conditions.variableEquals) {
        const value = this.playerState.getVariable(objective.conditions.variableEquals.name)
        if (value !== objective.conditions.variableEquals.value) return false
      }
    }
    
    return true
  }
  
  private checkQuestCompletion(quest: ActiveQuest): void {
    const allCompleted = quest.objectives.every(obj => obj.completed)
    
    if (allCompleted && quest.status === 'active') {
      this.completeQuest(quest.id)
    }
  }
  
  private completeQuest(questId: string): void {
    const quest = this.activeQuests.get(questId)
    if (!quest) return
    
    quest.status = 'completed'
    
    // Give rewards
    this.playerState.addExperience(quest.rewards.xp)
    this.playerState.addGold(quest.rewards.gold)
    
    quest.rewards.items.forEach(itemId => {
      this.playerState.addItem(itemId)
    })
    
    // Update quest state
    this.activeQuests.delete(questId)
    this.completedQuests.add(questId)
    this.playerState.completeQuest(questId)
    
    console.log(`Quest completed: ${quest.title}`)
    console.log(`Rewards: ${quest.rewards.xp} XP, ${quest.rewards.gold} gold, ${quest.rewards.items.length} items`)
    
    this.notifyQuestUpdate(quest)
  }
  
  // === NPC Integration ===
  
  handleQuestGiver(npcId: string): ActiveQuest[] {
    return this.getAvailableQuests().filter(quest => quest.questGiver === npcId)
  }
  
  handleQuestCompleter(npcId: string): ActiveQuest[] {
    return this.getActiveQuests().filter(quest => 
      quest.questCompleter === npcId && 
      quest.objectives.every(obj => obj.completed)
    )
  }
  
  // === Scene Integration ===
  
  onSceneChange(sceneId: string): void {
    // Check for location-based objectives
    const playerPos = this.playerState.getPosition()
    
    this.handleQuestEvent({
      type: 'location_reached',
      sceneId: sceneId,
      position: { x: playerPos.x, y: playerPos.y }
    })
  }
  
  checkLocationObjectives(sceneId: string): void {
    const playerPos = this.playerState.getPosition()
    
    this.activeQuests.forEach(quest => {
      quest.objectives.forEach(objective => {
        if (objective.type === 'explore' && 
            objective.sceneId === sceneId && 
            !objective.completed) {
          
          if (objective.position) {
            const distance = Math.sqrt(
              Math.pow(objective.position.x - playerPos.x, 2) +
              Math.pow(objective.position.y - playerPos.y, 2)
            )
            const radius = objective.position.radius || 50
            
            if (distance <= radius) {
              this.handleQuestEvent({
                type: 'location_reached',
                sceneId: sceneId,
                position: playerPos
              })
            }
          } else {
            // Just being in the scene counts
            this.handleQuestEvent({
              type: 'location_reached',
              sceneId: sceneId,
              position: playerPos
            })
          }
        }
      })
    })
  }
  
  // === Game Event Handlers ===
  
  handleEnemyKilled(enemyId: string): void {
    const enemy = this.gameRegistry.getGameObject(enemyId)
    if (enemy) {
      this.handleQuestEvent({
        type: 'enemy_killed',
        targetId: enemyId,
        targetType: enemy.name
      })
    }
  }
  
  handleItemCollected(itemId: string): void {
    const item = this.gameRegistry.getGameObject(itemId)
    if (item) {
      this.handleQuestEvent({
        type: 'item_collected',
        targetId: itemId,
        targetType: item.name
      })
    }
  }
  
  handleNPCTalked(npcId: string): void {
    const npc = this.gameRegistry.getGameObject(npcId)
    if (npc) {
      this.handleQuestEvent({
        type: 'npc_talked',
        targetId: npcId,
        targetType: npc.name
      })
    }
  }
  
  // === Utility Methods ===
  
  private notifyQuestUpdate(quest: ActiveQuest): void {
    const listener = this.questListeners.get(quest.id)
    if (listener) {
      listener(quest)
    }
    
    // Trigger UI update
    this.triggerUIUpdate()
  }
  
  private triggerUIUpdate(): void {
    // This would trigger UI updates for quest log, objective tracking, etc.
    const event = new CustomEvent('questUpdate', {
      detail: {
        activeQuests: this.getActiveQuests(),
        availableQuests: this.getAvailableQuests()
      }
    })
    window.dispatchEvent(event)
  }
  
  // === Data Persistence ===
  
  getSaveData(): any {
    return {
      activeQuests: Array.from(this.activeQuests.entries()),
      completedQuests: Array.from(this.completedQuests),
      questCooldowns: Array.from(this.questCooldowns.entries())
    }
  }
  
  loadFromStorage(): void {
    const stored = localStorage.getItem('questManager')
    if (stored) {
      try {
        const data = JSON.parse(stored)
        this.activeQuests = new Map(data.activeQuests || [])
        this.completedQuests = new Set(data.completedQuests || [])
        this.questCooldowns = new Map(data.questCooldowns || [])
      } catch (e) {
        console.error('Failed to load quest manager:', e)
      }
    }
  }
  
  saveToStorage(): void {
    const data = this.getSaveData()
    localStorage.setItem('questManager', JSON.stringify(data))
  }
}
import { BaseNPCComponent } from '../core/NPCComponent'

export interface QuestObjective {
  id: string
  type: 'kill' | 'collect' | 'interact' | 'deliver' | 'escort' | 'custom'
  description: string
  target?: string // NPC ID, item ID, location, etc.
  quantity: number
  currentProgress: number
  completed: boolean
}

export interface QuestReward {
  type: 'xp' | 'gold' | 'item' | 'reputation'
  value: number
  itemId?: string
  quantity?: number
}

export interface Quest {
  id: string
  name: string
  description: string
  category: 'main' | 'side' | 'daily' | 'repeatable'
  level: number
  
  // Prerequisites
  requiredLevel?: number
  requiredQuests?: string[]
  requiredItems?: Array<{ itemId: string; quantity: number }>
  
  // Objectives and rewards
  objectives: QuestObjective[]
  rewards: QuestReward[]
  
  // Status
  isActive: boolean
  isCompleted: boolean
  canTurnIn: boolean
  
  // Metadata
  giver: string // NPC ID
  turnInTo?: string // NPC ID (defaults to giver)
  timeLimit?: number // milliseconds
  startTime?: number
  expiresAt?: number
}

export class QuestComponent extends BaseNPCComponent {
  readonly type = 'quest'
  
  // Quests this NPC can give
  availableQuests: Quest[] = []
  
  // Active quests from this NPC
  activeQuests: Map<string, Quest> = new Map() // playerId -> quest
  
  // Quest giver settings
  isQuestGiver: boolean = false
  questGiverType: 'always' | 'once' | 'daily' | 'conditional' = 'always'
  questRequirements: string[] = [] // Conditions to show quests
  
  onAttach(npc: any): void {
    // Set up default quest behavior based on NPC type
    if (npc.kind === 'quest_giver' || npc.name.toLowerCase().includes('quest')) {
      this.isQuestGiver = true
    }
  }
  
  // Quest giving
  getAvailableQuestsForPlayer(playerId: string, playerLevel: number, completedQuests: string[]): Quest[] {
    if (!this.isQuestGiver) return []
    
    return this.availableQuests.filter(quest => {
      // Check level requirement
      if (quest.requiredLevel && playerLevel < quest.requiredLevel) return false
      
      // Check prerequisite quests
      if (quest.requiredQuests && 
          !quest.requiredQuests.every(reqId => completedQuests.includes(reqId))) {
        return false
      }
      
      // Check if already completed (for non-repeatable)
      if (quest.category !== 'repeatable' && quest.category !== 'daily' && 
          completedQuests.includes(quest.id)) {
        return false
      }
      
      // Check if already active
      if (this.activeQuests.has(playerId)) return false
      
      return true
    })
  }
  
  giveQuestToPlayer(playerId: string, questId: string): Quest | null {
    const quest = this.availableQuests.find(q => q.id === questId)
    if (!quest) return null
    
    // Create active quest instance
    const activeQuest: Quest = {
      ...quest,
      isActive: true,
      isCompleted: false,
      canTurnIn: false,
      startTime: Date.now(),
      expiresAt: quest.timeLimit ? Date.now() + quest.timeLimit : undefined,
      objectives: quest.objectives.map(obj => ({
        ...obj,
        currentProgress: 0,
        completed: false
      }))
    }
    
    this.activeQuests.set(playerId, activeQuest)
    return activeQuest
  }
  
  // Quest progression
  updateQuestProgress(playerId: string, objectiveId: string, progress: number): boolean {
    const quest = this.activeQuests.get(playerId)
    if (!quest || quest.isCompleted) return false
    
    const objective = quest.objectives.find(obj => obj.id === objectiveId)
    if (!objective || objective.completed) return false
    
    objective.currentProgress = Math.min(objective.currentProgress + progress, objective.quantity)
    objective.completed = objective.currentProgress >= objective.quantity
    
    // Check if all objectives are complete
    quest.canTurnIn = quest.objectives.every(obj => obj.completed)
    
    return true
  }
  
  completeQuest(playerId: string): QuestReward[] {
    const quest = this.activeQuests.get(playerId)
    if (!quest || !quest.canTurnIn) return []
    
    quest.isCompleted = true
    this.activeQuests.delete(playerId)
    
    return [...quest.rewards]
  }
  
  // Quest management
  addQuest(quest: Quest): void {
    const existingIndex = this.availableQuests.findIndex(q => q.id === quest.id)
    if (existingIndex >= 0) {
      this.availableQuests[existingIndex] = quest
    } else {
      this.availableQuests.push(quest)
    }
  }
  
  removeQuest(questId: string): boolean {
    const index = this.availableQuests.findIndex(q => q.id === questId)
    if (index >= 0) {
      this.availableQuests.splice(index, 1)
      return true
    }
    return false
  }
  
  hasActiveQuestForPlayer(playerId: string): boolean {
    return this.activeQuests.has(playerId)
  }
  
  getActiveQuestForPlayer(playerId: string): Quest | null {
    return this.activeQuests.get(playerId) || null
  }
  
  serialize(): any {
    return {
      availableQuests: this.availableQuests,
      isQuestGiver: this.isQuestGiver,
      questGiverType: this.questGiverType,
      questRequirements: this.questRequirements,
      activeQuests: Object.fromEntries(this.activeQuests)
    }
  }
  
  deserialize(data: any): void {
    this.availableQuests = data.availableQuests || []
    this.isQuestGiver = data.isQuestGiver || false
    this.questGiverType = data.questGiverType || 'always'
    this.questRequirements = data.questRequirements || []
    this.activeQuests = new Map(Object.entries(data.activeQuests || {}))
  }
  
  validate(): string[] {
    const errors: string[] = []
    
    // Validate quests
    for (const quest of this.availableQuests) {
      if (!quest.id || !quest.name) {
        errors.push(`Quest ${quest.id} missing required fields`)
      }
      
      if (quest.objectives.length === 0) {
        errors.push(`Quest ${quest.id} has no objectives`)
      }
      
      if (quest.rewards.length === 0) {
        errors.push(`Quest ${quest.id} has no rewards`)
      }
      
      // Validate objectives
      for (const objective of quest.objectives) {
        if (objective.quantity <= 0) {
          errors.push(`Quest ${quest.id} objective ${objective.id} has invalid quantity`)
        }
      }
    }
    
    return errors
  }
}
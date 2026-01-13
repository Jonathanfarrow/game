// Comprehensive Loot System for Game

export type ItemType = 'weapon' | 'armor' | 'consumable' | 'material' | 'quest_item' | 'currency'
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

export interface ItemData {
  id: string
  name: string
  description: string
  type: ItemType
  rarity: ItemRarity
  value: number
  stackable: boolean
  maxStack?: number
  icon?: string
  
  // Combat stats (for weapons/armor)
  stats?: {
    attack?: number
    defense?: number
    health?: number
    speed?: number
    [key: string]: number | undefined
  }
  
  // Consumable effects
  effects?: {
    type: 'heal' | 'buff' | 'debuff' | 'teleport'
    value: number
    duration?: number
  }[]
  
  // Quest item data
  questData?: {
    questIds: string[]
    autoUse: boolean
  }
  
  // Crafting data
  craftingData?: {
    recipe: { itemId: string; quantity: number }[]
    skillRequired?: string
    levelRequired?: number
  }
}

export interface LootDrop {
  itemId: string
  quantity: number
  chance: number // 0-100
  minLevel?: number
  maxLevel?: number
  conditions?: string[]
}

export interface LootTable {
  id: string
  name: string
  description: string
  drops: LootDrop[]
  guaranteedDrops?: LootDrop[]
  maxDrops?: number
  levelScaling?: boolean
}

export class LootSystem {
  private static instance: LootSystem
  private itemDatabase: Map<string, ItemData> = new Map()
  private lootTables: Map<string, LootTable> = new Map()
  
  static getInstance(): LootSystem {
    if (!LootSystem.instance) {
      LootSystem.instance = new LootSystem()
    }
    return LootSystem.instance
  }
  
  constructor() {
    this.initializeDefaultItems()
    this.initializeDefaultLootTables()
  }
  
  // === Item Management ===
  
  registerItem(item: ItemData): void {
    this.itemDatabase.set(item.id, item)
  }
  
  getItem(id: string): ItemData | null {
    return this.itemDatabase.get(id) || null
  }
  
  getAllItems(): ItemData[] {
    return Array.from(this.itemDatabase.values())
  }
  
  getItemsByType(type: ItemType): ItemData[] {
    return this.getAllItems().filter(item => item.type === type)
  }
  
  getItemsByRarity(rarity: ItemRarity): ItemData[] {
    return this.getAllItems().filter(item => item.rarity === rarity)
  }
  
  // === Loot Table Management ===
  
  registerLootTable(table: LootTable): void {
    this.lootTables.set(table.id, table)
  }
  
  getLootTable(id: string): LootTable | null {
    return this.lootTables.get(id) || null
  }
  
  getAllLootTables(): LootTable[] {
    return Array.from(this.lootTables.values())
  }
  
  // === Drop Calculation ===
  
  calculateDrops(lootTableId: string, playerLevel: number = 1, conditions: string[] = []): ItemData[] {
    const table = this.getLootTable(lootTableId)
    if (!table) return []
    
    const droppedItems: ItemData[] = []
    
    // Process guaranteed drops first
    if (table.guaranteedDrops) {
      for (const drop of table.guaranteedDrops) {
        if (this.checkDropConditions(drop, playerLevel, conditions)) {
          const item = this.getItem(drop.itemId)
          if (item) {
            // Add multiple copies based on quantity
            for (let i = 0; i < drop.quantity; i++) {
              droppedItems.push(item)
            }
          }
        }
      }
    }
    
    // Process chance-based drops
    let remainingDrops = table.maxDrops ? table.maxDrops - droppedItems.length : Infinity
    
    for (const drop of table.drops) {
      if (remainingDrops <= 0) break
      
      if (this.checkDropConditions(drop, playerLevel, conditions)) {
        const roll = Math.random() * 100
        if (roll <= drop.chance) {
          const item = this.getItem(drop.itemId)
          if (item) {
            // Add multiple copies based on quantity
            const quantity = table.levelScaling ? 
              this.scaleDrop(drop.quantity, playerLevel) : 
              drop.quantity
              
            for (let i = 0; i < quantity; i++) {
              droppedItems.push(item)
              remainingDrops--
              if (remainingDrops <= 0) break
            }
          }
        }
      }
    }
    
    return droppedItems
  }
  
  private checkDropConditions(drop: LootDrop, playerLevel: number, conditions: string[]): boolean {
    // Level requirements
    if (drop.minLevel && playerLevel < drop.minLevel) return false
    if (drop.maxLevel && playerLevel > drop.maxLevel) return false
    
    // Condition requirements
    if (drop.conditions) {
      return drop.conditions.every(condition => conditions.includes(condition))
    }
    
    return true
  }
  
  private scaleDrop(baseQuantity: number, playerLevel: number): number {
    // Simple scaling: +10% per 10 levels
    const scalingFactor = 1 + (Math.floor(playerLevel / 10) * 0.1)
    return Math.max(1, Math.floor(baseQuantity * scalingFactor))
  }
  
  // === Quest Integration ===
  
  /**
   * Generate quest rewards based on quest difficulty and player level
   */
  generateQuestRewards(questType: string, priority: string, playerLevel: number): ItemData[] {
    const rewards: ItemData[] = []
    
    // Base XP and gold (as currency items)
    const baseXP = this.calculateQuestXP(questType, priority, playerLevel)
    const baseGold = this.calculateQuestGold(questType, priority, playerLevel)
    
    // Add XP currency item
    const xpItem = this.getItem('currency_xp')
    if (xpItem) {
      for (let i = 0; i < baseXP; i++) {
        rewards.push(xpItem)
      }
    }
    
    // Add gold currency item
    const goldItem = this.getItem('currency_gold')
    if (goldItem) {
      for (let i = 0; i < baseGold; i++) {
        rewards.push(goldItem)
      }
    }
    
    // Add random item rewards based on priority
    if (priority === 'high' || priority === 'urgent') {
      const itemRewardTable = this.getLootTable('quest_rewards_high')
      if (itemRewardTable) {
        const items = this.calculateDrops('quest_rewards_high', playerLevel)
        rewards.push(...items)
      }
    } else if (priority === 'medium') {
      const itemRewardTable = this.getLootTable('quest_rewards_medium')
      if (itemRewardTable) {
        const items = this.calculateDrops('quest_rewards_medium', playerLevel)
        rewards.push(...items)
      }
    }
    
    return rewards
  }
  
  private calculateQuestXP(questType: string, priority: string, playerLevel: number): number {
    let baseXP = 50
    
    // Adjust by quest type
    switch (questType) {
      case 'kill': baseXP *= 1.2; break
      case 'collect': baseXP *= 0.8; break
      case 'deliver': baseXP *= 1.0; break
      case 'talk': baseXP *= 0.5; break
      case 'escort': baseXP *= 1.5; break
      case 'explore': baseXP *= 1.1; break
    }
    
    // Adjust by priority
    switch (priority) {
      case 'low': baseXP *= 0.7; break
      case 'medium': baseXP *= 1.0; break
      case 'high': baseXP *= 1.5; break
      case 'urgent': baseXP *= 2.0; break
    }
    
    // Scale with player level
    baseXP = Math.floor(baseXP * (1 + playerLevel * 0.1))
    
    return Math.max(10, baseXP)
  }
  
  private calculateQuestGold(questType: string, priority: string, playerLevel: number): number {
    let baseGold = 25
    
    // Adjust by priority
    switch (priority) {
      case 'low': baseGold *= 0.8; break
      case 'medium': baseGold *= 1.0; break
      case 'high': baseGold *= 1.3; break
      case 'urgent': baseGold *= 1.8; break
    }
    
    // Scale with player level
    baseGold = Math.floor(baseGold * (1 + playerLevel * 0.15))
    
    return Math.max(5, baseGold)
  }
  
  // === Default Data ===
  
  private initializeDefaultItems(): void {
    const defaultItems: ItemData[] = [
      // Currency items
      {
        id: 'currency_gold',
        name: 'Gold Coin',
        description: 'Standard currency used throughout the realm',
        type: 'currency',
        rarity: 'common',
        value: 1,
        stackable: true,
        maxStack: 9999
      },
      {
        id: 'currency_xp',
        name: 'Experience',
        description: 'Experience points for character progression',
        type: 'currency',
        rarity: 'common',
        value: 1,
        stackable: true,
        maxStack: 9999
      },
      
      // Weapons
      {
        id: 'weapon_iron_sword',
        name: 'Iron Sword',
        description: 'A sturdy iron blade suitable for most adventures',
        type: 'weapon',
        rarity: 'common',
        value: 50,
        stackable: false,
        stats: { attack: 15 }
      },
      {
        id: 'weapon_steel_sword',
        name: 'Steel Sword',
        description: 'A refined steel blade with superior balance',
        type: 'weapon',
        rarity: 'uncommon',
        value: 120,
        stackable: false,
        stats: { attack: 25 }
      },
      
      // Armor
      {
        id: 'armor_leather_vest',
        name: 'Leather Vest',
        description: 'Basic leather protection for the torso',
        type: 'armor',
        rarity: 'common',
        value: 30,
        stackable: false,
        stats: { defense: 8 }
      },
      
      // Consumables
      {
        id: 'consumable_health_potion',
        name: 'Health Potion',
        description: 'Restores 50 health points when consumed',
        type: 'consumable',
        rarity: 'common',
        value: 25,
        stackable: true,
        maxStack: 10,
        effects: [{ type: 'heal', value: 50 }]
      },
      
      // Materials
      {
        id: 'material_iron_ore',
        name: 'Iron Ore',
        description: 'Raw iron ore, useful for crafting',
        type: 'material',
        rarity: 'common',
        value: 10,
        stackable: true,
        maxStack: 50
      },
      {
        id: 'material_healing_herb',
        name: 'Healing Herb',
        description: 'A medicinal plant with healing properties',
        type: 'material',
        rarity: 'common',
        value: 5,
        stackable: true,
        maxStack: 20
      },
      
      // Quest Items
      {
        id: 'quest_village_badge',
        name: 'Village Defender Badge',
        description: 'A badge of honor for protecting the village',
        type: 'quest_item',
        rarity: 'rare',
        value: 0,
        stackable: false,
        questData: {
          questIds: ['quest_village_protector'],
          autoUse: false
        }
      }
    ]
    
    defaultItems.forEach(item => this.registerItem(item))
  }
  
  private initializeDefaultLootTables(): void {
    const defaultTables: LootTable[] = [
      // Enemy loot tables
      {
        id: 'goblin_drops',
        name: 'Goblin Loot',
        description: 'Items dropped by goblins',
        drops: [
          { itemId: 'currency_gold', quantity: 5, chance: 80 },
          { itemId: 'material_iron_ore', quantity: 1, chance: 30 },
          { itemId: 'weapon_iron_sword', quantity: 1, chance: 5 }
        ],
        maxDrops: 2,
        levelScaling: true
      },
      
      // Quest reward tables
      {
        id: 'quest_rewards_medium',
        name: 'Medium Quest Rewards',
        description: 'Rewards for medium priority quests',
        drops: [
          { itemId: 'consumable_health_potion', quantity: 2, chance: 60 },
          { itemId: 'weapon_steel_sword', quantity: 1, chance: 15 },
          { itemId: 'armor_leather_vest', quantity: 1, chance: 20 }
        ],
        maxDrops: 1
      },
      
      {
        id: 'quest_rewards_high',
        name: 'High Quest Rewards',
        description: 'Rewards for high priority quests',
        drops: [
          { itemId: 'weapon_steel_sword', quantity: 1, chance: 40 },
          { itemId: 'consumable_health_potion', quantity: 5, chance: 80 },
          { itemId: 'quest_village_badge', quantity: 1, chance: 100 }
        ],
        guaranteedDrops: [
          { itemId: 'currency_gold', quantity: 50, chance: 100 }
        ],
        maxDrops: 2
      }
    ]
    
    defaultTables.forEach(table => this.registerLootTable(table))
  }
  
  // === Data Persistence ===
  
  saveToStorage(): void {
    const data = {
      items: Array.from(this.itemDatabase.entries()),
      lootTables: Array.from(this.lootTables.entries())
    }
    localStorage.setItem('lootSystem', JSON.stringify(data))
  }
  
  loadFromStorage(): void {
    const stored = localStorage.getItem('lootSystem')
    if (stored) {
      try {
        const data = JSON.parse(stored)
        this.itemDatabase = new Map(data.items || [])
        this.lootTables = new Map(data.lootTables || [])
      } catch (e) {
        console.error('Failed to load loot system:', e)
        // Fallback to defaults
        this.initializeDefaultItems()
        this.initializeDefaultLootTables()
      }
    }
  }
}
import type { Stats, Faction, AIType } from '../classes/Stats'
import type { NPCComponent } from '../core/NPCComponent'
import { ComponentRegistry } from '../core/ComponentRegistry'
import { EnhancedNPC } from '../EnhancedNPC'
import type { Scene } from 'phaser'

export interface NPCTemplateData {
  id: string
  name: string
  description: string
  category: 'combat' | 'civilian' | 'merchant' | 'quest' | 'special'
  
  // Base properties
  baseStats: Stats
  faction: Faction
  spriteKey: string
  animationSet: string
  
  // Default components with configuration
  components: Array<{
    type: string
    config: any
  }>
  
  // Spawn settings
  spawnSettings: {
    levelRange: { min: number; max: number }
    biomes: string[]
    density: number // spawns per area
    groupSize: { min: number; max: number }
  }
  
  // Editor metadata
  tags: string[]
  author: string
  version: string
  createdAt: number
  lastModified: number
}

export class NPCTemplate {
  readonly data: NPCTemplateData
  
  constructor(data: Partial<NPCTemplateData>) {
    this.data = {
      id: data.id || `template_${Date.now()}`,
      name: data.name || 'Unnamed Template',
      description: data.description || '',
      category: data.category || 'civilian',
      baseStats: {
        hp: 100,
        attack: 10,
        speed: 60,
        ...data.baseStats
      },
      faction: data.faction || 'neutral',
      spriteKey: data.spriteKey || 'default',
      animationSet: data.animationSet || 'default',
      components: data.components || [],
      spawnSettings: {
        levelRange: { min: 1, max: 10 },
        biomes: ['grassland'],
        density: 0.1,
        groupSize: { min: 1, max: 1 },
        ...data.spawnSettings
      },
      tags: data.tags || [],
      author: data.author || 'Unknown',
      version: data.version || '1.0.0',
      createdAt: data.createdAt || Date.now(),
      lastModified: Date.now()
    }
  }
  
  // Create NPC instance from template
  createNPC(scene: Scene, overrides: Partial<{
    id: string
    name: string
    stats: Partial<Stats>
    spawnAt: { x: number; y: number }
    level: number
  }> = {}): EnhancedNPC {
    const spawnPos = overrides.spawnAt || { x: 0, y: 0 };
    const npc = new EnhancedNPC(scene, spawnPos.x, spawnPos.y, {
      id: overrides.id,
      name: overrides.name || this.generateNPCName(),
      kind: this.data.category,
      spriteKey: this.data.spriteKey,
      stats: {
        ...this.data.baseStats,
        ...overrides.stats
      },
      faction: this.data.faction
    })
    
    // Add components from template
    for (const componentConfig of this.data.components) {
      const component = ComponentRegistry.create(componentConfig.type)
      if (component) {
        // Apply component configuration
        if (component.deserialize && componentConfig.config) {
          component.deserialize(componentConfig.config)
        }
        npc.addComponent(component)
      }
    }
    
    return npc
  }
  
  private generateNPCName(): string {
    // Generate random name based on template category
    const nameLibraries = {
      combat: ['Guard', 'Warrior', 'Scout', 'Soldier', 'Defender'],
      civilian: ['Citizen', 'Villager', 'Resident', 'Local', 'Townsperson'],
      merchant: ['Trader', 'Shopkeeper', 'Vendor', 'Merchant', 'Dealer'],
      quest: ['Guide', 'Elder', 'Messenger', 'Advisor', 'Herald'],
      special: ['Mysterious Figure', 'Wanderer', 'Stranger', 'Enigma', 'Oracle']
    }
    
    const names = nameLibraries[this.data.category] || nameLibraries.civilian
    const baseName = names[Math.floor(Math.random() * names.length)]
    const suffix = Math.floor(Math.random() * 100)
    
    return `${baseName} ${suffix}`
  }
  
  // Template management
  clone(newId?: string): NPCTemplate {
    const clonedData = JSON.parse(JSON.stringify(this.data))
    clonedData.id = newId || `${this.data.id}_copy_${Date.now()}`
    clonedData.name = `${this.data.name} (Copy)`
    clonedData.createdAt = Date.now()
    clonedData.lastModified = Date.now()
    return new NPCTemplate(clonedData)
  }
  
  update(updates: Partial<NPCTemplateData>): void {
    Object.assign(this.data, updates)
    this.data.lastModified = Date.now()
  }
  
  addComponent(type: string, config: any = {}): void {
    this.removeComponent(type) // Only one component per type
    this.data.components.push({ type, config })
    this.data.lastModified = Date.now()
  }
  
  removeComponent(type: string): boolean {
    const index = this.data.components.findIndex(c => c.type === type)
    if (index >= 0) {
      this.data.components.splice(index, 1)
      this.data.lastModified = Date.now()
      return true
    }
    return false
  }
  
  hasComponent(type: string): boolean {
    return this.data.components.some(c => c.type === type)
  }
  
  getComponentConfig(type: string): any | null {
    const component = this.data.components.find(c => c.type === type)
    return component ? component.config : null
  }
  
  // Validation
  validate(): string[] {
    const errors: string[] = []
    
    if (!this.data.name.trim()) {
      errors.push('Template name is required')
    }
    
    if (!this.data.spriteKey.trim()) {
      errors.push('Sprite key is required')
    }
    
    if (this.data.baseStats.hp <= 0) {
      errors.push('HP must be greater than 0')
    }
    
    if (this.data.baseStats.attack < 0) {
      errors.push('Attack cannot be negative')
    }
    
    if (this.data.baseStats.speed <= 0) {
      errors.push('Speed must be greater than 0')
    }
    
    if (this.data.spawnSettings.levelRange.min > this.data.spawnSettings.levelRange.max) {
      errors.push('Invalid level range')
    }
    
    // Validate components
    for (const componentConfig of this.data.components) {
      if (!ComponentRegistry.hasType(componentConfig.type)) {
        errors.push(`Unknown component type: ${componentConfig.type}`)
      }
    }
    
    return errors
  }
  
  // Serialization
  toJSON(): NPCTemplateData {
    return JSON.parse(JSON.stringify(this.data))
  }
  
  static fromJSON(data: NPCTemplateData): NPCTemplate {
    return new NPCTemplate(data)
  }
}

// Template management system
export class NPCTemplateManager {
  private static templates = new Map<string, NPCTemplate>()
  private static categories = new Map<string, NPCTemplate[]>()
  
  static registerTemplate(template: NPCTemplate): void {
    this.templates.set(template.data.id, template)
    
    // Update category index
    if (!this.categories.has(template.data.category)) {
      this.categories.set(template.data.category, [])
    }
    
    const categoryTemplates = this.categories.get(template.data.category)!
    const existingIndex = categoryTemplates.findIndex(t => t.data.id === template.data.id)
    if (existingIndex >= 0) {
      categoryTemplates[existingIndex] = template
    } else {
      categoryTemplates.push(template)
    }
  }
  
  static getTemplate(id: string): NPCTemplate | null {
    return this.templates.get(id) || null
  }
  
  static getAllTemplates(): NPCTemplate[] {
    return Array.from(this.templates.values())
  }
  
  static getTemplatesByCategory(category: string): NPCTemplate[] {
    return this.categories.get(category) || []
  }
  
  static getCategories(): string[] {
    return Array.from(this.categories.keys())
  }
  
  static removeTemplate(id: string): boolean {
    const template = this.templates.get(id)
    if (!template) return false
    
    this.templates.delete(id)
    
    // Remove from category index
    const categoryTemplates = this.categories.get(template.data.category)
    if (categoryTemplates) {
      const index = categoryTemplates.findIndex(t => t.data.id === id)
      if (index >= 0) {
        categoryTemplates.splice(index, 1)
      }
    }
    
    return true
  }
  
  static searchTemplates(query: string): NPCTemplate[] {
    const lowerQuery = query.toLowerCase()
    return this.getAllTemplates().filter(template => 
      template.data.name.toLowerCase().includes(lowerQuery) ||
      template.data.description.toLowerCase().includes(lowerQuery) ||
      template.data.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
    )
  }
  
  static exportTemplates(): NPCTemplateData[] {
    return this.getAllTemplates().map(template => template.toJSON())
  }
  
  static importTemplates(data: NPCTemplateData[]): void {
    for (const templateData of data) {
      const template = NPCTemplate.fromJSON(templateData)
      this.registerTemplate(template)
    }
  }
  
  static clear(): void {
    this.templates.clear()
    this.categories.clear()
  }
}
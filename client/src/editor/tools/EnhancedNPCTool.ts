import { Tool } from './Tool'
import { SpawnModel } from '../model/SpawnModel'
import { NPCTemplateManager, createBasicNPC } from '../../game/npc'
import type { EnhancedNPC } from '../../game/npc'

export class EnhancedNPCTool implements Tool {
  private selectedTemplate: string | null = null
  private npcs: Map<string, EnhancedNPC> = new Map()

  constructor(private spawns: SpawnModel) {}

  setSelectedTemplate(templateId: string): void {
    this.selectedTemplate = templateId
  }

  onPointerDown(tileX: number, tileY: number): void {
    if (this.selectedTemplate) {
      this.spawnNPCFromTemplate(tileX, tileY, this.selectedTemplate)
    } else {
      // Create a basic NPC if no template selected
      this.spawnBasicNPC(tileX, tileY)
    }
  }

  onPointerMove(tileX: number, tileY: number): void {
    // No dragging for NPCs
  }

  onPointerUp(): void {
    // Nothing to do
  }

  private spawnNPCFromTemplate(tileX: number, tileY: number, templateId: string): void {
    const template = NPCTemplateManager.getTemplate(templateId)
    if (!template) {
      console.warn(`Template ${templateId} not found`)
      return
    }

    const mockScene = {} as any;
    const npc = template.createNPC(mockScene, {
      spawnAt: { x: tileX * 64 + 32, y: tileY * 64 + 32 }
    })

    this.addNPCToMap(npc, tileX, tileY)
  }

  private spawnBasicNPC(tileX: number, tileY: number): void {
    // Create basic warrior NPC
    const npc = createBasicNPC('Guard', 'guard')
    npc.setPosition(tileX * 64 + 32, tileY * 64 + 32)

    this.addNPCToMap(npc, tileX, tileY)
  }

  private addNPCToMap(npc: EnhancedNPC, tileX: number, tileY: number): void {
    // Store the NPC instance
    this.npcs.set(npc.id, npc)

    // Add to spawn model for editor persistence
    this.spawns.addNpc({
      id: npc.id,
      x: tileX,
      y: tileY,
      kind: npc.kind,
      spriteKey: npc.visual.spriteKey,
      stats: {
        hp: npc.stats.hp,
        attack: npc.stats.attack,
        speed: npc.stats.speed
      },
      aiType: 'idle', // Default AI
      faction: npc.faction,
      lootTable: '' // Default empty loot table
    })
    
    // Store additional editor data separately if needed
    // components: this.serializeNPCComponents(npc),
    // templateId: this.selectedTemplate || undefined

    // Notify the editor that spawns changed
    window.dispatchEvent(new CustomEvent('editor:spawnsChanged'))
    
    console.log(`Spawned NPC: ${npc.name} at (${tileX}, ${tileY})`)
  }

  private serializeNPCComponents(npc: EnhancedNPC): any {
    const components = npc.getAllComponents()
    const serialized: any = {}
    
    for (const component of components) {
      serialized[component.type] = component.serialize()
    }
    
    return serialized
  }

  // Get NPC by ID for editing
  getNPC(id: string): EnhancedNPC | null {
    return this.npcs.get(id) || null
  }

  // Update NPC and sync with spawn model
  updateNPC(id: string, updates: Partial<any>): void {
    const npc = this.npcs.get(id)
    if (!npc) return

    // Update NPC properties
    if (updates.name) npc.name = updates.name
    if (updates.kind) npc.kind = updates.kind
    if (updates.faction) npc.faction = updates.faction
    if (updates.stats) {
      Object.assign(npc.stats, updates.stats)
    }
    if (updates.spriteKey) npc.setSpriteKey(updates.spriteKey)

    // Update spawn model to match
    const spawnNpc = this.spawns.npcSpawns.find(n => n.id === id)
    if (spawnNpc) {
      Object.assign(spawnNpc, updates)
      if (updates.stats) {
        Object.assign(spawnNpc.stats, updates.stats)
      }
    }

    window.dispatchEvent(new CustomEvent('editor:spawnsChanged'))
  }

  // Remove NPC
  removeNPC(id: string): void {
    this.npcs.delete(id)
    this.spawns.removeNpc(id)
    window.dispatchEvent(new CustomEvent('editor:spawnsChanged'))
  }

  // Load NPCs from spawn model (when loading a map)
  loadNPCs(spawnData: any[]): void {
    this.npcs.clear()
    
    for (const spawn of spawnData) {
      let npc: EnhancedNPC
      
      // Create basic NPC from spawn data
      const mockScene = {} as any;
      npc = createBasicNPC(spawn.kind, spawn.kind, mockScene)
      npc.setPosition(spawn.x * 64 + 32, spawn.y * 64 + 32)

      // Apply saved properties
      if (spawn.stats) Object.assign(npc.stats, spawn.stats)
      if (spawn.faction) npc.faction = spawn.faction
      if (spawn.spriteKey) npc.setSpriteKey(spawn.spriteKey)
      
      // Load components if saved
      if (spawn.components) {
        this.loadNPCComponents(npc, spawn.components)
      }

      this.npcs.set(npc.id, npc)
    }
  }

  private loadNPCComponents(npc: EnhancedNPC, componentData: any): void {
    // Remove existing components
    const existingComponents = npc.getAllComponents()
    for (const component of existingComponents) {
      npc.removeComponentsByType(component.type)
    }

    // Load saved components
    for (const [type, data] of Object.entries(componentData)) {
      const component = (window as any).ComponentRegistry?.create(type)
      if (component && data) {
        component.deserialize(data)
        npc.addComponent(component)
      }
    }
  }

  // Get all NPCs for game runtime
  getAllNPCs(): EnhancedNPC[] {
    return Array.from(this.npcs.values())
  }

  // Export NPCs for save/load
  exportNPCs(): any[] {
    return Array.from(this.npcs.values()).map(npc => ({
      id: npc.id,
      name: npc.name,
      kind: npc.kind,
      x: Math.floor(npc.transform.x / 64),
      y: Math.floor(npc.transform.y / 64),
      stats: { ...npc.stats },
      faction: npc.faction,
      spriteKey: npc.visual.spriteKey,
      components: this.serializeNPCComponents(npc),
      templateId: this.selectedTemplate
    }))
  }
}
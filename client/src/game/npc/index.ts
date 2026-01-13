// Core NPC system exports
export { EnhancedNPC } from './EnhancedNPC'
export type { NPCTransform, NPCVisual } from './EnhancedNPC'

// Component system
export { ComponentRegistry, ComponentManager } from './core/ComponentRegistry'
export { BaseNPCComponent } from './core/NPCComponent'
export type { NPCComponent } from './core/NPCComponent'

// Components
export { BehaviorComponent } from './components/BehaviorComponent'
export type { BehaviorState, BehaviorConfig, BehaviorTransition } from './components/BehaviorComponent'

export { DialogComponent } from './components/DialogComponent'
export type { DialogOption, DialogAction, DialogNode } from './components/DialogComponent'

export { InventoryComponent } from './components/InventoryComponent'
export type { Item, InventorySlot, LootTable, LootDrop } from './components/InventoryComponent'

export { QuestComponent } from './components/QuestComponent'
export type { Quest, QuestObjective, QuestReward } from './components/QuestComponent'

// Template system
export { NPCTemplate, NPCTemplateManager } from './templates/NPCTemplate'
export type { NPCTemplateData } from './templates/NPCTemplate'

// Management system
export { NPCManager } from './managers/NPCManager'
export type { SpawnZone, NPCSpawnPoint } from './managers/NPCManager'

// Stats and types
export type { Stats, Faction, AIType } from './classes/Stats'

// Initialize component registry
import { ComponentRegistry } from './core/ComponentRegistry'
import { BehaviorComponent } from './components/BehaviorComponent'
import { DialogComponent } from './components/DialogComponent'
import { InventoryComponent } from './components/InventoryComponent'
import { QuestComponent } from './components/QuestComponent'

// Register all components
ComponentRegistry.register('behavior', BehaviorComponent)
ComponentRegistry.register('dialog', DialogComponent)
ComponentRegistry.register('inventory', InventoryComponent)
ComponentRegistry.register('quest', QuestComponent)

// Import EnhancedNPC for the utility function
import { EnhancedNPC } from './EnhancedNPC'
import type { Scene } from 'phaser'

// Utility function to create default NPCs
export function createBasicNPC(name: string, kind: string = 'civilian', scene?: Scene, x: number = 0, y: number = 0): EnhancedNPC {
  // Create a mock scene if none provided
  const mockScene = scene || {} as Scene;
  const npc = new EnhancedNPC(mockScene, x, y, { name, kind })
  
  // Add basic components based on kind
  switch (kind) {
    case 'merchant':
      npc.addComponent(ComponentRegistry.create('inventory', 30)!)
      npc.addComponent(ComponentRegistry.create('dialog')!)
      break
    case 'guard':
      npc.addComponent(ComponentRegistry.create('behavior')!)
      break
    case 'quest_giver':
      npc.addComponent(ComponentRegistry.create('quest')!)
      npc.addComponent(ComponentRegistry.create('dialog')!)
      break
    case 'civilian':
    default:
      npc.addComponent(ComponentRegistry.create('dialog')!)
      break
  }
  
  return npc
}
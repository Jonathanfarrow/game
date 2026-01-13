// Base interface for all NPC components
export interface NPCComponent {
  readonly type: string
  readonly id: string
  enabled: boolean
  
  // Lifecycle methods
  onAttach?(npc: any): void
  onDetach?(npc: any): void
  update?(npc: any, deltaTime: number): void
  
  // Serialization
  serialize(): any
  deserialize(data: any): void
  
  // Validation
  validate?(): string[] // Returns array of error messages
}

// Base abstract class for components
export abstract class BaseNPCComponent implements NPCComponent {
  abstract readonly type: string
  readonly id: string
  enabled: boolean = true
  
  constructor(id?: string) {
    this.id = id || `${this.type}_${Date.now()}_${Math.random().toString(36).slice(2)}`
  }
  
  abstract serialize(): any
  abstract deserialize(data: any): void
  
  validate(): string[] {
    return []
  }
}
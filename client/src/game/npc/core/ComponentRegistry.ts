import type { NPCComponent } from './NPCComponent'

// Registry for component types
export class ComponentRegistry {
  private static componentTypes = new Map<string, new (...args: any[]) => NPCComponent>()
  
  static register<T extends NPCComponent>(type: string, componentClass: new (...args: any[]) => T) {
    this.componentTypes.set(type, componentClass)
  }
  
  static create(type: string, ...args: any[]): NPCComponent | null {
    const ComponentClass = this.componentTypes.get(type)
    if (!ComponentClass) {
      console.warn(`Unknown component type: ${type}`)
      return null
    }
    return new ComponentClass(...args)
  }
  
  static getAvailableTypes(): string[] {
    return Array.from(this.componentTypes.keys())
  }
  
  static hasType(type: string): boolean {
    return this.componentTypes.has(type)
  }
}

// Component manager for NPCs
export class ComponentManager {
  private components = new Map<string, NPCComponent>()
  private componentsByType = new Map<string, NPCComponent[]>()
  
  addComponent(component: NPCComponent): void {
    // Remove existing component of same type (single instance per type)
    this.removeComponentsByType(component.type)
    
    this.components.set(component.id, component)
    
    if (!this.componentsByType.has(component.type)) {
      this.componentsByType.set(component.type, [])
    }
    this.componentsByType.get(component.type)!.push(component)
  }
  
  removeComponent(id: string): boolean {
    const component = this.components.get(id)
    if (!component) return false
    
    this.components.delete(id)
    
    const typeComponents = this.componentsByType.get(component.type)
    if (typeComponents) {
      const index = typeComponents.findIndex(c => c.id === id)
      if (index >= 0) {
        typeComponents.splice(index, 1)
      }
    }
    
    return true
  }
  
  removeComponentsByType(type: string): void {
    const components = this.componentsByType.get(type) || []
    for (const component of components) {
      this.components.delete(component.id)
    }
    this.componentsByType.set(type, [])
  }
  
  getComponent<T extends NPCComponent>(type: string): T | null {
    const components = this.componentsByType.get(type)
    return (components && components[0]) as T || null
  }
  
  getAllComponents(): NPCComponent[] {
    return Array.from(this.components.values())
  }
  
  hasComponent(type: string): boolean {
    return this.componentsByType.has(type) && this.componentsByType.get(type)!.length > 0
  }
  
  update(npc: any, deltaTime: number): void {
    for (const component of this.components.values()) {
      if (component.enabled && component.update) {
        component.update(npc, deltaTime)
      }
    }
  }
  
  serialize(): any {
    const data: any = {}
    for (const component of this.components.values()) {
      data[component.type] = {
        id: component.id,
        enabled: component.enabled,
        data: component.serialize()
      }
    }
    return data
  }
  
  deserialize(data: any): void {
    this.clear()
    
    for (const [type, componentData] of Object.entries(data as Record<string, any>)) {
      const component = ComponentRegistry.create(type)
      if (component) {
        component.enabled = componentData.enabled
        component.deserialize(componentData.data)
        this.addComponent(component)
      }
    }
  }
  
  clear(): void {
    this.components.clear()
    this.componentsByType.clear()
  }
}
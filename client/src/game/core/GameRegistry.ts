// Game Object Registry - Central system for referencing game objects in quests

export interface GameObjectRef {
  id: string
  type: 'npc' | 'item' | 'enemy' | 'location' | 'scene'
  name: string
  description: string
  sceneId?: string
  position?: { x: number; y: number }
  metadata?: Record<string, any>
}

export interface SceneRef {
  id: string
  name: string
  filePath: string
  connections: SceneConnection[]
  npcs: string[]
  enemies: string[]
  items: string[]
  locations: string[]
}

export interface SceneConnection {
  targetSceneId: string
  triggerType: 'door' | 'portal' | 'area' | 'item_use'
  triggerPosition: { x: number; y: number }
  targetPosition: { x: number; y: number }
  requirements?: {
    questIds?: string[]
    itemIds?: string[]
    level?: number
  }
}

/**
 * Central registry for all game objects that can be referenced in quests
 */
export class GameRegistry {
  private static instance: GameRegistry
  private gameObjects: Map<string, GameObjectRef> = new Map()
  private scenes: Map<string, SceneRef> = new Map()
  private currentScene: string | null = null
  
  static getInstance(): GameRegistry {
    if (!GameRegistry.instance) {
      GameRegistry.instance = new GameRegistry()
    }
    return GameRegistry.instance
  }
  
  // === Game Object Management ===
  
  registerGameObject(object: GameObjectRef): void {
    this.gameObjects.set(object.id, object)
  }
  
  getGameObject(id: string): GameObjectRef | null {
    return this.gameObjects.get(id) || null
  }
  
  getGameObjectsByType(type: GameObjectRef['type']): GameObjectRef[] {
    return Array.from(this.gameObjects.values()).filter(obj => obj.type === type)
  }
  
  getGameObjectsInScene(sceneId: string): GameObjectRef[] {
    return Array.from(this.gameObjects.values()).filter(obj => obj.sceneId === sceneId)
  }
  
  // === Scene Management ===
  
  registerScene(scene: SceneRef): void {
    this.scenes.set(scene.id, scene)
  }
  
  getScene(id: string): SceneRef | null {
    return this.scenes.get(id) || null
  }
  
  getAllScenes(): SceneRef[] {
    return Array.from(this.scenes.values())
  }
  
  setCurrentScene(sceneId: string): void {
    this.currentScene = sceneId
  }
  
  getCurrentScene(): SceneRef | null {
    if (!this.currentScene) return null
    return this.getScene(this.currentScene)
  }
  
  // === Quest Helper Methods ===
  
  /**
   * Get NPCs that can be talked to (for "talk to NPC" quests)
   */
  getTalkableNPCs(): GameObjectRef[] {
    return this.getGameObjectsByType('npc').filter(npc => 
      npc.metadata?.canTalk !== false
    )
  }
  
  /**
   * Get enemies that can be killed (for "kill enemy" quests)
   */
  getKillableEnemies(): GameObjectRef[] {
    return this.getGameObjectsByType('enemy')
  }
  
  /**
   * Get items that can be collected (for "collect item" quests)
   */
  getCollectibleItems(): GameObjectRef[] {
    return this.getGameObjectsByType('item').filter(item =>
      item.metadata?.collectible !== false
    )
  }
  
  /**
   * Get locations that can be explored (for "explore area" quests)
   */
  getExplorableLocations(): GameObjectRef[] {
    return this.getGameObjectsByType('location').filter(loc =>
      loc.metadata?.explorable !== false
    )
  }
  
  // === Scene Transition Helpers ===
  
  /**
   * Check if player can transition to target scene
   */
  canTransitionToScene(targetSceneId: string, playerState: any): boolean {
    const currentScene = this.getCurrentScene()
    if (!currentScene) return false
    
    const connection = currentScene.connections.find(conn => 
      conn.targetSceneId === targetSceneId
    )
    
    if (!connection || !connection.requirements) return true
    
    // Check quest requirements
    if (connection.requirements.questIds) {
      const hasRequiredQuests = connection.requirements.questIds.every(questId =>
        playerState.completedQuests?.includes(questId)
      )
      if (!hasRequiredQuests) return false
    }
    
    // Check item requirements
    if (connection.requirements.itemIds) {
      const hasRequiredItems = connection.requirements.itemIds.every(itemId =>
        playerState.inventory?.hasItem(itemId)
      )
      if (!hasRequiredItems) return false
    }
    
    // Check level requirements
    if (connection.requirements.level && playerState.level < connection.requirements.level) {
      return false
    }
    
    return true
  }
  
  // === Data Persistence ===
  
  saveToStorage(): void {
    const data = {
      gameObjects: Array.from(this.gameObjects.entries()),
      scenes: Array.from(this.scenes.entries()),
      currentScene: this.currentScene
    }
    localStorage.setItem('gameRegistry', JSON.stringify(data))
  }
  
  loadFromStorage(): void {
    const stored = localStorage.getItem('gameRegistry')
    if (stored) {
      try {
        const data = JSON.parse(stored)
        this.gameObjects = new Map(data.gameObjects || [])
        this.scenes = new Map(data.scenes || [])
        this.currentScene = data.currentScene || null
      } catch (e) {
        console.error('Failed to load game registry:', e)
      }
    }
  }
  
  // === Editor Integration ===
  
  /**
   * Called when editor saves a tilemap with NPCs/enemies
   */
  registerFromTilemap(sceneId: string, tilemapData: any): void {
    const scene: SceneRef = {
      id: sceneId,
      name: tilemapData.name || sceneId,
      filePath: tilemapData.filePath,
      connections: tilemapData.connections || [],
      npcs: [],
      enemies: [],
      items: [],
      locations: []
    }
    
    // Register NPCs from the tilemap
    if (tilemapData.npcs) {
      tilemapData.npcs.forEach((npc: any) => {
        const npcRef: GameObjectRef = {
          id: npc.id,
          type: 'npc',
          name: npc.kind,
          description: `NPC of type ${npc.kind}`,
          sceneId: sceneId,
          position: { x: npc.x, y: npc.y },
          metadata: {
            spriteKey: npc.spriteKey,
            canTalk: true,
            questGiver: npc.questGiver,
            questCompleter: npc.questCompleter
          }
        }
        this.registerGameObject(npcRef)
        scene.npcs.push(npc.id)
      })
    }
    
    // Register enemies from the tilemap
    if (tilemapData.enemies) {
      tilemapData.enemies.forEach((enemy: any) => {
        const enemyRef: GameObjectRef = {
          id: enemy.id,
          type: 'enemy',
          name: enemy.type,
          description: `Enemy of type ${enemy.type}`,
          sceneId: sceneId,
          position: { x: enemy.x, y: enemy.y },
          metadata: {
            spriteKey: enemy.spriteKey,
            level: enemy.level,
            lootTable: enemy.lootTable
          }
        }
        this.registerGameObject(enemyRef)
        scene.enemies.push(enemy.id)
      })
    }
    
    this.registerScene(scene)
  }
}
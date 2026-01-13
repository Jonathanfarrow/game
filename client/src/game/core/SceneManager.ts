// Scene Management System for handling game area transitions and state persistence

import Phaser from 'phaser'
import { GameRegistry, SceneRef } from './GameRegistry'
import { QuestManager } from '../quest/QuestManager'
import { PlayerState } from './PlayerState'

export interface SceneTransition {
  from: string
  to: string
  transitionType: 'fade' | 'slide' | 'instant' | 'portal'
  duration: number
  playerPosition?: { x: number; y: number }
}

export interface SaveData {
  playerState: any
  currentScene: string
  questProgress: any
  gameRegistry: any
  lootSystem: any
  timestamp: number
}

export class SceneManager {
  private static instance: SceneManager
  private game: Phaser.Game | null = null
  private currentScene: Phaser.Scene | null = null
  private gameRegistry: GameRegistry
  private questManager: QuestManager | null = null
  private playerState: PlayerState | null = null
  private isTransitioning = false
  private saveData: SaveData | null = null
  
  static getInstance(): SceneManager {
    if (!SceneManager.instance) {
      SceneManager.instance = new SceneManager()
    }
    return SceneManager.instance
  }
  
  constructor() {
    this.gameRegistry = GameRegistry.getInstance()
  }
  
  // === Initialization ===
  
  initialize(game: Phaser.Game): void {
    this.game = game
    this.setupSceneListeners()
    this.loadGameState()
  }
  
  setQuestManager(questManager: QuestManager): void {
    this.questManager = questManager
  }
  
  setPlayerState(playerState: PlayerState): void {
    this.playerState = playerState
  }
  
  private setupSceneListeners(): void {
    if (!this.game) return
    
    // Listen for scene creation
    this.game.events.on('scene-awake', (scene: Phaser.Scene) => {
      this.onSceneAwake(scene)
    })
    
    // Listen for scene shutdown
    this.game.events.on('scene-shutdown', (scene: Phaser.Scene) => {
      this.onSceneShutdown(scene)
    })
  }
  
  private onSceneAwake(scene: Phaser.Scene): void {
    this.currentScene = scene
    console.log(`Scene awakened: ${scene.scene.key}`)
    
    // Update game registry
    this.gameRegistry.setCurrentScene(scene.scene.key)
    
    // Initialize scene-specific systems
    this.initializeSceneSystems(scene)
  }
  
  private onSceneShutdown(scene: Phaser.Scene): void {
    console.log(`Scene shutdown: ${scene.scene.key}`)
    
    // Clean up scene-specific data
    this.cleanupSceneSystems(scene)
  }
  
  private initializeSceneSystems(scene: Phaser.Scene): void {
    // Set up interaction zones for scene transitions
    this.setupTransitionZones(scene)
    
    // Initialize NPCs and their interactions
    this.initializeSceneNPCs(scene)
    
    // Initialize enemy spawns and loot
    this.initializeSceneEnemies(scene)
    
    // Update quest objective tracking
    this.updateQuestTracking(scene)
  }
  
  private cleanupSceneSystems(scene: Phaser.Scene): void {
    // Save any scene-specific progress
    this.saveSceneProgress(scene)
    
    // Clean up event listeners
    scene.events.removeAllListeners()
  }
  
  // === Scene Transitions ===
  
  /**
   * Transition to a new scene with specified parameters
   */
  async transitionToScene(
    targetSceneId: string, 
    playerPosition?: { x: number; y: number },
    transitionType: SceneTransition['transitionType'] = 'fade'
  ): Promise<void> {
    if (this.isTransitioning) {
      console.warn('Scene transition already in progress')
      return
    }
    
    if (!this.game || !this.currentScene) {
      console.error('Scene manager not properly initialized')
      return
    }
    
    // Check if transition is allowed
    if (!this.canTransitionToScene(targetSceneId)) {
      console.warn(`Cannot transition to scene: ${targetSceneId}`)
      this.showTransitionBlockedMessage(targetSceneId)
      return
    }
    
    this.isTransitioning = true
    
    try {
      // Save current state
      this.saveGameState()
      
      // Perform transition based on type
      await this.performTransition(targetSceneId, transitionType, playerPosition)
      
    } catch (error) {
      console.error('Scene transition failed:', error)
    } finally {
      this.isTransitioning = false
    }
  }
  
  private canTransitionToScene(targetSceneId: string): boolean {
    if (!this.playerState) return true
    
    return this.gameRegistry.canTransitionToScene(targetSceneId, this.playerState.getState())
  }
  
  private showTransitionBlockedMessage(targetSceneId: string): void {
    const scene = this.gameRegistry.getScene(targetSceneId)
    const sceneName = scene?.name || targetSceneId
    
    // Show UI message to player about requirements
    if (this.currentScene) {
      this.showMessage(`Cannot access ${sceneName}. Check quest requirements.`)
    }
  }
  
  private async performTransition(
    targetSceneId: string, 
    transitionType: SceneTransition['transitionType'],
    playerPosition?: { x: number; y: number }
  ): Promise<void> {
    if (!this.game || !this.currentScene) return
    
    const currentSceneKey = this.currentScene.scene.key
    
    switch (transitionType) {
      case 'fade':
        await this.fadeTransition(currentSceneKey, targetSceneId, playerPosition)
        break
        
      case 'slide':
        await this.slideTransition(currentSceneKey, targetSceneId, playerPosition)
        break
        
      case 'portal':
        await this.portalTransition(currentSceneKey, targetSceneId, playerPosition)
        break
        
      case 'instant':
      default:
        await this.instantTransition(currentSceneKey, targetSceneId, playerPosition)
        break
    }
  }
  
  private async fadeTransition(from: string, to: string, playerPosition?: { x: number; y: number }): Promise<void> {
    return new Promise((resolve) => {
      if (!this.currentScene) return resolve()
      
      // Fade out current scene
      this.currentScene.cameras.main.fadeOut(500, 0, 0, 0)
      
      this.currentScene.cameras.main.once('camerafadeoutcomplete', () => {
        // Switch scene
        this.game?.scene.switch(from, to)
        
        // Set player position if provided
        if (playerPosition && this.playerState) {
          this.playerState.setPosition(playerPosition.x, playerPosition.y)
        }
        
        // Fade in new scene
        setTimeout(() => {
          const newScene = this.game?.scene.getScene(to)
          if (newScene) {
            newScene.cameras.main.fadeIn(500, 0, 0, 0)
          }
          resolve()
        }, 100)
      })
    })
  }
  
  private async slideTransition(from: string, to: string, playerPosition?: { x: number; y: number }): Promise<void> {
    // Implementation for sliding transition
    return this.instantTransition(from, to, playerPosition)
  }
  
  private async portalTransition(from: string, to: string, playerPosition?: { x: number; y: number }): Promise<void> {
    // Implementation for portal effect transition
    return this.instantTransition(from, to, playerPosition)
  }
  
  private async instantTransition(from: string, to: string, playerPosition?: { x: number; y: number }): Promise<void> {
    return new Promise((resolve) => {
      this.game?.scene.switch(from, to)
      
      if (playerPosition && this.playerState) {
        this.playerState.setPosition(playerPosition.x, playerPosition.y)
      }
      
      setTimeout(() => resolve(), 50)
    })
  }
  
  // === Scene Setup ===
  
  private setupTransitionZones(scene: Phaser.Scene): void {
    const sceneRef = this.gameRegistry.getScene(scene.scene.key)
    if (!sceneRef || !sceneRef.connections) return
    
    sceneRef.connections.forEach(connection => {
      this.createTransitionZone(scene, connection)
    })
  }
  
  private createTransitionZone(scene: Phaser.Scene, connection: any): void {
    // Create invisible trigger zone
    const zone = scene.add.zone(
      connection.triggerPosition.x,
      connection.triggerPosition.y,
      32, 32 // Standard tile size
    )
    
    zone.setInteractive()
    
    zone.on('pointerdown', () => {
      this.transitionToScene(
        connection.targetSceneId,
        connection.targetPosition,
        connection.transitionType || 'fade'
      )
    })
    
    // Add visual indicator if needed (for doors, portals, etc.)
    if (connection.triggerType === 'door' || connection.triggerType === 'portal') {
      this.addTransitionVisual(scene, connection)
    }
  }
  
  private addTransitionVisual(scene: Phaser.Scene, connection: any): void {
    // Add visual effect or sprite to indicate transition point
    const visual = scene.add.sprite(
      connection.triggerPosition.x,
      connection.triggerPosition.y,
      connection.triggerType === 'portal' ? 'portal_sprite' : 'door_sprite'
    )
    
    if (connection.triggerType === 'portal') {
      // Add portal animation
      visual.play('portal_idle')
    }
  }
  
  // === NPC and Enemy Initialization ===
  
  private initializeSceneNPCs(scene: Phaser.Scene): void {
    const npcs = this.gameRegistry.getGameObjectsInScene(scene.scene.key)
      .filter(obj => obj.type === 'npc')
    
    npcs.forEach(npc => {
      this.createSceneNPC(scene, npc)
    })
  }
  
  private initializeSceneEnemies(scene: Phaser.Scene): void {
    const enemies = this.gameRegistry.getGameObjectsInScene(scene.scene.key)
      .filter(obj => obj.type === 'enemy')
    
    enemies.forEach(enemy => {
      this.createSceneEnemy(scene, enemy)
    })
  }
  
  private createSceneNPC(scene: Phaser.Scene, npcRef: any): void {
    // Create NPC sprite and setup interactions
    const npc = scene.add.sprite(npcRef.position.x, npcRef.position.y, npcRef.metadata.spriteKey)
    
    npc.setData('npcId', npcRef.id)
    npc.setData('npcRef', npcRef)
    
    // Make interactive
    npc.setInteractive()
    npc.on('pointerdown', () => {
      this.handleNPCInteraction(npcRef)
    })
  }
  
  private createSceneEnemy(scene: Phaser.Scene, enemyRef: any): void {
    // Create enemy sprite and setup behavior
    const enemy = scene.add.sprite(enemyRef.position.x, enemyRef.position.y, enemyRef.metadata.spriteKey)
    
    enemy.setData('enemyId', enemyRef.id)
    enemy.setData('enemyRef', enemyRef)
    
    // Setup enemy AI and combat
    this.setupEnemyBehavior(enemy, enemyRef)
  }
  
  // === NPC and Enemy Interactions ===
  
  private handleNPCInteraction(npcRef: any): void {
    if (!this.questManager) return
    
    // Check for quest interactions
    if (npcRef.metadata.questGiver) {
      this.questManager.handleQuestGiver(npcRef.id)
    }
    
    if (npcRef.metadata.questCompleter) {
      this.questManager.handleQuestCompleter(npcRef.id)
    }
    
    // Handle dialogue
    this.startDialogue(npcRef)
  }
  
  private startDialogue(npcRef: any): void {
    // Implementation for NPC dialogue system
    console.log(`Starting dialogue with ${npcRef.name}`)
    // This would open the dialogue UI and handle conversation flow
  }
  
  private setupEnemyBehavior(enemy: Phaser.GameObjects.Sprite, enemyRef: any): void {
    // Basic enemy AI - can be expanded
    enemy.setInteractive()
    enemy.on('pointerdown', () => {
      this.handleCombat(enemy, enemyRef)
    })
  }
  
  private handleCombat(enemy: Phaser.GameObjects.Sprite, enemyRef: any): void {
    // Simple combat resolution
    console.log(`Fighting ${enemyRef.name}`)
    
    // Simulate combat outcome
    const victory = Math.random() > 0.3 // 70% win rate
    
    if (victory) {
      this.handleEnemyDefeat(enemy, enemyRef)
    } else {
      this.handleCombatDefeat()
    }
  }
  
  private handleEnemyDefeat(enemy: Phaser.GameObjects.Sprite, enemyRef: any): void {
    // Handle loot drops
    if (enemyRef.metadata.lootTable) {
      this.handleLootDrop(enemyRef.metadata.lootTable, enemyRef.position)
    }
    
    // Update quest objectives
    if (this.questManager) {
      this.questManager.handleEnemyKilled(enemyRef.id)
    }
    
    // Remove enemy from scene
    enemy.destroy()
  }
  
  private handleLootDrop(lootTableId: string, position: { x: number; y: number }): void {
    // Implementation for loot drops
    console.log(`Loot dropped at ${position.x}, ${position.y}`)
    // This would create loot items in the world
  }
  
  private handleCombatDefeat(): void {
    // Handle player defeat
    console.log('Player defeated!')
    // This would handle respawn, penalties, etc.
  }
  
  // === Quest Integration ===
  
  private updateQuestTracking(scene: Phaser.Scene): void {
    if (!this.questManager) return
    
    // Notify quest manager of scene change
    this.questManager.onSceneChange(scene.scene.key)
    
    // Check for location-based quest objectives
    this.questManager.checkLocationObjectives(scene.scene.key)
  }
  
  // === State Management ===
  
  saveGameState(): void {
    const saveData: SaveData = {
      playerState: this.playerState?.getState() || {},
      currentScene: this.gameRegistry.getCurrentScene()?.id || '',
      questProgress: this.questManager?.getSaveData() || {},
      gameRegistry: {}, // GameRegistry will save itself
      lootSystem: {}, // LootSystem will save itself
      timestamp: Date.now()
    }
    
    this.saveData = saveData
    localStorage.setItem('gameSave', JSON.stringify(saveData))
    
    // Also save individual systems
    this.gameRegistry.saveToStorage()
    if (this.questManager) {
      this.questManager.saveToStorage()
    }
  }
  
  loadGameState(): void {
    const stored = localStorage.getItem('gameSave')
    if (stored) {
      try {
        this.saveData = JSON.parse(stored)
        
        if (this.saveData) {
          // Load player state
          if (this.playerState) {
            this.playerState.loadState(this.saveData.playerState)
          }
          
          // Load quest progress
          if (this.questManager) {
            this.questManager.loadFromStorage()
          }
          
          // Load current scene
          if (this.saveData.currentScene && this.game) {
            setTimeout(() => {
              this.transitionToScene(this.saveData!.currentScene, undefined, 'instant')
            }, 100)
          }
        }
      } catch (e) {
        console.error('Failed to load game state:', e)
      }
    }
    
    // Load individual systems
    this.gameRegistry.loadFromStorage()
  }
  
  private saveSceneProgress(scene: Phaser.Scene): void {
    // Save any scene-specific progress (enemy defeats, loot collected, etc.)
    const sceneProgress = {
      sceneId: scene.scene.key,
      defeatedEnemies: [], // Track defeated enemies
      collectedLoot: [], // Track collected loot
      completedEvents: [] // Track completed events
    }
    
    // Save to localStorage with scene-specific key
    localStorage.setItem(`sceneProgress_${scene.scene.key}`, JSON.stringify(sceneProgress))
  }
  
  // === Utility Methods ===
  
  private showMessage(text: string): void {
    // Display message to player (would integrate with UI system)
    console.log(`Game Message: ${text}`)
  }
  
  getCurrentSceneKey(): string | null {
    return this.currentScene?.scene.key || null
  }
  
  getGame(): Phaser.Game | null {
    return this.game
  }
}
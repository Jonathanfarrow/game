import { EnhancedNPC } from '../EnhancedNPC'
import { NPCTemplate, NPCTemplateManager } from '../templates/NPCTemplate'
import type { Faction } from '../classes/Stats'

export interface SpawnZone {
  id: string
  name: string
  bounds: {
    x: number
    y: number
    width: number
    height: number
  }
  templateIds: string[]
  spawnSettings: {
    maxNPCs: number
    spawnRate: number // NPCs per minute
    respawnDelay: number // milliseconds
    levelRange: { min: number; max: number }
  }
  conditions?: {
    timeOfDay?: 'day' | 'night' | 'any'
    playerLevel?: { min?: number; max?: number }
    questFlags?: string[]
  }
  isActive: boolean
}

export interface NPCSpawnPoint {
  id: string
  x: number
  y: number
  templateId: string
  respawnTime?: number
  lastSpawnTime: number
  isOccupied: boolean
  occupantId?: string
}

export class NPCManager {
  private npcs = new Map<string, EnhancedNPC>()
  private spawnZones = new Map<string, SpawnZone>()
  private spawnPoints = new Map<string, NPCSpawnPoint>()
  private updateInterval: number = 0
  
  // Performance settings
  private maxActiveNPCs: number = 100
  private cullingDistance: number = 1000
  private updateFrequency: number = 1000 / 60 // 60 FPS
  
  // Player reference for distance calculations
  private playerPosition: { x: number; y: number } = { x: 0, y: 0 }
  
  constructor() {
    this.startUpdateLoop()
  }
  
  private startUpdateLoop(): void {
    this.updateInterval = window.setInterval(() => {
      this.update()
    }, this.updateFrequency)
  }
  
  private update(): void {
    const now = Date.now()
    const deltaTime = this.updateFrequency
    
    // Update active NPCs
    for (const npc of this.npcs.values()) {
      if (this.shouldUpdateNPC(npc)) {
        npc.update(deltaTime)
      }
    }
    
    // Handle spawning
    this.processSpawning(now)
    
    // Handle culling
    this.processCulling()
  }
  
  private shouldUpdateNPC(npc: EnhancedNPC): boolean {
    if (!npc.isActive) return false
    
    // Distance culling for performance
    const distance = this.distanceToPlayer(npc)
    return distance <= this.cullingDistance
  }
  
  private distanceToPlayer(npc: EnhancedNPC): number {
    const dx = npc.transform.x - this.playerPosition.x
    const dy = npc.transform.y - this.playerPosition.y
    return Math.sqrt(dx * dx + dy * dy)
  }
  
  private processSpawning(now: number): void {
    if (this.npcs.size >= this.maxActiveNPCs) return
    
    // Check spawn points
    for (const spawnPoint of this.spawnPoints.values()) {
      if (this.shouldSpawnAtPoint(spawnPoint, now)) {
        this.spawnAtPoint(spawnPoint)
      }
    }
    
    // Check spawn zones
    for (const zone of this.spawnZones.values()) {
      if (this.shouldSpawnInZone(zone, now)) {
        this.spawnInZone(zone)
      }
    }
  }
  
  private shouldSpawnAtPoint(spawnPoint: NPCSpawnPoint, now: number): boolean {
    if (spawnPoint.isOccupied) return false
    if (!spawnPoint.respawnTime) return false
    
    return now - spawnPoint.lastSpawnTime >= spawnPoint.respawnTime
  }
  
  private shouldSpawnInZone(zone: SpawnZone, now: number): boolean {
    if (!zone.isActive) return false
    
    const npcsInZone = this.getNPCsInZone(zone)
    if (npcsInZone.length >= zone.spawnSettings.maxNPCs) return false
    
    // Check spawn rate (convert per minute to milliseconds)
    const spawnInterval = 60000 / zone.spawnSettings.spawnRate
    const lastZoneSpawn = Math.max(...npcsInZone.map(npc => npc.createdAt), 0)
    
    return now - lastZoneSpawn >= spawnInterval
  }
  
  private spawnAtPoint(spawnPoint: NPCSpawnPoint): void {
    const template = NPCTemplateManager.getTemplate(spawnPoint.templateId)
    if (!template) return
    
    const npc = template.createNPC({
      spawnAt: { x: spawnPoint.x, y: spawnPoint.y }
    })
    
    this.addNPC(npc)
    spawnPoint.isOccupied = true
    spawnPoint.occupantId = npc.id
    spawnPoint.lastSpawnTime = Date.now()
  }
  
  private spawnInZone(zone: SpawnZone): void {
    if (zone.templateIds.length === 0) return
    
    // Random template selection
    const templateId = zone.templateIds[Math.floor(Math.random() * zone.templateIds.length)]
    const template = NPCTemplateManager.getTemplate(templateId)
    if (!template) return
    
    // Random position within zone bounds
    const x = zone.bounds.x + Math.random() * zone.bounds.width
    const y = zone.bounds.y + Math.random() * zone.bounds.height
    
    // Random level within range
    const level = Math.floor(
      Math.random() * (zone.spawnSettings.levelRange.max - zone.spawnSettings.levelRange.min + 1)
    ) + zone.spawnSettings.levelRange.min
    
    const npc = template.createNPC({
      spawnAt: { x, y },
      level
    })
    
    this.addNPC(npc)
  }
  
  private processCulling(): void {
    const toRemove: string[] = []
    
    for (const [id, npc] of this.npcs) {
      // Distance culling
      const distance = this.distanceToPlayer(npc)
      if (distance > this.cullingDistance * 1.5) { // Hysteresis to prevent flickering
        toRemove.push(id)
        continue
      }
      
      // Death culling
      if (npc.isDead()) {
        toRemove.push(id)
        this.handleNPCDeath(npc)
        continue
      }
    }
    
    toRemove.forEach(id => this.removeNPC(id))
  }
  
  private handleNPCDeath(npc: EnhancedNPC): void {
    // Mark spawn point as unoccupied
    for (const spawnPoint of this.spawnPoints.values()) {
      if (spawnPoint.occupantId === npc.id) {
        spawnPoint.isOccupied = false
        spawnPoint.occupantId = undefined
        break
      }
    }
    
    // Generate loot
    const inventoryComponent = npc.getComponent('inventory')
    if (inventoryComponent && (inventoryComponent as any).generateLoot) {
      const loot = (inventoryComponent as any).generateLoot()
      // Handle loot spawning
      console.log('NPC dropped loot:', loot)
    }
  }
  
  // NPC Management
  addNPC(npc: EnhancedNPC): void {
    this.npcs.set(npc.id, npc)
  }
  
  removeNPC(id: string): boolean {
    return this.npcs.delete(id)
  }
  
  getNPC(id: string): EnhancedNPC | null {
    return this.npcs.get(id) || null
  }
  
  getAllNPCs(): EnhancedNPC[] {
    return Array.from(this.npcs.values())
  }
  
  getNPCsByFaction(faction: Faction): EnhancedNPC[] {
    return this.getAllNPCs().filter(npc => npc.faction === faction)
  }
  
  getNPCsInRadius(center: { x: number; y: number }, radius: number): EnhancedNPC[] {
    return this.getAllNPCs().filter(npc => {
      const distance = Math.sqrt(
        Math.pow(npc.transform.x - center.x, 2) + 
        Math.pow(npc.transform.y - center.y, 2)
      )
      return distance <= radius
    })
  }
  
  getNPCsInZone(zone: SpawnZone): EnhancedNPC[] {
    return this.getAllNPCs().filter(npc => 
      npc.transform.x >= zone.bounds.x &&
      npc.transform.x <= zone.bounds.x + zone.bounds.width &&
      npc.transform.y >= zone.bounds.y &&
      npc.transform.y <= zone.bounds.y + zone.bounds.height
    )
  }
  
  // Spawn Zone Management
  addSpawnZone(zone: SpawnZone): void {
    this.spawnZones.set(zone.id, zone)
  }
  
  removeSpawnZone(id: string): boolean {
    return this.spawnZones.delete(id)
  }
  
  getSpawnZone(id: string): SpawnZone | null {
    return this.spawnZones.get(id) || null
  }
  
  getAllSpawnZones(): SpawnZone[] {
    return Array.from(this.spawnZones.values())
  }
  
  // Spawn Point Management
  addSpawnPoint(spawnPoint: NPCSpawnPoint): void {
    this.spawnPoints.set(spawnPoint.id, spawnPoint)
  }
  
  removeSpawnPoint(id: string): boolean {
    return this.spawnPoints.delete(id)
  }
  
  getSpawnPoint(id: string): NPCSpawnPoint | null {
    return this.spawnPoints.get(id) || null
  }
  
  getAllSpawnPoints(): NPCSpawnPoint[] {
    return Array.from(this.spawnPoints.values())
  }
  
  // Utility Methods
  setPlayerPosition(x: number, y: number): void {
    this.playerPosition = { x, y }
  }
  
  setMaxActiveNPCs(count: number): void {
    this.maxActiveNPCs = count
  }
  
  setCullingDistance(distance: number): void {
    this.cullingDistance = distance
  }
  
  // Spawning utilities
  spawnNPCFromTemplate(templateId: string, position: { x: number; y: number }): EnhancedNPC | null {
    const template = NPCTemplateManager.getTemplate(templateId)
    if (!template) return null
    
    const npc = template.createNPC({ spawnAt: position })
    this.addNPC(npc)
    return npc
  }
  
  clearAllNPCs(): void {
    this.npcs.clear()
    
    // Reset spawn points
    for (const spawnPoint of this.spawnPoints.values()) {
      spawnPoint.isOccupied = false
      spawnPoint.occupantId = undefined
    }
  }
  
  clearNPCsInRadius(center: { x: number; y: number }, radius: number): number {
    const npcsToRemove = this.getNPCsInRadius(center, radius)
    npcsToRemove.forEach(npc => this.removeNPC(npc.id))
    return npcsToRemove.length
  }
  
  // Serialization
  serialize(): any {
    return {
      spawnZones: Array.from(this.spawnZones.values()),
      spawnPoints: Array.from(this.spawnPoints.values()),
      maxActiveNPCs: this.maxActiveNPCs,
      cullingDistance: this.cullingDistance
    }
  }
  
  deserialize(data: any): void {
    // Clear existing data
    this.spawnZones.clear()
    this.spawnPoints.clear()
    
    // Load spawn zones
    if (data.spawnZones) {
      data.spawnZones.forEach((zone: SpawnZone) => {
        this.spawnZones.set(zone.id, zone)
      })
    }
    
    // Load spawn points
    if (data.spawnPoints) {
      data.spawnPoints.forEach((point: NPCSpawnPoint) => {
        this.spawnPoints.set(point.id, point)
      })
    }
    
    // Load settings
    this.maxActiveNPCs = data.maxActiveNPCs || 100
    this.cullingDistance = data.cullingDistance || 1000
  }
  
  // Cleanup
  destroy(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval)
    }
    this.clearAllNPCs()
    this.spawnZones.clear()
    this.spawnPoints.clear()
  }
}
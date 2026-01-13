import { GameObjects, Scene } from 'phaser';
import type { Stats, Faction, AIType } from '../classes/Stats'
import { ComponentManager } from './core/ComponentRegistry'
import type { NPCComponent } from './core/NPCComponent'

export interface NPCTransform {
  x: number
  y: number
  rotation: number
  scale: { x: number; y: number }
}

export interface NPCVisual {
  spriteKey: string
  animationState: string
  tint: number
  visible: boolean
  opacity: number
}

export class EnhancedNPC extends GameObjects.Sprite {
  readonly id: string
  name: string
  kind: string
  
  // Core properties
  stats: Stats
  faction: Faction
  
  // Transform
  transform: NPCTransform = {
    x: 0, y: 0, rotation: 0,
    scale: { x: 1, y: 1 }
  }
  
  // Visual
  visual: NPCVisual = {
    spriteKey: 'warrior',
    animationState: 'idle',
    tint: 0xffffff,
    visible: true,
    opacity: 1
  }
  
  // Component system
  private components: ComponentManager = new ComponentManager()
  
  // State
  isActive: boolean = true
  lastUpdateTime: number = 0
  
  // Editor properties
  readonly createdAt: number = Date.now()
  lastModified: number = Date.now()
  
  constructor(scene: Scene, x: number, y: number, params: {
    id?: string
    name: string
    kind: string
    spriteKey?: string
    stats?: Partial<Stats>
    faction?: Faction
  }) {
    super(scene, x, y, params.spriteKey || 'warrior');
    this.id = params.id || `npc_${Date.now()}_${Math.random().toString(36).slice(2)}`
    this.name = params.name
    this.kind = params.kind
    
    // Set stats with defaults
    this.stats = { 
      hp: 100, 
      attack: 10, 
      speed: 60, 
      ...params.stats 
    }
    
    this.faction = params.faction || 'neutral'
    
    // Set visual properties
    if (params.spriteKey) {
      this.visual.spriteKey = params.spriteKey
    }
    
    // Initialize transform from Phaser position
    this.transform.x = x
    this.transform.y = y
    
    // Add to scene and enable physics
    scene.add.existing(this)
    scene.physics.add.existing(this)
    
    // Setup animations and behaviors
    this.setupAnimations()
    this.setupPhysics()
  }

  // === PHASER INTEGRATION ===
  
  private setupAnimations(): void {
    const spriteKey = this.visual.spriteKey;
    
    // Only start idle animation if it exists
    if (this.scene.anims.exists(`${spriteKey}_idle`)) {
        this.play(`${spriteKey}_idle`);
    }
  }

  private setupPhysics(): void {
    if (this.body) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setCollideWorldBounds(true);
      // Remove bounce to prevent jitter/teleporting feeling on collision
      body.setBounce(0);
      body.setDragX(500);
      body.setMaxVelocity(this.stats.speed);
      
      // Set a reasonable default body size (assuming 192x192 sprite with centered character)
      // This prevents the "invisible box" collision issue
      body.setSize(40, 60);
      body.setOffset(76, 90); // Center the body (192/2 - 20, 192/2 + 10 roughly)
    }
  }

  public playAnimation(animationName: string): void {
    const fullAnimName = `${this.visual.spriteKey}_${animationName}`;
    if (this.anims.exists(fullAnimName) && this.visual.animationState !== animationName) {
      this.visual.animationState = animationName;
      this.play(fullAnimName);
      this.markModified();
    }
  }

  // Override Phaser position setters to sync with transform
  override setPosition(x?: number, y?: number): this {
    if (this.transform) {
      if (x !== undefined) this.transform.x = x;
      if (y !== undefined) this.transform.y = y;
      this.markModified();
    }
    return super.setPosition(x, y);
  }

  override setScale(x: number, y?: number): this {
    if (this.transform) {
      this.transform.scale.x = x;
      this.transform.scale.y = y ?? x;
      this.markModified();
    }
    return super.setScale(x, y);
  }

  override setRotation(value: number): this {
    if (this.transform) {
      this.transform.rotation = value;
      this.markModified();
    }
    return super.setRotation(value);
  }

  // === QUEST INTEGRATION ===
  
  public assignQuest(questId: string): void {
    const questComponent = this.getComponent('quest');
    if (questComponent) {
      (questComponent as any).assignedQuests = (questComponent as any).assignedQuests || [];
      if (!(questComponent as any).assignedQuests.includes(questId)) {
        (questComponent as any).assignedQuests.push(questId);
        this.markModified();
      }
    }
  }

  public interact(playerId: string): void {
    if (!this.canInteract()) return;
    
    // Notify quest system
    this.notifyQuestSystem('npc_interact', {
      npcId: this.id,
      playerId: playerId,
      assignedQuests: this.getAssignedQuests()
    });
  }

  public canInteract(): boolean {
    return this.visual.visible && this.stats.hp > 0 && !this.isDead();
  }

  private getAssignedQuests(): string[] {
    const questComponent = this.getComponent('quest');
    return questComponent ? ((questComponent as any).assignedQuests || []) : [];
  }

  private notifyQuestSystem(eventType: string, data: any): void {
    const event = new CustomEvent('questEvent', {
      detail: {
        type: eventType,
        data: data,
        timestamp: Date.now()
      }
    });
    window.dispatchEvent(event);
  }
  
  // Component management
  addComponent(component: NPCComponent): void {
    this.components.addComponent(component)
    component.onAttach?.(this)
    this.markModified()
  }
  
  removeComponent(componentId: string): boolean {
    const component = this.getComponentById(componentId)
    if (component) {
      component.onDetach?.(this)
      this.markModified()
      return this.components.removeComponent(componentId)
    }
    return false
  }
  
  removeComponentsByType(type: string): void {
    const components = this.components.getAllComponents().filter(c => c.type === type)
    components.forEach(c => c.onDetach?.(this))
    this.components.removeComponentsByType(type)
    if (components.length > 0) {
      this.markModified()
    }
  }
  
  getComponent<T extends NPCComponent>(type: string): T | null {
    return this.components.getComponent<T>(type)
  }
  
  getComponentById(id: string): NPCComponent | null {
    return this.components.getAllComponents().find(c => c.id === id) || null
  }
  
  hasComponent(type: string): boolean {
    return this.components.hasComponent(type)
  }
  
  getAllComponents(): NPCComponent[] {
    return this.components.getAllComponents()
  }
  
  // Update lifecycle
  update(deltaTime: number): void {
    if (!this.isActive) return
    
    this.lastUpdateTime = Date.now()
    this.components.update(this, deltaTime)
  }
  
  // Transform methods
  getPosition(): { x: number; y: number } {
    return { x: this.transform.x, y: this.transform.y }
  }
  
  // Visual methods
  setSpriteKey(spriteKey: string): void {
    this.visual.spriteKey = spriteKey
    this.markModified()
  }
  
  setAnimationState(state: string): void {
    this.visual.animationState = state
    this.markModified()
  }
  
  override setTint(tint: number): this {
    if (this.visual) {
      this.visual.tint = tint;
      this.markModified();
    }
    return super.setTint(tint);
  }

  override setVisible(visible: boolean): this {
    if (this.visual) {
      this.visual.visible = visible;
      this.markModified();
    }
    return super.setVisible(visible);
  }
  
  setOpacity(opacity: number): void {
    this.visual.opacity = Math.max(0, Math.min(1, opacity))
    this.markModified()
  }
  
  // Stats methods
  takeDamage(amount: number): number {
    const oldHp = this.stats.hp
    this.stats.hp = Math.max(0, this.stats.hp - amount)
    this.markModified()
    return oldHp - this.stats.hp // Actual damage taken
  }
  
  heal(amount: number, maxHp?: number): number {
    const oldHp = this.stats.hp
    const max = maxHp || 999999 // Would get from max HP stat
    this.stats.hp = Math.min(max, this.stats.hp + amount)
    this.markModified()
    return this.stats.hp - oldHp // Actual healing done
  }
  
  isDead(): boolean {
    return this.stats.hp <= 0
  }
  
  // Utility methods
  distanceTo(target: { x: number; y: number }): number {
    const dx = this.transform.x - target.x
    const dy = this.transform.y - target.y
    return Math.sqrt(dx * dx + dy * dy)
  }
  
  angleTo(target: { x: number; y: number }): number {
    return Math.atan2(target.y - this.transform.y, target.x - this.transform.x)
  }
  
  private markModified(): void {
    this.lastModified = Date.now()
  }
  
  // Validation
  validate(): string[] {
    const errors: string[] = []
    
    if (!this.name || this.name.trim() === '') {
      errors.push('NPC name is required')
    }
    
    if (!this.kind || this.kind.trim() === '') {
      errors.push('NPC kind is required')
    }
    
    if (this.stats.hp < 0) {
      errors.push('HP cannot be negative')
    }
    
    if (this.stats.attack < 0) {
      errors.push('Attack cannot be negative')
    }
    
    if (this.stats.speed < 0) {
      errors.push('Speed cannot be negative')
    }
    
    if (!this.visual.spriteKey || this.visual.spriteKey.trim() === '') {
      errors.push('Sprite key is required')
    }
    
    // Validate all components
    for (const component of this.components.getAllComponents()) {
      const componentErrors = component.validate?.() || []
      errors.push(...componentErrors.map(err => `${component.type}: ${err}`))
    }
    
    return errors
  }
  
  // Serialization
  toJSON(): any {
    return {
      id: this.id,
      name: this.name,
      kind: this.kind,
      stats: this.stats,
      faction: this.faction,
      transform: this.transform,
      visual: this.visual,
      isActive: this.isActive,
      components: this.components.serialize(),
      createdAt: this.createdAt,
      lastModified: this.lastModified
    }
  }
  
  static fromJSON(json: any, scene: Scene): EnhancedNPC {
    const position = json.transform || { x: 0, y: 0 };
    const npc = new EnhancedNPC(scene, position.x, position.y, {
      id: json.id,
      name: json.name,
      kind: json.kind,
      spriteKey: json.visual?.spriteKey,
      stats: json.stats,
      faction: json.faction
    })
    
    // Restore transform and visual
    if (json.transform) {
      npc.transform = { ...json.transform }
    }
    if (json.visual) {
      npc.visual = { ...json.visual }
    }
    
    npc.isActive = json.isActive ?? true
    npc.lastModified = json.lastModified || npc.createdAt
    
    // Restore components
    if (json.components) {
      npc.components.deserialize(json.components)
      
      // Call onAttach for all components
      for (const component of npc.components.getAllComponents()) {
        component.onAttach?.(npc)
      }
    }
    
    return npc
  }
  
  // Create a deep copy of the NPC
  clone(): EnhancedNPC {
    const json = this.toJSON()
    json.id = `npc_${Date.now()}_${Math.random().toString(36).slice(2)}`
    json.createdAt = Date.now()
    json.lastModified = Date.now()
    const mockScene = {} as any;
    return EnhancedNPC.fromJSON(json, mockScene)
  }
  
  // Legacy compatibility with old NPC class
  get spawnAt(): { x: number; y: number } {
    return { x: this.transform.x, y: this.transform.y }
  }
  
  set spawnAt(pos: { x: number; y: number }) {
    this.setPosition(pos.x, pos.y)
  }
  
  get spriteKey(): string {
    return this.visual.spriteKey
  }
  
  set spriteKey(key: string) {
    this.setSpriteKey(key)
  }
}

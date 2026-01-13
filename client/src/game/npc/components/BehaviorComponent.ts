import { BaseNPCComponent } from '../core/NPCComponent'

export type BehaviorState = 'idle' | 'patrol' | 'chase' | 'attack' | 'flee' | 'interact' | 'custom'

export interface BehaviorConfig {
  defaultState: BehaviorState
  transitionRules: BehaviorTransition[]
  customBehaviors?: Record<string, any>
}

export interface BehaviorTransition {
  from: BehaviorState
  to: BehaviorState
  condition: string // Script or condition identifier
  priority: number
}

export class BehaviorComponent extends BaseNPCComponent {
  readonly type = 'behavior'
  
  currentState: BehaviorState = 'idle'
  config: BehaviorConfig = {
    defaultState: 'idle',
    transitionRules: []
  }
  
  // State timers and data
  stateTimer: number = 0
  stateData: Record<string, any> = {}
  
  // Patrol specific
  patrolPoints: Array<{ x: number; y: number }> = []
  currentPatrolIndex: number = 0
  
  // Chase/Combat specific
  target: string | null = null
  lastKnownTargetPosition: { x: number; y: number } | null = null
  
  onAttach(npc: any): void {
    this.currentState = this.config.defaultState
    this.stateTimer = 0
    this.stateData = {}
  }
  
  update(npc: any, deltaTime: number): void {
    this.stateTimer += deltaTime
    
    // Check for state transitions
    this.checkTransitions(npc)
    
    // Execute current state behavior
    this.executeState(npc, deltaTime)
  }
  
  private checkTransitions(npc: any): void {
    const validTransitions = this.config.transitionRules
      .filter(rule => rule.from === this.currentState)
      .sort((a, b) => b.priority - a.priority)
    
    for (const transition of validTransitions) {
      if (this.evaluateCondition(transition.condition, npc)) {
        this.transitionTo(transition.to, npc)
        break
      }
    }
  }
  
  private evaluateCondition(condition: string, npc: any): boolean {
    // Simple condition evaluation - can be expanded to a proper scripting system
    switch (condition) {
      case 'playerNearby':
        return this.isPlayerNearby(npc, 100)
      case 'playerFar':
        return !this.isPlayerNearby(npc, 150)
      case 'healthLow':
        return npc.stats.hp < npc.stats.maxHp * 0.3
      case 'hasTarget':
        return this.target !== null
      case 'noTarget':
        return this.target === null
      case 'patrolComplete':
        return this.currentPatrolIndex >= this.patrolPoints.length
      default:
        return false
    }
  }
  
  private isPlayerNearby(npc: any, distance: number): boolean {
    // This would need access to game world/player position
    // For now, return false
    return false
  }
  
  private executeState(npc: any, deltaTime: number): void {
    switch (this.currentState) {
      case 'idle':
        this.executeIdle(npc, deltaTime)
        break
      case 'patrol':
        this.executePatrol(npc, deltaTime)
        break
      case 'chase':
        this.executeChase(npc, deltaTime)
        break
      case 'attack':
        this.executeAttack(npc, deltaTime)
        break
      case 'flee':
        this.executeFlee(npc, deltaTime)
        break
      case 'interact':
        this.executeInteract(npc, deltaTime)
        break
    }
  }
  
  private executeIdle(npc: any, deltaTime: number): void {
    // Random movement, looking around, etc.
    if (this.stateTimer > 3000) { // 3 seconds
      // Maybe start patrol or other behavior
    }
  }
  
  private executePatrol(npc: any, deltaTime: number): void {
    if (this.patrolPoints.length === 0) return
    
    const currentPoint = this.patrolPoints[this.currentPatrolIndex]
    const distance = Math.sqrt(
      Math.pow(npc.x - currentPoint.x, 2) + 
      Math.pow(npc.y - currentPoint.y, 2)
    )
    
    if (distance < 32) { // Reached point
      this.currentPatrolIndex = (this.currentPatrolIndex + 1) % this.patrolPoints.length
    } else {
      // Move towards point
      const angle = Math.atan2(currentPoint.y - npc.y, currentPoint.x - npc.x)
      npc.x += Math.cos(angle) * npc.stats.speed * deltaTime / 1000
      npc.y += Math.sin(angle) * npc.stats.speed * deltaTime / 1000
    }
  }
  
  private executeChase(npc: any, deltaTime: number): void {
    // Chase logic
  }
  
  private executeAttack(npc: any, deltaTime: number): void {
    // Attack logic
  }
  
  private executeFlee(npc: any, deltaTime: number): void {
    // Flee logic
  }
  
  private executeInteract(npc: any, deltaTime: number): void {
    // Interaction logic
  }
  
  transitionTo(newState: BehaviorState, npc: any): void {
    const oldState = this.currentState
    this.currentState = newState
    this.stateTimer = 0
    this.stateData = {}
    
    console.log(`NPC ${npc.id} transitioned from ${oldState} to ${newState}`)
  }
  
  setPatrolPoints(points: Array<{ x: number; y: number }>): void {
    this.patrolPoints = [...points]
    this.currentPatrolIndex = 0
  }
  
  serialize(): any {
    return {
      currentState: this.currentState,
      config: this.config,
      patrolPoints: this.patrolPoints,
      currentPatrolIndex: this.currentPatrolIndex,
      target: this.target
    }
  }
  
  deserialize(data: any): void {
    this.currentState = data.currentState || 'idle'
    this.config = data.config || { defaultState: 'idle', transitionRules: [] }
    this.patrolPoints = data.patrolPoints || []
    this.currentPatrolIndex = data.currentPatrolIndex || 0
    this.target = data.target || null
  }
  
  validate(): string[] {
    const errors: string[] = []
    
    if (!this.config.defaultState) {
      errors.push('Default state is required')
    }
    
    if (this.patrolPoints.length > 0 && this.patrolPoints.some(p => !p.x || !p.y)) {
      errors.push('All patrol points must have valid x, y coordinates')
    }
    
    return errors
  }
}
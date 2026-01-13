import { BaseNPCComponent } from '../core/NPCComponent';
import type { EnhancedNPC } from '../EnhancedNPC';

export type AIBehaviorType = 'passive' | 'aggressive' | 'guard' | 'patrol';

export class AIComponent extends BaseNPCComponent {
  readonly type = 'ai';
  
  public behaviorType: AIBehaviorType = 'passive';
  public aggroRadius: number = 100;
  public patrolRadius: number = 150;
  public movementSpeed: number = 60;
  public attackRange: number = 50;
  
  // Hysteresis buffer for attack range
  private readonly ATTACK_BUFFER = 10;
  
  // State tracking
  private currentTarget: any = null;
  private patrolPoints: Array<{x: number, y: number}> = [];
  private currentPatrolIndex: number = 0;
  private lastStateChange: number = 0;
  private isInCombat: boolean = false;
  private isAttacking: boolean = false; // Sub-state to track if we are currently in attack mode
  
  constructor(behaviorType: AIBehaviorType = 'passive', options?: {
    aggroRadius?: number;
    patrolRadius?: number;
    movementSpeed?: number;
    attackRange?: number;
  }) {
    super();
    this.behaviorType = behaviorType;
    
    if (options) {
      this.aggroRadius = options.aggroRadius ?? this.aggroRadius;
      this.patrolRadius = options.patrolRadius ?? this.patrolRadius;
      this.movementSpeed = options.movementSpeed ?? this.movementSpeed;
      this.attackRange = options.attackRange ?? this.attackRange;
    }
  }
  
  onAttach(npc: EnhancedNPC): void {
    // Generate patrol points if needed
    if (this.behaviorType === 'patrol') {
      this.generatePatrolPoints(npc);
    }
  }
  
  update(npc: EnhancedNPC, deltaTime: number): void {
    const now = Date.now();
    
    // Update decision making less frequently
    if (now - this.lastStateChange >= 100) {
        this.lastStateChange = now;
        this.updateDecision(npc);
    }
    
    // Update movement/combat every frame
    if (this.isInCombat && this.currentTarget) {
        this.handleCombatMovement(npc, this.currentTarget);
    } else if (this.behaviorType === 'patrol' && !this.isInCombat) {
        this.updatePatrol(npc);
    }
  }
  
  private updateDecision(npc: EnhancedNPC): void {
    // Check if dead
    if (npc.isDead()) {
      this.handleDeath(npc);
      return;
    }
    
    // Update AI target/state based on behavior type
    switch (this.behaviorType) {
      case 'aggressive':
      case 'guard':
        const target = this.findNearestEnemy(npc);
        if (target) {
          this.currentTarget = target;
          this.isInCombat = true;
        } else if (this.isInCombat) {
             // Lost target
             this.isInCombat = false;
             this.currentTarget = null;
             this.isAttacking = false;
             if (this.behaviorType === 'guard') this.returnToGuardPosition(npc);
             else this.wander(npc);
        } else {
             if (this.behaviorType === 'aggressive') this.wander(npc);
             // Guard stays put if no target
        }
        break;
        
      case 'patrol':
        const pTarget = this.findNearestEnemy(npc);
        if (pTarget) {
           this.currentTarget = pTarget;
           this.isInCombat = true;
        } else if (this.isInCombat) {
           this.isInCombat = false;
           this.currentTarget = null;
           this.isAttacking = false;
        }
        break;
        
      case 'passive':
      default:
        this.updatePassiveBehavior(npc);
        break;
    }
  }
  
  // Removed old updateAgressiveBehavior etc as they are now split
  // Kept methods used by updateDecision
  
  private updateAgressiveBehavior(npc: EnhancedNPC): void { /* Deprecated/Refactored into updateDecision */ }
  private updateGuardBehavior(npc: EnhancedNPC): void { /* Deprecated/Refactored into updateDecision */ }
  private updatePatrolBehavior(npc: EnhancedNPC): void { /* Deprecated/Refactored into updateDecision */ }

  private handleCombatMovement(npc: EnhancedNPC, target: any): void {
    const dist = this.distanceTo(npc, target);
    
    // Hysteresis logic
    if (this.isAttacking) {
      // We are already attacking. Keep attacking until target is significantly out of range.
      if (dist > this.attackRange + this.ATTACK_BUFFER) {
        this.isAttacking = false;
      }
    } else {
      // We are chasing. Start attacking if within range.
      if (dist <= this.attackRange) {
        this.isAttacking = true;
      }
    }

    if (this.isAttacking) {
      // Stop moving and perform attack
      if (npc.body) {
        (npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      }
      this.performAttack(npc, target);
    } else {
      // Chase target
      this.moveTowardsTarget(npc, target);
    }
  }
  
  private updatePassiveBehavior(npc: EnhancedNPC): void {
    // Passive NPCs don't move or attack on their own
    npc.playAnimation('idle');
  }
  
  private generatePatrolPoints(npc: EnhancedNPC): void {
    const centerX = npc.x;
    const centerY = npc.y;
    const radius = this.patrolRadius;
    
    // Generate 4 patrol points in a square
    this.patrolPoints = [
      { x: centerX - radius, y: centerY - radius },
      { x: centerX + radius, y: centerY - radius },
      { x: centerX + radius, y: centerY + radius },
      { x: centerX - radius, y: centerY + radius }
    ];
  }
  
  private updatePatrol(npc: EnhancedNPC): void {
    if (this.patrolPoints.length === 0) return;
    
    const targetPoint = this.patrolPoints[this.currentPatrolIndex];
    const distance = this.distanceTo(npc, targetPoint);
    
    if (distance < 20) {
      // Reached patrol point, move to next
      this.currentPatrolIndex = (this.currentPatrolIndex + 1) % this.patrolPoints.length;
    } else {
      // Move towards patrol point
      this.moveTowards(npc, targetPoint);
    }
  }
  
  private findNearestEnemy(npc: EnhancedNPC): any {
    // Simple implementation: Check for player in the scene
    const scene = npc.scene as any;
    
    // Check for local player via GameScene store
    if (scene.store && scene.store.youId) {
      const player = scene.store.entities.get(scene.store.youId);
      if (player) {
        const dist = Math.sqrt(Math.pow(player.x - npc.x, 2) + Math.pow(player.y - npc.y, 2));
        
        // Only aggro if in radius and NPC is aggressive or guard
        if (dist <= this.aggroRadius && (this.behaviorType === 'aggressive' || this.behaviorType === 'guard')) {
          // Return a target object wrapper around the player data
          return {
            x: player.x,
            y: player.y,
            // Mock takeDamage for now since player is network entity
            takeDamage: (amount: number) => {
               console.log(`Player took ${amount} damage from ${npc.name}`);
               // In real game, send damage packet to server
            }
          };
        }
      }
    }
    
    return null;
  }
  
  private moveTowardsTarget(npc: EnhancedNPC, target: any): void {
    this.moveTowards(npc, { x: target.x, y: target.y });
  }
  
  private moveTowards(npc: EnhancedNPC, target: {x: number, y: number}): void {
    const angle = Math.atan2(target.y - npc.y, target.x - npc.x);
    const velocityX = Math.cos(angle) * this.movementSpeed;
    const velocityY = Math.sin(angle) * this.movementSpeed;
    
    // Set velocity using Phaser physics
    if (npc.body) {
      (npc.body as Phaser.Physics.Arcade.Body).setVelocity(velocityX, velocityY);
    }
    
    // Update facing direction
    npc.setFlipX(velocityX < 0);
    
    // Play walk animation
    npc.playAnimation('walk');
  }
  
  private wander(npc: EnhancedNPC): void {
    // Simple wandering behavior
    if (Math.random() < 0.02) { // 2% chance per update to change direction
      const angle = Math.random() * Math.PI * 2;
      const speed = this.movementSpeed * 0.3; // Slower wandering
      const velocityX = Math.cos(angle) * speed;
      const velocityY = Math.sin(angle) * speed;
      
      if (npc.body) {
        (npc.body as Phaser.Physics.Arcade.Body).setVelocity(velocityX, velocityY);
        npc.playAnimation('walk');
      }
    }
  }
  
  private returnToGuardPosition(npc: EnhancedNPC): void {
    // For now, just stop moving
    if (npc.body) {
      (npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }
    npc.playAnimation('idle');
  }
  
  private performAttack(npc: EnhancedNPC, target: any): void {
    // Check attack cooldown
    const lastAttack = npc.getData('lastAttackTime') || 0;
    const attackCooldown = npc.getData('attackCooldown') || 1000;
    
    if (Date.now() - lastAttack < attackCooldown) return;
    
    // Perform attack
    npc.setData('lastAttackTime', Date.now());
    npc.playAnimation('attack');
    
    // Deal damage after animation delay
    setTimeout(() => {
      this.dealDamage(npc, target);
    }, 300);
  }
  
  private dealDamage(npc: EnhancedNPC, target: any): void {
    const damage = npc.stats.attack;
    if (target.takeDamage) {
      target.takeDamage(damage);
    }
  }
  
  private handleDeath(npc: EnhancedNPC): void {
    this.isInCombat = false;
    this.currentTarget = null;
    npc.playAnimation('death');
    
    if (npc.body) {
      (npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }
  }
  
  private distanceTo(npc: EnhancedNPC, target: {x: number, y: number}): number {
    const dx = npc.x - target.x;
    const dy = npc.y - target.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
  
  // Component interface methods
  serialize(): any {
    return {
      behaviorType: this.behaviorType,
      aggroRadius: this.aggroRadius,
      patrolRadius: this.patrolRadius,
      movementSpeed: this.movementSpeed,
      attackRange: this.attackRange,
      patrolPoints: this.patrolPoints,
      currentPatrolIndex: this.currentPatrolIndex
    };
  }
  
  deserialize(data: any): void {
    this.behaviorType = data.behaviorType || 'passive';
    this.aggroRadius = data.aggroRadius || 100;
    this.patrolRadius = data.patrolRadius || 150;
    this.movementSpeed = data.movementSpeed || 60;
    this.attackRange = data.attackRange || 50;
    this.patrolPoints = data.patrolPoints || [];
    this.currentPatrolIndex = data.currentPatrolIndex || 0;
  }
  
  validate(): string[] {
    const errors: string[] = [];
    
    if (this.aggroRadius < 0) {
      errors.push('Aggro radius cannot be negative');
    }
    
    if (this.patrolRadius < 0) {
      errors.push('Patrol radius cannot be negative');
    }
    
    if (this.movementSpeed < 0) {
      errors.push('Movement speed cannot be negative');
    }
    
    if (this.attackRange < 0) {
      errors.push('Attack range cannot be negative');
    }
    
    return errors;
  }
}

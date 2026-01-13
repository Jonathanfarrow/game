import { GameObjects, Scene } from 'phaser';

export interface NPCProperties {
    id: string;
    name: string;
    level: number;
    health: number;
    maxHealth: number;
    speed: number;
    attackPower: number;
    defense: number;
    aggroRadius: number;
    patrolRadius: number;
    respawnTime: number;
    
    // Animation properties
    spriteSheet: string;
    scale: number;
    tint: number;
    
    // Behavior properties
    behavior: 'passive' | 'aggressive' | 'neutral' | 'guard' | 'patrol' | 'merchant' | 'questgiver';
    faction: string;
    
    // Dialogue and interaction
    canInteract: boolean;
    interactionRadius: number;
    
    // Quest system
    assignedQuests: string[];
    assignedQuestNodes: string[];
    
    // Overrides from UI (saved separately)
    overrides?: Partial<NPCProperties>;
}

export class BaseNPC extends GameObjects.Sprite {
    public properties: NPCProperties;
    public scene: Scene;
    
    // Animation state
    private currentAnimation: string = 'idle';
    private movementTarget: { x: number; y: number } | null = null;
    private patrolPoints: { x: number; y: number }[] = [];
    private currentPatrolIndex: number = 0;
    
    // Combat state
    private attackTarget: BaseNPC | null = null;
    private lastAttackTime: number = 0;
    private attackCooldown: number = 1000; // 1 second
    
    // Interaction state
    private interactionCooldown: number = 0;
    private isInCombat: boolean = false;
    
    // Quest state
    private questProgress: Map<string, any> = new Map();
    
    constructor(scene: Scene, x: number, y: number, properties: NPCProperties) {
        super(scene, x, y, properties.spriteSheet);
        
        this.scene = scene;
        this.properties = { ...properties };
        
        // Apply overrides if they exist
        if (properties.overrides) {
            Object.assign(this.properties, properties.overrides);
        }
        
        this.setScale(this.properties.scale || 1);
        this.setTint(this.properties.tint || 0xffffff);
        
        scene.add.existing(this);
        scene.physics.add.existing(this);
        
        this.setupAnimations();
        this.setupBehavior();
        this.startAI();
    }

    private setupAnimations(): void {
        const spriteKey = this.properties.spriteSheet;
        
        // Create standard animations that every NPC should have
        if (!this.scene.anims.exists(`${spriteKey}_idle`)) {
            this.scene.anims.create({
                key: `${spriteKey}_idle`,
                frames: this.scene.anims.generateFrameNumbers(spriteKey, { start: 0, end: 3 }),
                frameRate: 8,
                repeat: -1
            });
        }
        
        if (!this.scene.anims.exists(`${spriteKey}_walk`)) {
            this.scene.anims.create({
                key: `${spriteKey}_walk`,
                frames: this.scene.anims.generateFrameNumbers(spriteKey, { start: 4, end: 7 }),
                frameRate: 8,
                repeat: -1
            });
        }
        
        if (!this.scene.anims.exists(`${spriteKey}_attack`)) {
            this.scene.anims.create({
                key: `${spriteKey}_attack`,
                frames: this.scene.anims.generateFrameNumbers(spriteKey, { start: 8, end: 11 }),
                frameRate: 12,
                repeat: 0
            });
        }
        
        if (!this.scene.anims.exists(`${spriteKey}_death`)) {
            this.scene.anims.create({
                key: `${spriteKey}_death`,
                frames: this.scene.anims.generateFrameNumbers(spriteKey, { start: 12, end: 15 }),
                frameRate: 6,
                repeat: 0
            });
        }
        
        // Start with idle animation
        this.play(`${spriteKey}_idle`);
    }
    
    private setupBehavior(): void {
        // Set up patrol points if patrol behavior
        if (this.properties.behavior === 'patrol') {
            this.generatePatrolPoints();
        }
        
        // Set up physics properties based on NPC properties
        if (this.body) {
            (this.body as Phaser.Physics.Arcade.Body).setCollideWorldBounds(true);
            (this.body as Phaser.Physics.Arcade.Body).setBounce(0.2);
            (this.body as Phaser.Physics.Arcade.Body).setDragX(500);
            (this.body as Phaser.Physics.Arcade.Body).setMaxVelocity(this.properties.speed);
        }
    }
    
    private generatePatrolPoints(): void {
        const centerX = this.x;
        const centerY = this.y;
        const radius = this.properties.patrolRadius;
        
        // Generate 4 patrol points in a square around the center
        this.patrolPoints = [
            { x: centerX - radius, y: centerY - radius },
            { x: centerX + radius, y: centerY - radius },
            { x: centerX + radius, y: centerY + radius },
            { x: centerX - radius, y: centerY + radius }
        ];
    }
    
    public update(time: number, delta: number): void {
        this.updateAI(time, delta);
        this.updateAnimations();
        this.updateInteraction();
        this.updateCombat(time);
    }
    
    private updateAI(time: number, delta: number): void {
        if (this.isInCombat) {
            this.updateCombatAI(time);
            return;
        }
        
        switch (this.properties.behavior) {
            case 'patrol':
                this.updatePatrolAI();
                break;
            case 'guard':
                this.updateGuardAI();
                break;
            case 'aggressive':
                this.updateAggressiveAI();
                break;
            case 'passive':
            case 'neutral':
            case 'merchant':
            case 'questgiver':
                this.updatePassiveAI();
                break;
        }
    }
    
    private updatePatrolAI(): void {
        if (!this.movementTarget || this.isCloseToTarget(this.movementTarget, 10)) {
            // Move to next patrol point
            this.currentPatrolIndex = (this.currentPatrolIndex + 1) % this.patrolPoints.length;
            this.movementTarget = this.patrolPoints[this.currentPatrolIndex];
        }
        
        if (this.movementTarget) {
            this.moveToward(this.movementTarget);
        }
    }
    
    private updateGuardAI(): void {
        // Look for enemies in aggro radius
        const target = this.findEnemyInRadius(this.properties.aggroRadius);
        if (target) {
            this.attackTarget = target;
            this.isInCombat = true;
        } else {
            // Return to guard position if no enemies
            const guardPosition = { x: this.x, y: this.y }; // Could be set from spawn position
            if (!this.isCloseToTarget(guardPosition, 5)) {
                this.moveToward(guardPosition);
            }
        }
    }
    
    private updateAggressiveAI(): void {
        // Always looking for targets
        const target = this.findEnemyInRadius(this.properties.aggroRadius);
        if (target) {
            this.attackTarget = target;
            this.isInCombat = true;
        } else {
            // Roam around looking for targets
            if (!this.movementTarget || this.isCloseToTarget(this.movementTarget, 10)) {
                this.movementTarget = {
                    x: this.x + (Math.random() - 0.5) * 200,
                    y: this.y + (Math.random() - 0.5) * 200
                };
            }
            this.moveToward(this.movementTarget);
        }
    }
    
    private updatePassiveAI(): void {
        // Just stand there, maybe play idle animations
        if (this.currentAnimation !== 'idle') {
            this.playAnimation('idle');
        }
    }
    
    private updateCombatAI(time: number): void {
        if (!this.attackTarget || this.attackTarget.properties.health <= 0) {
            this.isInCombat = false;
            this.attackTarget = null;
            return;
        }
        
        const distanceToTarget = Phaser.Math.Distance.Between(
            this.x, this.y,
            this.attackTarget.x, this.attackTarget.y
        );
        
        if (distanceToTarget > this.properties.aggroRadius * 2) {
            // Target too far, give up
            this.isInCombat = false;
            this.attackTarget = null;
            return;
        }
        
        if (distanceToTarget > 50) {
            // Move toward target
            this.moveToward({ x: this.attackTarget.x, y: this.attackTarget.y });
        } else {
            // Attack target
            if (time - this.lastAttackTime > this.attackCooldown) {
                this.performAttack(this.attackTarget);
                this.lastAttackTime = time;
            }
        }
    }
    
    private moveToward(target: { x: number; y: number }): void {
        const body = this.body as Phaser.Physics.Arcade.Body;
        if (!body) return;
        
        const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
        const velocityX = Math.cos(angle) * this.properties.speed;
        const velocityY = Math.sin(angle) * this.properties.speed;
        
        body.setVelocity(velocityX, velocityY);
        
        // Update facing direction
        this.setFlipX(velocityX < 0);
        
        // Play walk animation if moving
        if (this.currentAnimation !== 'walk') {
            this.playAnimation('walk');
        }
    }
    
    private isCloseToTarget(target: { x: number; y: number }, threshold: number): boolean {
        return Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y) < threshold;
    }
    
    private findEnemyInRadius(radius: number): BaseNPC | null {
        // This would need to be implemented to find enemies in the scene
        // For now, return null
        return null;
    }
    
    private performAttack(target: BaseNPC): void {
        this.playAnimation('attack');
        
        // Deal damage after animation delay
        this.scene.time.delayedCall(300, () => {
            this.dealDamage(target, this.properties.attackPower);
        });
    }
    
    private dealDamage(target: BaseNPC, damage: number): void {
        const actualDamage = Math.max(1, damage - target.properties.defense);
        target.takeDamage(actualDamage);
        
        // Create damage text effect
        this.createDamageText(target.x, target.y - 20, actualDamage);
    }
    
    public takeDamage(damage: number): void {
        this.properties.health -= damage;
        
        // Flash red when taking damage
        this.setTint(0xff0000);
        this.scene.time.delayedCall(100, () => {
            this.setTint(this.properties.tint || 0xffffff);
        });
        
        if (this.properties.health <= 0) {
            this.die();
        }
        
        // Enter combat if not already
        if (!this.isInCombat && this.properties.behavior !== 'passive') {
            this.isInCombat = true;
        }
    }
    
    private die(): void {
        this.playAnimation('death');
        this.isInCombat = false;
        this.attackTarget = null;
        
        // Stop physics
        if (this.body) {
            (this.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
        }
        
        // Respawn after delay
        this.scene.time.delayedCall(this.properties.respawnTime, () => {
            this.respawn();
        });
        
        // Notify quest system of death
        this.notifyQuestSystem('npc_killed', {
            npcId: this.properties.id,
            npcType: this.properties.spriteSheet,
            killer: null // Would need to track who killed this NPC
        });
    }
    
    private respawn(): void {
        this.properties.health = this.properties.maxHealth;
        this.isInCombat = false;
        this.attackTarget = null;
        this.playAnimation('idle');
        
        // Reset position to spawn point
        // For now, just stay where we are
    }
    
    private updateAnimations(): void {
        // Animation logic is handled by movement and combat states
        const body = this.body as Phaser.Physics.Arcade.Body;
        if (!body) return;
        
        if (!this.isInCombat) {
            if (Math.abs(body.velocity.x) < 10 && Math.abs(body.velocity.y) < 10) {
                if (this.currentAnimation !== 'idle') {
                    this.playAnimation('idle');
                }
            }
        }
    }
    
    private updateInteraction(): void {
        if (this.interactionCooldown > 0) {
            this.interactionCooldown--;
        }
    }
    
    private updateCombat(time: number): void {
        // Combat updates are handled in updateCombatAI
    }
    
    private playAnimation(animationName: string): void {
        const fullAnimName = `${this.properties.spriteSheet}_${animationName}`;
        if (this.anims.exists(fullAnimName) && this.currentAnimation !== animationName) {
            this.currentAnimation = animationName;
            this.play(fullAnimName);
        }
    }
    
    private createDamageText(x: number, y: number, damage: number): void {
        const text = this.scene.add.text(x, y, damage.toString(), {
            fontSize: '16px',
            color: '#ff0000',
            fontStyle: 'bold'
        });
        
        // Animate damage text
        this.scene.tweens.add({
            targets: text,
            y: y - 50,
            alpha: 0,
            duration: 1000,
            ease: 'Power2',
            onComplete: () => {
                text.destroy();
            }
        });
    }
    
    // === Quest System Integration ===
    
    public assignQuest(questId: string): void {
        if (!this.properties.assignedQuests.includes(questId)) {
            this.properties.assignedQuests.push(questId);
        }
    }
    
    public removeQuest(questId: string): void {
        const index = this.properties.assignedQuests.indexOf(questId);
        if (index > -1) {
            this.properties.assignedQuests.splice(index, 1);
        }
    }
    
    public assignQuestNode(nodeId: string): void {
        if (!this.properties.assignedQuestNodes.includes(nodeId)) {
            this.properties.assignedQuestNodes.push(nodeId);
        }
    }
    
    public canInteractWith(playerId: string): boolean {
        return this.properties.canInteract && 
               !this.isInCombat && 
               this.interactionCooldown === 0;
    }
    
    public interact(playerId: string): void {
        if (!this.canInteractWith(playerId)) return;
        
        this.interactionCooldown = 60; // 1 second at 60fps
        
        // Notify quest system
        this.notifyQuestSystem('npc_interact', {
            npcId: this.properties.id,
            playerId: playerId,
            assignedQuests: this.properties.assignedQuests,
            assignedNodes: this.properties.assignedQuestNodes
        });
    }
    
    private notifyQuestSystem(eventType: string, data: any): void {
        // Emit event to quest system
        const event = new CustomEvent('questEvent', {
            detail: {
                type: eventType,
                data: data,
                timestamp: Date.now()
            }
        });
        window.dispatchEvent(event);
    }
    
    // === UI Override System ===
    
    public applyOverrides(overrides: Partial<NPCProperties>): void {
        this.properties.overrides = { ...this.properties.overrides, ...overrides };
        
        // Apply the overrides to current properties
        Object.assign(this.properties, overrides);
        
        // Update visual properties if changed
        if (overrides.scale) {
            this.setScale(overrides.scale);
        }
        if (overrides.tint) {
            this.setTint(overrides.tint);
        }
        
        // Save overrides to persistent storage
        this.saveOverrides();
    }
    
    public getOverrides(): Partial<NPCProperties> {
        return this.properties.overrides || {};
    }
    
    private saveOverrides(): void {
        // Save to local storage or send to server
        const overrideData = {
            npcId: this.properties.id,
            overrides: this.properties.overrides,
            timestamp: Date.now()
        };
        
        // Store locally
        const existingOverrides = JSON.parse(localStorage.getItem('npcOverrides') || '{}');
        existingOverrides[this.properties.id] = overrideData;
        localStorage.setItem('npcOverrides', JSON.stringify(existingOverrides));
        
        // Also send to server
        fetch('/api/npcs/overrides', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(overrideData)
        });
    }
    
    public static loadOverrides(npcId: string): Partial<NPCProperties> {
        const existingOverrides = JSON.parse(localStorage.getItem('npcOverrides') || '{}');
        return existingOverrides[npcId]?.overrides || {};
    }
}
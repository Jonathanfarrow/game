import { Logger } from '../utils/Logger';
import { GameEntity, NPCEntity, ItemEntity, TriggerEntity, EntityType, CreateEntityData } from '../types/GameEntity';
import { EntityRepository } from '../persistence/repositories/EntityRepository';
import { SceneRepository } from '../persistence/repositories/SceneRepository';
import { GameWorld } from './GameWorld';

import { defaultScene } from '../config/Scenes';

/**
 * Entity lifecycle manager
 * Handles spawning, updating, and despawning of all game entities
 */
export class EntityManager {
    private static instance: EntityManager;
    private logger: Logger;
    private entityRepository: EntityRepository;
    private sceneRepository: SceneRepository;
    private gameWorld: GameWorld;
    
    // Entity tracking
    private entities = new Map<string, GameEntity>();
    private entitiesByScene = new Map<string, Set<string>>();
    private entitiesByType = new Map<EntityType, Set<string>>();
    
    // Update tracking
    private dirtyEntities = new Set<string>();
    private entitiesToSpawn = new Set<string>();
    private entitiesToDespawn = new Set<string>();
    
    // Performance optimization
    private lastUpdateTime: number = 0;
    private entityUpdateInterval = 50; // Update entities every 50ms (approx 20 ticks/sec)

    private constructor() {
        this.logger = Logger.getInstance();
        this.entityRepository = new EntityRepository();
        this.sceneRepository = new SceneRepository();
        this.gameWorld = GameWorld.getInstance();
        this.lastUpdateTime = Date.now();
    }

    public static getInstance(): EntityManager {
        if (!EntityManager.instance) {
            EntityManager.instance = new EntityManager();
        }
        return EntityManager.instance;
    }

    public async initialize(gameWorld: GameWorld): Promise<void> {
        this.logger.info('Initializing EntityManager');
        this.gameWorld = gameWorld;
        
        // NPC FLOW STEP 7: Load hardcoded NPCs from config
        // EXPECTED: Creates NPCs from defaultScene.npcs config and adds to GameWorld
        await this.loadDefaultSceneEntities();
    }
    
    private async loadDefaultSceneEntities(): Promise<void> {
        this.logger.info(`Loading default entities for scene ${defaultScene.id}`);
        
        // NPC FLOW STEP 8: Ensure scene exists in database
        // EXPECTED: Creates scene record if it doesn't exist
        try {
            await this.sceneRepository.ensureSceneExists(defaultScene.id, defaultScene.name);
        } catch (error) {
            this.logger.error(`Failed to ensure scene ${defaultScene.id} exists:`, error);
            return;
        }
        
        // NPC FLOW STEP 9: Loop through hardcoded NPC configs
        // EXPECTED: Creates GameEntity for each NPC in defaultScene.npcs
        for (const npcConfig of defaultScene.npcs) {
            const id = `npc_${npcConfig.type}_${Math.floor(npcConfig.x)}_${Math.floor(npcConfig.y)}`;
            
            // Skip if already exists
            if (this.entities.has(id)) continue;
            
            const entityData: CreateEntityData = {
                id: id,
                type: 'npc',
                name: npcConfig.name || npcConfig.type,
                sceneId: defaultScene.id,
                position: { x: npcConfig.x, y: npcConfig.y, facing: 0 },
                spriteKey: npcConfig.type,
                metadata: {
                    npc_type: npcConfig.type,
                    quest: npcConfig.quest
                },
                behavior_data: {
                    ai_type: (npcConfig.behavior as any) || 'static'
                }
            };
            
            // NPC FLOW STEP 10: Create individual NPC entity
            // EXPECTED: Calls createEntity() which should add to both EntityManager and GameWorld
            await this.createEntity(entityData);
        }
    }

    // === Entity Creation ===

    public async createEntity(entityData: CreateEntityData): Promise<GameEntity> {
        this.logger.debug(`Creating entity ${entityData.id} of type ${entityData.type}`);

        // NPC FLOW STEP 11: Validate and create entity object
        // EXPECTED: Creates proper GameEntity with all properties
        this.validateEntityData(entityData);

        // Create entity based on type
        let entity: GameEntity;
        switch (entityData.type) {
            case 'npc':
                entity = this.createNPCEntity(entityData);
                break;
            case 'item':
                entity = this.createItemEntity(entityData);
                break;
            case 'trigger':
                entity = this.createTriggerEntity(entityData);
                break;
            default:
                entity = this.createBaseEntity(entityData);
        }

        // NPC FLOW STEP 12: Save entity to database
        // EXPECTED: Persists entity in database for future loads
        await this.entityRepository.createEntity(entity);

        // NPC FLOW STEP 13: Add to local tracking AND GameWorld
        // EXPECTED: addEntityToTracking() calls gameWorld.addEntity()
        this.addEntityToTracking(entity);

        // Mark for spawn
        this.entitiesToSpawn.add(entity.id);

        this.logger.info(`Entity ${entity.id} created successfully`);
        return entity;
    }

    private createBaseEntity(data: CreateEntityData): GameEntity {
        return {
            id: data.id,
            type: data.type,
            name: data.name,
            sceneId: data.sceneId,
            position: data.position,
            spriteKey: data.spriteKey,
            appearance: data.metadata?.appearance,
            active: true,
            persistent: true,
            metadata: data.metadata || {},
            created_at: new Date(),
            updated_at: new Date(),
            currentState: {},
            interactions: []
        };
    }

    private createNPCEntity(data: CreateEntityData): NPCEntity {
        const baseEntity = this.createBaseEntity(data) as NPCEntity;
        baseEntity.npc_type = data.metadata?.npc_type || 'generic';
        baseEntity.behavior_data = {
            ai_type: data.behavior_data?.ai_type || 'static',
            ...data.behavior_data
        };
        
        if (data.metadata?.stats) {
            baseEntity.stats = data.metadata.stats;
        }
        
        if (data.metadata?.shop_inventory) {
            baseEntity.shop_inventory = data.metadata.shop_inventory;
        }

        return baseEntity;
    }

    private createItemEntity(data: CreateEntityData): ItemEntity {
        const baseEntity = this.createBaseEntity(data) as ItemEntity;
        baseEntity.item_type = data.metadata?.item_type || 'generic';
        baseEntity.item_data = {
            stackable: data.item_data?.stackable || false,
            rarity: data.item_data?.rarity || 'common',
            value: data.item_data?.value || 0,
            ...data.item_data
        };
        
        if (data.metadata?.respawn_time) {
            baseEntity.respawn_time = data.metadata.respawn_time;
        }

        return baseEntity;
    }

    private createTriggerEntity(data: CreateEntityData): TriggerEntity {
        const baseEntity = this.createBaseEntity(data) as TriggerEntity;
        baseEntity.trigger_data = {
            trigger_type: data.trigger_data?.trigger_type || 'area',
            effects: data.trigger_data?.effects || [],
            ...data.trigger_data
        };
        baseEntity.triggered_players = new Set();

        return baseEntity;
    }

    // === Entity Management ===

    public async loadSceneEntities(sceneId: string): Promise<void> {
        this.logger.debug(`Loading entities for scene ${sceneId}`);
        
        // NPC FLOW STEP 16: Query database for existing entities
        // EXPECTED: Returns all GameEntity records for this scene
        const entities = await this.entityRepository.getEntitiesByScene(sceneId);
        
        // NPC FLOW STEP 17: Add each database entity to tracking
        // EXPECTED: Calls addEntityToTracking() which adds to GameWorld
        for (const entity of entities) {
            this.addEntityToTracking(entity);
            this.entitiesToSpawn.add(entity.id);
        }
        
        this.logger.info(`Loaded ${entities.length} entities for scene ${sceneId}`);
    }

    public async unloadSceneEntities(sceneId: string): Promise<void> {
        this.logger.debug(`Unloading entities for scene ${sceneId}`);
        
        const entityIds = this.entitiesByScene.get(sceneId);
        if (!entityIds) return;

        // Mark entities for despawn
        for (const entityId of entityIds) {
            this.entitiesToDespawn.add(entityId);
        }

        // Persist any changes before unloading
        await this.persistDirtyEntities();
    }

    public getEntity(entityId: string): GameEntity | null {
        return this.entities.get(entityId) || null;
    }

    public getEntitiesInScene(sceneId: string): GameEntity[] {
        const entityIds = this.entitiesByScene.get(sceneId);
        if (!entityIds) return [];

        return Array.from(entityIds)
            .map(id => this.entities.get(id))
            .filter(entity => entity !== undefined) as GameEntity[];
    }

    public getEntitiesByType(type: EntityType): GameEntity[] {
        const entityIds = this.entitiesByType.get(type);
        if (!entityIds) return [];

        return Array.from(entityIds)
            .map(id => this.entities.get(id))
            .filter(entity => entity !== undefined) as GameEntity[];
    }

    public getEntitiesInRadius(sceneId: string, centerX: number, centerY: number, radius: number): GameEntity[] {
        const entitiesInScene = this.getEntitiesInScene(sceneId);
        
        return entitiesInScene.filter(entity => {
            const dx = entity.position.x - centerX;
            const dy = entity.position.y - centerY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance <= radius;
        });
    }

    // === Entity Updates ===

    public updateEntity(entityId: string, updates: Partial<GameEntity>): boolean {
        const entity = this.entities.get(entityId);
        if (!entity) {
            this.logger.warn(`Attempted to update non-existent entity ${entityId}`);
            return false;
        }

        // Apply updates
        Object.assign(entity, updates);
        entity.updated_at = new Date();

        // Mark as dirty
        this.dirtyEntities.add(entityId);

        return true;
    }

    public updateEntityPosition(entityId: string, x: number, y: number, facing?: number): boolean {
        const entity = this.entities.get(entityId);
        if (!entity) return false;

        entity.position.x = x;
        entity.position.y = y;
        if (facing !== undefined) {
            entity.position.facing = facing;
        }
        entity.updated_at = new Date();

        this.dirtyEntities.add(entityId);
        return true;
    }

    public updateEntityState(entityId: string, newState: any): boolean {
        const entity = this.entities.get(entityId);
        if (!entity) return false;

        entity.currentState = { ...entity.currentState, ...newState };
        entity.updated_at = new Date();

        this.dirtyEntities.add(entityId);
        return true;
    }

    // === Entity Lifecycle ===

    public async processEntityUpdates(): Promise<void> {
        const now = Date.now();
        
        // Only process updates at intervals for performance
        if (now - this.lastUpdateTime < this.entityUpdateInterval) {
            return;
        }

        // Process spawns
        await this.processEntitySpawns();
        
        // Process updates
        await this.processEntityBehavior();
        
        // Process despawns
        await this.processEntityDespawns();
        
        // Persist dirty entities
        await this.persistDirtyEntities();
        
        this.lastUpdateTime = now;
    }

    private async processEntitySpawns(): Promise<void> {
        if (this.entitiesToSpawn.size === 0) return;

        for (const entityId of this.entitiesToSpawn) {
            const entity = this.entities.get(entityId);
            if (entity) {
                // Add to game world
                this.gameWorld.addEntity(entity);
                this.logger.debug(`Entity ${entityId} spawned`);
            }
        }

        this.entitiesToSpawn.clear();
    }

    private async processEntityBehavior(): Promise<void> {
        // Process NPC AI behavior
        const npcs = this.getEntitiesByType('npc') as NPCEntity[];
        
        for (const npc of npcs) {
            if (!npc.active) continue;
            
            await this.processNPCBehavior(npc);
        }
        
        // Process item respawns
        const items = this.getEntitiesByType('item') as ItemEntity[];
        
        for (const item of items) {
            if (!item.active) continue;
            
            await this.processItemRespawn(item);
        }
        
        // Process trigger cooldowns
        const triggers = this.getEntitiesByType('trigger') as TriggerEntity[];
        
        for (const trigger of triggers) {
            if (!trigger.active) continue;
            
            await this.processTriggerCooldown(trigger);
        }
    }

    private async processEntityDespawns(): Promise<void> {
        if (this.entitiesToDespawn.size === 0) return;

        for (const entityId of this.entitiesToDespawn) {
            await this.despawnEntity(entityId);
        }

        this.entitiesToDespawn.clear();
    }

    public async despawnEntity(entityId: string): Promise<void> {
        const entity = this.entities.get(entityId);
        if (!entity) return;

        // Remove from game world
        this.gameWorld.removeEntity(entityId);

        // Remove from tracking
        this.removeEntityFromTracking(entityId);

        this.logger.debug(`Entity ${entityId} despawned`);
    }

    // === Behavior Processing ===

    private async processNPCBehavior(npc: NPCEntity): Promise<void> {
        if (!npc.behavior_data) return;

        switch (npc.behavior_data.ai_type) {
            case 'patrol':
                await this.processPatrolBehavior(npc);
                break;
            case 'guard':
                await this.processGuardBehavior(npc);
                break;
            // Add more AI behaviors as needed
        }
    }

    private async processPatrolBehavior(npc: NPCEntity): Promise<void> {
        const patrolPoints = npc.behavior_data.patrol_points;
        if (!patrolPoints || patrolPoints.length === 0) return;

        // Simple patrol logic - move to next patrol point
        const currentTarget = npc.currentState?.patrol_target || 0;
        const targetPoint = patrolPoints[currentTarget];
        
        // Check if reached target
        const distance = this.calculateDistance(npc.position, targetPoint);
        if (distance < 50) { // Within 50 pixels
            const nextTarget = (currentTarget + 1) % patrolPoints.length;
            this.updateEntityState(npc.id, { patrol_target: nextTarget });
        } else {
            // Move towards target
            const moveSpeed = 2; // pixels per update
            const dx = targetPoint.x - npc.position.x;
            const dy = targetPoint.y - npc.position.y;
            const moveDistance = Math.sqrt(dx * dx + dy * dy);
            
            if (moveDistance > 0) {
                const newX = npc.position.x + (dx / moveDistance) * moveSpeed;
                const newY = npc.position.y + (dy / moveDistance) * moveSpeed;
                this.updateEntityPosition(npc.id, newX, newY);
            }
        }
    }

    private async processGuardBehavior(npc: NPCEntity): Promise<void> {
        // Simple Chase Logic
        const detectionRadius = 200;
        
        // Determine attack range based on NPC type/sprite
        let attackRange = 40; // Default (swordman, etc)
        if (npc.spriteKey === 'spearman' || npc.name?.toLowerCase().includes('guard')) {
            attackRange = 80; // Spearman has longer reach
        }

        // Determine speed based on NPC stats or type
        let moveSpeed = 3; // Default approx 60px/sec
        if (npc.stats?.speed) {
             // Convert client speed (e.g. 80) to per-tick speed (approx 1/20th)
             // 80 px/sec / 20 ticks/sec = 4 px/tick
             moveSpeed = npc.stats.speed / 20;
        } else if (npc.spriteKey === 'spearman') {
            moveSpeed = 4; // Spearmen are slightly faster/different
        }
        
        // Cast to any because PlayerPosition interface mismatch (PlayerPosition vs {x,y,sceneId...})
        // But in JS it's fine
        const players = this.gameWorld.getPlayersInRadius(npc.position as any, detectionRadius);
        
        if (players.length > 0) {
            const target = players[0];
            const dist = this.calculateDistance(npc.position, target.position);
            
            if (dist > attackRange) {
                // Chase
                const dx = target.position.x - npc.position.x;
                const dy = target.position.y - npc.position.y;
                
                // Normalize
                if (dist > 0) {
                    const newX = npc.position.x + (dx / dist) * moveSpeed;
                    const newY = npc.position.y + (dy / dist) * moveSpeed;
                    
                    // Update facing
                    const facing = dx < 0 ? 1 : 0; // 1=left, 0=right (assuming)
                    
                    this.updateEntityPosition(npc.id, newX, newY, facing);
                }
            } else {
                // Attack logic (placeholder)
                // Just mark dirty to sync state
                this.dirtyEntities.add(npc.id);
            }
        }
    }

    private async processItemRespawn(item: ItemEntity): Promise<void> {
        if (!item.respawn_time || !item.last_collected) return;

        const timeSinceCollected = Date.now() - item.last_collected.getTime();
        if (timeSinceCollected >= item.respawn_time) {
            // Respawn the item
            item.active = true;
            item.last_collected = undefined;
            this.dirtyEntities.add(item.id);
            this.logger.debug(`Item ${item.id} respawned`);
        }
    }

    private async processTriggerCooldown(trigger: TriggerEntity): Promise<void> {
        if (!trigger.trigger_data.cooldown || !trigger.last_triggered) return;

        const timeSinceTriggered = Date.now() - trigger.last_triggered.getTime();
        if (timeSinceTriggered >= trigger.trigger_data.cooldown) {
            // Reset trigger
            trigger.triggered_players?.clear();
            trigger.last_triggered = undefined;
            this.dirtyEntities.add(trigger.id);
        }
    }

    // === Utility Methods ===

    private addEntityToTracking(entity: GameEntity): void {
        // NPC FLOW STEP 14: Add entity to EntityManager's local tracking
        // EXPECTED: Stores in this.entities map for EntityManager queries
        this.entities.set(entity.id, entity);

        // Track by scene
        if (!this.entitiesByScene.has(entity.sceneId)) {
            this.entitiesByScene.set(entity.sceneId, new Set());
        }
        this.entitiesByScene.get(entity.sceneId)!.add(entity.id);

        // Track by type
        if (!this.entitiesByType.has(entity.type)) {
            this.entitiesByType.set(entity.type, new Set());
        }
        this.entitiesByType.get(entity.type)!.add(entity.id);

        // NPC FLOW STEP 15: Add to GameWorld for snapshot delivery
        // EXPECTED: Now gameWorld.getEntitiesInScene() will return this NPC
        this.gameWorld.addEntity(entity);
    }

    private removeEntityFromTracking(entityId: string): void {
        const entity = this.entities.get(entityId);
        if (!entity) return;

        // Remove from main tracking
        this.entities.delete(entityId);

        // Remove from scene tracking
        const sceneEntities = this.entitiesByScene.get(entity.sceneId);
        if (sceneEntities) {
            sceneEntities.delete(entityId);
            if (sceneEntities.size === 0) {
                this.entitiesByScene.delete(entity.sceneId);
            }
        }

        // Remove from type tracking
        const typeEntities = this.entitiesByType.get(entity.type);
        if (typeEntities) {
            typeEntities.delete(entityId);
            if (typeEntities.size === 0) {
                this.entitiesByType.delete(entity.type);
            }
        }

        // Remove from dirty tracking
        this.dirtyEntities.delete(entityId);

        // CRITICAL FIX: Remove from GameWorld as well
        this.gameWorld.removeEntity(entityId);
    }

    private calculateDistance(pos1: { x: number; y: number }, pos2: { x: number; y: number }): number {
        const dx = pos1.x - pos2.x;
        const dy = pos1.y - pos2.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    private validateEntityData(data: CreateEntityData): void {
        if (!data.id || !data.type || !data.name || !data.sceneId) {
            throw new Error('Missing required entity fields');
        }

        if (this.entities.has(data.id)) {
            throw new Error(`Entity with ID ${data.id} already exists`);
        }
    }

    private async persistDirtyEntities(): Promise<void> {
        if (this.dirtyEntities.size === 0) return;

        const entitiesToUpdate = Array.from(this.dirtyEntities)
            .map(id => this.entities.get(id))
            .filter(entity => entity !== undefined) as GameEntity[];

        try {
            await this.entityRepository.batchUpdateEntities(entitiesToUpdate);
            this.dirtyEntities.clear();
            this.logger.debug(`Persisted ${entitiesToUpdate.length} entity updates`);
        } catch (error) {
            this.logger.error('Failed to persist entity updates:', error);
        }
    }

    // === NPC Behavior Updates ===

    public async updateNPCBehaviors(): Promise<void> {
        // Process NPC AI behavior - this is already part of processEntityBehavior
        await this.processEntityBehavior();
    }

    // === Quest Entity Support ===

    public async spawnQuestEnemy(data: {
        questId: string;
        nodeId: string;
        assignmentId: string;
        enemyType: string;
        position: { x: number; y: number };
        sceneId: string;
        level?: number;
        lootOverrides?: any[];
        aiOverrides?: any[];
    }): Promise<GameEntity> {
        const entityData = {
            id: `quest_enemy_${data.questId}_${data.nodeId}_${Date.now()}`,
            type: 'npc' as EntityType,
            name: data.enemyType,
            sceneId: data.sceneId,
            position: data.position,
            spriteKey: data.enemyType,
            metadata: {
                npc_type: 'enemy',
                quest_id: data.questId,
                node_id: data.nodeId,
                assignment_id: data.assignmentId,
                level: data.level,
                loot_overrides: data.lootOverrides,
                ai_overrides: data.aiOverrides
            },
            behavior_data: {
                ai_type: 'aggressive',
                ...data.aiOverrides
            }
        };

        return await this.createEntity(entityData);
    }

    public async spawnQuestItem(data: {
        questId: string;
        nodeId: string;
        assignmentId: string;
        itemId: string;
        quantity: number;
        position: { x: number; y: number };
        sceneId: string;
        requiresInteraction?: boolean;
        visualEffect?: string;
    }): Promise<GameEntity> {
        const entityData = {
            id: `quest_item_${data.questId}_${data.nodeId}_${Date.now()}`,
            type: 'item' as EntityType,
            name: data.itemId,
            sceneId: data.sceneId,
            position: data.position,
            spriteKey: data.itemId,
            metadata: {
                quest_id: data.questId,
                node_id: data.nodeId,
                assignment_id: data.assignmentId,
                requires_interaction: data.requiresInteraction,
                visual_effect: data.visualEffect
            },
            item_data: {
                stackable: true,
                quantity: data.quantity,
                rarity: 'quest',
                value: 0
            }
        };

        return await this.createEntity(entityData);
    }

    public async cleanupQuestEntities(questId: string, nodeId: string, entityType: 'enemy' | 'item'): Promise<void> {
        const entities = Array.from(this.entities.values()).filter(entity =>
            entity.metadata?.quest_id === questId &&
            entity.metadata?.node_id === nodeId &&
            (entityType === 'enemy' ? entity.type === 'npc' : entity.type === 'item')
        );

        for (const entity of entities) {
            await this.despawnEntity(entity.id);
        }

        this.logger.debug(`Cleaned up ${entities.length} quest ${entityType} entities for quest ${questId}, node ${nodeId}`);
    }

    // === Cleanup ===

    public async cleanup(): Promise<void> {
        this.logger.info('Cleaning up EntityManager');
        
        // Persist any remaining dirty entities
        await this.persistDirtyEntities();
        
        // Clear all tracking
        this.entities.clear();
        this.entitiesByScene.clear();
        this.entitiesByType.clear();
        this.dirtyEntities.clear();
        this.entitiesToSpawn.clear();
        this.entitiesToDespawn.clear();
    }
}
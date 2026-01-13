import { EventEmitter } from 'events';
import { Logger } from '../utils/Logger';
import { NPCProperties, NPCTemplate } from '../../../shared/types/NPCTypes';

export interface NPCInstance {
    id: string;
    properties: NPCProperties;
    position: { x: number; y: number };
    sceneId: string;
    state: 'idle' | 'moving' | 'attacking' | 'dead' | 'interacting';
    health: number;
    lastUpdateTime: number;
}

/**
 * Manages NPCs in the game world
 * Handles spawning, despawning, behavior, and quest assignments
 */
export class NPCManager extends EventEmitter {
    private static instance: NPCManager;
    private logger = Logger.getInstance();
    private npcs: Map<string, NPCInstance> = new Map();
    private npcsByScene: Map<string, Set<string>> = new Map();
    private templates: Map<string, NPCTemplate> = new Map();

    private constructor() {
        super();
        this.loadNPCTemplates();
    }

    static getInstance(): NPCManager {
        if (!NPCManager.instance) {
            NPCManager.instance = new NPCManager();
        }
        return NPCManager.instance;
    }

    /**
     * Load NPC templates from configuration
     */
    private loadNPCTemplates(): void {
        // Default templates - in a real implementation these would load from files/database
        const defaultTemplates: NPCTemplate[] = [
            {
                id: 'villager',
                name: 'Villager',
                sprite: 'villager',
                defaultBehavior: 'passive',
                defaultProperties: {
                    level: 1,
                    health: 50,
                    maxHealth: 50,
                    speed: 80,
                    attackPower: 5,
                    defense: 2,
                    aggroRadius: 0,
                    patrolRadius: 50,
                    respawnTime: 0,
                    faction: 'neutral'
                }
            },
            {
                id: 'merchant',
                name: 'Merchant',
                sprite: 'merchant',
                defaultBehavior: 'merchant',
                defaultProperties: {
                    level: 5,
                    health: 100,
                    maxHealth: 100,
                    speed: 60,
                    attackPower: 8,
                    defense: 5,
                    aggroRadius: 0,
                    patrolRadius: 0,
                    respawnTime: 0,
                    faction: 'neutral'
                }
            },
            {
                id: 'guard',
                name: 'Guard',
                sprite: 'guard',
                defaultBehavior: 'guard',
                defaultProperties: {
                    level: 10,
                    health: 200,
                    maxHealth: 200,
                    speed: 120,
                    attackPower: 25,
                    defense: 15,
                    aggroRadius: 150,
                    patrolRadius: 100,
                    respawnTime: 60000,
                    faction: 'town_guard'
                }
            },
            {
                id: 'goblin',
                name: 'Goblin',
                sprite: 'goblin',
                defaultBehavior: 'aggressive',
                defaultProperties: {
                    level: 3,
                    health: 75,
                    maxHealth: 75,
                    speed: 100,
                    attackPower: 15,
                    defense: 5,
                    aggroRadius: 100,
                    patrolRadius: 80,
                    respawnTime: 30000,
                    faction: 'monsters'
                }
            }
        ];

        for (const template of defaultTemplates) {
            this.templates.set(template.id, template);
        }

        this.logger.info(`Loaded ${this.templates.size} NPC templates`);
    }

    /**
     * Spawn an NPC in the world
     */
    public async spawnNPC(
        id: string,
        templateId: string,
        position: { x: number; y: number },
        sceneId: string,
        overrides?: Partial<NPCProperties>
    ): Promise<NPCInstance | null> {
        const template = this.templates.get(templateId);
        if (!template) {
            this.logger.error(`NPC template ${templateId} not found`);
            return null;
        }

        if (this.npcs.has(id)) {
            this.logger.warn(`NPC with id ${id} already exists`);
            return this.npcs.get(id)!;
        }

        const properties: NPCProperties = {
            id,
            name: overrides?.name || template.name,
            level: 1,
            health: 100,
            maxHealth: 100,
            speed: 100,
            attackPower: 10,
            defense: 5,
            aggroRadius: 80,
            patrolRadius: 50,
            respawnTime: 30000,
            spriteSheet: template.sprite,
            scale: 1.0,
            tint: 0xffffff,
            behavior: template.defaultBehavior,
            faction: 'neutral',
            canInteract: true,
            interactionRadius: 50,
            assignedQuests: [],
            assignedQuestNodes: [],
            // Apply template defaults
            ...template.defaultProperties,
            // Apply specific overrides
            ...overrides
        };

        const npc: NPCInstance = {
            id,
            properties,
            position: { ...position },
            sceneId,
            state: 'idle',
            health: properties.health,
            lastUpdateTime: Date.now()
        };

        this.npcs.set(id, npc);

        // Add to scene tracking
        if (!this.npcsByScene.has(sceneId)) {
            this.npcsByScene.set(sceneId, new Set());
        }
        this.npcsByScene.get(sceneId)!.add(id);

        this.emit('npcSpawned', npc);
        this.logger.debug(`Spawned NPC ${id} (${templateId}) in scene ${sceneId}`);

        return npc;
    }

    /**
     * Despawn an NPC from the world
     */
    public async despawnNPC(id: string): Promise<boolean> {
        const npc = this.npcs.get(id);
        if (!npc) {
            return false;
        }

        // Remove from scene tracking
        const sceneNpcs = this.npcsByScene.get(npc.sceneId);
        if (sceneNpcs) {
            sceneNpcs.delete(id);
            if (sceneNpcs.size === 0) {
                this.npcsByScene.delete(npc.sceneId);
            }
        }

        this.npcs.delete(id);
        this.emit('npcDespawned', npc);
        this.logger.debug(`Despawned NPC ${id} from scene ${npc.sceneId}`);

        return true;
    }

    /**
     * Get NPCs in a specific scene
     */
    public async getNPCsInScene(sceneId: string): Promise<NPCInstance[]> {
        const npcIds = this.npcsByScene.get(sceneId);
        if (!npcIds) return [];

        return Array.from(npcIds)
            .map(id => this.npcs.get(id))
            .filter(npc => npc !== undefined) as NPCInstance[];
    }

    /**
     * Get a specific NPC
     */
    public async getNPC(id: string): Promise<NPCInstance | null> {
        return this.npcs.get(id) || null;
    }

    /**
     * Add a quest to an NPC
     */
    public async addQuestToNPC(npcId: string, questId: string): Promise<boolean> {
        const npc = this.npcs.get(npcId);
        if (!npc) {
            this.logger.warn(`Cannot add quest to NPC ${npcId}: NPC not found`);
            return false;
        }

        if (!npc.properties.assignedQuests.includes(questId)) {
            npc.properties.assignedQuests.push(questId);
            this.emit('npcQuestAssigned', { npcId, questId });
            this.logger.debug(`Added quest ${questId} to NPC ${npcId}`);
        }

        return true;
    }

    /**
     * Add a quest node assignment to an NPC
     */
    public async addNodeAssignmentToNPC(npcId: string, nodeAssignment: any): Promise<boolean> {
        const npc = this.npcs.get(npcId);
        if (!npc) {
            this.logger.warn(`Cannot add node assignment to NPC ${npcId}: NPC not found`);
            return false;
        }

        const nodeId = `${nodeAssignment.questId}_${nodeAssignment.nodeId}`;
        if (!npc.properties.assignedQuestNodes.includes(nodeId)) {
            npc.properties.assignedQuestNodes.push(nodeId);
            this.emit('npcNodeAssigned', { npcId, nodeAssignment });
            this.logger.debug(`Added node assignment ${nodeId} to NPC ${npcId}`);
        }

        return true;
    }

    /**
     * Update NPC behavior and state
     */
    public async updateNPCBehavior(npcId: string): Promise<void> {
        const npc = this.npcs.get(npcId);
        if (!npc) return;

        const now = Date.now();
        const deltaTime = now - npc.lastUpdateTime;
        npc.lastUpdateTime = now;

        // Basic behavior processing based on NPC type
        switch (npc.properties.behavior) {
            case 'aggressive':
                // Would implement aggro detection and combat logic
                break;
            case 'patrol':
                // Would implement patrol movement logic
                break;
            case 'merchant':
                // Would implement merchant interaction logic
                break;
            case 'questgiver':
                // Would implement quest offering logic
                break;
        }

        // Emit update event for systems that need to react to NPC changes
        this.emit('npcUpdated', npc);
    }

    /**
     * Get all NPCs in the world
     */
    public getAllNPCs(): NPCInstance[] {
        return Array.from(this.npcs.values());
    }

    /**
     * Get NPC templates
     */
    public getTemplates(): NPCTemplate[] {
        return Array.from(this.templates.values());
    }
}
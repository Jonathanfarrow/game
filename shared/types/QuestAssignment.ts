/**
 * Quest Node Assignment System
 * Connects quest nodes to game entities (NPCs, scenes, items)
 */

export enum AssignmentType {
    // Quest assignment to NPCs
    QUEST_GIVER = 'quest_giver',        // NPC gives this quest
    QUEST_RECEIVER = 'quest_receiver',   // NPC receives quest completion
    
    // Node assignments
    GLOBAL_NODE = 'global_node',         // Node tracks globally
    SCENE_NODE = 'scene_node',          // Node tracks in specific scene
    NPC_INTERACTION = 'npc_interaction', // Node requires NPC interaction
    ITEM_COLLECTION = 'item_collection', // Node tied to item spawns
    ENEMY_SPAWN = 'enemy_spawn',         // Node controls enemy spawning
    AREA_TRIGGER = 'area_trigger'        // Node triggers in specific area
}

export enum NodeScope {
    GLOBAL = 'global',      // Track progress anywhere in game
    SCENE = 'scene',        // Track progress only in assigned scene
    ENTITY = 'entity'       // Track progress related to specific entity
}

export interface QuestAssignment {
    id: string;
    questId: string;                    // Reference to quest template
    assignmentType: AssignmentType;
    
    // Entity references
    npcId?: string;                     // NPC that gives/receives quest
    sceneId?: string;                   // Scene where assignment is active
    
    // Assignment metadata
    position?: { x: number; y: number; z?: number };
    radius?: number;                    // For area-based assignments
    requirements?: AssignmentRequirement[];
    isActive: boolean;
    
    // Timing
    createdAt: Date;
    activatedAt?: Date;
    expiresAt?: Date;
}

export interface NodeAssignment {
    id: string;
    questId: string;
    nodeId: string;                     // Node ID from quest template
    assignmentType: AssignmentType;
    scope: NodeScope;
    
    // Entity/location references
    targetEntityId?: string;            // NPC, item, enemy ID
    sceneId?: string;                   // Scene where node is active
    position?: { x: number; y: number; z?: number };
    radius?: number;                    // For area triggers
    
    // Node behavior
    spawnData?: EnemySpawnData;         // For enemy spawn nodes
    itemData?: ItemSpawnData;           // For item collection nodes
    triggerConditions?: NodeCondition[];
    completionConditions?: NodeCondition[];
    
    // State
    isActive: boolean;
    progressData?: any;                 // Node-specific progress
    
    // Metadata
    displayName?: string;               // Human-readable name for editor
    description?: string;
    iconPath?: string;
    priority: number;                   // For overlapping assignments
}

export interface AssignmentRequirement {
    type: 'level' | 'quest_completed' | 'item_owned' | 'flag_set' | 'time' | 'group_size';
    value: any;
    operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains';
}

export interface NodeCondition {
    type: 'enter_area' | 'interact_npc' | 'kill_entity' | 'collect_item' | 'use_item' | 'time_elapsed' | 'custom';
    target?: string;                    // Entity ID or area name
    value?: any;                        // Condition parameters
    metadata?: Record<string, any>;
}

export interface EnemySpawnData {
    enemyType: string;                  // Reference to NPC template
    quantity: number;
    level?: number;
    spawnPoints: Array<{ x: number; y: number; z?: number }>;
    spawnRadius?: number;
    respawnTime?: number;               // Seconds
    maxConcurrent?: number;             // Max spawned at once
    despawnOnComplete?: boolean;
    lootOverrides?: LootOverride[];
    aiOverrides?: AIOverride[];
}

export interface ItemSpawnData {
    itemId: string;
    quantity: number;
    spawnPoints: Array<{ x: number; y: number; z?: number }>;
    spawnChance?: number;               // 0-1 probability
    respawnTime?: number;               // Seconds
    requiresInteraction?: boolean;      // Click to collect vs auto-collect
    visualEffect?: string;              // Particle/glow effect
}

export interface LootOverride {
    itemId: string;
    dropChance: number;                 // 0-1 probability
    quantity: number;
    questRequired?: boolean;            // Only drops for quest holders
}

export interface AIOverride {
    behavior: 'passive' | 'aggressive' | 'defensive' | 'flee' | 'patrol' | 'guard';
    aggroRadius?: number;
    patrolPoints?: Array<{ x: number; y: number }>;
    specialAbilities?: string[];
}

// Quest Assignment Events
export interface QuestAssignmentEvent {
    type: 'quest_assigned' | 'quest_unassigned' | 'node_activated' | 'node_completed' | 'assignment_expired';
    questId: string;
    nodeId?: string;
    entityId?: string;
    sceneId?: string;
    playerId?: string;
    timestamp: Date;
    metadata?: Record<string, any>;
}

// Editor interfaces
export interface AssignmentTarget {
    type: 'npc' | 'scene' | 'area' | 'spawn_point' | 'item_spawn';
    id: string;
    name: string;
    position?: { x: number; y: number; z?: number };
    sceneId?: string;
    metadata?: Record<string, any>;
}

export interface AssignmentPreview {
    assignmentId: string;
    targetType: string;
    targetName: string;
    questName: string;
    nodeName?: string;
    assignmentType: AssignmentType;
    scope: NodeScope;
    isValid: boolean;
    warnings: string[];
    errors: string[];
}

// Runtime quest state tracking
export interface ActiveQuestState {
    questId: string;
    playerId: string;
    activeNodes: string[];              // Currently active node IDs
    completedNodes: string[];           // Completed node IDs
    nodeProgress: Map<string, any>;     // Progress data per node
    assignments: NodeAssignment[];      // Active node assignments for this quest
    startedAt: Date;
    lastUpdated: Date;
}

// Quest Assignment Manager interface
export interface QuestAssignmentManager {
    // Assignment management
    assignQuestToNPC(questId: string, npcId: string, sceneId?: string): Promise<QuestAssignment>;
    assignNodeToScene(questId: string, nodeId: string, sceneId: string, position?: { x: number; y: number }): Promise<NodeAssignment>;
    assignNodeToNPC(questId: string, nodeId: string, npcId: string): Promise<NodeAssignment>;
    assignNodeToArea(questId: string, nodeId: string, sceneId: string, area: { x: number; y: number; radius: number }): Promise<NodeAssignment>;
    
    // Assignment queries
    getAssignmentsForQuest(questId: string): Promise<QuestAssignment[]>;
    getNodeAssignmentsForQuest(questId: string): Promise<NodeAssignment[]>;
    getAssignmentsForNPC(npcId: string): Promise<QuestAssignment[]>;
    getAssignmentsForScene(sceneId: string): Promise<(QuestAssignment | NodeAssignment)[]>;
    
    // Runtime operations
    activateQuest(playerId: string, questId: string): Promise<ActiveQuestState>;
    deactivateQuest(playerId: string, questId: string): Promise<void>;
    updateNodeProgress(playerId: string, questId: string, nodeId: string, progress: any): Promise<void>;
    
    // Editor support
    getAvailableTargets(sceneId: string, targetType: string): Promise<AssignmentTarget[]>;
    previewAssignment(questId: string, nodeId: string, target: AssignmentTarget): Promise<AssignmentPreview>;
    validateAssignment(assignment: NodeAssignment): Promise<{ valid: boolean; errors: string[]; warnings: string[] }>;
}
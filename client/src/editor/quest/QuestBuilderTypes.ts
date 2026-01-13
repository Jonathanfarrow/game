/**
 * Type definitions for the visual quest builder
 * Defines nodes, connections, and quest templates
 */

export enum NodeType {
    START = 'start',
    END = 'end',
    OBJECTIVE = 'objective',
    CONDITION = 'condition',
    REWARD = 'reward',
    BRANCH = 'branch',
    DELAY = 'delay',
    SPAWN_ENEMY = 'spawn_enemy',
    SCENE_TRANSITION = 'scene_transition',
    TRIGGER_EVENT = 'trigger_event'
}

export enum QuestEditorState {
    SELECT = 'select',
    CONNECT = 'connect',
    PAN = 'pan'
}

export interface QuestNode {
    id: string;
    type: NodeType;
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    data: any;
    inputs: string[];
    outputs: string[];
    graphics: Phaser.GameObjects.Graphics;
    titleText: Phaser.GameObjects.Text | null;
    selected: boolean;
}

export interface QuestConnection {
    id: string;
    fromNodeId: string;
    toNodeId: string;
    fromOutput: string;
    toInput: string;
    graphics: Phaser.GameObjects.Graphics;
}

export interface QuestObjectiveNode {
    type: 'kill_entity' | 'collect_item' | 'talk_to_npc' | 'reach_location' | 'use_item' | 'craft_item' | 'defeat_boss' | 'survive_time' | 'escort_npc' | 'custom';
    title: string;
    description: string;
    target: string;
    quantity: number;
    required: boolean;
    conditions: QuestCondition[];
    sceneId?: string; // Which scene this objective takes place in
    spawnEnemies?: EnemySpawn[]; // Enemies to spawn for this objective
    metadata?: Record<string, any>;
}

export interface QuestCondition {
    type: 'has_item' | 'has_flag' | 'level_requirement' | 'time_of_day' | 'location' | 'custom';
    target: string;
    operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains';
    value: any;
    metadata?: Record<string, any>;
}

export interface QuestRewardNode {
    type: 'item' | 'experience' | 'currency' | 'flag' | 'unlock_area' | 'title';
    itemId?: string;
    quantity?: number;
    experience?: number;
    currency?: number;
    flagName?: string;
    flagValue?: any;
    metadata?: Record<string, any>;
}

export interface QuestTemplate {
    id: string;
    name: string;
    description: string;
    version: number;
    nodes: Array<{
        id: string;
        type: NodeType;
        position: { x: number; y: number };
        data: any;
    }>;
    connections: Array<{
        id: string;
        fromNodeId: string;
        toNodeId: string;
        fromOutput: string;
        toInput: string;
    }>;
    metadata?: {
        category?: string;
        difficulty?: string;
        estimatedDuration?: number;
        maxParticipants?: number;
        isRepeatable?: boolean;
        tags?: string[];
    };
}

export interface QuestValidationResult {
    valid: boolean;
    errors: string[];
    warnings: string[];
}

export interface NodePaletteItem {
    type: NodeType;
    name: string;
    description: string;
    icon: string;
    category: string;
}

// Node data interfaces for different node types

export interface StartNodeData {
    questName: string;
    questDescription: string;
    category: string;
    difficulty: string;
    autoAccept: boolean;
    npcGiver?: string;
    requirements: QuestRequirement[];
    timeLimit?: number;
    maxParticipants?: number;
    isRepeatable: boolean;
    cooldownHours?: number;
}

export interface ObjectiveNodeData {
    objectiveType: string;
    title: string;
    description: string;
    target: string;
    quantity: number;
    required: boolean;
    conditions: QuestCondition[];
    hideFromPlayer: boolean;
    successMessage?: string;
    failureMessage?: string;
}

export interface ConditionNodeData {
    conditionType: string;
    target: string;
    operator: string;
    value: any;
    description: string;
    errorMessage?: string;
}

export interface RewardNodeData {
    rewardType: string;
    itemId?: string;
    quantity?: number;
    experience?: number;
    currency?: number;
    flagName?: string;
    flagValue?: any;
    title?: string;
    description: string;
    optional: boolean;
}

export interface BranchNodeData {
    branchType: 'random' | 'condition' | 'player_choice';
    conditions: QuestCondition[];
    weights?: number[]; // For random branching
    choices?: Array<{
        text: string;
        description: string;
        requirements?: QuestCondition[];
    }>; // For player choice branching
}

export interface DelayNodeData {
    delayType: 'fixed_time' | 'game_time' | 'real_time' | 'condition_wait';
    duration?: number; // in seconds
    condition?: QuestCondition;
    description: string;
    skippable: boolean;
}

export interface SpawnEnemyNodeData {
    enemyType: string;
    sceneId: string;
    spawnPoints: Array<{ x: number; y: number; z?: number }>;
    quantity: number;
    level?: number;
    behavior: 'patrol' | 'guard' | 'aggressive' | 'passive' | 'scripted';
    spawnCondition?: QuestCondition;
    despawnOnComplete: boolean;
    lootOverrides: Array<{ itemId: string; chance: number; quantity: number }>;
    aiScript?: string;
    respawnTime?: number; // seconds
    maxSpawns?: number;
    triggerRadius?: number; // distance from player to trigger spawn
    description: string;
}

export interface SceneTransitionNodeData {
    fromSceneId: string;
    toSceneId: string;
    triggerType: 'automatic' | 'player_action' | 'quest_progress' | 'item_use';
    triggerCondition?: QuestCondition;
    transitionEffect: 'fade' | 'teleport' | 'walk' | 'cutscene';
    playerSpawnPoint: { x: number; y: number; z?: number };
    preserveInventory: boolean;
    preserveParty: boolean;
    cutsceneId?: string;
    loadingText?: string;
    description: string;
}

export interface TriggerEventNodeData {
    eventType: 'cutscene' | 'dialogue' | 'sound' | 'particle_effect' | 'weather_change' | 'time_change' | 'custom';
    eventId: string;
    sceneId?: string;
    parameters: Record<string, any>;
    delay: number;
    condition?: QuestCondition;
    repeatable: boolean;
    triggerOnce: boolean;
    priority: number; // for event ordering
    description: string;
}

export interface QuestRequirement {
    type: 'level' | 'quest_completed' | 'item_possession' | 'flag_value' | 'class' | 'time_played';
    level?: number;
    questId?: string;
    itemId?: string;
    quantity?: number;
    flagName?: string;
    flagValue?: any;
    className?: string;
    timePlayedHours?: number;
}

// Enemy spawning interface
export interface EnemySpawn {
    enemyType: string; // e.g., 'goblin', 'orc', 'boss_dragon'
    position: { x: number; y: number; z?: number };
    quantity: number;
    level?: number;
    behavior?: 'patrol' | 'guard' | 'aggressive' | 'passive' | 'scripted';
    spawnCondition?: QuestCondition;
    despawnOnComplete?: boolean;
    lootOverrides?: Array<{ itemId: string; chance: number; quantity: number }>;
    aiScript?: string;
    metadata?: Record<string, any>;
}

// Scene transition interface
export interface SceneTransition {
    fromSceneId: string;
    toSceneId: string;
    triggerType: 'automatic' | 'player_action' | 'quest_progress' | 'item_use';
    triggerCondition?: QuestCondition;
    transitionEffect?: 'fade' | 'teleport' | 'walk' | 'cutscene';
    playerSpawnPoint?: { x: number; y: number; z?: number };
    preserveInventory: boolean;
    preserveParty: boolean;
    metadata?: Record<string, any>;
}

// Event trigger interface
export interface EventTrigger {
    eventType: 'cutscene' | 'dialogue' | 'sound' | 'particle_effect' | 'weather_change' | 'time_change' | 'custom';
    eventId: string;
    parameters?: Record<string, any>;
    delay?: number;
    condition?: QuestCondition;
    repeatable?: boolean;
    metadata?: Record<string, any>;
}

// Editor UI interfaces

export interface PropertyField {
    name: string;
    label: string;
    type: 'text' | 'number' | 'boolean' | 'select' | 'textarea' | 'array' | 'object';
    value: any;
    options?: Array<{ value: any; label: string }>;
    placeholder?: string;
    description?: string;
    required?: boolean;
    min?: number;
    max?: number;
    step?: number;
}

export interface PropertyPanel {
    nodeId: string;
    nodeType: NodeType;
    title: string;
    fields: PropertyField[];
}

export interface ToolbarButton {
    id: string;
    name: string;
    icon: string;
    tooltip: string;
    action: () => void;
    active?: boolean;
}

export interface ContextMenuItem {
    id: string;
    label: string;
    icon?: string;
    action: () => void;
    separator?: boolean;
    submenu?: ContextMenuItem[];
}

// Export/Import interfaces

export interface ExportedQuest {
    template: QuestTemplate;
    metadata: {
        createdAt: Date;
        createdBy: string;
        version: string;
        editorVersion: string;
    };
}

export interface QuestLibraryItem {
    id: string;
    name: string;
    description: string;
    category: string;
    difficulty: string;
    tags: string[];
    thumbnail?: string;
    rating: number;
    downloads: number;
    createdAt: Date;
    updatedAt: Date;
    author: string;
}

// Validation and error interfaces

export interface NodeValidationError {
    nodeId: string;
    errorType: 'missing_connection' | 'invalid_data' | 'circular_reference' | 'unreachable_node';
    message: string;
    severity: 'error' | 'warning';
}

export interface QuestFlowAnalysis {
    entryPoints: string[];
    exitPoints: string[];
    unreachableNodes: string[];
    circularReferences: Array<{ nodes: string[]; type: string }>;
    criticalPath: string[];
    estimatedDuration: number;
    complexity: number;
}

// Animation and visual interfaces

export interface NodeAnimation {
    nodeId: string;
    type: 'highlight' | 'pulse' | 'shake' | 'glow';
    duration: number;
    color?: number;
    intensity?: number;
}

export interface ConnectionAnimation {
    connectionId: string;
    type: 'flow' | 'highlight' | 'pulse';
    duration: number;
    color?: number;
    speed?: number;
}

// Undo/Redo system interfaces

export interface EditorAction {
    type: 'create_node' | 'delete_node' | 'move_node' | 'edit_node' | 'create_connection' | 'delete_connection';
    timestamp: Date;
    data: any;
    inverse?: EditorAction;
}

export interface EditorHistory {
    actions: EditorAction[];
    currentIndex: number;
    maxSize: number;
}

// Collaboration interfaces (for future multiplayer editing)

export interface CollaborationCursor {
    userId: string;
    username: string;
    color: number;
    position: { x: number; y: number };
    timestamp: Date;
}

export interface CollaborationEvent {
    type: 'cursor_move' | 'node_select' | 'node_edit' | 'user_join' | 'user_leave';
    userId: string;
    data: any;
    timestamp: Date;
}
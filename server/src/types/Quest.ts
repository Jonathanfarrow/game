/**
 * Quest type definitions
 * Comprehensive quest system supporting multiplayer, branching narratives, and dynamic objectives
 */

export interface QuestObjective {
    id: string;
    type: ObjectiveType;
    title: string;
    description: string;
    required: boolean;
    completed: boolean;
    progress: number;
    maxProgress: number;
    conditions: ObjectiveCondition[];
    rewards?: QuestReward[];
}

export interface ObjectiveCondition {
    id: string;
    type: ConditionType;
    target: string; // Entity ID, item ID, location, etc.
    value: number | string | boolean;
    operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains';
    metadata?: Record<string, any>;
}

export interface QuestReward {
    type: RewardType;
    itemId?: string;
    quantity?: number;
    experience?: number;
    currency?: number;
    flagName?: string;
    flagValue?: any;
    metadata?: Record<string, any>;
}

export interface Quest {
    id: string;
    world_id: number;
    name: string;
    description: string;
    category: QuestCategory;
    difficulty: QuestDifficulty;
    requirements: QuestRequirement[];
    objectives: QuestObjective[];
    rewards: QuestReward[];
    flags: QuestFlag[];
    max_participants?: number; // null = unlimited
    is_repeatable: boolean;
    cooldown_hours?: number;
    auto_accept: boolean;
    npc_giver_id?: string;
    start_dialogue?: string;
    completion_dialogue?: string;
    abandonment_allowed: boolean;
    time_limit_minutes?: number;
    created_at: Date;
    updated_at: Date;
    metadata: Record<string, any>;
}

export interface QuestRequirement {
    type: RequirementType;
    level?: number;
    questId?: string; // Must complete this quest first
    flagName?: string;
    flagValue?: any;
    itemId?: string;
    quantity?: number;
    className?: string;
    metadata?: Record<string, any>;
}

export interface QuestFlag {
    name: string;
    value: any;
    description?: string;
}

export interface QuestInstance {
    id: string;
    quest_id: string;
    world_id: number;
    participants: QuestParticipant[];
    objectives: QuestObjectiveState[];
    state: QuestState;
    started_at: Date;
    expires_at?: Date;
    completed_at?: Date;
    failed_at?: Date;
    metadata: Record<string, any>;
}

export interface QuestParticipant {
    player_id: number;
    role: ParticipantRole;
    joined_at: Date;
    contribution_score: number;
    individual_objectives: string[]; // Objective IDs only this player must complete
}

export interface QuestObjectiveState {
    objective_id: string;
    progress: number;
    completed: boolean;
    completed_by?: number[]; // Player IDs who completed this objective
    completed_at?: Date;
    metadata: Record<string, any>;
}

// === Enums ===

export enum QuestCategory {
    MAIN_STORY = 'main_story',
    SIDE_QUEST = 'side_quest',
    DAILY = 'daily',
    WEEKLY = 'weekly',
    EVENT = 'event',
    GUILD = 'guild',
    PVP = 'pvp',
    EXPLORATION = 'exploration',
    CRAFTING = 'crafting',
    SOCIAL = 'social'
}

export enum QuestDifficulty {
    TRIVIAL = 'trivial',
    EASY = 'easy',
    NORMAL = 'normal',
    HARD = 'hard',
    ELITE = 'elite',
    LEGENDARY = 'legendary'
}

export enum QuestState {
    AVAILABLE = 'available',
    ACTIVE = 'active',
    COMPLETED = 'completed',
    FAILED = 'failed',
    EXPIRED = 'expired',
    ABANDONED = 'abandoned'
}

export enum ObjectiveType {
    KILL_ENTITY = 'kill_entity',
    COLLECT_ITEM = 'collect_item',
    DELIVER_ITEM = 'deliver_item',
    TALK_TO_NPC = 'talk_to_npc',
    REACH_LOCATION = 'reach_location',
    USE_ITEM = 'use_item',
    CRAFT_ITEM = 'craft_item',
    EQUIP_ITEM = 'equip_item',
    LEVEL_UP = 'level_up',
    SPEND_CURRENCY = 'spend_currency',
    PARTICIPATE_EVENT = 'participate_event',
    WAIT_TIME = 'wait_time',
    TRIGGER_CUSTOM = 'trigger_custom',
    GROUP_ACTION = 'group_action'
}

export enum ConditionType {
    ENTITY_TYPE = 'entity_type',
    ITEM_TYPE = 'item_type',
    LOCATION_AREA = 'location_area',
    TIME_OF_DAY = 'time_of_day',
    PLAYER_LEVEL = 'player_level',
    PLAYER_CLASS = 'player_class',
    HAS_ITEM = 'has_item',
    HAS_FLAG = 'has_flag',
    WORLD_EVENT_ACTIVE = 'world_event_active',
    PARTY_SIZE = 'party_size',
    CUSTOM = 'custom'
}

export enum RewardType {
    ITEM = 'item',
    EXPERIENCE = 'experience',
    CURRENCY = 'currency',
    FLAG = 'flag',
    UNLOCK_AREA = 'unlock_area',
    UNLOCK_QUEST = 'unlock_quest',
    TITLE = 'title',
    ACHIEVEMENT = 'achievement'
}

export enum RequirementType {
    LEVEL = 'level',
    QUEST_COMPLETED = 'quest_completed',
    ITEM_POSSESSION = 'item_possession',
    FLAG_VALUE = 'flag_value',
    CLASS = 'class',
    TIME_PLAYED = 'time_played'
}

export enum ParticipantRole {
    LEADER = 'leader',
    MEMBER = 'member',
    OBSERVER = 'observer'
}

// === Create/Update Types ===

export interface CreateQuestData {
    name: string;
    description: string;
    category: QuestCategory;
    difficulty: QuestDifficulty;
    world_id: number;
    requirements?: Omit<QuestRequirement, 'id'>[];
    objectives: Omit<QuestObjective, 'id' | 'completed' | 'progress'>[];
    rewards?: Omit<QuestReward, 'id'>[];
    flags?: QuestFlag[];
    max_participants?: number;
    is_repeatable?: boolean;
    cooldown_hours?: number;
    auto_accept?: boolean;
    npc_giver_id?: string;
    start_dialogue?: string;
    completion_dialogue?: string;
    abandonment_allowed?: boolean;
    time_limit_minutes?: number;
    metadata?: Record<string, any>;
}

export interface UpdateQuestData extends Partial<Omit<CreateQuestData, 'world_id'>> {}

export interface QuestProgress {
    quest_instance_id: string;
    player_id: number;
    objective_id: string;
    progress_delta: number;
    completed?: boolean;
    metadata?: Record<string, any>;
}
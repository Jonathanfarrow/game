/**
 * Game entity type definitions
 * Base types for all game entities (NPCs, items, etc.)
 */

export interface EntityPosition {
    x: number;
    y: number;
    facing?: number; // Direction entity is facing (0-360 degrees)
}

export interface BaseEntity {
    id: string;
    type: EntityType;
    name: string;
    sceneId: string;
    position: EntityPosition;
    
    // Visual representation
    spriteKey?: string;
    appearance?: any;
    
    // Behavior flags
    active: boolean;
    persistent: boolean; // Should entity persist across server restarts
    
    // Metadata
    metadata: Record<string, any>;
    created_at: Date;
    updated_at: Date;
}

export type EntityType = 
    | 'npc'
    | 'item'
    | 'spawn_point'
    | 'trigger'
    | 'decoration'
    | 'interactive_object';

export interface GameEntity extends BaseEntity {
    // Runtime state
    currentState?: any;
    
    // Interaction data
    interactions?: EntityInteraction[];
    
    // Quest related
    questGiver?: boolean;
    questCompleter?: boolean;
    relatedQuests?: string[];
    
    // Collision and physics
    collider?: {
        type: 'circle' | 'rectangle';
        radius?: number;
        width?: number;
        height?: number;
    };
}

export interface NPCEntity extends GameEntity {
    type: 'npc';
    npc_type: string;
    
    // AI and behavior
    behavior_data: {
        ai_type: 'static' | 'patrol' | 'guard' | 'merchant' | 'quest_giver';
        patrol_points?: EntityPosition[];
        guard_radius?: number;
        aggro_radius?: number;
        dialogue_tree?: any;
    };
    
    // Stats for combat NPCs
    stats?: {
        level: number;
        hp: number;
        maxHp: number;
        attack: number;
        defense: number;
        speed: number;
        xp_reward?: number;
    };
    
    // Merchant data
    shop_inventory?: {
        items: Array<{
            itemId: string;
            price: number;
            stock: number;
        }>;
    };
}

export interface ItemEntity extends GameEntity {
    type: 'item';
    item_type: string;
    
    // Item properties
    item_data: {
        stackable: boolean;
        max_stack?: number;
        rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
        value: number;
        consumable?: boolean;
        equipment?: {
            slot: 'weapon' | 'armor' | 'accessory';
            stats: Record<string, number>;
        };
    };
    
    // Spawn behavior
    respawn_time?: number; // milliseconds
    last_collected?: Date;
}

export interface TriggerEntity extends GameEntity {
    type: 'trigger';
    
    // Trigger configuration
    trigger_data: {
        trigger_type: 'area' | 'interaction' | 'proximity';
        trigger_radius?: number;
        trigger_once?: boolean;
        cooldown?: number;
        
        // Conditions
        conditions?: {
            required_items?: string[];
            required_quests?: string[];
            required_level?: number;
            required_flags?: string[];
        };
        
        // Effects when triggered
        effects: TriggerEffect[];
    };
    
    // State tracking
    triggered_players?: Set<number>;
    last_triggered?: Date;
}

export interface TriggerEffect {
    type: 'teleport' | 'spawn_entity' | 'set_flag' | 'start_quest' | 'give_item' | 'run_script';
    data: any;
}

export interface EntityInteraction {
    type: 'talk' | 'pickup' | 'use' | 'attack' | 'trade';
    enabled: boolean;
    requirements?: {
        items?: string[];
        level?: number;
        quests?: string[];
        flags?: string[];
    };
    cooldown?: number; // milliseconds between interactions
}

export interface CreateEntityData {
    id: string;
    type: EntityType;
    name: string;
    sceneId: string;
    position: EntityPosition;
    spriteKey?: string;
    metadata?: Record<string, any>;
    
    // Type-specific data
    behavior_data?: any;
    item_data?: any;
    trigger_data?: any;
}
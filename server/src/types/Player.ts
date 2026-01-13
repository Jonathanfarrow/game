/**
 * Player type definitions
 * Core data structures for player entities
 */

export interface PlayerPosition {
    x: number;
    y: number;
    sceneId: string;
    facing?: number;
}

export interface PlayerStats {
    level: number;
    xp: number;
    hp: number;
    maxHp: number;
    attack: number;
    defense: number;
    speed: number;
}

export interface PlayerInventory {
    items: Record<string, number>;  // itemId -> quantity
    gold: number;
    maxSlots: number;
}

export interface PlayerAppearance {
    body: number;
    hair: number;
    hairColor: number;
    skin: number;
}

export interface Player {
    id: number;
    user_id: string;
    username: string;
    world_id: number;
    
    // Current state
    position: PlayerPosition;
    stats: PlayerStats;
    inventory: PlayerInventory;
    appearance: PlayerAppearance;
    
    // Progression
    flags: string[];
    variables: Record<string, any>;
    reputation: Record<string, number>;  // npcId -> reputation value
    
    // Meta
    last_active: Date;
    total_playtime: number;
    online: boolean;
    created_at: Date;
}

export interface PlayerState {
    position?: PlayerPosition;
    stats?: PlayerStats;
    inventory?: PlayerInventory;
    flags?: string[];
    variables?: Record<string, any>;
    reputation?: Record<string, number>;
}

export interface CreatePlayerData {
    user_id: string;
    username: string;
    world_id: number;
    position?: PlayerPosition;
    stats?: PlayerStats;
    appearance?: PlayerAppearance;
    flags?: string[];
    variables?: Record<string, any>;
}

export interface PlayerSummary {
    id: number;
    username: string;
    level: number;
    online: boolean;
    last_active: Date;
    scene_id: string;
}
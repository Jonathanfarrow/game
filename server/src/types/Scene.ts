/**
 * Scene type definitions
 * Data structures for game scenes/maps
 */

export interface SceneConnection {
    targetSceneId: string;
    triggerType: 'door' | 'portal' | 'area' | 'item_use';
    triggerPosition: { x: number; y: number };
    targetPosition: { x: number; y: number };
    requirements?: {
        questIds?: string[];
        itemIds?: string[];
        level?: number;
        flags?: string[];
    };
}

export interface TilemapData {
    width: number;
    height: number;
    tileWidth: number;
    tileHeight: number;
    tileset: string;
    tiles: number[][];
    layers?: any[];
}

export interface EntityPlacement {
    id: string;
    type: 'npc' | 'item' | 'spawn_point' | 'trigger';
    position: { x: number; y: number };
    data: any;
}

export interface Scene {
    id: string;
    worldId: number;
    name: string;
    description?: string;
    type?: string;
    bounds?: { x: number; y: number; width: number; height: number };
    
    tilemap_data?: TilemapData;
    entities?: EntityPlacement[];
    connections?: SceneConnection[];
    
    metadata: {
        spawn_point?: { x: number; y: number };
        safe_zone?: boolean;
        max_players?: number;
        level_range?: { min: number; max: number };
        [key: string]: any;
    };
    active?: boolean;
    created_at?: Date;
    updated_at?: Date;
}

export interface CreateSceneData {
    id: string;
    world_id: number;
    name: string;
    description?: string;
    type?: string;
    bounds?: any;
    tilemap_data?: TilemapData;
    entities?: EntityPlacement[];
    connections?: SceneConnection[];
    metadata?: Record<string, any>;
}
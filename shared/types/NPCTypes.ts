/**
 * Shared NPC types for client and server
 */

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

export interface NPCTemplate {
    id: string;
    name: string;
    sprite: string;
    defaultBehavior: NPCProperties['behavior'];
    defaultProperties?: Partial<NPCProperties>;
}
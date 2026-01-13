/**
 * World event type definitions
 * Dynamic events that occur in the game world
 */

export interface WorldEvent {
    id: string;
    world_id: number;
    name: string;
    description: string;
    category: 'crisis' | 'celebration' | 'discovery' | 'conflict' | 'seasonal' | 'player_driven';
    
    // Event configuration
    event_data: WorldEventData;
    affected_scenes: string[];
    
    // State
    state: 'pending' | 'active' | 'completed' | 'cancelled';
    current_phase: number;
    
    // Timing
    start_time: Date;
    end_time?: Date;
    duration_seconds?: number;
    
    // Participation
    participants: number[]; // player IDs
    results: WorldEventResults;
    
    created_at: Date;
}

export interface WorldEventData {
    event_type: 'scheduled' | 'triggered' | 'random' | 'player_driven';
    
    // Participation limits
    min_participants?: number;
    max_participants?: number;
    
    // Event phases
    phases: EventPhase[];
    
    // Eligibility requirements
    requirements?: {
        min_level?: number;
        max_level?: number;
        required_quests?: string[];
        required_items?: string[];
        required_flags?: string[];
    };
    
    // Rewards
    rewards?: EventRewards;
    
    // Failure consequences
    failure_effects?: WorldEventEffect[];
}

export interface EventPhase {
    id: string;
    name: string;
    description: string;
    duration_seconds: number;
    
    // Objectives for this phase
    objectives: EventObjective[];
    
    // Conditions for phase completion
    success_conditions: EventCondition[];
    failure_conditions: EventCondition[];
    
    // Effects when phase starts/completes
    start_effects: WorldEventEffect[];
    success_effects: WorldEventEffect[];
    failure_effects: WorldEventEffect[];
}

export interface EventObjective {
    id: string;
    type: 'kill' | 'collect' | 'protect' | 'reach' | 'survive' | 'craft';
    description: string;
    
    // Objective parameters
    target?: string;
    quantity: number;
    current_progress: number;
    
    // Location constraints
    scene_id?: string;
    area?: { x: number; y: number; radius: number };
    
    // Sharing mode
    sharing: 'individual' | 'collaborative' | 'competitive';
    
    // Rewards for completing this objective
    rewards?: EventRewards;
}

export interface EventCondition {
    type: 'objective_complete' | 'time_limit' | 'player_count' | 'resource_threshold';
    data: any;
    
    // Logic operators
    operator?: 'and' | 'or' | 'not';
    conditions?: EventCondition[]; // Nested conditions
}

export interface WorldEventEffect {
    type: 'spawn_entities' | 'modify_scene' | 'set_world_flag' | 'broadcast_message' | 'trigger_quest' | 'give_rewards';
    target?: 'all_players' | 'participants' | 'scene' | 'world';
    data: any;
}

export interface EventRewards {
    xp?: number;
    gold?: number;
    items?: Array<{
        item_id: string;
        quantity: number;
        chance: number; // 0-1 probability
    }>;
    titles?: string[];
    flags?: string[];
    reputation?: Record<string, number>; // faction -> reputation change
}

export interface WorldEventResults {
    success: boolean;
    completed_phases: string[];
    participant_contributions: Record<number, ParticipantContribution>; // playerId -> contribution
    final_scores?: Record<number, number>;
    distributed_rewards: boolean;
}

export interface ParticipantContribution {
    player_id: number;
    objectives_completed: string[];
    damage_dealt?: number;
    items_contributed?: Record<string, number>;
    time_participated: number; // milliseconds
    final_score: number;
}

export interface CreateWorldEventData {
    id: string;
    world_id: number;
    name: string;
    description: string;
    category: WorldEvent['category'];
    event_data: WorldEventData;
    affected_scenes?: string[];
    duration_seconds?: number;
}

export interface EventParticipation {
    player_id: number;
    event_id: string;
    participation_type: 'active' | 'passive' | 'observer';
    joined_at: Date;
    contribution: ParticipantContribution;
}
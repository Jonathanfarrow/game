import { Logger } from '../utils/Logger';
import { GameWorld } from '../core/GameWorld';
import { WorldEvent, CreateWorldEventData } from '../types/WorldEvent';

/**
 * Simple World Event Management System
 * Handles basic creation and lifecycle of world events
 */
export class WorldEventManager {
    private static instance: WorldEventManager;
    private logger = Logger.getInstance();
    private gameWorld!: GameWorld;
    
    private activeEvents: Map<string, WorldEvent> = new Map();
    
    private constructor() {}

    static getInstance(): WorldEventManager {
        if (!WorldEventManager.instance) {
            WorldEventManager.instance = new WorldEventManager();
        }
        return WorldEventManager.instance;
    }

    async initialize(gameWorld: GameWorld): Promise<void> {
        this.gameWorld = gameWorld;
        this.logger.info('World Event Manager initialized');
    }

    /**
     * Create a new world event
     */
    async createEvent(eventData: CreateWorldEventData): Promise<WorldEvent> {
        const event: WorldEvent = {
            id: eventData.id,
            world_id: eventData.world_id,
            name: eventData.name,
            description: eventData.description,
            category: eventData.category,
            event_data: eventData.event_data,
            affected_scenes: eventData.affected_scenes || [],
            state: 'pending',
            current_phase: 0,
            start_time: new Date(),
            duration_seconds: eventData.duration_seconds,
            participants: [],
            results: {
                success: false,
                completed_phases: [],
                participant_contributions: {},
                distributed_rewards: false
            },
            created_at: new Date()
        };

        this.activeEvents.set(event.id, event);
        this.logger.info(`Created world event: ${event.id}`);
        
        return event;
    }

    /**
     * Start a world event
     */
    async startEvent(eventId: string): Promise<boolean> {
        const event = this.activeEvents.get(eventId);
        if (!event) {
            this.logger.error(`Event ${eventId} not found`);
            return false;
        }

        if (event.state !== 'pending') {
            this.logger.warn(`Event ${eventId} cannot be started (current state: ${event.state})`);
            return false;
        }

        event.state = 'active';
        event.start_time = new Date();
        
        this.logger.info(`Started world event: ${eventId}`);
        return true;
    }

    /**
     * End a world event
     */
    async endEvent(eventId: string, success: boolean): Promise<void> {
        const event = this.activeEvents.get(eventId);
        if (!event) return;

        event.state = success ? 'completed' : 'cancelled';
        event.end_time = new Date();
        event.results.success = success;

        this.logger.info(`Ended world event: ${eventId} (success: ${success})`);
    }

    /**
     * Add a player to a world event
     */
    async addParticipant(eventId: string, playerId: number): Promise<boolean> {
        const event = this.activeEvents.get(eventId);
        if (!event || event.state !== 'active') {
            return false;
        }

        if (!event.participants.includes(playerId)) {
            event.participants.push(playerId);
            this.logger.debug(`Player ${playerId} joined event ${eventId}`);
        }

        return true;
    }

    /**
     * Remove a player from a world event
     */
    async removeParticipant(eventId: string, playerId: number): Promise<void> {
        const event = this.activeEvents.get(eventId);
        if (!event) return;

        const index = event.participants.indexOf(playerId);
        if (index > -1) {
            event.participants.splice(index, 1);
            this.logger.debug(`Player ${playerId} left event ${eventId}`);
        }
    }

    /**
     * Get all active events
     */
    getActiveEvents(): WorldEvent[] {
        return Array.from(this.activeEvents.values()).filter(event => event.state === 'active');
    }

    /**
     * Get a specific event
     */
    getEvent(eventId: string): WorldEvent | null {
        return this.activeEvents.get(eventId) || null;
    }
}
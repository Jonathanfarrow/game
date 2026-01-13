import { Logger } from '../utils/Logger';
import { QuestEngine } from './QuestEngine';
import { GameWorld } from '../core/GameWorld';
import { Player } from '../types/Player';
import { NPCEntity } from '../types/GameEntity';
import { WorldEvent } from '../types/WorldEvent';

/**
 * Quest trigger system for event-driven quest progression
 * Listens to game events and updates relevant quest progress
 */
export class QuestTriggers {
    private static instance: QuestTriggers;
    private logger = Logger.getInstance();
    private questEngine: QuestEngine;
    private gameWorld!: GameWorld;
    private eventListeners: Map<string, Set<Function>> = new Map();

    private constructor() {
        this.questEngine = QuestEngine.getInstance();
    }

    static getInstance(): QuestTriggers {
        if (!QuestTriggers.instance) {
            QuestTriggers.instance = new QuestTriggers();
        }
        return QuestTriggers.instance;
    }

    async initialize(gameWorld: GameWorld): Promise<void> {
        this.gameWorld = gameWorld;
        
        // Register core game event listeners
        this.registerCoreEventListeners();
        
        this.logger.info('Quest triggers initialized');
    }

    // === Event Registration ===

    registerEventListener(eventType: string, callback: Function): void {
        if (!this.eventListeners.has(eventType)) {
            this.eventListeners.set(eventType, new Set());
        }
        this.eventListeners.get(eventType)!.add(callback);
    }

    unregisterEventListener(eventType: string, callback: Function): void {
        const listeners = this.eventListeners.get(eventType);
        if (listeners) {
            listeners.delete(callback);
            if (listeners.size === 0) {
                this.eventListeners.delete(eventType);
            }
        }
    }

    // === Core Event Handlers ===

    private registerCoreEventListeners(): void {
        // Player movement triggers
        this.registerEventListener('player:move', this.handlePlayerMovement.bind(this));
        this.registerEventListener('player:scene_change', this.handleSceneChange.bind(this));
        
        // Combat triggers
        this.registerEventListener('entity:killed', this.handleEntityKilled.bind(this));
        this.registerEventListener('player:take_damage', this.handlePlayerDamage.bind(this));
        this.registerEventListener('player:deal_damage', this.handlePlayerAttack.bind(this));
        
        // Item triggers
        this.registerEventListener('item:pickup', this.handleItemPickup.bind(this));
        this.registerEventListener('item:drop', this.handleItemDrop.bind(this));
        this.registerEventListener('item:use', this.handleItemUse.bind(this));
        this.registerEventListener('item:craft', this.handleItemCraft.bind(this));
        this.registerEventListener('item:equip', this.handleItemEquip.bind(this));
        this.registerEventListener('item:unequip', this.handleItemUnequip.bind(this));
        
        // NPC triggers
        this.registerEventListener('npc:interact', this.handleNPCInteraction.bind(this));
        this.registerEventListener('npc:dialogue_start', this.handleDialogueStart.bind(this));
        this.registerEventListener('npc:dialogue_end', this.handleDialogueEnd.bind(this));
        
        // World event triggers
        this.registerEventListener('world_event:start', this.handleWorldEventStart.bind(this));
        this.registerEventListener('world_event:phase_change', this.handleWorldEventPhaseChange.bind(this));
        this.registerEventListener('world_event:participate', this.handleWorldEventParticipation.bind(this));
        this.registerEventListener('world_event:complete', this.handleWorldEventComplete.bind(this));
        
        // Social triggers
        this.registerEventListener('player:level_up', this.handlePlayerLevelUp.bind(this));
        this.registerEventListener('player:join_party', this.handlePartyJoin.bind(this));
        this.registerEventListener('player:leave_party', this.handlePartyLeave.bind(this));
        
        // Time-based triggers
        this.registerEventListener('time:day_change', this.handleDayChange.bind(this));
        this.registerEventListener('time:hour_change', this.handleHourChange.bind(this));
        
        // Custom event triggers
        this.registerEventListener('custom:trigger', this.handleCustomTrigger.bind(this));
    }

    // === Event Emission ===

    async emitEvent(eventType: string, data: any): Promise<void> {
        const listeners = this.eventListeners.get(eventType);
        if (listeners) {
            const promises = Array.from(listeners).map(listener => {
                try {
                    return listener(data);
                } catch (error) {
                    this.logger.error(`Error in event listener for ${eventType}:`, error);
                    return null;
                }
            });
            await Promise.allSettled(promises);
        }
    }

    // === Specific Event Handlers ===

    private async handlePlayerMovement(data: { playerId: number; from: { x: number; y: number }; to: { x: number; y: number }; sceneId: string }): Promise<void> {
        // Check for location-based quest objectives
        await this.questEngine.handleLocationReached(data.playerId, data.sceneId, data.to);
        
        // Check for area-based triggers
        await this.checkAreaTriggers(data.playerId, data.to, data.sceneId);
    }

    private async handleSceneChange(data: { playerId: number; fromScene: string; toScene: string }): Promise<void> {
        // Handle scene transition quests
        await this.questEngine.handlePlayerAction(data.playerId, 'scene_transition', {
            fromScene: data.fromScene,
            toScene: data.toScene,
            timestamp: Date.now()
        });
    }

    private async handleEntityKilled(data: { playerId: number; entityId: string; entityType: string; level?: number; metadata?: any }): Promise<void> {
        await this.questEngine.handleEntityKill(data.playerId, data.entityId, data.entityType);
        
        // Also trigger for specific entity kills
        await this.questEngine.handlePlayerAction(data.playerId, 'kill_specific_entity', {
            entityId: data.entityId,
            entityType: data.entityType,
            level: data.level,
            ...data.metadata
        });
    }

    private async handlePlayerDamage(data: { playerId: number; damage: number; sourceType: string; sourceId?: string }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'take_damage', {
            damage: data.damage,
            sourceType: data.sourceType,
            sourceId: data.sourceId,
            timestamp: Date.now()
        });
    }

    private async handlePlayerAttack(data: { playerId: number; targetId: string; damage: number; ability?: string }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'deal_damage', {
            targetId: data.targetId,
            damage: data.damage,
            ability: data.ability,
            timestamp: Date.now()
        });
    }

    private async handleItemPickup(data: { playerId: number; itemId: string; quantity: number; source?: string }): Promise<void> {
        await this.questEngine.handleItemCollection(data.playerId, data.itemId, data.quantity);
    }

    private async handleItemDrop(data: { playerId: number; itemId: string; quantity: number; location: { x: number; y: number } }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'drop_item', {
            itemId: data.itemId,
            quantity: data.quantity,
            location: data.location,
            timestamp: Date.now()
        });
    }

    private async handleItemUse(data: { playerId: number; itemId: string; target?: string; location?: { x: number; y: number } }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'use_item', {
            itemId: data.itemId,
            target: data.target,
            location: data.location,
            timestamp: Date.now()
        });
    }

    private async handleItemCraft(data: { playerId: number; itemId: string; quantity: number; materials: Array<{ itemId: string; quantity: number }> }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'craft_item', {
            itemId: data.itemId,
            quantity: data.quantity,
            materials: data.materials,
            timestamp: Date.now()
        });
    }

    private async handleItemEquip(data: { playerId: number; itemId: string; slot: string }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'equip_item', {
            itemId: data.itemId,
            slot: data.slot,
            timestamp: Date.now()
        });
    }

    private async handleItemUnequip(data: { playerId: number; itemId: string; slot: string }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'unequip_item', {
            itemId: data.itemId,
            slot: data.slot,
            timestamp: Date.now()
        });
    }

    private async handleNPCInteraction(data: { playerId: number; npcId: string; interactionType: string; metadata?: any }): Promise<void> {
        await this.questEngine.handleNPCInteraction(data.playerId, data.npcId);
        
        // Handle specific interaction types
        await this.questEngine.handlePlayerAction(data.playerId, `npc_${data.interactionType}`, {
            npcId: data.npcId,
            interactionType: data.interactionType,
            ...data.metadata,
            timestamp: Date.now()
        });
    }

    private async handleDialogueStart(data: { playerId: number; npcId: string; dialogueId: string }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'start_dialogue', {
            npcId: data.npcId,
            dialogueId: data.dialogueId,
            timestamp: Date.now()
        });
    }

    private async handleDialogueEnd(data: { playerId: number; npcId: string; dialogueId: string; choices?: string[] }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'complete_dialogue', {
            npcId: data.npcId,
            dialogueId: data.dialogueId,
            choices: data.choices,
            timestamp: Date.now()
        });
    }

    private async handleWorldEventStart(data: { event: WorldEvent; participants?: number[] }): Promise<void> {
        if (data.participants) {
            for (const playerId of data.participants) {
                await this.questEngine.handlePlayerAction(playerId, 'world_event_start', {
                    eventId: data.event.id,
                    eventName: data.event.name,
                    eventType: data.event.event_data.event_type,
                    timestamp: Date.now()
                });
            }
        }
        
        await this.questEngine.handleWorldEvent(data.event);
    }

    private async handleWorldEventPhaseChange(data: { event: WorldEvent; oldPhase: number; newPhase: number; participants: number[] }): Promise<void> {
        for (const playerId of data.participants) {
            await this.questEngine.handlePlayerAction(playerId, 'world_event_phase_change', {
                eventId: data.event.id,
                eventName: data.event.name,
                oldPhase: data.oldPhase,
                newPhase: data.newPhase,
                timestamp: Date.now()
            });
        }
    }

    private async handleWorldEventParticipation(data: { playerId: number; event: WorldEvent; action: string; contribution: number }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'participate_world_event', {
            eventId: data.event.id,
            eventName: data.event.name,
            action: data.action,
            contribution: data.contribution,
            timestamp: Date.now()
        });
    }

    private async handleWorldEventComplete(data: { event: WorldEvent; participants: number[]; winners?: number[] }): Promise<void> {
        for (const playerId of data.participants) {
            const isWinner = data.winners ? data.winners.includes(playerId) : false;
            await this.questEngine.handlePlayerAction(playerId, 'world_event_complete', {
                eventId: data.event.id,
                eventName: data.event.name,
                isWinner,
                timestamp: Date.now()
            });
        }
    }

    private async handlePlayerLevelUp(data: { playerId: number; oldLevel: number; newLevel: number }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'level_up', {
            oldLevel: data.oldLevel,
            newLevel: data.newLevel,
            timestamp: Date.now()
        });
    }

    private async handlePartyJoin(data: { playerId: number; partyId: string; partySize: number }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'join_party', {
            partyId: data.partyId,
            partySize: data.partySize,
            timestamp: Date.now()
        });
    }

    private async handlePartyLeave(data: { playerId: number; partyId: string; partySize: number }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'leave_party', {
            partyId: data.partyId,
            partySize: data.partySize,
            timestamp: Date.now()
        });
    }

    private async handleDayChange(data: { day: number; previousDay: number; worldId: number }): Promise<void> {
        // Process daily quest resets and time-based objectives
        const players = this.gameWorld.getPlayersInWorld(data.worldId);
        for (const player of players) {
            await this.questEngine.handlePlayerAction(player.id, 'day_change', {
                day: data.day,
                previousDay: data.previousDay,
                timestamp: Date.now()
            });
        }
    }

    private async handleHourChange(data: { hour: number; day: number; worldId: number }): Promise<void> {
        // Process hourly quest objectives
        const players = this.gameWorld.getPlayersInWorld(data.worldId);
        for (const player of players) {
            await this.questEngine.handlePlayerAction(player.id, 'hour_change', {
                hour: data.hour,
                day: data.day,
                timestamp: Date.now()
            });
        }
    }

    private async handleCustomTrigger(data: { playerId: number; triggerId: string; metadata: any }): Promise<void> {
        await this.questEngine.handlePlayerAction(data.playerId, 'custom_trigger', {
            triggerId: data.triggerId,
            ...data.metadata,
            timestamp: Date.now()
        });
    }

    // === Helper Methods ===

    private async checkAreaTriggers(playerId: number, position: { x: number; y: number }, sceneId: string): Promise<void> {
        // Check if player entered any special areas that should trigger quests
        const areas = await this.getSceneAreas(sceneId);
        
        for (const area of areas) {
            if (this.isPositionInArea(position, area)) {
                await this.questEngine.handlePlayerAction(playerId, 'enter_area', {
                    areaId: area.id,
                    areaName: area.name,
                    sceneId: sceneId,
                    position: position,
                    timestamp: Date.now()
                });
            }
        }
    }

    private async getSceneAreas(sceneId: string): Promise<Array<{ id: string; name: string; bounds: any }>> {
        // This would fetch area definitions from the database
        // For now, return empty array
        return [];
    }

    private isPositionInArea(position: { x: number; y: number }, area: { bounds: any }): boolean {
        // Implementation for checking if position is within area bounds
        // This would depend on your area definition format
        return false;
    }

    // === Public API for Manual Triggering ===

    async triggerPlayerAction(playerId: number, action: string, data: any): Promise<void> {
        await this.emitEvent(`player:${action}`, { playerId, ...data });
    }

    async triggerEntityEvent(entityId: string, event: string, data: any): Promise<void> {
        await this.emitEvent(`entity:${event}`, { entityId, ...data });
    }

    async triggerWorldEvent(event: string, data: any): Promise<void> {
        await this.emitEvent(`world:${event}`, data);
    }

    async triggerCustomEvent(eventType: string, data: any): Promise<void> {
        await this.emitEvent(eventType, data);
    }
}
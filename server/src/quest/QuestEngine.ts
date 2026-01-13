import { Logger } from '../utils/Logger';
import { QuestRepository } from '../persistence/repositories/QuestRepository';
import { 
    Quest, 
    QuestInstance, 
    QuestState, 
    QuestProgress,
    QuestObjective,
    ObjectiveType,
    ConditionType,
    QuestParticipant,
    ParticipantRole,
    ObjectiveCondition
} from '../types/Quest';
import { GameWorld } from '../core/GameWorld';
import { WorldEvent } from '../types/WorldEvent';
import { Player } from '../types/Player';

/**
 * Server-side quest engine with full multiplayer support
 * Handles quest progression, validation, and event-driven updates
 */
export class QuestEngine {
    private static instance: QuestEngine;
    private logger = Logger.getInstance();
    private questRepository: QuestRepository;
    private gameWorld!: GameWorld;
    private activeInstances: Map<string, QuestInstance> = new Map();
    private playerQuests: Map<number, Set<string>> = new Map(); // playerId -> instanceIds
    private questTriggers: Map<string, Set<string>> = new Map(); // eventType -> questInstanceIds

    private constructor() {
        this.questRepository = new QuestRepository();
    }

    static getInstance(): QuestEngine {
        if (!QuestEngine.instance) {
            QuestEngine.instance = new QuestEngine();
        }
        return QuestEngine.instance;
    }

    async initialize(gameWorld: GameWorld): Promise<void> {
        this.gameWorld = gameWorld;
        
        // Load all active quest instances
        await this.loadActiveQuests();
        
        this.logger.info('Quest engine initialized', {
            activeInstances: this.activeInstances.size,
            triggeredQuests: this.questTriggers.size
        });
    }

    // === Quest Management ===

    async startQuest(questId: string, playerId: number): Promise<QuestInstance | null> {
        try {
            const player = this.gameWorld.getPlayer(playerId);
            if (!player) {
                throw new Error(`Player ${playerId} not found`);
            }

            // Get quest template
            const quest = await this.questRepository.getQuestById(questId);
            
            // Validate requirements
            const canStart = await this.validateQuestRequirements(quest, player);
            if (!canStart.valid) {
                this.logger.warn('Quest requirements not met', {
                    questId,
                    playerId,
                    reason: canStart.reason
                });
                return null;
            }

            // Check if already active
            const activeQuests = this.getPlayerActiveQuests(playerId);
            if (activeQuests.some(instance => instance.quest_id === questId)) {
                this.logger.warn('Quest already active', { questId, playerId });
                return null;
            }

            // Create quest instance
            const instance = await this.questRepository.createQuestInstance(
                questId, 
                player.world_id, 
                playerId
            );

            // Register in memory
            this.registerQuestInstance(instance);

            // Notify game world and players
            // TODO: Implement broadcastToScene method in GameWorld
            // await this.gameWorld.broadcastToScene(player.position.sceneId, 'QuestStart', {
            //     instanceId: instance.id,
            //     questId,
            //     participants: instance.participants,
            //     objectives: instance.objectives
            // });

            this.logger.info('Quest started', {
                questId,
                instanceId: instance.id,
                playerId,
                playerName: player.username
            });

            return instance;

        } catch (error) {
            this.logger.error('Error starting quest:', error);
            return null;
        }
    }

    async progressQuest(progress: QuestProgress): Promise<boolean> {
        try {
            const instance = this.activeInstances.get(progress.quest_instance_id);
            if (!instance) {
                this.logger.warn('Quest instance not found', progress);
                return false;
            }

            // Validate player is participant
            const participant = instance.participants.find(p => p.player_id === progress.player_id);
            if (!participant) {
                this.logger.warn('Player not quest participant', progress);
                return false;
            }

            // Update database
            const updated = await this.questRepository.updateQuestProgress(progress);
            if (!updated) {
                return false;
            }

            // Update memory
            const objectiveState = instance.objectives.find(obj => obj.objective_id === progress.objective_id);
            if (objectiveState) {
                objectiveState.progress = Math.min(
                    objectiveState.progress + progress.progress_delta,
                    this.getObjectiveMaxProgress(instance, progress.objective_id)
                );
                
                const wasCompleted = objectiveState.completed;
                objectiveState.completed = objectiveState.progress >= this.getObjectiveMaxProgress(instance, progress.objective_id);
                
                if (!wasCompleted && objectiveState.completed) {
                    objectiveState.completed_at = new Date();
                    objectiveState.completed_by = objectiveState.completed_by || [];
                    objectiveState.completed_by.push(progress.player_id);
                }
            }

            // Check if quest is complete
            const questComplete = await this.checkQuestCompletion(instance.id);
            if (questComplete) {
                await this.completeQuest(instance.id);
            }

            // Broadcast progress update
            await this.broadcastQuestProgress(instance, progress);

            return true;

        } catch (error) {
            this.logger.error('Error progressing quest:', error);
            return false;
        }
    }

    async abandonQuest(instanceId: string, playerId: number): Promise<boolean> {
        try {
            const instance = this.activeInstances.get(instanceId);
            if (!instance) {
                return false;
            }

            // Get quest template to check if abandonment is allowed
            const quest = await this.questRepository.getQuestById(instance.quest_id);
            if (!quest.abandonment_allowed) {
                this.logger.warn('Quest abandonment not allowed', { instanceId, playerId });
                return false;
            }

            // Remove from database
            const abandoned = await this.questRepository.abandonQuestInstance(instanceId, playerId);
            if (!abandoned) {
                return false;
            }

            // Update memory
            this.unregisterPlayerFromQuest(instanceId, playerId);

            // Check if quest should be removed entirely
            if (instance.participants.length === 0) {
                this.activeInstances.delete(instanceId);
                this.removeQuestTriggers(instanceId);
            }

            this.logger.info('Quest abandoned', { instanceId, playerId });
            return true;

        } catch (error) {
            this.logger.error('Error abandoning quest:', error);
            return false;
        }
    }

    // === Event-Driven Progression ===

    async handlePlayerAction(playerId: number, action: string, data: any): Promise<void> {
        const activeQuests = this.getPlayerActiveQuests(playerId);
        
        for (const instance of activeQuests) {
            await this.processQuestAction(instance, playerId, action, data);
        }
    }

    async handleWorldEvent(event: WorldEvent): Promise<void> {
        const eventType = `world_event:${event.name}`;
        const triggeredQuests = this.questTriggers.get(eventType) || new Set();
        
        for (const instanceId of triggeredQuests) {
            const instance = this.activeInstances.get(instanceId);
            if (instance) {
                await this.processWorldEventForQuest(instance, event);
            }
        }
    }

    async handleEntityKill(playerId: number, entityId: string, entityType: string): Promise<void> {
        await this.handlePlayerAction(playerId, 'kill_entity', {
            entityId,
            entityType,
            timestamp: Date.now()
        });
    }

    async handleItemCollection(playerId: number, itemId: string, quantity: number): Promise<void> {
        await this.handlePlayerAction(playerId, 'collect_item', {
            itemId,
            quantity,
            timestamp: Date.now()
        });
    }

    async handleNPCInteraction(playerId: number, npcId: string): Promise<void> {
        await this.handlePlayerAction(playerId, 'talk_to_npc', {
            npcId,
            timestamp: Date.now()
        });
    }

    async handleLocationReached(playerId: number, locationId: string, coordinates: { x: number; y: number }): Promise<void> {
        await this.handlePlayerAction(playerId, 'reach_location', {
            locationId,
            coordinates,
            timestamp: Date.now()
        });
    }

    // === Quest State Management ===

    getPlayerActiveQuests(playerId: number): QuestInstance[] {
        const questIds = this.playerQuests.get(playerId) || new Set();
        return Array.from(questIds)
            .map(id => this.activeInstances.get(id))
            .filter(instance => instance && instance.state === QuestState.ACTIVE) as QuestInstance[];
    }

    async getQuestInstance(instanceId: string): Promise<QuestInstance | null> {
        const cached = this.activeInstances.get(instanceId);
        if (cached) {
            return cached;
        }

        // Try to load from database
        try {
            const instance = await this.questRepository.getQuestInstanceById(instanceId);
            if (instance.state === QuestState.ACTIVE) {
                this.registerQuestInstance(instance);
                return instance;
            }
        } catch (error) {
            // Instance not found or inactive
        }

        return null;
    }

    // === Private Methods ===

    private async loadActiveQuests(): Promise<void> {
        // This would need to be implemented to load from all worlds
        // For now, we'll load when players join
    }

    private registerQuestInstance(instance: QuestInstance): void {
        this.activeInstances.set(instance.id, instance);
        
        // Register participants
        for (const participant of instance.participants) {
            let playerQuests = this.playerQuests.get(participant.player_id);
            if (!playerQuests) {
                playerQuests = new Set();
                this.playerQuests.set(participant.player_id, playerQuests);
            }
            playerQuests.add(instance.id);
        }

        // Register triggers
        this.registerQuestTriggers(instance);
    }

    private registerQuestTriggers(instance: QuestInstance): void {
        // Register world event triggers
        for (const objective of instance.objectives) {
            if (objective.objective_id.includes('world_event')) {
                const eventType = `world_event:${objective.objective_id}`;
                let triggers = this.questTriggers.get(eventType);
                if (!triggers) {
                    triggers = new Set();
                    this.questTriggers.set(eventType, triggers);
                }
                triggers.add(instance.id);
            }
        }
    }

    private unregisterPlayerFromQuest(instanceId: string, playerId: number): void {
        const instance = this.activeInstances.get(instanceId);
        if (!instance) return;

        // Remove participant
        instance.participants = instance.participants.filter(p => p.player_id !== playerId);

        // Remove from player quests
        const playerQuests = this.playerQuests.get(playerId);
        if (playerQuests) {
            playerQuests.delete(instanceId);
            if (playerQuests.size === 0) {
                this.playerQuests.delete(playerId);
            }
        }
    }

    private removeQuestTriggers(instanceId: string): void {
        for (const [eventType, instanceIds] of this.questTriggers.entries()) {
            instanceIds.delete(instanceId);
            if (instanceIds.size === 0) {
                this.questTriggers.delete(eventType);
            }
        }
    }

    private async validateQuestRequirements(quest: Quest, player: Player): Promise<{ valid: boolean; reason?: string }> {
        // Check basic requirements
        for (const requirement of quest.requirements || []) {
            switch (requirement.type) {
                case 'level':
                    if (player.stats.level < (requirement.level || 0)) {
                        return { valid: false, reason: `Requires level ${requirement.level}` };
                    }
                    break;
                
                case 'quest_completed':
                    // Would need to check completed quests
                    break;
                
                // Add other requirement validations
            }
        }

        return { valid: true };
    }

    private async processQuestAction(instance: QuestInstance, playerId: number, action: string, data: any): Promise<void> {
        // Get quest template for objective definitions
        const quest = await this.questRepository.getQuestById(instance.quest_id);
        
        for (const objective of quest.objectives) {
            if (this.shouldProcessObjectiveForAction(objective, action, data)) {
                const progress = this.calculateProgress(objective, action, data);
                if (progress > 0) {
                    await this.progressQuest({
                        quest_instance_id: instance.id,
                        player_id: playerId,
                        objective_id: objective.id,
                        progress_delta: progress,
                        metadata: { action, ...data }
                    });
                }
            }
        }
    }

    private shouldProcessObjectiveForAction(objective: QuestObjective, action: string, data: any): boolean {
        // Map action types to objective types
        const actionMapping: Record<string, ObjectiveType[]> = {
            'kill_entity': [ObjectiveType.KILL_ENTITY],
            'collect_item': [ObjectiveType.COLLECT_ITEM],
            'talk_to_npc': [ObjectiveType.TALK_TO_NPC],
            'reach_location': [ObjectiveType.REACH_LOCATION],
            'use_item': [ObjectiveType.USE_ITEM],
            'craft_item': [ObjectiveType.CRAFT_ITEM],
            'equip_item': [ObjectiveType.EQUIP_ITEM]
        };

        const validTypes = actionMapping[action] || [];
        if (!validTypes.includes(objective.type)) {
            return false;
        }

        // Check conditions
        return this.evaluateObjectiveConditions(objective.conditions, data);
    }

    private evaluateObjectiveConditions(conditions: ObjectiveCondition[], data: any): boolean {
        for (const condition of conditions) {
            if (!this.evaluateCondition(condition, data)) {
                return false;
            }
        }
        return true;
    }

    private evaluateCondition(condition: ObjectiveCondition, data: any): boolean {
        const target = data[condition.target] || data.entityType || data.itemId || data.npcId;
        
        switch (condition.operator) {
            case 'eq': return target === condition.value;
            case 'ne': return target !== condition.value;
            case 'gt': return Number(target) > Number(condition.value);
            case 'gte': return Number(target) >= Number(condition.value);
            case 'lt': return Number(target) < Number(condition.value);
            case 'lte': return Number(target) <= Number(condition.value);
            case 'in': return Array.isArray(condition.value) && condition.value.includes(target);
            case 'contains': return String(target).includes(String(condition.value));
            default: return true;
        }
    }

    private calculateProgress(objective: QuestObjective, action: string, data: any): number {
        switch (objective.type) {
            case ObjectiveType.KILL_ENTITY:
            case ObjectiveType.TALK_TO_NPC:
            case ObjectiveType.REACH_LOCATION:
            case ObjectiveType.USE_ITEM:
            case ObjectiveType.CRAFT_ITEM:
            case ObjectiveType.EQUIP_ITEM:
                return 1;
            
            case ObjectiveType.COLLECT_ITEM:
                return data.quantity || 1;
            
            default:
                return 1;
        }
    }

    private async checkQuestCompletion(instanceId: string): Promise<boolean> {
        const instance = this.activeInstances.get(instanceId);
        if (!instance) return false;

        // Get quest template
        const quest = await this.questRepository.getQuestById(instance.quest_id);
        
        // Check if all required objectives are complete
        for (const objective of quest.objectives) {
            if (objective.required) {
                const state = instance.objectives.find(s => s.objective_id === objective.id);
                if (!state || !state.completed) {
                    return false;
                }
            }
        }

        return true;
    }

    private async completeQuest(instanceId: string): Promise<void> {
        const instance = this.activeInstances.get(instanceId);
        if (!instance) return;

        // Update database
        await this.questRepository.completeQuestInstance(instanceId);

        // Update memory
        instance.state = QuestState.COMPLETED;
        instance.completed_at = new Date();

        // Remove from active tracking
        this.activeInstances.delete(instanceId);
        this.removeQuestTriggers(instanceId);

        // Remove from player quest lists
        for (const participant of instance.participants) {
            const playerQuests = this.playerQuests.get(participant.player_id);
            if (playerQuests) {
                playerQuests.delete(instanceId);
            }
        }

        // Grant rewards and broadcast completion
        await this.grantQuestRewards(instance);
        await this.broadcastQuestCompletion(instance);

        this.logger.info('Quest completed', {
            instanceId,
            questId: instance.quest_id,
            participants: instance.participants.map(p => p.player_id)
        });
    }

    private async grantQuestRewards(instance: QuestInstance): Promise<void> {
        // Get quest template for rewards
        const quest = await this.questRepository.getQuestById(instance.quest_id);
        
        for (const participant of instance.participants) {
            const player = this.gameWorld.getPlayer(participant.player_id);
            if (player) {
                // Grant rewards to player
                for (const reward of quest.rewards) {
                    await this.grantReward(player, reward);
                }
            }
        }
    }

    private async grantReward(player: Player, reward: any): Promise<void> {
        // Implementation would depend on your item/currency/experience systems
        this.logger.info('Granting quest reward', {
            playerId: player.id,
            rewardType: reward.type,
            reward
        });
    }

    private async broadcastQuestProgress(instance: QuestInstance, progress: QuestProgress): Promise<void> {
        // Broadcast to all participants
        for (const participant of instance.participants) {
            const player = this.gameWorld.getPlayer(participant.player_id);
            if (player) {
                // TODO: Implement sendToPlayer method
                // await this.gameWorld.sendToPlayer(player.id, 'QuestProgress', {
                //     instanceId: instance.id,
                //     objectiveId: progress.objective_id,
                //     progress: progress.progress_delta,
                //     newProgress: instance.objectives.find(o => o.objective_id === progress.objective_id)?.progress
                // });
                this.logger.debug(`Quest progress update for player ${player.id}`);
            }
        }
    }

    private async broadcastQuestCompletion(instance: QuestInstance): Promise<void> {
        for (const participant of instance.participants) {
            const player = this.gameWorld.getPlayer(participant.player_id);
            if (player) {
                // TODO: Implement sendToPlayer method  
                // await this.gameWorld.sendToPlayer(player.id, 'QuestComplete', {
                //     instanceId: instance.id,
                //     questId: instance.quest_id,
                //     completedAt: instance.completed_at,
                //     rewards: [], // Would include actual rewards
                //     contributionScore: participant.contribution_score
                // });
                this.logger.debug(`Quest completion notification for player ${player.id}`);
            }
        }
    }

    private async processWorldEventForQuest(instance: QuestInstance, event: WorldEvent): Promise<void> {
        // Process world event objectives
        for (const participant of instance.participants) {
            await this.handlePlayerAction(participant.player_id, 'participate_event', {
                eventId: event.id,
                eventName: event.name,
                phase: event.current_phase
            });
        }
    }

    private getObjectiveMaxProgress(instance: QuestInstance, objectiveId: string): number {
        // This would get the max progress from the quest template
        return 1; // Default for simple objectives
    }

    /**
     * Get quest template by ID
     */
    public getQuestTemplate(questId: string): Quest | null {
        // TODO: Implement quest template retrieval from repository
        // For now, return null since quest templates are not implemented
        this.logger.debug(`Quest template requested: ${questId}`);
        return null;
    }
}
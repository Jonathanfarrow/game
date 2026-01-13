import { EventEmitter } from 'events';
import { Logger } from '../utils/Logger';
import { QuestEngine } from './QuestEngine';
import { QuestRepository } from '../persistence/repositories/QuestRepository';
import { GameWorld } from '../core/GameWorld';
import { 
    QuestInstance, 
    Quest, 
    QuestProgress, 
    QuestObjectiveState,
    ObjectiveType,
    QuestState
} from '../types/Quest';
import { Player } from '../types/Player';

/**
 * Quest progress tracking and real-time synchronization system
 * Handles progress updates, validation, and client synchronization
 */
export class QuestProgressTracker extends EventEmitter {
    private static instance: QuestProgressTracker;
    private logger = Logger.getInstance();
    private questEngine: QuestEngine;
    private questRepository: QuestRepository;
    private gameWorld!: GameWorld;
    
    // Progress caching and batching
    private progressCache: Map<string, QuestProgressCache> = new Map();
    private pendingUpdates: Map<string, QuestProgress[]> = new Map();
    private updateBatchTimer: NodeJS.Timeout | null = null;
    private readonly BATCH_INTERVAL = 1000; // 1 second
    private readonly MAX_BATCH_SIZE = 50;

    // Progress validation
    private progressValidators: Map<ObjectiveType, ProgressValidator> = new Map();
    
    // Real-time synchronization
    private playerSubscriptions: Map<number, Set<string>> = new Map(); // playerId -> instanceIds
    private questSubscribers: Map<string, Set<number>> = new Map(); // instanceId -> playerIds

    private constructor() {
        super();
        this.questEngine = QuestEngine.getInstance();
        this.questRepository = new QuestRepository();
        this.setupProgressValidators();
    }

    static getInstance(): QuestProgressTracker {
        if (!QuestProgressTracker.instance) {
            QuestProgressTracker.instance = new QuestProgressTracker();
        }
        return QuestProgressTracker.instance;
    }

    async initialize(gameWorld: GameWorld): Promise<void> {
        this.gameWorld = gameWorld;
        this.startUpdateBatching();
        
        this.logger.info('Quest progress tracker initialized');
    }

    // === Progress Tracking ===

    async trackProgress(progress: QuestProgress): Promise<ProgressTrackingResult> {
        try {
            // Validate progress update
            const validation = await this.validateProgress(progress);
            if (!validation.valid) {
                return {
                    success: false,
                    error: validation.error,
                    errorCode: 'VALIDATION_FAILED'
                };
            }

            // Get current state
            const instance = await this.questEngine.getQuestInstance(progress.quest_instance_id);
            if (!instance) {
                return {
                    success: false,
                    error: 'Quest instance not found',
                    errorCode: 'INSTANCE_NOT_FOUND'
                };
            }

            // Apply progress update
            const updateResult = await this.applyProgressUpdate(instance, progress);
            if (!updateResult.success) {
                return updateResult;
            }

            // Cache progress for batching
            this.cacheProgressUpdate(progress);

            // Real-time sync to subscribers
            await this.syncProgressUpdate(instance, progress, updateResult.updatedObjective);

            // Check for quest completion
            if (updateResult.questCompleted) {
                await this.handleQuestCompletion(instance);
            }

            this.logger.debug('Progress tracked', {
                instanceId: progress.quest_instance_id,
                playerId: progress.player_id,
                objectiveId: progress.objective_id,
                delta: progress.progress_delta
            });

            return {
                success: true,
                updatedObjective: updateResult.updatedObjective,
                questCompleted: updateResult.questCompleted,
                newAchievements: updateResult.newAchievements || []
            };

        } catch (error) {
            this.logger.error('Error tracking quest progress:', error);
            return {
                success: false,
                error: 'Internal error',
                errorCode: 'INTERNAL_ERROR'
            };
        }
    }

    async getQuestProgress(instanceId: string, playerId: number): Promise<QuestProgressSnapshot | null> {
        try {
            const instance = await this.questEngine.getQuestInstance(instanceId);
            if (!instance) return null;

            // Check if player is participant
            const participant = instance.participants.find(p => p.player_id === playerId);
            if (!participant) return null;

            const quest = await this.questRepository.getQuestById(instance.quest_id);
            const cached = this.progressCache.get(`${instanceId}:${playerId}`);

            return {
                instanceId,
                questId: quest.id,
                questName: quest.name,
                state: instance.state,
                startedAt: instance.started_at,
                expiresAt: instance.expires_at,
                objectives: await this.buildObjectiveProgress(quest, instance, playerId),
                overallProgress: this.calculateOverallProgress(quest, instance),
                participantRole: participant.role,
                contributionScore: participant.contribution_score,
                lastUpdated: cached?.lastUpdated ? new Date(cached.lastUpdated) : new Date()
            };

        } catch (error) {
            this.logger.error('Error getting quest progress:', error);
            return null;
        }
    }

    async getAllPlayerProgress(playerId: number): Promise<QuestProgressSnapshot[]> {
        const activeInstances = this.questEngine.getPlayerActiveQuests(playerId);
        const progressSnapshots: QuestProgressSnapshot[] = [];

        for (const instance of activeInstances) {
            const progress = await this.getQuestProgress(instance.id, playerId);
            if (progress) {
                progressSnapshots.push(progress);
            }
        }

        return progressSnapshots;
    }

    // === Progress Validation ===

    private async validateProgress(progress: QuestProgress): Promise<ProgressValidationResult> {
        // Basic validation
        if (!progress.quest_instance_id || !progress.objective_id || !progress.player_id) {
            return { valid: false, error: 'Missing required fields' };
        }

        if (progress.progress_delta <= 0) {
            return { valid: false, error: 'Progress delta must be positive' };
        }

        // Get quest instance and objective
        const instance = await this.questEngine.getQuestInstance(progress.quest_instance_id);
        if (!instance) {
            return { valid: false, error: 'Quest instance not found' };
        }

        // Check if player is participant
        const participant = instance.participants.find(p => p.player_id === progress.player_id);
        if (!participant) {
            return { valid: false, error: 'Player not a quest participant' };
        }

        // Get quest template
        const quest = await this.questRepository.getQuestById(instance.quest_id);
        const objective = quest.objectives.find(obj => obj.id === progress.objective_id);
        if (!objective) {
            return { valid: false, error: 'Objective not found' };
        }

        // Check if objective is already completed
        const objectiveState = instance.objectives.find(s => s.objective_id === progress.objective_id);
        if (objectiveState?.completed) {
            return { valid: false, error: 'Objective already completed' };
        }

        // Objective-specific validation
        const validator = this.progressValidators.get(objective.type);
        if (validator) {
            const validationResult = await validator(progress, objective, instance);
            if (!validationResult.valid) {
                return validationResult;
            }
        }

        // Anti-cheat checks
        const antiCheatResult = await this.performAntiCheatValidation(progress, objective, instance);
        if (!antiCheatResult.valid) {
            return antiCheatResult;
        }

        return { valid: true };
    }

    private setupProgressValidators(): void {
        // Kill entity validator
        this.progressValidators.set(ObjectiveType.KILL_ENTITY, async (progress, objective, instance) => {
            if (!progress.metadata?.entityType) {
                return { valid: false, error: 'Missing entity type for kill objective' };
            }

            // Check if entity type matches objective requirements
            const targetEntity = objective.conditions.find((c: any) => c.type === 'entity_type')?.value;
            if (targetEntity && progress.metadata.entityType !== targetEntity) {
                return { valid: false, error: 'Wrong entity type killed' };
            }

            return { valid: true };
        });

        // Collect item validator
        this.progressValidators.set(ObjectiveType.COLLECT_ITEM, async (progress, objective, instance) => {
            if (!progress.metadata?.itemId) {
                return { valid: false, error: 'Missing item ID for collection objective' };
            }

            const targetItem = objective.conditions.find((c: any) => c.type === 'item_type')?.value;
            if (targetItem && progress.metadata.itemId !== targetItem) {
                return { valid: false, error: 'Wrong item collected' };
            }

            // Validate quantity
            if (progress.progress_delta > (progress.metadata.maxQuantity || 100)) {
                return { valid: false, error: 'Suspicious item quantity collected' };
            }

            return { valid: true };
        });

        // Location validator
        this.progressValidators.set(ObjectiveType.REACH_LOCATION, async (progress, objective, instance) => {
            if (!progress.metadata?.coordinates) {
                return { valid: false, error: 'Missing coordinates for location objective' };
            }

            // Validate player is actually at the location
            const player = this.gameWorld.getPlayer(progress.player_id);
            if (!player) {
                return { valid: false, error: 'Player not found' };
            }

            const distance = this.calculateDistance(
                player.position,
                progress.metadata.coordinates
            );

            if (distance > 100) { // Max allowed distance
                return { valid: false, error: 'Player too far from objective location' };
            }

            return { valid: true };
        });

        // Add more validators for other objective types...
    }

    private async performAntiCheatValidation(progress: QuestProgress, objective: any, instance: QuestInstance): Promise<ProgressValidationResult> {
        // Rate limiting
        const recentUpdates = this.getRecentUpdates(progress.quest_instance_id, progress.player_id);
        if (recentUpdates.length > 10) { // Max 10 updates per second
            return { valid: false, error: 'Progress update rate limit exceeded' };
        }

        // Progress bounds checking
        const currentProgress = instance.objectives.find(s => s.objective_id === progress.objective_id)?.progress || 0;
        const maxProgress = objective.maxProgress || 1;
        
        if (currentProgress + progress.progress_delta > maxProgress) {
            // Allow but clamp the progress
            progress.progress_delta = maxProgress - currentProgress;
        }

        // Time-based validation
        const timeSinceLastUpdate = Date.now() - (this.progressCache.get(`${progress.quest_instance_id}:${progress.player_id}`)?.lastUpdated || 0);
        if (timeSinceLastUpdate < 100) { // Minimum 100ms between updates
            return { valid: false, error: 'Updates too frequent' };
        }

        return { valid: true };
    }

    // === Progress Application ===

    private async applyProgressUpdate(instance: QuestInstance, progress: QuestProgress): Promise<ProgressUpdateResult> {
        // Find objective state
        let objectiveState = instance.objectives.find(s => s.objective_id === progress.objective_id);
        if (!objectiveState) {
            // Create new objective state
            objectiveState = {
                objective_id: progress.objective_id,
                progress: 0,
                completed: false,
                metadata: {}
            };
            instance.objectives.push(objectiveState);
        }

        // Get quest template for max progress
        const quest = await this.questRepository.getQuestById(instance.quest_id);
        const objective = quest.objectives.find(obj => obj.id === progress.objective_id);
        const maxProgress = objective?.maxProgress || 1;

        // Update progress
        const oldProgress = objectiveState.progress;
        objectiveState.progress = Math.min(objectiveState.progress + progress.progress_delta, maxProgress);
        
        const wasCompleted = objectiveState.completed;
        objectiveState.completed = objectiveState.progress >= maxProgress;

        // Update completion tracking
        if (!wasCompleted && objectiveState.completed) {
            objectiveState.completed_at = new Date();
            objectiveState.completed_by = objectiveState.completed_by || [];
            if (!objectiveState.completed_by.includes(progress.player_id)) {
                objectiveState.completed_by.push(progress.player_id);
            }
        }

        // Update participant contribution
        const participant = instance.participants.find(p => p.player_id === progress.player_id);
        if (participant) {
            participant.contribution_score += Math.abs(progress.progress_delta);
        }

        // Check if quest is now completable
        const questCompleted = this.isQuestCompletable(quest, instance);

        // Detect achievements
        const newAchievements = await this.detectAchievements(progress, objectiveState, instance);

        // Update database
        await this.questRepository.updateQuestProgress(progress);

        return {
            success: true,
            updatedObjective: objectiveState,
            questCompleted,
            newAchievements,
            progressDelta: objectiveState.progress - oldProgress
        };
    }

    private isQuestCompletable(quest: Quest, instance: QuestInstance): boolean {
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

    // === Progress Caching and Batching ===

    private cacheProgressUpdate(progress: QuestProgress): void {
        const cacheKey = `${progress.quest_instance_id}:${progress.player_id}`;
        
        let cached = this.progressCache.get(cacheKey);
        if (!cached) {
            cached = {
                instanceId: progress.quest_instance_id,
                playerId: progress.player_id,
                objectives: new Map(),
                lastUpdated: Date.now(),
                updateCount: 0
            };
            this.progressCache.set(cacheKey, cached);
        }

        // Update cached objective
        const objCache = cached.objectives.get(progress.objective_id) || {
            objectiveId: progress.objective_id,
            progress: 0,
            updates: []
        };

        objCache.progress += progress.progress_delta;
        objCache.updates.push({
            delta: progress.progress_delta,
            timestamp: Date.now(),
            metadata: progress.metadata
        });

        // Keep only recent updates
        objCache.updates = objCache.updates.filter(u => Date.now() - u.timestamp < 60000); // 1 minute

        cached.objectives.set(progress.objective_id, objCache);
        cached.lastUpdated = Date.now();
        cached.updateCount++;

        // Add to pending batch updates
        this.addToPendingUpdates(progress);
    }

    private addToPendingUpdates(progress: QuestProgress): void {
        const batchKey = progress.quest_instance_id;
        
        let pending = this.pendingUpdates.get(batchKey);
        if (!pending) {
            pending = [];
            this.pendingUpdates.set(batchKey, pending);
        }
        
        pending.push(progress);

        // Force flush if batch is getting large
        if (pending.length >= this.MAX_BATCH_SIZE) {
            this.flushPendingUpdates(batchKey);
        }
    }

    private startUpdateBatching(): void {
        if (this.updateBatchTimer) {
            clearInterval(this.updateBatchTimer);
        }

        this.updateBatchTimer = setInterval(() => {
            this.flushAllPendingUpdates();
        }, this.BATCH_INTERVAL);
    }

    private async flushAllPendingUpdates(): Promise<void> {
        const batchKeys = Array.from(this.pendingUpdates.keys());
        
        for (const batchKey of batchKeys) {
            await this.flushPendingUpdates(batchKey);
        }
    }

    private async flushPendingUpdates(batchKey: string): Promise<void> {
        const updates = this.pendingUpdates.get(batchKey);
        if (!updates || updates.length === 0) return;

        try {
            // Batch database updates
            await this.questRepository.batchUpdateProgress(updates);
            
            this.pendingUpdates.delete(batchKey);
            
            this.logger.debug('Flushed progress updates', {
                instanceId: batchKey,
                updateCount: updates.length
            });

        } catch (error) {
            this.logger.error('Error flushing progress updates:', error);
            // Keep updates for retry
        }
    }

    // === Real-time Synchronization ===

    async subscribeToQuestProgress(playerId: number, instanceId: string): Promise<void> {
        // Add player to quest subscribers
        let subscribers = this.questSubscribers.get(instanceId);
        if (!subscribers) {
            subscribers = new Set();
            this.questSubscribers.set(instanceId, subscribers);
        }
        subscribers.add(playerId);

        // Add quest to player subscriptions
        let subscriptions = this.playerSubscriptions.get(playerId);
        if (!subscriptions) {
            subscriptions = new Set();
            this.playerSubscriptions.set(playerId, subscriptions);
        }
        subscriptions.add(instanceId);

        // Send current progress snapshot
        const progress = await this.getQuestProgress(instanceId, playerId);
        if (progress) {
            await this.gameWorld.sendToPlayer(playerId, 'QuestProgressSnapshot', progress);
        }
    }

    async unsubscribeFromQuestProgress(playerId: number, instanceId: string): Promise<void> {
        const subscribers = this.questSubscribers.get(instanceId);
        if (subscribers) {
            subscribers.delete(playerId);
            if (subscribers.size === 0) {
                this.questSubscribers.delete(instanceId);
            }
        }

        const subscriptions = this.playerSubscriptions.get(playerId);
        if (subscriptions) {
            subscriptions.delete(instanceId);
            if (subscriptions.size === 0) {
                this.playerSubscriptions.delete(playerId);
            }
        }
    }

    private async syncProgressUpdate(instance: QuestInstance, progress: QuestProgress, updatedObjective: QuestObjectiveState): Promise<void> {
        const subscribers = this.questSubscribers.get(instance.id);
        if (!subscribers) return;

        const updateMessage = {
            instanceId: instance.id,
            objectiveId: progress.objective_id,
            newProgress: updatedObjective.progress,
            completed: updatedObjective.completed,
            delta: progress.progress_delta,
            playerId: progress.player_id,
            timestamp: Date.now()
        };

        // Broadcast to all subscribers
        for (const subscriberId of subscribers) {
            await this.gameWorld.sendToPlayer(subscriberId, 'QuestProgressUpdate', updateMessage);
        }

        // Send detailed update to the player who made progress
        const detailedUpdate = {
            ...updateMessage,
            contributionScore: instance.participants.find(p => p.player_id === progress.player_id)?.contribution_score,
            metadata: progress.metadata
        };

        await this.gameWorld.sendToPlayer(progress.player_id, 'QuestProgressDetailed', detailedUpdate);
    }

    // === Helper Methods ===

    private async buildObjectiveProgress(quest: Quest, instance: QuestInstance, playerId: number): Promise<ObjectiveProgress[]> {
        const progress: ObjectiveProgress[] = [];

        for (const objective of quest.objectives) {
            const state = instance.objectives.find(s => s.objective_id === objective.id);
            const playerContributed = state?.completed_by?.includes(playerId) || false;

            progress.push({
                objectiveId: objective.id,
                title: objective.title,
                description: objective.description,
                type: objective.type,
                required: objective.required,
                progress: state?.progress || 0,
                maxProgress: objective.maxProgress || 1,
                completed: state?.completed || false,
                completedAt: state?.completed_at,
                playerContributed,
                visible: true // hideFromPlayer property doesn't exist in new QuestObjective interface
            });
        }

        return progress;
    }

    private calculateOverallProgress(quest: Quest, instance: QuestInstance): number {
        const totalObjectives = quest.objectives.filter(obj => obj.required).length;
        if (totalObjectives === 0) return 100;

        const completedObjectives = quest.objectives.filter(obj => {
            if (!obj.required) return false;
            const state = instance.objectives.find(s => s.objective_id === obj.id);
            return state?.completed || false;
        }).length;

        return Math.round((completedObjectives / totalObjectives) * 100);
    }

    private getRecentUpdates(instanceId: string, playerId: number): any[] {
        const cacheKey = `${instanceId}:${playerId}`;
        const cached = this.progressCache.get(cacheKey);
        if (!cached) return [];

        const recentThreshold = Date.now() - 1000; // 1 second
        const recentUpdates: any[] = [];

        for (const objCache of cached.objectives.values()) {
            const recent = objCache.updates.filter(u => u.timestamp > recentThreshold);
            recentUpdates.push(...recent);
        }

        return recentUpdates;
    }

    private calculateDistance(pos1: { x: number; y: number }, pos2: { x: number; y: number }): number {
        return Math.sqrt(Math.pow(pos2.x - pos1.x, 2) + Math.pow(pos2.y - pos1.y, 2));
    }

    private async detectAchievements(progress: QuestProgress, objectiveState: QuestObjectiveState, instance: QuestInstance): Promise<Achievement[]> {
        const achievements: Achievement[] = [];

        // First completion of objective type
        if (objectiveState.completed && !objectiveState.completed_by?.includes(progress.player_id)) {
            // Check if this is player's first completion of this objective type
            // Implementation would check player's achievement history
        }

        // Speed achievements
        const questStartTime = instance.started_at.getTime();
        const currentTime = Date.now();
        const questDuration = currentTime - questStartTime;
        
        if (objectiveState.completed && questDuration < 300000) { // 5 minutes
            achievements.push({
                id: 'speed_demon',
                name: 'Speed Demon',
                description: 'Complete an objective in under 5 minutes',
                type: 'speed'
            });
        }

        return achievements;
    }

    private async handleQuestCompletion(instance: QuestInstance): Promise<void> {
        // Mark quest as completable
        await this.questRepository.markQuestCompletable(instance.id, true);

        // Notify all participants
        for (const participant of instance.participants) {
            await this.gameWorld.sendToPlayer(participant.player_id, 'QuestCompletable', {
                instanceId: instance.id,
                questId: instance.quest_id
            });
        }

        // Cleanup progress tracking
        this.progressCache.delete(instance.id);
        this.pendingUpdates.delete(instance.id);
    }

    // === Cleanup ===

    async shutdown(): Promise<void> {
        if (this.updateBatchTimer) {
            clearInterval(this.updateBatchTimer);
        }

        // Flush any remaining updates
        await this.flushAllPendingUpdates();

        this.logger.info('Quest progress tracker shutdown complete');
    }
}

// === Type Definitions ===

export interface ProgressTrackingResult {
    success: boolean;
    error?: string;
    errorCode?: string;
    updatedObjective?: QuestObjectiveState;
    questCompleted?: boolean;
    newAchievements?: Achievement[];
}

export interface ProgressValidationResult {
    valid: boolean;
    error?: string;
    details?: any;
}

export interface ProgressUpdateResult {
    success: boolean;
    updatedObjective: QuestObjectiveState;
    questCompleted: boolean;
    newAchievements?: Achievement[];
    progressDelta: number;
}

export interface QuestProgressSnapshot {
    instanceId: string;
    questId: string;
    questName: string;
    state: QuestState;
    startedAt: Date;
    expiresAt?: Date;
    objectives: ObjectiveProgress[];
    overallProgress: number;
    participantRole: string;
    contributionScore: number;
    lastUpdated: Date;
}

export interface ObjectiveProgress {
    objectiveId: string;
    title: string;
    description: string;
    type: ObjectiveType;
    required: boolean;
    progress: number;
    maxProgress: number;
    completed: boolean;
    completedAt?: Date;
    playerContributed: boolean;
    visible: boolean;
}

export interface QuestProgressCache {
    instanceId: string;
    playerId: number;
    objectives: Map<string, ObjectiveCache>;
    lastUpdated: number;
    updateCount: number;
}

export interface ObjectiveCache {
    objectiveId: string;
    progress: number;
    updates: ProgressUpdate[];
}

export interface ProgressUpdate {
    delta: number;
    timestamp: number;
    metadata?: any;
}

export interface Achievement {
    id: string;
    name: string;
    description: string;
    type: string;
    rarity?: string;
    points?: number;
}

type ProgressValidator = (
    progress: QuestProgress, 
    objective: any, 
    instance: QuestInstance
) => Promise<ProgressValidationResult>;
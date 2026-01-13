import { NetClient } from '../../net/client';
import { C, S } from '../../net/protocol';

/**
 * Client-side Quest Manager that syncs with server quest system
 * Handles quest UI, progress tracking, and server communication
 */
export class QuestManagerClient {
    private static instance: QuestManagerClient;
    private netClient: NetClient;
    private activeQuests: Map<string, ClientQuestInstance> = new Map();
    private availableQuests: Map<string, ClientQuest> = new Map();
    private questLog: QuestLogEntry[] = [];
    private questEventHandlers: Map<string, Function[]> = new Map();

    private constructor(netClient: NetClient) {
        this.netClient = netClient;
        this.setupServerMessageHandlers();
    }

    static getInstance(netClient?: NetClient): QuestManagerClient {
        if (!QuestManagerClient.instance && netClient) {
            QuestManagerClient.instance = new QuestManagerClient(netClient);
        }
        return QuestManagerClient.instance;
    }

    // === Server Communication ===

    private setupServerMessageHandlers(): void {
        // Quest lifecycle messages
        this.netClient.on(S.QuestStart, (data: any) => this.handleQuestStart(data));
        this.netClient.on(S.QuestProgress, (data: any) => this.handleQuestProgress(data));
        this.netClient.on(S.QuestComplete, (data: any) => this.handleQuestComplete(data));
        this.netClient.on(S.QuestFail, (data: any) => this.handleQuestFail(data));
        this.netClient.on(S.QuestList, (data: any) => this.handleQuestList(data));
        this.netClient.on(S.QuestObjectiveUpdate, (data: any) => this.handleObjectiveUpdate(data));

        // Progress tracking messages  
        this.netClient.on('QuestProgressSnapshot', (data: any) => this.handleProgressSnapshot(data));
        this.netClient.on('QuestProgressUpdate', (data: any) => this.handleProgressUpdate(data));
        this.netClient.on('QuestProgressDetailed', (data: any) => this.handleDetailedProgress(data));

        // NPC and completion messages
        this.netClient.on('QuestAccepted', (data: any) => this.handleQuestAccepted(data));
        this.netClient.on('QuestCompleted', (data: any) => this.handleQuestCompleted(data));
    }

    // === Quest Actions ===

    async acceptQuest(questId: string, npcId?: string): Promise<boolean> {
        try {
            this.netClient.send(C.QuestAccept, { 
                questId, 
                npcId,
                groupMembers: [] // Could be extended for group quests
            });
            return true;
        } catch (error) {
            console.error('Failed to accept quest:', error);
            return false;
        }
    }

    async abandonQuest(instanceId: string): Promise<boolean> {
        try {
            this.netClient.send(C.QuestAbandon, { instanceId });
            this.removeActiveQuest(instanceId);
            return true;
        } catch (error) {
            console.error('Failed to abandon quest:', error);
            return false;
        }
    }

    async updateObjectiveProgress(instanceId: string, objectiveId: string, progress: number, metadata?: any): Promise<boolean> {
        try {
            this.netClient.send(C.QuestObjectiveUpdate, {
                instanceId,
                objectiveId,
                progress,
                metadata
            });
            return true;
        } catch (error) {
            console.error('Failed to update quest objective:', error);
            return false;
        }
    }

    // === Quest Data Access ===

    getActiveQuests(): ClientQuestInstance[] {
        return Array.from(this.activeQuests.values());
    }

    getAvailableQuests(): ClientQuest[] {
        return Array.from(this.availableQuests.values());
    }

    getQuestById(instanceId: string): ClientQuestInstance | undefined {
        return this.activeQuests.get(instanceId);
    }

    getQuestLog(): QuestLogEntry[] {
        return this.questLog.slice(); // Return copy
    }

    // === Event System ===

    on(event: QuestEvent, handler: Function): void {
        if (!this.questEventHandlers.has(event)) {
            this.questEventHandlers.set(event, []);
        }
        this.questEventHandlers.get(event)!.push(handler);
    }

    off(event: QuestEvent, handler: Function): void {
        const handlers = this.questEventHandlers.get(event);
        if (handlers) {
            const index = handlers.indexOf(handler);
            if (index !== -1) {
                handlers.splice(index, 1);
            }
        }
    }

    private emit(event: QuestEvent, data: any): void {
        const handlers = this.questEventHandlers.get(event);
        if (handlers) {
            handlers.forEach(handler => {
                try {
                    handler(data);
                } catch (error) {
                    console.error('Quest event handler error:', error);
                }
            });
        }
    }

    // === Server Message Handlers ===

    private handleQuestStart(data: QuestStartMessage): void {
        const quest: ClientQuestInstance = {
            instanceId: data.instanceId,
            questId: data.questId,
            name: data.questName || 'Unknown Quest',
            description: data.description || '',
            objectives: data.objectives.map(obj => ({
                id: obj.objectiveId,
                title: obj.title,
                description: obj.description,
                type: obj.type,
                progress: obj.progress,
                maxProgress: obj.maxProgress,
                completed: obj.completed,
                required: obj.required
            })),
            participants: data.participants || [],
            state: 'active',
            startedAt: new Date(),
            overallProgress: 0
        };

        this.activeQuests.set(data.instanceId, quest);
        this.addToQuestLog('quest_started', quest.name, quest.description);
        
        this.emit('questStarted', quest);
    }

    private handleQuestProgress(data: QuestProgressMessage): void {
        const quest = this.activeQuests.get(data.instanceId);
        if (quest) {
            const objective = quest.objectives.find(obj => obj.id === data.objectiveId);
            if (objective) {
                objective.progress = data.newProgress;
                objective.completed = data.completed;
                
                quest.overallProgress = this.calculateOverallProgress(quest);
                
                this.emit('questProgress', {
                    quest,
                    objective,
                    delta: data.delta
                });
            }
        }
    }

    private handleQuestComplete(data: QuestCompleteMessage): void {
        const quest = this.activeQuests.get(data.instanceId);
        if (quest) {
            quest.state = 'completed';
            quest.completedAt = new Date();
            quest.overallProgress = 100;

            // Move to quest log
            this.addToQuestLog('quest_completed', quest.name, `Completed quest: ${quest.name}`);
            
            // Remove from active
            this.activeQuests.delete(data.instanceId);
            
            this.emit('questCompleted', { quest, rewards: data.rewards });
        }
    }

    private handleQuestFail(data: QuestFailMessage): void {
        const quest = this.activeQuests.get(data.instanceId);
        if (quest) {
            quest.state = 'failed';
            quest.failedAt = new Date();

            this.addToQuestLog('quest_failed', quest.name, data.reason || 'Quest failed');
            this.activeQuests.delete(data.instanceId);
            
            this.emit('questFailed', quest);
        }
    }

    private handleQuestList(data: QuestListMessage): void {
        this.availableQuests.clear();
        
        for (const questData of data.quests) {
            const quest: ClientQuest = {
                id: questData.id,
                name: questData.name,
                description: questData.description,
                category: questData.category,
                difficulty: questData.difficulty,
                estimatedDuration: questData.estimatedDuration,
                maxParticipants: questData.maxParticipants,
                requirements: questData.requirements,
                rewards: questData.rewards,
                npcGiver: questData.npcGiver
            };
            
            this.availableQuests.set(quest.id, quest);
        }
        
        this.emit('questListUpdated', Array.from(this.availableQuests.values()));
    }

    private handleObjectiveUpdate(data: ObjectiveUpdateMessage): void {
        const quest = this.activeQuests.get(data.instanceId);
        if (quest) {
            const objective = quest.objectives.find(obj => obj.id === data.objectiveId);
            if (objective) {
                objective.progress = data.progress;
                objective.completed = data.completed;
                
                quest.overallProgress = this.calculateOverallProgress(quest);
                
                this.emit('objectiveUpdated', { quest, objective });
            }
        }
    }

    private handleProgressSnapshot(data: QuestProgressSnapshot): void {
        const quest = this.activeQuests.get(data.instanceId);
        if (quest) {
            // Update quest with latest server state
            quest.overallProgress = data.overallProgress;
            
            for (const objProgress of data.objectives) {
                const objective = quest.objectives.find(obj => obj.id === objProgress.objectiveId);
                if (objective) {
                    objective.progress = objProgress.progress;
                    objective.completed = objProgress.completed;
                }
            }
            
            this.emit('questSynced', quest);
        }
    }

    private handleProgressUpdate(data: QuestProgressUpdate): void {
        // Real-time progress update from server
        this.handleQuestProgress(data as QuestProgressMessage);
    }

    private handleDetailedProgress(data: QuestProgressDetailed): void {
        // Handle detailed progress including contribution scores
        const quest = this.activeQuests.get(data.instanceId);
        if (quest) {
            const participant = quest.participants.find(p => p.playerId === data.playerId);
            if (participant) {
                participant.contributionScore = data.contributionScore;
            }
            
            this.emit('contributionUpdated', {
                quest,
                playerId: data.playerId,
                contribution: data.contributionScore
            });
        }
    }

    private handleQuestAccepted(data: QuestAcceptedMessage): void {
        this.addToQuestLog('quest_accepted', data.questName, `Accepted quest from ${data.npcId || 'unknown'}`);
        this.emit('questAccepted', data);
    }

    private handleQuestCompleted(data: QuestCompletedMessage): void {
        this.addToQuestLog('quest_completed', data.questName, `Completed quest and received rewards`);
        this.emit('questCompleted', { questName: data.questName, rewards: data.rewards, dialogue: data.dialogue });
    }

    // === Helper Methods ===

    private calculateOverallProgress(quest: ClientQuestInstance): number {
        const requiredObjectives = quest.objectives.filter(obj => obj.required);
        if (requiredObjectives.length === 0) return 100;

        let totalProgress = 0;
        for (const objective of requiredObjectives) {
            totalProgress += Math.min(objective.progress / objective.maxProgress, 1) * 100;
        }

        return Math.round(totalProgress / requiredObjectives.length);
    }

    private addToQuestLog(type: QuestLogType, title: string, description: string): void {
        const entry: QuestLogEntry = {
            id: Date.now().toString(),
            type,
            title,
            description,
            timestamp: new Date()
        };

        this.questLog.unshift(entry);
        
        // Limit log size
        if (this.questLog.length > 100) {
            this.questLog = this.questLog.slice(0, 100);
        }

        this.emit('questLogUpdated', entry);
    }

    private removeActiveQuest(instanceId: string): void {
        const quest = this.activeQuests.get(instanceId);
        if (quest) {
            this.addToQuestLog('quest_abandoned', quest.name, 'Quest abandoned');
            this.activeQuests.delete(instanceId);
            this.emit('questAbandoned', quest);
        }
    }

    // === Quest UI Helpers ===

    getQuestsForUI(): QuestUIData {
        return {
            active: this.getActiveQuests(),
            available: this.getAvailableQuests(),
            log: this.getQuestLog(),
            totalActive: this.activeQuests.size,
            totalAvailable: this.availableQuests.size
        };
    }

    isQuestActive(questId: string): boolean {
        return Array.from(this.activeQuests.values()).some(quest => quest.questId === questId);
    }

    getQuestsByCategory(category: string): ClientQuest[] {
        return Array.from(this.availableQuests.values()).filter(quest => quest.category === category);
    }

    // === Cleanup ===

    destroy(): void {
        this.activeQuests.clear();
        this.availableQuests.clear();
        this.questLog = [];
        this.questEventHandlers.clear();
    }
}

// === Type Definitions ===

export interface ClientQuest {
    id: string;
    name: string;
    description: string;
    category: string;
    difficulty: string;
    estimatedDuration?: number;
    maxParticipants?: number;
    requirements: any[];
    rewards: any[];
    npcGiver?: string;
}

export interface ClientQuestInstance {
    instanceId: string;
    questId: string;
    name: string;
    description: string;
    objectives: ClientObjective[];
    participants: QuestParticipant[];
    state: 'active' | 'completed' | 'failed';
    startedAt: Date;
    completedAt?: Date;
    failedAt?: Date;
    overallProgress: number;
}

export interface ClientObjective {
    id: string;
    title: string;
    description: string;
    type: string;
    progress: number;
    maxProgress: number;
    completed: boolean;
    required: boolean;
}

export interface QuestParticipant {
    playerId: number;
    role: string;
    contributionScore: number;
    joinedAt: Date;
}

export interface QuestLogEntry {
    id: string;
    type: QuestLogType;
    title: string;
    description: string;
    timestamp: Date;
}

export interface QuestUIData {
    active: ClientQuestInstance[];
    available: ClientQuest[];
    log: QuestLogEntry[];
    totalActive: number;
    totalAvailable: number;
}

// Message types from server
interface QuestStartMessage {
    instanceId: string;
    questId: string;
    questName: string;
    description: string;
    objectives: any[];
    participants: any[];
}

interface QuestProgressMessage {
    instanceId: string;
    objectiveId: string;
    newProgress: number;
    completed: boolean;
    delta: number;
}

interface QuestCompleteMessage {
    instanceId: string;
    rewards: any[];
}

interface QuestFailMessage {
    instanceId: string;
    reason: string;
}

interface QuestListMessage {
    quests: any[];
}

interface ObjectiveUpdateMessage {
    instanceId: string;
    objectiveId: string;
    progress: number;
    completed: boolean;
}

interface QuestProgressSnapshot {
    instanceId: string;
    overallProgress: number;
    objectives: any[];
}

interface QuestProgressUpdate {
    instanceId: string;
    objectiveId: string;
    newProgress: number;
    completed: boolean;
    delta: number;
    timestamp: number;
}

interface QuestProgressDetailed extends QuestProgressUpdate {
    playerId: number;
    contributionScore: number;
    metadata: any;
}

interface QuestAcceptedMessage {
    questId: string;
    questName: string;
    npcId: string;
    dialogue: string;
}

interface QuestCompletedMessage {
    questId: string;
    questName: string;
    rewards: any[];
    dialogue: string;
}

type QuestEvent = 'questStarted' | 'questProgress' | 'questCompleted' | 'questFailed' | 'questAbandoned' | 
                  'questAccepted' | 'questListUpdated' | 'objectiveUpdated' | 'questSynced' | 
                  'contributionUpdated' | 'questLogUpdated';

type QuestLogType = 'quest_started' | 'quest_completed' | 'quest_failed' | 'quest_abandoned' | 'quest_accepted' | 'objective_completed';
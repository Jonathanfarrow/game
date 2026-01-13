/**
 * Enhanced message type definitions for the new game engine
 * Comprehensive protocol for multiplayer quest system and world events
 */

import { C, S, Appearance } from './messages';
import { PlayerPosition } from '../types/Player';

// === Quest System Messages ===

export interface QuestData {
    id: string;
    name: string;
    description: string;
    category: string;
    objectives: QuestObjectiveData[];
    rewards: QuestRewards;
    timeLimit?: number;
    groupQuest?: boolean;
}

export interface QuestObjectiveData {
    id: string;
    type: 'kill' | 'collect' | 'talk' | 'reach' | 'deliver' | 'escort';
    description: string;
    target?: string;
    quantity: number;
    currentProgress: number;
    completed: boolean;
}

export interface QuestRewards {
    xp: number;
    gold: number;
    items: Array<{ itemId: string; quantity: number }>;
    flags?: string[];
}

export interface QuestProgressUpdate {
    questId: string;
    objectiveId: string;
    newProgress: number;
    completed: boolean;
    playerId: number;
}

// === World Event Messages ===

export interface WorldEventData {
    id: string;
    name: string;
    description: string;
    category: 'crisis' | 'celebration' | 'discovery' | 'conflict' | 'seasonal';
    phases: EventPhaseData[];
    currentPhase: number;
    timeRemaining: number;
    participantCount: number;
    maxParticipants?: number;
}

export interface EventPhaseData {
    id: string;
    name: string;
    description: string;
    objectives: EventObjectiveData[];
    timeRemaining: number;
}

export interface EventObjectiveData {
    id: string;
    type: 'kill' | 'collect' | 'protect' | 'survive' | 'reach';
    description: string;
    progress: number;
    target: number;
    rewards?: QuestRewards;
}

// === NPC & Entity Messages ===

export interface NPCDialogueData {
    npcId: string;
    dialogueTree: DialogueNode;
    playerChoices: DialogueChoice[];
}

export interface DialogueNode {
    id: string;
    text: string;
    speakerName: string;
    choices: DialogueChoice[];
    effects?: DialogueEffect[];
}

export interface DialogueChoice {
    id: string;
    text: string;
    requirements?: {
        items?: string[];
        level?: number;
        quests?: string[];
        flags?: string[];
    };
    effects?: DialogueEffect[];
}

export interface DialogueEffect {
    type: 'give_item' | 'start_quest' | 'set_flag' | 'change_reputation' | 'teleport';
    data: any;
}

export interface EntityUpdateData {
    entityId: string;
    position?: { x: number; y: number };
    state?: any;
    animation?: string;
    hp?: number;
    visible?: boolean;
}

// === Scene Management Messages ===

export interface SceneData {
    id: string;
    name: string;
    tilemapData: any;
    entities: EntityUpdateData[];
    connections: SceneConnectionData[];
    metadata: any;
}

export interface SceneConnectionData {
    targetSceneId: string;
    triggerPosition: { x: number; y: number };
    targetPosition: { x: number; y: number };
    requirements?: {
        level?: number;
        items?: string[];
        quests?: string[];
    };
}

// === Notification Messages ===

export interface NotificationData {
    id: string;
    type: 'quest' | 'event' | 'achievement' | 'system' | 'warning';
    title: string;
    message: string;
    duration?: number;
    actions?: NotificationAction[];
}

export interface NotificationAction {
    id: string;
    text: string;
    action: string;
    data?: any;
}

// === Enhanced Client Messages ===

export type EnhancedClientMsg =
    // Existing messages
    | { t: typeof C.Login; p: { token?: string } }
    | { t: typeof C.CreateCharacter; p: { name: string; appearance: Appearance } }
    | { t: typeof C.JoinWorld; p: { characterId: number } }
    | { t: typeof C.MoveIntent; p: { x: number; y: number } }
    | { t: typeof C.Chat; p: { channel: 0 | 1; msg: string } }
    | { t: typeof C.Ping; p: { time: number } }
    
    // Quest system
    | { t: typeof C.QuestAccept; p: { questId: string; groupMembers?: number[] } }
    | { t: typeof C.QuestAbandon; p: { questId: string } }
    | { t: typeof C.QuestObjectiveUpdate; p: { questId: string; objectiveId: string; data?: any } }
    
    // World events
    | { t: typeof C.WorldEventParticipate; p: { eventId: string; participationType: string } }
    | { t: typeof C.WorldEventAction; p: { eventId: string; actionType: string; data?: any } }
    
    // NPCs & Entities
    | { t: typeof C.NPCInteract; p: { npcId: string; interactionType: 'talk' | 'trade' | 'quest' } }
    | { t: typeof C.EntityInteract; p: { entityId: string; interactionType: string } }
    
    // Items
    | { t: typeof C.ItemPickup; p: { itemId: string; position: { x: number; y: number } } }
    | { t: typeof C.ItemDrop; p: { itemId: string; quantity: number; position: { x: number; y: number } } }
    | { t: typeof C.ItemUse; p: { itemId: string; targetId?: string; position?: { x: number; y: number } } }
    
    // Scene management
    | { t: typeof C.SceneTransition; p: { targetSceneId: string; connectionId?: string } };

// === Enhanced Server Messages ===

export type EnhancedServerMsg =
    // Existing messages
    | { t: typeof S.Welcome; p: { you: number; tick: number; worldId: number } }
    | { t: typeof S.SnapshotFull; p: any }
    | { t: typeof S.SnapshotDelta; p: any }
    | { t: typeof S.Events; p: any[] }
    | { t: typeof S.Chat; p: { fromName: string; msg: string; channel: 0 | 1 } }
    | { t: typeof S.Error; p: { code: number; msg?: string } }
    | { t: typeof S.Pong; p: { time: number; rtt?: number } }
    
    // Quest system
    | { t: typeof S.QuestStart; p: { quest: QuestData; instanceId: string } }
    | { t: typeof S.QuestProgress; p: QuestProgressUpdate }
    | { t: typeof S.QuestComplete; p: { questId: string; rewards: QuestRewards; success: boolean } }
    | { t: typeof S.QuestFail; p: { questId: string; reason: string } }
    | { t: typeof S.QuestList; p: { available: QuestData[]; active: QuestData[]; completed: string[] } }
    | { t: typeof S.QuestObjectiveUpdate; p: { questId: string; objectives: QuestObjectiveData[] } }
    
    // World events
    | { t: typeof S.WorldEventStart; p: { event: WorldEventData } }
    | { t: typeof S.WorldEventUpdate; p: { eventId: string; updates: any } }
    | { t: typeof S.WorldEventPhaseChange; p: { eventId: string; newPhase: number; phaseData: EventPhaseData } }
    | { t: typeof S.WorldEventComplete; p: { eventId: string; results: any; rewards?: QuestRewards } }
    | { t: typeof S.WorldEventList; p: { active: WorldEventData[]; upcoming: WorldEventData[] } }
    
    // NPCs & Entities
    | { t: typeof S.NPCDialogue; p: NPCDialogueData }
    | { t: typeof S.NPCUpdate; p: { npcId: string; updates: any } }
    | { t: typeof S.EntitySpawn; p: { entities: EntityUpdateData[] } }
    | { t: typeof S.EntityDespawn; p: { entityIds: string[] } }
    | { t: typeof S.EntityUpdate; p: { updates: EntityUpdateData[] } }
    
    // Scene management
    | { t: typeof S.SceneLoad; p: SceneData }
    | { t: typeof S.SceneUnload; p: { sceneId: string } }
    | { t: typeof S.SceneUpdate; p: { sceneId: string; updates: any } }
    
    // World state
    | { t: typeof S.WorldStateUpdate; p: { flags: string[]; variables: Record<string, any> } }
    | { t: typeof S.FlagUpdate; p: { flags: string[]; operation: 'add' | 'remove' } }
    
    // Notifications
    | { t: typeof S.Notification; p: NotificationData };

// === Message Priority System ===

export enum MessagePriority {
    LOW = 0,
    NORMAL = 1,
    HIGH = 2,
    URGENT = 3
}

export interface PriorityMessage<T> {
    priority: MessagePriority;
    message: T;
    timestamp: number;
    playerId?: number;
}

// === Message Validation ===

export interface MessageValidationResult {
    valid: boolean;
    errors: string[];
    sanitized?: any;
}

export class MessageValidator {
    public static validateClientMessage(message: EnhancedClientMsg): MessageValidationResult {
        const errors: string[] = [];
        
        // Basic structure validation
        if (!message.t || !message.p) {
            errors.push('Invalid message structure');
            return { valid: false, errors };
        }
        
        // Type-specific validation
        switch (message.t) {
            case C.MoveIntent:
                if (typeof message.p.x !== 'number' || typeof message.p.y !== 'number') {
                    errors.push('Invalid movement coordinates');
                }
                if (message.p.x < 0 || message.p.y < 0 || message.p.x > 10000 || message.p.y > 10000) {
                    errors.push('Movement coordinates out of bounds');
                }
                break;
                
            case C.Chat:
                if (!message.p.msg || message.p.msg.length > 500) {
                    errors.push('Invalid chat message length');
                }
                if (typeof message.p.channel !== 'number' || ![0, 1].includes(message.p.channel)) {
                    errors.push('Invalid chat channel');
                }
                break;
                
            case C.QuestAccept:
                if (!message.p.questId || typeof message.p.questId !== 'string') {
                    errors.push('Invalid quest ID');
                }
                break;
                
            // Add more validations as needed
        }
        
        return {
            valid: errors.length === 0,
            errors,
            sanitized: errors.length === 0 ? message : undefined
        };
    }
    
    public static getMessagePriority(messageType: number): MessagePriority {
        switch (messageType) {
            case C.Ping:
            case S.Pong:
                return MessagePriority.LOW;
                
            case C.MoveIntent:
            case S.SnapshotDelta:
                return MessagePriority.NORMAL;
                
            case C.QuestAccept:
            case S.QuestStart:
            case S.WorldEventStart:
                return MessagePriority.HIGH;
                
            case S.Error:
            case S.Notification:
                return MessagePriority.URGENT;
                
            default:
                return MessagePriority.NORMAL;
        }
    }
}
import { QuestBuilder } from './QuestBuilder';
import { QuestTemplate, NodeType } from './QuestBuilderTypes';
import { NetClient } from '../../net/client';

/**
 * Quest Builder to Server Database Exporter
 * Converts visual quest designs to server-compatible format and uploads to database
 */
export class QuestExporter {
    private netClient: NetClient;
    private exportHistory: ExportRecord[] = [];

    constructor(netClient: NetClient) {
        this.netClient = netClient;
    }

    // === Export Methods ===

    /**
     * Export quest template directly to server database
     */
    async exportToServer(questBuilder: QuestBuilder, metadata: ExportMetadata = {}): Promise<ExportResult> {
        try {
            console.log('Starting quest export to server...');
            
            // Export quest template from builder
            const template = questBuilder.exportQuest();
            
            // Validate template
            const validation = this.validateQuestTemplate(template);
            if (!validation.valid) {
                return {
                    success: false,
                    error: 'Quest validation failed',
                    details: validation.errors
                };
            }
            
            // Convert to server format
            const serverQuest = await this.convertToServerFormat(template, metadata);
            
            // Send to server
            const result = await this.uploadToServer(serverQuest);
            
            // Record export
            this.recordExport(template, result, metadata);
            
            console.log('Quest export completed:', result);
            return result;
            
        } catch (error) {
            console.error('Quest export failed:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }

    /**
     * Export quest template with preview
     */
    async exportWithPreview(questBuilder: QuestBuilder, metadata: ExportMetadata = {}): Promise<ExportPreviewResult> {
        const template = questBuilder.exportQuest();
        const serverQuest = await this.convertToServerFormat(template, metadata);
        
        return {
            template,
            serverQuest,
            validation: this.validateQuestTemplate(template),
            preview: this.generatePreview(template),
            estimatedComplexity: this.calculateComplexity(template)
        };
    }

    /**
     * Update existing quest in server database
     */
    async updateQuest(questId: string, questBuilder: QuestBuilder, metadata: ExportMetadata = {}): Promise<ExportResult> {
        try {
            const template = questBuilder.exportQuest();
            const validation = this.validateQuestTemplate(template);
            
            if (!validation.valid) {
                return {
                    success: false,
                    error: 'Quest validation failed',
                    details: validation.errors
                };
            }
            
            const serverQuest = await this.convertToServerFormat(template, metadata);
            serverQuest.id = questId; // Ensure we're updating the correct quest
            
            const result = await this.updateServerQuest(serverQuest);
            this.recordExport(template, result, metadata, 'update');
            
            return result;
            
        } catch (error) {
            console.error('Quest update failed:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }

    /**
     * Batch export multiple quests
     */
    async batchExport(questBuilders: Array<{ builder: QuestBuilder; metadata?: ExportMetadata }>): Promise<BatchExportResult> {
        const results: ExportResult[] = [];
        const failed: Array<{ index: number; error: string }> = [];
        
        for (let i = 0; i < questBuilders.length; i++) {
            const { builder, metadata = {} } = questBuilders[i];
            
            try {
                const result = await this.exportToServer(builder, metadata);
                results.push(result);
                
                if (!result.success) {
                    failed.push({ index: i, error: result.error || 'Unknown error' });
                }
                
                // Add delay to avoid overwhelming server
                await new Promise(resolve => setTimeout(resolve, 100));
                
            } catch (error) {
                const errorMsg = error instanceof Error ? error.message : 'Unknown error';
                failed.push({ index: i, error: errorMsg });
                results.push({ success: false, error: errorMsg });
            }
        }
        
        return {
            totalQuests: questBuilders.length,
            successful: results.filter(r => r.success).length,
            failed: failed.length,
            results,
            failedQuests: failed
        };
    }

    // === Conversion Methods ===

    private async convertToServerFormat(template: QuestTemplate, metadata: ExportMetadata): Promise<ServerQuestData> {
        console.log('Converting quest template to server format...');
        
        // Find start node to get quest metadata
        const startNode = template.nodes.find(node => node.type === NodeType.START);
        if (!startNode) {
            throw new Error('Quest must have a start node');
        }

        const startData = startNode.data;
        
        // Convert objectives from node graph
        const objectives = await this.extractObjectives(template);
        
        // Convert requirements
        const requirements = await this.extractRequirements(template);
        
        // Convert rewards
        const rewards = await this.extractRewards(template);
        
        // Extract quest flow and conditions
        const questFlow = await this.analyzeQuestFlow(template);
        
        const serverQuest: ServerQuestData = {
            id: metadata.questId || '',
            world_id: metadata.worldId || 1,
            name: startData.questName || 'Unnamed Quest',
            description: startData.questDescription || '',
            category: this.mapCategory(startData.category || 'side_quest'),
            difficulty: this.mapDifficulty(startData.difficulty || 'normal'),
            requirements,
            objectives,
            rewards,
            flags: startData.flags || [],
            max_participants: startData.maxParticipants,
            is_repeatable: startData.isRepeatable || false,
            cooldown_hours: startData.cooldownHours,
            auto_accept: startData.autoAccept || false,
            npc_giver_id: startData.npcGiver,
            start_dialogue: startData.startDialogue,
            completion_dialogue: startData.completionDialogue,
            abandonment_allowed: startData.abandonmentAllowed !== false,
            time_limit_minutes: startData.timeLimit,
            metadata: {
                ...metadata,
                editorVersion: '1.0',
                questFlow,
                originalTemplate: template,
                exportedAt: new Date().toISOString()
            }
        };
        
        return serverQuest;
    }

    private async extractObjectives(template: QuestTemplate): Promise<ServerObjective[]> {
        const objectives: ServerObjective[] = [];
        let objectiveIndex = 0;
        
        // Find all objective nodes
        const objectiveNodes = template.nodes.filter(node => node.type === NodeType.OBJECTIVE);
        
        for (const node of objectiveNodes) {
            const data = node.data;
            
            const objective: ServerObjective = {
                id: `obj_${objectiveIndex++}`,
                type: this.mapObjectiveType(data.objectiveType),
                title: data.title || `Objective ${objectiveIndex}`,
                description: data.description || '',
                required: data.required !== false,
                max_progress: data.quantity || 1,
                conditions: this.convertConditions(data.conditions || []),
                rewards: this.convertObjectiveRewards(data.rewards || [])
            };
            
            objectives.push(objective);
        }
        
        return objectives;
    }

    private async extractRequirements(template: QuestTemplate): Promise<ServerRequirement[]> {
        const requirements: ServerRequirement[] = [];
        
        // Extract requirements from start node
        const startNode = template.nodes.find(node => node.type === NodeType.START);
        if (startNode && startNode.data.requirements) {
            for (const req of startNode.data.requirements) {
                requirements.push({
                    type: req.type,
                    level: req.level,
                    quest_id_required: req.questId,
                    flag_name: req.flagName,
                    flag_value: req.flagValue,
                    item_id: req.itemId,
                    quantity: req.quantity,
                    class_name: req.className,
                    metadata: req.metadata || {}
                });
            }
        }
        
        return requirements;
    }

    private async extractRewards(template: QuestTemplate): Promise<ServerReward[]> {
        const rewards: ServerReward[] = [];
        
        // Find all reward nodes
        const rewardNodes = template.nodes.filter(node => node.type === NodeType.REWARD);
        
        for (const node of rewardNodes) {
            const data = node.data;
            
            const reward: ServerReward = {
                type: data.rewardType,
                item_id: data.itemId,
                quantity: data.quantity,
                experience: data.experience,
                currency: data.currency,
                flag_name: data.flagName,
                flag_value: data.flagValue,
                metadata: data.metadata || {}
            };
            
            rewards.push(reward);
        }
        
        return rewards;
    }

    private async analyzeQuestFlow(template: QuestTemplate): Promise<QuestFlow> {
        const flow: QuestFlow = {
            startNode: '',
            endNodes: [],
            branches: [],
            conditions: [],
            criticalPath: []
        };
        
        // Find flow nodes
        const startNode = template.nodes.find(n => n.type === NodeType.START);
        const endNodes = template.nodes.filter(n => n.type === NodeType.END);
        const branchNodes = template.nodes.filter(n => n.type === NodeType.BRANCH);
        const conditionNodes = template.nodes.filter(n => n.type === NodeType.CONDITION);
        
        if (startNode) flow.startNode = startNode.id;
        flow.endNodes = endNodes.map(n => n.id);
        
        // Analyze branches
        for (const branchNode of branchNodes) {
            const outgoingConnections = template.connections.filter(c => c.fromNodeId === branchNode.id);
            flow.branches.push({
                nodeId: branchNode.id,
                type: branchNode.data.branchType || 'condition',
                conditions: branchNode.data.conditions || [],
                outputs: outgoingConnections.map(c => ({ 
                    nodeId: c.toNodeId, 
                    condition: c.fromOutput 
                }))
            });
        }
        
        // Analyze conditions
        for (const condNode of conditionNodes) {
            flow.conditions.push({
                nodeId: condNode.id,
                type: condNode.data.conditionType,
                target: condNode.data.target,
                operator: condNode.data.operator,
                value: condNode.data.value
            });
        }
        
        // Calculate critical path (simplified)
        flow.criticalPath = this.calculateCriticalPath(template);
        
        return flow;
    }

    private calculateCriticalPath(template: QuestTemplate): string[] {
        // Simple path from start to first end node
        const startNode = template.nodes.find(n => n.type === NodeType.START);
        const endNode = template.nodes.find(n => n.type === NodeType.END);
        
        if (!startNode || !endNode) return [];
        
        return this.findPath(template, startNode.id, endNode.id);
    }

    private findPath(template: QuestTemplate, fromId: string, toId: string, visited: Set<string> = new Set()): string[] {
        if (fromId === toId) return [fromId];
        if (visited.has(fromId)) return [];
        
        visited.add(fromId);
        
        const connections = template.connections.filter(c => c.fromNodeId === fromId);
        
        for (const connection of connections) {
            const path = this.findPath(template, connection.toNodeId, toId, new Set(visited));
            if (path.length > 0) {
                return [fromId, ...path];
            }
        }
        
        return [];
    }

    // === Server Communication ===

    private async uploadToServer(questData: ServerQuestData): Promise<ExportResult> {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Server upload timeout'));
            }, 30000);
            
            // Send quest data to server for database insertion
            this.netClient.send('QuestCreate', questData);
            
            // Wait for server response
            const handleResponse = (response: any) => {
                clearTimeout(timeout);
                this.netClient.off('QuestCreateResponse', handleResponse);
                this.netClient.off('QuestCreateError', handleError);
                
                resolve({
                    success: true,
                    questId: response.questId,
                    message: 'Quest created successfully'
                });
            };
            
            const handleError = (error: any) => {
                clearTimeout(timeout);
                this.netClient.off('QuestCreateResponse', handleResponse);
                this.netClient.off('QuestCreateError', handleError);
                
                resolve({
                    success: false,
                    error: error.message || 'Server error'
                });
            };
            
            this.netClient.on('QuestCreateResponse', handleResponse);
            this.netClient.on('QuestCreateError', handleError);
        });
    }

    private async updateServerQuest(questData: ServerQuestData): Promise<ExportResult> {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Server update timeout'));
            }, 30000);
            
            this.netClient.send('QuestUpdate', questData);
            
            const handleResponse = (response: any) => {
                clearTimeout(timeout);
                this.netClient.off('QuestUpdateResponse', handleResponse);
                this.netClient.off('QuestUpdateError', handleError);
                
                resolve({
                    success: true,
                    questId: response.questId,
                    message: 'Quest updated successfully'
                });
            };
            
            const handleError = (error: any) => {
                clearTimeout(timeout);
                this.netClient.off('QuestUpdateResponse', handleResponse);
                this.netClient.off('QuestUpdateError', handleError);
                
                resolve({
                    success: false,
                    error: error.message || 'Server error'
                });
            };
            
            this.netClient.on('QuestUpdateResponse', handleResponse);
            this.netClient.on('QuestUpdateError', handleError);
        });
    }

    // === Validation ===

    private validateQuestTemplate(template: QuestTemplate): ValidationResult {
        const errors: string[] = [];
        const warnings: string[] = [];
        
        // Check for start node
        const startNodes = template.nodes.filter(n => n.type === NodeType.START);
        if (startNodes.length === 0) {
            errors.push('Quest must have exactly one start node');
        } else if (startNodes.length > 1) {
            errors.push('Quest can only have one start node');
        }
        
        // Check for end nodes
        const endNodes = template.nodes.filter(n => n.type === NodeType.END);
        if (endNodes.length === 0) {
            warnings.push('Quest has no end nodes - may run indefinitely');
        }
        
        // Check objectives
        const objectiveNodes = template.nodes.filter(n => n.type === NodeType.OBJECTIVE);
        if (objectiveNodes.length === 0) {
            warnings.push('Quest has no objectives');
        }
        
        // Validate connections
        for (const connection of template.connections) {
            const fromNode = template.nodes.find(n => n.id === connection.fromNodeId);
            const toNode = template.nodes.find(n => n.id === connection.toNodeId);
            
            if (!fromNode) {
                errors.push(`Invalid connection: from node ${connection.fromNodeId} not found`);
            }
            if (!toNode) {
                errors.push(`Invalid connection: to node ${connection.toNodeId} not found`);
            }
        }
        
        // Check for disconnected nodes
        const connectedNodes = new Set<string>();
        for (const connection of template.connections) {
            connectedNodes.add(connection.fromNodeId);
            connectedNodes.add(connection.toNodeId);
        }
        
        for (const node of template.nodes) {
            if (!connectedNodes.has(node.id) && node.type !== NodeType.START) {
                warnings.push(`Node ${node.id} is not connected to quest flow`);
            }
        }
        
        return {
            valid: errors.length === 0,
            errors,
            warnings
        };
    }

    // === Helper Methods ===

    private convertConditions(conditions: any[]): any[] {
        return conditions.map(condition => ({
            type: condition.type,
            target: condition.target,
            operator: condition.operator,
            value: condition.value,
            metadata: condition.metadata || {}
        }));
    }

    private convertObjectiveRewards(rewards: any[]): any[] {
        return rewards.map(reward => ({
            type: reward.type,
            item_id: reward.itemId,
            quantity: reward.quantity,
            experience: reward.experience,
            currency: reward.currency
        }));
    }

    private mapCategory(category: string): string {
        const categoryMap: Record<string, string> = {
            'main': 'main_story',
            'side': 'side_quest',
            'daily': 'daily',
            'weekly': 'weekly',
            'event': 'event'
        };
        return categoryMap[category] || 'side_quest';
    }

    private mapDifficulty(difficulty: string): string {
        const difficultyMap: Record<string, string> = {
            'trivial': 'trivial',
            'easy': 'easy',
            'normal': 'normal',
            'hard': 'hard',
            'elite': 'elite',
            'legendary': 'legendary'
        };
        return difficultyMap[difficulty] || 'normal';
    }

    private mapObjectiveType(type: string): string {
        const typeMap: Record<string, string> = {
            'kill': 'kill_entity',
            'collect': 'collect_item',
            'deliver': 'deliver_item',
            'talk': 'talk_to_npc',
            'reach': 'reach_location',
            'use': 'use_item',
            'craft': 'craft_item'
        };
        return typeMap[type] || 'custom';
    }

    private generatePreview(template: QuestTemplate): QuestPreview {
        const startNode = template.nodes.find(n => n.type === NodeType.START);
        const objectives = template.nodes.filter(n => n.type === NodeType.OBJECTIVE);
        const rewards = template.nodes.filter(n => n.type === NodeType.REWARD);
        
        return {
            name: startNode?.data.questName || 'Unnamed Quest',
            description: startNode?.data.questDescription || '',
            objectiveCount: objectives.length,
            rewardCount: rewards.length,
            estimatedDuration: this.estimateDuration(template),
            complexity: this.calculateComplexity(template)
        };
    }

    private calculateComplexity(template: QuestTemplate): QuestComplexity {
        const nodeCount = template.nodes.length;
        const connectionCount = template.connections.length;
        const branchCount = template.nodes.filter(n => n.type === NodeType.BRANCH).length;
        const conditionCount = template.nodes.filter(n => n.type === NodeType.CONDITION).length;
        
        const score = nodeCount * 1 + connectionCount * 0.5 + branchCount * 2 + conditionCount * 1.5;
        
        let level: 'simple' | 'medium' | 'complex' | 'advanced';
        if (score < 10) level = 'simple';
        else if (score < 25) level = 'medium';
        else if (score < 50) level = 'complex';
        else level = 'advanced';
        
        return { score, level };
    }

    private estimateDuration(template: QuestTemplate): number {
        const objectives = template.nodes.filter(n => n.type === NodeType.OBJECTIVE);
        const branches = template.nodes.filter(n => n.type === NodeType.BRANCH);
        
        // Basic estimation: 5 minutes per objective + 2 minutes per branch
        return objectives.length * 5 + branches.length * 2;
    }

    private recordExport(template: QuestTemplate, result: ExportResult, metadata: ExportMetadata, action: 'create' | 'update' = 'create'): void {
        const record: ExportRecord = {
            id: Date.now().toString(),
            questName: template.name,
            action,
            timestamp: new Date(),
            success: result.success,
            questId: result.questId,
            error: result.error,
            metadata
        };
        
        this.exportHistory.unshift(record);
        
        // Limit history size
        if (this.exportHistory.length > 50) {
            this.exportHistory = this.exportHistory.slice(0, 50);
        }
    }

    // === Public API ===

    getExportHistory(): ExportRecord[] {
        return this.exportHistory.slice();
    }

    clearExportHistory(): void {
        this.exportHistory = [];
    }

    getLastExport(): ExportRecord | null {
        return this.exportHistory[0] || null;
    }
}

// === Type Definitions ===

export interface ExportMetadata {
    questId?: string;
    worldId?: number;
    version?: string;
    author?: string;
    tags?: string[];
    notes?: string;
}

export interface ExportResult {
    success: boolean;
    questId?: string;
    error?: string;
    message?: string;
    details?: any;
}

export interface ExportPreviewResult {
    template: QuestTemplate;
    serverQuest: ServerQuestData;
    validation: ValidationResult;
    preview: QuestPreview;
    estimatedComplexity: QuestComplexity;
}

export interface BatchExportResult {
    totalQuests: number;
    successful: number;
    failed: number;
    results: ExportResult[];
    failedQuests: Array<{ index: number; error: string }>;
}

export interface ValidationResult {
    valid: boolean;
    errors: string[];
    warnings: string[];
}

export interface QuestPreview {
    name: string;
    description: string;
    objectiveCount: number;
    rewardCount: number;
    estimatedDuration: number;
    complexity: QuestComplexity;
}

export interface QuestComplexity {
    score: number;
    level: 'simple' | 'medium' | 'complex' | 'advanced';
}

export interface ExportRecord {
    id: string;
    questName: string;
    action: 'create' | 'update';
    timestamp: Date;
    success: boolean;
    questId?: string;
    error?: string;
    metadata: ExportMetadata;
}

// Server data format interfaces
export interface ServerQuestData {
    id: string;
    world_id: number;
    name: string;
    description: string;
    category: string;
    difficulty: string;
    requirements: ServerRequirement[];
    objectives: ServerObjective[];
    rewards: ServerReward[];
    flags: any[];
    max_participants?: number;
    is_repeatable: boolean;
    cooldown_hours?: number;
    auto_accept: boolean;
    npc_giver_id?: string;
    start_dialogue?: string;
    completion_dialogue?: string;
    abandonment_allowed: boolean;
    time_limit_minutes?: number;
    metadata: any;
}

export interface ServerObjective {
    id: string;
    type: string;
    title: string;
    description: string;
    required: boolean;
    max_progress: number;
    conditions: any[];
    rewards: any[];
}

export interface ServerRequirement {
    type: string;
    level?: number;
    quest_id_required?: string;
    flag_name?: string;
    flag_value?: any;
    item_id?: string;
    quantity?: number;
    class_name?: string;
    metadata: any;
}

export interface ServerReward {
    type: string;
    item_id?: string;
    quantity?: number;
    experience?: number;
    currency?: number;
    flag_name?: string;
    flag_value?: any;
    metadata: any;
}

export interface QuestFlow {
    startNode: string;
    endNodes: string[];
    branches: any[];
    conditions: any[];
    criticalPath: string[];
}
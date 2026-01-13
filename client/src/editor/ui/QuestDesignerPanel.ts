import { QuestBuilder } from '../quest/QuestBuilder';
import { QuestTemplate, NodeType, QuestEditorState } from '../quest/QuestBuilderTypes';
import { QuestExporter } from '../quest/QuestExporter';
import { QuestAssignmentPanel } from './QuestAssignmentPanel';
import { NetClient } from '../../net/client';

/**
 * Quest Designer Panel - UI Integration for the Quest Builder
 * Provides the interface between the visual quest editor and the main editor
 */
export class QuestDesignerPanel {
    private containerId: string;
    private container!: HTMLElement;
    private questBuilder: QuestBuilder | null = null;
    private questExporter: QuestExporter | null = null;
    private questAssignmentPanel: QuestAssignmentPanel | null = null;
    private phaserGame: Phaser.Game | null = null;
    private isVisible: boolean = false;
    private currentQuestId: string | null = null;

    constructor(containerId: string) {
        this.containerId = containerId;
    }

    initialize(): void {
        this.createContainer();
        this.createToolbar();
        this.setupNetworkClient();
        this.initializeAssignmentPanel();
    }

    private createContainer(): void {
        // Create main container
        this.container = document.createElement('div');
        this.container.id = this.containerId;
        this.container.className = 'quest-designer-panel';
        this.container.innerHTML = `
            <div class="quest-designer-header">
                <h3>🎯 Quest Designer</h3>
                <div class="quest-toolbar" id="questToolbar">
                    <button id="btnNewQuest" class="btn btn-primary">New Quest</button>
                    <button id="btnLoadQuest" class="btn">Load Quest</button>
                    <button id="btnSaveQuest" class="btn">Save Quest</button>
                    <button id="btnExportQuest" class="btn btn-success">Export to Server</button>
                    <div class="toolbar-separator"></div>
                    <button id="btnQuestSelect" class="btn tool-btn active" title="Select">✋</button>
                    <button id="btnQuestConnect" class="btn tool-btn" title="Connect">🔗</button>
                    <button id="btnQuestPan" class="btn tool-btn" title="Pan">👋</button>
                    <div class="toolbar-separator"></div>
                    <button id="btnAddObjective" class="btn tool-btn" title="Add Objective">🎯</button>
                    <button id="btnAddCondition" class="btn tool-btn" title="Add Condition">❓</button>
                    <button id="btnAddReward" class="btn tool-btn" title="Add Reward">🎁</button>
                    <button id="btnAddBranch" class="btn tool-btn" title="Add Branch">🌿</button>
                    <div class="toolbar-separator"></div>
                    <button id="btnQuestValidate" class="btn" title="Validate Quest">✅</button>
                    <button id="btnQuestPreview" class="btn" title="Preview Quest">👁️</button>
                    <div class="toolbar-separator"></div>
                    <button id="btnQuestAssignment" class="btn btn-assignment" title="Quest Assignment">🔗 Assign</button>
                    <button id="btnCloseQuest" class="btn btn-close" title="Close Quest Designer">✖️</button>
                </div>
            </div>
            <div class="quest-designer-body">
                <div class="quest-canvas-container" id="questCanvasContainer">
                    <div class="quest-canvas" id="questCanvas"></div>
                </div>
                <div class="quest-properties-panel" id="questPropertiesPanel">
                    <div class="properties-header">
                        <h4>Properties</h4>
                    </div>
                    <div class="properties-content" id="questPropertiesContent">
                        <p class="no-selection">Select a node to edit its properties</p>
                    </div>
                </div>
            </div>
            <div class="quest-designer-footer">
                <div class="quest-status" id="questStatus">
                    <span class="status-item">Ready</span>
                </div>
                <div class="quest-stats" id="questStats">
                    <span class="stat-item">Nodes: <span id="nodeCount">0</span></span>
                    <span class="stat-item">Connections: <span id="connectionCount">0</span></span>
                </div>
            </div>
        `;

        // Add styles
        this.addStyles();

        // Append to body (will be positioned as overlay)
        document.body.appendChild(this.container);
    }

    private createToolbar(): void {
        // Set up toolbar event listeners
        const toolbar = this.container.querySelector('#questToolbar');
        if (!toolbar) return;

        // File operations
        this.setupButton('#btnNewQuest', () => this.newQuest());
        this.setupButton('#btnLoadQuest', () => this.loadQuest());
        this.setupButton('#btnSaveQuest', () => this.saveQuest());
        this.setupButton('#btnExportQuest', () => this.exportQuest());

        // Tools
        this.setupButton('#btnQuestSelect', () => this.setTool('select'));
        this.setupButton('#btnQuestConnect', () => this.setTool('connect'));
        this.setupButton('#btnQuestPan', () => this.setTool('pan'));

        // Node creation
        this.setupButton('#btnAddObjective', () => this.addNode(NodeType.OBJECTIVE));
        this.setupButton('#btnAddCondition', () => this.addNode(NodeType.CONDITION));
        this.setupButton('#btnAddReward', () => this.addNode(NodeType.REWARD));
        this.setupButton('#btnAddBranch', () => this.addNode(NodeType.BRANCH));

        // Utilities
        this.setupButton('#btnQuestValidate', () => this.validateQuest());
        this.setupButton('#btnQuestPreview', () => this.previewQuest());
        this.setupButton('#btnQuestAssignment', () => this.toggleAssignmentPanel());
        this.setupButton('#btnCloseQuest', () => this.hide());
    }

    private setupButton(selector: string, handler: () => void): void {
        const button = this.container.querySelector(selector);
        if (button) {
            button.addEventListener('click', handler);
        }
    }

    private setupNetworkClient(): void {
        // Initialize quest exporter with network client
        // This would be connected to the main editor's network client
        const netClient = (window as any).editorNetClient || null;
        if (netClient) {
            this.questExporter = new QuestExporter(netClient);
        }
    }

    // === Phaser Quest Builder Integration ===

    private initializeQuestBuilder(): void {
        if (this.questBuilder) {
            return; // Already initialized
        }

        const canvasContainer = this.container.querySelector('#questCanvas') as HTMLElement;
        if (!canvasContainer) return;

        // Create Phaser game configuration
        const config: Phaser.Types.Core.GameConfig = {
            type: Phaser.AUTO,
            width: canvasContainer.clientWidth || 800,
            height: canvasContainer.clientHeight || 600,
            parent: canvasContainer,
            backgroundColor: '#2c2c2c',
            scene: [],
            physics: {
                default: 'arcade',
                arcade: { debug: false }
            },
            scale: {
                mode: Phaser.Scale.RESIZE,
                autoCenter: Phaser.Scale.CENTER_BOTH
            }
        };

        // Create Phaser game
        this.phaserGame = new Phaser.Game(config);

        // Create and add quest builder scene
        this.questBuilder = new QuestBuilder();
        this.phaserGame.scene.add('QuestBuilder', this.questBuilder, true);

        // Set up event listeners for quest builder events
        this.setupQuestBuilderEvents();
    }

    private setupQuestBuilderEvents(): void {
        if (!this.questBuilder) return;

        // Listen for node selection changes
        this.questBuilder.on('nodeSelected', (node: any) => {
            this.showNodeProperties(node);
            this.updateStats();
        });

        this.questBuilder.on('nodeDeselected', () => {
            this.hideNodeProperties();
        });

        // Listen for quest changes
        this.questBuilder.on('questChanged', () => {
            this.updateStats();
            this.updateStatus('Modified');
        });

        // Listen for validation events
        this.questBuilder.on('validationError', (error: string) => {
            this.updateStatus(`Error: ${error}`, 'error');
        });
    }

    // === Quest Operations ===

    private async newQuest(): Promise<void> {
        if (this.questBuilder) {
            // Clear current quest
            this.questBuilder.clearQuest();
            this.currentQuestId = null;
            this.updateStatus('New quest created');
            this.updateStats();
        }
    }

    private async loadQuest(): Promise<void> {
        // Show quest loading dialog
        const questList = await this.getAvailableQuests();
        const selectedQuest = await this.showQuestSelectionDialog(questList);
        
        if (selectedQuest && this.questBuilder) {
            try {
                // Load quest template
                const template = await this.loadQuestTemplate(selectedQuest.id);
                this.questBuilder.importQuest(template);
                this.currentQuestId = selectedQuest.id;
                this.updateStatus(`Loaded: ${selectedQuest.name}`);
                this.updateStats();
            } catch (error) {
                this.updateStatus('Failed to load quest', 'error');
                console.error('Quest load error:', error);
            }
        }
    }

    private async saveQuest(): Promise<void> {
        if (!this.questBuilder) return;

        try {
            const template = this.questBuilder.exportQuest();
            
            if (this.currentQuestId) {
                // Update existing quest
                await this.updateQuestTemplate(this.currentQuestId, template);
                this.updateStatus('Quest updated');
            } else {
                // Create new quest
                const questId = await this.createQuestTemplate(template);
                this.currentQuestId = questId;
                this.updateStatus('Quest saved');
            }
        } catch (error) {
            this.updateStatus('Failed to save quest', 'error');
            console.error('Quest save error:', error);
        }
    }

    private async exportQuest(): Promise<void> {
        if (!this.questBuilder || !this.questExporter) {
            this.updateStatus('Export not available', 'error');
            return;
        }

        try {
            this.updateStatus('Exporting to server...');
            
            const metadata = await this.showExportDialog();
            if (!metadata) return;

            const result = await this.questExporter.exportToServer(this.questBuilder, metadata);
            
            if (result.success) {
                this.updateStatus(`Exported successfully: ${result.questId}`);
                this.currentQuestId = result.questId;
            } else {
                this.updateStatus(`Export failed: ${result.error}`, 'error');
            }
        } catch (error) {
            this.updateStatus('Export error', 'error');
            console.error('Quest export error:', error);
        }
    }

    // === Tool Management ===

    private setTool(tool: string): void {
        if (!this.questBuilder) return;

        // Update toolbar button states
        const toolButtons = this.container.querySelectorAll('.tool-btn');
        toolButtons.forEach(btn => btn.classList.remove('active'));
        
        const activeButton = this.container.querySelector(`#btnQuest${tool.charAt(0).toUpperCase() + tool.slice(1)}`);
        if (activeButton) {
            activeButton.classList.add('active');
        }

        // Set quest builder state
        const editorState = {
            select: QuestEditorState.SELECT,
            connect: QuestEditorState.CONNECT,
            pan: QuestEditorState.PAN
        }[tool];

        if (editorState !== undefined) {
            this.questBuilder.setEditorState(editorState);
        }
    }

    private addNode(nodeType: NodeType): void {
        if (!this.questBuilder) return;

        // Get center position
        const canvasContainer = this.container.querySelector('#questCanvas') as HTMLElement;
        const centerX = canvasContainer.clientWidth / 2;
        const centerY = canvasContainer.clientHeight / 2;

        // Add random offset to avoid overlapping
        const offsetX = (Math.random() - 0.5) * 200;
        const offsetY = (Math.random() - 0.5) * 200;

        this.questBuilder.createNode(nodeType, centerX + offsetX, centerY + offsetY);
        this.updateStats();
    }

    // === Property Panel ===

    private showNodeProperties(node: any): void {
        const propertiesContent = this.container.querySelector('#questPropertiesContent');
        if (!propertiesContent) return;

        const properties = this.generateNodePropertyForm(node);
        propertiesContent.innerHTML = properties;
        
        // Set up property form event listeners
        this.setupPropertyFormEvents(node);
    }

    private hideNodeProperties(): void {
        const propertiesContent = this.container.querySelector('#questPropertiesContent');
        if (propertiesContent) {
            propertiesContent.innerHTML = '<p class="no-selection">Select a node to edit its properties</p>';
        }
    }

    private generateNodePropertyForm(node: any): string {
        let form = `<form class="node-properties-form" id="nodeForm">`;
        form += `<input type="hidden" id="nodeId" value="${node.id}">`;
        
        // Basic properties
        form += `<div class="form-group">`;
        form += `<label for="nodeTitle">Title:</label>`;
        form += `<input type="text" id="nodeTitle" value="${node.title}" class="form-control">`;
        form += `</div>`;

        // Type-specific properties
        switch (node.type) {
            case NodeType.START:
                form += this.generateStartNodeProperties(node.data);
                break;
            case NodeType.OBJECTIVE:
                form += this.generateObjectiveNodeProperties(node.data);
                break;
            case NodeType.CONDITION:
                form += this.generateConditionNodeProperties(node.data);
                break;
            case NodeType.REWARD:
                form += this.generateRewardNodeProperties(node.data);
                break;
            case NodeType.BRANCH:
                form += this.generateBranchNodeProperties(node.data);
                break;
        }

        form += `<div class="form-actions">`;
        form += `<button type="button" id="btnUpdateNode" class="btn btn-primary btn-sm">Update</button>`;
        form += `<button type="button" id="btnDeleteNode" class="btn btn-danger btn-sm">Delete</button>`;
        form += `</div>`;
        form += `</form>`;

        return form;
    }

    private generateStartNodeProperties(data: any): string {
        return `
            <div class="form-group">
                <label for="questName">Quest Name:</label>
                <input type="text" id="questName" value="${data.questName || ''}" class="form-control">
            </div>
            <div class="form-group">
                <label for="questDescription">Description:</label>
                <textarea id="questDescription" class="form-control" rows="3">${data.questDescription || ''}</textarea>
            </div>
            <div class="form-group">
                <label for="questCategory">Category:</label>
                <select id="questCategory" class="form-control">
                    <option value="main" ${data.category === 'main' ? 'selected' : ''}>Main Story</option>
                    <option value="side" ${data.category === 'side' ? 'selected' : ''}>Side Quest</option>
                    <option value="daily" ${data.category === 'daily' ? 'selected' : ''}>Daily</option>
                    <option value="weekly" ${data.category === 'weekly' ? 'selected' : ''}>Weekly</option>
                    <option value="event" ${data.category === 'event' ? 'selected' : ''}>Event</option>
                </select>
            </div>
            <div class="form-group">
                <label for="questDifficulty">Difficulty:</label>
                <select id="questDifficulty" class="form-control">
                    <option value="trivial" ${data.difficulty === 'trivial' ? 'selected' : ''}>Trivial</option>
                    <option value="easy" ${data.difficulty === 'easy' ? 'selected' : ''}>Easy</option>
                    <option value="normal" ${data.difficulty === 'normal' ? 'selected' : ''}>Normal</option>
                    <option value="hard" ${data.difficulty === 'hard' ? 'selected' : ''}>Hard</option>
                    <option value="elite" ${data.difficulty === 'elite' ? 'selected' : ''}>Elite</option>
                </select>
            </div>
            <div class="form-group">
                <label>
                    <input type="checkbox" id="autoAccept" ${data.autoAccept ? 'checked' : ''}>
                    Auto Accept
                </label>
            </div>
        `;
    }

    private generateObjectiveNodeProperties(data: any): string {
        return `
            <div class="form-group">
                <label for="objectiveType">Type:</label>
                <select id="objectiveType" class="form-control">
                    <option value="kill" ${data.objectiveType === 'kill' ? 'selected' : ''}>Kill Entities</option>
                    <option value="collect" ${data.objectiveType === 'collect' ? 'selected' : ''}>Collect Items</option>
                    <option value="deliver" ${data.objectiveType === 'deliver' ? 'selected' : ''}>Deliver Items</option>
                    <option value="talk" ${data.objectiveType === 'talk' ? 'selected' : ''}>Talk to NPC</option>
                    <option value="reach" ${data.objectiveType === 'reach' ? 'selected' : ''}>Reach Location</option>
                    <option value="use" ${data.objectiveType === 'use' ? 'selected' : ''}>Use Item</option>
                    <option value="craft" ${data.objectiveType === 'craft' ? 'selected' : ''}>Craft Item</option>
                </select>
            </div>
            <div class="form-group">
                <label for="objectiveDescription">Description:</label>
                <textarea id="objectiveDescription" class="form-control" rows="2">${data.description || ''}</textarea>
            </div>
            <div class="form-group">
                <label for="objectiveTarget">Target:</label>
                <input type="text" id="objectiveTarget" value="${data.target || ''}" class="form-control" placeholder="e.g., goblin, sword, npc_id">
            </div>
            <div class="form-group">
                <label for="objectiveQuantity">Quantity:</label>
                <input type="number" id="objectiveQuantity" value="${data.quantity || 1}" class="form-control" min="1">
            </div>
            <div class="form-group">
                <label>
                    <input type="checkbox" id="objectiveRequired" ${data.required !== false ? 'checked' : ''}>
                    Required
                </label>
            </div>
        `;
    }

    private generateConditionNodeProperties(data: any): string {
        return `
            <div class="form-group">
                <label for="conditionType">Type:</label>
                <select id="conditionType" class="form-control">
                    <option value="has_item" ${data.conditionType === 'has_item' ? 'selected' : ''}>Has Item</option>
                    <option value="has_flag" ${data.conditionType === 'has_flag' ? 'selected' : ''}>Has Flag</option>
                    <option value="level_requirement" ${data.conditionType === 'level_requirement' ? 'selected' : ''}>Level Requirement</option>
                    <option value="time_of_day" ${data.conditionType === 'time_of_day' ? 'selected' : ''}>Time of Day</option>
                    <option value="location" ${data.conditionType === 'location' ? 'selected' : ''}>Location</option>
                </select>
            </div>
            <div class="form-group">
                <label for="conditionTarget">Target:</label>
                <input type="text" id="conditionTarget" value="${data.target || ''}" class="form-control">
            </div>
            <div class="form-group">
                <label for="conditionOperator">Operator:</label>
                <select id="conditionOperator" class="form-control">
                    <option value="eq" ${data.operator === 'eq' ? 'selected' : ''}>Equals</option>
                    <option value="ne" ${data.operator === 'ne' ? 'selected' : ''}>Not Equals</option>
                    <option value="gt" ${data.operator === 'gt' ? 'selected' : ''}>Greater Than</option>
                    <option value="gte" ${data.operator === 'gte' ? 'selected' : ''}>Greater Than or Equal</option>
                    <option value="lt" ${data.operator === 'lt' ? 'selected' : ''}>Less Than</option>
                    <option value="lte" ${data.operator === 'lte' ? 'selected' : ''}>Less Than or Equal</option>
                </select>
            </div>
            <div class="form-group">
                <label for="conditionValue">Value:</label>
                <input type="text" id="conditionValue" value="${data.value || ''}" class="form-control">
            </div>
        `;
    }

    private generateRewardNodeProperties(data: any): string {
        return `
            <div class="form-group">
                <label for="rewardType">Type:</label>
                <select id="rewardType" class="form-control">
                    <option value="item" ${data.rewardType === 'item' ? 'selected' : ''}>Item</option>
                    <option value="experience" ${data.rewardType === 'experience' ? 'selected' : ''}>Experience</option>
                    <option value="currency" ${data.rewardType === 'currency' ? 'selected' : ''}>Currency</option>
                    <option value="flag" ${data.rewardType === 'flag' ? 'selected' : ''}>Flag</option>
                    <option value="title" ${data.rewardType === 'title' ? 'selected' : ''}>Title</option>
                </select>
            </div>
            <div class="form-group" id="rewardItemGroup" ${data.rewardType !== 'item' ? 'style="display:none"' : ''}>
                <label for="rewardItemId">Item ID:</label>
                <input type="text" id="rewardItemId" value="${data.itemId || ''}" class="form-control">
            </div>
            <div class="form-group" id="rewardQuantityGroup" ${!['item', 'currency'].includes(data.rewardType) ? 'style="display:none"' : ''}>
                <label for="rewardQuantity">Quantity:</label>
                <input type="number" id="rewardQuantity" value="${data.quantity || 1}" class="form-control" min="1">
            </div>
            <div class="form-group" id="rewardExperienceGroup" ${data.rewardType !== 'experience' ? 'style="display:none"' : ''}>
                <label for="rewardExperience">Experience:</label>
                <input type="number" id="rewardExperience" value="${data.experience || 0}" class="form-control" min="0">
            </div>
        `;
    }

    private generateBranchNodeProperties(data: any): string {
        return `
            <div class="form-group">
                <label for="branchType">Branch Type:</label>
                <select id="branchType" class="form-control">
                    <option value="condition" ${data.branchType === 'condition' ? 'selected' : ''}>Condition</option>
                    <option value="random" ${data.branchType === 'random' ? 'selected' : ''}>Random</option>
                    <option value="player_choice" ${data.branchType === 'player_choice' ? 'selected' : ''}>Player Choice</option>
                </select>
            </div>
        `;
    }

    private setupPropertyFormEvents(node: any): void {
        const updateButton = this.container.querySelector('#btnUpdateNode');
        const deleteButton = this.container.querySelector('#btnDeleteNode');

        if (updateButton) {
            updateButton.addEventListener('click', () => this.updateNodeProperties(node));
        }

        if (deleteButton) {
            deleteButton.addEventListener('click', () => this.deleteNode(node));
        }

        // Dynamic form updates
        const rewardType = this.container.querySelector('#rewardType') as HTMLSelectElement;
        if (rewardType) {
            rewardType.addEventListener('change', this.updateRewardFormVisibility.bind(this));
        }
    }

    private updateRewardFormVisibility(): void {
        const rewardType = (this.container.querySelector('#rewardType') as HTMLSelectElement)?.value;
        
        const itemGroup = this.container.querySelector('#rewardItemGroup') as HTMLElement;
        const quantityGroup = this.container.querySelector('#rewardQuantityGroup') as HTMLElement;
        const expGroup = this.container.querySelector('#rewardExperienceGroup') as HTMLElement;

        // Hide all groups first
        [itemGroup, quantityGroup, expGroup].forEach(group => {
            if (group) group.style.display = 'none';
        });

        // Show relevant groups
        if (rewardType === 'item' && itemGroup && quantityGroup) {
            itemGroup.style.display = 'block';
            quantityGroup.style.display = 'block';
        } else if (rewardType === 'currency' && quantityGroup) {
            quantityGroup.style.display = 'block';
        } else if (rewardType === 'experience' && expGroup) {
            expGroup.style.display = 'block';
        }
    }

    private updateNodeProperties(node: any): void {
        // Collect form data and update node
        const form = this.container.querySelector('#nodeForm') as HTMLFormElement;
        if (!form || !this.questBuilder) return;

        const formData = new FormData(form);
        const updates: any = {};

        // Collect all form inputs
        const inputs = form.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            const element = input as HTMLInputElement;
            const name = element.id;
            
            if (element.type === 'checkbox') {
                updates[name] = element.checked;
            } else if (element.type === 'number') {
                updates[name] = parseFloat(element.value) || 0;
            } else {
                updates[name] = element.value;
            }
        });

        // Update node through quest builder
        this.questBuilder.updateNodeData(node.id, updates);
        this.updateStatus('Node updated');
    }

    private deleteNode(node: any): void {
        if (!this.questBuilder) return;

        if (confirm(`Delete node "${node.title}"?`)) {
            this.questBuilder.deleteNode(node.id);
            this.hideNodeProperties();
            this.updateStats();
            this.updateStatus('Node deleted');
        }
    }

    // === Validation and Preview ===

    private validateQuest(): void {
        if (!this.questBuilder) return;

        const validation = this.questBuilder.validateQuest();
        if (validation.valid) {
            this.updateStatus('✅ Quest is valid');
        } else {
            this.updateStatus(`❌ Validation failed: ${validation.errors[0]}`, 'error');
        }
    }

    private previewQuest(): void {
        if (!this.questBuilder) return;

        const template = this.questBuilder.exportQuest();
        const preview = this.generateQuestPreview(template);
        this.showPreviewDialog(preview);
    }

    // === UI Management ===

    private updateStatus(message: string, type: 'normal' | 'error' | 'warning' = 'normal'): void {
        const statusElement = this.container.querySelector('#questStatus .status-item');
        if (statusElement) {
            statusElement.textContent = message;
            statusElement.className = `status-item status-${type}`;
        }
    }

    private updateStats(): void {
        if (!this.questBuilder) return;

        const nodeCount = this.container.querySelector('#nodeCount');
        const connectionCount = this.container.querySelector('#connectionCount');

        if (nodeCount) {
            nodeCount.textContent = this.questBuilder.getNodeCount().toString();
        }
        if (connectionCount) {
            connectionCount.textContent = this.questBuilder.getConnectionCount().toString();
        }
    }

    // === Dialog Methods ===

    private async showQuestSelectionDialog(quests: any[]): Promise<any> {
        // Implementation for quest selection dialog
        return null; // Placeholder
    }

    private async showExportDialog(): Promise<any> {
        // Implementation for export metadata dialog
        return {
            worldId: 1,
            author: 'Quest Designer',
            version: '1.0'
        };
    }

    private showPreviewDialog(preview: string): void {
        // Implementation for preview dialog
        console.log('Quest Preview:', preview);
    }

    // === Data Operations ===

    private async getAvailableQuests(): Promise<any[]> {
        // Implementation to fetch available quests
        return [];
    }

    private async loadQuestTemplate(questId: string): Promise<QuestTemplate> {
        // Implementation to load quest template
        throw new Error('Not implemented');
    }

    private async createQuestTemplate(template: QuestTemplate): Promise<string> {
        // Implementation to create new quest template
        return 'new-quest-id';
    }

    private async updateQuestTemplate(questId: string, template: QuestTemplate): Promise<void> {
        // Implementation to update quest template
    }

    private generateQuestPreview(template: QuestTemplate): string {
        return `
            Quest: ${template.name}
            Description: ${template.description}
            Nodes: ${template.nodes.length}
            Connections: ${template.connections.length}
        `;
    }

    // === Styles ===

    private addStyles(): void {
        if (document.querySelector('#questDesignerStyles')) return;

        const style = document.createElement('style');
        style.id = 'questDesignerStyles';
        style.textContent = `
            .quest-designer-panel {
                position: fixed;
                top: 0;
                left: 0;
                width: 100vw;
                height: 100vh;
                background: #1e1e1e;
                color: #ffffff;
                z-index: 1000;
                display: none;
                flex-direction: column;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            }

            .quest-designer-panel.visible {
                display: flex;
            }

            .quest-designer-header {
                background: #2d2d2d;
                border-bottom: 1px solid #404040;
                padding: 10px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-shrink: 0;
            }

            .quest-designer-header h3 {
                margin: 0;
                color: #ffffff;
            }

            .quest-toolbar {
                display: flex;
                gap: 5px;
                align-items: center;
            }

            .quest-toolbar .btn {
                padding: 6px 12px;
                border: 1px solid #555;
                background: #383838;
                color: #ffffff;
                cursor: pointer;
                border-radius: 3px;
                font-size: 12px;
            }

            .quest-toolbar .btn:hover {
                background: #4a4a4a;
            }

            .quest-toolbar .btn.active {
                background: #0078d4;
                border-color: #106ebe;
            }

            .quest-toolbar .btn-primary {
                background: #0078d4;
                border-color: #106ebe;
            }

            .quest-toolbar .btn-success {
                background: #107c10;
                border-color: #0e6e0e;
            }

            .quest-toolbar .btn-danger {
                background: #d13438;
                border-color: #b02e31;
            }

            .quest-toolbar .btn-close {
                background: #d13438;
                border-color: #b02e31;
                margin-left: 20px;
            }

            .toolbar-separator {
                width: 1px;
                height: 20px;
                background: #555;
                margin: 0 5px;
            }

            .quest-designer-body {
                flex: 1;
                display: flex;
                overflow: hidden;
            }

            .quest-canvas-container {
                flex: 1;
                background: #2c2c2c;
                position: relative;
                overflow: hidden;
            }

            .quest-canvas {
                width: 100%;
                height: 100%;
            }

            .quest-properties-panel {
                width: 300px;
                background: #252526;
                border-left: 1px solid #404040;
                display: flex;
                flex-direction: column;
                flex-shrink: 0;
            }

            .properties-header {
                background: #2d2d2d;
                border-bottom: 1px solid #404040;
                padding: 10px;
            }

            .properties-header h4 {
                margin: 0;
                color: #ffffff;
                font-size: 14px;
            }

            .properties-content {
                flex: 1;
                padding: 15px;
                overflow-y: auto;
            }

            .properties-content .no-selection {
                color: #888;
                font-style: italic;
                text-align: center;
                margin-top: 50px;
            }

            .node-properties-form .form-group {
                margin-bottom: 15px;
            }

            .node-properties-form label {
                display: block;
                margin-bottom: 5px;
                color: #ffffff;
                font-size: 12px;
                font-weight: 500;
            }

            .node-properties-form .form-control {
                width: 100%;
                padding: 6px 10px;
                border: 1px solid #555;
                background: #3c3c3c;
                color: #ffffff;
                border-radius: 3px;
                font-size: 12px;
            }

            .node-properties-form .form-control:focus {
                outline: none;
                border-color: #0078d4;
            }

            .form-actions {
                margin-top: 20px;
                display: flex;
                gap: 10px;
            }

            .form-actions .btn {
                flex: 1;
                padding: 8px;
                border: 1px solid #555;
                background: #383838;
                color: #ffffff;
                cursor: pointer;
                border-radius: 3px;
                font-size: 12px;
            }

            .form-actions .btn-primary {
                background: #0078d4;
                border-color: #106ebe;
            }

            .form-actions .btn-danger {
                background: #d13438;
                border-color: #b02e31;
            }

            .quest-designer-footer {
                background: #2d2d2d;
                border-top: 1px solid #404040;
                padding: 8px 15px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                flex-shrink: 0;
                font-size: 12px;
            }

            .quest-status .status-item {
                color: #ffffff;
            }

            .quest-status .status-error {
                color: #ff6b6b;
            }

            .quest-status .status-warning {
                color: #ffa500;
            }

            .quest-stats {
                display: flex;
                gap: 20px;
            }

            .quest-stats .stat-item {
                color: #cccccc;
            }
        `;

        document.head.appendChild(style);
    }

    // === Public API ===

    show(): void {
        this.isVisible = true;
        this.container.classList.add('visible');
        
        // Initialize quest builder if not already done
        if (!this.questBuilder) {
            this.initializeQuestBuilder();
        }

        // Resize phaser game
        if (this.phaserGame) {
            this.phaserGame.scale.refresh();
        }
    }

    hide(): void {
        this.isVisible = false;
        this.container.classList.remove('visible');
    }

    isVisible(): boolean {
        return this.isVisible;
    }

    // === Assignment Panel Integration ===

    private initializeAssignmentPanel(): void {
        this.questAssignmentPanel = new QuestAssignmentPanel('questAssignmentPanel');
        this.questAssignmentPanel.initialize();
    }

    private toggleAssignmentPanel(): void {
        if (!this.questAssignmentPanel) return;

        if (this.questAssignmentPanel.isVisible()) {
            this.questAssignmentPanel.hide();
            this.updateAssignmentButton(false);
        } else {
            this.questAssignmentPanel.show();
            
            // Connect quest builder to assignment panel
            if (this.questBuilder) {
                this.questAssignmentPanel.setQuestBuilder(this.questBuilder);
            }
            
            // Set current scene if available
            const currentScene = this.getCurrentSceneId();
            if (currentScene) {
                this.questAssignmentPanel.setCurrentScene(currentScene);
            }
            
            this.updateAssignmentButton(true);
        }
    }

    private updateAssignmentButton(active: boolean): void {
        const button = this.container.querySelector('#btnQuestAssignment');
        if (button) {
            button.classList.toggle('active', active);
        }
    }

    private getCurrentSceneId(): string {
        // Try to get current scene from editor state
        // This would need to be connected to your scene manager
        return ''; // Placeholder - integrate with your scene system
    }

    destroy(): void {
        // Clean up assignment panel
        if (this.questAssignmentPanel) {
            this.questAssignmentPanel.hide();
            this.questAssignmentPanel = null;
        }
        
        if (this.phaserGame) {
            this.phaserGame.destroy(true);
            this.phaserGame = null;
        }
        
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
    }
}
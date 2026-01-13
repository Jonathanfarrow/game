import { QuestBuilder } from '../quest/QuestBuilder';
import { NodeType } from '../quest/QuestBuilderTypes';
import { AssignmentType, NodeScope, AssignmentTarget, AssignmentPreview } from '../../../../shared/types/QuestAssignment';

/**
 * Quest Assignment Panel
 * UI for assigning quest nodes to game entities (NPCs, scenes, areas)
 */
export class QuestAssignmentPanel {
    private containerId: string;
    private container!: HTMLElement;
    private questBuilder: QuestBuilder | null = null;
    private currentQuestId: string | null = null;
    private selectedNodeId: string | null = null;
    private availableTargets: AssignmentTarget[] = [];
    private currentScene: string = '';
    private isVisible: boolean = false;

    constructor(containerId: string) {
        this.containerId = containerId;
    }

    initialize(): void {
        this.createContainer();
        this.setupEventHandlers();
    }

    setQuestBuilder(questBuilder: QuestBuilder): void {
        this.questBuilder = questBuilder;
        this.setupQuestBuilderIntegration();
    }

    private createContainer(): void {
        this.container = document.createElement('div');
        this.container.id = this.containerId;
        this.container.className = 'quest-assignment-panel';
        this.container.innerHTML = `
            <div class="assignment-header">
                <h3>🔗 Quest Assignment</h3>
                <div class="assignment-toolbar">
                    <button id="btnRefreshTargets" class="btn btn-sm">↻ Refresh</button>
                    <button id="btnAssignmentHelp" class="btn btn-sm">❓ Help</button>
                    <button id="btnCloseAssignment" class="btn btn-sm btn-close">✖</button>
                </div>
            </div>
            
            <div class="assignment-body">
                <!-- Quest Info Section -->
                <div class="assignment-section">
                    <h4>Quest Information</h4>
                    <div class="quest-info">
                        <div class="info-item">
                            <label>Current Quest:</label>
                            <span id="currentQuestName">No quest selected</span>
                        </div>
                        <div class="info-item">
                            <label>Selected Node:</label>
                            <span id="selectedNodeName">No node selected</span>
                        </div>
                        <div class="info-item">
                            <label>Current Scene:</label>
                            <select id="sceneSelector" class="form-control">
                                <option value="">Select scene...</option>
                            </select>
                        </div>
                    </div>
                </div>

                <!-- Assignment Types Section -->
                <div class="assignment-section">
                    <h4>Assignment Type</h4>
                    <div class="assignment-type-tabs">
                        <div class="type-tab active" data-type="quest">Quest Assignment</div>
                        <div class="type-tab" data-type="node">Node Assignment</div>
                    </div>
                    
                    <!-- Quest Assignment Tab -->
                    <div class="assignment-content" id="questAssignmentContent">
                        <div class="assignment-description">
                            <p>Assign the entire quest to an NPC who will give it to players.</p>
                        </div>
                        <div class="target-selection">
                            <label>Assign Quest to NPC:</label>
                            <select id="questNPCSelector" class="form-control">
                                <option value="">Select NPC...</option>
                            </select>
                            <button id="btnAssignQuest" class="btn btn-primary" disabled>Assign Quest</button>
                        </div>
                    </div>
                    
                    <!-- Node Assignment Tab -->
                    <div class="assignment-content" id="nodeAssignmentContent" style="display: none;">
                        <div class="assignment-description">
                            <p>Assign individual quest nodes to specific locations, NPCs, or areas.</p>
                        </div>
                        
                        <div class="node-scope-selection">
                            <label>Assignment Scope:</label>
                            <div class="scope-options">
                                <label class="radio-option">
                                    <input type="radio" name="nodeScope" value="global" checked>
                                    <span>Global</span>
                                    <small>Progress tracked anywhere in game</small>
                                </label>
                                <label class="radio-option">
                                    <input type="radio" name="nodeScope" value="scene">
                                    <span>Scene-Specific</span>
                                    <small>Progress tracked only in assigned scene</small>
                                </label>
                                <label class="radio-option">
                                    <input type="radio" name="nodeScope" value="entity">
                                    <span>Entity-Specific</span>
                                    <small>Progress tied to specific NPC/object</small>
                                </label>
                            </div>
                        </div>
                        
                        <div class="target-type-selection">
                            <label>Assign Node to:</label>
                            <div class="target-type-buttons">
                                <button class="target-type-btn" data-target="npc">
                                    <span class="icon">👤</span>
                                    <span>NPC</span>
                                </button>
                                <button class="target-type-btn" data-target="area">
                                    <span class="icon">📍</span>
                                    <span>Area</span>
                                </button>
                                <button class="target-type-btn" data-target="scene">
                                    <span class="icon">🗺️</span>
                                    <span>Scene</span>
                                </button>
                                <button class="target-type-btn" data-target="spawn">
                                    <span class="icon">⚔️</span>
                                    <span>Spawn Point</span>
                                </button>
                            </div>
                        </div>
                        
                        <div class="target-list-section" id="targetListSection" style="display: none;">
                            <label id="targetListLabel">Available Targets:</label>
                            <div class="target-list" id="targetList">
                                <div class="no-targets">Select a target type to see available options</div>
                            </div>
                        </div>
                        
                        <div class="assignment-preview" id="assignmentPreview" style="display: none;">
                            <h4>Assignment Preview</h4>
                            <div class="preview-content">
                                <div class="preview-item">
                                    <label>Quest:</label>
                                    <span id="previewQuestName"></span>
                                </div>
                                <div class="preview-item">
                                    <label>Node:</label>
                                    <span id="previewNodeName"></span>
                                </div>
                                <div class="preview-item">
                                    <label>Target:</label>
                                    <span id="previewTargetName"></span>
                                </div>
                                <div class="preview-item">
                                    <label>Scope:</label>
                                    <span id="previewScope"></span>
                                </div>
                                <div class="preview-warnings" id="previewWarnings"></div>
                                <div class="preview-errors" id="previewErrors"></div>
                            </div>
                            <div class="preview-actions">
                                <button id="btnConfirmAssignment" class="btn btn-success">Confirm Assignment</button>
                                <button id="btnCancelAssignment" class="btn btn-secondary">Cancel</button>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Current Assignments Section -->
                <div class="assignment-section">
                    <h4>Current Assignments</h4>
                    <div class="assignments-list" id="assignmentsList">
                        <div class="no-assignments">No assignments for current quest</div>
                    </div>
                </div>
            </div>
        `;

        this.addStyles();
        document.body.appendChild(this.container);
    }

    private setupEventHandlers(): void {
        // Header buttons
        this.setupButton('#btnRefreshTargets', () => this.refreshTargets());
        this.setupButton('#btnAssignmentHelp', () => this.showHelp());
        this.setupButton('#btnCloseAssignment', () => this.hide());

        // Tab switching
        this.container.querySelectorAll('.type-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const type = (e.target as HTMLElement).dataset.type;
                this.switchAssignmentType(type || 'quest');
            });
        });

        // Quest assignment
        this.setupButton('#btnAssignQuest', () => this.assignQuestToNPC());
        this.container.querySelector('#questNPCSelector')?.addEventListener('change', () => this.validateQuestAssignment());

        // Node assignment
        this.container.querySelectorAll('input[name="nodeScope"]').forEach(radio => {
            radio.addEventListener('change', () => this.updateNodeScopeOptions());
        });

        this.container.querySelectorAll('.target-type-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetType = (e.currentTarget as HTMLElement).dataset.target;
                this.selectTargetType(targetType || '');
            });
        });

        // Assignment actions
        this.setupButton('#btnConfirmAssignment', () => this.confirmNodeAssignment());
        this.setupButton('#btnCancelAssignment', () => this.cancelAssignment());

        // Scene selector
        this.container.querySelector('#sceneSelector')?.addEventListener('change', (e) => {
            this.currentScene = (e.target as HTMLSelectElement).value;
            this.refreshTargets();
        });
    }

    private setupButton(selector: string, handler: () => void): void {
        const button = this.container.querySelector(selector);
        if (button) {
            button.addEventListener('click', handler);
        }
    }

    private setupQuestBuilderIntegration(): void {
        if (!this.questBuilder) return;

        // Listen for quest builder events
        this.questBuilder.on('questChanged', (questData) => {
            this.currentQuestId = questData.id;
            this.updateQuestInfo(questData);
            this.refreshAssignments();
        });

        this.questBuilder.on('nodeSelected', (nodeData) => {
            this.selectedNodeId = nodeData.id;
            this.updateNodeInfo(nodeData);
        });
    }

    // === UI Management ===

    private switchAssignmentType(type: string): void {
        // Update tab states
        this.container.querySelectorAll('.type-tab').forEach(tab => {
            tab.classList.toggle('active', tab.getAttribute('data-type') === type);
        });

        // Show/hide content
        const questContent = this.container.querySelector('#questAssignmentContent') as HTMLElement;
        const nodeContent = this.container.querySelector('#nodeAssignmentContent') as HTMLElement;

        questContent.style.display = type === 'quest' ? 'block' : 'none';
        nodeContent.style.display = type === 'node' ? 'block' : 'none';

        if (type === 'node') {
            this.updateNodeScopeOptions();
        }
    }

    private updateQuestInfo(questData: any): void {
        const questNameEl = this.container.querySelector('#currentQuestName');
        if (questNameEl) {
            questNameEl.textContent = questData.name || 'Unnamed Quest';
        }
    }

    private updateNodeInfo(nodeData: any): void {
        const nodeNameEl = this.container.querySelector('#selectedNodeName');
        if (nodeNameEl) {
            nodeNameEl.textContent = nodeData.title || nodeData.type || 'Unnamed Node';
        }
    }

    private updateNodeScopeOptions(): void {
        const selectedScope = this.container.querySelector('input[name="nodeScope"]:checked') as HTMLInputElement;
        const scope = selectedScope?.value || 'global';

        // Update available target types based on scope
        const targetButtons = this.container.querySelectorAll('.target-type-btn');
        targetButtons.forEach(btn => {
            const targetType = (btn as HTMLElement).dataset.target;
            let enabled = true;

            if (scope === 'global') {
                enabled = targetType === 'scene'; // Global nodes can be assigned to scenes
            } else if (scope === 'scene') {
                enabled = ['area', 'spawn'].includes(targetType || '');
            } else if (scope === 'entity') {
                enabled = targetType === 'npc';
            }

            btn.classList.toggle('disabled', !enabled);
        });
    }

    private selectTargetType(targetType: string): void {
        // Update button states
        this.container.querySelectorAll('.target-type-btn').forEach(btn => {
            btn.classList.toggle('selected', (btn as HTMLElement).dataset.target === targetType);
        });

        // Load and display targets
        this.loadTargetsForType(targetType);

        // Show target list section
        const targetListSection = this.container.querySelector('#targetListSection') as HTMLElement;
        const targetListLabel = this.container.querySelector('#targetListLabel') as HTMLElement;
        
        targetListSection.style.display = 'block';
        targetListLabel.textContent = `Available ${targetType.charAt(0).toUpperCase() + targetType.slice(1)}s:`;
    }

    private async loadTargetsForType(targetType: string): Promise<void> {
        if (!this.currentScene) {
            this.showTargetError('Please select a scene first');
            return;
        }

        try {
            // Call API to get available targets
            const response = await fetch('/api/quest-assignment/targets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sceneId: this.currentScene,
                    targetType
                })
            });

            if (response.ok) {
                this.availableTargets = await response.json();
                this.renderTargetList();
            } else {
                this.showTargetError('Failed to load targets');
            }
        } catch (error) {
            console.error('Error loading targets:', error);
            this.showTargetError('Error loading targets');
        }
    }

    private renderTargetList(): void {
        const targetList = this.container.querySelector('#targetList');
        if (!targetList) return;

        if (this.availableTargets.length === 0) {
            targetList.innerHTML = '<div class="no-targets">No targets available in current scene</div>';
            return;
        }

        targetList.innerHTML = this.availableTargets.map(target => `
            <div class="target-item" data-target-id="${target.id}" data-target-type="${target.type}">
                <div class="target-info">
                    <div class="target-name">${target.name}</div>
                    <div class="target-details">
                        ${target.type} ${target.position ? `at (${Math.round(target.position.x)}, ${Math.round(target.position.y)})` : ''}
                    </div>
                </div>
                <button class="btn btn-sm target-select-btn">Select</button>
            </div>
        `).join('');

        // Add click handlers for target selection
        targetList.querySelectorAll('.target-select-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetItem = (e.target as HTMLElement).closest('.target-item');
                if (targetItem) {
                    const targetId = targetItem.getAttribute('data-target-id') || '';
                    const targetType = targetItem.getAttribute('data-target-type') || '';
                    this.selectTarget(targetId, targetType);
                }
            });
        });
    }

    private showTargetError(message: string): void {
        const targetList = this.container.querySelector('#targetList');
        if (targetList) {
            targetList.innerHTML = `<div class="error-message">${message}</div>`;
        }
    }

    private async selectTarget(targetId: string, targetType: string): Promise<void> {
        const target = this.availableTargets.find(t => t.id === targetId && t.type === targetType);
        if (!target || !this.currentQuestId || !this.selectedNodeId) return;

        // Get assignment preview
        try {
            const response = await fetch('/api/quest-assignment/preview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    questId: this.currentQuestId,
                    nodeId: this.selectedNodeId,
                    target
                })
            });

            if (response.ok) {
                const preview: AssignmentPreview = await response.json();
                this.showAssignmentPreview(preview, target);
            } else {
                console.error('Failed to get assignment preview');
            }
        } catch (error) {
            console.error('Error getting assignment preview:', error);
        }
    }

    private showAssignmentPreview(preview: AssignmentPreview, target: AssignmentTarget): void {
        const previewSection = this.container.querySelector('#assignmentPreview') as HTMLElement;
        previewSection.style.display = 'block';

        // Update preview content
        this.updatePreviewField('#previewQuestName', preview.questName);
        this.updatePreviewField('#previewNodeName', preview.nodeName || 'Unknown Node');
        this.updatePreviewField('#previewTargetName', preview.targetName);
        this.updatePreviewField('#previewScope', preview.scope);

        // Show warnings and errors
        const warningsEl = this.container.querySelector('#previewWarnings') as HTMLElement;
        const errorsEl = this.container.querySelector('#previewErrors') as HTMLElement;

        warningsEl.innerHTML = preview.warnings.length > 0 ? 
            `<div class="warnings">${preview.warnings.map(w => `<div class="warning">⚠️ ${w}</div>`).join('')}</div>` : '';
        
        errorsEl.innerHTML = preview.errors.length > 0 ?
            `<div class="errors">${preview.errors.map(e => `<div class="error">❌ ${e}</div>`).join('')}</div>` : '';

        // Enable/disable confirm button
        const confirmBtn = this.container.querySelector('#btnConfirmAssignment') as HTMLButtonElement;
        confirmBtn.disabled = !preview.isValid;
    }

    private updatePreviewField(selector: string, value: string): void {
        const field = this.container.querySelector(selector);
        if (field) {
            field.textContent = value;
        }
    }

    // === Assignment Actions ===

    private async assignQuestToNPC(): Promise<void> {
        const npcSelector = this.container.querySelector('#questNPCSelector') as HTMLSelectElement;
        const npcId = npcSelector.value;

        if (!npcId || !this.currentQuestId) return;

        try {
            const response = await fetch('/api/quest-assignment/assign-quest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    questId: this.currentQuestId,
                    npcId,
                    sceneId: this.currentScene || undefined
                })
            });

            if (response.ok) {
                this.showSuccess('Quest assigned to NPC successfully');
                this.refreshAssignments();
            } else {
                this.showError('Failed to assign quest to NPC');
            }
        } catch (error) {
            console.error('Error assigning quest:', error);
            this.showError('Error assigning quest');
        }
    }

    private async confirmNodeAssignment(): Promise<void> {
        // Get selected target and scope
        const selectedTarget = this.getSelectedTarget();
        const scopeInput = this.container.querySelector('input[name="nodeScope"]:checked') as HTMLInputElement;
        const scope = scopeInput?.value || 'global';

        if (!selectedTarget || !this.currentQuestId || !this.selectedNodeId) return;

        try {
            const response = await fetch('/api/quest-assignment/assign-node', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    questId: this.currentQuestId,
                    nodeId: this.selectedNodeId,
                    target: selectedTarget,
                    scope,
                    sceneId: this.currentScene || undefined
                })
            });

            if (response.ok) {
                this.showSuccess('Node assigned successfully');
                this.cancelAssignment();
                this.refreshAssignments();
            } else {
                this.showError('Failed to assign node');
            }
        } catch (error) {
            console.error('Error assigning node:', error);
            this.showError('Error assigning node');
        }
    }

    private getSelectedTarget(): AssignmentTarget | null {
        const selectedBtn = this.container.querySelector('.target-type-btn.selected');
        const selectedItem = this.container.querySelector('.target-item.selected');
        
        if (!selectedBtn || !selectedItem) return null;

        const targetType = (selectedBtn as HTMLElement).dataset.target || '';
        const targetId = selectedItem.getAttribute('data-target-id') || '';
        
        return this.availableTargets.find(t => t.id === targetId && t.type === targetType) || null;
    }

    private cancelAssignment(): void {
        const previewSection = this.container.querySelector('#assignmentPreview') as HTMLElement;
        previewSection.style.display = 'none';

        // Clear selections
        this.container.querySelectorAll('.target-item').forEach(item => {
            item.classList.remove('selected');
        });
    }

    private validateQuestAssignment(): void {
        const npcSelector = this.container.querySelector('#questNPCSelector') as HTMLSelectElement;
        const assignBtn = this.container.querySelector('#btnAssignQuest') as HTMLButtonElement;
        
        assignBtn.disabled = !npcSelector.value || !this.currentQuestId;
    }

    // === Data Management ===

    private async refreshTargets(): Promise<void> {
        if (!this.currentScene) return;

        // Refresh available NPCs for quest assignment
        await this.loadNPCsForScene();
        
        // Refresh target list if a target type is selected
        const selectedTargetBtn = this.container.querySelector('.target-type-btn.selected');
        if (selectedTargetBtn) {
            const targetType = (selectedTargetBtn as HTMLElement).dataset.target || '';
            await this.loadTargetsForType(targetType);
        }
    }

    private async loadNPCsForScene(): Promise<void> {
        try {
            const response = await fetch('/api/quest-assignment/targets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sceneId: this.currentScene,
                    targetType: 'npc'
                })
            });

            if (response.ok) {
                const npcs: AssignmentTarget[] = await response.json();
                this.updateNPCSelector(npcs);
            }
        } catch (error) {
            console.error('Error loading NPCs:', error);
        }
    }

    private updateNPCSelector(npcs: AssignmentTarget[]): void {
        const selector = this.container.querySelector('#questNPCSelector') as HTMLSelectElement;
        selector.innerHTML = '<option value="">Select NPC...</option>' +
            npcs.map(npc => `<option value="${npc.id}">${npc.name}</option>`).join('');
    }

    private async refreshAssignments(): Promise<void> {
        if (!this.currentQuestId) {
            this.showNoAssignments();
            return;
        }

        try {
            const response = await fetch(`/api/quest-assignment/assignments/${this.currentQuestId}`);
            if (response.ok) {
                const assignments = await response.json();
                this.renderAssignmentsList(assignments);
            }
        } catch (error) {
            console.error('Error loading assignments:', error);
            this.showNoAssignments();
        }
    }

    private renderAssignmentsList(assignments: any[]): void {
        const assignmentsList = this.container.querySelector('#assignmentsList');
        if (!assignmentsList) return;

        if (assignments.length === 0) {
            this.showNoAssignments();
            return;
        }

        assignmentsList.innerHTML = assignments.map(assignment => `
            <div class="assignment-item">
                <div class="assignment-info">
                    <div class="assignment-title">
                        ${assignment.type === 'quest' ? '🎯 Quest Assignment' : '🔗 Node Assignment'}
                    </div>
                    <div class="assignment-details">
                        ${this.getAssignmentDescription(assignment)}
                    </div>
                </div>
                <div class="assignment-actions">
                    <button class="btn btn-sm btn-danger" onclick="this.removeAssignment('${assignment.id}')">Remove</button>
                </div>
            </div>
        `).join('');
    }

    private getAssignmentDescription(assignment: any): string {
        if (assignment.type === 'quest') {
            return `Quest assigned to ${assignment.targetName} in ${assignment.sceneName || 'all scenes'}`;
        } else {
            return `${assignment.nodeName} → ${assignment.targetName} (${assignment.scope})`;
        }
    }

    private showNoAssignments(): void {
        const assignmentsList = this.container.querySelector('#assignmentsList');
        if (assignmentsList) {
            assignmentsList.innerHTML = '<div class="no-assignments">No assignments for current quest</div>';
        }
    }

    // === Utility Methods ===

    private showSuccess(message: string): void {
        this.showNotification(message, 'success');
    }

    private showError(message: string): void {
        this.showNotification(message, 'error');
    }

    private showNotification(message: string, type: 'success' | 'error'): void {
        // Create and show notification
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    private showHelp(): void {
        const helpContent = `
            <h3>Quest Assignment Help</h3>
            <h4>Quest Assignment:</h4>
            <p>Assign an entire quest to an NPC who will offer it to players.</p>
            
            <h4>Node Assignment:</h4>
            <p><strong>Global:</strong> Progress tracked anywhere in the game world</p>
            <p><strong>Scene-Specific:</strong> Progress only counts in the assigned scene</p>
            <p><strong>Entity-Specific:</strong> Progress tied to a specific NPC or object</p>
            
            <h4>Examples:</h4>
            <p>• "Kill 5 goblins" → Scene assignment spawns goblins in that scene</p>
            <p>• "Talk to blacksmith" → NPC assignment for specific interaction</p>
            <p>• "Collect herbs" → Area assignment for item spawning</p>
        `;
        
        this.showModal('Quest Assignment Help', helpContent);
    }

    private showModal(title: string, content: string): void {
        // Simple modal implementation
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${title}</h3>
                    <button class="modal-close">✖</button>
                </div>
                <div class="modal-body">${content}</div>
            </div>
        `;

        modal.querySelector('.modal-close')?.addEventListener('click', () => {
            modal.remove();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });

        document.body.appendChild(modal);
    }

    private addStyles(): void {
        if (document.querySelector('#questAssignmentStyles')) return;

        const style = document.createElement('style');
        style.id = 'questAssignmentStyles';
        style.textContent = `
            .quest-assignment-panel {
                position: fixed;
                right: 20px;
                top: 20px;
                width: 400px;
                height: calc(100vh - 40px);
                background: #1e1e1e;
                border: 1px solid #404040;
                border-radius: 8px;
                display: none;
                flex-direction: column;
                color: #ffffff;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                z-index: 1000;
            }

            .quest-assignment-panel.visible {
                display: flex;
            }

            .assignment-header {
                background: #2d2d2d;
                border-bottom: 1px solid #404040;
                padding: 15px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .assignment-header h3 {
                margin: 0;
                color: #4ca3ff;
                font-size: 16px;
            }

            .assignment-toolbar {
                display: flex;
                gap: 8px;
            }

            .assignment-body {
                flex: 1;
                overflow-y: auto;
                padding: 15px;
            }

            .assignment-section {
                background: #2a2a2a;
                border: 1px solid #404040;
                border-radius: 6px;
                padding: 15px;
                margin-bottom: 15px;
            }

            .assignment-section h4 {
                margin: 0 0 12px 0;
                color: #4ca3ff;
                font-size: 14px;
            }

            .quest-info .info-item {
                display: flex;
                justify-content: space-between;
                margin-bottom: 8px;
                font-size: 12px;
            }

            .quest-info label {
                color: #888;
            }

            .assignment-type-tabs {
                display: flex;
                margin-bottom: 15px;
            }

            .type-tab {
                flex: 1;
                padding: 8px 12px;
                background: #383838;
                border: 1px solid #555;
                cursor: pointer;
                text-align: center;
                font-size: 12px;
            }

            .type-tab:first-child {
                border-right: none;
                border-radius: 4px 0 0 4px;
            }

            .type-tab:last-child {
                border-radius: 0 4px 4px 0;
            }

            .type-tab.active {
                background: #4ca3ff;
                color: #ffffff;
            }

            .assignment-description {
                background: #333;
                padding: 10px;
                border-radius: 4px;
                margin-bottom: 15px;
                font-size: 12px;
                color: #ccc;
            }

            .scope-options {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }

            .radio-option {
                display: flex;
                align-items: center;
                gap: 8px;
                cursor: pointer;
                font-size: 12px;
            }

            .radio-option small {
                color: #888;
                margin-left: auto;
            }

            .target-type-buttons {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
                margin-top: 10px;
            }

            .target-type-btn {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 4px;
                padding: 12px 8px;
                background: #383838;
                border: 2px solid #555;
                border-radius: 6px;
                cursor: pointer;
                transition: all 0.2s;
                font-size: 11px;
            }

            .target-type-btn:hover:not(.disabled) {
                background: #4a4a4a;
                border-color: #4ca3ff;
            }

            .target-type-btn.selected {
                background: #4ca3ff;
                border-color: #4ca3ff;
                color: #fff;
            }

            .target-type-btn.disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            .target-type-btn .icon {
                font-size: 16px;
            }

            .target-list {
                max-height: 200px;
                overflow-y: auto;
                border: 1px solid #555;
                border-radius: 4px;
                background: #222;
            }

            .target-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 10px;
                border-bottom: 1px solid #333;
                cursor: pointer;
            }

            .target-item:last-child {
                border-bottom: none;
            }

            .target-item:hover {
                background: #333;
            }

            .target-item.selected {
                background: #4ca3ff;
                color: #fff;
            }

            .target-info .target-name {
                font-weight: bold;
                font-size: 12px;
            }

            .target-info .target-details {
                font-size: 10px;
                color: #888;
            }

            .target-select-btn {
                font-size: 10px;
                padding: 4px 8px;
            }

            .assignment-preview {
                background: #2a2a2a;
                border: 1px solid #4ca3ff;
                border-radius: 6px;
                padding: 15px;
                margin-top: 15px;
            }

            .preview-content .preview-item {
                display: flex;
                justify-content: space-between;
                margin-bottom: 8px;
                font-size: 12px;
            }

            .preview-warnings .warning {
                background: #ff9800;
                color: #000;
                padding: 4px 8px;
                border-radius: 4px;
                margin: 4px 0;
                font-size: 11px;
            }

            .preview-errors .error {
                background: #f44336;
                color: #fff;
                padding: 4px 8px;
                border-radius: 4px;
                margin: 4px 0;
                font-size: 11px;
            }

            .preview-actions {
                display: flex;
                gap: 8px;
                margin-top: 12px;
            }

            .assignment-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                background: #333;
                border: 1px solid #555;
                border-radius: 4px;
                padding: 10px;
                margin-bottom: 8px;
            }

            .assignment-info .assignment-title {
                font-weight: bold;
                font-size: 12px;
                margin-bottom: 4px;
            }

            .assignment-info .assignment-details {
                font-size: 10px;
                color: #888;
            }

            .form-control {
                width: 100%;
                padding: 6px 8px;
                background: #333;
                border: 1px solid #555;
                border-radius: 4px;
                color: #fff;
                font-size: 12px;
            }

            .btn {
                padding: 6px 12px;
                border: none;
                border-radius: 4px;
                cursor: pointer;
                font-size: 11px;
                transition: background 0.2s;
            }

            .btn-primary {
                background: #4ca3ff;
                color: #fff;
            }

            .btn-success {
                background: #4caf50;
                color: #fff;
            }

            .btn-secondary {
                background: #666;
                color: #fff;
            }

            .btn-danger {
                background: #f44336;
                color: #fff;
            }

            .btn-sm {
                padding: 4px 8px;
                font-size: 10px;
            }

            .btn:hover {
                opacity: 0.8;
            }

            .btn:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            .no-targets, .no-assignments {
                text-align: center;
                padding: 20px;
                color: #888;
                font-size: 12px;
            }

            .error-message {
                background: #f44336;
                color: #fff;
                padding: 10px;
                border-radius: 4px;
                text-align: center;
                font-size: 12px;
            }

            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 16px;
                border-radius: 4px;
                color: #fff;
                font-size: 14px;
                z-index: 2000;
                animation: slideIn 0.3s ease-out;
            }

            .notification-success {
                background: #4caf50;
            }

            .notification-error {
                background: #f44336;
            }

            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }

            .modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.8);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 3000;
            }

            .modal-content {
                background: #1e1e1e;
                border: 1px solid #404040;
                border-radius: 8px;
                max-width: 500px;
                max-height: 80vh;
                overflow-y: auto;
            }

            .modal-header {
                background: #2d2d2d;
                padding: 15px;
                border-bottom: 1px solid #404040;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .modal-header h3 {
                margin: 0;
                color: #4ca3ff;
            }

            .modal-close {
                background: none;
                border: none;
                color: #fff;
                cursor: pointer;
                font-size: 16px;
            }

            .modal-body {
                padding: 20px;
                color: #fff;
            }

            .modal-body h4 {
                color: #4ca3ff;
                margin: 15px 0 8px 0;
            }

            .modal-body p {
                margin: 8px 0;
                line-height: 1.4;
            }
        `;

        document.head.appendChild(style);
    }

    // === Public API ===

    show(): void {
        this.isVisible = true;
        this.container.classList.add('visible');
        this.refreshTargets();
        this.refreshAssignments();
    }

    hide(): void {
        this.isVisible = false;
        this.container.classList.remove('visible');
    }

    isVisible(): boolean {
        return this.isVisible;
    }

    setCurrentScene(sceneId: string): void {
        this.currentScene = sceneId;
        const sceneSelector = this.container.querySelector('#sceneSelector') as HTMLSelectElement;
        if (sceneSelector) {
            sceneSelector.value = sceneId;
        }
        this.refreshTargets();
    }
}
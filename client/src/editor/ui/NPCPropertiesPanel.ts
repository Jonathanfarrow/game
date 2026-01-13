import { BaseNPC, NPCProperties } from '../../game/entities/BaseNPC';

/**
 * NPC Properties Panel
 * Allows tweaking NPC properties in the editor with persistent overrides
 */
export class NPCPropertiesPanel {
    private containerId: string;
    private container!: HTMLElement;
    private selectedNPC: BaseNPC | null = null;
    private originalProperties: NPCProperties | null = null;
    private isVisible: boolean = false;

    constructor(containerId: string) {
        this.containerId = containerId;
    }

    initialize(): void {
        this.createContainer();
        this.setupEventHandlers();
        this.setupNPCSelection();
    }

    private createContainer(): void {
        this.container = document.createElement('div');
        this.container.id = this.containerId;
        this.container.className = 'npc-properties-panel';
        this.container.innerHTML = `
            <div class="panel-header">
                <h3>👤 NPC Properties</h3>
                <div class="panel-toolbar">
                    <button id="btnResetNPC" class="btn btn-sm btn-warning">Reset</button>
                    <button id="btnApplyChanges" class="btn btn-sm btn-primary">Apply</button>
                    <button id="btnSaveNPC" class="btn btn-sm btn-success">Save</button>
                    <button id="btnCloseNPCProps" class="btn btn-sm btn-close">✖</button>
                </div>
            </div>

            <div class="panel-body">
                <div class="npc-selection">
                    <label>Selected NPC:</label>
                    <select id="npcSelector" class="form-control">
                        <option value="">Select an NPC...</option>
                    </select>
                    <button id="btnRefreshNPCs" class="btn btn-sm">↻ Refresh</button>
                </div>

                <div id="npcPropertiesContent" class="npc-properties-content" style="display: none;">
                    <!-- Basic Properties -->
                    <div class="property-section">
                        <h4>Basic Properties</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Name:</label>
                                <input type="text" id="npcName" class="form-control" placeholder="NPC Name">
                            </div>
                            <div class="form-group">
                                <label>Level:</label>
                                <input type="number" id="npcLevel" class="form-control" min="1" max="100">
                            </div>
                        </div>
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label>Health:</label>
                                <input type="number" id="npcHealth" class="form-control" min="1">
                            </div>
                            <div class="form-group">
                                <label>Max Health:</label>
                                <input type="number" id="npcMaxHealth" class="form-control" min="1">
                            </div>
                        </div>
                    </div>

                    <!-- Combat Properties -->
                    <div class="property-section">
                        <h4>Combat Properties</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Attack Power:</label>
                                <input type="number" id="npcAttackPower" class="form-control" min="0">
                            </div>
                            <div class="form-group">
                                <label>Defense:</label>
                                <input type="number" id="npcDefense" class="form-control" min="0">
                            </div>
                        </div>
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label>Speed:</label>
                                <input type="number" id="npcSpeed" class="form-control" min="0" step="10">
                            </div>
                            <div class="form-group">
                                <label>Aggro Radius:</label>
                                <input type="number" id="npcAggroRadius" class="form-control" min="0" step="10">
                            </div>
                        </div>
                    </div>

                    <!-- Behavior Properties -->
                    <div class="property-section">
                        <h4>Behavior Properties</h4>
                        <div class="form-group">
                            <label>Behavior:</label>
                            <select id="npcBehavior" class="form-control">
                                <option value="passive">Passive</option>
                                <option value="aggressive">Aggressive</option>
                                <option value="neutral">Neutral</option>
                                <option value="guard">Guard</option>
                                <option value="patrol">Patrol</option>
                                <option value="merchant">Merchant</option>
                                <option value="questgiver">Quest Giver</option>
                            </select>
                        </div>
                        
                        <div class="form-row">
                            <div class="form-group">
                                <label>Faction:</label>
                                <input type="text" id="npcFaction" class="form-control" placeholder="neutral">
                            </div>
                            <div class="form-group">
                                <label>Patrol Radius:</label>
                                <input type="number" id="npcPatrolRadius" class="form-control" min="0" step="10">
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label>Respawn Time (ms):</label>
                            <input type="number" id="npcRespawnTime" class="form-control" min="0" step="1000">
                        </div>
                    </div>

                    <!-- Visual Properties -->
                    <div class="property-section">
                        <h4>Visual Properties</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Sprite Sheet:</label>
                                <select id="npcSpriteSheet" class="form-control">
                                    <option value="knight">Knight</option>
                                    <option value="wizard">Wizard</option>
                                    <option value="archer">Archer</option>
                                    <option value="goblin">Goblin</option>
                                    <option value="orc">Orc</option>
                                    <option value="skeleton">Skeleton</option>
                                    <option value="villager">Villager</option>
                                    <option value="merchant">Merchant</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Scale:</label>
                                <input type="number" id="npcScale" class="form-control" min="0.1" max="5" step="0.1">
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label>Tint Color:</label>
                            <div class="color-input-group">
                                <input type="color" id="npcTintPicker" class="color-picker">
                                <input type="text" id="npcTint" class="form-control color-hex" placeholder="0xffffff">
                            </div>
                        </div>
                    </div>

                    <!-- Interaction Properties -->
                    <div class="property-section">
                        <h4>Interaction Properties</h4>
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="checkbox" id="npcCanInteract">
                                Can Interact
                            </label>
                        </div>
                        
                        <div class="form-group">
                            <label>Interaction Radius:</label>
                            <input type="number" id="npcInteractionRadius" class="form-control" min="0" step="10">
                        </div>
                    </div>

                    <!-- Quest Assignments -->
                    <div class="property-section">
                        <h4>Quest Assignments</h4>
                        <div class="quest-assignments">
                            <div class="assignments-list" id="assignedQuestsList">
                                <div class="no-assignments">No quests assigned to this NPC</div>
                            </div>
                            <button id="btnManageQuests" class="btn btn-sm">Manage Quest Assignments</button>
                        </div>
                    </div>

                    <!-- Override Info -->
                    <div class="property-section">
                        <h4>Override Information</h4>
                        <div class="override-info" id="overrideInfo">
                            <div class="info-item">
                                <span class="label">Has Overrides:</span>
                                <span id="hasOverrides" class="value">No</span>
                            </div>
                            <div class="info-item">
                                <span class="label">Last Modified:</span>
                                <span id="lastModified" class="value">Never</span>
                            </div>
                            <div class="info-item">
                                <span class="label">Override Count:</span>
                                <span id="overrideCount" class="value">0</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.addStyles();
        document.body.appendChild(this.container);
    }

    private setupEventHandlers(): void {
        // Header buttons
        this.setupButton('#btnResetNPC', () => this.resetNPC());
        this.setupButton('#btnApplyChanges', () => this.applyChanges());
        this.setupButton('#btnSaveNPC', () => this.saveNPC());
        this.setupButton('#btnCloseNPCProps', () => this.hide());
        
        // NPC selection
        this.setupButton('#btnRefreshNPCs', () => this.refreshNPCList());
        const npcSelector = this.container.querySelector('#npcSelector') as HTMLSelectElement;
        npcSelector.addEventListener('change', () => this.selectNPC(npcSelector.value));

        // Quest management
        this.setupButton('#btnManageQuests', () => this.openQuestAssignments());

        // Color picker synchronization
        const colorPicker = this.container.querySelector('#npcTintPicker') as HTMLInputElement;
        const colorHex = this.container.querySelector('#npcTint') as HTMLInputElement;
        
        colorPicker.addEventListener('input', () => {
            const hexColor = colorPicker.value;
            const intColor = parseInt(hexColor.replace('#', ''), 16);
            colorHex.value = `0x${intColor.toString(16).padStart(6, '0')}`;
            this.updatePreview();
        });
        
        colorHex.addEventListener('input', () => {
            const hexValue = colorHex.value.replace('0x', '').replace('#', '');
            if (hexValue.length === 6) {
                colorPicker.value = `#${hexValue}`;
                this.updatePreview();
            }
        });

        // Live preview updates
        this.container.querySelectorAll('input, select').forEach(element => {
            element.addEventListener('input', () => this.updatePreview());
        });
    }

    private setupButton(selector: string, handler: () => void): void {
        const button = this.container.querySelector(selector);
        if (button) {
            button.addEventListener('click', handler);
        }
    }

    private setupNPCSelection(): void {
        // Listen for NPC selection events from the game world
        window.addEventListener('npcSelected', (event: any) => {
            if (event.detail && event.detail.npc) {
                this.selectNPCInstance(event.detail.npc);
            }
        });
    }

    // === NPC Management ===

    private async refreshNPCList(): Promise<void> {
        try {
            const response = await fetch('/api/npcs/scene-npcs');
            if (response.ok) {
                const npcs = await response.json();
                this.updateNPCSelector(npcs);
            }
        } catch (error) {
            console.error('Failed to load NPCs:', error);
        }
    }

    private updateNPCSelector(npcs: any[]): void {
        const selector = this.container.querySelector('#npcSelector') as HTMLSelectElement;
        selector.innerHTML = '<option value="">Select an NPC...</option>' +
            npcs.map(npc => `<option value="${npc.id}">${npc.name || npc.id}</option>`).join('');
    }

    private async selectNPC(npcId: string): Promise<void> {
        if (!npcId) {
            this.selectedNPC = null;
            this.hideProperties();
            return;
        }

        // Find the NPC instance in the current scene
        const npcInstance = this.findNPCInScene(npcId);
        if (npcInstance) {
            this.selectNPCInstance(npcInstance);
        } else {
            // Load NPC data from server
            try {
                const response = await fetch(`/api/npcs/${npcId}`);
                if (response.ok) {
                    const npcData = await response.json();
                    this.loadNPCData(npcData);
                }
            } catch (error) {
                console.error('Failed to load NPC data:', error);
            }
        }
    }

    private selectNPCInstance(npc: BaseNPC): void {
        this.selectedNPC = npc;
        this.originalProperties = { ...npc.properties };
        this.loadNPCProperties(npc.properties);
        this.showProperties();
    }

    private loadNPCData(npcData: any): void {
        this.originalProperties = npcData.properties;
        this.loadNPCProperties(npcData.properties);
        this.showProperties();
    }

    private findNPCInScene(npcId: string): BaseNPC | null {
        // This would need to integrate with your scene manager to find NPCs
        // For now, return null as placeholder
        return null;
    }

    // === Property Management ===

    private loadNPCProperties(properties: NPCProperties): void {
        // Basic properties
        (this.container.querySelector('#npcName') as HTMLInputElement).value = properties.name || '';
        (this.container.querySelector('#npcLevel') as HTMLInputElement).value = properties.level?.toString() || '1';
        (this.container.querySelector('#npcHealth') as HTMLInputElement).value = properties.health?.toString() || '100';
        (this.container.querySelector('#npcMaxHealth') as HTMLInputElement).value = properties.maxHealth?.toString() || '100';

        // Combat properties
        (this.container.querySelector('#npcAttackPower') as HTMLInputElement).value = properties.attackPower?.toString() || '10';
        (this.container.querySelector('#npcDefense') as HTMLInputElement).value = properties.defense?.toString() || '5';
        (this.container.querySelector('#npcSpeed') as HTMLInputElement).value = properties.speed?.toString() || '100';
        (this.container.querySelector('#npcAggroRadius') as HTMLInputElement).value = properties.aggroRadius?.toString() || '100';

        // Behavior properties
        (this.container.querySelector('#npcBehavior') as HTMLSelectElement).value = properties.behavior || 'neutral';
        (this.container.querySelector('#npcFaction') as HTMLInputElement).value = properties.faction || 'neutral';
        (this.container.querySelector('#npcPatrolRadius') as HTMLInputElement).value = properties.patrolRadius?.toString() || '100';
        (this.container.querySelector('#npcRespawnTime') as HTMLInputElement).value = properties.respawnTime?.toString() || '30000';

        // Visual properties
        (this.container.querySelector('#npcSpriteSheet') as HTMLSelectElement).value = properties.spriteSheet || '';
        (this.container.querySelector('#npcScale') as HTMLInputElement).value = properties.scale?.toString() || '1';
        
        const tintValue = properties.tint || 0xffffff;
        (this.container.querySelector('#npcTint') as HTMLInputElement).value = `0x${tintValue.toString(16).padStart(6, '0')}`;
        (this.container.querySelector('#npcTintPicker') as HTMLInputElement).value = `#${tintValue.toString(16).padStart(6, '0')}`;

        // Interaction properties
        (this.container.querySelector('#npcCanInteract') as HTMLInputElement).checked = properties.canInteract || false;
        (this.container.querySelector('#npcInteractionRadius') as HTMLInputElement).value = properties.interactionRadius?.toString() || '50';

        // Load quest assignments
        this.loadQuestAssignments(properties);

        // Load override info
        this.loadOverrideInfo(properties);
    }

    private loadQuestAssignments(properties: NPCProperties): void {
        const assignmentsList = this.container.querySelector('#assignedQuestsList');
        if (!assignmentsList) return;

        const hasQuests = properties.assignedQuests && properties.assignedQuests.length > 0;
        const hasNodes = properties.assignedQuestNodes && properties.assignedQuestNodes.length > 0;

        if (!hasQuests && !hasNodes) {
            assignmentsList.innerHTML = '<div class="no-assignments">No quests assigned to this NPC</div>';
            return;
        }

        let assignmentsHTML = '';
        
        if (hasQuests) {
            assignmentsHTML += '<div class="assignment-group"><h5>Assigned Quests:</h5>';
            properties.assignedQuests.forEach(questId => {
                assignmentsHTML += `<div class="assignment-item quest-assignment">${questId}</div>`;
            });
            assignmentsHTML += '</div>';
        }

        if (hasNodes) {
            assignmentsHTML += '<div class="assignment-group"><h5>Assigned Quest Nodes:</h5>';
            properties.assignedQuestNodes.forEach(nodeId => {
                assignmentsHTML += `<div class="assignment-item node-assignment">${nodeId}</div>`;
            });
            assignmentsHTML += '</div>';
        }

        assignmentsList.innerHTML = assignmentsHTML;
    }

    private loadOverrideInfo(properties: NPCProperties): void {
        const hasOverrides = properties.overrides && Object.keys(properties.overrides).length > 0;
        const overrideCount = hasOverrides ? Object.keys(properties.overrides).length : 0;
        
        (this.container.querySelector('#hasOverrides') as HTMLElement).textContent = hasOverrides ? 'Yes' : 'No';
        (this.container.querySelector('#overrideCount') as HTMLElement).textContent = overrideCount.toString();
        
        // Load last modified time from storage
        const storedOverrides = JSON.parse(localStorage.getItem('npcOverrides') || '{}');
        const npcOverride = storedOverrides[properties.id];
        const lastModified = npcOverride ? new Date(npcOverride.timestamp).toLocaleString() : 'Never';
        (this.container.querySelector('#lastModified') as HTMLElement).textContent = lastModified;
    }

    // === Property Updates ===

    private updatePreview(): void {
        if (!this.selectedNPC) return;

        // Get current values from form
        const currentValues = this.getCurrentFormValues();
        
        // Apply visual changes immediately for preview
        if (currentValues.scale !== undefined) {
            this.selectedNPC.setScale(currentValues.scale);
        }
        
        if (currentValues.tint !== undefined) {
            this.selectedNPC.setTint(currentValues.tint);
        }
    }

    private getCurrentFormValues(): Partial<NPCProperties> {
        return {
            name: (this.container.querySelector('#npcName') as HTMLInputElement).value,
            level: parseInt((this.container.querySelector('#npcLevel') as HTMLInputElement).value) || 1,
            health: parseInt((this.container.querySelector('#npcHealth') as HTMLInputElement).value) || 100,
            maxHealth: parseInt((this.container.querySelector('#npcMaxHealth') as HTMLInputElement).value) || 100,
            attackPower: parseInt((this.container.querySelector('#npcAttackPower') as HTMLInputElement).value) || 10,
            defense: parseInt((this.container.querySelector('#npcDefense') as HTMLInputElement).value) || 5,
            speed: parseInt((this.container.querySelector('#npcSpeed') as HTMLInputElement).value) || 100,
            aggroRadius: parseInt((this.container.querySelector('#npcAggroRadius') as HTMLInputElement).value) || 100,
            behavior: (this.container.querySelector('#npcBehavior') as HTMLSelectElement).value as any,
            faction: (this.container.querySelector('#npcFaction') as HTMLInputElement).value,
            patrolRadius: parseInt((this.container.querySelector('#npcPatrolRadius') as HTMLInputElement).value) || 100,
            respawnTime: parseInt((this.container.querySelector('#npcRespawnTime') as HTMLInputElement).value) || 30000,
            spriteSheet: (this.container.querySelector('#npcSpriteSheet') as HTMLSelectElement).value,
            scale: parseFloat((this.container.querySelector('#npcScale') as HTMLInputElement).value) || 1,
            tint: parseInt((this.container.querySelector('#npcTint') as HTMLInputElement).value.replace('0x', ''), 16) || 0xffffff,
            canInteract: (this.container.querySelector('#npcCanInteract') as HTMLInputElement).checked,
            interactionRadius: parseInt((this.container.querySelector('#npcInteractionRadius') as HTMLInputElement).value) || 50
        };
    }

    // === Actions ===

    private applyChanges(): void {
        if (!this.selectedNPC || !this.originalProperties) return;

        const currentValues = this.getCurrentFormValues();
        const overrides: Partial<NPCProperties> = {};

        // Only include changed values in overrides
        for (const [key, value] of Object.entries(currentValues)) {
            if (value !== (this.originalProperties as any)[key]) {
                (overrides as any)[key] = value;
            }
        }

        if (Object.keys(overrides).length > 0) {
            this.selectedNPC.applyOverrides(overrides);
            this.loadOverrideInfo(this.selectedNPC.properties);
            this.showNotification('Changes applied to NPC', 'success');
        } else {
            this.showNotification('No changes to apply', 'info');
        }
    }

    private async saveNPC(): Promise<void> {
        if (!this.selectedNPC) return;

        try {
            const response = await fetch(`/api/npcs/${this.selectedNPC.properties.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    properties: this.selectedNPC.properties,
                    overrides: this.selectedNPC.getOverrides()
                })
            });

            if (response.ok) {
                this.showNotification('NPC saved successfully', 'success');
            } else {
                this.showNotification('Failed to save NPC', 'error');
            }
        } catch (error) {
            console.error('Save error:', error);
            this.showNotification('Error saving NPC', 'error');
        }
    }

    private resetNPC(): void {
        if (!this.selectedNPC || !this.originalProperties) return;

        if (confirm('Reset NPC to original properties? This will remove all overrides.')) {
            // Reset to original properties
            this.selectedNPC.applyOverrides({});
            Object.assign(this.selectedNPC.properties, this.originalProperties);
            this.selectedNPC.properties.overrides = {};
            
            // Reload form
            this.loadNPCProperties(this.selectedNPC.properties);
            
            this.showNotification('NPC reset to original properties', 'info');
        }
    }

    private openQuestAssignments(): void {
        if (!this.selectedNPC) return;

        // Dispatch event to open quest assignment panel with this NPC selected
        const event = new CustomEvent('openQuestAssignment', {
            detail: {
                npcId: this.selectedNPC.properties.id,
                npc: this.selectedNPC
            }
        });
        window.dispatchEvent(event);
    }

    // === UI Management ===

    private showProperties(): void {
        const content = this.container.querySelector('#npcPropertiesContent') as HTMLElement;
        content.style.display = 'block';
    }

    private hideProperties(): void {
        const content = this.container.querySelector('#npcPropertiesContent') as HTMLElement;
        content.style.display = 'none';
    }

    private showNotification(message: string, type: 'success' | 'error' | 'info'): void {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => notification.remove(), 3000);
    }

    private addStyles(): void {
        if (document.querySelector('#npcPropertiesStyles')) return;

        const style = document.createElement('style');
        style.id = 'npcPropertiesStyles';
        style.textContent = `
            .npc-properties-panel {
                position: fixed;
                right: 20px;
                top: 20px;
                width: 350px;
                height: calc(100vh - 40px);
                background: #1e1e1e;
                border: 1px solid #404040;
                border-radius: 8px;
                display: none;
                flex-direction: column;
                color: #ffffff;
                font-family: 'Segoe UI', sans-serif;
                z-index: 1000;
            }

            .npc-properties-panel.visible {
                display: flex;
            }

            .panel-header {
                background: #2d2d2d;
                border-bottom: 1px solid #404040;
                padding: 15px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .panel-header h3 {
                margin: 0;
                color: #4ca3ff;
                font-size: 16px;
            }

            .panel-toolbar {
                display: flex;
                gap: 8px;
            }

            .panel-body {
                flex: 1;
                overflow-y: auto;
                padding: 15px;
            }

            .npc-selection {
                background: #2a2a2a;
                border: 1px solid #404040;
                border-radius: 6px;
                padding: 15px;
                margin-bottom: 15px;
            }

            .property-section {
                background: #2a2a2a;
                border: 1px solid #404040;
                border-radius: 6px;
                padding: 15px;
                margin-bottom: 15px;
            }

            .property-section h4 {
                margin: 0 0 12px 0;
                color: #4ca3ff;
                font-size: 14px;
            }

            .form-group {
                margin-bottom: 12px;
            }

            .form-group label {
                display: block;
                margin-bottom: 4px;
                color: #ccc;
                font-size: 12px;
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

            .form-control:focus {
                border-color: #4ca3ff;
                outline: none;
            }

            .form-row {
                display: flex;
                gap: 8px;
            }

            .form-row .form-group {
                flex: 1;
            }

            .checkbox-label {
                display: flex !important;
                align-items: center;
                gap: 8px;
                cursor: pointer;
                font-size: 12px;
            }

            .checkbox-label input[type="checkbox"] {
                width: auto;
                margin: 0;
            }

            .color-input-group {
                display: flex;
                gap: 8px;
                align-items: center;
            }

            .color-picker {
                width: 40px;
                height: 30px;
                padding: 0;
                border: 1px solid #555;
                border-radius: 4px;
                background: transparent;
                cursor: pointer;
            }

            .color-hex {
                flex: 1;
            }

            .quest-assignments {
                background: #222;
                border-radius: 4px;
                padding: 10px;
            }

            .assignments-list {
                min-height: 60px;
                margin-bottom: 10px;
            }

            .assignment-group h5 {
                color: #4ca3ff;
                font-size: 12px;
                margin: 0 0 8px 0;
            }

            .assignment-item {
                background: #333;
                border: 1px solid #555;
                border-radius: 3px;
                padding: 6px 8px;
                margin-bottom: 4px;
                font-size: 11px;
            }

            .quest-assignment {
                border-left: 3px solid #4ca3ff;
            }

            .node-assignment {
                border-left: 3px solid #ff9800;
            }

            .override-info .info-item {
                display: flex;
                justify-content: space-between;
                margin-bottom: 6px;
                font-size: 11px;
            }

            .override-info .label {
                color: #888;
            }

            .override-info .value {
                color: #fff;
                font-weight: bold;
            }

            .no-assignments {
                text-align: center;
                color: #666;
                font-style: italic;
                font-size: 11px;
                padding: 20px;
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

            .btn-warning {
                background: #ff9800;
                color: #fff;
            }

            .btn-sm {
                padding: 4px 8px;
                font-size: 10px;
            }

            .btn:hover {
                opacity: 0.8;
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

            .notification-info {
                background: #2196f3;
            }

            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;

        document.head.appendChild(style);
    }

    // === Public API ===

    show(): void {
        this.isVisible = true;
        this.container.classList.add('visible');
        this.refreshNPCList();
    }

    hide(): void {
        this.isVisible = false;
        this.container.classList.remove('visible');
    }

    isVisible(): boolean {
        return this.isVisible;
    }

    selectNPCById(npcId: string): void {
        const selector = this.container.querySelector('#npcSelector') as HTMLSelectElement;
        selector.value = npcId;
        this.selectNPC(npcId);
    }
}
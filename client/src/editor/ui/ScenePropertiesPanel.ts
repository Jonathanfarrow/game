/**
 * Scene Properties Panel
 * Configure scene transitions, world events, and scene-level settings through the editor
 */
export class ScenePropertiesPanel {
    private containerId: string;
    private container!: HTMLElement;
    private currentScene: string = '';
    private isVisible: boolean = false;
    private sceneTransitions: SceneTransition[] = [];
    private worldEvents: WorldEvent[] = [];

    constructor(containerId: string) {
        this.containerId = containerId;
    }

    initialize(): void {
        this.createContainer();
        this.setupEventHandlers();
    }

    private createContainer(): void {
        this.container = document.createElement('div');
        this.container.id = this.containerId;
        this.container.className = 'scene-properties-panel';
        this.container.innerHTML = `
            <div class="panel-header">
                <h3>🗺️ Scene Properties</h3>
                <div class="panel-toolbar">
                    <button id="btnRefreshScene" class="btn btn-sm">↻</button>
                    <button id="btnSaveScene" class="btn btn-sm btn-primary">💾 Save</button>
                    <button id="btnCloseSceneProps" class="btn btn-sm btn-close">✖</button>
                </div>
            </div>

            <div class="panel-body">
                <!-- Scene Info Section -->
                <div class="panel-section">
                    <h4>Scene Information</h4>
                    <div class="scene-info">
                        <div class="form-group">
                            <label>Scene ID:</label>
                            <input type="text" id="sceneId" class="form-control" readonly>
                        </div>
                        <div class="form-group">
                            <label>Scene Name:</label>
                            <input type="text" id="sceneName" class="form-control" placeholder="Enter scene name">
                        </div>
                        <div class="form-group">
                            <label>Description:</label>
                            <textarea id="sceneDescription" class="form-control" placeholder="Scene description"></textarea>
                        </div>
                    </div>
                </div>

                <!-- Scene Transitions Section -->
                <div class="panel-section">
                    <div class="section-header">
                        <h4>Scene Transitions</h4>
                        <button id="btnAddTransition" class="btn btn-sm btn-primary">+ Add Transition</button>
                    </div>
                    <div class="transitions-list" id="transitionsList">
                        <div class="no-items">No transitions configured. Click "Add Transition" to create scene connections.</div>
                    </div>
                </div>

                <!-- World Events Section -->
                <div class="panel-section">
                    <div class="section-header">
                        <h4>Random World Events</h4>
                        <button id="btnAddWorldEvent" class="btn btn-sm btn-primary">+ Add Event</button>
                    </div>
                    <div class="world-events-list" id="worldEventsList">
                        <div class="no-items">No world events configured. Click "Add Event" to create random events.</div>
                    </div>
                </div>

                <!-- Scene Settings Section -->
                <div class="panel-section">
                    <h4>Scene Settings</h4>
                    <div class="scene-settings">
                        <div class="form-group">
                            <label>Background Music:</label>
                            <select id="backgroundMusic" class="form-control">
                                <option value="">None</option>
                                <option value="village_theme">Village Theme</option>
                                <option value="forest_theme">Forest Theme</option>
                                <option value="dungeon_theme">Dungeon Theme</option>
                                <option value="battle_theme">Battle Theme</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Weather:</label>
                            <select id="weather" class="form-control">
                                <option value="clear">Clear</option>
                                <option value="rain">Rain</option>
                                <option value="snow">Snow</option>
                                <option value="fog">Fog</option>
                                <option value="storm">Storm</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Time of Day:</label>
                            <select id="timeOfDay" class="form-control">
                                <option value="auto">Auto (follows world time)</option>
                                <option value="morning">Morning</option>
                                <option value="day">Day</option>
                                <option value="evening">Evening</option>
                                <option value="night">Night</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="checkbox" id="enablePVP"> Enable PVP
                            </label>
                        </div>
                        <div class="form-group">
                            <label class="checkbox-label">
                                <input type="checkbox" id="safeZone"> Safe Zone (no combat)
                            </label>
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
        this.setupButton('#btnRefreshScene', () => this.refreshScene());
        this.setupButton('#btnSaveScene', () => this.saveScene());
        this.setupButton('#btnCloseSceneProps', () => this.hide());

        // Transitions
        this.setupButton('#btnAddTransition', () => this.addTransition());

        // World Events
        this.setupButton('#btnAddWorldEvent', () => this.addWorldEvent());

        // Form changes
        this.container.querySelectorAll('input, select, textarea').forEach(element => {
            element.addEventListener('change', () => this.markDirty());
        });
    }

    private setupButton(selector: string, handler: () => void): void {
        const button = this.container.querySelector(selector);
        if (button) {
            button.addEventListener('click', handler);
        }
    }

    // === Scene Transitions ===

    private addTransition(): void {
        this.showTransitionModal();
    }

    private showTransitionModal(): void {
        const modal = this.createTransitionModal();
        document.body.appendChild(modal);
    }

    private createTransitionModal(): HTMLElement {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content transition-modal">
                <div class="modal-header">
                    <h3>Add Scene Transition</h3>
                    <button class="modal-close">✖</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Transition Type:</label>
                        <select id="transitionType" class="form-control">
                            <option value="door">Door/Portal</option>
                            <option value="area_trigger">Area Trigger</option>
                            <option value="item_use">Item Use</option>
                            <option value="quest_trigger">Quest Trigger</option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label>Target Scene:</label>
                        <select id="targetScene" class="form-control">
                            <option value="">Select scene...</option>
                            <!-- Will be populated with available scenes -->
                        </select>
                    </div>
                    
                    <div class="position-config" id="positionConfig">
                        <h4>Position & Size</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label>X Position:</label>
                                <input type="number" id="transitionX" class="form-control" value="0">
                            </div>
                            <div class="form-group">
                                <label>Y Position:</label>
                                <input type="number" id="transitionY" class="form-control" value="0">
                            </div>
                        </div>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Width:</label>
                                <input type="number" id="transitionWidth" class="form-control" value="64">
                            </div>
                            <div class="form-group">
                                <label>Height:</label>
                                <input type="number" id="transitionHeight" class="form-control" value="64">
                            </div>
                        </div>
                        <button id="btnSelectPosition" class="btn">📍 Click on Scene to Set Position</button>
                    </div>
                    
                    <div class="target-config">
                        <h4>Target Spawn Point</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Spawn X:</label>
                                <input type="number" id="spawnX" class="form-control" value="0">
                            </div>
                            <div class="form-group">
                                <label>Spawn Y:</label>
                                <input type="number" id="spawnY" class="form-control" value="0">
                            </div>
                        </div>
                    </div>
                    
                    <div class="transition-effects">
                        <h4>Transition Effects</h4>
                        <div class="form-group">
                            <label>Effect Type:</label>
                            <select id="effectType" class="form-control">
                                <option value="fade">Fade</option>
                                <option value="slide">Slide</option>
                                <option value="instant">Instant</option>
                                <option value="portal">Portal Effect</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Effect Duration (ms):</label>
                            <input type="number" id="effectDuration" class="form-control" value="1000">
                        </div>
                    </div>
                    
                    <div class="transition-requirements">
                        <h4>Requirements</h4>
                        <div class="form-group">
                            <label>Min Level:</label>
                            <input type="number" id="minLevel" class="form-control" value="1">
                        </div>
                        <div class="form-group">
                            <label>Required Quest:</label>
                            <select id="requiredQuest" class="form-control">
                                <option value="">None</option>
                                <!-- Will be populated with quests -->
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Required Item:</label>
                            <input type="text" id="requiredItem" class="form-control" placeholder="Item ID">
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button id="btnSaveTransition" class="btn btn-primary">Save Transition</button>
                    <button id="btnCancelTransition" class="btn">Cancel</button>
                </div>
            </div>
        `;

        // Setup modal events
        modal.querySelector('.modal-close')?.addEventListener('click', () => modal.remove());
        modal.querySelector('#btnCancelTransition')?.addEventListener('click', () => modal.remove());
        modal.querySelector('#btnSaveTransition')?.addEventListener('click', () => this.saveTransition(modal));
        modal.querySelector('#btnSelectPosition')?.addEventListener('click', () => this.startPositionSelection(modal));

        // Load available scenes and quests
        this.loadAvailableScenes(modal);
        this.loadAvailableQuests(modal);

        return modal;
    }

    private startPositionSelection(modal: HTMLElement): void {
        // Hide modal temporarily and allow clicking on scene
        modal.style.display = 'none';
        
        // Dispatch event to editor to enter position selection mode
        const event = new CustomEvent('startPositionSelection', {
            detail: {
                callback: (x: number, y: number) => {
                    // Update position fields
                    (modal.querySelector('#transitionX') as HTMLInputElement).value = x.toString();
                    (modal.querySelector('#transitionY') as HTMLInputElement).value = y.toString();
                    
                    // Show modal again
                    modal.style.display = 'flex';
                }
            }
        });
        window.dispatchEvent(event);
    }

    private saveTransition(modal: HTMLElement): void {
        const transitionData = {
            id: `transition_${Date.now()}`,
            type: (modal.querySelector('#transitionType') as HTMLSelectElement).value,
            targetScene: (modal.querySelector('#targetScene') as HTMLSelectElement).value,
            position: {
                x: parseInt((modal.querySelector('#transitionX') as HTMLInputElement).value),
                y: parseInt((modal.querySelector('#transitionY') as HTMLInputElement).value)
            },
            size: {
                width: parseInt((modal.querySelector('#transitionWidth') as HTMLInputElement).value),
                height: parseInt((modal.querySelector('#transitionHeight') as HTMLInputElement).value)
            },
            spawnPoint: {
                x: parseInt((modal.querySelector('#spawnX') as HTMLInputElement).value),
                y: parseInt((modal.querySelector('#spawnY') as HTMLInputElement).value)
            },
            effect: {
                type: (modal.querySelector('#effectType') as HTMLSelectElement).value,
                duration: parseInt((modal.querySelector('#effectDuration') as HTMLInputElement).value)
            },
            requirements: {
                minLevel: parseInt((modal.querySelector('#minLevel') as HTMLInputElement).value),
                requiredQuest: (modal.querySelector('#requiredQuest') as HTMLSelectElement).value || undefined,
                requiredItem: (modal.querySelector('#requiredItem') as HTMLInputElement).value || undefined
            }
        };

        this.sceneTransitions.push(transitionData);
        this.renderTransitionsList();
        modal.remove();
        this.markDirty();
    }

    private renderTransitionsList(): void {
        const container = this.container.querySelector('#transitionsList');
        if (!container) return;

        if (this.sceneTransitions.length === 0) {
            container.innerHTML = '<div class="no-items">No transitions configured.</div>';
            return;
        }

        container.innerHTML = this.sceneTransitions.map((transition, index) => `
            <div class="transition-item">
                <div class="item-header">
                    <span class="item-title">${transition.type} → ${transition.targetScene}</span>
                    <div class="item-actions">
                        <button class="btn btn-sm" onclick="this.editTransition(${index})">✏️</button>
                        <button class="btn btn-sm btn-danger" onclick="this.removeTransition(${index})">🗑️</button>
                    </div>
                </div>
                <div class="item-details">
                    Position: (${transition.position.x}, ${transition.position.y}) | 
                    Size: ${transition.size.width}x${transition.size.height} |
                    Effect: ${transition.effect.type}
                </div>
            </div>
        `).join('');
    }

    // === World Events ===

    private addWorldEvent(): void {
        this.showWorldEventModal();
    }

    private showWorldEventModal(): void {
        const modal = this.createWorldEventModal();
        document.body.appendChild(modal);
    }

    private createWorldEventModal(): HTMLElement {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content world-event-modal">
                <div class="modal-header">
                    <h3>Add World Event</h3>
                    <button class="modal-close">✖</button>
                </div>
                <div class="modal-body">
                    <div class="form-group">
                        <label>Event Name:</label>
                        <input type="text" id="eventName" class="form-control" placeholder="Goblin Raid">
                    </div>
                    
                    <div class="form-group">
                        <label>Event Type:</label>
                        <select id="eventType" class="form-control">
                            <option value="enemy_spawn">Enemy Spawn</option>
                            <option value="npc_spawn">NPC Spawn</option>
                            <option value="item_drop">Item Drop</option>
                            <option value="weather_change">Weather Change</option>
                            <option value="special_effect">Special Effect</option>
                            <option value="custom">Custom Event</option>
                        </select>
                    </div>
                    
                    <div class="probability-config">
                        <h4>Trigger Probability</h4>
                        <div class="form-row">
                            <div class="form-group">
                                <label>Base Chance (%):</label>
                                <input type="range" id="baseProbability" class="probability-slider" min="0" max="100" value="10">
                                <span id="probabilityValue">10%</span>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Check Interval:</label>
                            <select id="checkInterval" class="form-control">
                                <option value="300000">Every 5 minutes</option>
                                <option value="600000">Every 10 minutes</option>
                                <option value="1800000">Every 30 minutes</option>
                                <option value="3600000" selected>Every hour</option>
                                <option value="86400000">Every day</option>
                            </select>
                        </div>
                    </div>
                    
                    <div class="trigger-conditions">
                        <h4>Trigger Conditions</h4>
                        <div class="conditions-list" id="conditionsList">
                            <div class="form-group">
                                <label>Time of Day:</label>
                                <select id="timeCondition" class="form-control">
                                    <option value="">Any time</option>
                                    <option value="morning">Morning (6-12)</option>
                                    <option value="day">Day (12-18)</option>
                                    <option value="evening">Evening (18-22)</option>
                                    <option value="night">Night (22-6)</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Min Players in Scene:</label>
                                <input type="number" id="minPlayers" class="form-control" value="1" min="1">
                            </div>
                            <div class="form-group">
                                <label>Weather Condition:</label>
                                <select id="weatherCondition" class="form-control">
                                    <option value="">Any weather</option>
                                    <option value="clear">Clear</option>
                                    <option value="rain">Rain</option>
                                    <option value="storm">Storm</option>
                                </select>
                            </div>
                        </div>
                    </div>
                    
                    <div class="event-effects" id="eventEffects">
                        <h4>Event Effects</h4>
                        <!-- Dynamic content based on event type -->
                    </div>
                </div>
                <div class="modal-footer">
                    <button id="btnSaveWorldEvent" class="btn btn-primary">Save Event</button>
                    <button id="btnCancelWorldEvent" class="btn">Cancel</button>
                </div>
            </div>
        `;

        // Setup modal events
        modal.querySelector('.modal-close')?.addEventListener('click', () => modal.remove());
        modal.querySelector('#btnCancelWorldEvent')?.addEventListener('click', () => modal.remove());
        modal.querySelector('#btnSaveWorldEvent')?.addEventListener('click', () => this.saveWorldEvent(modal));
        
        // Setup probability slider
        const slider = modal.querySelector('#baseProbability') as HTMLInputElement;
        const valueDisplay = modal.querySelector('#probabilityValue');
        slider.addEventListener('input', () => {
            if (valueDisplay) {
                valueDisplay.textContent = slider.value + '%';
            }
        });

        // Setup event type change
        const eventTypeSelect = modal.querySelector('#eventType') as HTMLSelectElement;
        eventTypeSelect.addEventListener('change', () => this.updateEventEffects(modal, eventTypeSelect.value));
        
        // Initialize with default event type
        this.updateEventEffects(modal, 'enemy_spawn');

        return modal;
    }

    private updateEventEffects(modal: HTMLElement, eventType: string): void {
        const effectsContainer = modal.querySelector('#eventEffects') as HTMLElement;
        
        let effectsHTML = '';
        
        switch (eventType) {
            case 'enemy_spawn':
                effectsHTML = `
                    <div class="form-group">
                        <label>Enemy Type:</label>
                        <select id="enemyType" class="form-control">
                            <option value="goblin">Goblin</option>
                            <option value="orc">Orc</option>
                            <option value="skeleton">Skeleton</option>
                            <option value="wolf">Wolf</option>
                        </select>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Quantity:</label>
                            <input type="number" id="enemyQuantity" class="form-control" value="3" min="1">
                        </div>
                        <div class="form-group">
                            <label>Level:</label>
                            <input type="number" id="enemyLevel" class="form-control" value="5" min="1">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Spawn Area:</label>
                        <select id="spawnArea" class="form-control">
                            <option value="random">Random location</option>
                            <option value="edges">Scene edges</option>
                            <option value="center">Center area</option>
                            <option value="custom">Custom coordinates</option>
                        </select>
                    </div>
                `;
                break;
                
            case 'npc_spawn':
                effectsHTML = `
                    <div class="form-group">
                        <label>NPC Type:</label>
                        <select id="npcType" class="form-control">
                            <option value="traveling_merchant">Traveling Merchant</option>
                            <option value="wandering_minstrel">Wandering Minstrel</option>
                            <option value="refugee">Refugee</option>
                            <option value="messenger">Messenger</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Duration (minutes):</label>
                        <input type="number" id="npcDuration" class="form-control" value="30" min="5">
                    </div>
                    <div class="form-group">
                        <label>Announcement:</label>
                        <input type="text" id="npcAnnouncement" class="form-control" placeholder="A traveling merchant has arrived!">
                    </div>
                `;
                break;
                
            case 'weather_change':
                effectsHTML = `
                    <div class="form-group">
                        <label>New Weather:</label>
                        <select id="newWeather" class="form-control">
                            <option value="rain">Rain</option>
                            <option value="snow">Snow</option>
                            <option value="storm">Storm</option>
                            <option value="fog">Fog</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Duration (minutes):</label>
                        <input type="number" id="weatherDuration" class="form-control" value="15" min="1">
                    </div>
                `;
                break;
        }
        
        effectsContainer.innerHTML = `<h4>Event Effects</h4>${effectsHTML}`;
    }

    private saveWorldEvent(modal: HTMLElement): void {
        const eventData = {
            id: `event_${Date.now()}`,
            name: (modal.querySelector('#eventName') as HTMLInputElement).value,
            type: (modal.querySelector('#eventType') as HTMLSelectElement).value,
            probability: parseInt((modal.querySelector('#baseProbability') as HTMLInputElement).value) / 100,
            checkInterval: parseInt((modal.querySelector('#checkInterval') as HTMLSelectElement).value),
            conditions: {
                timeOfDay: (modal.querySelector('#timeCondition') as HTMLSelectElement).value || undefined,
                minPlayers: parseInt((modal.querySelector('#minPlayers') as HTMLInputElement).value),
                weather: (modal.querySelector('#weatherCondition') as HTMLSelectElement).value || undefined
            },
            effects: this.getEventEffects(modal)
        };

        this.worldEvents.push(eventData);
        this.renderWorldEventsList();
        modal.remove();
        this.markDirty();
    }

    private getEventEffects(modal: HTMLElement): any {
        const eventType = (modal.querySelector('#eventType') as HTMLSelectElement).value;
        
        switch (eventType) {
            case 'enemy_spawn':
                return {
                    enemyType: (modal.querySelector('#enemyType') as HTMLSelectElement)?.value,
                    quantity: parseInt((modal.querySelector('#enemyQuantity') as HTMLInputElement)?.value || '1'),
                    level: parseInt((modal.querySelector('#enemyLevel') as HTMLInputElement)?.value || '1'),
                    spawnArea: (modal.querySelector('#spawnArea') as HTMLSelectElement)?.value
                };
            case 'npc_spawn':
                return {
                    npcType: (modal.querySelector('#npcType') as HTMLSelectElement)?.value,
                    duration: parseInt((modal.querySelector('#npcDuration') as HTMLInputElement)?.value || '30'),
                    announcement: (modal.querySelector('#npcAnnouncement') as HTMLInputElement)?.value
                };
            case 'weather_change':
                return {
                    newWeather: (modal.querySelector('#newWeather') as HTMLSelectElement)?.value,
                    duration: parseInt((modal.querySelector('#weatherDuration') as HTMLInputElement)?.value || '15')
                };
            default:
                return {};
        }
    }

    private renderWorldEventsList(): void {
        const container = this.container.querySelector('#worldEventsList');
        if (!container) return;

        if (this.worldEvents.length === 0) {
            container.innerHTML = '<div class="no-items">No world events configured.</div>';
            return;
        }

        container.innerHTML = this.worldEvents.map((event, index) => `
            <div class="world-event-item">
                <div class="item-header">
                    <span class="item-title">${event.name}</span>
                    <div class="item-actions">
                        <button class="btn btn-sm" onclick="this.editWorldEvent(${index})">✏️</button>
                        <button class="btn btn-sm btn-danger" onclick="this.removeWorldEvent(${index})">🗑️</button>
                    </div>
                </div>
                <div class="item-details">
                    Type: ${event.type} | 
                    Probability: ${(event.probability * 100).toFixed(1)}% | 
                    Interval: ${event.checkInterval / 60000}min
                </div>
            </div>
        `).join('');
    }

    // === Data Management ===

    private async loadAvailableScenes(modal: HTMLElement): void {
        try {
            const response = await fetch('/api/scenes');
            if (response.ok) {
                const scenes = await response.json();
                const select = modal.querySelector('#targetScene') as HTMLSelectElement;
                select.innerHTML = '<option value="">Select scene...</option>' +
                    scenes.map((scene: any) => `<option value="${scene.id}">${scene.name || scene.id}</option>`).join('');
            }
        } catch (error) {
            console.error('Failed to load scenes:', error);
        }
    }

    private async loadAvailableQuests(modal: HTMLElement): void {
        try {
            const response = await fetch('/api/quests');
            if (response.ok) {
                const quests = await response.json();
                const select = modal.querySelector('#requiredQuest') as HTMLSelectElement;
                select.innerHTML = '<option value="">None</option>' +
                    quests.map((quest: any) => `<option value="${quest.id}">${quest.name || quest.id}</option>`).join('');
            }
        } catch (error) {
            console.error('Failed to load quests:', error);
        }
    }

    private markDirty(): void {
        const saveBtn = this.container.querySelector('#btnSaveScene') as HTMLButtonElement;
        saveBtn.classList.add('dirty');
        saveBtn.textContent = '💾 Save*';
    }

    private async saveScene(): Promise<void> {
        const sceneData = {
            id: this.currentScene,
            name: (this.container.querySelector('#sceneName') as HTMLInputElement).value,
            description: (this.container.querySelector('#sceneDescription') as HTMLTextAreaElement).value,
            settings: {
                backgroundMusic: (this.container.querySelector('#backgroundMusic') as HTMLSelectElement).value,
                weather: (this.container.querySelector('#weather') as HTMLSelectElement).value,
                timeOfDay: (this.container.querySelector('#timeOfDay') as HTMLSelectElement).value,
                enablePVP: (this.container.querySelector('#enablePVP') as HTMLInputElement).checked,
                safeZone: (this.container.querySelector('#safeZone') as HTMLInputElement).checked
            },
            transitions: this.sceneTransitions,
            worldEvents: this.worldEvents
        };

        try {
            const response = await fetch(`/api/scenes/${this.currentScene}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(sceneData)
            });

            if (response.ok) {
                this.showNotification('Scene saved successfully!', 'success');
                const saveBtn = this.container.querySelector('#btnSaveScene') as HTMLButtonElement;
                saveBtn.classList.remove('dirty');
                saveBtn.textContent = '💾 Save';
            } else {
                this.showNotification('Failed to save scene', 'error');
            }
        } catch (error) {
            console.error('Save error:', error);
            this.showNotification('Error saving scene', 'error');
        }
    }

    private async refreshScene(): Promise<void> {
        if (!this.currentScene) return;
        
        try {
            const response = await fetch(`/api/scenes/${this.currentScene}`);
            if (response.ok) {
                const sceneData = await response.json();
                this.loadSceneData(sceneData);
            }
        } catch (error) {
            console.error('Failed to refresh scene:', error);
        }
    }

    private loadSceneData(sceneData: any): void {
        // Load basic info
        (this.container.querySelector('#sceneId') as HTMLInputElement).value = sceneData.id || '';
        (this.container.querySelector('#sceneName') as HTMLInputElement).value = sceneData.name || '';
        (this.container.querySelector('#sceneDescription') as HTMLTextAreaElement).value = sceneData.description || '';

        // Load settings
        (this.container.querySelector('#backgroundMusic') as HTMLSelectElement).value = sceneData.settings?.backgroundMusic || '';
        (this.container.querySelector('#weather') as HTMLSelectElement).value = sceneData.settings?.weather || 'clear';
        (this.container.querySelector('#timeOfDay') as HTMLSelectElement).value = sceneData.settings?.timeOfDay || 'auto';
        (this.container.querySelector('#enablePVP') as HTMLInputElement).checked = sceneData.settings?.enablePVP || false;
        (this.container.querySelector('#safeZone') as HTMLInputElement).checked = sceneData.settings?.safeZone || false;

        // Load transitions and events
        this.sceneTransitions = sceneData.transitions || [];
        this.worldEvents = sceneData.worldEvents || [];
        
        this.renderTransitionsList();
        this.renderWorldEventsList();
    }

    private showNotification(message: string, type: 'success' | 'error'): void {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => notification.remove(), 3000);
    }

    private addStyles(): void {
        if (document.querySelector('#scenePropertiesStyles')) return;

        const style = document.createElement('style');
        style.id = 'scenePropertiesStyles';
        style.textContent = `
            .scene-properties-panel {
                position: fixed;
                left: 20px;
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

            .scene-properties-panel.visible {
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

            .panel-section {
                background: #2a2a2a;
                border: 1px solid #404040;
                border-radius: 6px;
                padding: 15px;
                margin-bottom: 15px;
            }

            .panel-section h4 {
                margin: 0 0 12px 0;
                color: #4ca3ff;
                font-size: 14px;
            }

            .section-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 12px;
            }

            .section-header h4 {
                margin: 0;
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

            .transitions-list,
            .world-events-list {
                max-height: 200px;
                overflow-y: auto;
            }

            .transition-item,
            .world-event-item {
                background: #333;
                border: 1px solid #555;
                border-radius: 4px;
                padding: 10px;
                margin-bottom: 8px;
            }

            .item-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 4px;
            }

            .item-title {
                font-weight: bold;
                font-size: 12px;
            }

            .item-details {
                font-size: 10px;
                color: #888;
            }

            .item-actions {
                display: flex;
                gap: 4px;
            }

            .no-items {
                text-align: center;
                padding: 20px;
                color: #666;
                font-size: 12px;
                font-style: italic;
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

            .btn.dirty {
                background: #ff9800;
                animation: pulse 1s infinite;
            }

            @keyframes pulse {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.7; }
            }

            .modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.8);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 2000;
            }

            .modal-content {
                background: #1e1e1e;
                border: 1px solid #404040;
                border-radius: 8px;
                max-width: 600px;
                max-height: 80vh;
                overflow-y: auto;
                width: 90%;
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

            .modal-footer {
                padding: 15px 20px;
                border-top: 1px solid #404040;
                display: flex;
                gap: 10px;
                justify-content: flex-end;
            }

            .probability-slider {
                width: 100%;
                margin: 8px 0;
            }

            .notification {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 12px 16px;
                border-radius: 4px;
                color: #fff;
                font-size: 14px;
                z-index: 3000;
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
        `;

        document.head.appendChild(style);
    }

    // === Public API ===

    show(): void {
        this.isVisible = true;
        this.container.classList.add('visible');
    }

    hide(): void {
        this.isVisible = false;
        this.container.classList.remove('visible');
    }

    setCurrentScene(sceneId: string): void {
        this.currentScene = sceneId;
        this.refreshScene();
    }

    isVisible(): boolean {
        return this.isVisible;
    }
}

// Supporting interfaces
interface SceneTransition {
    id: string;
    type: string;
    targetScene: string;
    position: { x: number; y: number };
    size: { width: number; height: number };
    spawnPoint: { x: number; y: number };
    effect: { type: string; duration: number };
    requirements: any;
}

interface WorldEvent {
    id: string;
    name: string;
    type: string;
    probability: number;
    checkInterval: number;
    conditions: any;
    effects: any;
}
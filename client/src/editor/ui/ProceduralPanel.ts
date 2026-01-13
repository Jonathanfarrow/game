import { WFCGenerator } from '../../procedural/WFCGeneratorClient';

/**
 * Procedural Generation Panel for WFC (Wave Function Collapse)
 * Provides UI for procedural map generation with reference images and rules
 */
export class ProceduralPanel {
    private containerId: string;
    private container!: HTMLElement;
    private wfcGenerator: WFCGenerator;
    private isVisible: boolean = false;
    private currentPreview: HTMLCanvasElement | null = null;

    constructor(containerId: string) {
        this.containerId = containerId;
        this.wfcGenerator = new WFCGenerator({
            allowRotations: true,
            allowReflections: false,
            periodicInput: false,
            periodicOutput: false
        });
    }

    initialize(): void {
        this.createContainer();
        this.setupEventHandlers();
    }

    private createContainer(): void {
        this.container = document.createElement('div');
        this.container.id = this.containerId;
        this.container.className = 'procedural-panel';
        this.container.innerHTML = `
            <div class="procedural-header">
                <h3>🌍 Procedural Generation</h3>
                <div class="procedural-toolbar">
                    <button id="btnNewWFC" class="btn btn-primary">New Generation</button>
                    <button id="btnLoadReference" class="btn">Load Reference</button>
                    <button id="btnManualRules" class="btn">Manual Rules</button>
                    <button id="btnGenerate" class="btn btn-success">Generate Map</button>
                    <button id="btnCloseProc" class="btn btn-close">✖️</button>
                </div>
            </div>
            <div class="procedural-body">
                <div class="procedural-input-section">
                    <div class="input-methods">
                        <div class="method-tab active" data-method="reference">Reference Image</div>
                        <div class="method-tab" data-method="rules">Manual Rules</div>
                    </div>
                    
                    <div class="method-content" id="referenceMethod">
                        <div class="file-drop-zone" id="imageDropZone">
                            <div class="drop-zone-content">
                                <div class="drop-icon">📸</div>
                                <p>Drop reference image here or click to browse</p>
                                <p class="drop-hint">Supports PNG, JPG, GIF</p>
                            </div>
                            <input type="file" id="imageInput" accept="image/*" style="display: none;">
                        </div>
                        <div class="reference-preview" id="referencePreview" style="display: none;">
                            <canvas id="referenceCanvas"></canvas>
                            <div class="reference-info">
                                <div class="info-item">Size: <span id="imageSize"></span></div>
                                <div class="info-item">Unique Tiles: <span id="uniqueTiles">0</span></div>
                                <div class="info-item">Pattern Size: 
                                    <select id="patternSize">
                                        <option value="2">2x2</option>
                                        <option value="3" selected>3x3</option>
                                        <option value="4">4x4</option>
                                        <option value="5">5x5</option>
                                    </select>
                                </div>
                                <button id="btnAnalyzeImage" class="btn">Analyze Patterns</button>
                            </div>
                        </div>
                    </div>
                    
                    <div class="method-content" id="rulesMethod" style="display: none;">
                        <div class="manual-rules-editor">
                            <h4>Tile Rules</h4>
                            <div class="rules-list" id="rulesList">
                                <div class="no-rules">No rules defined. Add a tile rule to get started.</div>
                            </div>
                            <div class="add-rule-section">
                                <button id="btnAddRule" class="btn">Add Tile Rule</button>
                                <button id="btnImportRules" class="btn">Import Rules</button>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="procedural-output-section">
                    <div class="generation-settings">
                        <h4>Generation Settings</h4>
                        <div class="setting-row">
                            <label for="mapWidth">Width:</label>
                            <input type="number" id="mapWidth" value="64" min="8" max="512" class="form-control">
                        </div>
                        <div class="setting-row">
                            <label for="mapHeight">Height:</label>
                            <input type="number" id="mapHeight" value="64" min="8" max="512" class="form-control">
                        </div>
                        <div class="setting-row">
                            <label for="generationSeed">Seed:</label>
                            <input type="text" id="generationSeed" placeholder="Optional seed" class="form-control">
                            <button id="btnRandomSeed" class="btn btn-sm">Random</button>
                        </div>
                        <div class="setting-row">
                            <label>
                                <input type="checkbox" id="useConstraints">
                                Use Constraints
                            </label>
                        </div>
                        <div id="constraintSettings" style="display: none;">
                            <button id="btnAddConstraint" class="btn btn-sm">Add Constraint</button>
                        </div>
                    </div>
                    
                    <div class="generation-preview">
                        <h4>Preview</h4>
                        <div class="preview-container" id="previewContainer">
                            <canvas id="generationPreview" width="256" height="256"></canvas>
                            <div class="preview-overlay" id="previewOverlay">
                                <div class="generation-progress" id="generationProgress" style="display: none;">
                                    <div class="progress-bar">
                                        <div class="progress-fill" id="progressFill"></div>
                                    </div>
                                    <div class="progress-text" id="progressText">Generating...</div>
                                </div>
                            </div>
                        </div>
                        <div class="preview-actions">
                            <button id="btnApplyToMap" class="btn btn-success" disabled>Apply to Current Map</button>
                            <button id="btnExportMap" class="btn" disabled>Export Map</button>
                            <button id="btnRegeneratePreview" class="btn">Regenerate</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.addStyles();
        document.body.appendChild(this.container);
    }

    private setupEventHandlers(): void {
        // File operations
        this.setupButton('#btnNewWFC', () => this.newGeneration());
        this.setupButton('#btnLoadReference', () => this.loadReferenceImage());
        this.setupButton('#btnManualRules', () => this.switchToManualRules());
        this.setupButton('#btnGenerate', () => this.generateMap());
        this.setupButton('#btnCloseProc', () => this.hide());

        // Method tabs
        this.container.querySelectorAll('.method-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const method = (e.target as HTMLElement).dataset.method;
                this.switchMethod(method || 'reference');
            });
        });

        // Image handling
        const imageInput = this.container.querySelector('#imageInput') as HTMLInputElement;
        const dropZone = this.container.querySelector('#imageDropZone');

        imageInput.addEventListener('change', (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) this.handleImageFile(file);
        });

        dropZone?.addEventListener('click', () => imageInput.click());
        dropZone?.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('drag-over');
        });
        dropZone?.addEventListener('dragleave', () => {
            dropZone.classList.remove('drag-over');
        });
        dropZone?.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('drag-over');
            const file = e.dataTransfer?.files[0];
            if (file && file.type.startsWith('image/')) {
                this.handleImageFile(file);
            }
        });

        // Analysis and generation
        this.setupButton('#btnAnalyzeImage', () => this.analyzeReferenceImage());
        this.setupButton('#btnRandomSeed', () => this.generateRandomSeed());
        this.setupButton('#btnApplyToMap', () => this.applyToCurrentMap());
        this.setupButton('#btnExportMap', () => this.exportGeneratedMap());
        this.setupButton('#btnRegeneratePreview', () => this.regeneratePreview());

        // Rules management
        this.setupButton('#btnAddRule', () => this.addTileRule());
        this.setupButton('#btnImportRules', () => this.importRules());

        // Constraints
        const useConstraints = this.container.querySelector('#useConstraints') as HTMLInputElement;
        useConstraints.addEventListener('change', (e) => {
            const constraintSettings = this.container.querySelector('#constraintSettings') as HTMLElement;
            constraintSettings.style.display = (e.target as HTMLInputElement).checked ? 'block' : 'none';
        });
    }

    private setupButton(selector: string, handler: () => void): void {
        const button = this.container.querySelector(selector);
        if (button) {
            button.addEventListener('click', handler);
        }
    }

    // === UI State Management ===

    private switchMethod(method: string): void {
        // Update tab states
        this.container.querySelectorAll('.method-tab').forEach(tab => {
            tab.classList.toggle('active', tab.getAttribute('data-method') === method);
        });

        // Show/hide content
        const referenceMethod = this.container.querySelector('#referenceMethod') as HTMLElement;
        const rulesMethod = this.container.querySelector('#rulesMethod') as HTMLElement;

        referenceMethod.style.display = method === 'reference' ? 'block' : 'none';
        rulesMethod.style.display = method === 'rules' ? 'block' : 'none';
    }

    private newGeneration(): void {
        // Clear current state
        this.clearReferenceImage();
        this.clearRules();
        this.clearPreview();
        this.updateStatus('New generation started');
    }

    // === Reference Image Handling ===

    private loadReferenceImage(): void {
        const input = this.container.querySelector('#imageInput') as HTMLInputElement;
        input.click();
    }

    private async handleImageFile(file: File): Promise<void> {
        try {
            const imageData = await this.loadImageData(file);
            this.displayReferenceImage(imageData);
            this.updateImageInfo(imageData);
        } catch (error) {
            console.error('Error loading image:', error);
            this.updateStatus('Failed to load image', 'error');
        }
    }

    private loadImageData(file: File): Promise<ImageData> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d')!;
                ctx.drawImage(img, 0, 0);
                resolve(ctx.getImageData(0, 0, img.width, img.height));
            };
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = URL.createObjectURL(file);
        });
    }

    private displayReferenceImage(imageData: ImageData): void {
        const canvas = this.container.querySelector('#referenceCanvas') as HTMLCanvasElement;
        const ctx = canvas.getContext('2d')!;
        
        // Resize canvas
        canvas.width = Math.min(imageData.width, 400);
        canvas.height = Math.min(imageData.height, 400);
        
        // Draw scaled image
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = imageData.width;
        tempCanvas.height = imageData.height;
        const tempCtx = tempCanvas.getContext('2d')!;
        tempCtx.putImageData(imageData, 0, 0);
        
        ctx.drawImage(tempCanvas, 0, 0, canvas.width, canvas.height);
        
        // Show preview
        const preview = this.container.querySelector('#referencePreview') as HTMLElement;
        preview.style.display = 'block';
    }

    private updateImageInfo(imageData: ImageData): void {
        const sizeElement = this.container.querySelector('#imageSize');
        if (sizeElement) {
            sizeElement.textContent = `${imageData.width}x${imageData.height}`;
        }
    }

    private async analyzeReferenceImage(): Promise<void> {
        const canvas = this.container.querySelector('#referenceCanvas') as HTMLCanvasElement;
        if (!canvas) return;

        try {
            this.updateStatus('Analyzing patterns...');
            
            const ctx = canvas.getContext('2d')!;
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            
            const patternSize = parseInt((this.container.querySelector('#patternSize') as HTMLSelectElement).value);
            
            await this.wfcGenerator.analyzeReferenceImage(imageData, patternSize);
            
            const uniqueTiles = this.container.querySelector('#uniqueTiles');
            if (uniqueTiles) {
                uniqueTiles.textContent = this.wfcGenerator.getTileCount().toString();
            }
            
            this.updateStatus('Pattern analysis complete');
            this.enableGeneration();
            
        } catch (error) {
            console.error('Analysis error:', error);
            this.updateStatus('Pattern analysis failed', 'error');
        }
    }

    // === Manual Rules Management ===

    private switchToManualRules(): void {
        this.switchMethod('rules');
    }

    private addTileRule(): void {
        const rulesList = this.container.querySelector('#rulesList');
        if (!rulesList) return;

        const ruleId = `rule_${Date.now()}`;
        const ruleElement = document.createElement('div');
        ruleElement.className = 'rule-item';
        ruleElement.id = ruleId;
        ruleElement.innerHTML = `
            <div class="rule-header">
                <span>Tile Rule ${this.getRuleCount() + 1}</span>
                <button class="btn btn-sm btn-danger" onclick="this.parentElement.parentElement.remove()">Remove</button>
            </div>
            <div class="rule-content">
                <div class="rule-field">
                    <label>Tile ID:</label>
                    <input type="number" class="tile-id" value="0" min="0">
                </div>
                <div class="rule-field">
                    <label>Weight:</label>
                    <input type="number" class="tile-weight" value="1" min="1">
                </div>
                <div class="adjacency-rules">
                    <div class="adjacency-group">
                        <label>North:</label>
                        <input type="text" class="adj-north" placeholder="0,1,2">
                    </div>
                    <div class="adjacency-group">
                        <label>South:</label>
                        <input type="text" class="adj-south" placeholder="0,1,2">
                    </div>
                    <div class="adjacency-group">
                        <label>East:</label>
                        <input type="text" class="adj-east" placeholder="0,1,2">
                    </div>
                    <div class="adjacency-group">
                        <label>West:</label>
                        <input type="text" class="adj-west" placeholder="0,1,2">
                    </div>
                </div>
            </div>
        `;

        // Remove "no rules" message
        const noRules = rulesList.querySelector('.no-rules');
        if (noRules) {
            noRules.remove();
        }

        rulesList.appendChild(ruleElement);
    }

    private getRuleCount(): number {
        return this.container.querySelectorAll('.rule-item').length;
    }

    private collectManualRules(): any {
        const rules: any[] = [];
        const ruleElements = this.container.querySelectorAll('.rule-item');

        ruleElements.forEach(element => {
            const tileId = parseInt((element.querySelector('.tile-id') as HTMLInputElement).value);
            const weight = parseInt((element.querySelector('.tile-weight') as HTMLInputElement).value);
            
            const parseAdjacency = (selector: string): number[] => {
                const input = element.querySelector(selector) as HTMLInputElement;
                return input.value.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
            };

            rules.push({
                tileId,
                weight,
                north: parseAdjacency('.adj-north'),
                south: parseAdjacency('.adj-south'),
                east: parseAdjacency('.adj-east'),
                west: parseAdjacency('.adj-west')
            });
        });

        return { tileRules: rules };
    }

    // === Generation ===

    private async generateMap(): Promise<void> {
        const width = parseInt((this.container.querySelector('#mapWidth') as HTMLInputElement).value);
        const height = parseInt((this.container.querySelector('#mapHeight') as HTMLInputElement).value);
        const seed = (this.container.querySelector('#generationSeed') as HTMLInputElement).value;

        try {
            this.showGenerationProgress();
            this.updateStatus('Generating map...');

            // Use manual rules if in rules mode
            const activeMethod = this.container.querySelector('.method-tab.active')?.getAttribute('data-method');
            if (activeMethod === 'rules') {
                const rules = this.collectManualRules();
                this.wfcGenerator.defineManualRules(rules);
            }

            const result = await this.wfcGenerator.generate(width, height, seed || undefined);

            if (result.success) {
                this.displayGeneratedMap(result.tiles);
                this.updateStatus(`Generation complete (${result.metadata?.iterations} iterations)`);
                this.enableMapActions();
            } else {
                this.updateStatus(`Generation failed: ${result.error}`, 'error');
            }

        } catch (error) {
            console.error('Generation error:', error);
            this.updateStatus('Generation failed', 'error');
        } finally {
            this.hideGenerationProgress();
        }
    }

    private displayGeneratedMap(tiles: number[][]): void {
        const canvas = this.container.querySelector('#generationPreview') as HTMLCanvasElement;
        const ctx = canvas.getContext('2d')!;

        const tileSize = Math.min(canvas.width / tiles[0].length, canvas.height / tiles.length);
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Create a simple color palette for tile visualization
        const colors = [
            '#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff',
            '#ffff00', '#ff00ff', '#00ffff', '#808080', '#800000',
            '#008000', '#000080', '#808000', '#800080', '#008080'
        ];

        for (let y = 0; y < tiles.length; y++) {
            for (let x = 0; x < tiles[y].length; x++) {
                const tileId = tiles[y][x];
                ctx.fillStyle = colors[tileId % colors.length];
                ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
            }
        }

        this.currentPreview = canvas;
    }

    // === Utility Methods ===

    private generateRandomSeed(): void {
        const seed = Math.random().toString(36).substring(2, 15);
        (this.container.querySelector('#generationSeed') as HTMLInputElement).value = seed;
    }

    private updateStatus(message: string, type: 'normal' | 'error' = 'normal'): void {
        // Update status in footer or create status element
        console.log(`[Procedural] ${message}`);
    }

    private showGenerationProgress(): void {
        const progress = this.container.querySelector('#generationProgress') as HTMLElement;
        progress.style.display = 'block';
    }

    private hideGenerationProgress(): void {
        const progress = this.container.querySelector('#generationProgress') as HTMLElement;
        progress.style.display = 'none';
    }

    private enableGeneration(): void {
        const generateBtn = this.container.querySelector('#btnGenerate') as HTMLButtonElement;
        generateBtn.disabled = false;
    }

    private enableMapActions(): void {
        (this.container.querySelector('#btnApplyToMap') as HTMLButtonElement).disabled = false;
        (this.container.querySelector('#btnExportMap') as HTMLButtonElement).disabled = false;
    }

    private clearReferenceImage(): void {
        const preview = this.container.querySelector('#referencePreview') as HTMLElement;
        preview.style.display = 'none';
    }

    private clearRules(): void {
        const rulesList = this.container.querySelector('#rulesList');
        if (rulesList) {
            rulesList.innerHTML = '<div class="no-rules">No rules defined. Add a tile rule to get started.</div>';
        }
    }

    private clearPreview(): void {
        const canvas = this.container.querySelector('#generationPreview') as HTMLCanvasElement;
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        (this.container.querySelector('#btnApplyToMap') as HTMLButtonElement).disabled = true;
        (this.container.querySelector('#btnExportMap') as HTMLButtonElement).disabled = true;
    }

    // === Map Integration ===

    private applyToCurrentMap(): void {
        // Apply generated map to current editor map
        if (this.currentPreview) {
            const event = new CustomEvent('applyGeneratedMap', {
                detail: { canvas: this.currentPreview }
            });
            window.dispatchEvent(event);
            this.updateStatus('Map applied to editor');
        }
    }

    private exportGeneratedMap(): void {
        // Export generated map as file
        if (this.currentPreview) {
            const link = document.createElement('a');
            link.download = 'generated-map.png';
            link.href = this.currentPreview.toDataURL();
            link.click();
        }
    }

    private regeneratePreview(): void {
        this.generateMap();
    }

    private importRules(): void {
        // Implementation for importing rule files
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const rules = JSON.parse(e.target?.result as string);
                        this.loadRules(rules);
                    } catch (error) {
                        this.updateStatus('Failed to import rules', 'error');
                    }
                };
                reader.readAsText(file);
            }
        };
        input.click();
    }

    private loadRules(rules: any): void {
        // Load rules into the UI
        this.clearRules();
        if (rules.tileRules) {
            rules.tileRules.forEach(() => this.addTileRule());
            // Fill in the rule data...
        }
    }

    // === Styles ===

    private addStyles(): void {
        if (document.querySelector('#proceduralStyles')) return;

        const style = document.createElement('style');
        style.id = 'proceduralStyles';
        style.textContent = `
            .procedural-panel {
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

            .procedural-panel.visible {
                display: flex;
            }

            .procedural-header {
                background: #2d2d2d;
                border-bottom: 1px solid #404040;
                padding: 10px 15px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .procedural-toolbar {
                display: flex;
                gap: 10px;
            }

            .procedural-body {
                flex: 1;
                display: flex;
                overflow: hidden;
            }

            .procedural-input-section {
                width: 400px;
                border-right: 1px solid #404040;
                display: flex;
                flex-direction: column;
            }

            .procedural-output-section {
                flex: 1;
                display: flex;
                flex-direction: column;
                padding: 15px;
            }

            .input-methods {
                display: flex;
                background: #2d2d2d;
                border-bottom: 1px solid #404040;
            }

            .method-tab {
                flex: 1;
                padding: 10px;
                text-align: center;
                cursor: pointer;
                border-right: 1px solid #404040;
                background: #383838;
            }

            .method-tab:last-child {
                border-right: none;
            }

            .method-tab.active {
                background: #1e1e1e;
                color: #4ca3ff;
            }

            .method-content {
                flex: 1;
                padding: 15px;
                overflow-y: auto;
            }

            .file-drop-zone {
                border: 2px dashed #666;
                border-radius: 8px;
                padding: 40px;
                text-align: center;
                cursor: pointer;
                transition: border-color 0.2s;
            }

            .file-drop-zone:hover,
            .file-drop-zone.drag-over {
                border-color: #4ca3ff;
                background: rgba(76, 163, 255, 0.1);
            }

            .drop-icon {
                font-size: 48px;
                margin-bottom: 10px;
            }

            .reference-preview {
                margin-top: 15px;
            }

            .reference-info {
                margin-top: 10px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }

            .info-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
            }

            .generation-settings,
            .generation-preview {
                background: #2d2d2d;
                border-radius: 8px;
                padding: 15px;
                margin-bottom: 15px;
            }

            .generation-preview {
                flex: 1;
            }

            .setting-row {
                display: flex;
                align-items: center;
                gap: 10px;
                margin-bottom: 10px;
            }

            .setting-row label {
                min-width: 80px;
            }

            .preview-container {
                position: relative;
                display: flex;
                justify-content: center;
                margin: 15px 0;
            }

            .preview-overlay {
                position: absolute;
                inset: 0;
                display: flex;
                align-items: center;
                justify-content: center;
                background: rgba(0, 0, 0, 0.7);
                border-radius: 4px;
            }

            .progress-bar {
                width: 200px;
                height: 4px;
                background: #555;
                border-radius: 2px;
                overflow: hidden;
                margin-bottom: 10px;
            }

            .progress-fill {
                height: 100%;
                background: #4ca3ff;
                width: 0%;
                transition: width 0.3s;
            }

            .preview-actions {
                display: flex;
                gap: 10px;
                justify-content: center;
            }

            .rule-item {
                background: #383838;
                border-radius: 6px;
                padding: 10px;
                margin-bottom: 10px;
            }

            .rule-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 10px;
                font-weight: bold;
            }

            .rule-field,
            .adjacency-group {
                display: flex;
                align-items: center;
                gap: 8px;
                margin-bottom: 8px;
            }

            .rule-field label,
            .adjacency-group label {
                min-width: 60px;
                font-size: 12px;
            }

            .adjacency-rules {
                margin-top: 10px;
            }

            .form-control {
                padding: 4px 8px;
                border: 1px solid #555;
                background: #2d2d2d;
                color: #fff;
                border-radius: 3px;
            }

            .btn {
                padding: 6px 12px;
                border: 1px solid #555;
                background: #383838;
                color: #ffffff;
                cursor: pointer;
                border-radius: 3px;
                font-size: 12px;
            }

            .btn:hover {
                background: #4a4a4a;
            }

            .btn-primary {
                background: #0078d4;
                border-color: #106ebe;
            }

            .btn-success {
                background: #107c10;
                border-color: #0e6e0e;
            }

            .btn-danger {
                background: #d13438;
                border-color: #b02e31;
            }

            .btn:disabled {
                opacity: 0.5;
                cursor: not-allowed;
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

    isVisible(): boolean {
        return this.isVisible;
    }
}
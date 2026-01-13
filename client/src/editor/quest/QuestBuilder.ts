import { Scene } from 'phaser';
import { QuestNode, QuestConnection, QuestEditorState, NodeType, QuestTemplate, QuestObjectiveNode, QuestRewardNode } from './QuestBuilderTypes';

/**
 * Visual quest builder using node-based interface
 * Allows drag-and-drop creation of complex quest flows
 */
export class QuestBuilder extends Scene {
    private canvas!: HTMLCanvasElement;
    private container!: Phaser.GameObjects.Container;
    private nodes: Map<string, QuestNode> = new Map();
    private connections: QuestConnection[] = [];
    private selectedNode: QuestNode | null = null;
    private draggedNode: QuestNode | null = null;
    private tempConnection: { from: string; graphics: Phaser.GameObjects.Graphics } | null = null;
    private editorState: QuestEditorState = QuestEditorState.SELECT;
    private gridSize = 20;
    private nodeIdCounter = 0;
    private zoom = 1;
    private cameraOffset = { x: 0, y: 0 };

    constructor() {
        super({ key: 'QuestBuilder' });
    }

    preload(): void {
        // Load quest builder assets
        this.load.image('quest_start', 'assets/quest/nodes/start_node.png');
        this.load.image('quest_objective', 'assets/quest/nodes/objective_node.png');
        this.load.image('quest_reward', 'assets/quest/nodes/reward_node.png');
        this.load.image('quest_condition', 'assets/quest/nodes/condition_node.png');
        this.load.image('quest_end', 'assets/quest/nodes/end_node.png');
        this.load.image('quest_branch', 'assets/quest/nodes/branch_node.png');
        
        // UI elements
        this.load.image('grid_pattern', 'assets/ui/grid.png');
        this.load.image('node_connector', 'assets/ui/connector.png');
    }

    create(): void {
        this.setupGrid();
        this.setupContainer();
        this.setupInputHandlers();
        this.setupUI();
        
        // Create initial start node
        this.createStartNode();
    }

    update(): void {
        this.updateTempConnection();
    }

    // === Node Creation ===

    createNode(type: NodeType, x: number, y: number, data?: any): QuestNode {
        const id = `node_${this.nodeIdCounter++}`;
        const gridX = Math.round(x / this.gridSize) * this.gridSize;
        const gridY = Math.round(y / this.gridSize) * this.gridSize;

        const node: QuestNode = {
            id,
            type,
            x: gridX,
            y: gridY,
            width: this.getNodeWidth(type),
            height: this.getNodeHeight(type),
            title: this.getDefaultTitle(type),
            data: data || this.getDefaultData(type),
            inputs: this.getNodeInputs(type),
            outputs: this.getNodeOutputs(type),
            graphics: this.createNodeGraphics(type, gridX, gridY),
            titleText: null,
            selected: false
        };

        // Create title text
        node.titleText = this.add.text(gridX, gridY - 10, node.title, {
            fontSize: '14px',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5);

        this.nodes.set(id, node);
        this.container.add([node.graphics, node.titleText]);

        return node;
    }

    private createStartNode(): void {
        const centerX = this.cameras.main.width / 2;
        const centerY = 100;
        this.createNode(NodeType.START, centerX, centerY);
    }

    private createNodeGraphics(type: NodeType, x: number, y: number): Phaser.GameObjects.Graphics {
        const graphics = this.add.graphics();
        const width = this.getNodeWidth(type);
        const height = this.getNodeHeight(type);
        
        // Node background
        graphics.fillStyle(this.getNodeColor(type));
        graphics.fillRoundedRect(x - width / 2, y - height / 2, width, height, 8);
        
        // Node border
        graphics.lineStyle(2, 0x333333);
        graphics.strokeRoundedRect(x - width / 2, y - height / 2, width, height, 8);
        
        // Input/Output connectors
        this.drawNodeConnectors(graphics, type, x, y, width, height);
        
        graphics.setInteractive(
            new Phaser.Geom.Rectangle(x - width / 2, y - height / 2, width, height),
            Phaser.Geom.Rectangle.Contains
        );

        return graphics;
    }

    private drawNodeConnectors(graphics: Phaser.GameObjects.Graphics, type: NodeType, x: number, y: number, width: number, height: number): void {
        const inputs = this.getNodeInputs(type);
        const outputs = this.getNodeOutputs(type);
        
        // Draw input connectors (left side)
        inputs.forEach((input, index) => {
            const inputY = y - (inputs.length - 1) * 15 / 2 + index * 15;
            graphics.fillStyle(0x4a90e2);
            graphics.fillCircle(x - width / 2, inputY, 5);
        });
        
        // Draw output connectors (right side)
        outputs.forEach((output, index) => {
            const outputY = y - (outputs.length - 1) * 15 / 2 + index * 15;
            graphics.fillStyle(0xe25a4a);
            graphics.fillCircle(x + width / 2, outputY, 5);
        });
    }

    // === Node Configuration ===

    private getNodeWidth(type: NodeType): number {
        switch (type) {
            case NodeType.START: return 120;
            case NodeType.END: return 120;
            case NodeType.OBJECTIVE: return 160;
            case NodeType.CONDITION: return 140;
            case NodeType.REWARD: return 140;
            case NodeType.BRANCH: return 100;
            case NodeType.DELAY: return 120;
            default: return 120;
        }
    }

    private getNodeHeight(type: NodeType): number {
        return 60;
    }

    private getNodeColor(type: NodeType): number {
        switch (type) {
            case NodeType.START: return 0x2ecc71;
            case NodeType.END: return 0xe74c3c;
            case NodeType.OBJECTIVE: return 0x3498db;
            case NodeType.CONDITION: return 0xf39c12;
            case NodeType.REWARD: return 0x9b59b6;
            case NodeType.BRANCH: return 0x95a5a6;
            case NodeType.DELAY: return 0x34495e;
            default: return 0x7f8c8d;
        }
    }

    private getDefaultTitle(type: NodeType): string {
        switch (type) {
            case NodeType.START: return 'Quest Start';
            case NodeType.END: return 'Quest Complete';
            case NodeType.OBJECTIVE: return 'Objective';
            case NodeType.CONDITION: return 'Condition';
            case NodeType.REWARD: return 'Reward';
            case NodeType.BRANCH: return 'Branch';
            case NodeType.DELAY: return 'Wait';
            default: return 'Node';
        }
    }

    private getDefaultData(type: NodeType): any {
        switch (type) {
            case NodeType.START:
                return {
                    questName: 'New Quest',
                    questDescription: 'Quest description...',
                    autoAccept: false,
                    npcGiver: null
                };
            case NodeType.OBJECTIVE:
                return {
                    objectiveType: 'kill_entity',
                    title: 'Kill 5 Goblins',
                    description: 'Defeat 5 goblins in the forest',
                    target: 'goblin',
                    quantity: 5,
                    required: true
                };
            case NodeType.CONDITION:
                return {
                    conditionType: 'has_item',
                    target: 'sword',
                    operator: 'gte',
                    value: 1
                };
            case NodeType.REWARD:
                return {
                    rewardType: 'item',
                    itemId: 'gold_coin',
                    quantity: 100
                };
            case NodeType.BRANCH:
                return {
                    conditions: []
                };
            case NodeType.DELAY:
                return {
                    duration: 60 // seconds
                };
            default:
                return {};
        }
    }

    private getNodeInputs(type: NodeType): string[] {
        switch (type) {
            case NodeType.START: return [];
            case NodeType.END: return ['input'];
            case NodeType.OBJECTIVE: return ['input'];
            case NodeType.CONDITION: return ['input'];
            case NodeType.REWARD: return ['input'];
            case NodeType.BRANCH: return ['input'];
            case NodeType.DELAY: return ['input'];
            default: return ['input'];
        }
    }

    private getNodeOutputs(type: NodeType): string[] {
        switch (type) {
            case NodeType.START: return ['output'];
            case NodeType.END: return [];
            case NodeType.OBJECTIVE: return ['success', 'failure'];
            case NodeType.CONDITION: return ['true', 'false'];
            case NodeType.REWARD: return ['output'];
            case NodeType.BRANCH: return ['branch1', 'branch2', 'branch3'];
            case NodeType.DELAY: return ['output'];
            default: return ['output'];
        }
    }

    // === Input Handling ===

    private setupInputHandlers(): void {
        this.input.on('pointerdown', this.onPointerDown, this);
        this.input.on('pointermove', this.onPointerMove, this);
        this.input.on('pointerup', this.onPointerUp, this);
        this.input.on('wheel', this.onWheel, this);
        
        // Keyboard shortcuts
        this.input.keyboard!.on('keydown-DELETE', this.deleteSelectedNode, this);
        this.input.keyboard!.on('keydown-CTRL+S', this.saveQuest, this);
        this.input.keyboard!.on('keydown-CTRL+Z', this.undo, this);
    }

    private onPointerDown(pointer: Phaser.Input.Pointer): void {
        const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const hitNode = this.getNodeAtPosition(worldPoint.x, worldPoint.y);

        if (hitNode) {
            this.selectNode(hitNode);
            
            if (this.editorState === QuestEditorState.SELECT) {
                this.draggedNode = hitNode;
            } else if (this.editorState === QuestEditorState.CONNECT) {
                this.startConnection(hitNode);
            }
        } else {
            this.deselectAll();
        }
    }

    private onPointerMove(pointer: Phaser.Input.Pointer): void {
        if (this.draggedNode && this.editorState === QuestEditorState.SELECT) {
            const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
            this.moveNode(this.draggedNode, worldPoint.x, worldPoint.y);
        }
        
        if (this.tempConnection && this.editorState === QuestEditorState.CONNECT) {
            this.updateTempConnectionGraphics(pointer);
        }
    }

    private onPointerUp(pointer: Phaser.Input.Pointer): void {
        if (this.editorState === QuestEditorState.CONNECT && this.tempConnection) {
            const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
            const hitNode = this.getNodeAtPosition(worldPoint.x, worldPoint.y);
            
            if (hitNode && hitNode.id !== this.tempConnection.from) {
                this.createConnection(this.tempConnection.from, hitNode.id);
            }
            
            this.endTempConnection();
        }
        
        this.draggedNode = null;
    }

    private onWheel(pointer: Phaser.Input.Pointer, gameObjects: Phaser.GameObjects.GameObject[], deltaX: number, deltaY: number): void {
        const zoomFactor = deltaY > 0 ? 0.9 : 1.1;
        this.zoom = Phaser.Math.Clamp(this.zoom * zoomFactor, 0.2, 3.0);
        this.cameras.main.setZoom(this.zoom);
    }

    // === Node Management ===

    private selectNode(node: QuestNode): void {
        this.deselectAll();
        node.selected = true;
        this.selectedNode = node;
        this.highlightNode(node, true);
        this.showNodeProperties(node);
    }

    private deselectAll(): void {
        this.nodes.forEach(node => {
            node.selected = false;
            this.highlightNode(node, false);
        });
        this.selectedNode = null;
        this.hideNodeProperties();
    }

    private highlightNode(node: QuestNode, highlighted: boolean): void {
        const color = highlighted ? 0xffff00 : this.getNodeColor(node.type);
        node.graphics.clear();
        node.graphics.fillStyle(color);
        node.graphics.fillRoundedRect(
            node.x - node.width / 2, 
            node.y - node.height / 2, 
            node.width, 
            node.height, 
            8
        );
        node.graphics.lineStyle(2, highlighted ? 0xffffff : 0x333333);
        node.graphics.strokeRoundedRect(
            node.x - node.width / 2, 
            node.y - node.height / 2, 
            node.width, 
            node.height, 
            8
        );
        this.drawNodeConnectors(node.graphics, node.type, node.x, node.y, node.width, node.height);
    }

    private moveNode(node: QuestNode, x: number, y: number): void {
        const gridX = Math.round(x / this.gridSize) * this.gridSize;
        const gridY = Math.round(y / this.gridSize) * this.gridSize;
        
        node.x = gridX;
        node.y = gridY;
        
        // Update graphics
        this.highlightNode(node, node.selected);
        if (node.titleText) {
            node.titleText.setPosition(gridX, gridY - 10);
        }
        
        // Update connections
        this.updateConnectionsForNode(node.id);
    }

    private deleteSelectedNode(): void {
        if (this.selectedNode && this.selectedNode.type !== NodeType.START) {
            this.deleteNode(this.selectedNode.id);
        }
    }

    private deleteNode(nodeId: string): void {
        const node = this.nodes.get(nodeId);
        if (!node) return;
        
        // Remove connections
        this.connections = this.connections.filter(conn => 
            conn.fromNodeId !== nodeId && conn.toNodeId !== nodeId
        );
        
        // Remove graphics
        node.graphics.destroy();
        if (node.titleText) {
            node.titleText.destroy();
        }
        
        // Remove from nodes map
        this.nodes.delete(nodeId);
        
        // Clear selection if deleted node was selected
        if (this.selectedNode?.id === nodeId) {
            this.selectedNode = null;
            this.hideNodeProperties();
        }
        
        this.redrawConnections();
    }

    private getNodeAtPosition(x: number, y: number): QuestNode | null {
        for (const node of this.nodes.values()) {
            if (x >= node.x - node.width / 2 && 
                x <= node.x + node.width / 2 && 
                y >= node.y - node.height / 2 && 
                y <= node.y + node.height / 2) {
                return node;
            }
        }
        return null;
    }

    // === Connection Management ===

    private startConnection(fromNode: QuestNode): void {
        if (fromNode.outputs.length > 0) {
            this.tempConnection = {
                from: fromNode.id,
                graphics: this.add.graphics()
            };
            this.container.add(this.tempConnection.graphics);
        }
    }

    private endTempConnection(): void {
        if (this.tempConnection) {
            this.tempConnection.graphics.destroy();
            this.tempConnection = null;
        }
    }

    private updateTempConnection(): void {
        // This is called in update() to continuously update temp connection
    }

    private updateTempConnectionGraphics(pointer: Phaser.Input.Pointer): void {
        if (!this.tempConnection) return;
        
        const fromNode = this.nodes.get(this.tempConnection.from);
        if (!fromNode) return;
        
        const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        
        this.tempConnection.graphics.clear();
        this.tempConnection.graphics.lineStyle(2, 0xffffff, 0.5);
        this.tempConnection.graphics.beginPath();
        this.tempConnection.graphics.moveTo(fromNode.x + fromNode.width / 2, fromNode.y);
        this.tempConnection.graphics.lineTo(worldPoint.x, worldPoint.y);
        this.tempConnection.graphics.strokePath();
    }

    private createConnection(fromNodeId: string, toNodeId: string): void {
        // Check if connection already exists
        const existing = this.connections.find(conn => 
            conn.fromNodeId === fromNodeId && conn.toNodeId === toNodeId
        );
        
        if (existing) return;
        
        const connection: QuestConnection = {
            id: `conn_${this.connections.length}`,
            fromNodeId,
            toNodeId,
            fromOutput: 'output',
            toInput: 'input',
            graphics: this.add.graphics()
        };
        
        this.connections.push(connection);
        this.container.add(connection.graphics);
        this.drawConnection(connection);
    }

    private drawConnection(connection: QuestConnection): void {
        const fromNode = this.nodes.get(connection.fromNodeId);
        const toNode = this.nodes.get(connection.toNodeId);
        
        if (!fromNode || !toNode) return;
        
        connection.graphics.clear();
        connection.graphics.lineStyle(2, 0xcccccc);
        
        const fromX = fromNode.x + fromNode.width / 2;
        const fromY = fromNode.y;
        const toX = toNode.x - toNode.width / 2;
        const toY = toNode.y;
        
        // Draw bezier curve
        connection.graphics.beginPath();
        connection.graphics.moveTo(fromX, fromY);
        
        const controlPointOffset = Math.abs(toX - fromX) / 2;
        connection.graphics.bezierCurveTo(
            fromX + controlPointOffset, fromY,
            toX - controlPointOffset, toY,
            toX, toY
        );
        
        connection.graphics.strokePath();
        
        // Draw arrow at end
        this.drawArrow(connection.graphics, toX, toY, Math.atan2(toY - fromY, toX - fromX));
    }

    private drawArrow(graphics: Phaser.GameObjects.Graphics, x: number, y: number, angle: number): void {
        const arrowLength = 10;
        const arrowAngle = Math.PI / 6;
        
        graphics.beginPath();
        graphics.moveTo(x, y);
        graphics.lineTo(
            x - arrowLength * Math.cos(angle - arrowAngle),
            y - arrowLength * Math.sin(angle - arrowAngle)
        );
        graphics.moveTo(x, y);
        graphics.lineTo(
            x - arrowLength * Math.cos(angle + arrowAngle),
            y - arrowLength * Math.sin(angle + arrowAngle)
        );
        graphics.strokePath();
    }

    private updateConnectionsForNode(nodeId: string): void {
        this.connections.forEach(connection => {
            if (connection.fromNodeId === nodeId || connection.toNodeId === nodeId) {
                this.drawConnection(connection);
            }
        });
    }

    private redrawConnections(): void {
        this.connections.forEach(connection => {
            this.drawConnection(connection);
        });
    }

    // === UI Setup ===

    private setupGrid(): void {
        // Draw grid background
        const graphics = this.add.graphics();
        graphics.lineStyle(1, 0x333333, 0.3);
        
        const width = this.cameras.main.width * 2;
        const height = this.cameras.main.height * 2;
        
        for (let x = 0; x < width; x += this.gridSize) {
            graphics.beginPath();
            graphics.moveTo(x, 0);
            graphics.lineTo(x, height);
            graphics.strokePath();
        }
        
        for (let y = 0; y < height; y += this.gridSize) {
            graphics.beginPath();
            graphics.moveTo(0, y);
            graphics.lineTo(width, y);
            graphics.strokePath();
        }
    }

    private setupContainer(): void {
        this.container = this.add.container(0, 0);
    }

    private setupUI(): void {
        // Create toolbar
        this.createToolbar();
        this.createNodePalette();
        this.createPropertiesPanel();
    }

    private createToolbar(): void {
        // Implementation for toolbar with tools like Select, Connect, Pan, etc.
    }

    private createNodePalette(): void {
        // Implementation for draggable node palette
    }

    private createPropertiesPanel(): void {
        // Implementation for node properties editing panel
    }

    private showNodeProperties(node: QuestNode): void {
        // Implementation for showing node properties
    }

    private hideNodeProperties(): void {
        // Implementation for hiding node properties
    }

    // === Export/Import ===

    exportQuest(): QuestTemplate {
        const questStart = Array.from(this.nodes.values()).find(node => node.type === NodeType.START);
        if (!questStart) {
            throw new Error('Quest must have a start node');
        }

        return {
            id: '',
            name: questStart.data.questName || 'Unnamed Quest',
            description: questStart.data.questDescription || '',
            version: 1,
            nodes: Array.from(this.nodes.values()).map(node => ({
                id: node.id,
                type: node.type,
                position: { x: node.x, y: node.y },
                data: node.data
            })),
            connections: this.connections.map(conn => ({
                id: conn.id,
                fromNodeId: conn.fromNodeId,
                toNodeId: conn.toNodeId,
                fromOutput: conn.fromOutput,
                toInput: conn.toInput
            }))
        };
    }

    importQuest(template: QuestTemplate): void {
        // Clear existing quest
        this.clearQuest();
        
        // Import nodes
        template.nodes.forEach(nodeData => {
            const node = this.createNode(
                nodeData.type,
                nodeData.position.x,
                nodeData.position.y,
                nodeData.data
            );
            node.id = nodeData.id; // Override generated ID
            this.nodes.set(nodeData.id, node);
        });
        
        // Import connections
        template.connections.forEach(connData => {
            this.createConnection(connData.fromNodeId, connData.toNodeId);
        });
    }

    private clearQuest(): void {
        // Clear all nodes except we'll recreate start
        this.nodes.forEach(node => {
            node.graphics.destroy();
            if (node.titleText) {
                node.titleText.destroy();
            }
        });
        this.nodes.clear();
        
        // Clear all connections
        this.connections.forEach(conn => {
            conn.graphics.destroy();
        });
        this.connections = [];
        
        // Reset state
        this.selectedNode = null;
        this.draggedNode = null;
        this.endTempConnection();
        this.nodeIdCounter = 0;
    }

    // === Save/Load ===

    private saveQuest(): void {
        const questData = this.exportQuest();
        // Save to localStorage for now, would integrate with server
        localStorage.setItem('quest_draft', JSON.stringify(questData));
        console.log('Quest saved to localStorage');
    }

    private loadQuest(): void {
        const questData = localStorage.getItem('quest_draft');
        if (questData) {
            const template = JSON.parse(questData) as QuestTemplate;
            this.importQuest(template);
            console.log('Quest loaded from localStorage');
        }
    }

    private undo(): void {
        // Implementation for undo functionality
        console.log('Undo functionality to be implemented');
    }

    // === State Management ===

    setEditorState(state: QuestEditorState): void {
        this.editorState = state;
        this.endTempConnection();
    }

    getEditorState(): QuestEditorState {
        return this.editorState;
    }

    // === Additional UI Integration Methods ===

    getNodeCount(): number {
        return this.nodes.size;
    }

    getConnectionCount(): number {
        return this.connections.length;
    }

    updateNodeData(nodeId: string, data: any): boolean {
        const node = this.nodes.get(nodeId);
        if (!node) return false;

        // Update node data
        Object.assign(node.data, data);
        
        // Update visual title if changed
        if (data.nodeTitle && node.titleText) {
            node.title = data.nodeTitle;
            node.titleText.setText(data.nodeTitle);
        }

        this.emit('questChanged');
        return true;
    }

    deleteNode(nodeId: string): boolean {
        const node = this.nodes.get(nodeId);
        if (!node || node.type === NodeType.START) {
            return false; // Can't delete start node
        }

        // Remove connections
        this.connections = this.connections.filter(conn => 
            conn.fromNodeId !== nodeId && conn.toNodeId !== nodeId
        );

        // Remove graphics
        node.graphics.destroy();
        if (node.titleText) {
            node.titleText.destroy();
        }

        // Remove from nodes map
        this.nodes.delete(nodeId);
        
        // Clear selection if deleted node was selected
        if (this.selectedNode?.id === nodeId) {
            this.selectedNode = null;
            this.emit('nodeDeselected');
        }

        this.redrawConnections();
        this.emit('questChanged');
        return true;
    }

    validateQuest(): { valid: boolean; errors: string[]; warnings: string[] } {
        const errors: string[] = [];
        const warnings: string[] = [];

        // Check for start node
        const startNodes = Array.from(this.nodes.values()).filter(n => n.type === NodeType.START);
        if (startNodes.length === 0) {
            errors.push('Quest must have exactly one start node');
        } else if (startNodes.length > 1) {
            errors.push('Quest can only have one start node');
        }

        // Check for end nodes
        const endNodes = Array.from(this.nodes.values()).filter(n => n.type === NodeType.END);
        if (endNodes.length === 0) {
            warnings.push('Quest has no end nodes - may run indefinitely');
        }

        // Check objectives
        const objectiveNodes = Array.from(this.nodes.values()).filter(n => n.type === NodeType.OBJECTIVE);
        if (objectiveNodes.length === 0) {
            warnings.push('Quest has no objectives');
        }

        // Validate connections
        for (const connection of this.connections) {
            const fromNode = this.nodes.get(connection.fromNodeId);
            const toNode = this.nodes.get(connection.toNodeId);

            if (!fromNode) {
                errors.push(`Invalid connection: from node ${connection.fromNodeId} not found`);
            }
            if (!toNode) {
                errors.push(`Invalid connection: to node ${connection.toNodeId} not found`);
            }
        }

        // Check for disconnected nodes
        const connectedNodes = new Set<string>();
        for (const connection of this.connections) {
            connectedNodes.add(connection.fromNodeId);
            connectedNodes.add(connection.toNodeId);
        }

        for (const node of this.nodes.values()) {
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

    // Event system for UI integration
    private eventHandlers: Map<string, Function[]> = new Map();

    emit(event: string, data?: any): void {
        const handlers = this.eventHandlers.get(event) || [];
        handlers.forEach(handler => {
            try {
                handler(data);
            } catch (error) {
                console.error('Event handler error:', error);
            }
        });
    }

    on(event: string, handler: Function): void {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, []);
        }
        this.eventHandlers.get(event)!.push(handler);
    }

    off(event: string, handler: Function): void {
        const handlers = this.eventHandlers.get(event);
        if (handlers) {
            const index = handlers.indexOf(handler);
            if (index !== -1) {
                handlers.splice(index, 1);
            }
        }
    }

    // Override selectNode to emit events
    private selectNode(node: QuestNode): void {
        this.deselectAll();
        node.selected = true;
        this.selectedNode = node;
        this.highlightNode(node, true);
        this.emit('nodeSelected', node);
    }

    // Override deselectAll to emit events
    private deselectAll(): void {
        this.nodes.forEach(node => {
            node.selected = false;
            this.highlightNode(node, false);
        });
        this.selectedNode = null;
        this.emit('nodeDeselected');
    }
}
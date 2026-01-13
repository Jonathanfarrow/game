import { EventEmitter } from 'events';
import { Logger } from '../utils/Logger';
import { Scene, CreateSceneData, SceneConnection } from '../types/Scene';

export interface SceneLoadState {
    sceneId: string;
    loaded: boolean;
    playerCount: number;
    lastAccessed: Date;
}

/**
 * Manages game scenes/maps
 * Handles scene loading, unloading, connections, and player transitions
 */
export class SceneManager extends EventEmitter {
    private static instance: SceneManager;
    private logger = Logger.getInstance();
    private scenes: Map<string, Scene> = new Map();
    private loadedScenes: Map<string, SceneLoadState> = new Map();
    private sceneConnections: Map<string, SceneConnection[]> = new Map();

    private constructor() {
        super();
        this.loadDefaultScenes();
    }

    static getInstance(): SceneManager {
        if (!SceneManager.instance) {
            SceneManager.instance = new SceneManager();
        }
        return SceneManager.instance;
    }

    /**
     * Load default scenes
     */
    private loadDefaultScenes(): void {
        // Create a default starting scene
        const defaultScene: Scene = {
            id: 'starting_area',
            world_id: 1,
            name: 'Starting Area',
            tilemap_data: {
                width: 32,
                height: 24,
                tileWidth: 32,
                tileHeight: 32,
                tileset: 'grassland',
                tiles: this.generateDefaultTiles(32, 24)
            },
            entities: [
                {
                    id: 'spawn_point_1',
                    type: 'spawn_point',
                    position: { x: 512, y: 384 }, // Center of 32x24 map
                    data: { isDefault: true }
                }
            ],
            connections: [],
            metadata: {
                spawn_point: { x: 512, y: 384 },
                safe_zone: true,
                max_players: 100,
                level_range: { min: 1, max: 5 }
            },
            active: true,
            created_at: new Date(),
            updated_at: new Date()
        };

        this.scenes.set(defaultScene.id, defaultScene);
        this.logger.info(`Loaded default scene: ${defaultScene.id}`);
    }

    /**
     * Generate default tile pattern
     */
    private generateDefaultTiles(width: number, height: number): number[][] {
        const tiles: number[][] = [];
        for (let y = 0; y < height; y++) {
            const row: number[] = [];
            for (let x = 0; x < width; x++) {
                // Simple pattern: grass (1) with some variation
                if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
                    row.push(3); // Border tiles
                } else {
                    row.push(Math.random() > 0.9 ? 2 : 1); // Mostly grass with some flowers
                }
            }
            tiles.push(row);
        }
        return tiles;
    }

    /**
     * Create a new scene
     */
    public async createScene(data: CreateSceneData): Promise<Scene> {
        const scene: Scene = {
            id: data.id,
            world_id: data.world_id,
            name: data.name,
            tilemap_data: data.tilemap_data,
            entities: data.entities || [],
            connections: data.connections || [],
            metadata: {
                spawn_point: { x: 0, y: 0 },
                safe_zone: false,
                max_players: 50,
                level_range: { min: 1, max: 100 },
                ...data.metadata
            },
            active: true,
            created_at: new Date(),
            updated_at: new Date()
        };

        this.scenes.set(scene.id, scene);
        
        // Store connections for quick lookup
        if (scene.connections.length > 0) {
            this.sceneConnections.set(scene.id, scene.connections);
        }

        this.emit('sceneCreated', scene);
        this.logger.info(`Created scene: ${scene.id}`);

        return scene;
    }

    /**
     * Load a scene into memory
     */
    public async loadScene(sceneId: string): Promise<boolean> {
        const scene = this.scenes.get(sceneId);
        if (!scene) {
            this.logger.error(`Scene ${sceneId} not found`);
            return false;
        }

        if (this.loadedScenes.has(sceneId)) {
            // Already loaded, update access time
            const loadState = this.loadedScenes.get(sceneId)!;
            loadState.lastAccessed = new Date();
            return true;
        }

        const loadState: SceneLoadState = {
            sceneId,
            loaded: true,
            playerCount: 0,
            lastAccessed: new Date()
        };

        this.loadedScenes.set(sceneId, loadState);
        this.emit('sceneLoaded', scene);
        this.logger.info(`Loaded scene: ${sceneId}`);

        return true;
    }

    /**
     * Unload a scene from memory
     */
    public async unloadScene(sceneId: string): Promise<boolean> {
        const loadState = this.loadedScenes.get(sceneId);
        if (!loadState) {
            return false; // Not loaded
        }

        if (loadState.playerCount > 0) {
            this.logger.warn(`Cannot unload scene ${sceneId}: ${loadState.playerCount} players present`);
            return false;
        }

        this.loadedScenes.delete(sceneId);
        const scene = this.scenes.get(sceneId);
        if (scene) {
            this.emit('sceneUnloaded', scene);
        }
        this.logger.info(`Unloaded scene: ${sceneId}`);

        return true;
    }

    /**
     * Get a scene by ID
     */
    public async getScene(sceneId: string): Promise<Scene | null> {
        return this.scenes.get(sceneId) || null;
    }

    /**
     * Check if a scene exists
     */
    public async sceneExists(sceneId: string): Promise<boolean> {
        return this.scenes.has(sceneId);
    }

    /**
     * Get all scenes in a world
     */
    public async getScenesInWorld(worldId: number): Promise<Scene[]> {
        return Array.from(this.scenes.values()).filter(scene => scene.world_id === worldId);
    }

    /**
     * Handle player entering a scene
     */
    public async onPlayerEnterScene(playerId: number, sceneId: string): Promise<void> {
        // Ensure scene is loaded
        await this.loadScene(sceneId);

        const loadState = this.loadedScenes.get(sceneId);
        if (loadState) {
            loadState.playerCount++;
            loadState.lastAccessed = new Date();
        }

        this.emit('playerSceneChange', playerId, null, sceneId);
        this.logger.debug(`Player ${playerId} entered scene ${sceneId}`);
    }

    /**
     * Handle player leaving a scene
     */
    public async onPlayerLeaveScene(playerId: number, sceneId: string): Promise<void> {
        const loadState = this.loadedScenes.get(sceneId);
        if (loadState && loadState.playerCount > 0) {
            loadState.playerCount--;
        }

        this.emit('playerSceneChange', playerId, sceneId, null);
        this.logger.debug(`Player ${playerId} left scene ${sceneId}`);

        // Consider unloading if no players and scene allows auto-unload
        if (loadState && loadState.playerCount === 0) {
            const scene = this.scenes.get(sceneId);
            if (scene?.metadata?.auto_unload) {
                // Delay unload to avoid rapid load/unload cycles
                setTimeout(() => {
                    if (loadState.playerCount === 0) {
                        this.unloadScene(sceneId);
                    }
                }, 60000); // 1 minute delay
            }
        }
    }

    /**
     * Handle player transitioning between scenes
     */
    public async handleSceneTransition(
        playerId: number,
        fromSceneId: string,
        toSceneId: string
    ): Promise<boolean> {
        const fromScene = this.scenes.get(fromSceneId);
        const toScene = this.scenes.get(toSceneId);

        if (!fromScene || !toScene) {
            this.logger.error(`Scene transition failed: from ${fromSceneId} to ${toSceneId}`);
            return false;
        }

        // Check if transition is valid (connected scenes)
        const connections = this.sceneConnections.get(fromSceneId) || [];
        const validConnection = connections.find(conn => conn.targetSceneId === toSceneId);

        if (!validConnection) {
            this.logger.warn(`Invalid scene transition: ${fromSceneId} -> ${toSceneId}`);
            return false;
        }

        // TODO: Check transition requirements (quests, items, level, etc.)
        if (validConnection.requirements) {
            // In a real implementation, validate requirements here
        }

        await this.onPlayerLeaveScene(playerId, fromSceneId);
        await this.onPlayerEnterScene(playerId, toSceneId);

        this.emit('playerSceneTransition', {
            playerId,
            fromSceneId,
            toSceneId,
            connection: validConnection
        });

        this.logger.info(`Player ${playerId} transitioned: ${fromSceneId} -> ${toSceneId}`);
        return true;
    }

    /**
     * Add a connection between scenes
     */
    public async addSceneConnection(fromSceneId: string, connection: SceneConnection): Promise<boolean> {
        const scene = this.scenes.get(fromSceneId);
        if (!scene) {
            return false;
        }

        scene.connections.push(connection);
        scene.updated_at = new Date();

        // Update connection cache
        if (!this.sceneConnections.has(fromSceneId)) {
            this.sceneConnections.set(fromSceneId, []);
        }
        this.sceneConnections.get(fromSceneId)!.push(connection);

        this.emit('sceneConnectionAdded', { fromSceneId, connection });
        return true;
    }

    /**
     * Get loaded scenes info
     */
    public getLoadedScenes(): SceneLoadState[] {
        return Array.from(this.loadedScenes.values());
    }

    /**
     * Get scene player count
     */
    public getScenePlayerCount(sceneId: string): number {
        const loadState = this.loadedScenes.get(sceneId);
        return loadState ? loadState.playerCount : 0;
    }

    /**
     * Update scene metadata
     */
    public async updateSceneMetadata(sceneId: string, metadata: Record<string, any>): Promise<boolean> {
        const scene = this.scenes.get(sceneId);
        if (!scene) {
            return false;
        }

        scene.metadata = { ...scene.metadata, ...metadata };
        scene.updated_at = new Date();

        this.emit('sceneUpdated', scene);
        return true;
    }

    /**
     * Get all scenes
     */
    public getAllScenes(): Scene[] {
        return Array.from(this.scenes.values());
    }
}
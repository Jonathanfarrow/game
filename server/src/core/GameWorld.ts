import { Logger } from '../utils/Logger';
import { PlayerRepository } from '../persistence/repositories/PlayerRepository';
import { Player, PlayerPosition } from '../types/Player';
import { Scene } from '../types/Scene';
import { WorldEvent } from '../types/WorldEvent';
import { GameEntity } from '../types/GameEntity';

/**
 * Master game world state manager
 * Handles all world-level operations, player management, and state synchronization
 */
export class GameWorld {
    private static instance: GameWorld;
    private logger: Logger;
    private playerRepository: PlayerRepository;

    // World state
    private worldId: number;
    private tick: number = 0;
    private lastTickTime: number = 0;
    
    // Active entities
    private activePlayers = new Map<number, Player>();
    private activeScenes = new Map<string, Scene>();
    private activeEntities = new Map<string, GameEntity>();
    private activeWorldEvents = new Map<string, WorldEvent>();
    
    // Performance tracking
    private playersByScene = new Map<string, Set<number>>();
    private dirtyPlayers = new Set<number>();
    private dirtyEntities = new Set<string>();

    private constructor(worldId: number) {
        this.worldId = worldId;
        this.logger = Logger.getInstance();
        this.playerRepository = new PlayerRepository();
        this.lastTickTime = Date.now();
    }

    public static getInstance(worldId: number = 1): GameWorld {
        if (!GameWorld.instance) {
            GameWorld.instance = new GameWorld(worldId);
        }
        return GameWorld.instance;
    }

    // === World Management ===

    public getWorldId(): number {
        return this.worldId;
    }

    public getTick(): number {
        return this.tick;
    }

    public incrementTick(): number {
        this.tick++;
        this.lastTickTime = Date.now();
        return this.tick;
    }

    public getWorldStats(): {
        tick: number,
        activePlayers: number,
        activeScenes: number,
        activeEntities: number,
        worldEvents: number
    } {
        return {
            tick: this.tick,
            activePlayers: this.activePlayers.size,
            activeScenes: this.activeScenes.size,
            activeEntities: this.activeEntities.size,
            worldEvents: this.activeWorldEvents.size
        };
    }

    // === Player Management ===

    public async addPlayer(player: Player): Promise<void> {
        this.activePlayers.set(player.id, player);
        
        // Track by scene for efficient lookups
        const sceneId = player.position.sceneId;
        if (!this.playersByScene.has(sceneId)) {
            this.playersByScene.set(sceneId, new Set());
        }
        this.playersByScene.get(sceneId)!.add(player.id);
        
        // Set online status in database
        await this.playerRepository.setPlayerOnlineStatus(player.id, true);
        
        this.logger.info(`Player ${player.username} (${player.id}) joined world ${this.worldId}`);
    }

    public async removePlayer(playerId: number): Promise<void> {
        const player = this.activePlayers.get(playerId);
        if (!player) return;

        // Remove from scene tracking
        const sceneId = player.position.sceneId;
        const playersInScene = this.playersByScene.get(sceneId);
        if (playersInScene) {
            playersInScene.delete(playerId);
            if (playersInScene.size === 0) {
                this.playersByScene.delete(sceneId);
            }
        }

        // Remove from active players
        this.activePlayers.delete(playerId);
        this.dirtyPlayers.delete(playerId);

        // Set offline status in database
        await this.playerRepository.setPlayerOnlineStatus(playerId, false);

        this.logger.info(`Player ${player.username} (${playerId}) left world ${this.worldId}`);
    }

    public getPlayer(playerId: number): Player | null {
        return this.activePlayers.get(playerId) || null;
    }

    public getAllPlayers(): Player[] {
        return Array.from(this.activePlayers.values());
    }

    public getPlayersInScene(sceneId: string): Player[] {
        const playerIds = this.playersByScene.get(sceneId);
        if (!playerIds) return [];

        return Array.from(playerIds)
            .map(id => this.activePlayers.get(id))
            .filter(player => player !== undefined) as Player[];
    }

    public getPlayersInWorld(worldId: number): Player[] {
        // For now, all players are in the same world, but this can be filtered by world_id in the future
        return Array.from(this.activePlayers.values()).filter(player => player.world_id === worldId);
    }

    public getPlayersInRadius(centerPos: PlayerPosition, radius: number): Player[] {
        const playersInScene = this.getPlayersInScene(centerPos.sceneId);
        
        return playersInScene.filter(player => {
            const distance = this.calculateDistance(centerPos, player.position);
            return distance <= radius;
        });
    }

    // === Player Movement ===

    public async movePlayer(playerId: number, newPosition: PlayerPosition): Promise<boolean> {
        const player = this.activePlayers.get(playerId);
        if (!player) return false;

        const oldPosition = player.position;
        
        // Validate movement (basic bounds checking)
        if (!this.isValidPosition(newPosition)) {
            this.logger.warn(`Invalid position for player ${playerId}:`, newPosition);
            return false;
        }

        // Update player position
        player.position = { ...newPosition };
        
        // Update scene tracking if player changed scenes
        if (oldPosition.sceneId !== newPosition.sceneId) {
            this.updatePlayerSceneTracking(playerId, oldPosition.sceneId, newPosition.sceneId);
        }

        // Mark player as dirty for next sync
        this.dirtyPlayers.add(playerId);

        return true;
    }

    private updatePlayerSceneTracking(playerId: number, oldSceneId: string, newSceneId: string): void {
        // Remove from old scene
        const oldScenePlayers = this.playersByScene.get(oldSceneId);
        if (oldScenePlayers) {
            oldScenePlayers.delete(playerId);
            if (oldScenePlayers.size === 0) {
                this.playersByScene.delete(oldSceneId);
            }
        }

        // Add to new scene
        if (!this.playersByScene.has(newSceneId)) {
            this.playersByScene.set(newSceneId, new Set());
        }
        this.playersByScene.get(newSceneId)!.add(playerId);

        this.logger.debug(`Player ${playerId} moved from scene ${oldSceneId} to ${newSceneId}`);
    }

    // === Scene Management ===

    public loadScene(scene: Scene): void {
        this.activeScenes.set(scene.id, scene);
        this.logger.info(`Scene ${scene.id} loaded into world ${this.worldId}`);
    }

    public unloadScene(sceneId: string): void {
        // Move all players out of the scene first
        const playersInScene = this.getPlayersInScene(sceneId);
        for (const player of playersInScene) {
            // Move to default scene or handle appropriately
            this.movePlayerToDefaultScene(player.id);
        }

        this.activeScenes.delete(sceneId);
        this.playersByScene.delete(sceneId);
        this.logger.info(`Scene ${sceneId} unloaded from world ${this.worldId}`);
    }

    public getScene(sceneId: string): Scene | null {
        return this.activeScenes.get(sceneId) || null;
    }

    public getAllScenes(): Scene[] {
        return Array.from(this.activeScenes.values());
    }

    // === Entity Management ===

    public addEntity(entity: GameEntity): void {
        this.activeEntities.set(entity.id, entity);
        this.dirtyEntities.add(entity.id);
        this.logger.debug(`Entity ${entity.id} added to world ${this.worldId}`);
    }

    public removeEntity(entityId: string): void {
        this.activeEntities.delete(entityId);
        this.dirtyEntities.delete(entityId);
        this.logger.debug(`Entity ${entityId} removed from world ${this.worldId}`);
    }

    public getEntity(entityId: string): GameEntity | null {
        return this.activeEntities.get(entityId) || null;
    }

    public getEntitiesInScene(sceneId: string): GameEntity[] {
        return Array.from(this.activeEntities.values())
            .filter(entity => entity.sceneId === sceneId);
    }

    // === World Events ===

    public addWorldEvent(event: WorldEvent): void {
        this.activeWorldEvents.set(event.id, event);
        this.logger.info(`World event ${event.id} started in world ${this.worldId}`);
    }

    public removeWorldEvent(eventId: string): void {
        this.activeWorldEvents.delete(eventId);
        this.logger.info(`World event ${eventId} ended in world ${this.worldId}`);
    }

    public getWorldEvent(eventId: string): WorldEvent | null {
        return this.activeWorldEvents.get(eventId) || null;
    }

    public getAllWorldEvents(): WorldEvent[] {
        return Array.from(this.activeWorldEvents.values());
    }

    public async processWorldEvents(): Promise<void> {
        // Process all active world events
        for (const event of this.activeWorldEvents.values()) {
            await this.processWorldEvent(event);
        }
    }

    public async processSceneTransitions(): Promise<void> {
        // Process any pending scene transitions for players
        // This could handle loading/unloading scenes based on player presence
        for (const [sceneId, scene] of this.activeScenes) {
            const playersInScene = this.getPlayersInScene(sceneId);
            if (playersInScene.length === 0 && scene.metadata?.auto_unload) {
                this.unloadScene(sceneId);
            }
        }
    }

    private async processWorldEvent(event: WorldEvent): Promise<void> {
        // Process individual world event
        if (event.state === 'active') {
            // Check if event should complete
            if (this.shouldCompleteEvent(event)) {
                event.state = 'completed';
                event.end_time = new Date();
                this.logger.info(`World event ${event.id} completed`);
            }
        } else if (event.state === 'completed') {
            // Clean up completed events after some time
            const shouldCleanup = event.end_time && 
                (Date.now() - event.end_time.getTime()) > 60000; // 1 minute
            if (shouldCleanup) {
                this.removeWorldEvent(event.id);
            }
        }
    }

    private shouldCompleteEvent(event: WorldEvent): boolean {
        // Check completion conditions based on event type
        if (event.duration_seconds && event.start_time) {
            const elapsed = Date.now() - event.start_time.getTime();
            return elapsed >= (event.duration_seconds * 1000);
        }
        return false;
    }

    // === Dirty State Management ===

    public getDirtyPlayers(): Player[] {
        const dirtyPlayersList = Array.from(this.dirtyPlayers)
            .map(id => this.activePlayers.get(id))
            .filter(player => player !== undefined) as Player[];
        
        return dirtyPlayersList;
    }

    public getDirtyEntities(): GameEntity[] {
        const dirtyEntitiesList = Array.from(this.dirtyEntities)
            .map(id => this.activeEntities.get(id))
            .filter(entity => entity !== undefined) as GameEntity[];
        
        return dirtyEntitiesList;
    }

    public clearDirtyState(): void {
        this.dirtyPlayers.clear();
        this.dirtyEntities.clear();
    }

    // === Database Persistence ===

    public async persistDirtyPlayers(): Promise<void> {
        const dirtyPlayers = this.getDirtyPlayers();
        if (dirtyPlayers.length === 0) return;

        // Batch update positions for performance
        const positionUpdates = dirtyPlayers.map(player => ({
            playerId: player.id,
            position: player.position
        }));

        try {
            await this.playerRepository.batchUpdatePositions(positionUpdates);
            this.logger.debug(`Persisted ${dirtyPlayers.length} player positions`);
        } catch (error) {
            this.logger.error('Failed to persist player positions:', error);
        }
    }

    // === Utility Methods ===

    private calculateDistance(pos1: PlayerPosition, pos2: PlayerPosition): number {
        if (pos1.sceneId !== pos2.sceneId) return Infinity;
        
        const dx = pos1.x - pos2.x;
        const dy = pos1.y - pos2.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    private isValidPosition(position: PlayerPosition): boolean {
        // Basic validation - could be expanded with scene bounds checking
        return typeof position.x === 'number' && 
               typeof position.y === 'number' && 
               typeof position.sceneId === 'string' &&
               position.x >= 0 && 
               position.y >= 0;
    }

    private async movePlayerToDefaultScene(playerId: number): Promise<void> {
        const defaultPosition: PlayerPosition = {
            x: 640,
            y: 480,
            sceneId: 'starting_area'
        };
        
        await this.movePlayer(playerId, defaultPosition);
    }

    // === NPC Management ===

    public getNPC(npcId: string): any {
        // TODO: Implement NPC retrieval from NPCManager
        // This would typically delegate to NPCManager.getInstance().getNPC(npcId)
        return null;
    }

    // === Communication ===

    public async sendToPlayer(playerId: number, messageType: string, data?: any): Promise<boolean> {
        const player = this.activePlayers.get(playerId);
        if (!player) {
            this.logger.warn(`Cannot send message to player ${playerId}: player not found`);
            return false;
        }

        // In a real implementation, this would use WebSocket or other transport
        // For now, we'll log the message and assume it's sent
        this.logger.debug(`Sending ${messageType} message to player ${playerId}:`, data);
        
        // TODO: Implement actual network communication
        // This would typically involve:
        // - Getting player's socket connection
        // - Serializing the message
        // - Sending via WebSocket/TCP
        
        return true;
    }

    public async broadcastToWorld(messageType: string, data?: any, excludePlayerId?: number): Promise<number> {
        let sentCount = 0;
        
        for (const player of this.activePlayers.values()) {
            if (excludePlayerId && player.id === excludePlayerId) {
                continue;
            }
            
            const sent = await this.sendToPlayer(player.id, messageType, data);
            if (sent) {
                sentCount++;
            }
        }
        
        this.logger.debug(`Broadcast message to ${sentCount} players in world ${this.worldId}`);
        return sentCount;
    }

    public async broadcastToScene(sceneId: string, messageType: string, data?: any, excludePlayerId?: number): Promise<number> {
        const playersInScene = this.getPlayersInScene(sceneId);
        let sentCount = 0;
        
        for (const player of playersInScene) {
            if (excludePlayerId && player.id === excludePlayerId) {
                continue;
            }
            
            const sent = await this.sendToPlayer(player.id, messageType, data);
            if (sent) {
                sentCount++;
            }
        }
        
        this.logger.debug(`Broadcast message to ${sentCount} players in scene ${sceneId}`);
        return sentCount;
    }

    // === Cleanup ===

    public async cleanup(): Promise<void> {
        this.logger.info(`Cleaning up GameWorld ${this.worldId}`);
        
        // Persist any remaining dirty state
        await this.persistDirtyPlayers();
        
        // Set all players offline
        for (const player of this.activePlayers.values()) {
            await this.playerRepository.setPlayerOnlineStatus(player.id, false);
        }
        
        // Clear all state
        this.activePlayers.clear();
        this.activeScenes.clear();
        this.activeEntities.clear();
        this.activeWorldEvents.clear();
        this.playersByScene.clear();
        this.dirtyPlayers.clear();
        this.dirtyEntities.clear();
    }
}
import { WebSocket } from 'ws';
import { Logger } from '../utils/Logger';
import { GameWorld } from '../core/GameWorld';
import { PlayerRepository } from '../persistence/repositories/PlayerRepository';
import { Player, CreatePlayerData } from '../types/Player';
import { encodeMsg, makeEnv } from '../protocol/codec';
import { defaultScene } from '../config/Scenes';

/**
 * Player connection manager
 * Handles WebSocket connections, player authentication, and message routing
 */
export class PlayerConnectionManager {
    private logger: Logger;
    private gameWorld: GameWorld;
    private playerRepository: PlayerRepository;
    
    // Connection tracking
    private connections = new Map<number, PlayerConnection>();
    private connectionsBySocket = new Map<WebSocket, number>();
    
    // Rate limiting
    private readonly rateLimitMessages = 30;
    private readonly rateLimitWindowMs = 1000;

    constructor() {
        this.logger = Logger.getInstance();
        this.gameWorld = GameWorld.getInstance();
        this.playerRepository = new PlayerRepository();
    }

    /**
     * Create a new player connection
     */
    public async createPlayerConnection(ws: WebSocket, clientIP?: string): Promise<number> {
        try {
            // PLAYER FLOW STEP P2: Generate temporary player data for database
            // EXPECTED: Player spawns in default scene at center position
            const tempPlayerData: CreatePlayerData = {
                user_id: `temp_${Date.now()}_${Math.random()}`,
                username: `Player${Math.floor(Math.random() * 10000)}`,
                world_id: this.gameWorld.getWorldId(),
                position: { x: 640, y: 480, sceneId: defaultScene.id }
            };

            // PLAYER FLOW STEP P3: Create player record in database
            // EXPECTED: Player saved to players table with stats and inventory
            const player = await this.playerRepository.createPlayer(tempPlayerData);
            
            // PLAYER FLOW STEP P4: Create connection tracking object
            // EXPECTED: Links WebSocket to Player for message routing
            const connection: PlayerConnection = {
                playerId: player.id,
                websocket: ws,
                player: player,
                seq: 0,
                lastPingTime: Date.now(),
                messageCount: 0,
                lastRateLimitReset: Date.now(),
                clientIP: clientIP || 'unknown',
                connected: true,
                authenticated: false // Will be true after proper login flow
            };

            // PLAYER FLOW STEP P5: Store connection references for lookup
            // EXPECTED: Enables finding connection by playerId or WebSocket
            this.connections.set(player.id, connection);
            this.connectionsBySocket.set(ws, player.id);

            // PLAYER FLOW STEP P6: Add player to game world active players
            // EXPECTED: Player appears in gameWorld.getPlayersInScene() results
            await this.gameWorld.addPlayer(player);

            // PLAYER FLOW STEP P7: Send welcome message to trigger client setup
            // EXPECTED: Client receives Welcome message with playerId and tick
            await this.sendWelcomeMessage(connection);
            
            // PLAYER FLOW STEP P8: Send scene load data to client
            // EXPECTED: Client receives SceneLoad message with map information
            await this.sendSceneLoad(connection);

            // PLAYER FLOW STEP P9: Send full world snapshot with all entities
            // EXPECTED: Client receives SnapshotFull with players and NPCs (Step 21)
            await this.sendFullSnapshot(connection);

            this.logger.info(`Player ${player.id} (${player.username}) connected from ${clientIP}`);
            
            return player.id;

        } catch (error) {
            this.logger.error('Failed to create player connection:', error);
            throw error;
        }
    }

    /**
     * Remove a player connection
     */
    public async removePlayerConnection(playerId: number): Promise<void> {
        const connection = this.connections.get(playerId);
        if (!connection) return;

        try {
            // Remove from game world
            await this.gameWorld.removePlayer(playerId);

            // Clean up connection tracking
            this.connections.delete(playerId);
            this.connectionsBySocket.delete(connection.websocket);

            // Mark connection as disconnected
            connection.connected = false;

            this.logger.info(`Player ${playerId} (${connection.player.username}) disconnected`);

        } catch (error) {
            this.logger.error(`Failed to remove player connection ${playerId}:`, error);
        }
    }

    /**
     * Get player connection by ID
     */
    public getConnection(playerId: number): PlayerConnection | null {
        return this.connections.get(playerId) || null;
    }

    /**
     * Get player ID by WebSocket
     */
    public getPlayerIdBySocket(ws: WebSocket): number | null {
        return this.connectionsBySocket.get(ws) || null;
    }

    /**
     * Send message to a specific player
     */
    public sendToPlayer(playerId: number, messageType: string, data: any): boolean {
        const connection = this.connections.get(playerId);
        if (!connection || !connection.connected) {
            return false;
        }

        try {
            const message = this.createMessage(messageType, data, connection);
            connection.websocket.send(message);
            return true;
        } catch (error) {
            this.logger.error(`Failed to send message to player ${playerId}:`, error);
            return false;
        }
    }

    /**
     * Broadcast message to all connected players
     */
    public broadcastToAll(messageType: string, data: any): void {
        for (const connection of this.connections.values()) {
            if (connection.connected) {
                this.sendToPlayer(connection.playerId, messageType, data);
            }
        }
    }

    /**
     * Broadcast message to players in a specific scene
     */
    public broadcastToScene(sceneId: string, messageType: string, data: any): void {
        const playersInScene = this.gameWorld.getPlayersInScene(sceneId);
        
        for (const player of playersInScene) {
            this.sendToPlayer(player.id, messageType, data);
        }
    }

    /**
     * Broadcast message to multiple players
     */
    public broadcastToPlayers(playerIds: number[], messageType: string, data: any): void {
        for (const playerId of playerIds) {
            this.sendToPlayer(playerId, messageType, data);
        }
    }

    /**
     * Check if player is rate limited
     */
    public isRateLimited(playerId: number): boolean {
        const connection = this.connections.get(playerId);
        if (!connection) return true;

        const now = Date.now();
        
        // Reset rate limit window
        if (now - connection.lastRateLimitReset >= this.rateLimitWindowMs) {
            connection.messageCount = 0;
            connection.lastRateLimitReset = now;
        }

        // Increment message count
        connection.messageCount++;

        // Check if exceeded limit
        if (connection.messageCount > this.rateLimitMessages) {
            this.logger.warn(`Rate limit exceeded for player ${playerId}`);
            return true;
        }

        return false;
    }

    /**
     * Update player's last ping time
     */
    public updatePingTime(playerId: number): void {
        const connection = this.connections.get(playerId);
        if (connection) {
            connection.lastPingTime = Date.now();
        }
    }

    /**
     * Get all connected players
     */
    public getConnectedPlayers(): Player[] {
        return Array.from(this.connections.values())
            .filter(conn => conn.connected)
            .map(conn => conn.player);
    }

    /**
     * Get connection statistics
     */
    public getConnectionStats(): ConnectionStats {
        const totalConnections = this.connections.size;
        const activeConnections = Array.from(this.connections.values())
            .filter(conn => conn.connected).length;
        
        const now = Date.now();
        const pingThreshold = 30000; // 30 seconds
        const stalePings = Array.from(this.connections.values())
            .filter(conn => conn.connected && (now - conn.lastPingTime) > pingThreshold).length;

        return {
            totalConnections,
            activeConnections,
            stalePings,
            averagePing: this.calculateAveragePing()
        };
    }

    /**
     * Disconnect all players gracefully
     */
    public async disconnectAllPlayers(): Promise<void> {
        this.logger.info('Disconnecting all players...');
        
        const disconnectPromises = Array.from(this.connections.keys()).map(playerId =>
            this.removePlayerConnection(playerId)
        );

        await Promise.all(disconnectPromises);
        
        // Close all WebSocket connections
        for (const connection of this.connections.values()) {
            if (connection.websocket.readyState === WebSocket.OPEN) {
                connection.websocket.close(1001, 'Server shutting down');
            }
        }

        this.connections.clear();
        this.connectionsBySocket.clear();
        
        this.logger.info('All players disconnected');
    }

    /**
     * Clean up stale connections
     */
    public cleanupStaleConnections(): number {
        const now = Date.now();
        const timeout = 60000; // 60 seconds
        let cleaned = 0;

        for (const [playerId, connection] of this.connections.entries()) {
            if (!connection.connected || (now - connection.lastPingTime) > timeout) {
                this.removePlayerConnection(playerId);
                cleaned++;
            }
        }

        if (cleaned > 0) {
            this.logger.info(`Cleaned up ${cleaned} stale connections`);
        }

        return cleaned;
    }

    /**
     * Send welcome message to new connection
     */
    private async sendWelcomeMessage(connection: PlayerConnection): Promise<void> {
        // Send welcome message
        this.sendToPlayer(connection.playerId, 'Welcome', {
            you: connection.playerId,
            tick: this.gameWorld.getTick(),
            worldId: this.gameWorld.getWorldId()
        });
    }

    private async sendSceneLoad(connection: PlayerConnection): Promise<void> {
        // MAP FLOW STEP M1: Construct scene data from default config
        // EXPECTED: Scene data includes tileset and map paths for client rendering
        const sceneData = {
            id: defaultScene.id,
            name: defaultScene.name,
            tilemapData: null, // Client loads from path
            entities: [], // Entities sent in SnapshotFull
            connections: [],
            metadata: {
                mapPath: defaultScene.mapPath,
                tilesetPath: defaultScene.tilesetPath,
                tilesetName: defaultScene.tilesetName,
                groundLayerName: defaultScene.groundLayerName,
                music: defaultScene.music
            }
        };

        // MAP FLOW STEP M2: Send SceneLoad message to client
        // EXPECTED: Client receives map configuration and starts loading tilemap
        this.sendToPlayer(connection.playerId, 'SceneLoad', sceneData);
    }

    /**
     * Send full world snapshot to player
     */
    private async sendFullSnapshot(connection: PlayerConnection): Promise<void> {
        const allPlayers = this.gameWorld.getAllPlayers();
        const sceneId = connection.player.position.sceneId;
        
        // NPC FLOW STEP 18: Get NPCs for player's scene from GameWorld
        // EXPECTED: gameWorld.getEntitiesInScene() returns NPCs added in Step 15
        this.logger.info(`Sending full snapshot for scene ${sceneId}`);
        
        // Use the SceneRepository or EntityManager directly if needed, but GameWorld should have them
        // if EntityManager loaded them correctly.
        const entitiesInScene = this.gameWorld.getEntitiesInScene(sceneId);
        
        this.logger.info(`Found ${entitiesInScene.length} entities in scene ${sceneId}`);

        // NPC FLOW STEP 19: Build snapshot entities array
        // EXPECTED: Includes both players and NPCs for client to render
        const entities = [
            ...allPlayers.map(player => ({
                id: player.id,
                kind: 0, // Player
                x: player.position.x,
                y: player.position.y,
                dir: 0,
                hp: player.stats.hp,
                maxHp: player.stats.maxHp,
                name: player.username
            })),
            // NPC FLOW STEP 20: Map GameWorld entities to snapshot format
            // EXPECTED: Each NPC becomes an entity object with id, kind=1, position, model
            ...entitiesInScene.map(entity => ({
                id: entity.id,
                kind: 1, // NPC/Entity
                x: entity.position.x,
                y: entity.position.y,
                dir: entity.position.facing || 0,
                hp: 100,
                maxHp: 100,
                name: entity.name,
                model: entity.spriteKey,
                metadata: entity.metadata // Pass metadata to client
            }))
        ];

        // NPC FLOW STEP 21: Send SnapshotFull message to client
        // EXPECTED: Client receives entities array with NPCs included
        this.sendToPlayer(connection.playerId, 'SnapshotFull', {
            tick: this.gameWorld.getTick(),
            you: connection.playerId,
            entities
        });
    }

    /**
     * Create a properly formatted message
     */
    private createMessage(messageType: string, data: any, connection: PlayerConnection): Buffer | Uint8Array {
        // Map the messageType string to the protocol number using MessageTypes mappings if available,
        // or the temporary hardcoded map.
        const typeId = this.getMessageTypeNumber(messageType);
        
        // Use the shared codec to create a binary Envelope
        const env = makeEnv(typeId, data, ++connection.seq);
        
        // Encode to Uint8Array
        return encodeMsg(env);
    }

    /**
     * Get message type number from string
     */
    private getMessageTypeNumber(messageType: string): number {
        // TODO: Map message type strings to numbers from protocol
        // This is a temporary mapping
        const typeMap: Record<string, number> = {
            'Welcome': 101,
            'SnapshotFull': 102,
            'SnapshotDelta': 103,
            'Events': 104,
            'Chat': 105,
            'Error': 106,
            'Pong': 107,
            'SceneLoad': 124
        };

        return typeMap[messageType] || 999;
    }

    /**
     * Calculate average ping time
     */
    private calculateAveragePing(): number {
        const activePings = Array.from(this.connections.values())
            .filter(conn => conn.connected)
            .map(conn => Date.now() - conn.lastPingTime);

        if (activePings.length === 0) return 0;

        return activePings.reduce((sum, ping) => sum + ping, 0) / activePings.length;
    }
}

// === Type Definitions ===

export interface PlayerConnection {
    playerId: number;
    websocket: WebSocket;
    player: Player;
    seq: number;
    lastPingTime: number;
    messageCount: number;
    lastRateLimitReset: number;
    clientIP: string;
    connected: boolean;
    authenticated: boolean;
}

export interface ConnectionStats {
    totalConnections: number;
    activeConnections: number;
    stalePings: number;
    averagePing: number;
}
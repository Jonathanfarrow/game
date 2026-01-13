import { Logger } from '../utils/Logger';
import { GameWorld } from '../core/GameWorld';
import { PlayerConnectionManager } from './PlayerConnectionManager';
import { decodeMsg } from '../protocol/codec';
import { C, Envelope } from '../protocol/messages';

/**
 * Simplified Message handler for processing client messages
 * Routes messages to appropriate game systems
 */
export class MessageHandler {
    private logger: Logger;
    private gameWorld: GameWorld;
    private connectionManager: PlayerConnectionManager;
    
    // Message processing stats
    private messagesProcessed: number = 0;
    private messagesRejected: number = 0;
    private lastStatsLog: number = 0;

    constructor(gameWorld: GameWorld, connectionManager: PlayerConnectionManager) {
        this.logger = Logger.getInstance();
        this.gameWorld = gameWorld;
        this.connectionManager = connectionManager;
        this.lastStatsLog = Date.now();
    }

    /**
     * Handle incoming message from a player
     */
    public async handleMessage(playerId: number, data: Buffer | ArrayBuffer): Promise<void> {
        const connection = this.connectionManager.getConnection(playerId);
        if (!connection) {
            this.logger.warn(`Message from unknown player ${playerId}`);
            return;
        }

        try {
            // Decode message
            const env = decodeMsg(data);
            
            // this.logger.debug(`Received message type ${env.t} from player ${playerId}`);
            this.messagesProcessed++;
            
            await this.processMessage(playerId, env);

            // Log stats periodically
            if (Date.now() - this.lastStatsLog > 30000) { // Every 30 seconds
                this.logMessageStats();
            }

        } catch (error) {
            this.messagesRejected++;
            this.logger.error(`Error processing message from player ${playerId}:`, error);
        }
    }

    private async processMessage(playerId: number, env: Envelope<any>): Promise<void> {
        switch (env.t) {
            case C.MoveIntent:
                await this.handleMoveIntent(playerId, env.p);
                break;
            case C.Ping:
                this.handlePing(playerId, env.p);
                break;
            case C.Chat:
                this.handleChat(playerId, env.p);
                break;
            default:
                // this.logger.debug(`Unhandled message type: ${env.t}`);
                break;
        }
    }

    private async handleMoveIntent(playerId: number, payload: { x: number, y: number }): Promise<void> {
        const player = this.gameWorld.getPlayer(playerId);
        if (!player) return;

        // Update player position
        // We keep the same sceneId
        const newPos = {
            x: payload.x,
            y: payload.y,
            sceneId: player.position.sceneId,
            facing: player.position.facing
        };

        await this.gameWorld.movePlayer(playerId, newPos);
    }

    private handlePing(playerId: number, payload: { time: number }): void {
        this.connectionManager.sendToPlayer(playerId, 'Pong', {
            time: payload.time,
            rtt: 0 // Could calculate RTT if we tracked it
        });
    }
    
    private handleChat(playerId: number, payload: { channel: 0 | 1; msg: string }): void {
        const player = this.gameWorld.getPlayer(playerId);
        if (!player) return;

        // Broadcast chat to all players
        // In a real game, channel 0 might be global, 1 local/scene
        this.connectionManager.broadcastToAll('Chat', {
            fromName: player.username,
            msg: payload.msg,
            channel: payload.channel
        });
    }

    /**
     * Send error message to player
     */
    private sendError(playerId: number, code: number, message: string): void {
        this.connectionManager.sendToPlayer(playerId, 'Error', {
            code,
            message
        });
    }

    /**
     * Log message processing statistics
     */
    private logMessageStats(): void {
        this.logger.info('Message processing stats:', {
            processed: this.messagesProcessed,
            rejected: this.messagesRejected,
            rejectionRate: this.messagesRejected > 0 ? (this.messagesRejected / (this.messagesProcessed + this.messagesRejected) * 100) : 0
        });
        
        this.lastStatsLog = Date.now();
    }

    /**
     * Get message processing statistics
     */
    public getStats(): { processed: number; rejected: number; rejectionRate: number } {
        const total = this.messagesProcessed + this.messagesRejected;
        return {
            processed: this.messagesProcessed,
            rejected: this.messagesRejected,
            rejectionRate: total > 0 ? (this.messagesRejected / total) * 100 : 0
        };
    }
}

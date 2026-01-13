import express from 'express';
import cors from 'cors';
import { createServer, Server } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { Logger } from './utils/Logger';
import { DatabaseConnection } from './persistence/DatabaseConnection';
import { GameWorld } from './core/GameWorld';
import { EntityManager } from './core/EntityManager';
import { MessageHandler } from './network/MessageHandler';
import { PlayerConnectionManager } from './network/PlayerConnectionManager';
import { QuestEngine } from './quest/QuestEngine';
import { QuestTriggers } from './quest/QuestTriggers';
import { QuestProgressTracker } from './quest/QuestProgressTracker';
// Removed QuestNPCIntegration - now integrated into EnhancedNPC
// TODO: QuestAssignmentManager imports disabled until updated for new quest system  
// import { QuestAssignmentManagerServer } from './quest/QuestAssignmentManager';
// import { createQuestAssignmentRoutes } from './routes/QuestAssignmentRoutes';
import { createNPCRoutes } from './routes/NPCRoutes';
import { createSceneRoutes } from './routes/SceneRoutes';

/**
 * Main game server class
 * Orchestrates all game systems and manages the server lifecycle
 */
export class GameServer {
    private logger: Logger;
    private database: DatabaseConnection;
    private gameWorld: GameWorld;
    private entityManager: EntityManager;
    private messageHandler: MessageHandler;
    private connectionManager: PlayerConnectionManager;
    private wss?: WebSocketServer;
    
    // Express server for API endpoints
    private app: express.Application;
    private httpServer: Server;
    private apiPort: number;
    
    // Quest system components
    private questEngine: QuestEngine;
    private questTriggers: QuestTriggers;
    private questProgressTracker: QuestProgressTracker;
    // questNPCIntegration removed - now handled by EnhancedNPC components
    // TODO: QuestAssignmentManager disabled until updated for new quest system
    // private questAssignmentManager: QuestAssignmentManagerServer;

    // Server configuration
    private readonly port: number;
    private readonly tickRate: number = 15;
    private readonly tickMs: number;
    
    // Server state
    private isRunning: boolean = false;
    private gameTickTimer?: NodeJS.Timeout;
    private lastTickTime: number = 0;
    private totalTicks: number = 0;

    constructor(port: number = parseInt(process.env.PORT || '8080')) {
        this.port = port;
        this.apiPort = parseInt(process.env.API_PORT || '3001');
        this.tickMs = Math.floor(1000 / this.tickRate);
        
        // NPC FLOW STEP 3: Initialize core systems (singletons)
        // EXPECTED: Creates singleton instances but doesn't load NPCs yet
        this.logger = Logger.getInstance();
        this.database = DatabaseConnection.getInstance();
        console.log('Database initialized');
        this.gameWorld = GameWorld.getInstance();
        console.log('Game world initialized');
        // NPC FLOW STEP 4: Create EntityManager singleton
        // EXPECTED: EntityManager ready but no entities loaded yet
        this.entityManager = EntityManager.getInstance();
        console.log('Entity manager initialized');
        this.connectionManager = new PlayerConnectionManager();
        console.log('Connection manager initialized');
        this.messageHandler = new MessageHandler(this.gameWorld, this.connectionManager);
        console.log('Message handler initialized');
        
        // Initialize quest systems
        this.questEngine = QuestEngine.getInstance();
        console.log('Quest engine initialized');
        this.questTriggers = QuestTriggers.getInstance();
        console.log('Quest triggers initialized');
        this.questProgressTracker = QuestProgressTracker.getInstance();
        console.log('Quest progress tracker initialized');
        // questNPCIntegration removed - now handled by EnhancedNPC components
        // TODO: QuestAssignmentManager disabled until updated for new quest system
        // this.questAssignmentManager = new QuestAssignmentManagerServer();
        
        // Initialize Express app
        console.log('Initializing Express app');
        this.app = express();
        console.log('Express app initialized');
        this.setupExpressApp();
        console.log('Express app setup complete');
        this.httpServer = createServer(this.app);
        console.log('HTTP/API server initialized');
    }

    /**
     * Start the game server
     */
    public async start(): Promise<void> {
        try {
            this.logger.info(`Starting game server on port ${this.port}`);

            // Initialize database
            const dbHealth = await this.database.getHealthStatus();
            if (!dbHealth.healthy) {
                throw new Error('Database connection failed');
            }
            this.logger.info('Database connection established');

            // Initialize game systems
            await this.initializeGameSystems();
            console.log('Game systems initialized');
            // Initialize HTTP/API server
            await this.initializeHTTPServer();
            console.log('HTTP/API server initialized');
            // Initialize WebSocket server
            await this.initializeWebSocketServer();
            console.log('WebSocket server initialized');
            // Start game tick loop
            this.startGameTick();
            console.log('Game tick loop started');
            // Initialize cleanup handlers
            this.setupGracefulShutdown();

            this.isRunning = true;
            this.logger.info(`Game server started successfully on port ${this.port}`);

        } catch (error) {
            this.logger.error('Failed to start game server:', error);
            throw error;
        }
    }

    /**
     * Stop the game server gracefully
     */
    public async stop(): Promise<void> {
        if (!this.isRunning) return;

        this.logger.info('Shutting down game server...');
        this.isRunning = false;

        // Stop game tick
        if (this.gameTickTimer) {
            clearInterval(this.gameTickTimer);
            this.gameTickTimer = undefined;
        }

        // Disconnect all players
        await this.connectionManager.disconnectAllPlayers();

        // Close WebSocket server
        if (this.wss) {
            this.wss.close();
        }

        // Close HTTP server
        if (this.httpServer) {
            this.httpServer.close();
        }

        // Cleanup quest systems
        await this.questProgressTracker.shutdown();
        
        // Cleanup game systems
        await this.entityManager.cleanup();
        await this.gameWorld.cleanup();
        await this.database.close();

        this.logger.info('Game server shutdown complete');
    }

    /**
     * Setup Express application with middleware and routes
     */
    private setupExpressApp(): void {
        // Basic middleware
        this.app.use(express.json({ limit: '10mb' }));
        this.app.use(express.urlencoded({ extended: true }));
        this.app.use(cors({
            origin: process.env.CORS_ORIGIN || '*',
            methods: ['GET', 'POST', 'PUT', 'DELETE'],
            allowedHeaders: ['Content-Type', 'Authorization']
        }));
        // Health check endpoint
        this.app.get('/health', async (req: express.Request, res: express.Response) => {
            const health = await this.getHealthStatus();
            res.json(health);
        });
        console.log('Health check endpoint added');

        // API routes
        // TODO: Quest assignment routes disabled until QuestAssignmentManager is updated
        // this.app.use('/api/quests', createQuestAssignmentRoutes(this.questAssignmentManager));
       this.app.use('/api/npcs', createNPCRoutes());
       console.log('NPC routes added');
       this.app.use('/api/scenes', createSceneRoutes());
       console.log('Scene routes added');
        // Error handling middleware
        this.app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
            this.logger.error('API Error:', err);
            res.status(500).json({ error: 'Internal server error' });
        });
        console.log('Error handling middleware added');
        // 404 handler
      //  this.app.use('*', (req: express.Request, res: express.Response) => {
        //    res.status(404).json({ error: 'Endpoint not found' });
        //});
        console.log('404 handler added');
    }

    /**
     * Initialize HTTP server for API endpoints
     */
    private async initializeHTTPServer(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.httpServer.listen(this.apiPort, () => {
                this.logger.info(`API server listening on port ${this.apiPort}`);
                resolve();
            });

            this.httpServer.on('error', (error) => {
                this.logger.error('HTTP server error:', error);
                reject(error);
            });
        });
    }

    /**
     * Initialize WebSocket server and connection handling
     */
    private async initializeWebSocketServer(): Promise<void> {
        return new Promise((resolve, reject) => {
            this.wss = new WebSocketServer({ 
                port: this.port,
                perMessageDeflate: false, // Disable compression for lower latency
            });

            this.wss.on('listening', () => {
                this.logger.info(`WebSocket server listening on port ${this.port}`);
                resolve();
            });

            this.wss.on('error', (error) => {
                this.logger.error('WebSocket server error:', error);
                reject(error);
            });

            this.wss.on('connection', async (ws: WebSocket, request) => {
                try {
                    await this.handleNewConnection(ws, request);
                } catch (error) {
                    this.logger.error('Error handling new connection:', error);
                    ws.close(1011, 'Internal server error');
                }
            });
        });
    }

    /**
     * Handle new WebSocket connections
     */
    private async handleNewConnection(ws: WebSocket, request: any): Promise<void> {
        const clientIP = request.socket.remoteAddress;
        this.logger.info(`New connection from ${clientIP}`);

        // PLAYER FLOW STEP P1: Create player connection and database record
        // EXPECTED: Creates Player record in database and PlayerConnection object
        const playerId = await this.connectionManager.createPlayerConnection(ws, clientIP);
        
        // Set up message handling for this connection
        ws.on('message', async (data: Buffer | ArrayBuffer | Buffer[]) => {
            try {
                await this.messageHandler.handleMessage(playerId, data as any);
            } catch (error) {
                this.logger.error(`Message handling error for player ${playerId}:`, error);
            }
        });

        // Handle connection close
        ws.on('close', async () => {
            this.logger.info(`Player ${playerId} disconnected`);
            await this.connectionManager.removePlayerConnection(playerId);
        });

        // Handle connection errors
        ws.on('error', (error) => {
            this.logger.error(`WebSocket error for player ${playerId}:`, error);
        });
    }

    /**
     * Start the game tick loop
     */
    private startGameTick(): void {
        this.lastTickTime = Date.now();
        
        this.gameTickTimer = setInterval(async () => {
            try {
                await this.processTick();
            } catch (error) {
                this.logger.error('Error in game tick:', error);
            }
        }, this.tickMs);

        this.logger.info(`Game tick started at ${this.tickRate}Hz (${this.tickMs}ms)`);
    }

    /**
     * Initialize all game systems
     */
    private async initializeGameSystems(): Promise<void> {
        this.logger.info('Initializing game systems...');
        
        // NPC FLOW STEP 5: Initialize EntityManager with GameWorld
        // EXPECTED: Calls loadDefaultSceneEntities() to create hardcoded NPCs
        await this.entityManager.initialize(this.gameWorld);
        
        // NPC FLOW STEP 6: Load NPCs from database for default scene
        // EXPECTED: Queries database and adds entities to both EntityManager and GameWorld
        await this.entityManager.loadSceneEntities('default_scene');
        this.logger.info('Default scene entities loaded');
        
        // Initialize quest systems
        await this.questEngine.initialize(this.gameWorld);
        await this.questTriggers.initialize(this.gameWorld);
        await this.questProgressTracker.initialize(this.gameWorld);
        // questNPCIntegration.initialize removed - now handled by EnhancedNPC components
        // TODO: QuestAssignmentManager disabled until updated for new quest system
        // await this.questAssignmentManager.initialize(this.gameWorld);
        
        this.logger.info('Game systems initialized successfully');
    }

    /**
     * Process a single game tick
     */
    private async processTick(): Promise<void> {
        const tickStart = Date.now();
        const deltaTime = tickStart - this.lastTickTime;

        // Increment world tick
        this.gameWorld.incrementTick();
        this.totalTicks++;

        // Process entity updates
        await this.entityManager.processEntityUpdates();

        // Process game world updates
        await this.processWorldUpdates();

        // Process quest system updates
        await this.processQuestUpdates();

        // Send updates to clients
        await this.sendWorldUpdates();

        // Persist dirty state periodically
        if (this.totalTicks % (this.tickRate * 5) === 0) { // Every 5 seconds
            await this.persistGameState();
        }

        // Performance monitoring
        const tickDuration = Date.now() - tickStart;
        if (tickDuration > this.tickMs) {
            this.logger.warn(`Tick ${this.totalTicks} took ${tickDuration}ms (target: ${this.tickMs}ms)`);
        }

        this.lastTickTime = tickStart;

        // Log server statistics periodically
        if (this.totalTicks % (this.tickRate * 30) === 0) { // Every 30 seconds
            this.logServerStats();
        }
        
        // Performance warning if tick took too long
        const finalTickDuration = Date.now() - tickStart;
        if (finalTickDuration > this.tickMs * 0.8) {
            this.logger.warn('Slow game tick detected', {
                duration: finalTickDuration,
                targetMs: this.tickMs,
                tick: this.totalTicks
            });
        }
    }

    /**
     * Process quest system updates
     */
    private async processQuestUpdates(): Promise<void> {
        // Quest systems are event-driven, so no regular processing needed
        // They respond to player actions and world events
        
        // Periodic cleanup of expired quest instances
        if (this.totalTicks % (this.tickRate * 60) === 0) { // Every minute
            await this.cleanupExpiredQuests();
        }
    }
    
    /**
     * Process world updates (world events, etc.)
     */
    private async processWorldUpdates(): Promise<void> {
        // Process world events
        await this.gameWorld.processWorldEvents();
        
        // Update NPC behaviors
        await this.entityManager.updateNPCBehaviors();
        
        // Process scene transitions
        await this.gameWorld.processSceneTransitions();
    }
    
    /**
     * Cleanup expired quest instances
     */
    private async cleanupExpiredQuests(): Promise<void> {
        try {
            // This would be implemented in the quest repository
            // await this.questRepository.cleanupExpiredInstances();
        } catch (error) {
            this.logger.error('Error cleaning up expired quests:', error);
        }
    }

    /**
     * Send world updates to connected clients
     */
    private async sendWorldUpdates(): Promise<void> {
        // Get dirty players and entities
        const dirtyPlayers = this.gameWorld.getDirtyPlayers();
        const dirtyEntities = this.gameWorld.getDirtyEntities();

        if (dirtyPlayers.length === 0 && dirtyEntities.length === 0) {
            // Send minimal tick update to keep clients synchronized
            this.connectionManager.broadcastToAll('SnapshotDelta', {
                tick: this.gameWorld.getTick(),
                upd: []
            });
            return;
        }

        // Prepare delta updates
        const playerUpdates = dirtyPlayers.map(player => ({
            id: player.id,
            x: player.position.x,
            y: player.position.y,
            sceneId: player.position.sceneId,
            hp: player.stats.hp,
            level: player.stats.level
        }));

        const entityUpdates = dirtyEntities.map(entity => ({
            id: entity.id,
            x: entity.position.x,
            y: entity.position.y,
            state: entity.currentState
        }));

        // Send scene-specific updates for performance
        const updatesByScene = new Map<string, any>();
        
        for (const player of dirtyPlayers) {
            const sceneId = player.position.sceneId;
            if (!updatesByScene.has(sceneId)) {
                updatesByScene.set(sceneId, { players: [], entities: [] });
            }
            updatesByScene.get(sceneId).players.push({
                id: player.id,
                x: player.position.x,
                y: player.position.y
            });
        }

        for (const entity of dirtyEntities) {
            if (!updatesByScene.has(entity.sceneId)) {
                updatesByScene.set(entity.sceneId, { players: [], entities: [] });
            }
            updatesByScene.get(entity.sceneId).entities.push({
                id: entity.id,
                x: entity.position.x,
                y: entity.position.y,
                state: entity.currentState
            });
        }

        // Send updates to players in each scene
        for (const [sceneId, updates] of updatesByScene.entries()) {
            const playersInScene = this.gameWorld.getPlayersInScene(sceneId);
            const deltaMessage = {
                tick: this.gameWorld.getTick(),
                upd: [...updates.players, ...updates.entities]
            };

            for (const player of playersInScene) {
                this.connectionManager.sendToPlayer(player.id, 'SnapshotDelta', deltaMessage);
            }
        }

        // Clear dirty state
        this.gameWorld.clearDirtyState();
    }
    /**
     * Persist game state to database
     */
    private async persistGameState(): Promise<void> {
        try {
            await this.gameWorld.persistDirtyPlayers();
            this.logger.debug('Game state persisted successfully');
        } catch (error) {
            this.logger.error('Failed to persist game state:', error);
        }
    }

    /**
     * Log server performance statistics
     */
    private logServerStats(): void {
        const worldStats = this.gameWorld.getWorldStats();
        const connectionStats = this.connectionManager.getConnectionStats();
        
        this.logger.info('Server Stats:', {
            tick: worldStats.tick,
            activePlayers: worldStats.activePlayers,
            activeEntities: worldStats.activeEntities,
            connections: connectionStats.totalConnections,
            uptime: Math.floor((Date.now() - this.lastTickTime) / 1000)
        });
    }

    /**
     * Setup graceful shutdown handlers
     */
    private setupGracefulShutdown(): void {
        const shutdown = async (signal: string) => {
            this.logger.info(`Received ${signal}, shutting down gracefully...`);
            await this.stop();
            process.exit(0);
        };

        process.on('SIGINT', () => shutdown('SIGINT'));
        process.on('SIGTERM', () => shutdown('SIGTERM'));
        
        process.on('uncaughtException', (error) => {
            this.logger.error('Uncaught exception:', error);
            shutdown('uncaughtException');
        });

        process.on('unhandledRejection', (reason, promise) => {
            this.logger.error('Unhandled promise rejection:', { reason, promise });
            shutdown('unhandledRejection');
        });
    }

    /**
     * Get server health status
     */
    public async getHealthStatus(): Promise<{
        healthy: boolean,
        uptime: number,
        connections: number,
        tick: number,
        database: boolean
    }> {
        const dbHealth = await this.database.getHealthStatus();
        const worldStats = this.gameWorld.getWorldStats();
        const connectionStats = this.connectionManager.getConnectionStats();

        return {
            healthy: this.isRunning && dbHealth.healthy,
            uptime: Date.now() - this.lastTickTime,
            connections: connectionStats.totalConnections,
            tick: worldStats.tick,
            database: dbHealth.healthy
        };
    }
}

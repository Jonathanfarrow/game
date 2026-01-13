import { GameServer } from './GameServer';
import { Logger } from './utils/Logger';

/**
 * Main server entry point
 * Initializes and starts the game server
 */

async function main() {
    const logger = Logger.getInstance();
    
    try {
        logger.info('Initializing game server...');
        
        // NPC FLOW STEP 1: Create GameServer instance (sets up all managers)
        // EXPECTED: GameServer constructor initializes EntityManager, GameWorld, etc.
        const gameServer = new GameServer();
        console.log('Game server created');
        
        // NPC FLOW STEP 2: Start server (this calls initializeGameSystems)
        // EXPECTED: Calls EntityManager.initialize() and loads NPCs from config + database
        await gameServer.start();
        
        // Log successful startup
        const health = await gameServer.getHealthStatus();
        logger.info('Game server running:', {
            healthy: health.healthy,
            port: process.env.PORT || 8080,
            database: health.database ? 'connected' : 'disconnected',
            tick: health.tick
        });
        
    } catch (error) {
        logger.error('Failed to start game server:', error);
        process.exit(1);
    }
}

// Handle uncaught errors before server starts
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

// Start the server
main();

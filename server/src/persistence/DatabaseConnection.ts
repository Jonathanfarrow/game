import { Pool, PoolClient, QueryResult } from 'pg';
import { Logger } from '../utils/Logger';

/**
 * High-performance database connection manager
 * Handles connection pooling, transactions, and query optimization
 */
export class DatabaseConnection {
    private static instance: DatabaseConnection;
    private pool!: Pool;
    private logger: Logger;
    private isInitialized: boolean = false;

    private constructor() {
        this.logger = Logger.getInstance();
        this.initializePool();
    }

    public static getInstance(): DatabaseConnection {
        if (!DatabaseConnection.instance) {
            DatabaseConnection.instance = new DatabaseConnection();
        }
        return DatabaseConnection.instance;
    }

    
    private initializePool(): void {
        console.log(process.env.DATABASE_URL);

        const connectionConfig = {
            connectionString:'postgresql://neondb_owner:npg_ObrTj7tGe3Es@ep-calm-dew-a4065cgb-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require',
            max: 20,                    // Maximum pool size
            min: 5,                     // Minimum pool size
            idleTimeoutMillis: 30000,   // Close idle connections after 30s
            connectionTimeoutMillis: 2000,
            statement_timeout: 5000,    // 5 second query timeout
            query_timeout: 5000,
        };
        console.log(connectionConfig);

        this.pool = new Pool(connectionConfig);

        this.pool.on('connect', () => {
            this.logger.debug('New database client connected');
        });

        this.pool.on('error', (err: Error) => {
            this.logger.error('Database pool error:', err);
        });

        this.isInitialized = true;
        this.logger.info('Database connection pool initialized');
    }

    /**
     * Execute a single query
     */
    public async query<T extends Record<string, any> = any>(text: string, params?: any[]): Promise<QueryResult<T>> {
        if (!this.isInitialized) {
            throw new Error('Database not initialized');
        }

        const start = Date.now();
        try {
            const result = await this.pool.query<T>(text, params);
            const duration = Date.now() - start;
            
            if (duration > 1000) {
                this.logger.warn(`Slow query detected (${duration}ms):`, { query: text, params });
            }
            
            return result;
        } catch (error) {
            this.logger.error('Database query error:', { query: text, params, error });
            throw error;
        }
    }

    /**
     * Execute multiple queries in a transaction
     */
    public async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
        if (!this.isInitialized) {
            throw new Error('Database not initialized');
        }

        const client = await this.pool.connect();
        
        try {
            await client.query('BEGIN');
            const result = await callback(client);
            await client.query('COMMIT');
            return result;
        } catch (error) {
            await client.query('ROLLBACK');
            this.logger.error('Transaction failed:', error);
            throw error;
        } finally {
            client.release();
        }
    }

    /**
     * Get a database client for manual connection management
     */
    public async getClient(): Promise<PoolClient> {
        if (!this.isInitialized) {
            throw new Error('Database not initialized');
        }
        return this.pool.connect();
    }

    /**
     * Batch execute multiple queries for performance
     */
    public async batchQuery(queries: Array<{text: string, params?: any[]}>): Promise<QueryResult[]> {
        if (!this.isInitialized) {
            throw new Error('Database not initialized');
        }

        return this.transaction(async (client) => {
            const results: QueryResult[] = [];
            
            for (const query of queries) {
                const result = await client.query(query.text, query.params);
                results.push(result);
            }
            
            return results;
        });
    }

    /**
     * Get database health status
     */
    public async getHealthStatus(): Promise<{healthy: boolean, connections: number, waitingClients: number}> {
        try {
            await this.query('SELECT 1');
            return {
                healthy: true,
                connections: this.pool.totalCount,
                waitingClients: this.pool.waitingCount
            };
        } catch (error) {
            return {
                healthy: false,
                connections: this.pool.totalCount,
                waitingClients: this.pool.waitingCount
            };
        }
    }

    /**
     * Close all database connections
     */
    public async close(): Promise<void> {
        if (this.pool) {
            await this.pool.end();
            this.isInitialized = false;
            this.logger.info('Database connections closed');
        }
    }
}
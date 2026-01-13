import { DatabaseConnection } from '../DatabaseConnection';
import { QueryResult } from 'pg';
import { Logger } from '../../utils/Logger';

/**
 * Base repository class with common database operations
 * All repository classes should extend this for consistency
 */
export abstract class BaseRepository {
    protected db: DatabaseConnection;
    protected logger: Logger;
    protected tableName: string;

    constructor(tableName: string) {
        this.db = DatabaseConnection.getInstance();
        this.logger = Logger.getInstance();
        this.tableName = tableName;
    }

    /**
     * Build WHERE clause from conditions object
     */
    protected buildWhereClause(conditions: Record<string, any>): { whereClause: string, values: any[] } {
        const entries = Object.entries(conditions).filter(([_, value]) => value !== undefined);
        
        if (entries.length === 0) {
            return { whereClause: '', values: [] };
        }

        const conditions_parts = entries.map(([key, _], index) => `${key} = $${index + 1}`);
        const values = entries.map(([_, value]) => value);

        return {
            whereClause: `WHERE ${conditions_parts.join(' AND ')}`,
            values
        };
    }

    /**
     * Build SET clause for UPDATE queries
     */
    protected buildSetClause(data: Record<string, any>, startParamIndex: number = 1): { setClause: string, values: any[] } {
        const entries = Object.entries(data).filter(([_, value]) => value !== undefined);
        
        if (entries.length === 0) {
            throw new Error('No data provided for update');
        }

        const setParts = entries.map(([key, _], index) => `${key} = $${startParamIndex + index}`);
        const values = entries.map(([_, value]) => value);

        return {
            setClause: setParts.join(', '),
            values
        };
    }

    /**
     * Generic find by ID
     */
    protected async findById<T extends Record<string, any>>(id: string | number, idColumn: string = 'id'): Promise<T | null> {
        const query = `SELECT * FROM ${this.tableName} WHERE ${idColumn} = $1`;
        const result = await this.db.query<T>(query, [id]);
        return result.rows[0] || null;
    }

    /**
     * Generic find with conditions
     */
    protected async find<T extends Record<string, any>>(conditions: Record<string, any> = {}, orderBy?: string, limit?: number): Promise<T[]> {
        const { whereClause, values } = this.buildWhereClause(conditions);
        
        let query = `SELECT * FROM ${this.tableName} ${whereClause}`;
        
        if (orderBy) {
            query += ` ORDER BY ${orderBy}`;
        }
        
        if (limit) {
            query += ` LIMIT ${limit}`;
        }

        const result = await this.db.query<T>(query, values);
        return result.rows;
    }

    /**
     * Generic count with conditions
     */
    protected async count(conditions: Record<string, any> = {}): Promise<number> {
        const { whereClause, values } = this.buildWhereClause(conditions);
        const query = `SELECT COUNT(*) FROM ${this.tableName} ${whereClause}`;
        
        const result = await this.db.query<{count: string}>(query, values);
        return parseInt(result.rows[0].count);
    }

    /**
     * Generic delete with conditions
     */
    protected async delete(conditions: Record<string, any>): Promise<number> {
        const { whereClause, values } = this.buildWhereClause(conditions);
        
        if (!whereClause) {
            throw new Error('Delete requires conditions to prevent accidental full table deletion');
        }

        const query = `DELETE FROM ${this.tableName} ${whereClause}`;
        const result = await this.db.query(query, values);
        return result.rowCount || 0;
    }

    /**
     * Generic exists check
     */
    protected async exists(conditions: Record<string, any>): Promise<boolean> {
        const count = await this.count(conditions);
        return count > 0;
    }

    /**
     * Serialize JSON fields for database storage
     */
    protected serializeJson(data: any): string {
        return JSON.stringify(data);
    }

    /**
     * Deserialize JSON fields from database
     */
    protected deserializeJson<T>(data: string | any): T {
        if (typeof data === 'string') {
            return JSON.parse(data) as T;
        }
        return data as T;
    }

    /**
     * Handle timestamp fields
     */
    protected formatTimestamp(date: Date): string {
        return date.toISOString();
    }

    /**
     * Validate required fields
     */
    protected validateRequiredFields(data: Record<string, any>, requiredFields: string[]): void {
        const missingFields = requiredFields.filter(field => 
            data[field] === undefined || data[field] === null
        );

        if (missingFields.length > 0) {
            throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
        }
    }

    /**
     * Execute raw query with logging
     */
    protected async executeQuery<T extends Record<string, any>>(query: string, params?: any[]): Promise<QueryResult<T>> {
        this.logger.debug(`Executing query on ${this.tableName}:`, { query, params });
        return this.db.query<T>(query, params);
    }
}
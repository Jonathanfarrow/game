import { BaseRepository } from './BaseRepository';
import { GameEntity, CreateEntityData } from '../../types/GameEntity';

/**
 * Entity data access layer
 * Handles all entity-related database operations
 */
export class EntityRepository extends BaseRepository {
    constructor() {
        super('npcs'); // Base table, though we might use multiple tables
    }

    /**
     * Create a new entity
     */
    public async createEntity(entity: GameEntity): Promise<GameEntity> {
        this.validateRequiredFields(entity, ['id', 'type', 'name', 'sceneId']);

        const query = `
            INSERT INTO npcs (id, scene_id, name, npc_type, position, appearance, behavior_data, current_state)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *`;

        const values = [
            entity.id,
            entity.sceneId,
            entity.name,
            entity.type,
            this.serializeJson(entity.position),
            this.serializeJson(entity.appearance || {}),
            this.serializeJson(entity.metadata || {}),
            this.serializeJson(entity.currentState || {})
        ];

        const result = await this.executeQuery<any>(query, values);
        return this.deserializeEntity(result.rows[0]);
    }

    /**
     * Get entity by ID
     */
    public async getEntityById(entityId: string): Promise<GameEntity | null> {
        const entity = await this.findById<any>(entityId);
        return entity ? this.deserializeEntity(entity) : null;
    }

    /**
     * Get all entities in a scene
     */
    public async getEntitiesByScene(sceneId: string): Promise<GameEntity[]> {
        const entities = await this.find<any>({ scene_id: sceneId, active: true });
        return entities.map(entity => this.deserializeEntity(entity));
    }

    /**
     * Get entities by type
     */
    public async getEntitiesByType(entityType: string): Promise<GameEntity[]> {
        const entities = await this.find<any>({ npc_type: entityType, active: true });
        return entities.map(entity => this.deserializeEntity(entity));
    }

    /**
     * Update entity
     */
    public async updateEntity(entityId: string, updates: Partial<GameEntity>): Promise<GameEntity | null> {
        const updateData: Record<string, any> = {
            updated_at: new Date()
        };

        if (updates.position) {
            updateData.position = this.serializeJson(updates.position);
        }

        if (updates.currentState) {
            updateData.current_state = this.serializeJson(updates.currentState);
        }

        if (updates.appearance) {
            updateData.appearance = this.serializeJson(updates.appearance);
        }

        if (updates.metadata) {
            updateData.behavior_data = this.serializeJson(updates.metadata);
        }

        if (updates.active !== undefined) {
            updateData.active = updates.active;
        }

        const { setClause, values } = this.buildSetClause(updateData);
        
        const query = `
            UPDATE ${this.tableName} 
            SET ${setClause}
            WHERE id = $${values.length + 1}
            RETURNING *`;

        const result = await this.executeQuery<any>(query, [...values, entityId]);
        return result.rows[0] ? this.deserializeEntity(result.rows[0]) : null;
    }

    /**
     * Batch update entities for performance
     */
    public async batchUpdateEntities(entities: GameEntity[]): Promise<void> {
        if (entities.length === 0) return;

        // Use transaction for batch updates
        await this.db.transaction(async (client) => {
            for (const entity of entities) {
                const query = `
                    UPDATE ${this.tableName} 
                    SET position = $1, current_state = $2, updated_at = NOW()
                    WHERE id = $3`;
                
                await client.query(query, [
                    this.serializeJson(entity.position),
                    this.serializeJson(entity.currentState),
                    entity.id
                ]);
            }
        });
    }

    /**
     * Delete entity
     */
    public async deleteEntity(entityId: string): Promise<boolean> {
        const deletedCount = await this.delete({ id: entityId });
        return deletedCount > 0;
    }

    /**
     * Get entities in radius around a point
     */
    public async getEntitiesInRadius(
        sceneId: string, 
        centerX: number, 
        centerY: number, 
        radius: number
    ): Promise<GameEntity[]> {
        const query = `
            SELECT * FROM ${this.tableName}
            WHERE scene_id = $1 
            AND active = true
            AND SQRT(POWER((position->>'x')::float - $2, 2) + POWER((position->>'y')::float - $3, 2)) <= $4`;

        const result = await this.executeQuery<any>(query, [sceneId, centerX, centerY, radius]);
        return result.rows.map(entity => this.deserializeEntity(entity));
    }

    /**
     * Get active entities count by scene
     */
    public async getActiveEntitiesCountByScene(): Promise<Record<string, number>> {
        const query = `
            SELECT scene_id, COUNT(*) as count
            FROM ${this.tableName}
            WHERE active = true
            GROUP BY scene_id`;

        const result = await this.executeQuery<{scene_id: string, count: string}>(query);
        
        const counts: Record<string, number> = {};
        for (const row of result.rows) {
            counts[row.scene_id] = parseInt(row.count);
        }
        
        return counts;
    }

    /**
     * Clean up inactive entities
     */
    public async cleanupInactiveEntities(inactiveThresholdHours: number = 24): Promise<number> {
        const query = `
            DELETE FROM ${this.tableName}
            WHERE active = false 
            AND updated_at < NOW() - INTERVAL '${inactiveThresholdHours} hours'
            AND NOT persistent`;

        const result = await this.executeQuery(query);
        return result.rowCount || 0;
    }

    /**
     * Deserialize entity from database format
     */
    private deserializeEntity(dbEntity: any): GameEntity {
        return {
            id: dbEntity.id,
            type: dbEntity.npc_type,
            name: dbEntity.name,
            sceneId: dbEntity.scene_id,
            position: this.deserializeJson(dbEntity.position),
            appearance: this.deserializeJson(dbEntity.appearance),
            active: dbEntity.active,
            persistent: true, // Assume all DB entities are persistent
            metadata: this.deserializeJson(dbEntity.behavior_data),
            currentState: this.deserializeJson(dbEntity.current_state),
            created_at: dbEntity.created_at,
            updated_at: dbEntity.updated_at,
            interactions: [] // Would be loaded from separate table if needed
        };
    }
}
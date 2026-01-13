import { BaseRepository } from './BaseRepository';
import { Player, PlayerState, CreatePlayerData, PlayerPosition } from '../../types/Player';

/**
 * Player data access layer
 * Handles all player-related database operations
 */
export class PlayerRepository extends BaseRepository {
    constructor() {
        super('players');
    }

    /**
     * Create a new player
     */
    public async createPlayer(playerData: CreatePlayerData): Promise<Player> {
        this.validateRequiredFields(playerData, ['user_id', 'username', 'world_id']);

        const query = `
            INSERT INTO players (user_id, username, world_id, position, stats, appearance, flags, variables)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *`;

        const values = [
            playerData.user_id,
            playerData.username,
            playerData.world_id,
            this.serializeJson(playerData.position || { x: 0, y: 0, sceneId: 'starting_area' }),
            this.serializeJson(playerData.stats || { level: 1, xp: 0, hp: 100, maxHp: 100, attack: 10, defense: 5, speed: 100 }),
            this.serializeJson(playerData.appearance || { body: 0, hair: 0, hairColor: 0, skin: 0 }),
            this.serializeJson(playerData.flags || []),
            this.serializeJson(playerData.variables || {})
        ];

        const result = await this.executeQuery<Player>(query, values);
        return this.deserializePlayer(result.rows[0]);
    }

    /**
     * Get player by ID
     */
    public async getPlayerById(playerId: number): Promise<Player | null> {
        const player = await this.findById<Player>(playerId);
        return player ? this.deserializePlayer(player) : null;
    }

    /**
     * Get player by user ID
     */
    public async getPlayerByUserId(userId: string): Promise<Player | null> {
        const query = `SELECT * FROM ${this.tableName} WHERE user_id = $1`;
        const result = await this.executeQuery<Player>(query, [userId]);
        return result.rows[0] ? this.deserializePlayer(result.rows[0]) : null;
    }

    /**
     * Update player state
     */
    public async updatePlayerState(playerId: number, state: Partial<PlayerState>): Promise<Player | null> {
        const updateData: Record<string, any> = {
            last_active: new Date()
        };

        if (state.position) {
            updateData.position = this.serializeJson(state.position);
        }

        if (state.stats) {
            updateData.stats = this.serializeJson(state.stats);
        }

        if (state.inventory) {
            updateData.inventory = this.serializeJson(state.inventory);
        }

        if (state.flags) {
            updateData.flags = this.serializeJson(state.flags);
        }

        if (state.variables) {
            updateData.variables = this.serializeJson(state.variables);
        }

        if (state.reputation) {
            updateData.reputation = this.serializeJson(state.reputation);
        }

        const { setClause, values } = this.buildSetClause(updateData);
        
        const query = `
            UPDATE ${this.tableName} 
            SET ${setClause}
            WHERE id = $${values.length + 1}
            RETURNING *`;

        const result = await this.executeQuery<Player>(query, [...values, playerId]);
        return result.rows[0] ? this.deserializePlayer(result.rows[0]) : null;
    }

    /**
     * Set player online/offline status
     */
    public async setPlayerOnlineStatus(playerId: number, online: boolean): Promise<void> {
        const query = `
            UPDATE ${this.tableName} 
            SET online = $1, last_active = NOW()
            WHERE id = $2`;
        
        await this.executeQuery(query, [online, playerId]);
    }

    /**
     * Get all online players in a world
     */
    public async getOnlinePlayersInWorld(worldId: number): Promise<Player[]> {
        const query = `
            SELECT * FROM ${this.tableName} 
            WHERE world_id = $1 AND online = true
            ORDER BY last_active DESC`;
        
        const result = await this.executeQuery<Player>(query, [worldId]);
        return result.rows.map(player => this.deserializePlayer(player));
    }

    /**
     * Get players in a specific scene
     */
    public async getPlayersInScene(sceneId: string): Promise<Player[]> {
        const query = `
            SELECT * FROM ${this.tableName} 
            WHERE position->>'sceneId' = $1 AND online = true`;
        
        const result = await this.executeQuery<Player>(query, [sceneId]);
        return result.rows.map(player => this.deserializePlayer(player));
    }

    /**
     * Batch update player positions for performance
     */
    public async batchUpdatePositions(updates: Array<{playerId: number, position: PlayerPosition}>): Promise<void> {
        if (updates.length === 0) return;

        const query = `
            UPDATE ${this.tableName} 
            SET position = data.position::jsonb, last_active = NOW()
            FROM (VALUES ${updates.map((_, i) => `($${i*2+1}, $${i*2+2})`).join(', ')}) 
            AS data(id, position) 
            WHERE players.id = data.id::integer`;

        const values = updates.flatMap(u => [u.playerId, this.serializeJson(u.position)]);
        await this.executeQuery(query, values);
    }

    /**
     * Get player statistics for a world
     */
    public async getWorldPlayerStats(worldId: number): Promise<{total: number, online: number, active_today: number}> {
        const query = `
            SELECT 
                COUNT(*) as total,
                COUNT(*) FILTER (WHERE online = true) as online,
                COUNT(*) FILTER (WHERE last_active > NOW() - INTERVAL '1 day') as active_today
            FROM ${this.tableName}
            WHERE world_id = $1`;
        
        const result = await this.executeQuery<{total: string, online: string, active_today: string}>(query, [worldId]);
        const stats = result.rows[0];
        
        return {
            total: parseInt(stats.total),
            online: parseInt(stats.online),
            active_today: parseInt(stats.active_today)
        };
    }

    /**
     * Clean up inactive players (mark offline)
     */
    public async cleanupInactivePlayers(inactiveThresholdMinutes: number = 30): Promise<number> {
        const query = `
            UPDATE ${this.tableName} 
            SET online = false
            WHERE online = true 
            AND last_active < NOW() - INTERVAL '${inactiveThresholdMinutes} minutes'`;
        
        const result = await this.executeQuery(query);
        return result.rowCount || 0;
    }

    /**
     * Deserialize player data from database format
     */
    private deserializePlayer(dbPlayer: any): Player {
        return {
            ...dbPlayer,
            position: this.deserializeJson(dbPlayer.position),
            stats: this.deserializeJson(dbPlayer.stats),
            inventory: this.deserializeJson(dbPlayer.inventory),
            appearance: this.deserializeJson(dbPlayer.appearance),
            flags: this.deserializeJson(dbPlayer.flags),
            variables: this.deserializeJson(dbPlayer.variables),
            reputation: this.deserializeJson(dbPlayer.reputation)
        };
    }
}
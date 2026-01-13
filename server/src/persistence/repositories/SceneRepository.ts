import { BaseRepository } from './BaseRepository';
import { Scene } from '../../types/Scene';

/**
 * Scene data access layer
 */
export class SceneRepository extends BaseRepository {
    constructor() {
        super('scenes');
    }

    /**
     * Get scene by ID
     */
    public async getSceneById(sceneId: string): Promise<Scene | null> {
        const scene = await this.findById<any>(sceneId);
        return scene ? this.deserializeScene(scene) : null;
    }

    /**
     * Create a new scene
     */
    public async createScene(scene: any): Promise<Scene> {
        const query = `
            INSERT INTO scenes (id, name, description, type, world_id, bounds, metadata)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *`;

        const values = [
            scene.id,
            scene.name,
            scene.description || '',
            scene.type || 'outdoor',
            scene.world_id || 1,
            this.serializeJson(scene.bounds || {}),
            this.serializeJson(scene.metadata || {})
        ];

        const result = await this.executeQuery<any>(query, values);
        return this.deserializeScene(result.rows[0]);
    }

    /**
     * Ensure a scene exists
     */
    public async ensureSceneExists(sceneId: string, name: string): Promise<void> {
        const scene = await this.getSceneById(sceneId);
        if (!scene) {
            await this.createScene({
                id: sceneId,
                name: name,
                type: 'outdoor',
                world_id: 1
            });
        }
    }

    private deserializeScene(dbScene: any): Scene {
        return {
            id: dbScene.id,
            name: dbScene.name,
            description: dbScene.description,
            type: dbScene.type,
            worldId: dbScene.world_id,
            bounds: this.deserializeJson(dbScene.bounds),
            metadata: this.deserializeJson(dbScene.metadata),
            created_at: dbScene.created_at,
            updated_at: dbScene.updated_at
        };
    }
}







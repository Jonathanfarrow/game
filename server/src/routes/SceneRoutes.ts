import express, { Request, Response } from 'express';

/**
 * API routes for scene management and property editing
 */
export class SceneRoutes {
    private router = express.Router();

    constructor() {
        this.setupRoutes();
    }

    private setupRoutes(): void {
        // Get all scenes
        this.router.get('/', this.getAllScenes.bind(this));
        
        // Get specific scene data
        this.router.get('/:sceneId', this.getScene.bind(this));
        
        // Update scene properties
        this.router.put('/:sceneId', this.updateScene.bind(this));
        
        // Scene transitions
        this.router.get('/:sceneId/transitions', this.getSceneTransitions.bind(this));
        this.router.post('/:sceneId/transitions', this.createTransition.bind(this));
        this.router.put('/:sceneId/transitions/:transitionId', this.updateTransition.bind(this));
        this.router.delete('/:sceneId/transitions/:transitionId', this.deleteTransition.bind(this));
        
        // World events
        this.router.get('/:sceneId/world-events', this.getSceneWorldEvents.bind(this));
        this.router.post('/:sceneId/world-events', this.createWorldEvent.bind(this));
        this.router.put('/:sceneId/world-events/:eventId', this.updateWorldEvent.bind(this));
        this.router.delete('/:sceneId/world-events/:eventId', this.deleteWorldEvent.bind(this));
        
        // Scene settings
        this.router.get('/:sceneId/settings', this.getSceneSettings.bind(this));
        this.router.put('/:sceneId/settings', this.updateSceneSettings.bind(this));
    }

    private async getAllScenes(req: Request, res: Response): Promise<void> {
        try {
            // Mock scene data - in real implementation, load from scene files
            const scenes = [
                {
                    id: 'village_square',
                    name: 'Village Square',
                    description: 'The bustling heart of the village',
                    size: { width: 800, height: 600 }
                },
                {
                    id: 'forest_clearing',
                    name: 'Forest Clearing',
                    description: 'A peaceful clearing surrounded by ancient trees',
                    size: { width: 1200, height: 800 }
                },
                {
                    id: 'tavern_interior',
                    name: 'The Prancing Pony',
                    description: 'A warm tavern with a cozy atmosphere',
                    size: { width: 400, height: 300 }
                }
            ];

            res.json(scenes);
        } catch (error) {
            console.error('Error getting scenes:', error);
            res.status(500).json({ error: 'Failed to get scenes' });
        }
    }

    private async getScene(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            // Mock scene data - in real implementation, load from scene file
            const scene = {
                id: sceneId,
                name: this.getSceneName(sceneId),
                description: this.getSceneDescription(sceneId),
                tilemap: {
                    file: `maps/${sceneId}.json`,
                    width: 800,
                    height: 600
                },
                settings: {
                    backgroundMusic: 'village_theme',
                    weather: 'clear',
                    enablePVP: false,
                    safeZone: true,
                    spawnPoint: { x: 400, y: 300 }
                },
                transitions: this.getSceneTransitionsData(sceneId),
                worldEvents: this.getSceneWorldEventsData(sceneId)
            };

            res.json(scene);
        } catch (error) {
            console.error('Error getting scene:', error);
            res.status(500).json({ error: 'Failed to get scene' });
        }
    }

    private async updateScene(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;
            const sceneData = req.body;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            // In a real implementation, save scene data to file
            console.log(`Updating scene ${sceneId}:`, sceneData);

            res.json({ 
                success: true, 
                message: 'Scene updated successfully',
                sceneId 
            });
        } catch (error) {
            console.error('Error updating scene:', error);
            res.status(500).json({ error: 'Failed to update scene' });
        }
    }

    private async getSceneTransitions(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            const transitions = this.getSceneTransitionsData(sceneId);
            res.json(transitions);
        } catch (error) {
            console.error('Error getting scene transitions:', error);
            res.status(500).json({ error: 'Failed to get scene transitions' });
        }
    }

    private async createTransition(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;
            const transitionData = req.body;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            // Validate transition data
            const requiredFields = ['targetScene', 'triggerArea', 'spawnPoint'];
            for (const field of requiredFields) {
                if (!transitionData[field]) {
                    res.status(400).json({ error: `${field} is required` });
                    return;
                }
            }

            const transition = {
                id: this.generateId(),
                sourceScene: sceneId,
                ...transitionData,
                createdAt: new Date().toISOString()
            };

            // In a real implementation, save to scene file
            console.log('Creating transition:', transition);

            res.json(transition);
        } catch (error) {
            console.error('Error creating transition:', error);
            res.status(500).json({ error: 'Failed to create transition' });
        }
    }

    private async updateTransition(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId, transitionId } = req.params;
            const transitionData = req.body;

            if (!sceneId || !transitionId) {
                res.status(400).json({ error: 'Scene ID and transition ID are required' });
                return;
            }

            // In a real implementation, update transition in scene file
            console.log(`Updating transition ${transitionId} in scene ${sceneId}:`, transitionData);

            res.json({ 
                success: true, 
                message: 'Transition updated successfully',
                transitionId 
            });
        } catch (error) {
            console.error('Error updating transition:', error);
            res.status(500).json({ error: 'Failed to update transition' });
        }
    }

    private async deleteTransition(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId, transitionId } = req.params;

            if (!sceneId || !transitionId) {
                res.status(400).json({ error: 'Scene ID and transition ID are required' });
                return;
            }

            // In a real implementation, remove transition from scene file
            console.log(`Deleting transition ${transitionId} from scene ${sceneId}`);

            res.json({ 
                success: true, 
                message: 'Transition deleted successfully' 
            });
        } catch (error) {
            console.error('Error deleting transition:', error);
            res.status(500).json({ error: 'Failed to delete transition' });
        }
    }

    private async getSceneWorldEvents(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            const worldEvents = this.getSceneWorldEventsData(sceneId);
            res.json(worldEvents);
        } catch (error) {
            console.error('Error getting world events:', error);
            res.status(500).json({ error: 'Failed to get world events' });
        }
    }

    private async createWorldEvent(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;
            const eventData = req.body;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            // Validate event data
            const requiredFields = ['name', 'type', 'probability'];
            for (const field of requiredFields) {
                if (eventData[field] === undefined) {
                    res.status(400).json({ error: `${field} is required` });
                    return;
                }
            }

            const worldEvent = {
                id: this.generateId(),
                sceneId,
                ...eventData,
                createdAt: new Date().toISOString()
            };

            // In a real implementation, save to world event file
            console.log('Creating world event:', worldEvent);

            res.json(worldEvent);
        } catch (error) {
            console.error('Error creating world event:', error);
            res.status(500).json({ error: 'Failed to create world event' });
        }
    }

    private async updateWorldEvent(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId, eventId } = req.params;
            const eventData = req.body;

            if (!sceneId || !eventId) {
                res.status(400).json({ error: 'Scene ID and event ID are required' });
                return;
            }

            // In a real implementation, update world event in file
            console.log(`Updating world event ${eventId} in scene ${sceneId}:`, eventData);

            res.json({ 
                success: true, 
                message: 'World event updated successfully',
                eventId 
            });
        } catch (error) {
            console.error('Error updating world event:', error);
            res.status(500).json({ error: 'Failed to update world event' });
        }
    }

    private async deleteWorldEvent(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId, eventId } = req.params;

            if (!sceneId || !eventId) {
                res.status(400).json({ error: 'Scene ID and event ID are required' });
                return;
            }

            // In a real implementation, remove world event from file
            console.log(`Deleting world event ${eventId} from scene ${sceneId}`);

            res.json({ 
                success: true, 
                message: 'World event deleted successfully' 
            });
        } catch (error) {
            console.error('Error deleting world event:', error);
            res.status(500).json({ error: 'Failed to delete world event' });
        }
    }

    private async getSceneSettings(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            const settings = {
                backgroundMusic: 'village_theme',
                weather: 'clear',
                enablePVP: false,
                safeZone: true,
                spawnPoint: { x: 400, y: 300 },
                ambientSound: 'nature',
                lightingMode: 'day'
            };

            res.json(settings);
        } catch (error) {
            console.error('Error getting scene settings:', error);
            res.status(500).json({ error: 'Failed to get scene settings' });
        }
    }

    private async updateSceneSettings(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.params;
            const settings = req.body;

            if (!sceneId) {
                res.status(400).json({ error: 'Scene ID is required' });
                return;
            }

            // In a real implementation, save settings to scene file
            console.log(`Updating settings for scene ${sceneId}:`, settings);

            res.json({ 
                success: true, 
                message: 'Scene settings updated successfully' 
            });
        } catch (error) {
            console.error('Error updating scene settings:', error);
            res.status(500).json({ error: 'Failed to update scene settings' });
        }
    }

    // === Helper Methods ===

    private getSceneName(sceneId: string): string {
        const names: { [key: string]: string } = {
            'village_square': 'Village Square',
            'forest_clearing': 'Forest Clearing',
            'tavern_interior': 'The Prancing Pony',
            'dungeon_entrance': 'Dungeon Entrance'
        };
        return names[sceneId] || `Scene ${sceneId}`;
    }

    private getSceneDescription(sceneId: string): string {
        const descriptions: { [key: string]: string } = {
            'village_square': 'The bustling heart of the village where merchants and travelers gather',
            'forest_clearing': 'A peaceful clearing surrounded by ancient trees',
            'tavern_interior': 'A warm tavern with a cozy atmosphere',
            'dungeon_entrance': 'Dark entrance to mysterious underground chambers'
        };
        return descriptions[sceneId] || `Description for ${sceneId}`;
    }

    private getSceneTransitionsData(sceneId: string): any[] {
        // Mock transition data
        const transitions: { [key: string]: any[] } = {
            'village_square': [
                {
                    id: 'to_forest',
                    targetScene: 'forest_clearing',
                    triggerArea: { x: 50, y: 300, width: 64, height: 64 },
                    spawnPoint: { x: 750, y: 300 },
                    requirements: { minLevel: 1 },
                    effects: []
                },
                {
                    id: 'to_tavern',
                    targetScene: 'tavern_interior',
                    triggerArea: { x: 400, y: 100, width: 80, height: 32 },
                    spawnPoint: { x: 200, y: 250 },
                    requirements: {},
                    effects: []
                }
            ],
            'forest_clearing': [
                {
                    id: 'to_village',
                    targetScene: 'village_square',
                    triggerArea: { x: 750, y: 300, width: 64, height: 64 },
                    spawnPoint: { x: 50, y: 300 },
                    requirements: {},
                    effects: []
                }
            ]
        };
        return transitions[sceneId] || [];
    }

    private getSceneWorldEventsData(sceneId: string): any[] {
        // Mock world event data
        const events: { [key: string]: any[] } = {
            'village_square': [
                {
                    id: 'merchant_caravan',
                    name: 'Merchant Caravan',
                    description: 'A traveling merchant arrives with rare goods',
                    type: 'npc_spawn',
                    probability: 0.15,
                    checkInterval: 1800000, // 30 minutes
                    conditions: [
                        { type: 'time_of_day', value: 'day' }
                    ],
                    effects: {
                        spawnNPC: {
                            npcType: 'traveling_merchant',
                            position: { x: 300, y: 400 },
                            duration: 600000 // 10 minutes
                        }
                    }
                }
            ],
            'forest_clearing': [
                {
                    id: 'goblin_raid',
                    name: 'Goblin Raid',
                    description: 'Goblins emerge from the forest depths',
                    type: 'enemy_spawn',
                    probability: 0.1,
                    checkInterval: 3600000, // 1 hour
                    conditions: [
                        { type: 'time_of_day', value: 'night' },
                        { type: 'min_players', value: 1 }
                    ],
                    effects: {
                        spawnEnemies: [
                            {
                                enemyType: 'goblin',
                                quantity: 3,
                                level: 5,
                                spawnArea: { x: 100, y: 100, radius: 50 }
                            }
                        ]
                    }
                }
            ]
        };
        return events[sceneId] || [];
    }

    private generateId(): string {
        return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    public getRouter(): express.Router {
        return this.router;
    }
}

// Export factory function for easier integration
export function createSceneRoutes(): express.Router {
    const routes = new SceneRoutes();
    return routes.getRouter();
}
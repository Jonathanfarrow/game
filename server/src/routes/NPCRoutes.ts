import express, { Request, Response } from 'express';
import { NPCProperties } from '../../../shared/types/NPCTypes';

/**
 * API routes for NPC management and property editing
 */
export class NPCRoutes {
    private router = express.Router();

    constructor() {
        this.setupRoutes();
    }

    private setupRoutes(): void {
        // Get all NPCs in current scene
        this.router.get('/scene-npcs', this.getSceneNPCs.bind(this));
        
        // Get specific NPC data
        this.router.get('/:npcId', this.getNPC.bind(this));
        
        // Update NPC properties and overrides
        this.router.put('/:npcId', this.updateNPC.bind(this));
        
        // Get NPC overrides
        this.router.get('/:npcId/overrides', this.getNPCOverrides.bind(this));
        
        // Save NPC overrides
        this.router.post('/overrides', this.saveOverrides.bind(this));
        
        // Reset NPC to original properties
        this.router.delete('/:npcId/overrides', this.resetNPC.bind(this));
        
        // Get NPC templates
        this.router.get('/templates/all', this.getNPCTemplates.bind(this));
    }

    private async getSceneNPCs(req: Request, res: Response): Promise<void> {
        try {
            const { sceneId } = req.query;
            
            // For now, return mock data
            // In a real implementation, this would query the current scene's NPCs
            const mockNPCs = [
                {
                    id: 'village_elder_001',
                    name: 'Village Elder',
                    sceneId: sceneId || 'village_square',
                    type: 'questgiver'
                },
                {
                    id: 'merchant_001', 
                    name: 'Shop Merchant',
                    sceneId: sceneId || 'village_square',
                    type: 'merchant'
                },
                {
                    id: 'guard_001',
                    name: 'Village Guard',
                    sceneId: sceneId || 'village_square',
                    type: 'guard'
                }
            ];

            res.json(mockNPCs);
        } catch (error) {
            console.error('Error getting scene NPCs:', error);
            res.status(500).json({ error: 'Failed to get scene NPCs' });
        }
    }

    private async getNPC(req: Request, res: Response): Promise<void> {
        try {
            const { npcId } = req.params;

            if (!npcId) {
                res.status(400).json({ error: 'NPC ID is required' });
                return;
            }

            // Mock NPC data - in real implementation, load from database/file
            const mockNPC = {
                id: npcId,
                properties: {
                    id: npcId,
                    name: `NPC ${npcId}`,
                    level: 5,
                    health: 100,
                    maxHealth: 100,
                    speed: 100,
                    attackPower: 15,
                    defense: 8,
                    aggroRadius: 120,
                    patrolRadius: 100,
                    respawnTime: 30000,
                    spriteSheet: 'villager',
                    scale: 1.0,
                    tint: 0xffffff,
                    behavior: 'neutral' as const,
                    faction: 'neutral',
                    canInteract: true,
                    interactionRadius: 50,
                    assignedQuests: [],
                    assignedQuestNodes: [],
                    overrides: {}
                } as NPCProperties
            };

            // Load saved overrides from storage
            const savedOverrides = this.loadNPCOverrides(npcId);
            if (savedOverrides) {
                mockNPC.properties.overrides = savedOverrides;
                // Apply overrides to properties
                Object.assign(mockNPC.properties, savedOverrides);
            }

            res.json(mockNPC);
        } catch (error) {
            console.error('Error getting NPC:', error);
            res.status(500).json({ error: 'Failed to get NPC' });
        }
    }

    private async updateNPC(req: Request, res: Response): Promise<void> {
        try {
            const { npcId } = req.params;
            const { properties, overrides } = req.body;

            if (!npcId) {
                res.status(400).json({ error: 'NPC ID is required' });
                return;
            }

            if (!properties) {
                res.status(400).json({ error: 'Properties are required' });
                return;
            }

            // Save overrides to persistent storage
            if (overrides && Object.keys(overrides).length > 0) {
                this.saveNPCOverrides(npcId, overrides);
            }

            // In a real implementation, update the NPC in the game world
            console.log(`Updated NPC ${npcId}:`, { properties, overrides });

            res.json({ 
                success: true, 
                message: 'NPC updated successfully',
                npcId,
                overrideCount: Object.keys(overrides || {}).length
            });
        } catch (error) {
            console.error('Error updating NPC:', error);
            res.status(500).json({ error: 'Failed to update NPC' });
        }
    }

    private async getNPCOverrides(req: Request, res: Response): Promise<void> {
        try {
            const { npcId } = req.params;

            if (!npcId) {
                res.status(400).json({ error: 'NPC ID is required' });
                return;
            }

            const overrides = this.loadNPCOverrides(npcId);
            res.json({ 
                npcId, 
                overrides: overrides || {},
                hasOverrides: overrides && Object.keys(overrides).length > 0
            });
        } catch (error) {
            console.error('Error getting NPC overrides:', error);
            res.status(500).json({ error: 'Failed to get NPC overrides' });
        }
    }

    private async saveOverrides(req: Request, res: Response): Promise<void> {
        try {
            const { npcId, overrides, timestamp } = req.body;

            if (!npcId || !overrides) {
                res.status(400).json({ error: 'npcId and overrides are required' });
                return;
            }

            this.saveNPCOverrides(npcId, overrides, timestamp);

            res.json({ 
                success: true, 
                message: 'Overrides saved successfully',
                npcId,
                timestamp: timestamp || Date.now()
            });
        } catch (error) {
            console.error('Error saving overrides:', error);
            res.status(500).json({ error: 'Failed to save overrides' });
        }
    }

    private async resetNPC(req: Request, res: Response): Promise<void> {
        try {
            const { npcId } = req.params;

            if (!npcId) {
                res.status(400).json({ error: 'NPC ID is required' });
                return;
            }

            // Remove overrides from storage
            this.removeNPCOverrides(npcId);

            res.json({ 
                success: true, 
                message: 'NPC reset to original properties',
                npcId
            });
        } catch (error) {
            console.error('Error resetting NPC:', error);
            res.status(500).json({ error: 'Failed to reset NPC' });
        }
    }

    private async getNPCTemplates(req: Request, res: Response): Promise<void> {
        try {
            // Mock template data - in real implementation, load from template files
            const templates = [
                {
                    id: 'villager',
                    name: 'Villager',
                    sprite: 'villager',
                    defaultBehavior: 'passive'
                },
                {
                    id: 'merchant',
                    name: 'Merchant',
                    sprite: 'merchant',
                    defaultBehavior: 'merchant'
                },
                {
                    id: 'guard',
                    name: 'Guard',
                    sprite: 'knight',
                    defaultBehavior: 'guard'
                },
                {
                    id: 'goblin',
                    name: 'Goblin',
                    sprite: 'goblin',
                    defaultBehavior: 'aggressive'
                }
            ];

            res.json(templates);
        } catch (error) {
            console.error('Error getting NPC templates:', error);
            res.status(500).json({ error: 'Failed to get NPC templates' });
        }
    }

    // === Helper Methods ===

    private loadNPCOverrides(npcId: string): Partial<NPCProperties> | null {
        try {
            // In a real implementation, this would load from database
            // For now, use a simple in-memory store
            return this.getNPCOverridesFromStorage(npcId);
        } catch (error) {
            console.error('Error loading NPC overrides:', error);
            return null;
        }
    }

    private saveNPCOverrides(npcId: string, overrides: Partial<NPCProperties>, timestamp?: number): void {
        try {
            // In a real implementation, this would save to database
            this.saveNPCOverridesToStorage(npcId, overrides, timestamp);
        } catch (error) {
            console.error('Error saving NPC overrides:', error);
        }
    }

    private removeNPCOverrides(npcId: string): void {
        try {
            // Remove from storage
            this.removeNPCOverridesFromStorage(npcId);
        } catch (error) {
            console.error('Error removing NPC overrides:', error);
        }
    }

    // Simple in-memory storage for demo purposes
    private static npcOverrideStorage: { [npcId: string]: any } = {};

    private getNPCOverridesFromStorage(npcId: string): Partial<NPCProperties> | null {
        return NPCRoutes.npcOverrideStorage[npcId]?.overrides || null;
    }

    private saveNPCOverridesToStorage(npcId: string, overrides: Partial<NPCProperties>, timestamp?: number): void {
        NPCRoutes.npcOverrideStorage[npcId] = {
            overrides,
            timestamp: timestamp || Date.now()
        };
    }

    private removeNPCOverridesFromStorage(npcId: string): void {
        delete NPCRoutes.npcOverrideStorage[npcId];
    }

    public getRouter(): express.Router {
        return this.router;
    }
}

// Export factory function for easier integration
export function createNPCRoutes(): express.Router {
    const routes = new NPCRoutes();
    return routes.getRouter();
}
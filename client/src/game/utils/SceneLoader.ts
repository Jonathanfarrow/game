import { Scene } from 'phaser';
import { SceneConfig, defaultScene } from '../../game/config/SceneConfig';
import { createNPCByType, SpearmanNPC, SwordmanNPC, OldmanNPC, MageNPC } from '../../game/npc/classes/NPCFactory';

/**
 * Loads assets for a specific scene configuration
 */
export function loadSceneAssets(scene: Scene, config: SceneConfig): void {
  // Load Map
  scene.load.tilemapTiledJSON(config.id, config.mapPath);
  scene.load.image(config.tilesetName, config.tilesetPath);
  
  // Load Music if present
  if (config.music) {
    scene.load.audio(`${config.id}_music`, config.music);
  }
  
  // Load Assets for NPCs in this scene
  // We can check the types present in the config and only load those
  const npcTypes = new Set(config.npcs.map(npc => npc.type));
  
  if (npcTypes.has('spearman')) SpearmanNPC.preload(scene);
  if (npcTypes.has('swordman')) SwordmanNPC.preload(scene);
  if (npcTypes.has('mage')) MageNPC.preload(scene);
  if (npcTypes.has('oldman')) OldmanNPC.preload(scene);
}

/**
 * Initializes animations for a scene
 */
export function initSceneAnimations(scene: Scene, config: SceneConfig): void {
  const npcTypes = new Set(config.npcs.map(npc => npc.type));
  
  if (npcTypes.has('spearman')) SpearmanNPC.initAnimations(scene);
  if (npcTypes.has('swordman')) SwordmanNPC.initAnimations(scene);
  if (npcTypes.has('mage')) MageNPC.initAnimations(scene);
  if (npcTypes.has('oldman')) OldmanNPC.initAnimations(scene);
}

/**
 * Spawns NPCs for a scene based on configuration
 */
export function spawnSceneNPCs(scene: Scene, config: SceneConfig): any[] {
  const npcs: any[] = [];
  
  config.npcs.forEach(npcData => {
    try {
      const npc = createNPCByType(npcData.type, scene, npcData.x, npcData.y, {
        name: npcData.name,
        behavior: npcData.behavior,
        // ... other overrides if needed
      });
      
      if (npcData.quest) {
        npc.assignQuest(npcData.quest);
      }
      
      npcs.push(npc);
    } catch (err) {
      console.error(`Failed to spawn NPC ${npcData.name} (${npcData.type}):`, err);
    }
  });
  
  return npcs;
}


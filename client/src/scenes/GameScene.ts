import Phaser from 'phaser'
import { NetworkClient } from '../net/client'
import { EntityStore } from '../state/entities'
import type { SnapshotFull, SnapshotDelta } from '../net/protocol'
import { DialogUI } from '../ui/DialogUI'
import { defaultScene } from '../game/config/SceneConfig'
import { loadSceneAssets, initSceneAnimations } from '../game/utils/SceneLoader'

import { Player } from '../game/player/Player'
import { createNPCByType, preloadNPCTypes, SpearmanNPC, SwordmanNPC, OldmanNPC, MageNPC } from '../game/npc/classes/NPCFactory';
import { EnhancedNPC } from '../game/npc/EnhancedNPC';

export class GameScene extends Phaser.Scene {
  private net!: NetworkClient
  private store = new EntityStore()
  private player?: Player
  private others: Map<number | string, EnhancedNPC> = new Map()
  private groundLayer?: Phaser.Tilemaps.TilemapLayer
  
  // UI
  private dialogUI!: DialogUI
  
  // Scene Data
  private currentSceneId: string = '';

  constructor() {
    super('game')
  }

  preload(): void {
    // Load Player Assets (Base Warrior)
    this.load.spritesheet('warrior_idle', '/Tiny Swords (Free Pack)/Units/Blue Units/Warrior/Warrior_Idle.png', {
      frameWidth: 192, frameHeight: 192
    })
    this.load.spritesheet('warrior_run', '/Tiny Swords (Free Pack)/Units/Blue Units/Warrior/Warrior_Run.png', {
      frameWidth: 192, frameHeight: 192
    })
    this.load.spritesheet('warrior_attack1', '/Tiny Swords (Free Pack)/Units/Blue Units/Warrior/Warrior_Attack1.png', {
      frameWidth: 192, frameHeight: 192
    })
    this.load.spritesheet('warrior_attack2', '/Tiny Swords (Free Pack)/Units/Blue Units/Warrior/Warrior_Attack2.png', {
      frameWidth: 192, frameHeight: 192
    })
    this.load.spritesheet('warrior_guard', '/Tiny Swords (Free Pack)/Units/Blue Units/Warrior/Warrior_Guard.png', {
      frameWidth: 192, frameHeight: 192
    })
    
    
    // Load Default Scene Assets (Pre-emptive)
    loadSceneAssets(this, defaultScene);
  }

  create(): void {
    // Keep game running when tab loses focus (important for multiplayer)
    this.game.events.off('blur')
    this.game.events.off('hidden')
    this.scene.pause = () => {} // Prevent scene pausing
    
    // Create Player Animations
    this.createPlayerAnimations();
    

    // Initialize Scene Animations (Pre-emptive)
    initSceneAnimations(this, defaultScene);

    // Initialize UI
    this.dialogUI = new DialogUI()

    // NPC FLOW STEP 22: Connect to server and setup snapshot handlers
    // EXPECTED: onFull handler will receive NPCs from server snapshot
    this.net = new NetworkClient('ws://localhost:8081/ws', {
      onWelcome: (you, tick) => { console.log('Connected, welcome!'); },
      // MAP FLOW STEP M3: Handle SceneLoad message from server
      // EXPECTED: data contains map configuration from Step M2
      onSceneLoad: (data) => {
        this.loadScene(data);
      },
      // NPC FLOW STEP 23: Handle SnapshotFull from server
      // EXPECTED: snap.entities contains NPCs with kind=1 from Step 21
      onFull: async (snap: SnapshotFull) => {
        // Extract NPC types from entities for dynamic asset loading
        const npcTypes = snap.entities
          .filter(e => e.kind === 1) // NPCs have kind=1
          .map(e => e.model || 'warrior') // Use model field for NPC type
          .filter((type, index, arr) => arr.indexOf(type) === index); // Remove duplicates
        
        console.log('Scene requires NPC types:', npcTypes);
        
        // Preload assets for required NPC types
        if (npcTypes.length > 0) {
          await preloadNPCTypes(npcTypes, this);
        }
        
        this.store.applyFull(snap.you, snap.tick, snap.entities)
        await this.rebuildSprites()
      },
      onDelta: async (snap: SnapshotDelta) => {
        console.log('GameScene onDelta called with:', snap);
        this.store.applyDelta(snap.tick, { add: snap.add, upd: snap.upd, del: snap.del })
        console.log('Calling updateSprites after applyDelta');
        await this.updateSprites()
      },
    })
    this.net.connect()
  }

  update(time: number, delta: number): void {
    // Update player
    this.player?.update();
    
    // Update NPCs
    for (const npc of this.others.values()) {
      npc.update(delta);
    }
  }

  private loadScene(data: any): void {
    console.log('Loading scene:', data);
    console.log('Scene metadata:', data.metadata);
    this.currentSceneId = data.id;
    
    // MAP FLOW STEP M4: Destroy existing map if present
    // EXPECTED: Cleans up previous scene before loading new one
    if (this.groundLayer) {
        this.groundLayer.destroy();
    }

    // MAP FLOW STEP M5: Create Phaser tilemap from preloaded assets
    // EXPECTED: Map JSON already loaded during preload(), creates tilemap object
    console.log('Creating tilemap with key:', data.id);
    const map = this.make.tilemap({ key: data.id })
    console.log('Created map:', map);
    
    // MAP FLOW STEP M6: Add tileset image to map
    // EXPECTED: Links PNG tileset to map using tilesetName from server
    const tilesetName = data.metadata.tilesetName;
    console.log('Looking for tileset:', tilesetName);
    const tiles = map.addTilesetImage(tilesetName, tilesetName)
    console.log('Created tileset:', tiles);
    
    if (!tiles) {
      console.error(`Tileset "${tilesetName}" not found.`)
      return
    }
    
    // MAP FLOW STEP M7: Find and create ground layer
    // EXPECTED: Creates renderable tile layer from map data
    let groundLayerName = data.metadata.groundLayerName
    if (!map.getLayer(groundLayerName)) {
        groundLayerName = map.layers[0]?.name || 'ground'
    }
    
    // MAP FLOW STEP M8: Create Phaser tile layer for rendering
    // EXPECTED: Ground layer appears on screen with proper depth
    this.groundLayer = map.createLayer(groundLayerName, tiles, 0, 0) as Phaser.Tilemaps.TilemapLayer
    this.groundLayer.setCollisionByProperty?.({ collides: true })
    this.groundLayer.setCullPadding(0, 0)
    this.groundLayer.setDepth(-10000) // Ensure ground is always behind entities
    
    // MAP FLOW STEP M9: Generate procedural map content if needed
    // EXPECTED: Fills empty map with grass, paths, and borders
    this.createMapLayout(map, this.groundLayer)
    
    // MAP FLOW STEP M10: Setup camera for map viewing
    // EXPECTED: Camera positioned and zoomed to show entire map
    const cam = this.cameras.main
    const desiredTileScreenSize = 32
    const zoom = desiredTileScreenSize / map.tileWidth
    cam.setZoom(zoom)
    
    const worldW = map.widthInPixels
    const worldH = map.heightInPixels
    
    cam.setBounds(0, 0, worldW, worldH)
    cam.centerOn(worldW / 2, worldH / 2)
    cam.stopFollow()
    cam.setRoundPixels(true)
  }

  private createPlayerAnimations() {
    this.anims.create({
      key: 'warrior_idle',
      frames: this.anims.generateFrameNumbers('warrior_idle', { start: 0, end: 5 }),
      frameRate: 8, repeat: -1
    })
    this.anims.create({
      key: 'warrior_run',
      frames: this.anims.generateFrameNumbers('warrior_run', { start: 0, end: 5 }),
      frameRate: 12, repeat: -1
    })
    this.anims.create({
      key: 'warrior_attack1',
      frames: this.anims.generateFrameNumbers('warrior_attack1', { start: 0, end: 5 }),
      frameRate: 16, repeat: 0
    })
    this.anims.create({
      key: 'warrior_attack2',
      frames: this.anims.generateFrameNumbers('warrior_attack2', { start: 0, end: 5 }),
      frameRate: 16, repeat: 0
    })
    this.anims.create({
      key: 'warrior_guard',
      frames: this.anims.generateFrameNumbers('warrior_guard', { start: 0, end: 5 }),
      frameRate: 6, repeat: -1
    })
  }

  private createMapLayout(map: Phaser.Tilemaps.Tilemap, layer: Phaser.Tilemaps.TilemapLayer): void {
    const width = map.width
    const height = map.height
    
    // Tileset is 256x256 with 64x64 tiles = 4x4 grid!
    // Row 0: tiles 1-4, Row 1: tiles 5-8, Row 2: tiles 9-12, Row 3: tiles 13-16
    
    // Fill with grass from top-left (tiles 1-2 are grass variants)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // With 4x4 grid: tile 1 = top-left, tile 2 = top-right of first row  
        const grassTiles = [1, 2] // First row grass tiles
        const randomGrass = grassTiles[Math.floor(Math.random() * grassTiles.length)]
        layer.putTileAt(randomGrass, x, y)
      }
    }
    
    // Border using stone tiles from right side (tiles 3-4 are top-right area)
    const borderTile = 3 // Top row, right side stone
    for (let x = 0; x < width; x++) {
      layer.putTileAt(borderTile, x, 0) // Top
      layer.putTileAt(borderTile, x, height - 1) // Bottom
    }
    for (let y = 0; y < height; y++) {
      layer.putTileAt(borderTile, 0, y) // Left  
      layer.putTileAt(borderTile, width - 1, y) // Right
    }
    
    // Path using different stone tile
    const pathTile = 4 // Top row, far right
    const centerX = Math.floor(width / 2)
    const centerY = Math.floor(height / 2)
    
    // Horizontal path
    for (let x = 2; x < width - 2; x++) {
      layer.putTileAt(pathTile, x, centerY)
    }
    
    // Vertical path  
    for (let y = 2; y < height - 2; y++) {
      layer.putTileAt(pathTile, centerX, y)
    }
    
    // Add some variety with second row tiles (5-8)
    // Top-left corner area
    for (let y = 2; y < 4; y++) {
      for (let x = 2; x < 4; x++) {
        if (x !== centerX && y !== centerY) {
          layer.putTileAt(5, x, y) // Second row, left tile
        }
      }
    }
  }

  private async rebuildSprites(): Promise<void> {
    console.log('=== REBUILDING SPRITES ===');
    console.log('Store entities:', this.store.entities);
    console.log('Store youId:', this.store.youId);
    console.log('Total entities:', this.store.entities.size);
    
    this.player?.destroy()
    this.player = undefined
    for (const s of this.others.values()) s.destroy()
    this.others.clear()
    
    // NPC FLOW STEP 24: Loop through entities from snapshot
    // EXPECTED: Entities include NPCs with kind=1 from server
    for (const e of this.store.entities.values()) {
      console.log('Processing entity:', e);
      if (e.id === this.store.youId) {
        // PLAYER FLOW STEP P10: Create client player object
        // EXPECTED: Player sprite created and controllable by keyboard
        console.log('Creating player for entity ID:', e.id);
        this.player = new Player(this, this.net, this.store, e.id.toString(), e.x, e.y)
      } else {
        // NPC FLOW STEP 25: Check entity type and create appropriate sprite
        // EXPECTED: NPCs have kind=1, players have kind=0
        if (e.kind === 0) { // Player
             
             const otherPlayer = new EnhancedNPC(this, e.x, e.y, {
                 id: e.id.toString(),
                 name: e.name || `Player${e.id}`,
                 kind: 'player',
                 spriteKey: 'warrior_idle',
                 stats: { hp: e.hp || 100, maxHp: e.maxHp || 100 }
             });
             
             // Set size and origin to match main player
             otherPlayer.setOrigin(0.5, 0.75).setScale(1.25);
             otherPlayer.setDepth(e.y);
             
             // Set initial animation
             otherPlayer.play('warrior_idle');
             this.others.set(e.id, otherPlayer);
             
        } else { // NPC
            // NPC FLOW STEP 26: Create NPC sprite using Factory
            // EXPECTED: Uses e.model (spriteKey) from server to create correct NPC type
            try {
                const type = e.model || 'warrior'; // Default to warrior if model missing
                const npc = await createNPCByType(type, this, e.x, e.y, {
                    id: e.id.toString(),
                    name: e.name,
                    stats: { hp: e.hp, maxHp: e.maxHp },
                    // Pass metadata from server if available (quests, dialog, etc)
                    ...e.metadata
                });
                
                // Sync initial direction
                if (e.dir !== undefined) {
                    npc.setFlipX(e.dir !== 0);
                }
                
                // NPC FLOW STEP 27: Add NPC to scene and setup interactions
                // EXPECTED: NPC appears on screen and can be clicked
                this.others.set(e.id, npc);
                
                // Setup interaction hooks (moved from generic sprite logic)
                if (npc instanceof OldmanNPC) {
                     npc.setInteractive();
                     npc.on('pointerdown', () => {
                         this.handleNPCInteraction(npc);
                     });
                }
                
            } catch (err) {
                console.error(`Failed to create NPC for entity ${e.id} type ${e.model}:`, err);
            }
        }
      }
    }
  }

  private async updateSprites(): Promise<void> {
    for (const e of this.store.entities.values()) {
      if (e.id === this.store.youId) {
        if (!this.player) {
            this.player = new Player(this, this.net, this.store, e.id.toString(), e.x, e.y)
        } else {
            // The EntityStore has already reconciled predictions with server data
            // Just sync sprite to the reconciled entity position
            this.player.syncToEntity()
        }
      } else {
        let npc = this.others.get(e.id)
        if (!npc) {
          // Create new entity (NPC or Player)
          if (e.kind === 0) { // Player
             npc = new EnhancedNPC(this, e.x, e.y, {
                 id: e.id.toString(),
                 name: e.name || `Player${e.id}`,
                 kind: 'player',
                 spriteKey: 'warrior_idle',
                 stats: { hp: e.hp || 100, maxHp: e.maxHp || 100 }
             });
             // Set size and origin to match main player
             npc.setOrigin(0.5, 0.75).setScale(1.25);
             npc.setDepth(e.y);
             
             // Set initial animation  
             npc.play('warrior_idle');
             this.others.set(e.id, npc);
          } else { // NPC
              try {
                  const type = e.model || 'warrior';
                  npc = await createNPCByType(type, this, e.x, e.y, {
                      id: e.id.toString(),
                      name: e.name,
                      stats: { hp: e.hp, maxHp: e.maxHp },
                      ...e.metadata
                  });
                  
                  if (e.dir !== undefined) npc.setFlipX(e.dir !== 0);
                  
                  this.others.set(e.id, npc);
                  
                  if (npc instanceof OldmanNPC) {
                       npc.setInteractive();
                       npc.on('pointerdown', () => {
                           this.handleNPCInteraction(npc);
                       });
                  }
              } catch (err) {
                  console.error(`Failed to spawn new NPC ${e.id}:`, err);
                  return;
              }
          }
        } else {
          // Update existing NPC with server position
          // Smooth position interpolation to prevent jumping
          const targetX = e.x;
          const targetY = e.y;
          const deltaX = targetX - npc.x;
          const deltaY = targetY - npc.y;
          const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
          
          if (distance > 5) {
            // Large position difference - teleport (server authority)
            npc.setPosition(targetX, targetY);
          } else if (distance > 1) {
            // Small difference - smooth interpolation
            npc.setPosition(
              npc.x + deltaX * 0.3,
              npc.y + deltaY * 0.3
            );
          }
          
          npc.setDepth(e.y);
          
          // Update physics body velocity for animation
          if (npc.body) {
            const body = npc.body as Phaser.Physics.Arcade.Body;
            const velocityX = e.velocityX || 0;
            const velocityY = e.velocityY || 0;
            body.setVelocity(velocityX, velocityY);
          }
          
          // Update health if changed
          if (e.hp !== undefined && npc.stats) {
            npc.stats.hp = e.hp;
          }
        }
      }
    }
    // Cleanup
    const ids = new Set(this.store.entities.keys())
    for (const [id, obj] of this.others.entries()) {
      if (!ids.has(id)) {
        obj.destroy()
        this.others.delete(id)
      }
    }
  }

  private handleNPCInteraction(npc: any): void {
      // Display quest dialog
      if (npc.giveWisdom) { // Check if it has the method (OldmanNPC)
          const wisdom = npc.giveWisdom();
          const quote = wisdom[Math.floor(Math.random() * wisdom.length)];
          
          if (npc.offerQuest && npc.offerQuest()) {
            this.dialogUI.show(npc.name, "The realm is threatened by hostile forces! Can you help us by defeating the 2 swordsmen and the rogue spearman?", [
              { label: 'Accept Quest', action: () => {
                console.log('Quest Accepted');
                this.dialogUI.hide();
              }},
              { label: 'Leave', action: () => this.dialogUI.hide() }
            ]);
          } else {
            this.dialogUI.show(npc.name, quote);
          }
      }
  }
}

import { Scene } from 'phaser';
import { EnhancedNPC } from '../EnhancedNPC';

export class SpearmanNPC extends EnhancedNPC {
  static preload(scene: Scene) {
    // Use Red units for enemies - same as swordman
    scene.load.spritesheet('spearman_idle', '/Tiny Swords (Free Pack)/Units/Red Units/Lancer/Lancer_Idle.png', {
      frameWidth: 320,
      frameHeight: 320
    });
    scene.load.spritesheet('spearman_run', '/Tiny Swords (Free Pack)/Units/Red Units/Lancer/Lancer_Run.png', {
      frameWidth: 320,
      frameHeight: 320
    });
    scene.load.spritesheet('spearman_attack', '/Tiny Swords (Free Pack)/Units/Red Units/Lancer/Lancer_Right_Attack.png', {
      frameWidth: 320,
      frameHeight: 320
    });
  }

  static initAnimations(scene: Scene) {
    // Create animations only if they don't exist
    if (!scene.anims.exists('spearman_idle')) {
      scene.anims.create({
        key: 'spearman_idle',
        frames: scene.anims.generateFrameNumbers('spearman_idle', { start: 0, end: 12 }), // use full strip to avoid popping
        frameRate: 8,
        repeat: -1
      });
    }
    
    if (!scene.anims.exists('spearman_run')) {
      scene.anims.create({
        key: 'spearman_run',
        frames: scene.anims.generateFrameNumbers('spearman_run', { start: 0, end: 9 }),
        frameRate: 12,
        repeat: -1
      });
    }
    
    if (!scene.anims.exists('spearman_attack')) {
      scene.anims.create({
        key: 'spearman_attack',
        frames: scene.anims.generateFrameNumbers('spearman_attack', { start: 0, end: 9 }),
        frameRate: 12,
        repeat: 0
      });
    }
  }

  constructor(scene: Scene, x: number, y: number, overrides?: Partial<any>) {
    // Use simple sprite key for initial creation
    super(scene, x, y, {
      name: overrides?.name || 'Spearman',
      kind: 'spearman',
      spriteKey: 'spearman_idle', // Start with idle sprite
      stats: { 
        hp: 100,  // Use server stats via overrides
        attack: 25,  
        speed: 80,
        ...overrides?.stats 
      },
      faction: overrides?.faction || 'enemy',
      ...overrides
    });
    
    // Set proper size and scaling
    this.setOrigin(0.5, 1); // pin feet to ground to reduce visible jump
    this.setScale(1.25);
    this.setDepth(y);
    
    // Start with idle animation
    this.play('spearman_idle', true);
  }
  
  // Simple update method for movement synchronization
  update(delta: number): void {
    // This will be called from GameScene.update()
    // Handle animation state based on movement
    const body = this.body as Phaser.Physics.Arcade.Body;
    
    if (body && (Math.abs(body.velocity.x) > 10 || Math.abs(body.velocity.y) > 10)) {
      // Moving - play run animation
      if (this.anims.currentAnim?.key !== 'spearman_run') {
        this.play('spearman_run', true);
      }
      
      // Set facing direction
      this.setFlipX(body.velocity.x < 0);
    } else {
      // Not moving - play idle animation
      if (this.anims.currentAnim?.key !== 'spearman_idle') {
        this.play('spearman_idle', true);
      }
    }
  }
}
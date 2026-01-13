import { Scene } from 'phaser';
import { EnhancedNPC } from '../EnhancedNPC';

export class SwordmanNPC extends EnhancedNPC {
  static preload(scene: Scene) {
    // Swordman sprites (Red units for enemies)
    scene.load.spritesheet('swordman_idle', '/Tiny Swords (Free Pack)/Units/Red Units/Warrior/Warrior_Idle.png', {
      frameWidth: 192,
      frameHeight: 192
    });
    scene.load.spritesheet('swordman_run', '/Tiny Swords (Free Pack)/Units/Red Units/Warrior/Warrior_Run.png', {
      frameWidth: 192,
      frameHeight: 192
    });
    scene.load.spritesheet('swordman_attack', '/Tiny Swords (Free Pack)/Units/Red Units/Warrior/Warrior_Attack1.png', {
      frameWidth: 192,
      frameHeight: 192
    });
  }

  static initAnimations(scene: Scene) {
    if (!scene.anims.exists('swordman_idle')) {
        scene.anims.create({
          key: 'swordman_idle',
          frames: scene.anims.generateFrameNumbers('swordman_idle', { start: 0, end: 5 }),
          frameRate: 8,
          repeat: -1
        });
    }
    if (!scene.anims.exists('swordman_run')) {
        scene.anims.create({
          key: 'swordman_run',
          frames: scene.anims.generateFrameNumbers('swordman_run', { start: 0, end: 5 }),
          frameRate: 12,
          repeat: -1
        });
    }
    if (!scene.anims.exists('swordman_attack')) {
        scene.anims.create({
          key: 'swordman_attack',
          frames: scene.anims.generateFrameNumbers('swordman_attack', { start: 0, end: 5 }),
          frameRate: 12,
          repeat: 0
        });
    }
  }

  constructor(scene: Scene, x: number, y: number, overrides?: Partial<any>) {
    super(scene, x, y, {
      name: overrides?.name || 'Swordman',
      kind: 'swordman',
      spriteKey: 'swordman_idle', // Start with idle sprite
      stats: { 
        hp: 80,  // Use server stats via overrides
        attack: 20,  
        speed: 100,
        ...overrides?.stats 
      },
      faction: overrides?.faction || 'enemy',
      ...overrides
    });
    
    // Set proper size and scaling
    this.setOrigin(0.5, 0.75);
    this.setScale(1.25);
    this.setDepth(y);
    
    // Start with idle animation
    this.play('swordman_idle', true);
  }
  
  // Simple update method for movement synchronization
  update(delta: number): void {
    // Handle animation state based on movement
    const body = this.body as Phaser.Physics.Arcade.Body;
    
    if (body && (Math.abs(body.velocity.x) > 10 || Math.abs(body.velocity.y) > 10)) {
      // Moving - play run animation
      if (this.anims.currentAnim?.key !== 'swordman_run') {
        this.play('swordman_run', true);
      }
      
      // Set facing direction
      this.setFlipX(body.velocity.x < 0);
    } else {
      // Not moving - play idle animation
      if (this.anims.currentAnim?.key !== 'swordman_idle') {
        this.play('swordman_idle', true);
      }
    }
  }
}

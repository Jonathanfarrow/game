import { Scene } from 'phaser';
import { NetworkClient } from '../../net/client';
import { EntityStore } from '../../state/entities';

export class Player {
  private scene: Scene;
  public sprite?: Phaser.GameObjects.Sprite;
  private net: NetworkClient;
  private store: EntityStore;
  public readonly id: string;

  private state: 'idle' | 'moving' | 'attacking' = 'idle';
  private direction: 'left' | 'right' = 'right';
  
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private attackKey: Phaser.Input.Keyboard.Key;

  // Network throttling
  private lastNetworkUpdate: number = 0;
  private readonly networkUpdateRate: number = 100; // ms
  
  // Movement speed
  private readonly speed: number = 8;

  constructor(scene: Scene, net: NetworkClient, store: EntityStore, id: string, x: number, y: number) {
    this.scene = scene;
    this.net = net;
    this.store = store;
    this.id = id;

    // Create sprite
    this.sprite = scene.add.sprite(x, y, 'warrior_idle')
      .setOrigin(0.5, 0.75)
      .setScale(1.25);
    this.sprite.setDepth(y);
    
    // Start idle
    this.sprite.play('warrior_idle');
    this.sprite.clearTint(); // Ensure no weird tints

    // Input
    if (!scene.input.keyboard) {
      throw new Error('Keyboard input not available');
    }
    this.cursors = scene.input.keyboard.createCursorKeys();
    this.attackKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    
    this.setupInputEvents();
  }

  private setupInputEvents() {
    this.attackKey.on('down', () => this.handleAttack());
    
    // Handle mouse click for direction facing during attack preparation or just general awareness
    this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
       // Optional: click to move logic is in Scene currently, but we could handle facing here
    });
  }

  private handleAttack() {
    if (this.state === 'attacking' || !this.sprite) return;

    // Determine attack direction based on mouse position relative to player
    const pointer = this.scene.input.activePointer;
    const dx = pointer.worldX - this.sprite.x;
    const dy = pointer.worldY - this.sprite.y;
    
    console.log('Attack - mouse position:', pointer.worldX, pointer.worldY);
    console.log('Attack - player position:', this.sprite.x, this.sprite.y);
    console.log('Attack - dx/dy:', dx, dy);
    
    // Set facing direction
    if (dx < 0) {
      this.setDirection('left');
    } else {
      this.setDirection('right');
    }

    this.state = 'attacking';
    
    // Choose attack animation based on direction
    let attackAnim = 'warrior_attack1'; // Default horizontal attack
    
    // If attacking more vertically than horizontally
    if (Math.abs(dy) > Math.abs(dx)) {
      if (dy < 0) {
        // Attacking upward
        attackAnim = 'warrior_attack2'; // Use attack2 for up attacks
        console.log('Using UP attack (attack2)');
      } else {
        // Attacking downward  
        attackAnim = 'warrior_attack1'; // Use attack1 for down attacks
        console.log('Using DOWN attack (attack1)');
      }
    } else {
      // Horizontal attack
      attackAnim = 'warrior_attack1'; // Horizontal attack
      console.log('Using HORIZONTAL attack (attack1)');
    }
    
    console.log('Playing animation:', attackAnim);
    this.sprite.play(attackAnim);

    this.sprite.once('animationcomplete', () => {
      if (this.state === 'attacking') {
        console.log('Attack completed - resetting to idle');
        this.state = 'idle';
        this.sprite?.play('warrior_idle');
        
        // Reset any movement that might have been held during attack
        // to prevent post-attack gliding
        console.log('Resetting keyboard keys to prevent gliding');
        this.scene.input.keyboard?.resetKeys();
      }
    });
  }

  public update() {
    if (this.state === 'attacking' || !this.sprite) return;

    let dx = 0;
    let dy = 0;

    if (this.cursors.left.isDown) dx -= this.speed;
    if (this.cursors.right.isDown) dx += this.speed;
    if (this.cursors.up.isDown) dy -= this.speed;
    if (this.cursors.down.isDown) dy += this.speed;
    
    // Debug movement input
    if (dx !== 0 || dy !== 0) {
      console.log('Movement input - dx:', dx, 'dy:', dy, 'state:', this.state);
      console.log('Keys down - left:', this.cursors.left.isDown, 'right:', this.cursors.right.isDown, 'up:', this.cursors.up.isDown, 'down:', this.cursors.down.isDown);
    }

    if (dx !== 0 || dy !== 0) {
      if (dx < 0) this.setDirection('left');
      else if (dx > 0) this.setDirection('right');

      if (this.state !== 'moving') {
        this.state = 'moving';
        this.sprite.play('warrior_run');
      }

      // Normalize movement to prevent diagonal speed advantage
      const length = Math.sqrt(dx * dx + dy * dy);
      if (length > 0) {
        dx = (dx / length) * this.speed;
        dy = (dy / length) * this.speed;
      }

      const newX = this.sprite.x + dx;
      const newY = this.sprite.y + dy;

      // Client-side prediction through EntityStore
      this.store.predictMovement(parseInt(this.id), newX, newY);
      
      // Immediately sync sprite to the predicted position in EntityStore
      this.syncToEntity();
      
      // Network update (throttled) - send normalized input
      const now = Date.now();
      if (now - this.lastNetworkUpdate >= this.networkUpdateRate) {
        // dx and dy are already normalized above, so just send unit direction
        const normalizedX = dx / this.speed; // Will be -1, 0, or 1 (or fractional for diagonal)
        const normalizedY = dy / this.speed;
        this.net.moveTo(normalizedX, normalizedY);
        this.lastNetworkUpdate = now;
      }
    } else {
      if (this.state === 'moving') {
        this.state = 'idle';
        this.sprite.play('warrior_idle');
        // Send stop command to server
        this.net.moveTo(0, 0);
      }
    }
  }

  private setDirection(dir: 'left' | 'right') {
    this.direction = dir;
    this.sprite?.setFlipX(dir === 'left');
  }
  
  // Sync sprite to EntityStore's reconciled position (called after server updates)
  public syncToEntity() {
    if (!this.sprite) return;
    
    const entity = this.store.entities.get(parseInt(this.id));
    if (entity) {
      const dist = Phaser.Math.Distance.Between(this.sprite.x, this.sprite.y, entity.x, entity.y);
      if (dist > 0.5) { // Very small threshold - sync on any difference
        // Use smooth interpolation for small corrections to reduce jitter
        if (dist < 10) {
          const lerpFactor = 0.3; // Smooth blend
          const newX = this.sprite.x + (entity.x - this.sprite.x) * lerpFactor;
          const newY = this.sprite.y + (entity.y - this.sprite.y) * lerpFactor;
          this.sprite.setPosition(newX, newY);
          this.sprite.setDepth(newY);
        } else {
          // Large difference - snap immediately (major correction)
          console.log(`Large entity sync: sprite(${this.sprite.x.toFixed(1)},${this.sprite.y.toFixed(1)}) -> entity(${entity.x.toFixed(1)},${entity.y.toFixed(1)}) dist:${dist.toFixed(1)}`);
          this.sprite.setPosition(entity.x, entity.y);
          this.sprite.setDepth(entity.y);
        }
      }
    }
  }

  // Legacy method - kept for compatibility but should avoid using
  public syncPosition(x: number, y: number) {
    console.log("WARNING: Using legacy syncPosition - should use syncToEntity instead");
    this.syncToEntity();
  }

  public destroy() {
    this.sprite?.destroy();
    this.attackKey.removeAllListeners();
  }
}


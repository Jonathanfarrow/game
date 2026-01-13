import { Scene } from 'phaser';
import { EnhancedNPC } from '../EnhancedNPC';
import { AIComponent } from '../components/AIComponent';
import { QuestComponent } from '../components/QuestComponent';

export class OldmanNPC extends EnhancedNPC {
  static preload(scene: Scene) {
    // Oldman sprites (Use Blue units Monk)
    scene.load.spritesheet('oldman', '/Tiny Swords (Free Pack)/Units/Blue Units/Monk/Idle.png', {
      frameWidth: 192,
      frameHeight: 192
    });
    scene.load.spritesheet('oldman_run', '/Tiny Swords (Free Pack)/Units/Blue Units/Monk/Run.png', {
      frameWidth: 192,
      frameHeight: 192
    });
    // Oldman doesn't have attack but has Heal
    scene.load.spritesheet('oldman_attack', '/Tiny Swords (Free Pack)/Units/Blue Units/Monk/Heal.png', {
      frameWidth: 192,
      frameHeight: 192
    });
  }

  static initAnimations(scene: Scene) {
    if (!scene.anims.exists('oldman_idle')) {
        scene.anims.create({
          key: 'oldman_idle',
          frames: scene.anims.generateFrameNumbers('oldman', { start: 0, end: 3 }),
          frameRate: 6,
          repeat: -1
        });
    }
    if (!scene.anims.exists('oldman_walk')) {
        scene.anims.create({
          key: 'oldman_walk', // Mapped to Run
          frames: scene.anims.generateFrameNumbers('oldman_run', { start: 0, end: 5 }),
          frameRate: 8,
          repeat: -1
        });
    }
    if (!scene.anims.exists('oldman_attack')) {
        scene.anims.create({
          key: 'oldman_attack', // Mapped to Heal
          frames: scene.anims.generateFrameNumbers('oldman_attack', { start: 0, end: 5 }),
          frameRate: 8,
          repeat: 0
        });
    }
  }

  constructor(scene: Scene, x: number, y: number, overrides?: Partial<any>) {
    super(scene, x, y, {
      name: overrides?.name || 'Old Man',
      kind: 'oldman',
      spriteKey: 'oldman',
      stats: { 
        hp: 60,
        attack: 5,
        speed: 40,
        ...overrides?.stats 
      },
      faction: overrides?.faction || 'civilian',
      ...overrides
    });
    
    this.setupOldmanBehavior();
    this.addComponents();
  }
  
  private setupOldmanBehavior(): void {
    // Old man is slow but wise, often gives quests
    this.setData('attackRange', 30); // Short reach
    this.setData('attackCooldown', 3000); // Very slow
    this.setData('wisdom', 100); // High wisdom for quests
    this.setData('questGiver', true); // Can give quests
  }

  private addComponents(): void {
    // Add AI component for passive behavior (old men don't fight)
    const aiComponent = new AIComponent('passive', {
      aggroRadius: 50,
      attackRange: 30,
      movementSpeed: 40
    });
    this.addComponent(aiComponent);
    
    // Add quest component (old men are the primary quest givers)
    const questComponent = new QuestComponent();
    questComponent.isQuestGiver = true;
    questComponent.questGiverType = 'always'; // Always have quests
    this.addComponent(questComponent);
  }
  
  // Old man specific methods
  public giveWisdom(): string[] {
    const wisdomQuotes = [
      "The forest holds many secrets, young one.",
      "In my day, we respected the old ways.",
      "Patience is the greatest virtue.",
      "The stars will guide your path.",
      "Listen to the wind, it speaks truths."
    ];
    
    return wisdomQuotes;
  }
  
  public offerQuest(): boolean {
    // Old men are natural quest givers
    return this.getData('questGiver') === true;
  }
}

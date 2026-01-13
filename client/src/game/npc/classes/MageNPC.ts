import { Scene } from 'phaser';
import { EnhancedNPC } from '../EnhancedNPC';
import { AIComponent } from '../components/AIComponent';
import { QuestComponent } from '../components/QuestComponent';

export class MageNPC extends EnhancedNPC {
  static preload(scene: Scene) {
    // Mage sprites
    // Note: Assuming Mage assets follow same pattern or are available
    // If not, we might need to use placeholders or check available assets
    // For now using placeholders based on existing structure
    // If these files don't exist, Phaser will log 404s but not crash
    
    // Checking file list previously, Mage was in Blue Units/Monk or similar? 
    // Or maybe not fully implemented in assets yet. 
    // Let's use Blue Monk for Mage as placeholder if Mage assets aren't confirmed
    // Actually user mentioned "Mage" in NPCTypes before. 
    // Let's stick to the pattern and if assets missing, we fix later.
    
    // Wait, in previous context Mage used 'mage' spriteKey but assets might be missing
    // Let's use Blue Monk (Healer) as Mage visual for now to ensure it works
    scene.load.spritesheet('mage', '/Tiny Swords (Free Pack)/Units/Blue Units/Monk/Idle.png', {
      frameWidth: 192,
      frameHeight: 192
    });
    // ... load other mage animations
  }

  static initAnimations(scene: Scene) {
    // ... init mage animations
  }

  constructor(scene: Scene, x: number, y: number, overrides?: Partial<any>) {
    super(scene, x, y, {
      name: overrides?.name || 'Mage',
      kind: 'mage',
      spriteKey: 'mage',
      stats: { 
        hp: 80,
        attack: 25,
        speed: 60,
        ...overrides?.stats 
      },
      faction: overrides?.faction || 'magic',
      ...overrides
    });
    
    this.setupMageBehavior();
    this.addComponents();
  }
  
  private setupMageBehavior(): void {
    // Mage has long range magic attacks but low health
    this.setData('attackRange', 150); // Long range magic
    this.setData('attackCooldown', 2000); // Slower casting
    this.setData('magicDamage', true); // Magic damage type
    this.setData('manaPool', 100); // Mana for spells
  }

  private addComponents(): void {
    // Add AI component for passive behavior (mages avoid combat)
    const aiComponent = new AIComponent('passive', {
      aggroRadius: 80,
      attackRange: 150,
      movementSpeed: 60
    });
    this.addComponent(aiComponent);
    
    // Add quest component (mages give magical quests)
    const questComponent = new QuestComponent();
    questComponent.isQuestGiver = true;
    questComponent.questGiverType = 'conditional'; // Mages are selective
    this.addComponent(questComponent);
  }
  
  // Mage-specific methods
  public castSpell(spellName: string, target?: any): void {
    const mana = this.getData('manaPool') || 0;
    if (mana >= 20) {
      this.playAnimation('attack'); // Cast animation
      this.setData('manaPool', mana - 20);
      
      // Create magical effect
      this.createMagicEffect(spellName);
    }
  }
  
  private createMagicEffect(spellName: string): void {
    // Create visual magic effects
    const effect = this.scene.add.circle(this.x, this.y - 10, 15, 0x4444ff, 0.7);
    this.scene.tweens.add({
      targets: effect,
      scaleX: 2,
      scaleY: 2,
      alpha: 0,
      duration: 500,
      onComplete: () => effect.destroy()
    });
  }
}

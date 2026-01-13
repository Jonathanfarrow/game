import Phaser from 'phaser'

export interface PlacedObject { x: number; y: number; key: string; depth?: number }

export class ObjectRenderer {
  private scene: Phaser.Scene
  private group: Phaser.GameObjects.Group
  private objects: PlacedObject[] = []
  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.group = scene.add.group()
  }
  add(obj: PlacedObject): void {
    const texture = this.scene.textures.get(obj.key)
    let gameObject: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite
    
    // Check if this is a spritesheet by looking for frames
    if (texture.frameTotal > 1) {
      // Create sprite and show first frame for units
      const sprite = this.scene.add.sprite(obj.x, obj.y, obj.key, 0)
      sprite.setOrigin(0.5, 1.0)
      gameObject = sprite
    } else {
      // Regular image
      const img = this.scene.add.image(obj.x, obj.y, obj.key)
      img.setOrigin(0.5, 1.0)
      gameObject = img
    }
    
    if (obj.depth !== undefined) gameObject.setDepth(obj.depth)
    this.group.add(gameObject)
    this.objects.push({ ...obj })
  }
  clear(): void {
    this.group.clear(true, true)
    this.objects = []
  }
  getObjects(): PlacedObject[] {
    return this.objects.map(o => ({ ...o }))
  }
  load(objects: PlacedObject[]): void {
    this.clear()
    for (const o of objects) this.add(o)
  }
}


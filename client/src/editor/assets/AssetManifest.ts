// Asset manifest system for dynamic loading
export interface AssetInfo {
  key: string
  type: 'image' | 'spritesheet' | 'tileset'
  path: string
  frameWidth?: number
  frameHeight?: number
  tileWidth?: number
  tileHeight?: number
  columns?: number
}

export class AssetManifest {
  private assets: Map<string, AssetInfo> = new Map()
  private basePath = '/Tiny Swords (Free Pack)'

  constructor() {
    this.initializeAssets()
  }

  private initializeAssets(): void {
    // Terrain tilesets (64x64 tiles, 4x4 grid)
    this.addTileset('tiles_color1', '/Terrain/Tilemap_color1.png', 64, 64, 4)
    this.addTileset('tiles_color2', '/Terrain/Tilemap_color2.png', 64, 64, 4)
    this.addTileset('tiles_color3', '/Terrain/Tilemap_color3.png', 64, 64, 4)
    this.addTileset('tiles_color4', '/Terrain/Tilemap_color4.png', 64, 64, 4)
    this.addTileset('tiles_color5', '/Terrain/Tilemap_color5.png', 64, 64, 4)
    this.addImage('tiles_water', '/Terrain/Water Background color.png')
    this.addImage('tiles_foam', '/Terrain/Water Foam.png')
    this.addImage('tiles_shadow', '/Terrain/Shadow.png')

    // Buildings - Blue
    this.addImage('house1', '/Buildings/Blue Buildings/House1.png')
    this.addImage('house2', '/Buildings/Blue Buildings/House2.png')
    this.addImage('house3', '/Buildings/Blue Buildings/House3.png')
    this.addImage('castle', '/Buildings/Blue Buildings/Castle.png')
    this.addImage('tower', '/Buildings/Blue Buildings/Tower.png')
    this.addImage('barracks', '/Buildings/Blue Buildings/Barracks.png')
    this.addImage('monastery', '/Buildings/Blue Buildings/Monastery.png')
    this.addImage('archery', '/Buildings/Blue Buildings/Archery.png')

    // Buildings - Red
    this.addImage('house1_red', '/Buildings/Red Buildings/House1.png')
    this.addImage('house2_red', '/Buildings/Red Buildings/House2.png')
    this.addImage('castle_red', '/Buildings/Red Buildings/Castle.png')
    this.addImage('tower_red', '/Buildings/Red Buildings/Tower.png')

    // Decorations
    this.addImage('tree1', '/Decorations/Trees/Tree1.png')
    this.addImage('tree2', '/Decorations/Trees/Tree2.png')
    this.addImage('tree3', '/Decorations/Trees/Tree3.png')
    this.addImage('tree4', '/Decorations/Trees/Tree4.png')
    this.addImage('rock1', '/Decorations/Rocks/Rock1.png')
    this.addImage('rock2', '/Decorations/Rocks/Rock2.png')
    this.addImage('rock3', '/Decorations/Rocks/Rock3.png')
    this.addImage('rock4', '/Decorations/Rocks/Rock4.png')
    this.addImage('bush1', '/Decorations/Bushes/Bushe1.png')
    this.addImage('bush2', '/Decorations/Bushes/Bushe2.png')
    this.addImage('bush3', '/Decorations/Bushes/Bushe3.png')
    this.addImage('bush4', '/Decorations/Bushes/Bushe4.png')
    this.addImage('waterrock1', '/Decorations/Water Rocks/Water Rocks_01.png')
    this.addImage('waterrock2', '/Decorations/Water Rocks/Water Rocks_02.png')
    this.addImage('waterrock3', '/Decorations/Water Rocks/Water Rocks_03.png')
    this.addImage('waterrock4', '/Decorations/Water Rocks/Water Rocks_04.png')

    // Units - Blue
    this.addSpritesheet('warrior', '/Units/Blue Units/Warrior/Warrior_Idle.png', 192, 192)
    this.addSpritesheet('warrior_run', '/Units/Blue Units/Warrior/Warrior_Run.png', 192, 192)
    this.addSpritesheet('warrior_attack1', '/Units/Blue Units/Warrior/Warrior_Attack1.png', 192, 192)
    this.addSpritesheet('warrior_attack2', '/Units/Blue Units/Warrior/Warrior_Attack2.png', 192, 192)
    this.addSpritesheet('warrior_guard', '/Units/Blue Units/Warrior/Warrior_Guard.png', 192, 192)
    
    this.addSpritesheet('archer', '/Units/Blue Units/Archer/Archer_Idle.png', 192, 192)
    this.addSpritesheet('archer_run', '/Units/Blue Units/Archer/Archer_Run.png', 192, 192)
    this.addSpritesheet('archer_attack', '/Units/Blue Units/Archer/Archer_Attack.png', 192, 192)

    // Units - Green  
    this.addSpritesheet('mage', '/Units/Green Units/Mage/Mage_Idle.png', 192, 192)
    this.addSpritesheet('mage_run', '/Units/Green Units/Mage/Mage_Run.png', 192, 192)
    this.addSpritesheet('mage_attack', '/Units/Green Units/Mage/Mage_Attack.png', 192, 192)

    // Animals
    this.addSpritesheet('sheep_idle', '/Decorations/Sheep/Sheep_Idle.png', 192, 192)
    this.addSpritesheet('sheep_move', '/Decorations/Sheep/Sheep_Move.png', 192, 192)
  }

  private addImage(key: string, relativePath: string): void {
    this.assets.set(key, {
      key,
      type: 'image',
      path: this.basePath + relativePath
    })
  }

  private addSpritesheet(key: string, relativePath: string, frameWidth: number, frameHeight: number): void {
    this.assets.set(key, {
      key,
      type: 'spritesheet',
      path: this.basePath + relativePath,
      frameWidth,
      frameHeight
    })
  }

  private addTileset(key: string, relativePath: string, tileWidth: number, tileHeight: number, columns: number): void {
    this.assets.set(key, {
      key,
      type: 'tileset',
      path: this.basePath + relativePath,
      tileWidth,
      tileHeight,
      columns
    })
  }

  getAsset(key: string): AssetInfo | undefined {
    return this.assets.get(key)
  }

  getAllAssets(): AssetInfo[] {
    return Array.from(this.assets.values())
  }

  getAssetsByType(type: AssetInfo['type']): AssetInfo[] {
    return this.getAllAssets().filter(asset => asset.type === type)
  }

  getTilesets(): AssetInfo[] {
    return this.getAssetsByType('tileset')
  }

  getBuildings(): AssetInfo[] {
    return this.getAllAssets().filter(asset => 
      asset.type === 'image' && (
        asset.key.includes('house') || 
        asset.key.includes('castle') || 
        asset.key.includes('tower') || 
        asset.key.includes('barracks') ||
        asset.key.includes('monastery') ||
        asset.key.includes('archery')
      )
    )
  }

  getDecorations(): AssetInfo[] {
    return this.getAllAssets().filter(asset => 
      asset.type === 'image' && (
        asset.key.includes('tree') || 
        asset.key.includes('rock') || 
        asset.key.includes('bush') ||
        asset.key.includes('waterrock')
      )
    )
  }

  getUnits(): AssetInfo[] {
    return this.getAssetsByType('spritesheet').filter(asset =>
      asset.key.includes('warrior') || 
      asset.key.includes('archer') || 
      asset.key.includes('mage')
    )
  }

  // Load all assets into a Phaser scene
  loadIntoScene(scene: Phaser.Scene): void {
    for (const asset of this.getAllAssets()) {
      try {
        switch (asset.type) {
          case 'image':
          case 'tileset':
            scene.load.image(asset.key, asset.path)
            break
          case 'spritesheet':
            scene.load.spritesheet(asset.key, asset.path, {
              frameWidth: asset.frameWidth!,
              frameHeight: asset.frameHeight!
            })
            break
        }
      } catch (error) {
        console.warn(`Failed to queue asset ${asset.key}:`, error)
      }
    }
  }

  // Check if an asset exists by attempting to load it
  async validateAsset(asset: AssetInfo): Promise<boolean> {
    try {
      const response = await fetch(asset.path, { method: 'HEAD' })
      return response.ok
    } catch {
      return false
    }
  }

  // Validate all assets
  async validateAllAssets(): Promise<{ valid: AssetInfo[], invalid: AssetInfo[] }> {
    const results = await Promise.all(
      this.getAllAssets().map(async asset => ({
        asset,
        valid: await this.validateAsset(asset)
      }))
    )

    const valid = results.filter(r => r.valid).map(r => r.asset)
    const invalid = results.filter(r => !r.valid).map(r => r.asset)

    return { valid, invalid }
  }
}
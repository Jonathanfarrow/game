import Phaser from 'phaser'

export class EditorScene extends Phaser.Scene {
  private tilemap?: Phaser.Tilemaps.Tilemap
  private groundLayer?: Phaser.Tilemaps.TilemapLayer
  private selectedTileId: number = 1
  private selectedTool: 'tile' | 'building' | 'decoration' | 'npc' | 'delete' = 'tile'
  private currentTilemap: string = '/Terrain/Tilemap_color1.png'
  private currentBuilding: string = '/Buildings/Blue Buildings/House1.png'
  private currentDecoration: string = '/Decorations/Trees/Tree1.png'
  private currentNpcType: string = 'warrior'
  private buildings: Phaser.GameObjects.Image[] = []
  private decorations: Phaser.GameObjects.Image[] = []
  private npcs: { sprite: Phaser.GameObjects.Sprite; path: { x: number; y: number }[] }[] = []
  private pathGraphics?: Phaser.GameObjects.Graphics
  private isDragging = false
  private previewTile?: Phaser.GameObjects.Image
  private ui?: any
  private isBlankMap = true
  private mapData: any = {
    width: 20,
    height: 15,
    tiles: [],
    buildings: [],
    decorations: [],
    npcs: []
  }

  constructor() {
    super('editor')
  }

  preload(): void {
    // Load all available tilemaps
    this.load.image('tiles_color1', '/Terrain/Tilemap_color1.png')
    this.load.image('tiles_color2', '/Terrain/Tilemap_color2.png')
    this.load.image('tiles_color3', '/Terrain/Tilemap_color3.png')
    this.load.image('tiles_color4', '/Terrain/Tilemap_color4.png')
    this.load.image('tiles_color5', '/Terrain/Tilemap_color5.png')
    this.load.image('tiles_water', '/Terrain/Water Background color.png')
    this.load.image('tiles_foam', '/Terrain/Water Foam.png')
    this.load.image('tiles_shadow', '/Terrain/Shadow.png')
    
    // Load buildings
    this.load.image('house1', '/Buildings/Blue Buildings/House1.png')
    this.load.image('house2', '/Buildings/Blue Buildings/House2.png')
    this.load.image('castle', '/Buildings/Blue Buildings/Castle.png')
    this.load.image('tower', '/Buildings/Blue Buildings/Tower.png')
    this.load.image('barracks', '/Buildings/Blue Buildings/Barracks.png')
    
    // Load decorations
    this.load.image('tree1', '/Decorations/Trees/Tree1.png')
    this.load.image('tree2', '/Decorations/Trees/Tree2.png')
    this.load.image('rock1', '/Decorations/Rocks/Rock1.png')
    this.load.image('rock2', '/Decorations/Rocks/Rock2.png')
    this.load.image('bush1', '/Decorations/Bushes/Bushe1.png')
    this.load.image('waterrock1', '/Decorations/Water Rocks/Water Rocks_01.png')
    
    // Load NPC sprites
    this.load.spritesheet('warrior', '/Units/Blue Units/Warrior/Warrior_Idle.png', {
      frameWidth: 192,
      frameHeight: 192
    })
    this.load.spritesheet('archer', '/Units/Green Units/Archer/Archer_Idle.png', {
      frameWidth: 192,
      frameHeight: 192
    })
    this.load.spritesheet('mage', '/Units/Purple Units/Mage/Mage_Idle.png', {
      frameWidth: 192,
      frameHeight: 192
    })
  }

  create(): void {
    // Start with blank map (no tilemap created yet)
    // User must click "New Blank Map" to begin

    // Setup camera to fill the canvas container
    const cam = this.cameras.main
    cam.setZoom(0.8)
    cam.setBounds(0, 0, this.mapData.width * 64, this.mapData.height * 64)

    // Mouse controls
    this.input.on('pointerdown', this.onPointerDown, this)
    this.input.on('pointermove', this.onPointerMove, this)
    this.input.on('pointerup', this.onPointerUp, this)

    // Keyboard controls
    this.input.keyboard!.on('keydown-S', () => {
      if (this.input.keyboard!.checkDown(this.input.keyboard!.addKey('CTRL'))) {
        this.saveMap()
      }
    })

    // Create graphics for paths
    this.pathGraphics = this.add.graphics()
    
    // Initialize preview tile when map is created
    this.initializePreviewTile()
  }

  private recreateTilemap(): void {
    // Destroy existing tilemap
    this.groundLayer?.destroy()
    this.tilemap?.destroy()

    // Create new tilemap with current tileset
    this.tilemap = this.make.tilemap({
      tileWidth: 64,
      tileHeight: 64,
      width: this.mapData.width,
      height: this.mapData.height
    })

    const tilesetKey = this.getTilemapKey()
    const tileset = this.tilemap.addTilesetImage('tiles', tilesetKey, 64, 64, 0, 0)
    if (!tileset) {
      console.error('Failed to create tileset')
      return
    }

    this.groundLayer = this.tilemap.createBlankLayer('ground', tileset, 0, 0)
    if (!this.groundLayer) {
      console.error('Failed to create layer')
      return
    }

    // Initialize with grass (tile 1)
    this.groundLayer.fill(1, 0, 0, this.mapData.width, this.mapData.height)
  }

  // UI Interface methods
  setUI(ui: any): void {
    this.ui = ui
  }

  setTool(tool: 'tile' | 'building' | 'decoration' | 'npc' | 'delete'): void {
    this.selectedTool = tool
    this.updatePreviewTile()
  }

  setTileId(tileId: number): void {
    this.selectedTileId = tileId
    this.updatePreviewTile()
  }

  setTilemap(tilemapPath: string): void {
    this.currentTilemap = tilemapPath
    if (!this.isBlankMap) {
      this.recreateTilemap()
      this.initializePreviewTile()
    }
  }

  setBuilding(buildingPath: string): void {
    this.currentBuilding = buildingPath
  }

  setDecoration(decorationPath: string): void {
    this.currentDecoration = decorationPath
  }

  setNPC(npcType: string): void {
    this.currentNpcType = npcType
  }

  createNewMap(width?: number, height?: number): void {
    if (width && height) {
      this.mapData.width = width
      this.mapData.height = height
    }
    this.isBlankMap = false
    this.recreateTilemap()
    this.initializePreviewTile()
    
    // Update camera bounds for new map size
    const cam = this.cameras.main
    cam.setBounds(0, 0, this.mapData.width * 64, this.mapData.height * 64)
  }

  loadMap(mapData: any): void {
    // TODO: Implement map loading from JSON
    console.log('Loading map:', mapData)
    alert('Map loading functionality to be implemented')
  }

  updateTilemapConfig(tileWidth: number, tileHeight: number, columns: number): void {
    // Update internal tile configuration
    console.log('Tilemap config updated:', tileWidth, tileHeight, columns)
    // Recreate preview tile with new dimensions if needed
    if (!this.isBlankMap) {
      this.initializePreviewTile()
    }
  }

  getMapData(): any {
    // Return current map state for saving
    const tiles: number[][] = []
    if (this.groundLayer) {
      for (let y = 0; y < this.mapData.height; y++) {
        tiles[y] = []
        for (let x = 0; x < this.mapData.width; x++) {
          const tile = this.groundLayer.getTileAt(x, y)
          tiles[y][x] = tile ? tile.index : 1
        }
      }
    }

    const buildings = this.buildings.map(building => ({
      x: building.x,
      y: building.y,
      asset: this.getAssetPathFromKey(building.texture.key)
    }))

    const decorations = this.decorations.map(decoration => ({
      x: decoration.x,
      y: decoration.y,
      asset: this.getAssetPathFromKey(decoration.texture.key)
    }))

    const npcs = this.npcs.map(npc => ({
      x: npc.sprite.x,
      y: npc.sprite.y,
      type: npc.sprite.texture.key,
      path: npc.path
    }))

    return {
      width: this.mapData.width,
      height: this.mapData.height,
      tileWidth: 64,
      tileHeight: 64,
      tilemap: this.currentTilemap,
      tiles,
      buildings,
      decorations,
      npcs,
      version: "1.0"
    }
  }

  private getAssetPathFromKey(key: string): string {
    // Reverse mapping from asset key to path
    const reverseMapping: {[key: string]: string} = {
      'house1': '/Buildings/Blue Buildings/House1.png',
      'house2': '/Buildings/Blue Buildings/House2.png',
      'castle': '/Buildings/Blue Buildings/Castle.png',
      'tower': '/Buildings/Blue Buildings/Tower.png',
      'barracks': '/Buildings/Blue Buildings/Barracks.png',
      'tree1': '/Decorations/Trees/Tree1.png',
      'tree2': '/Decorations/Trees/Tree2.png',
      'rock1': '/Decorations/Rocks/Rock1.png',
      'rock2': '/Decorations/Rocks/Rock2.png',
      'bush1': '/Decorations/Bushes/Bushe1.png',
      'waterrock1': '/Decorations/Water Rocks/Water Rocks_01.png'
    }
    return reverseMapping[key] || key
  }

  private createBlankMap(): void {
    this.isBlankMap = false
    this.recreateTilemap()
    this.initializePreviewTile()
  }

  private initializePreviewTile(): void {
    // Only create preview tile if we have a tilemap
    if (!this.isBlankMap) {
      this.previewTile?.destroy()
      this.previewTile = this.add.image(0, 0, this.getTilemapKey())
      this.previewTile.setDisplaySize(64, 64)
      this.previewTile.setAlpha(0.5)
      this.previewTile.setVisible(false)
      this.previewTile.setDepth(1000)
      this.updatePreviewTile()
    }
  }

  private getTilemapKey(): string {
    switch (this.currentTilemap) {
      case '/Terrain/Tilemap_color1.png': return 'tiles_color1'
      case '/Terrain/Tilemap_color2.png': return 'tiles_color2'
      case '/Terrain/Tilemap_color3.png': return 'tiles_color3'
      case '/Terrain/Tilemap_color4.png': return 'tiles_color4'
      case '/Terrain/Tilemap_color5.png': return 'tiles_color5'
      case '/Terrain/Water Background color.png': return 'tiles_water'
      case '/Terrain/Water Foam.png': return 'tiles_foam'
      case '/Terrain/Shadow.png': return 'tiles_shadow'
      default: return 'tiles_color1'
    }
  }

  private getAssetKey(path: string): string {
    const mapping: {[key: string]: string} = {
      '/Buildings/Blue Buildings/House1.png': 'house1',
      '/Buildings/Blue Buildings/House2.png': 'house2',
      '/Buildings/Blue Buildings/Castle.png': 'castle',
      '/Buildings/Blue Buildings/Tower.png': 'tower',
      '/Buildings/Blue Buildings/Barracks.png': 'barracks',
      '/Decorations/Trees/Tree1.png': 'tree1',
      '/Decorations/Trees/Tree2.png': 'tree2',
      '/Decorations/Rocks/Rock1.png': 'rock1',
      '/Decorations/Rocks/Rock2.png': 'rock2',
      '/Decorations/Bushes/Bushe1.png': 'bush1',
      '/Decorations/Water Rocks/Water Rocks_01.png': 'waterrock1'
    }
    return mapping[path] || 'house1'
  }


  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    const worldX = pointer.worldX
    const worldY = pointer.worldY
    const tileX = Math.floor(worldX / 64)
    const tileY = Math.floor(worldY / 64)

    if (tileX < 0 || tileX >= this.mapData.width || tileY < 0 || tileY >= this.mapData.height) return

    this.isDragging = true

    if (pointer.rightButtonDown() || this.selectedTool === 'delete') {
      this.removeAtPosition(tileX, tileY)
    } else if (pointer.leftButtonDown()) {
      this.placeAtPosition(tileX, tileY, worldX, worldY)
    }
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    const worldX = pointer.worldX
    const worldY = pointer.worldY
    const tileX = Math.floor(worldX / 64)
    const tileY = Math.floor(worldY / 64)

    // Update preview tile position
    if (this.selectedTool === 'tile' && this.previewTile && !this.isBlankMap) {
      if (tileX >= 0 && tileX < this.mapData.width && tileY >= 0 && tileY < this.mapData.height) {
        this.previewTile.setPosition(tileX * 64 + 32, tileY * 64 + 32)
        this.previewTile.setVisible(true)
      } else {
        this.previewTile.setVisible(false)
      }
    } else if (this.previewTile) {
      this.previewTile.setVisible(false)
    }

    // Continue placing if dragging
    if (this.isDragging && pointer.isDown) {
      this.onPointerDown(pointer)
    }
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    this.isDragging = false
  }

  private updatePreviewTile(): void {
    if (!this.previewTile) return
    
    // Update texture if tilemap changed
    this.previewTile.setTexture(this.getTilemapKey())
    
    // Show preview only for tile tool
    if (this.selectedTool === 'tile') {
      const cropX = ((this.selectedTileId - 1) % 4) * 64
      const cropY = Math.floor((this.selectedTileId - 1) / 4) * 64
      this.previewTile.setCrop(cropX, cropY, 64, 64)
    } else {
      this.previewTile.setVisible(false)
    }
  }

  private placeAtPosition(tileX: number, tileY: number, worldX: number, worldY: number): void {
    // Don't place on blank map unless it's been initialized
    if (this.isBlankMap) {
      this.createBlankMap()
    }

    console.log('Placing:', this.selectedTool, 'at', worldX, worldY)

    switch (this.selectedTool) {
      case 'tile':
        if (this.groundLayer) {
          this.groundLayer.putTileAt(this.selectedTileId, tileX, tileY)
          console.log('Placed tile', this.selectedTileId, 'at', tileX, tileY)
        }
        break

      case 'building':
        try {
          const assetKey = this.getAssetKey(this.currentBuilding)
          console.log('Placing building with key:', assetKey)
          const building = this.add.image(worldX, worldY, assetKey)
          building.setOrigin(0.5, 1) // Bottom-center anchor for buildings
          building.setScale(0.8)
          this.buildings.push(building)
          console.log('Building placed successfully')
        } catch (e) {
          console.error('Error placing building:', e)
        }
        break

      case 'decoration':
        try {
          const assetKey = this.getAssetKey(this.currentDecoration)
          console.log('Placing decoration with key:', assetKey)
          const decoration = this.add.image(worldX, worldY, assetKey)
          decoration.setOrigin(0.5, 0.9) // Slightly above bottom for trees/rocks
          decoration.setScale(0.6)
          this.decorations.push(decoration)
          console.log('Decoration placed successfully')
        } catch (e) {
          console.error('Error placing decoration:', e)
        }
        break

      case 'npc':
        try {
          console.log('Placing NPC:', this.currentNpcType)
          const npc = this.add.sprite(worldX, worldY, this.currentNpcType, 0)
          npc.setOrigin(0.5, 0.75)
          npc.setScale(0.5)
          this.npcs.push({ sprite: npc, path: [] })
          console.log('NPC placed successfully')
        } catch (e) {
          console.error('Error placing NPC:', e)
        }
        break
    }
  }

  private removeAtPosition(tileX: number, tileY: number): void {
    switch (this.selectedTool) {
      case 'tile':
        if (this.groundLayer) {
          this.groundLayer.putTileAt(1, tileX, tileY) // Reset to grass
        }
        break

      case 'building':
        const buildingIndex = this.buildings.findIndex(building => {
          const bTileX = Math.floor(building.x / 64)
          const bTileY = Math.floor(building.y / 64)
          return bTileX === tileX && bTileY === tileY
        })
        if (buildingIndex !== -1) {
          this.buildings[buildingIndex].destroy()
          this.buildings.splice(buildingIndex, 1)
        }
        break

      case 'decoration':
        const decorationIndex = this.decorations.findIndex(decoration => {
          const dTileX = Math.floor(decoration.x / 64)
          const dTileY = Math.floor(decoration.y / 64)
          return dTileX === tileX && dTileY === tileY
        })
        if (decorationIndex !== -1) {
          this.decorations[decorationIndex].destroy()
          this.decorations.splice(decorationIndex, 1)
        }
        break

      case 'npc':
        const npcIndex = this.npcs.findIndex(npc => {
          const nTileX = Math.floor(npc.sprite.x / 64)
          const nTileY = Math.floor(npc.sprite.y / 64)
          return nTileX === tileX && nTileY === tileY
        })
        if (npcIndex !== -1) {
          this.npcs[npcIndex].sprite.destroy()
          this.npcs.splice(npcIndex, 1)
          this.drawPaths()
        }
        break
    }
  }

  private drawPaths(): void {
    if (!this.pathGraphics) return
    
    this.pathGraphics.clear()
    this.pathGraphics.lineStyle(2, 0x00ffff)

    this.npcs.forEach(npc => {
      if (npc.path.length > 1) {
        this.pathGraphics!.beginPath()
        this.pathGraphics!.moveTo(npc.sprite.x, npc.sprite.y)
        
        npc.path.forEach(point => {
          this.pathGraphics!.lineTo(point.x, point.y)
        })
        
        this.pathGraphics!.strokePath()

        // Draw waypoint markers
        npc.path.forEach(point => {
          this.pathGraphics!.fillStyle(0x00ffff)
          this.pathGraphics!.fillCircle(point.x, point.y, 4)
        })
      }
    })
  }

}
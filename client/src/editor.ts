import Phaser from 'phaser'
import { EditorScene } from './scenes/EditorScene'

// Simple editor-specific UI handling
class SimpleEditorUI {
  private currentTool: 'tile' | 'building' | 'decoration' | 'npc' | 'delete' = 'tile'
  private currentTileId = 1
  private currentTilemap = '/Terrain/Tilemap_color1.png'
  private currentBuilding = '/Buildings/Blue Buildings/House1.png'
  private currentDecoration = '/Decorations/Trees/Tree1.png'
  private currentNpc = 'warrior'
  private tileWidth = 64
  private tileHeight = 64
  private tileColumns = 4
  private mapWidth = 20
  private mapHeight = 15
  private editorScene?: EditorScene

  constructor() {
    this.attachEventListeners()
    this.updateTileGrid()
  }

  setScene(scene: EditorScene) {
    this.editorScene = scene
  }

  private attachEventListeners(): void {
    // Tool buttons
    document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tool = (e.target as HTMLElement).getAttribute('data-tool') as any
        this.selectTool(tool)
      })
    })

    // Map buttons
    document.getElementById('new-map-btn')?.addEventListener('click', () => {
      this.mapWidth = parseInt((document.getElementById('map-width') as HTMLInputElement).value)
      this.mapHeight = parseInt((document.getElementById('map-height') as HTMLInputElement).value)
      this.editorScene?.createNewMap(this.mapWidth, this.mapHeight)
    })

    document.getElementById('load-map-btn')?.addEventListener('click', () => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json'
      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (file) {
          const reader = new FileReader()
          reader.onload = (e) => {
            try {
              const mapData = JSON.parse(e.target?.result as string)
              this.editorScene?.loadMap(mapData)
            } catch (err) {
              alert('Invalid map file')
            }
          }
          reader.readAsText(file)
        }
      }
      input.click()
    })

    // Tilemap config buttons
    document.getElementById('auto-detect-btn')?.addEventListener('click', () => {
      this.autoDetectTilemap()
    })

    document.getElementById('apply-tilemap-btn')?.addEventListener('click', () => {
      this.applyTilemapConfig()
    })

    // Tilemap selection
    document.querySelectorAll('.tilemap-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const tilemap = item.getAttribute('data-tilemap')!
        this.selectTilemap(tilemap)
      })
    })

    // Building selection
    document.querySelectorAll('[data-building]').forEach(item => {
      item.addEventListener('click', (e) => {
        const building = item.getAttribute('data-building')!
        this.selectBuilding(building)
      })
    })

    // Decoration selection
    document.querySelectorAll('[data-decoration]').forEach(item => {
      item.addEventListener('click', (e) => {
        const decoration = item.getAttribute('data-decoration')!
        this.selectDecoration(decoration)
      })
    })

    // NPC selection
    document.querySelectorAll('[data-npc]').forEach(item => {
      item.addEventListener('click', (e) => {
        const npc = item.getAttribute('data-npc')!
        this.selectNPC(npc)
      })
    })

    // Save button
    document.getElementById('save-btn')?.addEventListener('click', () => {
      this.saveMapToFile()
    })
  }

  private autoDetectTilemap(): void {
    // Create a temporary image to load the tilemap and detect dimensions
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      // For common tile sizes, try to detect the best fit
      const width = img.width
      const height = img.height
      
      // Common tile sizes
      const commonSizes = [16, 32, 48, 64, 128]
      let bestTileSize = 64
      let bestColumns = 4
      
      for (const size of commonSizes) {
        if (width % size === 0 && height % size === 0) {
          const cols = width / size
          const rows = height / size
          // Prefer square-ish grids or common patterns
          if (cols >= 2 && cols <= 32 && rows >= 2 && rows <= 32) {
            bestTileSize = size
            bestColumns = cols
            break
          }
        }
      }
      
      // Update UI
      (document.getElementById('tile-width') as HTMLInputElement).value = bestTileSize.toString()
      (document.getElementById('tile-height') as HTMLInputElement).value = bestTileSize.toString()
      (document.getElementById('tile-columns') as HTMLInputElement).value = bestColumns.toString()
      
      alert(`Auto-detected: ${bestTileSize}x${bestTileSize} tiles, ${bestColumns} columns\nImage size: ${width}x${height}`)
    }
    img.src = this.currentTilemap
  }

  private applyTilemapConfig(): void {
    this.tileWidth = parseInt((document.getElementById('tile-width') as HTMLInputElement).value)
    this.tileHeight = parseInt((document.getElementById('tile-height') as HTMLInputElement).value)
    this.tileColumns = parseInt((document.getElementById('tile-columns') as HTMLInputElement).value)
    
    this.updateTileGrid()
    this.editorScene?.updateTilemapConfig(this.tileWidth, this.tileHeight, this.tileColumns)
  }

  private saveMapToFile(): void {
    const mapData = this.editorScene?.getMapData()
    if (!mapData) {
      alert('No map to save!')
      return
    }
    
    const jsonData = JSON.stringify(mapData, null, 2)
    const blob = new Blob([jsonData], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    
    const a = document.createElement('a')
    a.href = url
    a.download = `map_${Date.now()}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    
    console.log('Map saved as file!')
  }

  private selectTool(tool: 'tile' | 'building' | 'decoration' | 'npc' | 'delete'): void {
    this.currentTool = tool
    
    // Update UI
    document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
      btn.classList.remove('active')
    })
    document.querySelector(`[data-tool="${tool}"]`)?.classList.add('active')
    
    this.editorScene?.setTool(tool)
  }

  private selectTilemap(tilemapPath: string): void {
    this.currentTilemap = tilemapPath
    
    // Update UI
    document.querySelectorAll('.tilemap-item').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-tilemap="${tilemapPath}"]`)?.classList.add('selected')
    
    this.updateTileGrid()
    this.editorScene?.setTilemap(tilemapPath)
  }

  private selectBuilding(buildingPath: string): void {
    this.currentBuilding = buildingPath
    
    // Update UI
    document.querySelectorAll('[data-building]').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-building="${buildingPath}"]`)?.classList.add('selected')
    
    this.editorScene?.setBuilding(buildingPath)
  }

  private selectDecoration(decorationPath: string): void {
    this.currentDecoration = decorationPath
    
    // Update UI
    document.querySelectorAll('[data-decoration]').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-decoration="${decorationPath}"]`)?.classList.add('selected')
    
    this.editorScene?.setDecoration(decorationPath)
  }

  private selectNPC(npcType: string): void {
    this.currentNpc = npcType
    
    // Update UI
    document.querySelectorAll('[data-npc]').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-npc="${npcType}"]`)?.classList.add('selected')
    
    this.editorScene?.setNPC(npcType)
  }

  private updateTileGrid(): void {
    const grid = document.getElementById('tile-grid')
    if (!grid) return
    
    grid.innerHTML = ''
    
    // Calculate rows based on total tiles and columns
    const maxTiles = Math.min(64, this.tileColumns * 8) // Limit display tiles
    const rows = Math.ceil(maxTiles / this.tileColumns)
    
    // Update grid CSS to match current column count
    grid.style.gridTemplateColumns = `repeat(${this.tileColumns}, 60px)`
    
    // Create tiles based on current configuration
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < this.tileColumns; x++) {
        const tileId = y * this.tileColumns + x + 1
        if (tileId > maxTiles) break
        
        const tile = document.createElement('div')
        tile.className = 'tile-item'
        if (tileId === this.currentTileId) {
          tile.classList.add('selected')
        }
        
        // Set background to show specific tile from tilemap
        const bgPosX = -(x * this.tileWidth)
        const bgPosY = -(y * this.tileHeight)
        tile.style.backgroundImage = `url('${this.currentTilemap}')`
        tile.style.backgroundPosition = `${bgPosX}px ${bgPosY}px`
        
        // Calculate scale to fit in 60px display size
        const scale = 60 / this.tileWidth
        const scaledImageWidth = this.tileColumns * this.tileWidth * scale
        const scaledImageHeight = rows * this.tileHeight * scale
        tile.style.backgroundSize = `${scaledImageWidth}px ${scaledImageHeight}px`
        
        tile.addEventListener('click', () => {
          this.selectTile(tileId)
        })
        
        grid.appendChild(tile)
      }
    }
  }

  private selectTile(tileId: number): void {
    this.currentTileId = tileId
    
    // Update UI
    document.querySelectorAll('.tile-item').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelectorAll('.tile-item')[tileId - 1]?.classList.add('selected')
    
    this.editorScene?.setTileId(tileId)
  }

  // Getters for scene
  getCurrentTool() { return this.currentTool }
  getCurrentTileId() { return this.currentTileId }
  getCurrentTilemap() { return this.currentTilemap }
  getCurrentBuilding() { return this.currentBuilding }
  getCurrentDecoration() { return this.currentDecoration }
  getCurrentNpc() { return this.currentNpc }
}

// Initialize Phaser game
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'editor-canvas',
  width: '100%',
  height: '100%',
  backgroundColor: '#0d0f14',
  scene: [EditorScene],
  physics: { default: 'arcade' },
  pixelArt: true,
  antialias: false
}

const ui = new SimpleEditorUI()
const game = new Phaser.Game(config)

// Connect UI to scene when ready
game.events.once('ready', () => {
  setTimeout(() => {
    const scene = game.scene.getScene('editor') as EditorScene
    if (scene) {
      ui.setScene(scene)
      scene.setUI(ui)
    }
  }, 100)
})
export interface EditorUICallbacks {
  onToolChange: (tool: 'tile' | 'building' | 'decoration' | 'npc' | 'delete') => void
  onTileSelect: (tileId: number) => void
  onTilemapSelect: (tilemapPath: string) => void
  onBuildingSelect: (buildingPath: string) => void
  onDecorationSelect: (decorationPath: string) => void
  onNpcSelect: (npcType: string) => void
  onNewMap: () => void
  onLoadMap: () => void
  onSave: () => void
}

export class EditorUI {
  private currentTool: 'tile' | 'building' | 'decoration' | 'npc' | 'delete' = 'tile'
  private currentTileId = 1
  private currentTilemap = '/Terrain/Tilemap_color1.png'
  private currentBuilding = '/Buildings/Blue Buildings/House1.png'
  private currentDecoration = '/Decorations/Trees/Tree1.png'
  private currentNpc = 'warrior'
  private callbacks: EditorUICallbacks

  constructor(callbacks: EditorUICallbacks) {
    this.callbacks = callbacks
    this.createUI()
  }

  private createUI(): void {
    // Replace app with editor layout
    const app = document.getElementById('app')!
    app.innerHTML = ''
    app.style.display = 'flex'
    app.style.flexDirection = 'row'
    app.style.justifyContent = 'flex-start'
    app.style.alignItems = 'stretch'
    app.style.width = '100%'
    app.style.height = '100%'
    app.className = 'editor-layout'
    
    // Sidebar
    const sidebar = document.createElement('div')
    sidebar.className = 'editor-sidebar'
    sidebar.innerHTML = this.createSidebarHTML()
    
    // Canvas container
    const canvasContainer = document.createElement('div')
    canvasContainer.className = 'editor-canvas'
    canvasContainer.id = 'editor-canvas'
    
    app.appendChild(sidebar)
    app.appendChild(canvasContainer)
    
    this.attachEventListeners()
    this.updateTileGrid()
  }

  private createSidebarHTML(): string {
    return `
      <div class="editor-section">
        <h3>Map</h3>
        <div class="tool-buttons">
          <button class="tool-btn" id="new-map-btn">New Blank Map</button>
          <button class="tool-btn" id="load-map-btn">Load Map</button>
        </div>
      </div>

      <div class="editor-section">
        <h3>Tools</h3>
        <div class="tool-buttons">
          <button class="tool-btn active" data-tool="tile">Tile</button>
          <button class="tool-btn" data-tool="building">Building</button>
          <button class="tool-btn" data-tool="decoration">Decoration</button>
          <button class="tool-btn" data-tool="npc">NPC</button>
          <button class="tool-btn delete" data-tool="delete">Delete</button>
        </div>
      </div>

      <div class="editor-section">
        <h3>Terrain</h3>
        <div class="tilemap-browser">
          <div class="tilemap-item selected" data-tilemap="/Terrain/Tilemap_color1.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Tilemap_color1.png')"></div>
            <span>Grass (Color 1)</span>
          </div>
          <div class="tilemap-item" data-tilemap="/Terrain/Tilemap_color2.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Tilemap_color2.png')"></div>
            <span>Grass (Color 2)</span>
          </div>
          <div class="tilemap-item" data-tilemap="/Terrain/Tilemap_color3.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Tilemap_color3.png')"></div>
            <span>Desert</span>
          </div>
          <div class="tilemap-item" data-tilemap="/Terrain/Tilemap_color4.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Tilemap_color4.png')"></div>
            <span>Winter</span>
          </div>
          <div class="tilemap-item" data-tilemap="/Terrain/Tilemap_color5.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Tilemap_color5.png')"></div>
            <span>Autumn</span>
          </div>
          <div class="tilemap-item" data-tilemap="/Terrain/Water Background color.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Water Background color.png')"></div>
            <span>Water Background</span>
          </div>
          <div class="tilemap-item" data-tilemap="/Terrain/Water Foam.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Water Foam.png')"></div>
            <span>Water Foam</span>
          </div>
          <div class="tilemap-item" data-tilemap="/Terrain/Shadow.png">
            <div class="tilemap-preview" style="background-image: url('/Terrain/Shadow.png')"></div>
            <span>Shadows</span>
          </div>
        </div>
      </div>

      <div class="editor-section">
        <h3>Tiles</h3>
        <div class="tile-grid" id="tile-grid">
          <!-- Tiles will be populated here -->
        </div>
      </div>

      <div class="editor-section">
        <h3>Buildings</h3>
        <div class="npc-list" id="buildings-list">
          <div class="npc-item" data-building="/Buildings/Blue Buildings/House1.png">
            <div class="npc-preview" style="background-image: url('/Buildings/Blue Buildings/House1.png'); background-size: contain;"></div>
            <span>House 1</span>
          </div>
          <div class="npc-item" data-building="/Buildings/Blue Buildings/House2.png">
            <div class="npc-preview" style="background-image: url('/Buildings/Blue Buildings/House2.png'); background-size: contain;"></div>
            <span>House 2</span>
          </div>
          <div class="npc-item" data-building="/Buildings/Blue Buildings/Castle.png">
            <div class="npc-preview" style="background-image: url('/Buildings/Blue Buildings/Castle.png'); background-size: contain;"></div>
            <span>Castle</span>
          </div>
          <div class="npc-item" data-building="/Buildings/Blue Buildings/Tower.png">
            <div class="npc-preview" style="background-image: url('/Buildings/Blue Buildings/Tower.png'); background-size: contain;"></div>
            <span>Tower</span>
          </div>
          <div class="npc-item" data-building="/Buildings/Blue Buildings/Barracks.png">
            <div class="npc-preview" style="background-image: url('/Buildings/Blue Buildings/Barracks.png'); background-size: contain;"></div>
            <span>Barracks</span>
          </div>
        </div>
      </div>

      <div class="editor-section">
        <h3>Decorations</h3>
        <div class="npc-list" id="decorations-list">
          <div class="npc-item" data-decoration="/Decorations/Trees/Tree1.png">
            <div class="npc-preview" style="background-image: url('/Decorations/Trees/Tree1.png'); background-size: contain;"></div>
            <span>Tree 1</span>
          </div>
          <div class="npc-item" data-decoration="/Decorations/Trees/Tree2.png">
            <div class="npc-preview" style="background-image: url('/Decorations/Trees/Tree2.png'); background-size: contain;"></div>
            <span>Tree 2</span>
          </div>
          <div class="npc-item" data-decoration="/Decorations/Rocks/Rock1.png">
            <div class="npc-preview" style="background-image: url('/Decorations/Rocks/Rock1.png'); background-size: contain;"></div>
            <span>Rock 1</span>
          </div>
          <div class="npc-item" data-decoration="/Decorations/Rocks/Rock2.png">
            <div class="npc-preview" style="background-image: url('/Decorations/Rocks/Rock2.png'); background-size: contain;"></div>
            <span>Rock 2</span>
          </div>
          <div class="npc-item" data-decoration="/Decorations/Bushes/Bushe1.png">
            <div class="npc-preview" style="background-image: url('/Decorations/Bushes/Bushe1.png'); background-size: contain;"></div>
            <span>Bush 1</span>
          </div>
          <div class="npc-item" data-decoration="/Decorations/Water Rocks/Water Rocks_01.png">
            <div class="npc-preview" style="background-image: url('/Decorations/Water Rocks/Water Rocks_01.png'); background-size: contain;"></div>
            <span>Water Rock</span>
          </div>
        </div>
      </div>

      <div class="editor-section">
        <h3>NPCs</h3>
        <div class="npc-list">
          <div class="npc-item" data-npc="warrior">
            <div class="npc-preview" style="background-image: url('/Units/Blue Units/Warrior/Warrior_Idle.png'); background-position: 0 0; background-size: 600% 100%;"></div>
            <span>Warrior</span>
          </div>
          <div class="npc-item" data-npc="archer">
            <div class="npc-preview" style="background-image: url('/Units/Green Units/Archer/Archer_Idle.png'); background-position: 0 0; background-size: 600% 100%;"></div>
            <span>Archer</span>
          </div>
          <div class="npc-item" data-npc="mage">
            <div class="npc-preview" style="background-image: url('/Units/Purple Units/Mage/Mage_Idle.png'); background-position: 0 0; background-size: 600% 100%;"></div>
            <span>Mage</span>
          </div>
        </div>
      </div>

      <div class="editor-section">
        <button class="tool-btn" id="save-btn" style="width: 100%; background: #0066cc;">Save Map</button>
      </div>
    `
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
      this.callbacks.onNewMap()
    })

    document.getElementById('load-map-btn')?.addEventListener('click', () => {
      this.callbacks.onLoadMap()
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
      this.callbacks.onSave()
    })
  }

  private selectTool(tool: 'tile' | 'building' | 'decoration' | 'npc' | 'delete'): void {
    this.currentTool = tool
    
    // Update UI
    document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
      btn.classList.remove('active')
    })
    document.querySelector(`[data-tool="${tool}"]`)?.classList.add('active')
    
    this.callbacks.onToolChange(tool)
  }

  private selectBuilding(buildingPath: string): void {
    this.currentBuilding = buildingPath
    
    // Update UI
    document.querySelectorAll('[data-building]').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-building="${buildingPath}"]`)?.classList.add('selected')
    
    this.callbacks.onBuildingSelect(buildingPath)
  }

  private selectDecoration(decorationPath: string): void {
    this.currentDecoration = decorationPath
    
    // Update UI
    document.querySelectorAll('[data-decoration]').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-decoration="${decorationPath}"]`)?.classList.add('selected')
    
    this.callbacks.onDecorationSelect(decorationPath)
  }

  private selectTilemap(tilemapPath: string): void {
    this.currentTilemap = tilemapPath
    
    // Update UI
    document.querySelectorAll('.tilemap-item').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-tilemap="${tilemapPath}"]`)?.classList.add('selected')
    
    this.updateTileGrid()
    this.callbacks.onTilemapSelect(tilemapPath)
  }

  private selectNPC(npcType: string): void {
    // Update UI
    document.querySelectorAll('.npc-item').forEach(item => {
      item.classList.remove('selected')
    })
    document.querySelector(`[data-npc="${npcType}"]`)?.classList.add('selected')
    
    this.callbacks.onNpcSelect(npcType)
  }

  private updateTileGrid(): void {
    const grid = document.getElementById('tile-grid')
    if (!grid) return
    
    grid.innerHTML = ''
    
    // Create 4x4 grid of tiles for current tilemap
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const tileId = y * 4 + x + 1
        const tile = document.createElement('div')
        tile.className = 'tile-item'
        if (tileId === this.currentTileId) {
          tile.classList.add('selected')
        }
        
        // Set background to show specific tile from tilemap
        const bgPosX = -(x * 64)
        const bgPosY = -(y * 64)
        tile.style.backgroundImage = `url('${this.currentTilemap}')`
        tile.style.backgroundPosition = `${bgPosX}px ${bgPosY}px`
        tile.style.backgroundSize = '240px 240px' // 4x scale of 64px tiles
        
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
    
    this.callbacks.onTileSelect(tileId)
  }

  getCurrentTool(): 'tile' | 'building' | 'decoration' | 'npc' | 'delete' {
    return this.currentTool
  }

  getCurrentBuilding(): string {
    return this.currentBuilding
  }

  getCurrentDecoration(): string {
    return this.currentDecoration
  }

  getCurrentNpc(): string {
    return this.currentNpc
  }

  getCurrentTileId(): number {
    return this.currentTileId
  }

  getCurrentTilemap(): string {
    return this.currentTilemap
  }

  destroy(): void {
    // Reset app layout for game
    const app = document.getElementById('app')!
    app.innerHTML = ''
    app.style.display = 'flex'
    app.style.justifyContent = 'center'
    app.style.alignItems = 'center'
  }
}
import Phaser from 'phaser'
import { TileMapModel } from '../model/TileMapModel'
import { ChunkRenderer } from '../render/ChunkRenderer'
import { EditorUI } from '../ui/EditorUI'
import { EditorState } from '../state/EditorState'
import { ToolManager } from '../tools/ToolManager'
import { BrushTool } from '../tools/BrushTool'
import { EraserTool } from '../tools/EraserTool'
import { FillTool } from '../tools/FillTool'
import { UndoRedoManager } from '../state/UndoRedo'
import { ObjectRenderer } from '../render/ObjectRenderer'
import { StampTool } from '../tools/StampTool'
import { exportMap, downloadJSON, importMap } from '../io/MapIO'
import { CollisionGrid } from '../model/CollisionGrid'
import { CollisionTool } from '../tools/CollisionTool'
import { SpawnModel } from '../model/SpawnModel'
import { PlayerSpawnTool } from '../tools/PlayerSpawnTool'
import { NpcSpawnTool } from '../tools/NpcSpawnTool'
import { EnhancedNPCTool } from '../tools/EnhancedNPCTool'
import { initializeDefaultTemplates } from '../data/DefaultTemplates'
import { ComponentRegistry } from '../../game/npc/core/ComponentRegistry'
export class EditorScene extends Phaser.Scene {
  private state!: EditorState
  private model!: TileMapModel
  private mapRenderer!: ChunkRenderer
  private ui!: EditorUI
  private statusEl!: HTMLElement
  private tools!: ToolManager
  private undo!: UndoRedoManager
  private objects!: ObjectRenderer
  private selectedBuildingKey?: string
  private collision!: CollisionGrid
  private collisionOverlay!: Phaser.GameObjects.Graphics
  private spawns!: SpawnModel
  private enhancedNPCTool!: EnhancedNPCTool

  constructor() {
    super('EditorScene')
  }

  preload(): void {
    // Load assets directly - simpler and more reliable
    const basePath = '/Tiny Swords (Free Pack)'
    
    // Terrain tilesets
    this.load.image('tiles_color1', `${basePath}/Terrain/Tilemap_color1.png`)
    this.load.image('tiles_color2', `${basePath}/Terrain/Tilemap_color2.png`)
    this.load.image('tiles_color3', `${basePath}/Terrain/Tilemap_color3.png`)
    this.load.image('tiles_color4', `${basePath}/Terrain/Tilemap_color4.png`)
    this.load.image('tiles_color5', `${basePath}/Terrain/Tilemap_color5.png`)
    this.load.image('tiles_water', `${basePath}/Terrain/Water Background color.png`)
    this.load.image('tiles_foam', `${basePath}/Terrain/Water Foam.png`)
    this.load.image('tiles_shadow', `${basePath}/Terrain/Shadow.png`)

    // Buildings - Blue
    this.load.image('house1', `${basePath}/Buildings/Blue Buildings/House1.png`)
    this.load.image('house2', `${basePath}/Buildings/Blue Buildings/House2.png`)
    this.load.image('house3', `${basePath}/Buildings/Blue Buildings/House3.png`)
    this.load.image('castle', `${basePath}/Buildings/Blue Buildings/Castle.png`)
    this.load.image('tower', `${basePath}/Buildings/Blue Buildings/Tower.png`)
    this.load.image('barracks', `${basePath}/Buildings/Blue Buildings/Barracks.png`)
    this.load.image('monastery', `${basePath}/Buildings/Blue Buildings/Monastery.png`)
    this.load.image('archery', `${basePath}/Buildings/Blue Buildings/Archery.png`)

    // Buildings - Red
    this.load.image('house1_red', `${basePath}/Buildings/Red Buildings/House1.png`)
    this.load.image('house2_red', `${basePath}/Buildings/Red Buildings/House2.png`)
    this.load.image('castle_red', `${basePath}/Buildings/Red Buildings/Castle.png`)
    this.load.image('tower_red', `${basePath}/Buildings/Red Buildings/Tower.png`)

    // Decorations
    this.load.image('tree1', `${basePath}/Decorations/Trees/Tree1.png`)
    this.load.image('tree2', `${basePath}/Decorations/Trees/Tree2.png`)
    this.load.image('tree3', `${basePath}/Decorations/Trees/Tree3.png`)
    this.load.image('tree4', `${basePath}/Decorations/Trees/Tree4.png`)
    this.load.image('rock1', `${basePath}/Decorations/Rocks/Rock1.png`)
    this.load.image('rock2', `${basePath}/Decorations/Rocks/Rock2.png`)
    this.load.image('rock3', `${basePath}/Decorations/Rocks/Rock3.png`)
    this.load.image('rock4', `${basePath}/Decorations/Rocks/Rock4.png`)
    this.load.image('bush1', `${basePath}/Decorations/Bushes/Bushe1.png`)
    this.load.image('bush2', `${basePath}/Decorations/Bushes/Bushe2.png`)
    this.load.image('bush3', `${basePath}/Decorations/Bushes/Bushe3.png`)
    this.load.image('bush4', `${basePath}/Decorations/Bushes/Bushe4.png`)
    this.load.image('waterrock1', `${basePath}/Decorations/Water Rocks/Water Rocks_01.png`)
    this.load.image('waterrock2', `${basePath}/Decorations/Water Rocks/Water Rocks_02.png`)
    this.load.image('waterrock3', `${basePath}/Decorations/Water Rocks/Water Rocks_03.png`)
    this.load.image('waterrock4', `${basePath}/Decorations/Water Rocks/Water Rocks_04.png`)

    // Units - spritesheets
    this.load.spritesheet('warrior', `${basePath}/Units/Blue Units/Warrior/Warrior_Idle.png`, { frameWidth: 192, frameHeight: 192 })
    this.load.spritesheet('warrior_run', `${basePath}/Units/Blue Units/Warrior/Warrior_Run.png`, { frameWidth: 192, frameHeight: 192 })
    this.load.spritesheet('archer', `${basePath}/Units/Blue Units/Archer/Archer_Idle.png`, { frameWidth: 192, frameHeight: 192 })
    this.load.spritesheet('archer_run', `${basePath}/Units/Blue Units/Archer/Archer_Run.png`, { frameWidth: 192, frameHeight: 192 })
    this.load.spritesheet('mage', `${basePath}/Units/Green Units/Mage/Mage_Idle.png`, { frameWidth: 192, frameHeight: 192 })
    this.load.spritesheet('mage_run', `${basePath}/Units/Green Units/Mage/Mage_Run.png`, { frameWidth: 192, frameHeight: 192 })
    this.load.spritesheet('sheep_idle', `${basePath}/Decorations/Sheep/Sheep_Idle.png`, { frameWidth: 192, frameHeight: 192 })
    this.load.spritesheet('sheep_move', `${basePath}/Decorations/Sheep/Sheep_Move.png`, { frameWidth: 192, frameHeight: 192 })
  }

  create(): void {
    // Initialize NPC templates first
    initializeDefaultTemplates()
    
    // Make ComponentRegistry available globally for EnhancedNPCTool
    ;(window as any).ComponentRegistry = ComponentRegistry
    
    // State & model
    this.state = new EditorState()
    this.model = new TileMapModel({
      tileWidth: 64,
      tileHeight: 64,
      width: 128,
      height: 128,
      defaultTile: 0,
    })
    this.state.setActiveMap(this.model)
    // Register terrain tilesets 
    {
      const tilesetKeys = ['tiles_color1', 'tiles_color2', 'tiles_color3', 'tiles_color4', 'tiles_color5']
      let firstgid = 1
      
      for (const key of tilesetKeys) {
        const tex = this.textures.get(key)
        if (!tex) continue
        
        const src = tex.getSourceImage() as HTMLImageElement
        const imgWidth = src.width
        const imgHeight = src.height
        const tileWidth = 64
        const tileHeight = 64
        const columns = Math.floor(imgWidth / tileWidth)
        const rows = Math.floor(imgHeight / tileHeight)
        const tilecount = columns * rows
        
        
        this.state.tilesets.add({
          key,
          src: `/Tiny Swords (Free Pack)/Terrain/${key.replace('tiles_', '').replace('color', 'Tilemap_color')}.png`,
          tileWidth: tileWidth,
          tileHeight: tileHeight,
          columns,
          rows,
          firstgid,
          tilecount
        })
        firstgid += tilecount
      }
    }

    // Renderer
    this.mapRenderer = new ChunkRenderer(this, this.model, this.state.tilesets.all())
    this.mapRenderer.redrawAll()
    this.objects = new ObjectRenderer(this)
    // Collision grid & overlay
    this.collision = new CollisionGrid(this.model.width, this.model.height)
    this.collisionOverlay = this.add.graphics()
    this.collisionOverlay.setDepth(9999)
    // Spawns
    this.spawns = new SpawnModel()
    
    // Enhanced NPC tool
    this.enhancedNPCTool = new EnhancedNPCTool(this.spawns)

    // Tools
    this.tools = new ToolManager()
    this.undo = new UndoRedoManager()
    this.tools.setActive(new BrushTool(this.state, this.model, this.mapRenderer, this.undo))

    // UI
    this.ui = new EditorUI(
      this.state,
      this.model,
      () => {
        this.mapRenderer.redrawAll()
      },
      (w: number, h: number) => {
        this.model.resize(w, h)
        this.collision.resize(w, h)
        this.mapRenderer.recreate()
        this.mapRenderer.redrawAll()
        // Recenter camera
        const cam = this.cameras.main
        const worldW = this.model.width * this.model.tileWidth
        const worldH = this.model.height * this.model.tileHeight
        cam.setBounds(0, 0, worldW, worldH)
        const viewWorldW = cam.width / cam.zoom
        const viewWorldH = cam.height / cam.zoom
        cam.setScroll((worldW - viewWorldW) / 2, (worldH - viewWorldH) / 2)
      },
      (tool) => {
        if (tool === 'brush') this.tools.setActive(new BrushTool(this.state, this.model, this.mapRenderer, this.undo))
        else if (tool === 'eraser') this.tools.setActive(new EraserTool(this.state, this.model, this.mapRenderer, this.undo))
        else if (tool === 'fill') this.tools.setActive(new FillTool(this.state, this.model, this.mapRenderer, this.undo))
        else if (tool === 'select') this.tools.setActive(new StampTool(this.objects, () => this.selectedBuildingKey))
        else if ((tool as any) === 'collision') this.tools.setActive(new CollisionTool(this.collision, this.collisionOverlay, this.model.tileWidth, this.model.tileHeight))
        else if ((tool as any) === 'playerSpawn') this.tools.setActive(new PlayerSpawnTool(this.spawns))
        else if ((tool as any) === 'npcSpawn') this.tools.setActive(this.enhancedNPCTool)
      },
      (templateId: string | null) => this.enhancedNPCTool.setSelectedTemplate(templateId),
      () => this.undo.undo(this.model, this.mapRenderer),
      () => this.undo.redo(this.model, this.mapRenderer),
      (key: string) => { this.selectedBuildingKey = key }
    )
    this.statusEl = document.getElementById('status') as HTMLElement
    // React to tilesets reload (from file browser scan)
    window.addEventListener('editor:tilesetsReload', () => {
      this.mapRenderer.setTilesets(this.state.tilesets.all())
      this.mapRenderer.recreate()
      this.mapRenderer.redrawAll()
    })
    // Selecting an asset from file browser -> ensure texture exists and switch to stamp
    window.addEventListener('editor:selectAsset', (e: Event) => {
      const detail = (e as CustomEvent).detail as { key: string; src: string }
      const key = detail.key
      const src = detail.src
      const place = () => {
        this.selectedBuildingKey = key
        // Switch to stamp tool
        this.tools.setActive(new StampTool(this.objects, () => this.selectedBuildingKey))
      }
      if (this.textures.exists(key)) {
        place()
      } else {
        this.load.image(key, src)
        this.load.once('complete', () => place())
        this.load.start()
      }
    })
    // Save/Load handlers
    window.addEventListener('editor:save', () => {
      const data = exportMap(this.state, this.model)
      // @ts-ignore extend
      data.objects = this.objects.getObjects()
      // @ts-ignore extend
      data.collisions = this.collision.encode()
      // @ts-ignore extend
      data.playerSpawns = this.spawns.playerSpawns
      // @ts-ignore extend
      data.npcs = this.spawns.npcSpawns
      // @ts-ignore extend
      data.enhancedNPCs = this.enhancedNPCTool.exportNPCs()
      downloadJSON('map.json', data)
    })
    window.addEventListener('editor:load', async () => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json,application/json'
      input.onchange = async () => {
        const file = input.files?.[0]
        if (!file) return
        const data = await importMap(file, this.state, this.model)
        this.mapRenderer.recreate()
        this.mapRenderer.redrawAll()
        if ((data as any).objects) this.objects.load((data as any).objects)
        if ((data as any).collisions) {
          this.collision.decode((data as any).collisions as number[][])
          this.collisionOverlay.clear()
          this.collisionOverlay.fillStyle(0xff3b30, 0.35)
          for (let y = 0; y < this.collision.height; y++) {
            for (let x = 0; x < this.collision.width; x++) {
              if (this.collision.get(x, y)) {
                this.collisionOverlay.fillRect(x * this.model.tileWidth, y * this.model.tileHeight, this.model.tileWidth, this.model.tileHeight)
              }
            }
          }
        }
        if ((data as any).playerSpawns) this.spawns.playerSpawns = (data as any).playerSpawns
        if ((data as any).npcs) this.spawns.npcSpawns = (data as any).npcs
        if ((data as any).enhancedNPCs) this.enhancedNPCTool.loadNPCs((data as any).enhancedNPCs)
      }
      input.click()
    })

    // Camera & input
    const cam = this.cameras.main
    cam.setZoom(1) // 1:1 pixels to start; user can wheel-zoom
    cam.setRoundPixels(true)
    // Center camera on map regardless of size
    const worldW = this.model.width * this.model.tileWidth
    const worldH = this.model.height * this.model.tileHeight
    const viewW = cam.width
    const viewH = cam.height
    const viewWorldW = viewW / cam.zoom
    const viewWorldH = viewH / cam.zoom
    if (worldW > viewWorldW || worldH > viewWorldH) {
      cam.setBounds(0, 0, worldW, worldH)
    } else {
      cam.setBounds(0, 0, 0, 0)
    }
    cam.setScroll((worldW - viewWorldW) / 2, (worldH - viewWorldH) / 2)

    let isPanning = false
    let lastX = 0, lastY = 0

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.rightButtonDown()) {
        isPanning = true
        lastX = p.x
        lastY = p.y
      } else if (p.leftButtonDown()) {
        const world = new Phaser.Math.Vector2(p.worldX, p.worldY)
        const tx = Math.floor(world.x / this.model.tileWidth)
        const ty = Math.floor(world.y / this.model.tileHeight)
        this.tools.pointerDown(tx, ty)
      }
    })
    this.input.on('pointerup', () => {
      isPanning = false
      this.tools.pointerUp()
    })
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (isPanning) {
        const dx = p.x - lastX
        const dy = p.y - lastY
        cam.scrollX -= dx / cam.zoom
        cam.scrollY -= dy / cam.zoom
        lastX = p.x
        lastY = p.y
      } else if (p.leftButtonDown()) {
        const tx = Math.floor(p.worldX / this.model.tileWidth)
        const ty = Math.floor(p.worldY / this.model.tileHeight)
        this.tools.pointerMove(tx, ty)
      }
      const wx = Math.floor(p.worldX / this.model.tileWidth)
      const wy = Math.floor(p.worldY / this.model.tileHeight)
      this.statusEl.textContent = `x:${wx} y:${wy} zoom:${cam.zoom.toFixed(2)}`
    })
    this.input.on('wheel', (p: any, _dx: number, dy: number) => {
      // Zoom to cursor position
      const pointer = this.input.activePointer
      const worldX = cam.scrollX + pointer.x / cam.zoom
      const worldY = cam.scrollY + pointer.y / cam.zoom
      const factor = dy > 0 ? 0.9 : 1.1
      const next = Phaser.Math.Clamp(cam.zoom * factor, 0.5, 8)
      cam.setZoom(next)
      cam.scrollX = worldX - pointer.x / cam.zoom
      cam.scrollY = worldY - pointer.y / cam.zoom
    })
    // Zoom with +/- keys and quick tool shortcuts
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') {
        const pointer = this.input.activePointer
        const worldX = cam.scrollX + pointer.x / cam.zoom
        const worldY = cam.scrollY + pointer.y / cam.zoom
        const next = Phaser.Math.Clamp(cam.zoom * 1.1, 0.5, 8)
        cam.setZoom(next)
        cam.scrollX = worldX - pointer.x / cam.zoom
        cam.scrollY = worldY - pointer.y / cam.zoom
      } else if (e.key === '-' || e.key === '_') {
        const pointer = this.input.activePointer
        const worldX = cam.scrollX + pointer.x / cam.zoom
        const worldY = cam.scrollY + pointer.y / cam.zoom
        const next = Phaser.Math.Clamp(cam.zoom * 0.9, 0.5, 8)
        cam.setZoom(next)
        cam.scrollX = worldX - pointer.x / cam.zoom
        cam.scrollY = worldY - pointer.y / cam.zoom
      } else if (e.key.toLowerCase() === 'c') {
        this.tools.setActive(new CollisionTool(this.collision, this.collisionOverlay, this.model.tileWidth, this.model.tileHeight))
      } else if (e.key === '1') {
        this.tools.setActive(new BrushTool(this.state, this.model, this.mapRenderer, this.undo))
      } else if (e.key === '2') {
        this.tools.setActive(new EraserTool(this.state, this.model, this.mapRenderer, this.undo))
      } else if (e.key === '3') {
        this.tools.setActive(new FillTool(this.state, this.model, this.mapRenderer, this.undo))
      }
    })

    // Add spawn marker visuals and selection
    const markerGroup = this.add.group()
    const redrawMarkers = () => {
      markerGroup.clear(true, true)
      // Player spawns - green
      for (let i = 0; i < this.spawns.playerSpawns.length; i++) {
        const s = this.spawns.playerSpawns[i]
        const cx = s.x * this.model.tileWidth + this.model.tileWidth / 2
        const cy = s.y * this.model.tileHeight + this.model.tileHeight / 2
        const c = this.add.circle(cx, cy, Math.max(6, this.model.tileWidth * 0.2), 0x3ccf4e, 0.7).setDepth(9998)
        c.setData('sel', { type: 'player', index: i, x: s.x, y: s.y })
        c.setInteractive({ useHandCursor: true })
        c.on('pointerdown', () => {
          window.dispatchEvent(new CustomEvent('editor:selectSpawn', { detail: { type: 'player', index: i, x: s.x, y: s.y } }))
        })
        markerGroup.add(c)
      }
      // NPC spawns - orange
      for (const n of this.spawns.npcSpawns) {
        const cx = n.x * this.model.tileWidth + this.model.tileWidth / 2
        const cy = n.y * this.model.tileHeight + this.model.tileHeight / 2
        const c = this.add.circle(cx, cy, Math.max(6, this.model.tileWidth * 0.2), 0xffa24a, 0.7).setDepth(9998)
        c.setData('sel', { type: 'npc', id: n.id, kind: n.kind, spriteKey: n.spriteKey, hp: n.stats.hp, attack: n.stats.attack, speed: n.stats.speed, aiType: n.aiType, faction: n.faction, lootTable: n.lootTable })
        c.setInteractive({ useHandCursor: true })
        c.on('pointerdown', () => {
          window.dispatchEvent(new CustomEvent('editor:selectSpawn', { detail: c.getData('sel') }))
        })
        markerGroup.add(c)
      }
    }
    window.addEventListener('editor:spawnsChanged', () => redrawMarkers())
    window.addEventListener('editor:updateNpc', (e: Event) => {
      const { id, update } = (e as CustomEvent).detail as { id: string; update: any }
      
      // Update enhanced NPC if it exists
      this.enhancedNPCTool.updateNPC(id, update)
      
      // Also update spawn model for compatibility
      if (update && update.stats) {
        this.spawns.updateNpc(id, { stats: { ...this.spawns.npcSpawns.find(n => n.id === id)?.stats, ...update.stats } as any })
      }
      this.spawns.updateNpc(id, update)
      redrawMarkers()
    })
    window.addEventListener('editor:deleteSpawn', (e: Event) => {
      const d = (e as CustomEvent).detail as any
      if (d.type === 'player') this.spawns.removePlayer(d.index)
      else if (d.type === 'npc') {
        this.spawns.removeNpc(d.id)
        this.enhancedNPCTool.removeNPC(d.id)
      }
      window.dispatchEvent(new CustomEvent('editor:spawnsChanged'))
    })
    redrawMarkers()
  }
}


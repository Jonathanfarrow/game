import { EditorState } from '../state/EditorState'
import { TileMapModel } from '../model/TileMapModel'
import { PalettePanel } from './PalettePanel'
import { LayersPanel } from './LayersPanel'
import { TilesetList } from './TilesetList'
import { BuildingsPanel } from './BuildingsPanel'
import { FileBrowser } from './FileBrowser'
import { PropertiesPanel } from './PropertiesPanel'
// Removed old NPC UI components - using NPCPropertiesPanel now
import { QuestDesignerPanel } from './QuestDesignerPanel'
import { ProceduralPanel } from './ProceduralPanel'
import { QuestAssignmentPanel } from './QuestAssignmentPanel'
import { NPCPropertiesPanel } from './NPCPropertiesPanel'
import { ScenePropertiesPanel } from './ScenePropertiesPanel'

export class EditorUI {
  private palette: PalettePanel
  private layers: LayersPanel
  private tilesets!: TilesetList
  private buildings!: BuildingsPanel
  private fileBrowser!: FileBrowser
  private properties!: PropertiesPanel
  // Removed old NPC UI components
  private questDesigner!: QuestDesignerPanel
  private proceduralPanel!: ProceduralPanel
  private questAssignment!: QuestAssignmentPanel
  private npcProperties!: NPCPropertiesPanel
  private sceneProperties!: ScenePropertiesPanel
  constructor(
    state: EditorState,
    model: TileMapModel,
    onLayersChanged: () => void,
    onResizeMap?: (w: number, h: number) => void,
    onSelectTool?: (t: 'brush' | 'eraser' | 'fill' | 'select' | 'collision') => void,
    onTemplateSelect?: (templateId: string | null) => void,
    onUndo?: () => void,
    onRedo?: () => void,
    onSelectBuilding?: (key: string) => void
  ) {
    this.palette = new PalettePanel('paletteGrid', state)
    this.layers = new LayersPanel('layersList', state, onLayersChanged)
    this.tilesets = new TilesetList('tilesetList', state, () => this.palette.refresh())
    this.fileBrowser = new FileBrowser('fileBrowser', state)
    this.properties = new PropertiesPanel('propsBody')
    // Removed old NPC UI initialization
    this.questDesigner = new QuestDesignerPanel('questDesignerContainer')
    this.proceduralPanel = new ProceduralPanel('proceduralGeneratorContainer')
    this.questAssignment = new QuestAssignmentPanel('questAssignmentContainer')
    this.npcProperties = new NPCPropertiesPanel('npcPropertiesContainer')
    this.sceneProperties = new ScenePropertiesPanel('scenePropertiesContainer')
    
    // NPC template selection now handled by NPCPropertiesPanel and factory functions
    // Map size controls
    const wEl = document.getElementById('mapWidth') as HTMLInputElement | null
    const hEl = document.getElementById('mapHeight') as HTMLInputElement | null
    const apply = document.getElementById('applyMapSize') as HTMLButtonElement | null
    if (wEl && hEl && apply && onResizeMap) {
      wEl.value = String(model.width)
      hEl.value = String(model.height)
      apply.addEventListener('click', () => {
        const w = Math.max(1, Math.floor(Number(wEl.value)))
        const h = Math.max(1, Math.floor(Number(hEl.value)))
        onResizeMap(w, h)
      })
    }
    // Toolbar wiring
    const btnBrush = document.getElementById('toolBrush')
    const btnEraser = document.getElementById('toolEraser')
    const btnFill = document.getElementById('toolFill')
    const btnSelect = document.getElementById('toolSelect')
    const btnUndo = document.getElementById('btnUndo')
    const btnRedo = document.getElementById('btnRedo')
    const btnSave = document.getElementById('btnSave')
    const btnLoad = document.getElementById('btnLoad')
    const btnScan = document.getElementById('btnScan')
    const btnCollision = document.getElementById('toolCollision')
    const btnPSpawn = document.getElementById('toolPSpawn')
    const btnNpcSpawn = document.getElementById('toolNpcSpawn')
    const btnPlay = document.getElementById('btnPlay')
    btnBrush?.addEventListener('click', () => onSelectTool?.('brush'))
    btnEraser?.addEventListener('click', () => onSelectTool?.('eraser'))
    btnFill?.addEventListener('click', () => onSelectTool?.('fill'))
    btnSelect?.addEventListener('click', () => onSelectTool?.('select'))
    btnUndo?.addEventListener('click', () => onUndo?.())
    btnRedo?.addEventListener('click', () => onRedo?.())
    btnCollision?.addEventListener('click', () => onSelectTool?.('collision'))
    btnPSpawn?.addEventListener('click', () => onSelectTool?.('playerSpawn' as any))
    btnNpcSpawn?.addEventListener('click', () => onSelectTool?.('npcSpawn' as any))
    // Save/Load
    if (btnSave) btnSave.addEventListener('click', () => {
      const ev = new CustomEvent('editor:save')
      window.dispatchEvent(ev)
    })
    if (btnLoad) btnLoad.addEventListener('click', () => {
      const ev = new CustomEvent('editor:load')
      window.dispatchEvent(ev)
    })
    if (btnScan) btnScan.addEventListener('click', () => {
      const ev = new CustomEvent('editor:scanFolder')
      window.dispatchEvent(ev)
    })
    // Buildings
    if (onSelectBuilding) {
      this.buildings = new BuildingsPanel('buildingsList', (key) => {
        onSelectBuilding(key)
        onSelectTool?.('select') // auto-switch to stamp tool for placement
      })
    }
    
    // Initialize all panels
    this.setupQuestDesigner()
    this.setupProceduralGeneration()
    this.setupQuestAssignment()
    this.setupNPCProperties()
    this.setupSceneProperties()
  }

  private setupQuestDesigner(): void {
    // Add quest designer button to toolbar if it doesn't exist
    this.addQuestDesignerButton()
    
    // Initialize quest designer panel
    this.questDesigner.initialize()
    
    // Hide quest designer by default
    this.questDesigner.hide()
  }

  private setupProceduralGeneration(): void {
    // Add procedural generation button to toolbar if it doesn't exist
    this.addProceduralButton()
    
    // Initialize procedural panel
    this.proceduralPanel.initialize()
    
    // Hide procedural panel by default
    this.proceduralPanel.hide()
  }

  private addQuestDesignerButton(): void {
    const toolbar = document.querySelector('#toolbar')
    if (!toolbar) return

    // Check if button already exists
    if (document.querySelector('#btnQuestDesigner')) return

    // Create quest designer button
    const questButton = document.createElement('button')
    questButton.id = 'btnQuestDesigner'
    questButton.className = 'btn'
    questButton.innerHTML = '🎯 Quests'
    questButton.title = 'Open Quest Designer'
    
    questButton.addEventListener('click', () => {
      this.toggleQuestDesigner()
    })

    // Add to toolbar (next to other tools)
    const btnSave = document.querySelector('#btnSave')
    if (btnSave && btnSave.parentNode) {
      btnSave.parentNode.insertBefore(questButton, btnSave.nextSibling)
    } else {
      toolbar.appendChild(questButton)
    }
  }

  private addProceduralButton(): void {
    const toolbar = document.querySelector('#toolbar')
    if (!toolbar) return

    // Check if button already exists
    if (document.querySelector('#btnProcedural')) return

    // Create procedural generation button
    const proceduralButton = document.createElement('button')
    proceduralButton.id = 'btnProcedural'
    proceduralButton.className = 'btn'
    proceduralButton.innerHTML = '🌍 WFC'
    proceduralButton.title = 'Wave Function Collapse Procedural Generation'
    
    proceduralButton.addEventListener('click', () => {
      this.toggleProceduralGeneration()
    })

    // Add to toolbar (next to quest designer)
    const questButton = document.querySelector('#btnQuestDesigner')
    if (questButton && questButton.parentNode) {
      questButton.parentNode.insertBefore(proceduralButton, questButton.nextSibling)
    } else {
      toolbar.appendChild(proceduralButton)
    }
  }

  private toggleQuestDesigner(): void {
    const isVisible = this.questDesigner.isVisible()
    
    if (isVisible) {
      this.questDesigner.hide()
      this.updateQuestButton(false)
    } else {
      this.questDesigner.show()
      this.updateQuestButton(true)
    }
  }

  private toggleProceduralGeneration(): void {
    const isVisible = this.proceduralPanel.isVisible()
    
    if (isVisible) {
      this.proceduralPanel.hide()
      this.updateProceduralButton(false)
    } else {
      this.proceduralPanel.show()
      this.updateProceduralButton(true)
    }
  }

  private updateQuestButton(active: boolean): void {
    const button = document.querySelector('#btnQuestDesigner')
    if (button) {
      button.classList.toggle('active', active)
    }
  }

  private updateProceduralButton(active: boolean): void {
    const button = document.querySelector('#btnProcedural')
    if (button) {
      button.classList.toggle('active', active)
    }
  }

  // Public methods for quest designer access
  public showQuestDesigner(): void {
    this.questDesigner.show()
    this.updateQuestButton(true)
  }

  public hideQuestDesigner(): void {
    this.questDesigner.hide()
    this.updateQuestButton(false)
  }

  public isQuestDesignerVisible(): boolean {
    return this.questDesigner.isVisible()
  }

  // Public methods for procedural generation access
  public showProceduralGeneration(): void {
    this.proceduralPanel.show()
    this.updateProceduralButton(true)
  }

  public hideProceduralGeneration(): void {
    this.proceduralPanel.hide()
    this.updateProceduralButton(false)
  }

  public isProceduralGenerationVisible(): boolean {
    return this.proceduralPanel.isVisible()
  }

  // === Quest Assignment Panel Setup ===

  private setupQuestAssignment(): void {
    this.addQuestAssignmentButton()
    this.questAssignment.initialize()
    this.questAssignment.hide()

    // Listen for quest assignment events
    window.addEventListener('openQuestAssignment', (event: any) => {
      this.questAssignment.show()
      if (event.detail?.npcId) {
        this.questAssignment.selectNPC(event.detail.npcId)
      }
    })
  }

  private addQuestAssignmentButton(): void {
    const toolbar = document.querySelector('#toolbar')
    if (!toolbar || document.querySelector('#btnQuestAssignment')) return

    const button = document.createElement('button')
    button.id = 'btnQuestAssignment'
    button.className = 'btn'
    button.innerHTML = '📋 Assignments'
    button.title = 'Quest Assignment Manager'
    
    button.addEventListener('click', () => {
      this.toggleQuestAssignment()
    })

    const questButton = document.querySelector('#btnQuestDesigner')
    if (questButton?.parentNode) {
      questButton.parentNode.insertBefore(button, questButton.nextSibling)
    } else {
      toolbar.appendChild(button)
    }
  }

  private toggleQuestAssignment(): void {
    const isVisible = this.questAssignment.isVisible()
    
    if (isVisible) {
      this.questAssignment.hide()
      this.updateQuestAssignmentButton(false)
    } else {
      this.questAssignment.show()
      this.updateQuestAssignmentButton(true)
    }
  }

  private updateQuestAssignmentButton(active: boolean): void {
    const button = document.querySelector('#btnQuestAssignment')
    button?.classList.toggle('active', active)
  }

  // === NPC Properties Panel Setup ===

  private setupNPCProperties(): void {
    this.addNPCPropertiesButton()
    this.npcProperties.initialize()
    this.npcProperties.hide()

    // Listen for NPC property editing events
    window.addEventListener('editNPCProperties', (event: any) => {
      this.npcProperties.show()
      if (event.detail?.npcId) {
        this.npcProperties.selectNPCById(event.detail.npcId)
      }
    })
  }

  private addNPCPropertiesButton(): void {
    const toolbar = document.querySelector('#toolbar')
    if (!toolbar || document.querySelector('#btnNPCProperties')) return

    const button = document.createElement('button')
    button.id = 'btnNPCProperties'
    button.className = 'btn'
    button.innerHTML = '👤 NPCs'
    button.title = 'NPC Properties Editor'
    
    button.addEventListener('click', () => {
      this.toggleNPCProperties()
    })

    const assignmentButton = document.querySelector('#btnQuestAssignment')
    if (assignmentButton?.parentNode) {
      assignmentButton.parentNode.insertBefore(button, assignmentButton.nextSibling)
    } else {
      toolbar.appendChild(button)
    }
  }

  private toggleNPCProperties(): void {
    const isVisible = this.npcProperties.isVisible()
    
    if (isVisible) {
      this.npcProperties.hide()
      this.updateNPCPropertiesButton(false)
    } else {
      this.npcProperties.show()
      this.updateNPCPropertiesButton(true)
    }
  }

  private updateNPCPropertiesButton(active: boolean): void {
    const button = document.querySelector('#btnNPCProperties')
    button?.classList.toggle('active', active)
  }

  // === Scene Properties Panel Setup ===

  private setupSceneProperties(): void {
    this.addScenePropertiesButton()
    this.sceneProperties.initialize()
    this.sceneProperties.hide()

    // Listen for scene property editing events
    window.addEventListener('editSceneProperties', (event: any) => {
      this.sceneProperties.show()
      if (event.detail?.sceneId) {
        this.sceneProperties.loadScene(event.detail.sceneId)
      }
    })
  }

  private addScenePropertiesButton(): void {
    const toolbar = document.querySelector('#toolbar')
    if (!toolbar || document.querySelector('#btnSceneProperties')) return

    const button = document.createElement('button')
    button.id = 'btnSceneProperties'
    button.className = 'btn'
    button.innerHTML = '🗺️ Scene'
    button.title = 'Scene Properties Editor'
    
    button.addEventListener('click', () => {
      this.toggleSceneProperties()
    })

    const npcButton = document.querySelector('#btnNPCProperties')
    if (npcButton?.parentNode) {
      npcButton.parentNode.insertBefore(button, npcButton.nextSibling)
    } else {
      toolbar.appendChild(button)
    }
  }

  private toggleSceneProperties(): void {
    const isVisible = this.sceneProperties.isVisible()
    
    if (isVisible) {
      this.sceneProperties.hide()
      this.updateScenePropertiesButton(false)
    } else {
      this.sceneProperties.show()
      this.updateScenePropertiesButton(true)
    }
  }

  private updateScenePropertiesButton(active: boolean): void {
    const button = document.querySelector('#btnSceneProperties')
    button?.classList.toggle('active', active)
  }

  // === Public Panel Access Methods ===

  public showQuestAssignment(): void {
    this.questAssignment.show()
    this.updateQuestAssignmentButton(true)
  }

  public hideQuestAssignment(): void {
    this.questAssignment.hide()
    this.updateQuestAssignmentButton(false)
  }

  public showNPCProperties(): void {
    this.npcProperties.show()
    this.updateNPCPropertiesButton(true)
  }

  public hideNPCProperties(): void {
    this.npcProperties.hide()
    this.updateNPCPropertiesButton(false)
  }

  public showSceneProperties(): void {
    this.sceneProperties.show()
    this.updateScenePropertiesButton(true)
  }

  public hideSceneProperties(): void {
    this.sceneProperties.hide()
    this.updateScenePropertiesButton(false)
  }

  // === Integration Helpers ===

  public selectNPCForEditing(npcId: string): void {
    this.showNPCProperties()
    this.npcProperties.selectNPCById(npcId)
  }

  public assignQuestToNPC(npcId: string): void {
    this.showQuestAssignment()
    this.questAssignment.selectNPC(npcId)
  }

  public editSceneProperties(sceneId: string): void {
    this.showSceneProperties()
    this.sceneProperties.loadScene(sceneId)
  }
}


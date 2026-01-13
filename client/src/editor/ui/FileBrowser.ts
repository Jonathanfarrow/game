import { EditorState } from '../state/EditorState'
import { AssetManifest, AssetInfo } from '../assets/AssetManifest'

interface FolderNode {
  name: string
  path: string
  children: FolderNode[]
  assets: AssetInfo[]
  collapsed: boolean
}

export class FileBrowser {
  private root: HTMLElement
  private state: EditorState
  private manifest: AssetManifest
  private resizeHandle: HTMLElement
  private folderStates = new Map<string, boolean>() // Track folder collapsed state
  private leftPanel!: HTMLElement
  private rightPanel!: HTMLElement
  private folderTree!: FolderNode
  
  constructor(elementId: string, state: EditorState) {
    this.root = document.getElementById(elementId)!
    this.state = state
    this.manifest = new AssetManifest()
    this.createResizeHandle()
    this.load()
  }
  
  private createResizeHandle(): void {
    this.resizeHandle = document.createElement('div')
    this.resizeHandle.style.position = 'absolute'
    this.resizeHandle.style.top = '0'
    this.resizeHandle.style.left = '0'
    this.resizeHandle.style.right = '0'
    this.resizeHandle.style.height = '6px'
    this.resizeHandle.style.cursor = 'ns-resize'
    this.resizeHandle.style.backgroundColor = 'rgba(255,255,255,0.2)'
    this.resizeHandle.style.zIndex = '1000'
    this.resizeHandle.style.borderTop = '1px solid rgba(255,255,255,0.3)'
    
    let isResizing = false
    let startY = 0
    let startHeight = 0
    
    this.resizeHandle.addEventListener('mousedown', (e) => {
      e.preventDefault()
      e.stopPropagation()
      isResizing = true
      startY = e.clientY
      
      // Get current bottom dock height from CSS variable
      const rootStyles = getComputedStyle(document.documentElement)
      const currentHeight = parseInt(rootStyles.getPropertyValue('--bottomDockH').replace('px', ''))
      startHeight = currentHeight
      
      document.body.style.cursor = 'ns-resize'
      document.body.style.userSelect = 'none'
    })
    
    document.addEventListener('mousemove', (e) => {
      if (!isResizing) return
      e.preventDefault()
      
      // Calculate new height based on mouse movement (inverted because we're at the bottom)
      const deltaY = startY - e.clientY
      const newHeight = Math.max(150, Math.min(600, startHeight + deltaY))
      
      // Update CSS variable to resize the entire bottom dock
      document.documentElement.style.setProperty('--bottomDockH', `${newHeight}px`)
    })
    
    document.addEventListener('mouseup', () => {
      if (isResizing) {
        isResizing = false
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }
    })
    
    this.root.appendChild(this.resizeHandle)
  }
  
  private async load(): Promise<void> {
    try {
      const assets = this.manifest.getAllAssets()
      this.render(assets)
    } catch (error) {
      this.renderFallback()
    }
  }
  private render(assets: AssetInfo[]): void {
    // Make sure the root container fills available space
    this.root.style.height = '100%'
    this.root.style.display = 'flex'
    this.root.style.flexDirection = 'column'
    
    // Main content area with two panels
    const content = document.createElement('div')
    content.style.display = 'flex'
    content.style.flex = '1'
    content.style.minHeight = '0'
    content.style.paddingTop = '12px' // Space for resize handle
    
    // Left panel - folder tree
    const leftPanel = document.createElement('div')
    leftPanel.style.width = '200px'
    leftPanel.style.borderRight = '1px solid #2b3547'
    leftPanel.style.overflow = 'auto'
    leftPanel.style.padding = '8px'
    leftPanel.style.backgroundColor = '#0d1117'
    
    // Right panel - file grid
    const rightPanel = document.createElement('div')
    rightPanel.style.flex = '1'
    rightPanel.style.overflow = 'auto'
    rightPanel.style.padding = '8px'
    rightPanel.id = 'fileGrid'
    
    // Store references
    this.leftPanel = leftPanel
    this.rightPanel = rightPanel
    
    // Build folder tree
    this.folderTree = this.buildFolderTree(assets)
    
    // Render folder tree in left panel
    this.renderFolderTree()
    
    // Show first folder's contents by default
    this.showFolderContents(this.folderTree)
    
    content.appendChild(leftPanel)
    content.appendChild(rightPanel)
    
    this.root.innerHTML = ''
    this.root.appendChild(this.resizeHandle)
    this.root.appendChild(content)
  }
  
  private buildFolderTree(assets: AssetInfo[]): FolderNode {
    const root: FolderNode = {
      name: 'Assets',
      path: '',
      children: [],
      assets: [],
      collapsed: false
    }
    
    for (const asset of assets) {
      const pathParts = asset.path.split('/').filter(p => p && p !== 'Tiny Swords (Free Pack)')
      let currentNode = root
      let currentPath = ''
      
      // Navigate/create folder structure
      for (let i = 0; i < pathParts.length - 1; i++) {
        const folderName = pathParts[i]
        currentPath = currentPath ? `${currentPath}/${folderName}` : folderName
        
        let childNode = currentNode.children.find(c => c.name === folderName)
        if (!childNode) {
          childNode = {
            name: folderName,
            path: currentPath,
            children: [],
            assets: [],
            collapsed: this.folderStates.get(currentPath) ?? true
          }
          currentNode.children.push(childNode)
        }
        currentNode = childNode
      }
      
      // Add asset to the final folder
      currentNode.assets.push(asset)
    }
    
    // Sort folders and assets
    this.sortFolderTree(root)
    return root
  }
  
  private sortFolderTree(node: FolderNode): void {
    node.children.sort((a, b) => a.name.localeCompare(b.name))
    node.assets.sort((a, b) => a.key.localeCompare(b.key))
    node.children.forEach(child => this.sortFolderTree(child))
  }
  
  private renderFolderTree(node: FolderNode = this.folderTree, depth: number = 0): void {
    if (depth === 0) {
      this.leftPanel.innerHTML = ''
    }
    const container = this.leftPanel
    // Render current folder (if not root)
    if (node.name && node.name !== 'Assets') {
      const folderItem = document.createElement('div')
      folderItem.style.display = 'flex'
      folderItem.style.alignItems = 'center'
      folderItem.style.paddingLeft = `${depth * 12}px`
      folderItem.style.padding = '4px 8px'
      folderItem.style.cursor = 'pointer'
      folderItem.style.userSelect = 'none'
      folderItem.style.borderRadius = '3px'
      folderItem.style.marginBottom = '1px'
      
      const expandIcon = document.createElement('span')
      expandIcon.textContent = node.children.length > 0 ? (node.collapsed ? '▶' : '▼') : '•'
      expandIcon.style.marginRight = '6px'
      expandIcon.style.fontSize = '10px'
      expandIcon.style.width = '12px'
      
      const folderName = document.createElement('span')
      folderName.textContent = node.name
      folderName.style.fontSize = '12px'
      folderName.style.flex = '1'
      
      folderItem.appendChild(expandIcon)
      folderItem.appendChild(folderName)
      
      // Hover effect
      folderItem.addEventListener('mouseenter', () => {
        folderItem.style.backgroundColor = '#21262d'
      })
      folderItem.addEventListener('mouseleave', () => {
        folderItem.style.backgroundColor = 'transparent'
      })
      
      // Click handler - expand/collapse and show contents
      folderItem.addEventListener('click', (e) => {
        e.stopPropagation()
        
        // Toggle expansion if has children
        if (node.children.length > 0) {
          node.collapsed = !node.collapsed
          this.folderStates.set(node.path, node.collapsed)
        }
        
        // Show this folder's contents in right panel
        this.showFolderContents(node)
        
        // Re-render tree to update expand/collapse icons
        this.renderFolderTree()
      })
      
      container.appendChild(folderItem)
    }
    
    // Render child folders (if not collapsed)
    if (!node.collapsed) {
      for (const child of node.children) {
        this.renderFolderTree(child, depth + 1)
      }
    }
  }
  
  private showFolderContents(folder: FolderNode): void {
    this.rightPanel.innerHTML = ''
    
    // Add header
    const header = document.createElement('div')
    header.textContent = folder.name || 'Assets'
    header.style.fontSize = '14px'
    header.style.fontWeight = 'bold'
    header.style.marginBottom = '12px'
    header.style.paddingBottom = '8px'
    header.style.borderBottom = '1px solid #2b3547'
    this.rightPanel.appendChild(header)
    
    // Collect all assets from this folder and its children
    const allAssets: AssetInfo[] = []
    const collectAssets = (node: FolderNode) => {
      allAssets.push(...node.assets)
      for (const child of node.children) {
        collectAssets(child)
      }
    }
    collectAssets(folder)
    
    if (allAssets.length === 0) {
      const emptyMsg = document.createElement('div')
      emptyMsg.textContent = 'No assets in this folder'
      emptyMsg.style.opacity = '0.6'
      emptyMsg.style.fontSize = '12px'
      emptyMsg.style.textAlign = 'center'
      emptyMsg.style.marginTop = '20px'
      this.rightPanel.appendChild(emptyMsg)
      return
    }
    
    // Create asset grid
    const grid = document.createElement('div')
    grid.style.display = 'grid'
    grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(80px, 1fr))'
    grid.style.gap = '8px'
    
    for (const asset of allAssets) {
      grid.appendChild(this.renderAssetCard(asset))
    }
    
    this.rightPanel.appendChild(grid)
  }
  private renderAssetCard(asset: AssetInfo): HTMLElement {
    const card = document.createElement('div')
    card.style.display = 'flex'
    card.style.flexDirection = 'column'
    card.style.alignItems = 'center'
    card.style.width = '56px'
    card.style.gap = '2px'
    card.style.padding = '2px'
    
    const img = document.createElement('div')
    img.style.width = '40px'
    img.style.height = '40px'
    img.style.backgroundImage = `url("${asset.path}")`
    img.style.backgroundSize = 'cover'
    img.style.backgroundPosition = 'center'
    img.style.border = '1px solid #3a4553'
    img.style.borderRadius = '3px'
    img.style.cursor = 'pointer'
    img.style.imageRendering = 'pixelated'
    img.title = asset.key
    img.style.transition = 'border-color 0.2s'
    
    img.addEventListener('mouseenter', () => {
      img.style.borderColor = '#5a9fd4'
    })
    
    img.addEventListener('mouseleave', () => {
      img.style.borderColor = '#3a4553'
    })
    
    img.addEventListener('click', () => {
      // Select for stamping
      window.dispatchEvent(new CustomEvent('editor:selectAsset', { 
        detail: { 
          key: asset.key, 
          src: asset.path, 
          name: asset.key, 
          category: this.getAssetCategory(asset)
        } 
      }))
    })
    
    const label = document.createElement('div')
    label.textContent = this.getAssetDisplayName(asset)
    label.style.fontSize = '8px'
    label.style.textAlign = 'center'
    label.style.maxWidth = '54px'
    label.style.whiteSpace = 'nowrap'
    label.style.overflow = 'hidden'
    label.style.textOverflow = 'ellipsis'
    label.style.color = '#aaa'
    label.style.lineHeight = '1'
    
    card.appendChild(img)
    card.appendChild(label)
    return card
  }
  
  private getAssetDisplayName(asset: AssetInfo): string {
    const filename = asset.path.split('/').pop() || asset.key
    return filename.replace(/\.(png|jpg|jpeg)$/i, '')
  }
  
  private getAssetCategory(asset: AssetInfo): string {
    if (asset.path.includes('/Terrain/')) return 'Terrain'
    if (asset.path.includes('/Buildings/')) return 'Buildings'
    if (asset.path.includes('/Decorations/')) return 'Decorations'
    if (asset.path.includes('/Units/')) return 'Units'
    return 'Assets'
  }
  private renderFallback(): void {
    // Make sure the root container fills available space
    this.root.style.height = '100%'
    this.root.style.display = 'flex'
    this.root.style.flexDirection = 'column'
    
    this.root.innerHTML = ''
    this.root.appendChild(this.resizeHandle)
    
    const msg = document.createElement('div')
    msg.textContent = 'No assets found. Check AssetManifest configuration.'
    msg.style.opacity = '0.7'
    msg.style.fontSize = '12px'
    msg.style.padding = '20px'
    msg.style.flex = '1'
    msg.style.display = 'flex'
    msg.style.alignItems = 'center'
    msg.style.justifyContent = 'center'
    this.root.appendChild(msg)
  }
}


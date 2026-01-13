// Dynamic asset scanner for development builds
import type { AssetInfo } from './AssetManifest'

export class AssetScanner {
  private basePath = '/Tiny Swords (Free Pack)'

  async scanAvailableAssets(): Promise<AssetInfo[]> {
    const assets: AssetInfo[] = []
    
    try {
      // In a real app, you'd use a file system API or server endpoint
      // For now, we'll try to discover assets by testing known patterns
      
      const categories = [
        { folder: 'Terrain', patterns: ['Tilemap_color1', 'Tilemap_color2', 'Tilemap_color3', 'Tilemap_color4', 'Tilemap_color5', 'Water Background color', 'Water Foam', 'Shadow'] },
        { folder: 'Buildings/Blue Buildings', patterns: ['House1', 'House2', 'House3', 'Castle', 'Tower', 'Barracks', 'Monastery', 'Archery'] },
        { folder: 'Buildings/Red Buildings', patterns: ['House1', 'House2', 'House3', 'Castle', 'Tower', 'Barracks', 'Monastery', 'Archery'] },
        { folder: 'Buildings/Black Buildings', patterns: ['House1', 'House2', 'House3', 'Castle', 'Tower', 'Barracks', 'Monastery', 'Archery'] },
        { folder: 'Buildings/Yellow Buildings', patterns: ['House1', 'House2', 'House3', 'Castle', 'Tower', 'Barracks', 'Monastery', 'Archery'] },
        { folder: 'Decorations/Trees', patterns: ['Tree1', 'Tree2', 'Tree3', 'Tree4'] },
        { folder: 'Decorations/Rocks', patterns: ['Rock1', 'Rock2', 'Rock3', 'Rock4'] },
        { folder: 'Decorations/Bushes', patterns: ['Bushe1', 'Bushe2', 'Bushe3', 'Bushe4'] },
        { folder: 'Decorations/Water Rocks', patterns: ['Water Rocks_01', 'Water Rocks_02', 'Water Rocks_03', 'Water Rocks_04'] },
        { folder: 'Units/Blue Units/Warrior', patterns: ['Warrior_Idle', 'Warrior_Run', 'Warrior_Attack1', 'Warrior_Attack2', 'Warrior_Guard'] },
        { folder: 'Units/Blue Units/Archer', patterns: ['Archer_Idle', 'Archer_Run', 'Archer_Attack'] },
        { folder: 'Units/Green Units/Mage', patterns: ['Mage_Idle', 'Mage_Run', 'Mage_Attack'] },
        { folder: 'Units/Purple Units/Mage', patterns: ['Mage_Idle', 'Mage_Run', 'Mage_Attack'] },
        { folder: 'Decorations/Sheep', patterns: ['Sheep_Idle', 'Sheep_Move', 'Sheep_Grass'] }
      ]

      for (const category of categories) {
        for (const pattern of category.patterns) {
          const path = `${this.basePath}/${category.folder}/${pattern}.png`
          const isValid = await this.testAssetPath(path)
          
          if (isValid) {
            const key = this.generateKey(category.folder, pattern)
            const assetInfo = this.createAssetInfo(key, path, category.folder, pattern)
            assets.push(assetInfo)
          }
        }
      }

      console.log(`🔍 Discovered ${assets.length} assets`)
      return assets

    } catch (error) {
      console.warn('Asset scanning failed:', error)
      return []
    }
  }

  private async testAssetPath(path: string): Promise<boolean> {
    try {
      const response = await fetch(path, { method: 'HEAD' })
      return response.ok
    } catch {
      return false
    }
  }

  private generateKey(folder: string, pattern: string): string {
    // Generate clean asset keys
    const folderKey = folder.toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_{2,}/g, '_')
    
    const patternKey = pattern.toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_{2,}/g, '_')

    return `${folderKey}_${patternKey}`.replace(/^_|_$/g, '')
  }

  private createAssetInfo(key: string, path: string, folder: string, pattern: string): AssetInfo {
    // Determine asset type based on folder and content
    if (folder === 'Terrain') {
      return {
        key,
        type: 'tileset',
        path,
        tileWidth: 64,
        tileHeight: 64,
        columns: 4
      }
    } else if (folder.includes('Units')) {
      return {
        key,
        type: 'spritesheet',
        path,
        frameWidth: 192,
        frameHeight: 192
      }
    } else if (pattern.includes('Sheep')) {
      return {
        key,
        type: 'spritesheet',
        path,
        frameWidth: 192,
        frameHeight: 192
      }
    } else {
      return {
        key,
        type: 'image',
        path
      }
    }
  }

  // Create a manifest from scanned assets
  async createDynamicManifest(): Promise<AssetInfo[]> {
    const scannedAssets = await this.scanAvailableAssets()
    
    // Sort by category for better organization
    const sorted = scannedAssets.sort((a, b) => {
      const aCategory = this.getAssetCategory(a)
      const bCategory = this.getAssetCategory(b)
      if (aCategory !== bCategory) {
        return aCategory.localeCompare(bCategory)
      }
      return a.key.localeCompare(b.key)
    })

    return sorted
  }

  private getAssetCategory(asset: AssetInfo): string {
    if (asset.path.includes('/Terrain/')) return 'terrain'
    if (asset.path.includes('/Buildings/')) return 'buildings'
    if (asset.path.includes('/Decorations/')) return 'decorations'
    if (asset.path.includes('/Units/')) return 'units'
    return 'misc'
  }

  // Export discovered assets as TypeScript code
  async exportAsManifestCode(): Promise<string> {
    const assets = await this.createDynamicManifest()
    
    const lines = [
      '// Auto-generated asset manifest',
      'export const DISCOVERED_ASSETS = ['
    ]

    for (const asset of assets) {
      const props = [
        `key: '${asset.key}'`,
        `type: '${asset.type}'`,
        `path: '${asset.path}'`
      ]

      if (asset.frameWidth && asset.frameHeight) {
        props.push(`frameWidth: ${asset.frameWidth}`)
        props.push(`frameHeight: ${asset.frameHeight}`)
      }

      if (asset.tileWidth && asset.tileHeight && asset.columns) {
        props.push(`tileWidth: ${asset.tileWidth}`)
        props.push(`tileHeight: ${asset.tileHeight}`)
        props.push(`columns: ${asset.columns}`)
      }

      lines.push(`  { ${props.join(', ')} },`)
    }

    lines.push('];')
    lines.push('')
    lines.push(`// Total assets: ${assets.length}`)

    return lines.join('\n')
  }
}
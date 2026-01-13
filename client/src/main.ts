import Phaser from 'phaser'
import { GameScene } from './scenes/GameScene'
import { EditorScene } from './scenes/EditorScene'

function getSceneFromUrl(): string {
  const path = window.location.pathname
  if (path === '/editor') {
    return 'editor'
  }
  return 'game'
}

function startPhaser(): void {
  const scene = getSceneFromUrl()
  const scenes = scene === 'editor' ? [EditorScene] : [GameScene]
  
  if (scene === 'editor') {
    // Wait for DOM to be ready for editor
    setTimeout(() => {
      const config: Phaser.Types.Core.GameConfig = {
        type: Phaser.AUTO,
        parent: 'editor-canvas',
        width: '100%',
        height: '100%',
        backgroundColor: '#0d0f14',
        scene: scenes,
        physics: { default: 'arcade' },
        pixelArt: true,
        antialias: false
      }
      new Phaser.Game(config)
    }, 100)
  } else {
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: 'app',
      width: 960,
      height: 540,
      backgroundColor: '#0d0f14',
      scene: scenes,
      physics: { default: 'arcade' },
      pixelArt: true,
      antialias: false,
      // Keep game running when tab loses focus (for multiplayer)
      disableContextMenu: true,
      powerPreference: 'high-performance',
      render: {
        roundPixels: true,
        powerPreference: 'high-performance'
      }
    }
    new Phaser.Game(config)
  }
}

// Handle URL routing without page refresh
window.addEventListener('popstate', () => {
  location.reload() // Simple reload for now, could be improved
})

startPhaser()


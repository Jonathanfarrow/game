import Phaser from 'phaser'
import { EditorScene } from './scene/EditorScene'

function startEditor(): void {
  const container = document.getElementById('editor-canvas') as HTMLDivElement
  const rect = container.getBoundingClientRect()
  const canvasW = Math.max(320, Math.floor(rect.width))
  const canvasH = Math.max(240, Math.floor(rect.height))
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'editor-canvas',
    width: canvasW,
    height: canvasH,
    backgroundColor: '#0b0e14',
    scene: [EditorScene],
    pixelArt: true,
    antialias: false
  }
  const game = new Phaser.Game(config)
  const ro = new ResizeObserver(() => {
    const r = container.getBoundingClientRect()
    game.scale.resize(Math.max(320, Math.floor(r.width)), Math.max(240, Math.floor(r.height)))
  })
  ro.observe(container)
}

startEditor()


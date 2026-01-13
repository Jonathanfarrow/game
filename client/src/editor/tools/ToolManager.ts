import { Tool } from './Tool'

export class ToolManager {
  private activeTool?: Tool
  setActive(tool: Tool): void {
    this.activeTool = tool
  }
  pointerDown(tileX: number, tileY: number): void {
    this.activeTool?.onPointerDown(tileX, tileY)
  }
  pointerMove(tileX: number, tileY: number): void {
    this.activeTool?.onPointerMove(tileX, tileY)
  }
  pointerUp(): void {
    this.activeTool?.onPointerUp()
  }
}



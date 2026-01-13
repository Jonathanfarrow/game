export interface Tool {
  onPointerDown(tileX: number, tileY: number): void
  onPointerMove(tileX: number, tileY: number): void
  onPointerUp(): void
}



export type ChunkCoord = { cx: number; cy: number }

export class ChunkStore<T> {
  private map = new Map<string, T>()
  private key(cx: number, cy: number): string { return `${cx}:${cy}` }
  get(cx: number, cy: number): T | undefined { return this.map.get(this.key(cx, cy)) }
  set(cx: number, cy: number, value: T): void { this.map.set(this.key(cx, cy), value) }
  forEach(fn: (value: T, cx: number, cy: number) => void): void {
    for (const [k, v] of this.map.entries()) {
      const [sx, sy] = k.split(':')
      fn(v, Number(sx), Number(sy))
    }
  }
}



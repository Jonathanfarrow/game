export class CollisionGrid {
  readonly width: number
  readonly height: number
  private data: Uint8Array

  constructor(width: number, height: number) {
    this.width = Math.max(1, Math.floor(width))
    this.height = Math.max(1, Math.floor(height))
    this.data = new Uint8Array(this.width * this.height)
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width))
    const h = Math.max(1, Math.floor(height))
    const next = new Uint8Array(w * h)
    const minW = Math.min(this.width, w)
    const minH = Math.min(this.height, h)
    for (let y = 0; y < minH; y++) {
      for (let x = 0; x < minW; x++) {
        next[y * w + x] = this.get(x, y) ? 1 : 0
      }
    }
    ;(this as any).width = w
    ;(this as any).height = h
    this.data = next
  }

  get(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false
    return this.data[y * this.width + x] === 1
  }

  set(x: number, y: number, v: boolean): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    this.data[y * this.width + x] = v ? 1 : 0
  }

  toggle(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return
    const i = y * this.width + x
    this.data[i] = this.data[i] ? 0 : 1
  }

  // RLE rows: each row becomes [value,count,value,count,...]
  encode(): number[][] {
    const rows: number[][] = []
    for (let y = 0; y < this.height; y++) {
      const row: number[] = []
      let cur = this.data[y * this.width]
      let cnt = 1
      for (let x = 1; x < this.width; x++) {
        const v = this.data[y * this.width + x]
        if (v === cur) cnt++
        else {
          row.push(cur, cnt)
          cur = v
          cnt = 1
        }
      }
      row.push(cur, cnt)
      rows.push(row)
    }
    return rows
  }

  decode(rows: number[][]): void {
    for (let y = 0; y < Math.min(rows.length, this.height); y++) {
      const row = rows[y]
      let x = 0
      for (let i = 0; i < row.length && x < this.width; i += 2) {
        const v = row[i] | 0
        const count = row[i + 1] | 0
        for (let k = 0; k < count && x < this.width; k++, x++) {
          this.data[y * this.width + x] = v ? 1 : 0
        }
      }
    }
  }
}



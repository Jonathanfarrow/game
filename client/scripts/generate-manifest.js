/* eslint-disable no-console */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..', '..')
const ASSETS_ROOT = path.join(ROOT, 'Tiny Swords (Free Pack)')
const OUT_DIR = path.join(__dirname, '..', 'public')
const OUT_FILE = path.join(OUT_DIR, 'assets-manifest.json')

/** @returns {string} */
function toWebPath(abs) {
  // Convert absolute Tiny Swords path to Vite-served path (rooted at project root)
  const rel = path.relative(path.join(ROOT), abs).split(path.sep).join('/')
  // We serve Tiny Swords via Vite publicDir already mapped at project root; use absolute from root
  return '/' + rel
}

/** @type {(n:string)=>string} */
function slug(n) {
  return n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

/** @type {Array<{ key:string, src:string, name:string, category:string }>} */
const assets = []
/** @type {Array<{ key:string, src:string, tileWidth:number, tileHeight:number, columns:number, rows:number, firstgid:number, tilecount:number }>} */
const tilesets = []

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const e of entries) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      walk(p)
    } else if (e.isFile()) {
      if (!/\.(png|jpg|jpeg|webp)$/i.test(e.name)) continue
      const web = toWebPath(p)
      const parts = path.relative(ASSETS_ROOT, p).split(path.sep)
      const top = parts[0] || ''
      const base = path.basename(p)
      const name = path.parse(base).name
      const key = slug(parts.join('_'))
      // Tilesets: Terrain/Tilemap_color*.png
      if (top === 'Terrain' && /^Tilemap_color\d+\.png$/i.test(base)) {
        // Assume 64x64 tiles on 256x256 sheet → 4x4
        tilesets.push({
          key,
          src: web,
          tileWidth: 64,
          tileHeight: 64,
          columns: 4,
          rows: 4,
          firstgid: 0, // filled later
          tilecount: 16,
        })
      } else {
        // General asset (buildings/decoration/units/etc)
        assets.push({
          key,
          src: web,
          name,
          category: top || 'Misc'
        })
      }
    }
  }
}

function main() {
  if (!fs.existsSync(ASSETS_ROOT)) {
    console.error('Assets root not found:', ASSETS_ROOT)
    process.exit(1)
  }
  walk(ASSETS_ROOT)
  // Chain firstgid
  let gid = 1
  for (const ts of tilesets) {
    ts.firstgid = gid
    gid += ts.tilecount
  }
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true })
  const out = { tilesets, assets, version: 1 }
  fs.writeFileSync(OUT_FILE, JSON.stringify(out, null, 2))
  console.log('Wrote manifest:', OUT_FILE, `(tilesets=${tilesets.length}, assets=${assets.length})`)
}

main()


/* eslint-disable no-console */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..', '..')
const ASSETS_ROOT = path.join(ROOT, 'Tiny Swords (Free Pack)')
const OUT_DIR = path.join(__dirname, '..', 'public')
const OUT_FILE = path.join(OUT_DIR, 'assets-manifest.json')

function toWebPath(abs) {
  const rel = path.relative(path.join(ROOT), abs).split(path.sep).join('/')
  return '/' + rel
}
function slug(n) {
  return n.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}
const assets = []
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
      if (top === 'Terrain' && /^Tilemap_color\d+\.png$/i.test(base)) {
        tilesets.push({
          key,
          src: web,
          rel: path.relative(ASSETS_ROOT, p).split(path.sep).join('/'),
          tileWidth: 64,
          tileHeight: 64,
          columns: 4,
          rows: 4,
          firstgid: 0,
          tilecount: 16,
        })
      } else {
        assets.push({ 
          key, 
          src: web, 
          name, 
          category: top || 'Misc',
          rel: path.relative(ASSETS_ROOT, p).split(path.sep).join('/')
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
  let gid = 1
  for (const ts of tilesets) { ts.firstgid = gid; gid += ts.tilecount }
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true })
  fs.writeFileSync(path.join(OUT_DIR, 'assets-manifest.json'), JSON.stringify({ tilesets, assets, version: 1 }, null, 2))
  console.log('Wrote manifest:', OUT_FILE, `(tilesets=${tilesets.length}, assets=${assets.length})`)
}

main()


import type { EntityState } from '../protocol/messages'
import * as fs from 'fs'
import * as path from 'path'

export interface PlayerConnection {
  id: number
  name: string
  entityId: number
  seq: number
  lastAck?: number
}

export interface PendingMove {
  targetX: number
  targetY: number
  startX: number
  startY: number
  startTime: number
  duration: number
}

export interface WorldState {
  tick: number
  nextEntityId: number
  players: Map<number, EntityState>
  npcs: Map<number, EntityState>
  bounds: { x: number, y: number, width: number, height: number }
  pendingMoves: Map<number, PendingMove>
}

function loadMapBounds(): { x: number, y: number, width: number, height: number } {
  try {
    // Look for map file relative to server location
    const mapPath = path.join(__dirname, '../../../Tiny Swords (Free Pack)/Maps/test_square.json')
    const mapData = JSON.parse(fs.readFileSync(mapPath, 'utf8'))
    
    const width = mapData.width * mapData.tilewidth
    const height = mapData.height * mapData.tileheight
    
    console.log(`[world] Loaded map bounds from ${mapPath}: ${width}x${height}`)
    return { x: 0, y: 0, width, height }
  } catch (error) {
    console.warn(`[world] Could not load map file, using default bounds:`, error instanceof Error ? error.message : error)
    return { x: 0, y: 0, width: 1280, height: 960 }
  }
}

export function createWorld(): WorldState {
  return {
    tick: 0,
    nextEntityId: 1,
    players: new Map(),
    npcs: new Map(),
    bounds: loadMapBounds(),
    pendingMoves: new Map(),
  }
}

export function addPlayer(world: WorldState, name: string): EntityState {
  const id = world.nextEntityId++
  const now = Date.now()
  const player: EntityState = {
    id,
    kind: 0,
    x: world.bounds.width / 2, // Center of map width
    y: world.bounds.height / 2, // Center of map height
    dir: 0,
    hp: 100,
    maxHp: 100,
    name,
    lastMoveTime: now,
    moveSpeed: 200,
  }
  world.players.set(id, player)
  return player
}

export function isPositionValid(world: WorldState, x: number, y: number): boolean {
  return x >= world.bounds.x && 
         x <= world.bounds.x + world.bounds.width &&
         y >= world.bounds.y && 
         y <= world.bounds.y + world.bounds.height
}

export function clampPosition(world: WorldState, x: number, y: number): { x: number, y: number } {
  return {
    x: Math.max(world.bounds.x, Math.min(world.bounds.x + world.bounds.width, x)),
    y: Math.max(world.bounds.y, Math.min(world.bounds.y + world.bounds.height, y))
  }
}

export function validateMovement(player: EntityState, newX: number, newY: number, currentTime: number): { valid: boolean, x: number, y: number } {
  if (!player.lastMoveTime || !player.moveSpeed) {
    return { valid: true, x: newX, y: newY }
  }

  const deltaTime = (currentTime - player.lastMoveTime) / 1000
  const distance = Math.sqrt(Math.pow(newX - player.x, 2) + Math.pow(newY - player.y, 2))
  const maxDistance = player.moveSpeed * deltaTime

  if (distance > maxDistance) {
    const ratio = maxDistance / distance
    return {
      valid: false,
      x: player.x + (newX - player.x) * ratio,
      y: player.y + (newY - player.y) * ratio
    }
  }

  return { valid: true, x: newX, y: newY }
}

export function startMove(world: WorldState, playerId: number, targetX: number, targetY: number, currentTime: number): void {
  const player = world.players.get(playerId)
  if (!player || !player.moveSpeed) return

  const distance = Math.sqrt(Math.pow(targetX - player.x, 2) + Math.pow(targetY - player.y, 2))
  const duration = Math.max(100, (distance / player.moveSpeed) * 1000) // min 100ms

  world.pendingMoves.set(playerId, {
    startX: player.x,
    startY: player.y,
    targetX,
    targetY,
    startTime: currentTime,
    duration
  })
}

export function updateInterpolation(world: WorldState, currentTime: number): EntityState[] {
  const updates: EntityState[] = []

  for (const [playerId, move] of world.pendingMoves.entries()) {
    const player = world.players.get(playerId)
    if (!player) {
      world.pendingMoves.delete(playerId)
      continue
    }

    const elapsed = currentTime - move.startTime
    const progress = Math.min(1, elapsed / move.duration)

    // Linear interpolation
    const newX = move.startX + (move.targetX - move.startX) * progress
    const newY = move.startY + (move.targetY - move.startY) * progress

    if (progress >= 1) {
      // Move complete
      player.x = move.targetX
      player.y = move.targetY
      world.pendingMoves.delete(playerId)
    } else {
      // Update interpolated position
      player.x = newX
      player.y = newY
    }

    updates.push({ ...player })
  }

  return updates
}

export function removePlayer(world: WorldState, id: number): void {
  world.players.delete(id)
}



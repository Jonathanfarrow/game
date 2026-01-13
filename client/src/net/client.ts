import type { Envelope, SnapshotFull, SnapshotDelta, EntityState } from './protocol'
import { C, S } from './protocol'
import { decodeMsg, encodeMsg, makeEnv, makeLegacyEnv } from './codec'

export interface NetEvents {
  onWelcome?(you: number, tick: number): void
  onSceneLoad?(data: any): void
  onFull?(snap: SnapshotFull): void
  onDelta?(snap: SnapshotDelta): void
  onDisconnect?(): void
  onError?(error: Event): void
}

export class NetworkClient {
  private ws?: WebSocket
  private seq = 0
  private url: string
  private ev: NetEvents
  private reconnectTimer?: number
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000
  private myPlayerId: number = 0

  constructor(url: string, ev: NetEvents) {
    this.url = url
    this.ev = ev
  }

  connect(): void {
    console.log(`Connecting to ${this.url}`)
    this.cleanup()
    this.ws = new WebSocket(this.url)
    this.ws.binaryType = 'arraybuffer'
    
    this.ws.onopen = () => {
      console.log('WebSocket connected')
      this.reconnectAttempts = 0
      // Send authentication message (required by Go server)
      this.send(C.Authenticate, { username: 'Player' + Math.floor(Math.random() * 1000) })
    }
    
    this.ws.onmessage = (e) => {
      try {
        // Handle text frames (likely errors or non-binary messages)
        if (typeof e.data === 'string') {
          // console.warn('Received text message from server:', e.data);
          return;
        }

        // Handle binary frames
        let data: Uint8Array;
        if (e.data instanceof ArrayBuffer) {
          data = new Uint8Array(e.data);
        } else if (e.data instanceof Blob) {
          console.error('Received Blob data, expected ArrayBuffer');
          return;
        } else {
          // Fallback for other binary types
          data = new Uint8Array(e.data as any);
        }

        const env = decodeMsg(data) as Envelope<any>
        switch (env.type) {
          case S.Welcome:
            // Convert Go server format to client format
            const welcome = env.payload as any
            this.myPlayerId = welcome.player_id
            this.ev.onWelcome?.(welcome.player_id, welcome.tick)
            return
          case S.SceneLoad:
            // Convert Go server scene load format
            const sceneData = env.payload as any
            console.log('Raw Go server scene data:', sceneData)
            const clientSceneData = {
              id: sceneData.scene_id,
              name: sceneData.name,
              metadata: sceneData.map_data,
              spawnPos: sceneData.spawn_pos,
              worldBounds: sceneData.world_bounds
            }
            console.log('Converted client scene data:', clientSceneData)
            this.ev.onSceneLoad?.(clientSceneData)
            return
          case S.SnapshotFull:
          case S.SnapshotDelta:
            // Convert Go server scene delta to client snapshot format
            const delta = env.payload as any
            console.log('Raw Go server delta:', delta)
            
            // Check if this is a full snapshot (has 'players' field) or delta (has 'update' field)
            if (delta.players) {
              // Full snapshot - initial state
              const clientSnapshot = this.convertGoSnapshotToClient(delta)
              console.log('Converted client full snapshot:', clientSnapshot)
              console.log('My player ID:', this.myPlayerId)
              this.ev.onFull?.(clientSnapshot as SnapshotFull)
            } else {
              // Delta snapshot - incremental updates
              const clientDelta = this.convertGoSnapshotToDelta(delta)
              console.log('Converted client delta:', clientDelta)
              console.log('Calling onDelta with:', clientDelta)
              this.ev.onDelta?.(clientDelta as SnapshotDelta)
            }
            return
        }
      } catch (error) {
        console.error('Message decode error:', error)
      }
    }
    
    this.ws.onclose = () => {
      this.ev.onDisconnect?.()
      this.attemptReconnect()
    }
    
    this.ws.onerror = (error) => {
      this.ev.onError?.(error)
    }
  }

  private cleanup(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = undefined
    }
    if (this.ws) {
      this.ws.onopen = null
      this.ws.onmessage = null
      this.ws.onclose = null
      this.ws.onerror = null
      if (this.ws.readyState === WebSocket.OPEN) {
        this.ws.close()
      }
      this.ws = undefined
    }
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached')
      return
    }
    
    this.reconnectAttempts++
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1)
    
    this.reconnectTimer = window.setTimeout(() => {
      console.log(`Reconnecting... attempt ${this.reconnectAttempts}`)
      this.connect()
    }, delay)
  }

  disconnect(): void {
    this.cleanup()
  }

  send<T>(type: string | number, payload: T): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return
    
    if (typeof type === 'string') {
      // New format for Go server
      const env = makeEnv<T>(type, payload, ++this.seq)
      this.ws.send(encodeMsg(env))
    } else {
      // Legacy format (not used with Go server)
      const env = makeLegacyEnv<T>(type, payload, ++this.seq)
      this.ws.send(encodeMsg(env))
    }
  }

  moveTo(x: number, y: number): void {
    this.send(C.MoveIntent, { input: { x, y }, seq: ++this.seq })
  }

  private convertGoSnapshotToClient(goSnapshot: any): SnapshotFull {
    // Convert Go server PlayerSnapshot[] to client EntityState[]
    const entities: EntityState[] = []
    
    // Add players
    if (goSnapshot.players) {
      entities.push(...goSnapshot.players.map((player: any) => ({
        id: player.id,
        kind: 0, // Player
        x: player.position.x,
        y: player.position.y,
        dir: 0, // Default direction
        hp: player.health || 100,
        maxHp: player.max_health || 100,
        name: player.username
      })))
    }
    
    // Add NPCs from npc_add field (for initial snapshot)
    if (goSnapshot.npc_add) {
      console.log('FULL SNAPSHOT: Converting NPCs from npc_add:', goSnapshot.npc_add)
      entities.push(...goSnapshot.npc_add.map((npc: any) => ({
        id: npc.id,
        kind: 1, // NPC
        x: npc.position.x,
        y: npc.position.y,
        dir: 0, // Default direction
        hp: npc.health,
        maxHp: npc.max_health,
        name: npc.type, // Use NPC type as name for identification
        model: npc.type // Store NPC type for sprite selection
      })))
    }
    
    // Also check npcs field (fallback)
    if (goSnapshot.npcs) {
      console.log('FULL SNAPSHOT: Converting NPCs from npcs field:', goSnapshot.npcs)
      entities.push(...goSnapshot.npcs.map((npc: any) => ({
        id: npc.id,
        kind: 1, // NPC
        x: npc.position.x,
        y: npc.position.y,
        dir: 0, // Default direction
        hp: npc.health,
        maxHp: npc.max_health,
        name: npc.type,
        model: npc.type
      })))
    }

    console.log('FULL SNAPSHOT: Converted entities:', entities)
    return {
      tick: goSnapshot.tick,
      you: this.myPlayerId,
      entities
    }
  }

  private convertGoSnapshotToDelta(goDelta: any): SnapshotDelta {
    // Convert Go server delta to client delta format
    const result: SnapshotDelta = {
      tick: goDelta.tick
    }

    const adds: EntityState[] = []
    const updates: Array<Partial<EntityState> & { id: number | string }> = []
    const deletes: (number | string)[] = []

    // Handle player updates (Go server sends 'update' field)
    if (goDelta.update) {
      console.log('Processing delta player UPDATE:', goDelta.update);
      updates.push(...goDelta.update.map((player: any) => ({
        id: player.id,
        x: player.position.x,
        y: player.position.y,
        name: player.username,
        // Include velocity for animation decisions
        velocityX: player.velocity?.x || 0,
        velocityY: player.velocity?.y || 0
      })))
    }

    // Handle player additions (Go server sends 'add' field)
    if (goDelta.add) {
      console.log('Processing delta player ADD:', goDelta.add);
      adds.push(...goDelta.add.map((player: any) => ({
        id: player.id,
        kind: 0, // Player
        x: player.position.x,
        y: player.position.y,
        dir: 0,
        hp: player.health || 100,
        maxHp: player.max_health || 100,
        name: player.username
      })))
    }

    // Handle player removals (Go server sends 'remove' field)
    if (goDelta.remove) {
      console.log('Processing delta player REMOVE:', goDelta.remove);
      deletes.push(...goDelta.remove)
    }

    // Handle NPC additions (Go server sends 'npc_add' field)
    if (goDelta.npc_add) {
      console.log('Processing delta NPC ADD:', goDelta.npc_add);
      adds.push(...goDelta.npc_add.map((npc: any) => ({
        id: npc.id,
        kind: 1, // NPC
        x: npc.position.x,
        y: npc.position.y,
        dir: 0,
        hp: npc.health,
        maxHp: npc.max_health,
        name: npc.type,
        model: npc.type
      })))
    }

    // Handle NPC updates (Go server sends 'npc_update' field)
    if (goDelta.npc_update) {
      console.log('Processing delta NPC UPDATE:', goDelta.npc_update);
      updates.push(...goDelta.npc_update.map((npc: any) => ({
        id: npc.id,
        x: npc.position.x,
        y: npc.position.y,
        hp: npc.health,
        // Include velocity and state for NPC animations
        velocityX: npc.velocity?.x || 0,
        velocityY: npc.velocity?.y || 0,
        state: npc.state
      })))
    }

    // Handle NPC removals (Go server sends 'npc_remove' field)
    if (goDelta.npc_remove) {
      console.log('Processing delta NPC REMOVE:', goDelta.npc_remove);
      deletes.push(...goDelta.npc_remove)
    }

    // Set result fields only if they have content
    if (adds.length > 0) result.add = adds
    if (updates.length > 0) result.upd = updates
    if (deletes.length > 0) result.del = deletes

    console.log('DELTA CONVERSION: Converted delta result:', result);
    return result
  }
}

import type { EntityState } from '../net/protocol'

interface PredictedMove {
  x: number
  y: number
  timestamp: number
  confirmed: boolean
}

export class EntityStore {
  youId: number = 0
  tick: number = 0
  entities = new Map<number | string, EntityState>()
  private predictedMoves = new Map<number, PredictedMove[]>()
  private readonly PREDICTION_TIMEOUT = 1000

  applyFull(you: number, tick: number, list: EntityState[]): void {
    this.youId = you
    this.tick = tick
    this.entities.clear()
    this.predictedMoves.clear()
    for (const e of list) this.entities.set(e.id, { ...e })
  }

  applyDelta(tick: number, delta: {
    add?: EntityState[]
    upd?: Array<Partial<EntityState> & { id: number | string }>
    del?: (number | string)[]
  }): void {
    this.tick = tick
    console.log('EntityStore applyDelta called:', delta);
    
    if (delta.add) {
      console.log('Adding entities:', delta.add);
      for (const e of delta.add) {
        console.log('Adding entity to store:', e.id, e);
        this.entities.set(e.id, { ...e });
      }
    }
    
    if (delta.upd) {
      console.log('Updating entities:', delta.upd);
      for (const u of delta.upd) {
        const prev = this.entities.get(u.id)
        if (!prev) continue
        
        // Handle server corrections for your player
        if (u.id === this.youId && (u.x !== undefined || u.y !== undefined)) {
          this.reconcilePrediction(u.x ?? prev.x, u.y ?? prev.y)
        }
        
        this.entities.set(u.id, { ...prev, ...u })
      }
    }
    
    if (delta.del) {
      console.log('Removing entities:', delta.del);
      for (const id of delta.del) this.entities.delete(id);
    }
    
    console.log('EntityStore after applyDelta, total entities:', this.entities.size);
    this.cleanupOldPredictions()
  }

  predictMovement(playerId: number, x: number, y: number): void {
    if (playerId !== this.youId) return
    
    const timestamp = Date.now()
    if (!this.predictedMoves.has(playerId)) {
      this.predictedMoves.set(playerId, [])
    }
    
    this.predictedMoves.get(playerId)!.push({
      x, y, timestamp, confirmed: false
    })
    
    // Apply prediction immediately to local entity
    const entity = this.entities.get(playerId)
    if (entity) {
      entity.x = x
      entity.y = y
    }
  }

  private reconcilePrediction(serverX: number, serverY: number): void {
    const predictions = this.predictedMoves.get(this.youId)
    if (!predictions) return
    
    // Find which prediction the server confirmed
    let confirmedIndex = -1
    for (let i = 0; i < predictions.length; i++) {
      const pred = predictions[i]
      if (Math.abs(pred.x - serverX) < 1 && Math.abs(pred.y - serverY) < 1) {
        confirmedIndex = i
        break
      }
    }
    
    if (confirmedIndex >= 0) {
      // Server confirmed prediction, remove confirmed predictions
      predictions.splice(0, confirmedIndex + 1)
    } else {
      // Server correction - rollback and replay
      const entity = this.entities.get(this.youId)
      if (entity) {
        entity.x = serverX
        entity.y = serverY
        
        // Replay unconfirmed predictions
        for (const pred of predictions) {
          entity.x = pred.x
          entity.y = pred.y
          pred.confirmed = false
        }
      }
    }
  }

  private cleanupOldPredictions(): void {
    const now = Date.now()
    for (const [playerId, predictions] of this.predictedMoves.entries()) {
      const filtered = predictions.filter(p => now - p.timestamp < this.PREDICTION_TIMEOUT)
      if (filtered.length === 0) {
        this.predictedMoves.delete(playerId)
      } else {
        this.predictedMoves.set(playerId, filtered)
      }
    }
  }
}



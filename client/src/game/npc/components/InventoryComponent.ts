import { BaseNPCComponent } from '../core/NPCComponent'

export interface Item {
  id: string
  name: string
  description: string
  icon: string
  stackable: boolean
  maxStack: number
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
  value: number
  weight: number
  category: 'weapon' | 'armor' | 'consumable' | 'misc' | 'quest'
  properties?: Record<string, any>
}

export interface InventorySlot {
  item: Item | null
  quantity: number
}

export interface LootTable {
  id: string
  name: string
  drops: LootDrop[]
}

export interface LootDrop {
  itemId: string
  chance: number // 0-1
  minQuantity: number
  maxQuantity: number
  condition?: string // Optional condition for drop
}

export class InventoryComponent extends BaseNPCComponent {
  readonly type = 'inventory'
  
  slots: InventorySlot[] = []
  maxSlots: number = 20
  
  // Shop functionality
  isShop: boolean = false
  shopInventory: InventorySlot[] = []
  shopRestockTime: number = 0 // 0 = no restock
  lastRestockTimestamp: number = 0
  buyMultiplier: number = 1.0 // Price multiplier when selling to player
  sellMultiplier: number = 0.5 // Price multiplier when buying from player
  
  // Loot table
  lootTable: LootTable | null = null
  hasBeenLooted: boolean = false
  
  constructor(maxSlots: number = 20) {
    super()
    this.maxSlots = maxSlots
    this.initializeSlots()
  }
  
  private initializeSlots(): void {
    this.slots = Array(this.maxSlots).fill(null).map(() => ({ item: null, quantity: 0 }))
    if (this.isShop) {
      this.shopInventory = Array(this.maxSlots).fill(null).map(() => ({ item: null, quantity: 0 }))
    }
  }
  
  onAttach(npc: any): void {
    // Initialize default inventory based on NPC type
    if (npc.kind === 'merchant') {
      this.setupAsShop()
    }
  }
  
  private setupAsShop(): void {
    this.isShop = true
    this.shopRestockTime = 24 * 60 * 60 * 1000 // 24 hours
    this.initializeSlots()
    
    // Add some default shop items
    // This would be loaded from data files in a real implementation
  }
  
  addItem(item: Item, quantity: number = 1): boolean {
    if (quantity <= 0) return false
    
    // Try to stack with existing items
    if (item.stackable) {
      const existingSlot = this.slots.find(slot => 
        slot.item && slot.item.id === item.id && slot.quantity < item.maxStack
      )
      
      if (existingSlot) {
        const spaceAvailable = item.maxStack - existingSlot.quantity
        const amountToAdd = Math.min(quantity, spaceAvailable)
        existingSlot.quantity += amountToAdd
        quantity -= amountToAdd
        
        if (quantity === 0) return true
      }
    }
    
    // Find empty slots for remaining items
    while (quantity > 0) {
      const emptySlot = this.slots.find(slot => !slot.item)
      if (!emptySlot) return false // No space
      
      const amountForSlot = item.stackable ? Math.min(quantity, item.maxStack) : 1
      emptySlot.item = { ...item }
      emptySlot.quantity = amountForSlot
      quantity -= amountForSlot
    }
    
    return true
  }
  
  removeItem(itemId: string, quantity: number = 1): number {
    let remainingToRemove = quantity
    
    for (const slot of this.slots) {
      if (slot.item && slot.item.id === itemId && remainingToRemove > 0) {
        const amountToRemove = Math.min(slot.quantity, remainingToRemove)
        slot.quantity -= amountToRemove
        remainingToRemove -= amountToRemove
        
        if (slot.quantity <= 0) {
          slot.item = null
          slot.quantity = 0
        }
      }
    }
    
    return quantity - remainingToRemove // Amount actually removed
  }
  
  hasItem(itemId: string, quantity: number = 1): boolean {
    const totalQuantity = this.slots
      .filter(slot => slot.item && slot.item.id === itemId)
      .reduce((sum, slot) => sum + slot.quantity, 0)
    
    return totalQuantity >= quantity
  }
  
  getItemQuantity(itemId: string): number {
    return this.slots
      .filter(slot => slot.item && slot.item.id === itemId)
      .reduce((sum, slot) => sum + slot.quantity, 0)
  }
  
  // Shop functionality
  canBuyFrom(): boolean {
    return this.isShop
  }
  
  getBuyPrice(itemId: string): number {
    const shopSlot = this.shopInventory.find(slot => slot.item && slot.item.id === itemId)
    if (!shopSlot || !shopSlot.item) return 0
    
    return Math.floor(shopSlot.item.value * this.buyMultiplier)
  }
  
  getSellPrice(itemId: string): number {
    // This would look up the item from a database/registry
    // For now, return a default value
    return Math.floor(100 * this.sellMultiplier)
  }
  
  buyFromShop(itemId: string, quantity: number): Item | null {
    if (!this.isShop) return null
    
    const shopSlot = this.shopInventory.find(slot => 
      slot.item && slot.item.id === itemId && slot.quantity >= quantity
    )
    
    if (!shopSlot || !shopSlot.item) return null
    
    shopSlot.quantity -= quantity
    if (shopSlot.quantity <= 0) {
      const item = shopSlot.item
      shopSlot.item = null
      shopSlot.quantity = 0
      return item
    }
    
    return { ...shopSlot.item }
  }
  
  sellToShop(item: Item, quantity: number): boolean {
    if (!this.isShop) return false
    
    // Add to shop inventory (simplified - no space checking for shops)
    const existingSlot = this.shopInventory.find(slot => 
      slot.item && slot.item.id === item.id
    )
    
    if (existingSlot) {
      existingSlot.quantity += quantity
    } else {
      const emptySlot = this.shopInventory.find(slot => !slot.item)
      if (emptySlot) {
        emptySlot.item = { ...item }
        emptySlot.quantity = quantity
      }
    }
    
    return true
  }
  
  // Loot functionality
  generateLoot(): Item[] {
    if (!this.lootTable || this.hasBeenLooted) return []
    
    const loot: Item[] = []
    
    for (const drop of this.lootTable.drops) {
      if (Math.random() <= drop.chance) {
        const quantity = Math.floor(
          Math.random() * (drop.maxQuantity - drop.minQuantity + 1)
        ) + drop.minQuantity
        
        // This would look up the actual item from a registry
        const item: Item = {
          id: drop.itemId,
          name: `Item ${drop.itemId}`,
          description: 'A dropped item',
          icon: 'default',
          stackable: true,
          maxStack: 99,
          rarity: 'common',
          value: 10,
          weight: 1,
          category: 'misc'
        }
        
        for (let i = 0; i < quantity; i++) {
          loot.push(item)
        }
      }
    }
    
    this.hasBeenLooted = true
    return loot
  }
  
  restockShop(): void {
    if (!this.isShop || this.shopRestockTime === 0) return
    
    const now = Date.now()
    if (now - this.lastRestockTimestamp >= this.shopRestockTime) {
      // Restock logic - would load from data files
      this.lastRestockTimestamp = now
    }
  }
  
  serialize(): any {
    return {
      slots: this.slots,
      maxSlots: this.maxSlots,
      isShop: this.isShop,
      shopInventory: this.shopInventory,
      shopRestockTime: this.shopRestockTime,
      lastRestockTimestamp: this.lastRestockTimestamp,
      buyMultiplier: this.buyMultiplier,
      sellMultiplier: this.sellMultiplier,
      lootTable: this.lootTable,
      hasBeenLooted: this.hasBeenLooted
    }
  }
  
  deserialize(data: any): void {
    this.slots = data.slots || []
    this.maxSlots = data.maxSlots || 20
    this.isShop = data.isShop || false
    this.shopInventory = data.shopInventory || []
    this.shopRestockTime = data.shopRestockTime || 0
    this.lastRestockTimestamp = data.lastRestockTimestamp || 0
    this.buyMultiplier = data.buyMultiplier || 1.0
    this.sellMultiplier = data.sellMultiplier || 0.5
    this.lootTable = data.lootTable || null
    this.hasBeenLooted = data.hasBeenLooted || false
    
    // Ensure slots array is properly sized
    if (this.slots.length !== this.maxSlots) {
      this.initializeSlots()
    }
  }
  
  validate(): string[] {
    const errors: string[] = []
    
    if (this.maxSlots <= 0) {
      errors.push('Max slots must be greater than 0')
    }
    
    if (this.buyMultiplier < 0 || this.sellMultiplier < 0) {
      errors.push('Price multipliers cannot be negative')
    }
    
    if (this.lootTable && this.lootTable.drops.some(drop => 
      drop.chance < 0 || drop.chance > 1 || drop.minQuantity < 0 || drop.maxQuantity < drop.minQuantity
    )) {
      errors.push('Invalid loot table configuration')
    }
    
    return errors
  }
}
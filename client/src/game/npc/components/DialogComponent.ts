import { BaseNPCComponent } from '../core/NPCComponent'

export interface DialogOption {
  id: string
  text: string
  condition?: string // Optional condition to show this option
  action?: DialogAction
  nextNodeId?: string
}

export interface DialogAction {
  type: 'giveItem' | 'takeItem' | 'giveQuest' | 'completeQuest' | 'setFlag' | 'playSound'
  params: Record<string, any>
}

export interface DialogNode {
  id: string
  text: string
  speaker: string // NPC name or 'player'
  options: DialogOption[]
  isEnd?: boolean
  conditions?: string[] // Conditions to reach this node
  actions?: DialogAction[] // Actions to execute when node is reached
}

export class DialogComponent extends BaseNPCComponent {
  readonly type = 'dialog'
  
  dialogTree: DialogNode[] = []
  currentNodeId: string | null = null
  
  // Dialog state
  isInDialog: boolean = false
  dialogPartner: string | null = null // Player ID or other NPC ID
  
  // Flags and variables for dialog conditions
  flags: Set<string> = new Set()
  variables: Map<string, any> = new Map()
  
  onAttach(npc: any): void {
    this.setupDefaultDialog()
  }
  
  private setupDefaultDialog(): void {
    if (this.dialogTree.length === 0) {
      this.dialogTree = [
        {
          id: 'greeting',
          text: 'Hello there, traveler!',
          speaker: npc.name || 'Unknown',
          options: [
            {
              id: 'hello',
              text: 'Hello!',
              nextNodeId: 'farewell'
            },
            {
              id: 'bye',
              text: 'Goodbye.',
              nextNodeId: 'farewell'
            }
          ]
        },
        {
          id: 'farewell',
          text: 'Safe travels!',
          speaker: npc.name || 'Unknown',
          options: [],
          isEnd: true
        }
      ]
    }
  }
  
  startDialog(partnerId: string): boolean {
    if (this.isInDialog) return false
    
    this.isInDialog = true
    this.dialogPartner = partnerId
    this.currentNodeId = this.getStartingNode()
    
    return true
  }
  
  endDialog(): void {
    this.isInDialog = false
    this.dialogPartner = null
    this.currentNodeId = null
  }
  
  private getStartingNode(): string | null {
    // Find the first valid node based on conditions
    for (const node of this.dialogTree) {
      if (this.evaluateConditions(node.conditions || [])) {
        return node.id
      }
    }
    
    // Fallback to first node
    return this.dialogTree[0]?.id || null
  }
  
  getCurrentNode(): DialogNode | null {
    if (!this.currentNodeId) return null
    return this.dialogTree.find(node => node.id === this.currentNodeId) || null
  }
  
  selectOption(optionId: string): boolean {
    const currentNode = this.getCurrentNode()
    if (!currentNode) return false
    
    const option = currentNode.options.find(opt => opt.id === optionId)
    if (!option) return false
    
    // Check option condition
    if (option.condition && !this.evaluateCondition(option.condition)) {
      return false
    }
    
    // Execute option action
    if (option.action) {
      this.executeAction(option.action)
    }
    
    // Move to next node or end dialog
    if (option.nextNodeId) {
      this.currentNodeId = option.nextNodeId
      
      // Execute node actions
      const nextNode = this.getCurrentNode()
      if (nextNode?.actions) {
        nextNode.actions.forEach(action => this.executeAction(action))
      }
      
      // Check if dialog should end
      if (nextNode?.isEnd) {
        this.endDialog()
      }
    } else {
      this.endDialog()
    }
    
    return true
  }
  
  private evaluateConditions(conditions: string[]): boolean {
    return conditions.every(condition => this.evaluateCondition(condition))
  }
  
  private evaluateCondition(condition: string): boolean {
    // Simple condition parser - can be expanded
    if (condition.startsWith('flag:')) {
      const flagName = condition.substring(5)
      return this.flags.has(flagName)
    }
    
    if (condition.startsWith('!flag:')) {
      const flagName = condition.substring(6)
      return !this.flags.has(flagName)
    }
    
    if (condition.startsWith('var:')) {
      const [varName, operator, value] = condition.substring(4).split(' ')
      const varValue = this.variables.get(varName)
      
      switch (operator) {
        case '==': return varValue == value
        case '!=': return varValue != value
        case '>': return Number(varValue) > Number(value)
        case '<': return Number(varValue) < Number(value)
        case '>=': return Number(varValue) >= Number(value)
        case '<=': return Number(varValue) <= Number(value)
      }
    }
    
    return true
  }
  
  private executeAction(action: DialogAction): void {
    switch (action.type) {
      case 'setFlag':
        if (action.params.flag) {
          this.flags.add(action.params.flag)
        }
        break
        
      case 'giveItem':
        // Integrate with inventory system
        console.log('Giving item:', action.params.itemId)
        break
        
      case 'takeItem':
        // Integrate with inventory system  
        console.log('Taking item:', action.params.itemId)
        break
        
      case 'giveQuest':
        // Integrate with quest system
        console.log('Giving quest:', action.params.questId)
        break
        
      case 'completeQuest':
        // Integrate with quest system
        console.log('Completing quest:', action.params.questId)
        break
        
      case 'playSound':
        // Integrate with audio system
        console.log('Playing sound:', action.params.soundId)
        break
    }
  }
  
  addDialogNode(node: DialogNode): void {
    const existingIndex = this.dialogTree.findIndex(n => n.id === node.id)
    if (existingIndex >= 0) {
      this.dialogTree[existingIndex] = node
    } else {
      this.dialogTree.push(node)
    }
  }
  
  removeDialogNode(nodeId: string): boolean {
    const index = this.dialogTree.findIndex(n => n.id === nodeId)
    if (index >= 0) {
      this.dialogTree.splice(index, 1)
      return true
    }
    return false
  }
  
  setFlag(flag: string): void {
    this.flags.add(flag)
  }
  
  clearFlag(flag: string): void {
    this.flags.delete(flag)
  }
  
  setVariable(name: string, value: any): void {
    this.variables.set(name, value)
  }
  
  serialize(): any {
    return {
      dialogTree: this.dialogTree,
      flags: Array.from(this.flags),
      variables: Object.fromEntries(this.variables)
    }
  }
  
  deserialize(data: any): void {
    this.dialogTree = data.dialogTree || []
    this.flags = new Set(data.flags || [])
    this.variables = new Map(Object.entries(data.variables || {}))
  }
  
  validate(): string[] {
    const errors: string[] = []
    
    if (this.dialogTree.length === 0) {
      errors.push('Dialog tree cannot be empty')
    }
    
    // Check for orphaned nodes
    const nodeIds = new Set(this.dialogTree.map(n => n.id))
    for (const node of this.dialogTree) {
      for (const option of node.options) {
        if (option.nextNodeId && !nodeIds.has(option.nextNodeId)) {
          errors.push(`Node ${node.id} references non-existent node: ${option.nextNodeId}`)
        }
      }
    }
    
    // Check for duplicate node IDs
    const duplicates = this.dialogTree.filter((node, index) => 
      this.dialogTree.findIndex(n => n.id === node.id) !== index
    )
    if (duplicates.length > 0) {
      errors.push(`Duplicate node IDs found: ${duplicates.map(n => n.id).join(', ')}`)
    }
    
    return errors
  }
}
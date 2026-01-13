import { NPCTemplate, NPCTemplateManager } from '../../game/npc/templates/NPCTemplate'

export function initializeDefaultTemplates(): void {
  // Guard Template
  const guardTemplate = new NPCTemplate({
    id: 'guard',
    name: 'Guard',
    description: 'A basic guard NPC with patrol behavior',
    category: 'combat',
    baseStats: {
      hp: 120,
      attack: 15,
      speed: 50
    },
    faction: 'neutral',
    spriteKey: 'warrior',
    animationSet: 'warrior',
    components: [
      {
        type: 'behavior',
        config: {
          currentState: 'patrol',
          config: {
            defaultState: 'patrol',
            transitionRules: [
              { from: 'patrol', to: 'chase', condition: 'playerNearby', priority: 10 },
              { from: 'chase', to: 'patrol', condition: 'playerFar', priority: 5 }
            ]
          },
          patrolPoints: [
            { x: 100, y: 100 },
            { x: 200, y: 100 },
            { x: 200, y: 200 },
            { x: 100, y: 200 }
          ]
        }
      },
      {
        type: 'dialog',
        config: {
          dialogTree: [
            {
              id: 'greeting',
              text: 'Halt! State your business.',
              speaker: 'Guard',
              options: [
                {
                  id: 'peaceful',
                  text: 'I come in peace.',
                  nextNodeId: 'peaceful_response'
                },
                {
                  id: 'rude',
                  text: 'Get out of my way!',
                  nextNodeId: 'hostile_response'
                }
              ]
            },
            {
              id: 'peaceful_response',
              text: 'Very well, you may pass.',
              speaker: 'Guard',
              options: [],
              isEnd: true
            },
            {
              id: 'hostile_response',
              text: 'How dare you! You are not welcome here!',
              speaker: 'Guard',
              options: [],
              isEnd: true,
              actions: [{ type: 'setFlag', params: { flag: 'guard_hostile' } }]
            }
          ]
        }
      }
    ],
    spawnSettings: {
      levelRange: { min: 1, max: 5 },
      biomes: ['town', 'castle'],
      density: 0.3,
      groupSize: { min: 1, max: 2 }
    },
    tags: ['combat', 'patrol', 'dialog'],
    author: 'System',
    version: '1.0.0'
  })

  // Merchant Template
  const merchantTemplate = new NPCTemplate({
    id: 'merchant',
    name: 'Merchant',
    description: 'A friendly merchant who buys and sells items',
    category: 'merchant',
    baseStats: {
      hp: 80,
      attack: 5,
      speed: 40
    },
    faction: 'friendly',
    spriteKey: 'mage', // Using mage sprite for merchant
    animationSet: 'mage',
    components: [
      {
        type: 'inventory',
        config: {
          maxSlots: 30,
          isShop: true,
          shopRestockTime: 86400000, // 24 hours
          buyMultiplier: 1.2,
          sellMultiplier: 0.6,
          shopInventory: [] // Would be populated with items
        }
      },
      {
        type: 'dialog',
        config: {
          dialogTree: [
            {
              id: 'greeting',
              text: 'Welcome to my shop! What can I do for you?',
              speaker: 'Merchant',
              options: [
                {
                  id: 'buy',
                  text: 'I want to buy something.',
                  nextNodeId: 'shop_menu'
                },
                {
                  id: 'sell',
                  text: 'I want to sell something.',
                  nextNodeId: 'sell_menu'
                },
                {
                  id: 'leave',
                  text: 'Just looking, thanks.',
                  nextNodeId: 'farewell'
                }
              ]
            },
            {
              id: 'shop_menu',
              text: 'Browse my wares!',
              speaker: 'Merchant',
              options: [],
              isEnd: true,
              actions: [{ type: 'openShop', params: {} }]
            },
            {
              id: 'sell_menu',
              text: 'Let me see what you have to offer.',
              speaker: 'Merchant',
              options: [],
              isEnd: true,
              actions: [{ type: 'openSellMenu', params: {} }]
            },
            {
              id: 'farewell',
              text: 'Come back anytime!',
              speaker: 'Merchant',
              options: [],
              isEnd: true
            }
          ]
        }
      }
    ],
    spawnSettings: {
      levelRange: { min: 1, max: 10 },
      biomes: ['town', 'market'],
      density: 0.1,
      groupSize: { min: 1, max: 1 }
    },
    tags: ['merchant', 'shop', 'friendly'],
    author: 'System',
    version: '1.0.0'
  })

  // Quest Giver Template
  const questGiverTemplate = new NPCTemplate({
    id: 'quest_giver',
    name: 'Quest Giver',
    description: 'An NPC who provides quests to players',
    category: 'quest',
    baseStats: {
      hp: 100,
      attack: 10,
      speed: 45
    },
    faction: 'friendly',
    spriteKey: 'archer', // Using archer sprite for quest giver
    animationSet: 'archer',
    components: [
      {
        type: 'quest',
        config: {
          isQuestGiver: true,
          questGiverType: 'always',
          availableQuests: [
            {
              id: 'kill_rats',
              name: 'Rat Problem',
              description: 'The town is overrun with rats. Please help us!',
              category: 'side',
              level: 1,
              objectives: [
                {
                  id: 'kill_rats',
                  type: 'kill',
                  description: 'Kill 10 rats',
                  target: 'rat',
                  quantity: 10,
                  currentProgress: 0,
                  completed: false
                }
              ],
              rewards: [
                { type: 'xp', value: 100 },
                { type: 'gold', value: 50 }
              ],
              isActive: false,
              isCompleted: false,
              canTurnIn: false,
              giver: 'quest_giver'
            }
          ]
        }
      },
      {
        type: 'dialog',
        config: {
          dialogTree: [
            {
              id: 'greeting',
              text: 'Greetings, adventurer! I have a task that needs doing.',
              speaker: 'Quest Giver',
              options: [
                {
                  id: 'quest',
                  text: 'What kind of task?',
                  nextNodeId: 'quest_offer'
                },
                {
                  id: 'not_interested',
                  text: 'Not interested right now.',
                  nextNodeId: 'farewell'
                }
              ]
            },
            {
              id: 'quest_offer',
              text: 'The town has been plagued by rats. Will you help us?',
              speaker: 'Quest Giver',
              options: [
                {
                  id: 'accept',
                  text: 'I\'ll take care of it.',
                  nextNodeId: 'quest_accepted'
                },
                {
                  id: 'decline',
                  text: 'Sorry, I\'m too busy.',
                  nextNodeId: 'farewell'
                }
              ]
            },
            {
              id: 'quest_accepted',
              text: 'Excellent! Come back when you\'re done.',
              speaker: 'Quest Giver',
              options: [],
              isEnd: true,
              actions: [{ type: 'giveQuest', params: { questId: 'kill_rats' } }]
            },
            {
              id: 'farewell',
              text: 'Perhaps another time.',
              speaker: 'Quest Giver',
              options: [],
              isEnd: true
            }
          ]
        }
      }
    ],
    spawnSettings: {
      levelRange: { min: 1, max: 10 },
      biomes: ['town', 'village'],
      density: 0.05,
      groupSize: { min: 1, max: 1 }
    },
    tags: ['quest', 'dialog', 'important'],
    author: 'System',
    version: '1.0.0'
  })

  // Civilian Template
  const civilianTemplate = new NPCTemplate({
    id: 'civilian',
    name: 'Civilian',
    description: 'A basic townsperson with simple dialog',
    category: 'civilian',
    baseStats: {
      hp: 60,
      attack: 3,
      speed: 35
    },
    faction: 'neutral',
    spriteKey: 'sheep_idle', // Using sheep as civilian placeholder
    animationSet: 'sheep',
    components: [
      {
        type: 'dialog',
        config: {
          dialogTree: [
            {
              id: 'greeting',
              text: 'Good day to you!',
              speaker: 'Civilian',
              options: [
                {
                  id: 'hello',
                  text: 'Hello there!',
                  nextNodeId: 'friendly_chat'
                },
                {
                  id: 'bye',
                  text: 'Goodbye.',
                  nextNodeId: 'farewell'
                }
              ]
            },
            {
              id: 'friendly_chat',
              text: 'Beautiful weather we\'re having, isn\'t it?',
              speaker: 'Civilian',
              options: [
                {
                  id: 'agree',
                  text: 'Yes, it\'s lovely.',
                  nextNodeId: 'farewell'
                },
                {
                  id: 'disagree',
                  text: 'I prefer the rain.',
                  nextNodeId: 'farewell'
                }
              ]
            },
            {
              id: 'farewell',
              text: 'Take care now!',
              speaker: 'Civilian',
              options: [],
              isEnd: true
            }
          ]
        }
      }
    ],
    spawnSettings: {
      levelRange: { min: 1, max: 10 },
      biomes: ['town', 'village', 'farm'],
      density: 0.8,
      groupSize: { min: 1, max: 3 }
    },
    tags: ['civilian', 'dialog', 'common'],
    author: 'System',
    version: '1.0.0'
  })

  // Register all templates
  NPCTemplateManager.registerTemplate(guardTemplate)
  NPCTemplateManager.registerTemplate(merchantTemplate)
  NPCTemplateManager.registerTemplate(questGiverTemplate)
  NPCTemplateManager.registerTemplate(civilianTemplate)

  console.log('Default NPC templates initialized:', NPCTemplateManager.getAllTemplates().length)
}
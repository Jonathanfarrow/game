# Complete Game Structure Overview

## 🏗️ Overall Architecture

Your game is structured with **data files** (scenes, quests, world events) that are managed by **code systems**. Here's how it all fits together:

```
📁 /Users/jonny/Documents/game/
├── 📁 client/                    # Frontend game client
├── 📁 server/                    # Backend game server  
├── 📁 shared/                    # Shared types/interfaces
└── 📁 data/                      # Game content data files
    ├── 📁 scenes/                # Scene definition files
    ├── 📁 quests/                # Quest template files
    ├── 📁 world-events/          # World event configurations
    ├── 📁 npcs/                  # NPC template definitions
    └── 📁 items/                 # Item definitions
```

## 🗺️ Scene System Structure

### **Scene Files** (Data):
```
📁 data/scenes/
├── village_square.json          # Village scene definition
├── forest_clearing.json         # Forest scene definition
├── dungeon_entrance.json        # Dungeon scene definition
└── tavern_interior.json         # Indoor scene definition
```

### **Scene File Format**:
```json
{
  "id": "village_square",
  "name": "Village Square",
  "description": "The bustling heart of the village",
  "tilemap": {
    "file": "maps/village_square.json",    // Tiled map file
    "width": 800,
    "height": 600
  },
  "entities": {
    "npcs": [
      {
        "id": "village_elder_001",
        "templateId": "elder_template",
        "position": { "x": 400, "y": 300 },
        "questAssignments": ["clear_forest_quest"]
      }
    ],
    "spawnPoints": [
      {
        "id": "goblin_spawn_1",
        "position": { "x": 100, "y": 200 },
        "type": "enemy",
        "questNodeId": "kill_goblins_node"
      }
    ]
  },
  "transitions": [
    {
      "id": "to_forest",
      "targetScene": "forest_clearing",
      "triggerArea": { "x": 50, "y": 300, "width": 64, "height": 64 },
      "spawnPoint": { "x": 750, "y": 300 },
      "requirements": { "minLevel": 1 }
    }
  ],
  "worldEvents": [
    {
      "eventId": "goblin_raid",
      "probability": 0.1,
      "checkInterval": 3600000,
      "conditions": { "timeOfDay": "night" }
    }
  ],
  "settings": {
    "backgroundMusic": "village_theme",
    "weather": "clear",
    "enablePVP": false,
    "safeZone": true
  }
}
```

### **Scene Code Systems**:
```typescript
// /client/src/game/core/SceneManager.ts
class SceneManager {
  loadScene(sceneId: string): Promise<Scene>
  transitionToScene(targetScene: string, player: Player): Promise<void>
  getCurrentScene(): Scene
}

// /client/src/scenes/GameScene.ts  
class GameScene extends Phaser.Scene {
  // Handles rendering, entities, player interaction
}
```

## 🎯 Quest System Structure

### **Quest Files** (Data):
```
📁 data/quests/
├── clear_forest.json            # Kill quest template
├── herb_collection.json         # Collection quest template
├── village_delivery.json        # Delivery quest template
└── npc_conversation.json        # Social quest template
```

### **Quest File Format**:
```json
{
  "id": "clear_forest_quest",
  "name": "Clear the Forest",
  "description": "Help the village by clearing goblins from the forest",
  "type": "sequential",
  "nodes": [
    {
      "id": "start_node",
      "type": "start",
      "title": "Quest Start",
      "data": {
        "questName": "Clear the Forest",
        "questGiver": "village_elder_001"
      }
    },
    {
      "id": "kill_goblins_node", 
      "type": "objective",
      "title": "Kill 5 Goblins",
      "data": {
        "objectiveType": "kill_entity",
        "target": "goblin",
        "quantity": 5,
        "sceneId": "forest_clearing"    // Scene assignment
      }
    },
    {
      "id": "return_node",
      "type": "objective", 
      "title": "Return to Elder",
      "data": {
        "objectiveType": "talk_to_npc",
        "target": "village_elder_001"
      }
    }
  ],
  "connections": [
    { "fromNodeId": "start_node", "toNodeId": "kill_goblins_node" },
    { "fromNodeId": "kill_goblins_node", "toNodeId": "return_node" }
  ],
  "assignments": [
    {
      "type": "quest_assignment",
      "npcId": "village_elder_001",
      "sceneId": "village_square"
    },
    {
      "type": "node_assignment", 
      "nodeId": "kill_goblins_node",
      "sceneId": "forest_clearing",
      "scope": "scene_specific",
      "spawnData": {
        "enemyType": "goblin",
        "quantity": 5,
        "spawnPoints": [
          { "x": 200, "y": 150 },
          { "x": 300, "y": 200 }
        ]
      }
    }
  ]
}
```

### **Quest Code Systems**:
```typescript
// /server/src/quest/QuestEngine.ts
class QuestEngine {
  loadQuestTemplate(questId: string): Promise<QuestTemplate>
  activateQuest(playerId: string, questId: string): Promise<void>
  updateProgress(playerId: string, questId: string, progress: any): Promise<void>
}

// /client/src/editor/quest/QuestBuilder.ts
class QuestBuilder {
  // Visual node-based quest editor
  exportQuest(): QuestTemplate
  loadQuest(template: QuestTemplate): void
}
```

## 🌍 World Events Structure

### **World Event Files** (Data):
```
📁 data/world-events/
├── goblin_raid.json             # Combat event
├── merchant_caravan.json        # NPC spawn event  
├── seasonal_festival.json       # Special event
└── weather_storm.json           # Environment event
```

### **World Event File Format**:
```json
{
  "id": "goblin_raid",
  "name": "Goblin Raid",
  "description": "Goblins attack the village at night",
  "type": "enemy_spawn",
  "probability": 0.1,
  "checkInterval": 3600000,
  "conditions": [
    { "type": "time_of_day", "value": "night" },
    { "type": "min_players", "value": 2 },
    { "type": "weather", "value": "clear" }
  ],
  "effects": {
    "spawnEnemies": [
      {
        "enemyType": "goblin_raider",
        "quantity": 5,
        "level": 8,
        "spawnArea": "village_outskirts",
        "duration": 900000  // 15 minutes
      }
    ],
    "announcements": [
      {
        "message": "🚨 Goblins are attacking the village!",
        "type": "warning",
        "sound": "raid_horn"
      }
    ],
    "rewards": {
      "participationXP": 100,
      "completionReward": {
        "gold": 50,
        "items": ["village_defender_badge"]
      }
    }
  },
  "applicableScenes": ["village_square", "village_outskirts"],
  "cooldown": 7200000  // 2 hours between raids
}
```

### **World Event Code Systems**:
```typescript
// /server/src/world/WorldEventManager.ts
class WorldEventManager {
  loadWorldEvent(eventId: string): Promise<WorldEvent>
  checkEventTriggers(sceneId: string): Promise<void>
  triggerEvent(eventId: string, sceneId: string): Promise<void>
}
```

## 👥 NPC System Structure

### **NPC Template Files** (Data):
```
📁 data/npcs/
├── quest_giver.json             # Quest giving NPCs
├── merchant.json                # Shop NPCs
├── guard.json                   # Security NPCs
└── enemy_goblin.json            # Enemy NPCs
```

### **NPC Template Format**:
```json
{
  "id": "village_elder_template",
  "name": "Village Elder",
  "type": "quest_giver",
  "appearance": {
    "sprite": "elder_sprite",
    "animations": ["idle", "talk", "gesture"]
  },
  "behavior": {
    "type": "stationary",
    "interactionRadius": 50,
    "dialogue": {
      "greeting": "Hello, brave adventurer!",
      "questOffer": "The forest is overrun with goblins...",
      "questComplete": "Thank you for your service!"
    }
  },
  "components": {
    "quest": {
      "offeredQuests": ["clear_forest_quest"],
      "completableQuests": ["clear_forest_quest"]
    },
    "inventory": {
      "shop": false,
      "items": []
    }
  }
}
```

## 🎮 How The Systems Connect

### **1. Scene Loading Process**:
```
1. SceneManager.loadScene("village_square")
2. Loads village_square.json scene definition
3. NPCManager spawns NPCs from scene.entities.npcs
4. QuestAssignmentManager activates quest assignments
5. WorldEventManager registers scene events
6. Scene rendered with all entities placed
```

### **2. Quest Activation Process**:
```
1. Player talks to village_elder_001
2. NPCManager checks elder's quest assignments
3. QuestEngine offers "clear_forest_quest"
4. Player accepts quest
5. QuestAssignmentManager activates quest nodes
6. "kill_goblins_node" spawns 5 goblins in forest_clearing
7. Progress tracked when player kills goblins in forest
```

### **3. World Event Triggering**:
```
1. WorldEventManager checks events every hour
2. Finds "goblin_raid" event for village_square
3. Checks conditions: time=night ✓, players>2 ✓
4. Rolls probability: 10% chance
5. If triggered: spawns goblin raiders
6. Sends announcement to all players in scene
7. Starts event timer and cleanup
```

### **4. Scene Transition Process**:
```
1. Player walks to forest entrance area (x:50-114, y:300-364)
2. SceneManager detects area trigger
3. Checks requirements: minLevel=1 ✓
4. Initiates transition to "forest_clearing"
5. Saves current scene state
6. Loads forest scene
7. Spawns player at forest spawn point (750, 300)
8. Activates forest-specific quests and events
```

## 📁 Complete File Structure

```
📁 /Users/jonny/Documents/game/
│
├── 📁 client/                           # Game Client
│   ├── 📁 src/
│   │   ├── 📁 scenes/                   # Phaser scene classes
│   │   ├── 📁 game/
│   │   │   ├── 📁 core/                 # Core game systems
│   │   │   ├── 📁 quest/                # Client quest management
│   │   │   └── 📁 npc/                  # Client NPC system
│   │   └── 📁 editor/                   # Game editor tools
│   │       ├── 📁 ui/                   # Editor UI panels
│   │       └── 📁 quest/                # Quest builder
│   └── 📁 assets/                       # Game assets
│
├── 📁 server/                           # Game Server
│   ├── 📁 src/
│   │   ├── 📁 quest/                    # Server quest engine
│   │   ├── 📁 world/                    # World event manager
│   │   ├── 📁 npc/                      # Server NPC management
│   │   └── 📁 scenes/                   # Scene loading/management
│   └── 📁 database/                     # Database schemas
│
├── 📁 shared/                           # Shared Types
│   └── 📁 types/                        # TypeScript interfaces
│
└── 📁 data/                             # Game Content Data
    ├── 📁 scenes/                       # Scene definition files
    │   ├── village_square.json
    │   ├── forest_clearing.json
    │   └── dungeon_entrance.json
    │
    ├── 📁 quests/                       # Quest templates
    │   ├── clear_forest.json
    │   ├── herb_collection.json
    │   └── village_delivery.json
    │
    ├── 📁 world-events/                 # World event configs
    │   ├── goblin_raid.json
    │   ├── merchant_caravan.json
    │   └── seasonal_festival.json
    │
    ├── 📁 npcs/                         # NPC templates
    │   ├── village_elder.json
    │   ├── merchant.json
    │   └── goblin.json
    │
    └── 📁 maps/                         # Tiled map files
        ├── village_square.json
        ├── forest_clearing.json
        └── dungeon_level1.json
```

## 🛠️ Editor Workflow

With the editor panels I've created, you can:

1. **Scene Properties Panel**: Configure scenes, transitions, world events
2. **Quest Builder Panel**: Create quests visually with node editor
3. **Quest Assignment Panel**: Assign quests and nodes to NPCs/scenes
4. **NPC Template Panel**: Design NPC behaviors and components

The editor saves all this data to the JSON files, and the game systems load and execute them at runtime!

This gives you **complete separation** between **game content** (data files) and **game code** (systems), making it easy to create content without programming.
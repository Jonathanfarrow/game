# Code Files Integration with Game Data

## 🏗️ **Code + Data Architecture**

Your game uses a **hybrid approach**: **Data files** for standard content + **Code files** for custom behaviors and complex logic.

```
📁 /Users/jonny/Documents/game/
│
├── 📁 data/                          # Editor-created content
│   ├── 📁 scenes/                    # Scene JSON files
│   ├── 📁 quests/                    # Quest template files  
│   ├── 📁 world-events/              # World event configs
│   └── 📁 npcs/                      # NPC templates
│
├── 📁 scripts/                       # Custom code files
│   ├── 📁 scene-scripts/             # Scene-specific logic
│   ├── 📁 quest-scripts/             # Custom quest behaviors
│   ├── 📁 npc-scripts/               # Advanced NPC AI
│   ├── 📁 event-scripts/             # World event custom logic
│   └── 📁 triggers/                  # Custom trigger conditions
│
├── 📁 client/src/                    # Core game systems
└── 📁 server/src/                    # Server game logic
```

## 🗺️ **Scene Scripts Integration**

### **Data File** (Editor Created):
```json
// data/scenes/village_square.json
{
  "id": "village_square",
  "name": "Village Square", 
  "customScripts": ["village_square_behavior.js"],
  "entities": {
    "npcs": [
      {
        "id": "village_elder_001",
        "customScript": "village_elder_ai.js"
      }
    ]
  },
  "transitions": [
    {
      "id": "secret_passage",
      "customTrigger": "secret_wall_trigger.js"
    }
  ]
}
```

### **Code File** (Custom Logic):
```typescript
// scripts/scene-scripts/village_square_behavior.js
export class VillageSquareBehavior {
    constructor(scene) {
        this.scene = scene;
        this.timeOfDay = 'day';
        this.marketOpen = true;
    }

    onSceneLoad(players) {
        console.log(`${players.length} players entered village square`);
        this.startDayNightCycle();
        this.setupMarketStalls();
    }

    onTimeChange(newTime) {
        this.timeOfDay = newTime;
        
        if (newTime === 'night') {
            this.closeMarket();
            this.enableNightGuards();
        } else if (newTime === 'day') {
            this.openMarket(); 
            this.disableNightGuards();
        }
    }

    // Custom trigger for secret passage
    checkSecretWall(player, position) {
        const secretCode = player.inventory.hasItem('ancient_key');
        const playerLevel = player.level;
        
        if (secretCode && playerLevel >= 10) {
            this.scene.triggerTransition('secret_dungeon', player);
            return true;
        }
        
        if (!secretCode) {
            player.sendMessage("The wall feels different here...");
        }
        
        return false;
    }

    private startDayNightCycle() {
        setInterval(() => {
            this.scene.worldEventManager.checkTimeBasedEvents();
        }, 300000); // Every 5 minutes
    }

    private setupMarketStalls() {
        const marketArea = this.scene.getArea('market_stalls');
        marketArea.npcs.forEach(npc => {
            if (npc.type === 'merchant') {
                npc.refreshInventory();
            }
        });
    }
}
```

### **How They Connect**:
1. **Scene loads** → Reads `village_square.json`
2. **SceneManager** sees `customScripts: ["village_square_behavior.js"]`
3. **Dynamically imports** and **instantiates** `VillageSquareBehavior`
4. **Scene events** trigger code methods automatically
5. **Code can modify** scene behavior in real-time

## 🎯 **Quest Scripts Integration**

### **Data File** (Quest Template):
```json
// data/quests/ancient_artifact.json
{
  "id": "ancient_artifact_quest",
  "name": "The Ancient Artifact",
  "customScript": "ancient_artifact_logic.js",
  "nodes": [
    {
      "id": "puzzle_node",
      "type": "custom",
      "customHandler": "solvePuzzle"
    },
    {
      "id": "boss_fight",
      "type": "objective", 
      "customScript": "artifact_boss_ai.js"
    }
  ]
}
```

### **Code File** (Quest Logic):
```typescript
// scripts/quest-scripts/ancient_artifact_logic.js
export class AncientArtifactQuest {
    constructor(questEngine, questId) {
        this.questEngine = questEngine;
        this.questId = questId;
        this.puzzleSolved = false;
        this.artifactPieces = 0;
    }

    // Custom node handler
    solvePuzzle(player, nodeData) {
        const playerHasPieces = this.checkArtifactPieces(player);
        
        if (playerHasPieces >= 3) {
            this.startPuzzleMinigame(player);
        } else {
            player.sendMessage("You need 3 artifact pieces to attempt this puzzle.");
            return { complete: false, reason: "missing_pieces" };
        }
    }

    startPuzzleMinigame(player) {
        // Launch custom puzzle UI
        player.ui.showPuzzle({
            type: 'symbol_matching',
            difficulty: 'hard',
            timeLimit: 120000, // 2 minutes
            onSuccess: () => this.puzzleCompleted(player),
            onFailure: () => this.puzzleFailed(player)
        });
    }

    puzzleCompleted(player) {
        this.puzzleSolved = true;
        player.sendMessage("The ancient symbols glow with power!");
        
        // Trigger dramatic scene
        this.questEngine.triggerCustomEvent('artifact_awakening', {
            playerId: player.id,
            questId: this.questId,
            sceneEffects: ['screen_shake', 'mystical_glow']
        });

        // Progress to next node
        this.questEngine.completeNode(player.id, this.questId, 'puzzle_node');
    }

    // Custom objective validation
    validateObjective(player, objectiveType, progress) {
        if (objectiveType === 'artifact_assembly') {
            return this.validateArtifactAssembly(player, progress);
        }
        return false;
    }

    validateArtifactAssembly(player, progress) {
        const requiredComponents = ['crystal_core', 'metal_frame', 'power_source'];
        const playerComponents = progress.components || [];
        
        const hasAll = requiredComponents.every(comp => 
            playerComponents.includes(comp)
        );

        if (hasAll && this.puzzleSolved) {
            this.completeArtifactQuest(player);
            return true;
        }

        return false;
    }
}
```

## 👥 **NPC Scripts Integration**

### **Data File** (NPC Template):
```json
// data/npcs/mysterious_oracle.json
{
  "id": "mysterious_oracle",
  "name": "The Oracle",
  "customScript": "oracle_ai.js",
  "behavior": {
    "type": "custom",
    "aiScript": "oracle_prophecy_system"
  },
  "dialogue": {
    "customHandler": "generateProphecy"
  }
}
```

### **Code File** (Advanced AI):
```typescript
// scripts/npc-scripts/oracle_ai.js
export class OracleAI {
    constructor(npc, sceneManager) {
        this.npc = npc;
        this.sceneManager = sceneManager;
        this.prophecies = this.loadProphecyDatabase();
        this.playerMemory = new Map(); // Remember past interactions
    }

    // Custom dialogue handler
    generateProphecy(player, dialogueContext) {
        const playerHistory = this.getPlayerHistory(player);
        const currentQuests = player.activeQuests;
        const unlockedAreas = player.unlockedAreas;

        // AI generates personalized prophecy
        const prophecy = this.createPersonalizedProphecy(
            playerHistory, 
            currentQuests, 
            unlockedAreas
        );

        // Update memory
        this.playerMemory.set(player.id, {
            lastVisit: Date.now(),
            propheciesGiven: (playerHistory.propheciesGiven || 0) + 1,
            playerLevel: player.level
        });

        return {
            text: prophecy,
            mood: this.calculateOracleMood(player),
            actions: this.getAvailableActions(player)
        };
    }

    createPersonalizedProphecy(history, quests, areas) {
        const templates = this.prophecies.templates;
        const playerData = { history, quests, areas };
        
        // Complex AI logic for prophecy generation
        if (quests.some(q => q.type === 'main_story')) {
            return this.generateMainStoryProphecy(playerData);
        } else if (areas.includes('dark_forest')) {
            return this.generateDarkForestProphecy(playerData);
        } else {
            return this.generateGeneralProphecy(playerData);
        }
    }

    // Dynamic behavior based on world state
    onWorldEvent(event) {
        if (event.type === 'eclipse') {
            this.npc.gainTemporaryAbility('future_sight');
            this.npc.dialogue.mood = 'mystical';
        } else if (event.type === 'war_declared') {
            this.prophecies.current = this.prophecies.warTime;
            this.npc.dialogue.mood = 'ominous';
        }
    }
}
```

## 🌍 **World Event Scripts**

### **Data File** (Event Config):
```json
// data/world-events/dragon_invasion.json
{
  "id": "dragon_invasion",
  "name": "Ancient Dragon Awakening",
  "customScript": "dragon_invasion_handler.js",
  "phases": [
    {
      "id": "omens_phase", 
      "customLogic": "checkOmens"
    },
    {
      "id": "dragon_arrival",
      "customLogic": "spawnDragonWithMinions"
    }
  ]
}
```

### **Code File** (Event Logic):
```typescript
// scripts/event-scripts/dragon_invasion_handler.js
export class DragonInvasionEvent {
    constructor(eventManager, eventData) {
        this.eventManager = eventManager;
        this.eventData = eventData;
        this.currentPhase = 'dormant';
        this.playerParticipation = new Map();
    }

    checkOmens(worldState) {
        const conditions = [
            worldState.artifactsDestroyed >= 3,
            worldState.playerDeaths > 100,
            worldState.timeOfYear === 'autumn'
        ];

        const omensMet = conditions.filter(Boolean).length;
        
        if (omensMet >= 2) {
            this.triggerOmensPhase();
            return true;
        }
        
        return false;
    }

    triggerOmensPhase() {
        this.currentPhase = 'omens';
        
        // Environmental changes
        this.eventManager.setGlobalWeather('stormy');
        this.eventManager.changeGlobalLighting('ominous');
        
        // NPC reactions
        this.makeNPCsNervous();
        
        // Spawn warning signs
        this.spawnOminousPortents();
        
        // Start countdown to main event
        setTimeout(() => {
            this.spawnDragonWithMinions();
        }, 1800000); // 30 minutes
    }

    spawnDragonWithMinions() {
        this.currentPhase = 'invasion';
        
        // Multi-scene event
        const targetScenes = ['village_square', 'castle_courtyard', 'mountain_peak'];
        
        targetScenes.forEach(sceneId => {
            this.spawnDragonInScene(sceneId);
        });

        // Global announcement
        this.eventManager.broadcastMessage({
            message: "🐉 THE ANCIENT DRAGON HAS AWAKENED!",
            type: 'world_event',
            sound: 'dragon_roar',
            screenEffect: 'dragon_shadow'
        });

        // Start event timer
        this.startInvasionTimer();
    }

    spawnDragonInScene(sceneId) {
        const scene = this.eventManager.getScene(sceneId);
        
        // Spawn main dragon
        const dragon = scene.spawnEntity({
            type: 'ancient_dragon',
            level: 50,
            position: { x: 400, y: 300 },
            ai: 'dragon_raid_ai',
            customBehavior: this.createDragonBehavior()
        });

        // Spawn dragon minions
        for (let i = 0; i < 5; i++) {
            scene.spawnEntity({
                type: 'dragon_whelp',
                level: 25,
                position: this.getRandomSpawnPoint(scene),
                ai: 'whelp_swarm_ai'
            });
        }

        // Environmental effects
        scene.addEffect('fire_rain');
        scene.addEffect('smoke_clouds');
    }

    createDragonBehavior() {
        return {
            onPlayerDamage: (dragon, player, damage) => {
                this.trackPlayerParticipation(player, damage);
            },
            onDragonDeath: (dragon, killer) => {
                this.endInvasionPhase(killer);
            },
            onAreaAttack: (dragon, area) => {
                this.createFireField(area);
            }
        };
    }

    trackPlayerParticipation(player, damage) {
        const current = this.playerParticipation.get(player.id) || 0;
        this.playerParticipation.set(player.id, current + damage);
        
        // Dynamic difficulty scaling
        if (this.getTotalParticipation() > 10000) {
            this.increaseDragonPower();
        }
    }
}
```

## 🔧 **Custom Triggers System**

### **Trigger Scripts**:
```typescript
// scripts/triggers/environmental_triggers.js
export const EnvironmentalTriggers = {
    
    // Weather-based trigger
    stormApproaching: (scene, players) => {
        const weatherIntensity = scene.weather.intensity;
        const playerCount = players.length;
        
        if (weatherIntensity > 0.8 && playerCount > 3) {
            scene.triggerEvent('lightning_storm');
            return true;
        }
        return false;
    },

    // Player behavior trigger  
    playersGathered: (scene, players) => {
        const centerArea = { x: 400, y: 300, radius: 100 };
        const playersInCenter = players.filter(p => 
            this.isInArea(p.position, centerArea)
        ).length;
        
        if (playersInCenter >= 5) {
            scene.triggerEvent('community_gathering');
            return true;
        }
        return false;
    },

    // Time-based trigger
    bloodMoon: (scene, worldState) => {
        const isNight = worldState.timeOfDay === 'night';
        const moonPhase = worldState.moonPhase;
        const date = new Date();
        
        if (isNight && moonPhase === 'full' && date.getDate() === 13) {
            scene.triggerEvent('blood_moon_rising');
            return true;
        }
        return false;
    }
};
```

## 🔗 **How Code Files Are Loaded**

### **Dynamic Import System**:
```typescript
// client/src/game/core/ScriptLoader.ts
export class ScriptLoader {
    private loadedScripts = new Map();

    async loadSceneScript(scriptPath, scene) {
        if (!this.loadedScripts.has(scriptPath)) {
            const module = await import(`../../../scripts/scene-scripts/${scriptPath}`);
            const ScriptClass = module.default || module[Object.keys(module)[0]];
            this.loadedScripts.set(scriptPath, ScriptClass);
        }
        
        const ScriptClass = this.loadedScripts.get(scriptPath);
        return new ScriptClass(scene);
    }

    async loadQuestScript(scriptPath, questEngine, questId) {
        const module = await import(`../../../scripts/quest-scripts/${scriptPath}`);
        const ScriptClass = module.default || module[Object.keys(module)[0]];
        return new ScriptClass(questEngine, questId);
    }
}
```

### **Scene Manager Integration**:
```typescript
// client/src/game/core/SceneManager.ts
export class SceneManager {
    async loadScene(sceneId) {
        // Load scene data
        const sceneData = await this.loadSceneData(sceneId);
        
        // Create Phaser scene
        const phaserScene = new GameScene(sceneData);
        
        // Load custom scripts
        if (sceneData.customScripts) {
            for (const scriptPath of sceneData.customScripts) {
                const scriptInstance = await this.scriptLoader.loadSceneScript(
                    scriptPath, 
                    phaserScene
                );
                phaserScene.addCustomBehavior(scriptInstance);
            }
        }
        
        return phaserScene;
    }
}
```

## 🎮 **Complete Example: Advanced Village Scene**

### **Editor Configuration** (Data):
```json
// data/scenes/enchanted_village.json
{
  "id": "enchanted_village",
  "name": "Enchanted Village",
  "customScripts": [
    "enchanted_village_magic.js",
    "village_day_night_cycle.js"
  ],
  "worldEvents": [
    {
      "eventId": "fairy_dance",
      "customScript": "fairy_dance_event.js"
    }
  ]
}
```

### **Custom Code** (Advanced Logic):
```typescript
// scripts/scene-scripts/enchanted_village_magic.js
export class EnchantedVillageMagic {
    constructor(scene) {
        this.scene = scene;
        this.magicLevel = 0;
        this.activeSpells = [];
    }

    onPlayerEnter(player) {
        if (player.hasClass('wizard')) {
            this.increaseMagicLevel();
            this.grantMagicalSight(player);
        }
    }

    onSpellCast(player, spell) {
        this.activeSpells.push({
            caster: player,
            spell: spell,
            timestamp: Date.now()
        });
        
        // Environmental reaction to magic
        if (spell.type === 'fire') {
            this.scene.addEffect('magical_flames');
        } else if (spell.type === 'nature') {
            this.scene.growMagicalPlants();
        }
    }
}
```

## 🏆 **Benefits of Code + Data Approach**

### **✅ Editor for Standard Content**:
- NPCs, basic quests, simple world events
- Scene layouts, transitions, music
- Standard behaviors and interactions

### **✅ Code for Advanced Features**:
- Complex AI behaviors
- Custom puzzle mechanics
- Dynamic difficulty scaling
- Multi-phase events
- Advanced player interactions

### **✅ Best of Both Worlds**:
- **Non-programmers** can create content via editor
- **Programmers** can add sophisticated behaviors
- **Data drives** the game structure
- **Code enhances** the experience
- **Easy to maintain** and modify

This gives you **maximum flexibility**: Use the editor for 90% of content creation, and code files for the special 10% that needs custom logic!
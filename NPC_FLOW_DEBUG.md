# 🐛 Complete Game System Flow Debug Guide

**Click through these links to trace the complete game system pipeline**

## 🚀 Server Side: System Startup & NPC Creation Flow

### **Step 1-2: Server Startup**
- [📁 server/src/server.ts:15](file:///Users/jonny/Documents/game/server/src/server.ts#L15) - Create GameServer instance
- [📁 server/src/server.ts:21](file:///Users/jonny/Documents/game/server/src/server.ts#L21) - Start server (calls initializeGameSystems)

### **Step 3-4: GameServer Constructor**
- [📁 server/src/GameServer.ts:63](file:///Users/jonny/Documents/game/server/src/GameServer.ts#L63) - Initialize core systems
- [📁 server/src/GameServer.ts:71](file:///Users/jonny/Documents/game/server/src/GameServer.ts#L71) - Create EntityManager singleton

### **Step 5-6: Game System Initialization**
- [📁 server/src/GameServer.ts:318](file:///Users/jonny/Documents/game/server/src/GameServer.ts#L318) - Initialize EntityManager with GameWorld
- [📁 server/src/GameServer.ts:322](file:///Users/jonny/Documents/game/server/src/GameServer.ts#L322) - Load NPCs from database for default scene

### **Step 7: EntityManager Initialization**
- [📁 server/src/core/EntityManager.ts:53](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L53) - Load hardcoded NPCs from config

### **Step 8-10: Default Scene NPC Creation**
- [📁 server/src/core/EntityManager.ts:61](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L61) - Ensure scene exists in database
- [📁 server/src/core/EntityManager.ts:70](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L70) - Loop through hardcoded NPC configs
- [📁 server/src/core/EntityManager.ts:94](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L94) - Create individual NPC entity

### **Step 11-15: Entity Creation Pipeline**
- [📁 server/src/core/EntityManager.ts:105](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L105) - Validate and create entity object
- [📁 server/src/core/EntityManager.ts:125](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L125) - Save entity to database
- [📁 server/src/core/EntityManager.ts:129](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L129) - Add to local tracking AND GameWorld
- [📁 server/src/core/EntityManager.ts:530](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L530) - Add entity to EntityManager's local tracking
- [📁 server/src/core/EntityManager.ts:546](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L546) - **CRITICAL:** Add to GameWorld for snapshot delivery

### **Step 16-17: Database Entity Loading**
- [📁 server/src/core/EntityManager.ts:212](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L212) - Query database for existing entities
- [📁 server/src/core/EntityManager.ts:216](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L216) - Add each database entity to tracking

---

## 👤 Player Connection & Creation Flow

### **Step P1-P3: Player Database Creation**
- [📁 server/src/GameServer.ts:271](file:///Users/jonny/Documents/game/server/src/GameServer.ts#L271) - Create player connection and database record
- [📁 server/src/network/PlayerConnectionManager.ts:37](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L37) - Generate temporary player data for database
- [📁 server/src/network/PlayerConnectionManager.ts:46](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L46) - Create player record in database

### **Step P4-P9: Connection Setup & Welcome Flow**
- [📁 server/src/network/PlayerConnectionManager.ts:50](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L50) - Create connection tracking object
- [📁 server/src/network/PlayerConnectionManager.ts:65](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L65) - Store connection references for lookup
- [📁 server/src/network/PlayerConnectionManager.ts:70](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L70) - Add player to game world active players
- [📁 server/src/network/PlayerConnectionManager.ts:74](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L74) - Send welcome message to trigger client setup
- [📁 server/src/network/PlayerConnectionManager.ts:78](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L78) - Send scene load data to client
- [📁 server/src/network/PlayerConnectionManager.ts:82](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L82) - Send full world snapshot with all entities

---

## 🗺️ Map Loading Flow

### **Step M1-M2: Server Scene Data**
- [📁 server/src/network/PlayerConnectionManager.ts:312](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L312) - Construct scene data from default config
- [📁 server/src/network/PlayerConnectionManager.ts:329](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L329) - Send SceneLoad message to client

### **Step M3-M10: Client Map Rendering**
- [📁 client/src/scenes/GameScene.ts:66](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L66) - Handle SceneLoad message from server
- [📁 client/src/scenes/GameScene.ts:99](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L99) - Destroy existing map if present
- [📁 client/src/scenes/GameScene.ts:105](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L105) - Create Phaser tilemap from preloaded assets
- [📁 client/src/scenes/GameScene.ts:109](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L109) - Add tileset image to map
- [📁 client/src/scenes/GameScene.ts:119](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L119) - Find and create ground layer
- [📁 client/src/scenes/GameScene.ts:126](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L126) - Create Phaser tile layer for rendering
- [📁 client/src/scenes/GameScene.ts:133](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L133) - Generate procedural map content if needed
- [📁 client/src/scenes/GameScene.ts:137](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L137) - Setup camera for map viewing

---

## 📡 NPC & Entity Snapshot Flow

### **Step 18-21: Snapshot Generation**
- [📁 server/src/network/PlayerConnectionManager.ts:331](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L331) - Get NPCs for player's scene from GameWorld
- [📁 server/src/network/PlayerConnectionManager.ts:341](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L341) - Build snapshot entities array
- [📁 server/src/network/PlayerConnectionManager.ts:354](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L354) - Map GameWorld entities to snapshot format
- [📁 server/src/network/PlayerConnectionManager.ts:370](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L370) - Send SnapshotFull message to client

---

## 🎮 Client Side: NPC Rendering Flow

### **Step 22-23: Network Connection**
- [📁 client/src/scenes/GameScene.ts:62](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L62) - Connect to server and setup snapshot handlers
- [📁 client/src/scenes/GameScene.ts:69](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L69) - Handle SnapshotFull from server

### **Step 22-27: Client Entity Rendering**
- [📁 client/src/scenes/GameScene.ts:62](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L62) - Connect to server and setup snapshot handlers
- [📁 client/src/scenes/GameScene.ts:69](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L69) - Handle SnapshotFull from server
- [📁 client/src/scenes/GameScene.ts:241](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L241) - Loop through entities from snapshot
- [📁 client/src/scenes/GameScene.ts:245](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L245) - **PLAYER:** Create client player object 
- [📁 client/src/scenes/GameScene.ts:249](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L249) - **NPC:** Check entity type and create appropriate sprite
- [📁 client/src/scenes/GameScene.ts:261](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L261) - **NPC:** Create NPC sprite using Factory
- [📁 client/src/scenes/GameScene.ts:278](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L278) - **NPC:** Add NPC to scene and setup interactions

---

## 🔧 Key Files for Debugging

### **Configuration Files**
- [📁 server/src/config/Scenes.ts](file:///Users/jonny/Documents/game/server/src/config/Scenes.ts) - Default scene NPC configuration
- [📁 shared/types/NPCTypes.ts](file:///Users/jonny/Documents/game/shared/types/NPCTypes.ts) - NPC type definitions

### **Core Systems**
- [📁 server/src/core/GameWorld.ts](file:///Users/jonny/Documents/game/server/src/core/GameWorld.ts) - World state management
- [📁 client/src/game/npc/classes/NPCFactory.ts](file:///Users/jonny/Documents/game/client/src/game/npc/classes/NPCFactory.ts) - NPC creation on client

### **Database Layer**
- [📁 server/src/persistence/repositories/EntityRepository.ts](file:///Users/jonny/Documents/game/server/src/persistence/repositories/EntityRepository.ts) - Database queries for entities
- [📁 server/src/types/GameEntity.ts](file:///Users/jonny/Documents/game/server/src/types/GameEntity.ts) - Entity type definitions

---

## 🚨 Common Failure Points

### **Issue 1: Server Won't Start**
**Check These:**
1. [Step 1-2](file:///Users/jonny/Documents/game/server/src/server.ts#L15) - GameServer constructor succeeds
2. [Step 5-6](file:///Users/jonny/Documents/game/server/src/GameServer.ts#L318) - EntityManager initialization
3. [Step 8](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L61) - Database connection works

### **Issue 2: Player Can't Connect**
**Check These:**
1. [Step P1-P3](file:///Users/jonny/Documents/game/server/src/GameServer.ts#L271) - Player creation succeeds
2. [Step P6](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L70) - Player added to GameWorld
3. [Step P7-P9](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L74) - Welcome messages sent

### **Issue 3: Map Not Loading**
**Check These:**
1. [Step M1-M2](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L312) - SceneLoad message sent
2. [Step M5-M6](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L105) - Tilemap creation succeeds
3. [Step M8](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L126) - Ground layer renders

### **Issue 4: NPCs Not Created**
**Check These:**
1. [Step 8-10](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L61) - Scene exists and NPCs processed
2. [Step 11-13](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L105) - Entity creation succeeds
3. [Step 15](file:///Users/jonny/Documents/game/server/src/core/EntityManager.ts#L546) - GameWorld.addEntity() called

### **Issue 5: NPCs Created But Not Visible**
**Check These:**
1. [Step 18-21](file:///Users/jonny/Documents/game/server/src/network/PlayerConnectionManager.ts#L331) - NPCs included in snapshots
2. [Step 22-24](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L62) - SnapshotFull received and processed
3. [Step 26-27](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L261) - NPC sprites created and added

### **Issue 6: Player Not Controllable**
**Check These:**
1. [Step P10](file:///Users/jonny/Documents/game/client/src/scenes/GameScene.ts#L245) - Player object created
2. Player class keyboard input handling
3. Network message sending for movement

---

## 🔍 Debugging Commands

```bash
# Check server logs for entity creation
npm run dev  # in server/ directory

# Check client console for snapshot data  
# Open browser dev tools and look for:
# - "Connected, welcome!"
# - SnapshotFull messages
# - NPC creation errors
```

---

## 🎯 Expected Results for Complete System

### **Server Startup (Steps 1-17):**
1. **Server logs:** "Game server started successfully on port 8080"
2. **Server logs:** "X entities loaded for scene default_scene"
3. **Database:** Player, entity, and scene records created

### **Player Connection (Steps P1-P9):**
1. **Server logs:** "Player X connected from [IP]"
2. **Client console:** "Connected, welcome!"
3. **Network:** Welcome, SceneLoad, and SnapshotFull messages sent

### **Map Loading (Steps M1-M10):**
1. **Client console:** "Loading scene: Default Scene"
2. **Client screen:** Tiled map with grass, paths, and borders visible
3. **Client:** Camera positioned and zoomed correctly

### **Entity Rendering (Steps 18-27):**
1. **Server logs:** "Found X entities in scene default_scene"
2. **Client console:** SnapshotFull with entities array
3. **Client screen:** Player controllable, NPCs visible and interactive

### **Complete Success Indicators:**
- 🟢 **Server:** No errors in startup logs
- 🟢 **Database:** All tables populated with data
- 🟢 **Network:** Messages flowing both directions
- 🟢 **Client:** Map, player, and NPCs all rendering
- 🟢 **Interaction:** Player can move and click NPCs

**Common Issues to Watch For:**
- ❌ Database connection failures
- ❌ WebSocket connection timeouts  
- ❌ Asset loading errors (missing tilesets/sprites)
- ❌ Entity synchronization mismatches
- ❌ Camera or rendering issues
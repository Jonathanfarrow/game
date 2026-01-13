-- Game Database Schema
-- Version: 1.0
-- Description: Core tables for multiplayer pixel game engine

-- === Core Tables ===

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Worlds table - separate game instances
CREATE TABLE worlds (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    max_players INTEGER DEFAULT 1000,
    active BOOLEAN DEFAULT true,
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Scenes table - game maps/areas
CREATE TABLE scenes (
    id VARCHAR(255) PRIMARY KEY,
    world_id INTEGER REFERENCES worlds(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    tilemap_data JSONB NOT NULL,
    entities JSONB DEFAULT '[]',
    connections JSONB DEFAULT '[]',
    metadata JSONB DEFAULT '{}',
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- === Player System ===

CREATE TABLE players (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(255) UNIQUE NOT NULL,
    username VARCHAR(50) UNIQUE NOT NULL,
    world_id INTEGER REFERENCES worlds(id) ON DELETE SET NULL,
    
    -- Current state
    position JSONB NOT NULL DEFAULT '{"x":0,"y":0,"sceneId":"starting_area"}',
    stats JSONB NOT NULL DEFAULT '{"level":1,"xp":0,"hp":100,"maxHp":100,"attack":10,"defense":5,"speed":100}',
    inventory JSONB NOT NULL DEFAULT '{"items":{},"gold":0,"maxSlots":30}',
    appearance JSONB NOT NULL DEFAULT '{"body":0,"hair":0,"hairColor":0,"skin":0}',
    
    -- Progression
    flags JSONB DEFAULT '[]',
    variables JSONB DEFAULT '{}',
    reputation JSONB DEFAULT '{}',
    
    -- Meta
    last_active TIMESTAMP DEFAULT NOW(),
    total_playtime INTEGER DEFAULT 0,
    online BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW()
);

-- === Quest System ===

CREATE TABLE quest_definitions (
    id VARCHAR(255) PRIMARY KEY,
    world_id INTEGER REFERENCES worlds(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100) DEFAULT 'general',
    
    -- Quest structure from visual editor
    nodes JSONB NOT NULL,
    metadata JSONB DEFAULT '{}',
    
    -- Status
    active BOOLEAN DEFAULT true,
    version INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE quest_instances (
    id VARCHAR(255) PRIMARY KEY,
    quest_id VARCHAR(255) REFERENCES quest_definitions(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
    
    -- Instance state
    state VARCHAR(50) DEFAULT 'active' CHECK (state IN ('active', 'completed', 'failed', 'paused')),
    current_node VARCHAR(255),
    objectives JSONB DEFAULT '{}',
    variables JSONB DEFAULT '{}',
    
    -- Group quest support
    group_leader_id INTEGER REFERENCES players(id) ON DELETE SET NULL,
    group_members JSONB DEFAULT '[]',
    
    -- Timing
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    last_update TIMESTAMP DEFAULT NOW(),
    
    UNIQUE(quest_id, player_id, started_at)
);

-- === World Events ===

CREATE TABLE world_events (
    id VARCHAR(255) PRIMARY KEY,
    world_id INTEGER REFERENCES worlds(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100) DEFAULT 'general',
    
    -- Event configuration
    event_data JSONB NOT NULL,
    affected_scenes JSONB DEFAULT '[]',
    
    -- State
    state VARCHAR(50) DEFAULT 'pending' CHECK (state IN ('pending', 'active', 'completed', 'cancelled')),
    current_phase INTEGER DEFAULT 0,
    
    -- Timing
    start_time TIMESTAMP DEFAULT NOW(),
    end_time TIMESTAMP,
    duration_seconds INTEGER,
    
    -- Results
    participants JSONB DEFAULT '[]',
    results JSONB DEFAULT '{}',
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- === NPC System ===

CREATE TABLE npcs (
    id VARCHAR(255) PRIMARY KEY,
    scene_id VARCHAR(255) REFERENCES scenes(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    npc_type VARCHAR(100) NOT NULL,
    
    -- Position and appearance
    position JSONB NOT NULL,
    appearance JSONB DEFAULT '{}',
    
    -- Behavior
    behavior_data JSONB DEFAULT '{}',
    dialogue_tree JSONB DEFAULT '{}',
    spawn_conditions JSONB DEFAULT '{}',
    
    -- State
    current_state JSONB DEFAULT '{}',
    active BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE npc_player_relationships (
    id SERIAL PRIMARY KEY,
    npc_id VARCHAR(255) REFERENCES npcs(id) ON DELETE CASCADE,
    player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
    
    -- Relationship metrics
    reputation INTEGER DEFAULT 0 CHECK (reputation >= -100 AND reputation <= 100),
    trust_level INTEGER DEFAULT 0 CHECK (trust_level >= 0 AND trust_level <= 100),
    fear_level INTEGER DEFAULT 0 CHECK (fear_level >= 0 AND fear_level <= 100),
    friendship INTEGER DEFAULT 0 CHECK (friendship >= -100 AND friendship <= 100),
    
    -- History
    interaction_count INTEGER DEFAULT 0,
    last_interaction TIMESTAMP DEFAULT NOW(),
    relationship_data JSONB DEFAULT '{}',
    
    UNIQUE(npc_id, player_id)
);

-- === Game Events & Logs ===

CREATE TABLE game_events (
    id BIGSERIAL PRIMARY KEY,
    world_id INTEGER REFERENCES worlds(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    player_id INTEGER REFERENCES players(id) ON DELETE CASCADE,
    
    -- Event data
    event_data JSONB NOT NULL,
    scene_id VARCHAR(255),
    position JSONB,
    
    -- Processing
    processed BOOLEAN DEFAULT false,
    processed_at TIMESTAMP,
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- === Performance Indexes ===

-- Players
CREATE INDEX idx_players_world_active ON players(world_id, last_active DESC);
CREATE INDEX idx_players_online ON players(world_id) WHERE online = true;
CREATE INDEX idx_players_user_id ON players(user_id);

-- Quest system
CREATE INDEX idx_quest_instances_player ON quest_instances(player_id, state);
CREATE INDEX idx_quest_instances_active ON quest_instances(state, last_update) WHERE state = 'active';
CREATE INDEX idx_quest_definitions_world ON quest_definitions(world_id, active) WHERE active = true;

-- World events
CREATE INDEX idx_world_events_active ON world_events(world_id, state, start_time) WHERE state IN ('pending', 'active');
CREATE INDEX idx_world_events_scenes ON world_events USING gin(affected_scenes);

-- Game events
CREATE INDEX idx_game_events_unprocessed ON game_events(world_id, processed, created_at) WHERE processed = false;
CREATE INDEX idx_game_events_player ON game_events(player_id, created_at DESC);
CREATE INDEX idx_game_events_type ON game_events(event_type, created_at DESC);

-- NPCs and relationships
CREATE INDEX idx_npcs_scene ON npcs(scene_id, active) WHERE active = true;
CREATE INDEX idx_npc_relationships_player ON npc_player_relationships(player_id);
CREATE INDEX idx_npc_relationships_npc ON npc_player_relationships(npc_id);

-- Scenes
CREATE INDEX idx_scenes_world ON scenes(world_id, active) WHERE active = true;

-- === Utility Views ===

-- Active quests summary
CREATE VIEW active_quests_summary AS
SELECT 
    qi.id,
    qi.quest_id,
    qi.player_id,
    qi.state,
    qi.started_at,
    qd.name as quest_name,
    qd.category,
    p.username,
    p.world_id
FROM quest_instances qi
JOIN quest_definitions qd ON qi.quest_id = qd.id
JOIN players p ON qi.player_id = p.id
WHERE qi.state = 'active';

-- World statistics
CREATE VIEW world_statistics AS
SELECT 
    w.id,
    w.name,
    w.active,
    COUNT(DISTINCT p.id) FILTER (WHERE p.last_active > NOW() - INTERVAL '1 hour') as active_players,
    COUNT(DISTINCT p.id) FILTER (WHERE p.online = true) as online_players,
    COUNT(DISTINCT qi.id) FILTER (WHERE qi.state = 'active') as active_quests,
    COUNT(DISTINCT we.id) FILTER (WHERE we.state = 'active') as active_events,
    COUNT(DISTINCT s.id) FILTER (WHERE s.active = true) as active_scenes
FROM worlds w
LEFT JOIN players p ON w.id = p.world_id
LEFT JOIN quest_instances qi ON qi.player_id = p.id
LEFT JOIN world_events we ON w.id = we.world_id
LEFT JOIN scenes s ON w.id = s.world_id
GROUP BY w.id, w.name, w.active;

-- === Default Data ===

-- Default world
INSERT INTO worlds (name, description, max_players, settings) VALUES 
('default_world', 'Default game world', 1000, '{"pvp_enabled": false, "max_level": 100}');

-- Starting area scene
INSERT INTO scenes (id, world_id, name, tilemap_data, metadata) VALUES 
('starting_area', 1, 'Starting Area', 
'{"width": 20, "height": 15, "tileWidth": 64, "tileHeight": 64, "tiles": [], "tileset": "color1"}',
'{"spawn_point": {"x": 640, "y": 480}, "safe_zone": true}');
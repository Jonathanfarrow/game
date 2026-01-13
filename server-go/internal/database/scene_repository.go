package database

import (
	"database/sql"
	"encoding/json"
	"fmt"

	"game-server/internal/types"
)

// SceneRepository handles database operations for scenes
type SceneRepository struct {
	db *sql.DB
}

// NewSceneRepository creates a new scene repository
func NewSceneRepository(db *sql.DB) *SceneRepository {
	return &SceneRepository{db: db}
}

// GetScene retrieves a scene configuration by ID
func (r *SceneRepository) GetScene(sceneID string) (*types.SceneConfig, error) {
	query := `
		SELECT id, name, map_path, tileset_path, spawn_point_x, spawn_point_y, 
		       world_bounds_x, world_bounds_y, metadata
		FROM scenes 
		WHERE id = $1
	`
	
	row := r.db.QueryRow(query, sceneID)
	
	var scene types.SceneConfig
	var metadataJSON []byte
	
	err := row.Scan(
		&scene.ID, &scene.Name, &scene.MapPath, &scene.TilesetPath,
		&scene.SpawnPoint.X, &scene.SpawnPoint.Y,
		&scene.WorldBounds.X, &scene.WorldBounds.Y,
		&metadataJSON,
	)
	
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, fmt.Errorf("scene not found: %s", sceneID)
		}
		return nil, fmt.Errorf("failed to scan scene: %w", err)
	}
	
	// Parse metadata JSON
	scene.Metadata = make(map[string]string)
	if len(metadataJSON) > 0 {
		if err := json.Unmarshal(metadataJSON, &scene.Metadata); err != nil {
			return nil, fmt.Errorf("failed to parse metadata: %w", err)
		}
	}
	
	// Load NPCs for this scene
	npcs, err := r.getSceneNPCs(sceneID)
	if err != nil {
		return nil, fmt.Errorf("failed to load NPCs: %w", err)
	}
	scene.NPCs = npcs
	
	return &scene, nil
}

// SaveScene saves a scene configuration to the database
func (r *SceneRepository) SaveScene(scene *types.SceneConfig) error {
	metadataJSON, err := json.Marshal(scene.Metadata)
	if err != nil {
		return fmt.Errorf("failed to marshal metadata: %w", err)
	}
	
	// Insert or update scene
	query := `
		INSERT INTO scenes (id, name, map_path, tileset_path, spawn_point_x, spawn_point_y,
		                   world_bounds_x, world_bounds_y, metadata, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
		ON CONFLICT (id) DO UPDATE SET
			name = EXCLUDED.name,
			map_path = EXCLUDED.map_path,
			tileset_path = EXCLUDED.tileset_path,
			spawn_point_x = EXCLUDED.spawn_point_x,
			spawn_point_y = EXCLUDED.spawn_point_y,
			world_bounds_x = EXCLUDED.world_bounds_x,
			world_bounds_y = EXCLUDED.world_bounds_y,
			metadata = EXCLUDED.metadata,
			updated_at = NOW()
	`
	
	_, err = r.db.Exec(query,
		scene.ID, scene.Name, scene.MapPath, scene.TilesetPath,
		scene.SpawnPoint.X, scene.SpawnPoint.Y,
		scene.WorldBounds.X, scene.WorldBounds.Y,
		metadataJSON,
	)
	
	if err != nil {
		return fmt.Errorf("failed to save scene: %w", err)
	}
	
	// Save NPCs
	if err := r.saveSceneNPCs(scene.ID, scene.NPCs); err != nil {
		return fmt.Errorf("failed to save NPCs: %w", err)
	}
	
	return nil
}

// getSceneNPCs retrieves NPC configurations for a scene
func (r *SceneRepository) getSceneNPCs(sceneID string) ([]types.NPCSpawnConfig, error) {
	query := `
		SELECT npc_type, position_x, position_y, name, health, damage, behavior
		FROM scene_npcs 
		WHERE scene_id = $1
		ORDER BY id
	`
	
	rows, err := r.db.Query(query, sceneID)
	if err != nil {
		return nil, fmt.Errorf("failed to query NPCs: %w", err)
	}
	defer rows.Close()
	
	var npcs []types.NPCSpawnConfig
	
	for rows.Next() {
		var npc types.NPCSpawnConfig
		var name, behavior sql.NullString
		var health, damage sql.NullFloat64
		
		err := rows.Scan(
			&npc.Type, &npc.Position.X, &npc.Position.Y,
			&name, &health, &damage, &behavior,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan NPC: %w", err)
		}
		
		if name.Valid {
			npc.Name = name.String
		}
		if health.Valid {
			npc.Health = health.Float64
		}
		if damage.Valid {
			npc.Damage = damage.Float64
		}
		if behavior.Valid {
			npc.Behavior = behavior.String
		}
		
		npcs = append(npcs, npc)
	}
	
	return npcs, rows.Err()
}

// saveSceneNPCs saves NPC configurations for a scene
func (r *SceneRepository) saveSceneNPCs(sceneID string, npcs []types.NPCSpawnConfig) error {
	// Delete existing NPCs for this scene
	_, err := r.db.Exec("DELETE FROM scene_npcs WHERE scene_id = $1", sceneID)
	if err != nil {
		return fmt.Errorf("failed to delete existing NPCs: %w", err)
	}
	
	// Insert new NPCs
	for _, npc := range npcs {
		query := `
			INSERT INTO scene_npcs (scene_id, npc_type, position_x, position_y, name, health, damage, behavior)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		`
		
		var name, behavior *string
		var health, damage *float64
		
		if npc.Name != "" {
			name = &npc.Name
		}
		if npc.Health > 0 {
			health = &npc.Health
		}
		if npc.Damage > 0 {
			damage = &npc.Damage
		}
		if npc.Behavior != "" {
			behavior = &npc.Behavior
		}
		
		_, err := r.db.Exec(query, sceneID, npc.Type, npc.Position.X, npc.Position.Y,
			name, health, damage, behavior)
		if err != nil {
			return fmt.Errorf("failed to insert NPC: %w", err)
		}
	}
	
	return nil
}

// ListScenes returns all scene IDs in the database
func (r *SceneRepository) ListScenes() ([]string, error) {
	query := "SELECT id FROM scenes ORDER BY created_at"
	
	rows, err := r.db.Query(query)
	if err != nil {
		return nil, fmt.Errorf("failed to query scenes: %w", err)
	}
	defer rows.Close()
	
	var sceneIDs []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, fmt.Errorf("failed to scan scene ID: %w", err)
		}
		sceneIDs = append(sceneIDs, id)
	}
	
	return sceneIDs, rows.Err()
}
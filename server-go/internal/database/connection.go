package database

import (
	"database/sql"
	"fmt"
	"log"

	_ "github.com/lib/pq"
)

// Config holds database configuration
type Config struct {
	Host     string
	Port     int
	User     string
	Password string
	DBName   string
	SSLMode  string
}

// DefaultConfig returns default database configuration
func DefaultConfig() *Config {
	return &Config{
		Host:     "localhost",
		Port:     5432,
		User:     "gameserver",
		Password: "gameserver",
		DBName:   "gameserver",
		SSLMode:  "disable",
	}
}

// Connect establishes a database connection
func Connect(config *Config) (*sql.DB, error) {
	connStr := fmt.Sprintf("host=%s port=%d user=%s password=%s dbname=%s sslmode=%s",
		config.Host, config.Port, config.User, config.Password, config.DBName, config.SSLMode)

	db, err := sql.Open("postgres", connStr)
	if err != nil {
		return nil, fmt.Errorf("failed to open database: %w", err)
	}

	// Test the connection
	if err := db.Ping(); err != nil {
		db.Close()
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	log.Printf("Connected to database: %s@%s:%d/%s", config.User, config.Host, config.Port, config.DBName)
	return db, nil
}

// InitializeSchema creates the necessary database tables
func InitializeSchema(db *sql.DB) error {
	schema := `
	-- Scene configuration table
	CREATE TABLE IF NOT EXISTS scenes (
		id VARCHAR(50) PRIMARY KEY,
		name VARCHAR(100) NOT NULL,
		map_path VARCHAR(200) NOT NULL,
		tileset_path VARCHAR(200) NOT NULL,
		spawn_point_x FLOAT NOT NULL DEFAULT 0,
		spawn_point_y FLOAT NOT NULL DEFAULT 0,
		world_bounds_x FLOAT NOT NULL DEFAULT 800,
		world_bounds_y FLOAT NOT NULL DEFAULT 600,
		metadata JSONB,
		created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
		updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
	);

	-- NPC spawn configuration table
	CREATE TABLE IF NOT EXISTS scene_npcs (
		id SERIAL PRIMARY KEY,
		scene_id VARCHAR(50) REFERENCES scenes(id) ON DELETE CASCADE,
		npc_type VARCHAR(50) NOT NULL,
		position_x FLOAT NOT NULL,
		position_y FLOAT NOT NULL,
		name VARCHAR(100),
		health FLOAT,
		damage FLOAT,
		behavior VARCHAR(50),
		created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
		updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
	);

	-- Player data table
	CREATE TABLE IF NOT EXISTS players (
		id BIGSERIAL PRIMARY KEY,
		username VARCHAR(50) UNIQUE NOT NULL,
		current_scene_id VARCHAR(50) REFERENCES scenes(id),
		position_x FLOAT NOT NULL DEFAULT 0,
		position_y FLOAT NOT NULL DEFAULT 0,
		health FLOAT NOT NULL DEFAULT 100,
		max_health FLOAT NOT NULL DEFAULT 100,
		level INT NOT NULL DEFAULT 1,
		experience INT NOT NULL DEFAULT 0,
		created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
		updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
	);

	-- Create indexes for better performance
	CREATE INDEX IF NOT EXISTS idx_scene_npcs_scene_id ON scene_npcs(scene_id);
	CREATE INDEX IF NOT EXISTS idx_players_username ON players(username);
	CREATE INDEX IF NOT EXISTS idx_players_scene_id ON players(current_scene_id);
	`

	_, err := db.Exec(schema)
	if err != nil {
		return fmt.Errorf("failed to initialize schema: %w", err)
	}

	log.Println("Database schema initialized successfully")
	return nil
}
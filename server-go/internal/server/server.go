package server

import (
	"context"
	"database/sql"
	"fmt"
	"log"
	"net/http"

	"game-server/internal/database"
	"game-server/internal/network"
	"game-server/internal/scene"
	"game-server/internal/types"
)

// Server is the main game server
type Server struct {
	hub           *network.Hub
	sceneManager  *scene.Manager
	db            *sql.DB
	sceneRepo     *database.SceneRepository
	defaultSceneConfig *types.SceneConfig
}

// New creates a new game server
func New() (*Server, error) {
	// Connect to database
	dbConfig := database.DefaultConfig()
	db, err := database.Connect(dbConfig)
	if err != nil {
		log.Printf("Database connection failed, using fallback config: %v", err)
		// Continue without database for now
		db = nil
	}
	
	// Initialize schema if database is available
	if db != nil {
		if err := database.InitializeSchema(db); err != nil {
			log.Printf("Schema initialization failed: %v", err)
		}
	}
	
	hub := network.NewHub()
	sceneManager := scene.NewManager()
	
	var sceneRepo *database.SceneRepository
	if db != nil {
		sceneRepo = database.NewSceneRepository(db)
	}

	// Create fallback default scene config
	defaultSceneConfig := &types.SceneConfig{
		ID:          "start_area",
		Name:        "Starting Village",
		MapPath:     "/Tiny Swords (Free Pack)/Maps/test_square.json",
		TilesetPath: "/Tiny Swords (Free Pack)/Terrain/Tilemap_color1.png",
		SpawnPoint:  types.Vec2{X: 400, Y: 300},
		WorldBounds: types.Vec2{X: 800, Y: 600},
		Metadata: map[string]string{
			"tilesetName":     "tiles",
			"groundLayerName": "ground",
			"music":           "village_theme",
		},
		NPCs: []types.NPCSpawnConfig{
			{Type: "swordman", Position: types.Vec2{X: 600, Y: 400}, Name: "Crimson Warrior"},
			{Type: "swordman", Position: types.Vec2{X: 200, Y: 500}, Name: "Patrol Guard"},
			{Type: "spearman", Position: types.Vec2{X: 550, Y: 200}, Name: "Guard Captain"},
			{Type: "swordman", Position: types.Vec2{X: 150, Y: 150}, Name: "Village Defender"},
			{Type: "spearman", Position: types.Vec2{X: 650, Y: 150}, Name: "Elite Lancer"},
			{Type: "swordman", Position: types.Vec2{X: 300, Y: 250}, Name: "Town Guardian"},
			{Type: "spearman", Position: types.Vec2{X: 500, Y: 450}, Name: "Royal Spearman"},
		},
	}

	server := &Server{
		hub:                hub,
		sceneManager:       sceneManager,
		db:                 db,
		sceneRepo:          sceneRepo,
		defaultSceneConfig: defaultSceneConfig,
	}

	// Set up network callbacks
	hub.SetMessageHandler(server.handleMessage)
	hub.SetConnectionCallbacks(server.onPlayerConnect, server.onPlayerDisconnect)

	return server, nil
}

// Start starts the game server
func (s *Server) Start(ctx context.Context) error {
	// Load scene configuration from database or use default
	sceneConfig := s.loadSceneConfig("start_area")
	
	// Start default scene
	if err := s.sceneManager.StartScene(ctx, sceneConfig); err != nil {
		return fmt.Errorf("failed to start default scene: %w", err)
	}

	// Set up scene message sending
	s.setupSceneMessaging()

	// Set up HTTP routes
	http.HandleFunc("/ws", s.hub.HandleWebSocket)
	http.HandleFunc("/health", s.handleHealth)
	http.HandleFunc("/stats", s.handleStats)

	// Start HTTP server in a goroutine
	go func() {
		log.Println("Starting server on :8081")
		if err := http.ListenAndServe(":8081", nil); err != nil {
			log.Fatal("HTTP server error:", err)
		}
	}()

	return nil
}

// setupSceneMessaging configures scene instances to send messages via the hub
func (s *Server) setupSceneMessaging() {
	// Get the default scene and set its message sender
	if scene, exists := s.sceneManager.GetScene(s.defaultSceneConfig.ID); exists {
		scene.SetMessageSender(s.hub.SendToPlayer)
	}
}

// handleMessage processes incoming messages from players
func (s *Server) handleMessage(playerID uint64, cmd *types.Command) {
	switch cmd.Type {
	case types.MsgAuthenticate:
		s.handleAuthenticate(playerID, cmd.Data.(*types.Authenticate))
		
	case types.MsgJoinScene:
		s.handleJoinScene(playerID, cmd.Data.(*types.JoinScene))
		
	case types.MsgPlayerMove, types.MsgChatSend:
		// Forward to appropriate scene
		if err := s.sceneManager.SendCommand(cmd); err != nil {
			log.Printf("Failed to send command from player %d: %v", playerID, err)
		}
	}
}

// handleAuthenticate processes player authentication
func (s *Server) handleAuthenticate(playerID uint64, auth *types.Authenticate) {
	log.Printf("Player %d authenticating as %s", playerID, auth.Username)
	
	// TODO: Implement actual authentication
	// For now, just send welcome and assign to default scene
	
	// Send welcome message
	welcome := &types.Welcome{
		PlayerID: playerID,
		Tick:     0, // TODO: Get current tick from scene
		SceneID:  s.defaultSceneConfig.ID,
	}
	
	s.hub.SendToPlayer(playerID, types.MsgWelcome, welcome)
	
	// Automatically assign to default scene
	if err := s.sceneManager.AssignPlayer(playerID, s.defaultSceneConfig.ID); err != nil {
		log.Printf("Failed to assign player %d to default scene: %v", playerID, err)
		
		// Send error message
		errorMsg := &types.ErrorMessage{
			Code:    500,
			Message: "Failed to join scene",
		}
		s.hub.SendToPlayer(playerID, types.MsgError, errorMsg)
	}
}

// handleJoinScene processes scene join requests
func (s *Server) handleJoinScene(playerID uint64, joinReq *types.JoinScene) {
	log.Printf("Player %d requesting to join scene %s", playerID, joinReq.SceneID)
	
	if err := s.sceneManager.AssignPlayer(playerID, joinReq.SceneID); err != nil {
		log.Printf("Failed to assign player %d to scene %s: %v", playerID, joinReq.SceneID, err)
		
		// Send error message
		errorMsg := &types.ErrorMessage{
			Code:    404,
			Message: fmt.Sprintf("Scene %s not found", joinReq.SceneID),
		}
		s.hub.SendToPlayer(playerID, types.MsgError, errorMsg)
	}
}

// onPlayerConnect handles new player connections
func (s *Server) onPlayerConnect(playerID uint64) {
	log.Printf("New player connected: %d", playerID)
	// Player will need to authenticate before being assigned to a scene
}

// onPlayerDisconnect handles player disconnections
func (s *Server) onPlayerDisconnect(playerID uint64) {
	log.Printf("Player disconnected: %d", playerID)
	s.sceneManager.RemovePlayer(playerID)
}

// handleHealth provides a health check endpoint
func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("OK"))
}

// handleStats provides server statistics
func (s *Server) handleStats(w http.ResponseWriter, r *http.Request) {
	stats := fmt.Sprintf(`{
		"connections": %d,
		"scenes": {
			"default_scene": {
				"players": %d
			}
		}
	}`, 
		s.hub.GetConnectionCount(),
		func() int {
			if scene, exists := s.sceneManager.GetScene(s.defaultSceneConfig.ID); exists {
				return scene.GetPlayerCount()
			}
			return 0
		}(),
	)
	
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(stats))
}

// loadSceneConfig loads scene configuration from database or returns default
func (s *Server) loadSceneConfig(sceneID string) *types.SceneConfig {
	if s.sceneRepo == nil {
		log.Printf("No database connection, using default scene config for %s", sceneID)
		return s.defaultSceneConfig
	}
	
	// Try to load from database
	scene, err := s.sceneRepo.GetScene(sceneID)
	if err != nil {
		log.Printf("Failed to load scene %s from database: %v", sceneID, err)
		log.Printf("Saving default scene configuration to database...")
		
		// Save default configuration to database for future use
		if saveErr := s.sceneRepo.SaveScene(s.defaultSceneConfig); saveErr != nil {
			log.Printf("Failed to save default scene to database: %v", saveErr)
		} else {
			log.Printf("Default scene configuration saved to database")
		}
		
		return s.defaultSceneConfig
	}
	
	log.Printf("Loaded scene %s from database with %d NPCs", sceneID, len(scene.NPCs))
	return scene
}
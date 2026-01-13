package scene

import (
	"context"
	"fmt"
	"log"
	"sync"

	"game-server/internal/types"
)

// Manager handles scene lifecycle and player assignments
type Manager struct {
	mu      sync.RWMutex
	scenes  map[string]*Instance
	players map[uint64]string // playerID -> sceneID
}

// NewManager creates a new scene manager
func NewManager() *Manager {
	return &Manager{
		scenes:  make(map[string]*Instance),
		players: make(map[uint64]string),
	}
}

// StartScene creates and starts a new scene instance
func (m *Manager) StartScene(ctx context.Context, config *types.SceneConfig) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	if _, exists := m.scenes[config.ID]; exists {
		return fmt.Errorf("scene %s already exists", config.ID)
	}

	scene := NewInstance(config)
	m.scenes[config.ID] = scene

	// Start scene in its own goroutine
	go func() {
		log.Printf("Starting scene %s", config.ID)
		scene.Run(ctx)
		
		// Clean up when scene stops
		m.mu.Lock()
		delete(m.scenes, config.ID)
		m.mu.Unlock()
		log.Printf("Scene %s stopped", config.ID)
	}()

	return nil
}

// GetScene returns a scene instance
func (m *Manager) GetScene(sceneID string) (*Instance, bool) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	scene, exists := m.scenes[sceneID]
	return scene, exists
}

// AssignPlayer assigns a player to a scene
func (m *Manager) AssignPlayer(playerID uint64, sceneID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	// Remove from old scene if exists
	if oldSceneID, exists := m.players[playerID]; exists {
		if oldScene, found := m.scenes[oldSceneID]; found {
			oldScene.RemovePlayer(playerID)
		}
	}

	// Add to new scene
	scene, exists := m.scenes[sceneID]
	if !exists {
		return fmt.Errorf("scene %s not found", sceneID)
	}

	m.players[playerID] = sceneID
	return scene.AddPlayer(playerID)
}

// RemovePlayer removes a player from all scenes
func (m *Manager) RemovePlayer(playerID uint64) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if sceneID, exists := m.players[playerID]; exists {
		if scene, found := m.scenes[sceneID]; found {
			scene.RemovePlayer(playerID)
		}
		delete(m.players, playerID)
	}
}

// SendCommand sends a command to the appropriate scene
func (m *Manager) SendCommand(cmd *types.Command) error {
	m.mu.RLock()
	sceneID, exists := m.players[cmd.PlayerID]
	m.mu.RUnlock()

	if !exists {
		return fmt.Errorf("player %d not in any scene", cmd.PlayerID)
	}

	scene, found := m.GetScene(sceneID)
	if !found {
		return fmt.Errorf("scene %s not found", sceneID)
	}

	return scene.HandleCommand(cmd)
}

// GetPlayerScene returns the scene ID for a player
func (m *Manager) GetPlayerScene(playerID uint64) (string, bool) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	sceneID, exists := m.players[playerID]
	return sceneID, exists
}
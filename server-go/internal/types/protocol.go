package types

// Protocol message types
const (
	// Server -> Client
	MsgWelcome    = "welcome"
	MsgSceneLoad  = "scene_load" 
	MsgSceneDelta = "scene_delta"
	MsgChat       = "chat"
	MsgError      = "error"

	// Client -> Server
	MsgAuthenticate = "authenticate"
	MsgJoinScene    = "join_scene"
	MsgPlayerMove   = "player_move"
	MsgPlayerAttack = "player_attack"
	MsgChatSend     = "chat_send"
)

// Message envelope for all protocol messages
type Envelope struct {
	Type    string      `msgpack:"type"`
	Seq     uint64      `msgpack:"seq,omitempty"`
	Payload interface{} `msgpack:"payload"`
}

// Server -> Client Messages

type Welcome struct {
	PlayerID uint64 `msgpack:"player_id"`
	Tick     uint64 `msgpack:"tick"`
	SceneID  string `msgpack:"scene_id"`
}

type SceneLoad struct {
	SceneID     string            `msgpack:"scene_id"`
	Name        string            `msgpack:"name"`
	MapData     map[string]string `msgpack:"map_data"`
	SpawnPos    Vec2              `msgpack:"spawn_pos"`
	WorldBounds Vec2              `msgpack:"world_bounds"`
}

type SceneDelta struct {
	Tick    uint64          `msgpack:"tick"`
	Players []PlayerSnapshot `msgpack:"players"`
	NPCs    []NPCSnapshot   `msgpack:"npcs,omitempty"`
	Add     []PlayerSnapshot `msgpack:"add,omitempty"`
	Update  []PlayerSnapshot `msgpack:"update,omitempty"`  
	Remove  []uint64        `msgpack:"remove,omitempty"`
	NPCAdd    []NPCSnapshot `msgpack:"npc_add,omitempty"`
	NPCUpdate []NPCSnapshot `msgpack:"npc_update,omitempty"`
	NPCRemove []uint64      `msgpack:"npc_remove,omitempty"`
}

type ChatMessage struct {
	PlayerID uint64 `msgpack:"player_id"`
	Username string `msgpack:"username"`
	Text     string `msgpack:"text"`
	Timestamp int64 `msgpack:"timestamp"`
}

type ErrorMessage struct {
	Code    int    `msgpack:"code"`
	Message string `msgpack:"message"`
}

// Client -> Server Messages

type Authenticate struct {
	Username string `msgpack:"username"`
	Token    string `msgpack:"token,omitempty"`
}

type JoinScene struct {
	SceneID string `msgpack:"scene_id"`
}

type PlayerMove struct {
	Input Vec2   `msgpack:"input"`
	Seq   uint64 `msgpack:"seq"`
}

type ChatSend struct {
	Text string `msgpack:"text"`
}

type PlayerAttack struct {
	Direction Vec2   `msgpack:"direction"`
	Seq       uint64 `msgpack:"seq"`
}
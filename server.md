1. Big picture (Go + your game)

You’re building:

Server: Go, authoritative, scene-based simulation.

Client: Browser, prediction + interpolation + rendering.

Protocol: MessagePack over WebSockets.

Architecture style: ECS-ish, per-scene systems, no God objects.

Go gives you:

Great concurrency & networking performance (goroutines, non-blocking I/O).

Good enough raw speed for your target scale, with simpler memory safety than C++ (GC, no UB).

Strong ecosystem for WebSockets, MessagePack, metrics, deployment.

The key is to design for GC and goroutines from day one.

2. Server architecture in Go
2.1 Top-level components

Conceptually, your Go server is:

Net/Session layer

World/Scene manager

Scene instances (simulation)

Persistence & content services

Requirements

SRV-1: Net/Session is responsible only for:

WebSocket connections

MessagePack (de)serialisation

Auth & routing messages → the right scene

SRV-2: World/Scene manager:

Creates/destroys SceneInstances on demand

Tracks which players are in which scene

Orchestrates scene transitions

SRV-3: Each SceneInstance:

Owns all entities and systems for that scene

Runs its own simulation tick

Is as independent as possible (minimal shared state with other scenes)

This mirrors how Go is used for high-concurrency services: lightweight handlers (goroutines) plus clear ownership of state to avoid contention.

2.2 Concurrency model (Go-specific)

You need a clear story for goroutines and shared state.

Recommended pattern

One main simulation loop per process (or a small fixed number), which:

steps over all active scenes each tick, OR

One goroutine per scene that:

runs its own fixed-step loop (for { tick; sleep }).

Both are fine; what matters is consistency.

Requirements

CONC-1: All scene state is owned by its SceneInstance and not shared unsafely:

No global mutable maps of entities touched from multiple goroutines without locks/channels.

CONC-2: Decide and document:

Either scene simulation runs in one goroutine, or

Each scene gets its own goroutine.

CONC-3: Network handlers:

Do minimal work, then push commands into the appropriate scene via channels or a queue.

Never run heavy logic directly in the WebSocket handler goroutine.

This follows the “share memory by communicating” idiom Go promotes: goroutines + channels, not everyone randomly poking shared maps.

2.3 ECS-ish scene simulation

Within each SceneInstance, you still want:

Entity store: pure data & queries.

Systems: behaviour (AI, movement, combat, visibility).

Requirements

SIM-1: Entity store responsibilities:

Create / destroy entities

Store components

Provide type/attribute-based queries

No AI, movement, combat, DB, or networking logic.

SIM-2: Systems:

AISystem: updates NPC intentions

MovementSystem: updates positions / velocities, simple collision

CombatSystem: damage, cooldowns, status

VisibilitySystem: which entities each player sees

InputSystem: applies player commands

SIM-3: Each system:

Operates only on SceneInstance state

Does not call DBs or network directly

Does not spawn goroutines per entity (no “goroutine storm”)

Go’s performance is good at iterating arrays/slices in hot loops; ECS-style layouts play nicely with that as long as you keep allocations down.

2.4 Tick model

You want a fixed-step server tick: e.g. 20–30 Hz.

Requirements

TICK-1: Choose a fixed tick rate (e.g. 20 Hz, 50 ms step) and treat it as a hard budget.

TICK-2: Each tick must:

Run AI, movement, combat, etc. for each active scene

Generate per-player deltas

Stay under its time budget to avoid falling behind

TICK-3: No blocking calls (DB, disk, external HTTP) inside the critical simulation path:

All I/O runs in separate goroutines or background jobs.

Fixed-step simulation + separate network/IO goroutines is a classic pattern in game networking.

3. GC & performance constraints (Go-specific)

Go’s GC is good, but you don’t want to allocate like mad in your inner loops.

Requirements

GC-1: Avoid per-tick heap allocations in hot paths:

Reuse slices and buffers where possible (e.g. per-scene scratch buffers).

Preallocate entities/components on scene load, then reuse.

GC-2: Benchmark + profile:

Track allocations per tick and GC pause times.

Use Go’s built-in profiler (pprof) to keep GC overhead within acceptable bounds.

GC-3: MessagePack & networking:

Reuse encoder/decoder buffers where possible.

Avoid constructing lots of intermediate allocations in the tick.

This is standard Go performance practice: design long-lived data, reuse memory, avoid “garbage storms” in tight loops.

4. Client/server protocol with MessagePack

Your protocol design from earlier still holds, but now with Go in mind.

Requirements

PROTO-1: Logical messages:

Server → client: Welcome, SceneLoad, SceneDelta, Error, Notification, Chat

Client → server: Authenticate, JoinScene, ChangeScene, PlayerCommand

PROTO-2: All messages encoded via MessagePack:

Clear schema for each message type.

Protocol version included (e.g. in Welcome) for compat checks.

PROTO-3: Deltas only after initial scene load:

SceneLoad: full snapshot for the scene.

SceneDelta: only changed/new/removed entities since last tick.

Go libraries for WebSockets and MessagePack play very nicely here: you’ll likely have a goroutine per connection that reads frames, decodes MessagePack, and forwards commands via channels to scenes.

5. Browser client responsibilities (unchanged but now locked in)

Go on the server doesn’t change client behaviour; it just changes how you implement the server.

Requirements

CLIENT-1: Client maintains a local SceneClient model:

Entities (id + state)

Local player ID

CLIENT-2: Client-side prediction for local player:

Apply input immediately for responsiveness

Send input as commands to server

Reconcile when authoritative state arrives

CLIENT-3: Interpolation for other entities:

Buffer snapshots

Interpolate positions/rotations for smoothness

CLIENT-4: Rendering:

Runs at 60+ FPS

Only reads from SceneClient model (never tries to “authoritatively fix” state)

This is straight out of Gambetta/Fiedler’s playbook: authoritative server, untrusted but predictive client.

6. Persistence & content in a Go world

Go is great for building small supporting services as well.

Requirements

PERSIST-1: Static content (maps, spawn templates, items) loaded via content services/repositories (e.g. JSON/DB at startup or scene load).

PERSIST-2: Player data (account, inventory, progress) handled via separate persistence services:

Scene simulation reads/writes via narrow interfaces.

PERSIST-3: No direct DB calls from systems; all DB access is:

Async

Off the simulation hot path

Done in separate goroutines with well-defined retries / error handling

This keeps your simulation loop clean and your Go services composable.

7. Observability & operational requirements

One of Go’s strengths is how easy it is to introspect.

Requirements

OBS-1: Metrics:

Per-scene: tick duration, entity count, players count.

Global: goroutine count, GC stats, allocations, event-loop lag (if applicable).

Network: msgs/sec, bytes/sec per client.

OBS-2: Logging:

Scene load/unload, player join/leave, critical errors.

Optional: debug logs you can enable per scene.

OBS-3: Profiling:

Ability to run pprof against a staging server.

Track GC pause times and CPU hotspots.

This is standard practice in Go backends; it meshes nicely with your need to tune simulation and networking.

8. Security & sanity rules (still crucial)

Language doesn’t change the fundamentals:

Requirements

SEC-1: All critical game logic (movement validity, combat, item use) is checked server-side.

SEC-2: Clients are never allowed to:

Create authoritative entities

Apply direct HP changes

Adjust their own authoritative stats

SEC-3: Invalid or malicious inputs:

Are validated in the Net/Session or InputSystem level

Cause logs and possibly disconnection

Never crash a SceneInstance

9. Summary: Go-specific constraints you now “bake into” the design

Here’s the short version you could paste as a “Technology Constraints: Go” section:

Goroutine model

Use goroutines for connections and scene loops, not for each entity.

Communicate via channels/queues; avoid shared mutable state.

GC-awareness

Minimise allocations in simulation and message encoding.

Profile regularly; keep GC pauses comfortable under your tick interval.

No blocking work in the tick

DB, disk, external HTTP must be async and off the hot path.

Per-scene isolation

Each scene owns its state; cross-scene communication is explicit.

This allows future horizontal scaling (scene → process/node).

Protocol + MessagePack

Strict schemas, versioning, and deltas.

Reuse buffers for encoding/decoding where possible.
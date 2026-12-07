# RosikBall Engine

Runtime-agnostic Engine for the **official** RosikBall host. It supports a Chromium headless runtime and an experimental native Node.js runtime behind the same `HostRuntimePort` / `HostRoomPort` contracts, and exposes a small lifecycle/room API plus REP v1.

This package is intentionally independent from the public SDK. It also contains the REP v1 server and a reusable `RepClient` for local communication.

## Status

Engine bootstrap + REP v1 + SDK child-process entrypoint + verified room control (specs `.opencode/steps/2.md` through `5.md`). Native Node.js execution, real WebRTC room creation, authenticated loopback WebSocket transport, typed requests, real room events and the IPC bootstrap/shutdown handshake are implemented. REP exposes room creation plus verified announcements, chat, team/admin changes, kick/ban clearing, start/stop/pause and time/score limits. It is an MVP, not production-ready.

See [`docs/rep/protocol.md`](../docs/rep/protocol.md) for the full REP contract.

## Requirements

- Node.js `>= 20.19.0` (developed against 20.19.2).
- Network access to `https://rosikball.com` **or** a local mirror of the official bootstrap.
- Chromium runtime (default): Chrome/Chromium via `ROSIKBALL_CHROMIUM_EXECUTABLE` or Playwright's browser registry.
- Native Node.js runtime: run Node with `--experimental-network-imports` because the official application scripts are `https://` ES modules.

```bash
node --experimental-network-imports --import tsx/esm src/smoke.ts
```

## Install

```bash
bun install
# or npm install
```

Dependencies and justification:

| Dependency | Why |
| --- | --- |
| `ws` | Node 20 has no global `WebSocket`; the official signaling client needs it. |
| `@roamhq/wrtc` | Real `RTCPeerConnection`/data channels for hosting a room. |
| `xhr2` | PlayCanvas `Http` uses `XMLHttpRequest` to load `config.json` and assets. |
| `htmlparser2` | The official UI assigns `innerHTML`; the shim must parse it. |

## Usage

```ts
import { RosikBallEngine } from "@rosikball/engine";

const engine = new RosikBallEngine({ runtime: "chromium", search: "?headless=1" });

await engine.initialize();
const room = await engine.createRoom({ roomName: "My room", maxPlayers: 12, public: false });
const info = room.getInfo();

console.log(info.roomCode, info.roomLink);

await engine.closeRoom(); // runtime stays READY and reusable
await engine.close();     // closes the room and destroys the runtime
```

Lifecycle: `STOPPED → STARTING → READY → RUNNING → READY → ... → STOPPING → STOPPED`. A fatal runtime failure moves the engine to `FAILED`; call `close()` to release resources before initializing again. The default runtime is `chromium`; set `runtime: "node"` explicitly for the native Node.js adapter.

### REP server and client

```ts
import { RosikBallEngine, RepClient } from "@rosikball/engine";

const engine = new RosikBallEngine({ search: "?headless=1" });
await engine.initialize();

const server = await engine.startRepServer(); // ws://127.0.0.1:<port> + token
await engine.createRoom({ roomName: "My room", public: false });

const client = new RepClient({ url: server.url, token: server.token });
await client.connect();

const status = await client.request("engine.getStatus");
const players = await client.request("room.getPlayers");
await client.request("room.sendAnnouncement", { message: "Welcome", options: { type: "info" } });
await client.request("room.startGame");
client.on("room.playerJoin", (player, meta) => console.log(meta.sequence, player));

await client.disconnect();
await engine.close();
```

The server binds only to `127.0.0.1`, authenticates the first message with a per-instance random token, requires authentication before requests, enforces message-size limits and heartbeat, and broadcasts verified official room events (`room.playerJoin`, `room.playerLeave`, `room.playerTeamChange`, `room.playerAdminChange`, `room.gameStart`, `room.gameStop`, `room.gamePause`, `room.gameUnpause`). REP also exposes `room.create` and the verified room control methods for the public SDK.

Control actions are queued by the official host for the next tick. REP replies `{ "queued": true }` for acceptance and `{ "queued": false }` when the host declines or no transition is possible; it never claims that the action has already been applied.

### Child-process entrypoint

`src/bin/engine-server.ts` initializes the engine, starts the REP server and publishes the bootstrap over Node.js IPC:

```ts
interface EngineBootstrapInfo {
  host: "127.0.0.1";
  port: number;
  token: string;
  protocolVersion: 1;
}
```

It only publishes after the REP server is listening. The parent can request shutdown with an IPC `{ type: "rosikball-engine/shutdown" }` message; the child also handles `SIGTERM` and `SIGINT`. The bootstrap token is only ever sent over IPC: if the process has no IPC channel it refuses to start rather than printing the token to stdout.

Build and run:

```bash
bun run build   # emits dist/ (ESM + declarations)
bun run serve   # runs the IPC entrypoint directly through tsx
```

## How it works

1. `HeadlessEnvironment` installs the browser globals the host reads (`window`, `document`, `location`, `navigator`, `localStorage`, timers, `Worker`, canvas 2D, real `WebSocket`/WebRTC/XMLHttpRequest) and restores the previous Node globals on shutdown.
2. `prepareHostCache` downloads only the official bootstrap (`index.mjs`, `__settings__.mjs`, `__modules__.mjs`) and Ammo files into a temporary cache. It rewrites:
   - asset/script/scene/config URLs to the official origin,
   - PlayCanvas imports to a single official module URL (critical: mixed instances break `instanceof Script`),
   - Ammo preload paths to the cached local files.
3. `loadRosikBallHost` imports the cached bootstrap, waits for `window.RosikRoom`, and wraps it.
4. `SingleRoomManager` creates exactly one room, subscribes to its official callbacks, and closes it through the official internal `_close()` hook.
5. `RepWebSocketServer` exposes the local REP transport; `RepRequestHandler` maps only the explicitly allowed lifecycle, query and control methods to engine operations; `RepClient` correlates requests and dispatches events.

Official application scripts, scenes, maps and assets are loaded from the official origin at runtime; none are bundled or redistributed.

## Limitations

- **Network required** (origin + signaling/WebRTC).
- **Boot time** is significant (~60–85 s in the PoC) because the official modules are fetched on demand.
- **One host per process** in this MVP; the official PlayCanvas module keeps global state.
- **Version drift**: the official code is minified and changes without notice; add integrity/version checks before relying on it.
- **UI is not real**: DOM/canvas shims exist only because headless UI/asset code still touches them. Gameplay, physics and networking are official.
- **`getRoomLink()`** derives from `location.origin`; configure the origin deliberately or use the room code.
- **Legal/ToS**: verify that automating the official host is permitted; do not redistribute proprietary files.

## Tests

```bash
npm run typecheck
npm run test              # unit tests; integration tests are skipped
npm run test:integration  # real official host + real RepClient (network)
npm run build             # dist/ package output
```

The integration tests that boot the real host are opt-in (`RUN_ENGINE_INTEGRATION=1` + network); see `tests/integration/`.

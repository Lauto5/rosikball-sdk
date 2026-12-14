# Public SDK API

The public `rosikball-sdk` API lets a Node.js or Bun application create and control one real RosikBall room without knowing about REP, WebSockets, tokens, local ports or child processes.

## Requirements

- Consumer runtime: Node.js `>= 20.19.0` or Bun.
- The Engine child process always requires a real Node.js `>= 20.19.0`; Bun is rejected as the Engine runtime.
- Network access to `https://rosikball.com` for the official host bootstrap, assets and signaling.
- The package and the Engine are separate packages. The SDK locates `@rosikball/engine` through `enginePath`, an installed dependency or the workspace `engine/` directory. Official npm publication remains a separate decision.

## Quick start

```ts
import { RosikBall } from "rosikball-sdk";

const rosikball = new RosikBall();

try {
  const room = await rosikball.createRoom({
    name: "RosikBall SDK Test",
    maxPlayers: 16,
  });

  console.log("Room:", room.link);

  room.on("playerJoin", (player) => {
    console.log(`${player.name} joined`);
  });

  const players = await room.getPlayers();
  console.log(players);

  await room.sendAnnouncement("Welcome!", null, { type: "info" });
  await room.startGame();
  await room.stopGame();
} finally {
  await rosikball.close();
}
```

`createRoom()` starts the Engine, waits for the IPC bootstrap, connects REP, creates the real room and waits until the host publishes a join link. It only resolves once the SDK is `RUNNING`.

## `RosikBall`

```ts
export class RosikBall {
  constructor(options?: RosikBallOptions);
  readonly state: SdkState;
  createRoom(config: RoomConfig): Promise<Room>;
  close(): Promise<void>;
}
```

### `RosikBallOptions`

| Option | Default | Meaning |
| --- | --- | --- |
| `startupTimeout` | `120000` ms | Maximum time to wait for the Engine bootstrap. |
| `shutdownTimeout` | `10000` ms | Graceful Engine shutdown deadline before `SIGTERM`/`SIGKILL`. |
| `enginePath` | auto | Explicit `@rosikball/engine` package directory. |
| `nodePath` | auto | Explicit Node.js executable. It is validated as Node.js >= 20.19, not Bun. |
| `logLevel` | `"silent"` | `silent`, `error`, `warn`, `info` or `debug`. Tokens are never logged. |

### Lifecycle

```text
IDLE -> STARTING -> READY -> RUNNING -> STOPPING -> STOPPED
                                  \-> FAILED
```

- Concurrent `createRoom()` calls share the same in-flight creation.
- A second room cannot be created while one is active.
- After `room.close()`, the same SDK instance can create another room and reuses the running Engine.
- `close()` is idempotent, disconnects REP first, then requests an orderly Engine shutdown and enforces the timeout.
- If the Engine exits unexpectedly or the REP connection drops, the SDK moves to `FAILED`, closes the public `Room`, stops the child process and rejects later operations. Call `close()` to finish cleanup.

## `Room`

```ts
export class Room {
  readonly link: string;

  getInfo(): Promise<RoomInfo>;
  isGameRunning(): Promise<boolean>;
  getPlayers(): Promise<Player[]>;
  getPlayer(id: string): Promise<Player | null>;

  close(): Promise<void>;
  on<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): () => void;
  off<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): void;
}
```

The complete public surface is grouped by topic:

- [Players](./players.md): reads, administration, bans, badges, suspensions,
  energy, AFK, captains and team state.
- [Events](./events.md): every official event, payload shape and delivery
  guarantees.
- [Game control](./game-control.md): lifecycle, creation config, game and room
  settings, scores, chat, sounds and errors.
- [Field and physics](./field-and-physics.md): discs, balls, maps, stadiums,
  objects, goals, looks, scoreboards and energy rules.
- [Bots](./bots.md), [timers and HUD](./timers-and-hud.md) and
  [lighting](./lighting.md).
- [Replays](./replays.md): binary replay transfer and scripted map status.
- [League](./league.md): independent League and Player Profile HTTP clients.

### Operation result semantics

Official RosikBall actions are queued and applied on the next game tick. A
resolved `true` means **the official host accepted and queued the action**, not
that it has already been applied. A resolved `false` means the host declined the
action or there was no transition to make.

Player-targeted operations check the current room player list first. A missing
player rejects with `PlayerNotFoundError`; it is never reported as success.
Query `getPlayers()` or listen to events for fresh state after an action.

### `RoomConfig`

| Field | Rules |
| --- | --- |
| `roomName` / deprecated `name` | Required, non-empty, trimmed, max 32 characters. |
| `maxPlayers` | Optional integer, 2–24. |
| `password` | Optional string without NUL characters, max 64 characters. Never logged. |
| `public` | Optional boolean. |
| `field` | Optional official field identifier. |
| `map` | Optional custom map value. |
| `timeLimit` | Optional non-negative number. |
| `scoreLimit` | Optional non-negative integer. |
| `teamsLock` | Optional boolean. |
| `discord` | Optional valid Discord invite. |
| `platforms` | Optional `all`, `web` or `app`. |
| `league` | Optional boolean. |
| `admins` | Optional non-empty player ids. |
| `playerName` | Optional host player name, max 32 characters. |
| `noPlayer` | Optional boolean; create without a host player. |

Invalid configuration rejects with `InvalidRoomConfigError` before the Engine
starts. The SDK does not silently ignore unknown or unsupported settings.

### `RoomInfo`

```ts
interface RoomInfo {
  roomCode: string;
  roomLink: string | null;
  gameRunning: boolean;
  playerCount: number;
}
```

### `Player`

```ts
interface Player {
  id: string;
  name: string;
  team: "red" | "blue" | "spec" | string;
  admin: boolean;
  owner: boolean;
  bot: boolean;
  verified: boolean;
  avatar: string | null;
  color: string | null;
  look: PlayerLook | null;
  card: CardLine[] | null;
  badges: PlayerBadge[] | null;
  suspended: number | null;
  account: string | null;
  auth: string | null;
  conn: string | null;
  input: number;
  country: string | null;
  platform: string | null;
  afk: boolean;
  watchingAd: boolean;
  captain: boolean | null;
  roomAdmin: boolean;
  position: { x: number; y: number } | null;
}
```

Players and other results are serializable snapshots; live host objects are
never exposed. `auth` and `conn` are sensitive opaque identifiers and must not
be logged.

### Events

Subscribe with `room.on(event, listener)`; it returns an unsubscribe function.
All official events are documented in [events.md](./events.md), including
high-frequency delivery and backpressure behavior.

## HTTP integrations

The official League and Player Profile HTTP APIs are exposed as independent
clients. They do not start the Engine, use REP or require authentication.

```ts
import { RosikBallLeagueClient, RosikBallPlayerClient } from "rosikball-sdk";

const league = new RosikBallLeagueClient();
const match = await league.getMatch("K7MX2PQR");
const recent = await league.getMatches({ room: "AB12C", limit: 20 });
const live = await league.getLive("AB12C");

const players = new RosikBallPlayerClient();
const profile = await players.getProfile("Ana");
const results = await players.search("ana");
```

Both clients accept `{ baseUrl?, timeoutMs?, fetch? }` and per-call
`{ timeoutMs?, signal? }`. Responses are validated before being returned;
timeouts, aborts, non-2xx responses, API error envelopes and malformed payloads
throw `RosikBallHttpError` with `status`, `apiCode` and `url`.

## Errors

All public errors extend `RosikBallError` and expose a stable `code`:

| Error | Code | Typical cause |
| --- | --- | --- |
| `EngineStartupError` | `ENGINE_STARTUP` | Engine not found, invalid Node.js runtime, bootstrap timeout/invalid message, crash during startup. |
| `EngineConnectionError` | `ENGINE_CONNECTION` | REP connection/authentication failure or Engine not ready. |
| `EngineProcessError` | `ENGINE_PROCESS` | Child-process or shutdown failure. |
| `EngineRequestError` | `ENGINE_REQUEST` | REP request rejected; `repCode` keeps the protocol-level code. |
| `RoomCreationError` | `ROOM_CREATION` | Host could not create the room or the link was not published. |
| `RoomClosedError` | `ROOM_CLOSED` | Querying/controlling an already closed room. |
| `PlayerNotFoundError` | `PLAYER_NOT_FOUND` | A player operation or targeted message references an id that is not in the room. Exposes `playerId`. |
| `RoomOperationError` | `ROOM_OPERATION` | The official host explicitly rejected a room control operation. |
| `UnsupportedOperationError` | `UNSUPPORTED_OPERATION` | The running host does not expose the requested operation. |
| `InvalidRoomConfigError` | `INVALID_ROOM_CONFIG` | Configuration rejected locally or by the host. |
| `SdkStateError` | `SDK_STATE` | Invalid lifecycle operation, such as a second room or use after close. |
| `RosikBallHttpError` | `HTTP_REQUEST` | HTTP integration failure. Exposes `status`, `apiCode` and `url`. |

Internal stack traces and REP frames are not forwarded to consumers.

## Process startup and bootstrap

1. `EngineLocator` finds `@rosikball/engine` through `enginePath`, the installed package or the workspace `engine/` directory.
2. `EngineLauncher` resolves a real Node.js executable and validates its version.
3. The Engine is spawned with separate arguments, `shell: false`, IPC and `--experimental-network-imports`.
4. The child initializes the official host, starts the REP server on loopback and sends:

   ```ts
   { host: "127.0.0.1", port: number, token: string, protocolVersion: 1 }
   ```

5. The SDK validates the bootstrap, connects the reused `RepClient`, checks `engine.getStatus`, calls `room.create`, waits for the join link and returns `Room`.

The token only travels over IPC and the authenticated WebSocket handshake. It is never written to logs or process arguments.

## Tested compatibility

- Real Chromium end-to-end room creation, `getInfo`/`isGameRunning`, player
  reads, announcements, chat, time/score limits, start/stop, missing-player
  errors, event subscription and process cleanup from the public SDK.
- Consumer examples under Node.js and Bun, using both ESM and CJS entry points.
- An external consumer installed from `npm pack` verified the ESM and CJS
  package exports.
- Unit tests cover lifecycle, concurrency, errors, events, locator/launcher,
  process manager, bootstrap validation, timeouts and forced termination.

Run `bun run test:consumer` for the package export checks. The live suite is:

```bash
NODE_OPTIONS="--require /tmp/polyfill.cjs" \
RUN_SDK_INTEGRATION=1 \
ROSIKBALL_CHROMIUM_EXECUTABLE=/path/to/chrome \
bunx vitest run tests/integration/sdk.integration.test.ts
```

## Packaging decision (pending)

The Engine currently lives in the repository as the `@rosikball/engine`
workspace package. Publishing the SDK to npm still requires a deliberate
decision: ship the Engine as an independent npm package or include a prepared
artifact. Official RosikBall files are never redistributed; the Engine
downloads them at runtime. Legal/ToS review remains required before any npm
publication. Local `npm pack` and external-consumer import checks pass with the
SDK alone; a live installed consumer also needs the Engine package and a
Chromium executable.

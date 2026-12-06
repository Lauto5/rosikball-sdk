# Public SDK API

The first public `rosikball-sdk` slice lets a Node.js or Bun application create and manage one real RosikBall room without knowing about REP, WebSockets, tokens, local ports or child processes.

## Requirements

- Consumer runtime: Node.js `>= 20.19.0` or Bun.
- The Engine child process always requires a real Node.js `>= 20.19.0`; Bun is rejected as the Engine runtime.
- Network access to `https://rosikball.com` for the official host bootstrap, assets and signaling.
- The package must be able to locate `@rosikball/engine` in the current workspace/install.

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
  getPlayers(): Promise<Player[]>;
  close(): Promise<void>;
  on<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): () => void;
  off<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): void;
}
```

### `RoomConfig`

| Field | Rules |
| --- | --- |
| `name` | Required, non-empty, max 32 characters. |
| `maxPlayers` | Optional integer, 2–64. |
| `password` | Optional, max 32 characters. |
| `public` | Optional boolean. |

These are the options verified against the official host. The SDK does not simulate unsupported settings.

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
  team: string;
  admin: boolean;
  owner: boolean;
  bot: boolean;
  verified: boolean;
}
```

Players and room info are serializable snapshots; live host objects are never exposed.

### Events

| Event | Payload |
| --- | --- |
| `playerJoin` | `Player` |
| `playerLeave` | `{ player: Player; reason?: string }` |
| `gameStart` | `{ player: Player \| null }` |
| `gameStop` | `{ player: Player \| null }` |

`on()` returns an unsubscribe function. `off()` removes a listener. Listener exceptions are isolated: one listener cannot stop delivery to the others, and closing the room removes every listener.

## Errors

All public errors extend `RosikBallError` and expose a stable `code`:

| Error | Code | Typical cause |
| --- | --- | --- |
| `EngineStartupError` | `ENGINE_STARTUP` | Engine not found, invalid Node.js runtime, bootstrap timeout/invalid message, crash during startup. |
| `EngineConnectionError` | `ENGINE_CONNECTION` | REP connection/authentication failure or Engine not ready. |
| `EngineProcessError` | `ENGINE_PROCESS` | Child-process or shutdown failure. |
| `EngineRequestError` | `ENGINE_REQUEST` | REP request rejected; `repCode` keeps the protocol-level code. |
| `RoomCreationError` | `ROOM_CREATION` | Host could not create the room or the link was not published. |
| `RoomClosedError` | `ROOM_CLOSED` | Querying/closing an already closed room. |
| `InvalidRoomConfigError` | `INVALID_ROOM_CONFIG` | Configuration rejected locally or by the host. |
| `SdkStateError` | `SDK_STATE` | Invalid lifecycle operation, such as a second room or use after close. |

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

- Real end-to-end room creation, queries, event subscription and process cleanup from the public SDK.
- Consumer under Bun with a Node.js Engine child.
- Consumer under Node.js with the built ESM/CJS package.
- Unit tests cover lifecycle, concurrency, errors, events, locator/launcher, process manager, bootstrap validation, timeouts and forced termination.

## Packaging decision (pending)

The Engine currently lives in the repository as the `@rosikball/engine` workspace package. Publishing the SDK to npm still requires a deliberate decision: ship the Engine as an independent npm package or include a prepared artifact. Official RosikBall files are never redistributed; the Engine downloads them at runtime. Legal/ToS review remains required before any npm publication.

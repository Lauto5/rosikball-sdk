# REP — RosikBall Engine Protocol v1

REP is the versioned JSON protocol used by external consumers to talk to the RosikBall Engine over a local WebSocket. It is deliberately small: it exposes only the operations needed by the first vertical slice and never forwards arbitrary host methods.

```text
Consumer Application
        |
        v
RosikBall SDK / RepClient
        |
        | WebSocket (ws://127.0.0.1:<port>)
        |
        v
REP WebSocket Server
        |
        v
REP Protocol Handler
        |
        v
RosikBall Engine
        |
        v
RosikBall Room
```

## Envelope

Every message includes:

| Field | Value |
| --- | --- |
| `protocol` | `"REP"` |
| `version` | `1` |
| `type` | `"AUTH"`, `"AUTH_RESULT"`, `"REQUEST"`, `"RESPONSE"` or `"EVENT"` |

## Authentication

The server binds exclusively to `127.0.0.1` on a dynamic port and generates a fresh 256-bit token per server instance. The token is returned out-of-band by `engine.startRepServer()` (it is never logged).

Transport-level WebSocket mechanisms are not used for authentication. Instead the **first application message** on every connection must be:

```json
{
  "protocol": "REP",
  "version": 1,
  "type": "AUTH",
  "token": "<engine token>"
}
```

The server replies:

```json
{
  "protocol": "REP",
  "version": 1,
  "type": "AUTH_RESULT",
  "ok": true
}
```

On failure it replies with `ok: false` and an `error`, then closes with code `1008`. Connections that do not authenticate within the handshake timeout (5 s) are closed. Tokens are compared by SHA-256 hash using `crypto.timingSafeEqual`; the raw token is not retained by the server.

This choice keeps the token out of the URL, subprotocol headers and logs, and works with any WebSocket client.

## Requests and responses

Request:

```json
{
  "protocol": "REP",
  "version": 1,
  "type": "REQUEST",
  "id": "0b6f...",
  "method": "engine.getStatus",
  "params": {}
}
```

Response:

```json
{
  "protocol": "REP",
  "version": 1,
  "type": "RESPONSE",
  "id": "0b6f...",
  "ok": true,
  "result": { "state": "RUNNING", "roomCreated": true, "connected": true }
}
```

Error response:

```json
{
  "protocol": "REP",
  "version": 1,
  "type": "RESPONSE",
  "id": "0b6f...",
  "ok": false,
  "error": {
    "code": "ROOM_NOT_FOUND",
    "message": "There is no active room."
  }
}
```

`id` is chosen by the client and must be a non-empty string (max 128 characters). Responses may arrive out of order; the client correlates them by `id`.

## Methods

| Method | Result |
| --- | --- |
| `engine.ping` | `{ "pong": true, "timestamp": <ms> }` |
| `engine.getStatus` | `{ state, roomCreated, connected }` |
| `room.create` | `{ roomCode, roomLink, gameRunning, playerCount }` for the new room |
| `room.getInfo` | `{ roomCode, roomLink, gameRunning, playerCount }` |
| `room.getPlayers` | `PlayerSnapshot[]` |
| `room.close` | `{ "closed": boolean }`; idempotent, `false` when no room exists |

`engine.getStatus.state` is one of `STOPPED`, `STARTING`, `READY`, `RUNNING`, `STOPPING`. `connected` means the official room has published a join link.

### `room.create`

Creates the single room owned by the engine. Only the configuration verified against the official host is accepted:

```json
{
  "roomName": "My room",
  "maxPlayers": 16,
  "password": "optional",
  "public": false
}
```

| Field | Rules |
| --- | --- |
| `roomName` | Required non-empty string, max 32 characters (trimmed). |
| `maxPlayers` | Optional integer from 2 to 64. The engine clamps against the official lobby limit. |
| `password` | Optional string, max 32 characters. |
| `public` | Optional boolean. |

Unknown fields are rejected with `INVALID_PARAMS`. A second creation returns `ROOM_ALREADY_EXISTS`. The returned `roomLink` can be `null` until the official host publishes it; the public SDK waits for the link before returning its `Room` handle.

`PlayerSnapshot` is a plain serializable copy; live host objects are never exposed:

```ts
interface PlayerSnapshot {
  id: string;       // official ids are strings
  name: string;
  team: string;     // "red" | "blue" | "spec" | ...
  admin: boolean;
  owner: boolean;
  bot: boolean;
  verified: boolean;
}
```

`room.getInfo` and `room.getPlayers` return `ROOM_NOT_FOUND` when there is no active room.

## Events

Server-to-client event:

```json
{
  "protocol": "REP",
  "version": 1,
  "type": "EVENT",
  "sequence": 0,
  "timestamp": 1765000000000,
  "event": "room.playerJoin",
  "data": { "id": "p1", "name": "Player", "team": "red", "admin": false, "owner": false, "bot": false, "verified": false }
}
```

Implemented events (verified against the official `room-script.mjs` callbacks):

| Event | Payload |
| --- | --- |
| `room.playerJoin` | `PlayerSnapshot` |
| `room.playerLeave` | `{ player: PlayerSnapshot, reason?: string }` |
| `room.gameStart` | `{ player: PlayerSnapshot \| null }` |
| `room.gameStop` | `{ player: PlayerSnapshot \| null }` |

`sequence` is incremental **per connection**, starting at `0`. A client that sees a gap knows it lost events and should request fresh state (`engine.getStatus`, `room.getInfo`, `room.getPlayers`). REP v1 has no replay or persistence.

`timestamp` is Unix time in milliseconds.

## Error codes

| Code | Meaning |
| --- | --- |
| `INVALID_MESSAGE` | Malformed envelope, method or payload. |
| `UNSUPPORTED_VERSION` | REP version other than `1`. |
| `UNAUTHORIZED` | Token rejected or handshake invalid. |
| `AUTH_REQUIRED` | A request was sent before authentication. |
| `METHOD_NOT_FOUND` | Unknown method. |
| `INVALID_PARAMS` | Parameters do not match the method contract. |
| `ENGINE_NOT_READY` | The requested operation is unavailable in the current lifecycle state. |
| `ROOM_NOT_FOUND` | No active room. |
| `ROOM_ALREADY_EXISTS` | `room.create` was called while the engine already owns a room. |
| `INTERNAL_ERROR` | Unexpected engine failure; internal details are not exposed. |
| `MESSAGE_TOO_LARGE` | Message exceeds the transport limit. |
| `NOT_CONNECTED` | Client-side: request attempted while disconnected. |
| `CONNECTION_CLOSED` | Client-side: pending work aborted by disconnection. |
| `REQUEST_TIMEOUT` | Client-side: the request exceeded its deadline. |
| `PROTOCOL_ERROR` | Client-side or lifecycle misuse. |

## Transport resilience

- Maximum message size: 1 MiB (`ws` `maxPayload`, plus an explicit check).
- Invalid JSON closes the connection with code `1007`.
- Binary messages are rejected with `1003`.
- Heartbeat: server pings every 30 s and terminates connections that miss a pong.
- Authentication timeout: 5 s.
- Server closes client connections with `1001` during shutdown.
- No automatic reconnection or event replay in v1.

## Usage

Server:

```ts
const engine = new RosikBallEngine({ search: "?headless=1" });
await engine.initialize();

const { url, token } = await engine.startRepServer();
const room = await engine.createRoom({ roomName: "My room", public: false });

// ...
await engine.close();
```

Client:

```ts
const client = new RepClient({ url, token });
await client.connect();

const status = await client.request("engine.getStatus");
const players = await client.request("room.getPlayers");

client.on("room.playerJoin", (player, meta) => {
  console.log(meta.sequence, player);
});

await client.disconnect();
```

## Commands

```bash
cd engine
bun run test              # unit tests; integration tests are skipped
bun run test:integration  # real official host + real RepClient
bun run smoke             # host-only smoke test
```

The integration run needs `--experimental-network-imports` (already set by the script) and network access to `https://rosikball.com`.

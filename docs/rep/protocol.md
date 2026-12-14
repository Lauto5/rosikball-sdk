# REP — RosikBall Engine Protocol v1

REP is the versioned control protocol used by the SDK to talk to the Engine over
a loopback WebSocket. It exposes lifecycle, query, room-control, event and framed
binary-transfer operations; it never forwards arbitrary host methods.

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

A different protocol name or version is rejected with `INVALID_MESSAGE` /
`UNSUPPORTED_VERSION`. REP v1 is fixed; breaking changes require a new version
and compatibility tests.

## Authentication

The server binds exclusively to `127.0.0.1` on a dynamic port and generates a
fresh 256-bit token per server instance. The token is returned out-of-band by
`engine.startRepServer()` and is never logged.

The first application message on every connection must be:

```json
{
  "protocol": "REP",
  "version": 1,
  "type": "AUTH",
  "token": "<engine token>"
}
```

The server replies with `AUTH_RESULT` and `ok: true`, or `ok: false` plus an
error and closes with code `1008`. Authentication must complete within 5 s.
Tokens are compared by SHA-256 hash using `crypto.timingSafeEqual`; the raw
token is not retained.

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
  "error": { "code": "ROOM_NOT_FOUND", "message": "There is no active room." }
}
```

`id` is chosen by the client, non-empty and max 128 characters. Responses may
arrive out of order and are correlated by `id`. Unknown methods return
`METHOD_NOT_FOUND`; unknown fields and invalid values return `INVALID_PARAMS`.

## Lifecycle methods

| Method | Params | Result |
| --- | --- | --- |
| `engine.ping` | none | `{ pong: true, timestamp: number }` |
| `engine.getStatus` | none | `{ state, roomCreated, connected, runtime, runtimeHealth }` |
| `room.create` | `RoomConfig` | `{ roomCode, roomLink, gameRunning, playerCount }` |
| `room.getInfo` | none | `{ roomCode, roomLink, gameRunning, playerCount }` |
| `room.close` | none | `{ closed: boolean }`; idempotent |

`state` is `STOPPED`, `STARTING`, `READY`, `RUNNING` or `STOPPING`. `connected`
means the official room has published a join link. A second `room.create`
returns `ROOM_ALREADY_EXISTS`. Querying without a room returns `ROOM_NOT_FOUND`.

### `room.create`

```json
{
  "roomName": "My room",
  "maxPlayers": 16,
  "password": "optional",
  "public": false,
  "field": "futsal",
  "map": { "name": "Custom" },
  "timeLimit": 5,
  "scoreLimit": 3,
  "teamsLock": false,
  "discord": "discord.gg/abc123",
  "platforms": "all",
  "league": false,
  "admins": ["p1"],
  "playerName": "Host",
  "noPlayer": false
}
```

`roomName` is required, max 32 chars. `maxPlayers` is 2–24. `password` is max 64
chars without NUL. `platforms` is `all`, `web` or `app`. Other fields follow the
official host rules. Invalid fields reject with `INVALID_PARAMS`.

## Read methods

| Method | Params | Result |
| --- | --- | --- |
| `room.getPlayers` | none | `PlayerSnapshot[]` |
| `room.getPlayer` | `{ playerId }` | `PlayerSnapshot \| null` |
| `room.getPlayerBadges` | `{ playerId }` | `PlayerBadge[] \| null` |
| `room.getSuspensions` | none | `Suspension[]` |
| `room.getAfkSeconds` | none | `number \| null` |
| `room.getPlayerEnergy` | `{ playerId }` | `number \| null` |
| `room.getKickRateLimit` | none | `{ min, rate, burst } \| null` |
| `room.getDiscCount` | none | `number` |
| `room.getDiscProperties` | `{ index }` | `DiscSnapshot \| null` |
| `room.getBalls` | none | `BallSnapshot[]` |
| `room.getBallProperties` | `{ ballId? }` | `BallSnapshot \| null` |
| `room.getPlayerDiscProperties` | `{ playerId }` | `DiscSnapshot \| null` |
| `room.getTimers` | none | `GameTimerSnapshot[]` |
| `room.getHud` | none | `HudSnapshot[]` |
| `room.getAreas` | none | `RoomArea[]` |
| `room.getPoints` | none | `NamedPoint[]` |
| `room.isInArea` | `{ area, point }` | `boolean` |
| `room.getBarriers` | none | `RoomBarrier[]` |
| `room.getMarkers` | none | `RoomMarker[]` |
| `room.getPlayerEffects` | `{ playerId }` | `PlayerEffect[]` |
| `room.getLights` | none | `LightSnapshot[]` |
| `room.getGlobalLight` | none | `GlobalLightSnapshot \| null` |
| `room.getBotHints` | none | `BotHints \| null` |
| `room.getMapScript` | none | `MapScriptStatus \| null` |
| `room.getGoals` | none | `RoomGoal[]` |
| `room.getZones` | none | `RoomZone[]` |
| `room.getObjects` | none | `RoomObjects` |
| `room.getPlayerLook` | `{ playerId }` | `PlayerLook \| null` |
| `room.getTeamLook` | `{ team }` | `PlayerLook \| null` |
| `room.getThreeMen` | none | `boolean \| null` |
| `room.getKickoffTouch` | none | `number \| boolean \| null` |
| `room.getNoWaller` | none | `boolean \| null` |
| `room.getEnergyRules` | none | `EnergyRules \| null` |
| `room.getScores` | none | `Scores \| null` |
| `room.getBallPosition` | none | `Vec3 \| null` (first ball) |
| `room.getBallPosition` | `{ ballId }` | `Vec3 \| null` for that ball |
| `room.getTeamCaptain` | `{ team }` | `string \| null` |
| `room.getMap` | none | `RoomMap \| null` |
| `room.getScoreboard` | none | `Scoreboard \| null` |
| `room.getPlatforms` | none | `PlatformRule \| null` |
| `room.getLeague` | none | `LeagueState \| null` |
| `room.getReclaimKey` | none | `string \| null`; sensitive, never logged |

`PlayerSnapshot` is a plain serializable copy; live host objects are never
exposed:

```ts
interface PlayerSnapshot {
  id: string;
  name: string;
  team: string;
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

## Action methods

All action methods return `{ queued: boolean }`. The official host queues
actions and applies them on a later tick, so `queued: true` is an acceptance
acknowledgement, not proof that the effect already happened. `queued: false`
means the host declined the action or there was no transition.

Player, room and gameplay actions:

```text
room.sendAnnouncement    room.sendChat           room.playSound
room.setPlayerTeam       room.setPlayerAdmin     room.kickPlayer
room.clearBan            room.clearBans          room.reorderPlayers
room.mutePlayer          room.unmutePlayer       room.setPlayerAfk
room.setTeamCaptain      room.setRoomAdmins      room.setTeamsLock
room.suspendPlayer       room.setPlayerBadges    room.setAfkSeconds
room.setPlayerAfkPaused  room.setPlayerEnergy    room.setDiscProperties
room.setPlayerDiscProperties                      room.setTeamColors
room.startGame           room.stopGame           room.pauseGame
room.setTimeLimit        room.setScoreLimit      room.setField
room.setMap              room.setCustomStadium   room.setDefaultStadium
room.setKickRateLimit    room.setRoomName        room.setPublic
room.setPassword         room.setMaxPlayers      room.setDiscord
room.setPlatforms        room.setLeague          room.scoreGoal
```

Field, objects and presentation:

```text
room.setBall             room.setBallProperties  room.removeBall
room.clearBalls          room.setObject           room.removeObject
room.clearObjects        room.setScoreboard       room.setMobileScoreboard
room.setScoreboardPopup  room.setRoomNotice       room.setGoalMessages
room.setPlayerSpawn      room.setPlayerAvatar     room.setPlayerColor
room.setPlayerLook       room.setTeamLook         room.setThreeMen
room.setKickoffTouch     room.setNoWaller         room.setEnergyRules
room.setGoalColor        room.setGoalTeam         room.setPlayerCard
room.setTimer            room.clearTimer          room.clearTimers
room.setHud              room.clearHud            room.setBarrier
room.clearBarriers       room.setMarker           room.clearMarkers
room.setPlayerEffect     room.setLight            room.setGlobalLight
room.resetLights         room.addBot              room.removeBot
room.setBotTarget        room.setBotAim           room.setBotHints
room.setMapScripts
```

Parameter names and constraints mirror the public SDK docs (`docs/sdk/*.md`) and
are enforced by `engine/src/protocol/rep/schemas.ts`. Targeted messages and
player operations return `PLAYER_NOT_FOUND` when the id is absent. If a host
build lacks a method, REP returns `UNSUPPORTED_OPERATION`.

### Binary replay transfer

`room.stopRecording` downloads bytes and `room.saveReplay` uploads bytes through
dedicated binary REP frames:

```text
[4-byte big-endian header length][UTF-8 JSON header][optional raw payload]
```

The header is a normal REP `RESPONSE`/`REQUEST`; uploads add
`transfer: { id, size, sha256 }`. Limits are 16 MiB payload and 64 KiB header.
The Engine verifies declared size and SHA-256 before calling the host and returns
`INVALID_TRANSFER`, `PAYLOAD_TOO_LARGE` or `TRANSFER_ABORTED` on failure.
`room.saveReplay` requires transfer metadata; `room.stopRecording` requires an
empty upload payload. Replay bytes are never JSON-encoded, base64-encoded or
logged.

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
  "data": { "id": "p1", "name": "Player", "team": "red", "admin": false,
            "owner": false, "bot": false, "verified": false }
}
```

Events verified against the official `room-script.mjs` callbacks:

| Event | Payload |
| --- | --- |
| `room.link` | `{ link, code }` |
| `room.playerJoin` | `PlayerSnapshot` |
| `room.playerLeave` | `{ player, reason? }` |
| `room.playerKicked` | `{ player, reason?, ban, byPlayer }` |
| `room.playerChat` | `{ player, text, scope, to }` |
| `room.playerTeamChange` | `{ player, byPlayer }` |
| `room.playerAdminChange` | `{ player, byPlayer }` |
| `room.playerAfkChange` | `{ player, afk, by }` |
| `room.teamsLockChange` | `{ locked, byPlayer }` |
| `room.leagueChange` | `{ on, byPlayer }` |
| `room.leagueMatchStart` | `{ code }` |
| `room.matchPublished` | `{ code, report }` |
| `room.gameStart` / `gameStop` / `gamePause` / `gameUnpause` | `{ player }` |
| `room.stadiumChange` | `{ name, byPlayer }` |
| `room.kickRateLimitSet` | `{ min, rate, burst, byPlayer }` |
| `room.teamGoal` | `{ team, scorer, assist, ownGoal, where }` |
| `room.playerBallKick` / `playerBallTouch` | `{ player, ball }` |
| `room.teamVictory` | `{ winner, red, blue }` |
| `room.positionsReset` | `{}` |
| `room.gameTick` | `{ tick }` |
| `room.playerEnergyPad` | `{ player, pad, amount }` |
| `room.timer` | `{ id }` |
| `room.ballArea` / `playerArea` | `{ ball\|player, area, inside, at }` |
| `room.playerButton` | `{ player, button, down, held }` |
| `room.playerInput` | `{ player, prevInput }` |
| `room.playerActivity` | `{ player }` |
| `room.playerContact` | `{ a, b, speed }` |
| `room.playerSuspensionEnd` | `{ player, back }` |
| `room.playerWallJump` | `{ player }` |

`sequence` is incremental per connection, starting at `0`. It advances for every
event attempt, including an event dropped because the client is saturated. A
gap therefore means at least one event was discarded; clients should request
fresh state instead of assuming lossless delivery. A critical event queued
during backpressure keeps the sequence assigned when it entered the queue, so
it does not create a gap if it is eventually delivered. `timestamp` is Unix
milliseconds. REP v1 has no event replay or persistence.

### Backpressure and delivery guarantees

The transport classifies the real implemented event names into three groups:

| Class | Events | Policy |
| --- | --- | --- |
| Critical | `room.link`, `room.playerJoin`, `room.playerLeave`, `room.playerKicked`, `room.playerTeamChange`, `room.playerAdminChange`, `room.playerAfkChange`, `room.teamsLockChange`, `room.leagueChange`, `room.leagueMatchStart`, `room.matchPublished`, `room.gameStart`, `room.gameStop`, `room.gamePause`, `room.gameUnpause`, `room.stadiumChange`, `room.teamGoal`, `room.teamVictory`, `room.timer`, `room.playerSuspensionEnd` | Never silently dropped. Queued per connection while the socket is saturated. |
| High-frequency | `room.gameTick`, `room.playerInput`, `room.playerButton`, `room.playerActivity`, `room.playerContact` | Dropped under saturation. No coalescing is implemented in v1. |
| Normal | All other implemented room events | Dropped under saturation. |

When `bufferedAmount` reaches the configured event buffer (default 1 MiB),
non-critical events are dropped and counted. Critical events are serialized into
a bounded FIFO queue and flushed in order as the socket drains. The default
queue bounds are 1 MiB and 1,024 events; both are configurable. If a critical
event would exceed either bound, the Engine logs
`event_backpressure_disconnect` with counters and closes the connection with
WebSocket code `1013` (`Try Again Later`). It never grows an unbounded queue and
never blocks the room loop indefinitely.

Request/response traffic bypasses this event policy, so commands and reads are
not dropped because of event saturation. The server exposes non-sensitive
counters through `getDiagnostics()` and each connection through
`getBackpressureStats()`: sent events, drops by class, pending critical events,
maximum queue size, saturation disconnects and current buffered amount.

Delivery is at-most-once for events. There is no exactly-once claim, no event
replay and no automatic recovery after disconnection. Reconnecting creates a new
connection with a new sequence space and no inherited queue.

## Error codes

| Code | Meaning |
| --- | --- |
| `INVALID_MESSAGE` | Malformed envelope, method or payload. |
| `UNSUPPORTED_VERSION` | REP version other than `1`. |
| `UNAUTHORIZED` | Token rejected or handshake invalid. |
| `AUTH_REQUIRED` | Request sent before authentication. |
| `METHOD_NOT_FOUND` | Unknown method. |
| `INVALID_PARAMS` | Parameters do not match the method contract. |
| `ENGINE_NOT_READY` | Operation unavailable in the current lifecycle state. |
| `ROOM_NOT_FOUND` | No active room. |
| `ROOM_ALREADY_EXISTS` | `room.create` while a room already exists. |
| `ROOM_ACTION_REJECTED` | Host explicitly rejected a room action. |
| `PLAYER_NOT_FOUND` | Player id is not in the current room. |
| `UNSUPPORTED_OPERATION` | Running host lacks the operation. |
| `INTERNAL_ERROR` | Unexpected Engine failure; internals are not exposed. |
| `MESSAGE_TOO_LARGE` | Message exceeds the transport limit. |
| `PAYLOAD_TOO_LARGE` | Binary payload exceeds 16 MiB. |
| `INVALID_TRANSFER` | Binary transfer metadata, size or digest is invalid. |
| `TRANSFER_ABORTED` | Binary transfer was interrupted. |
| `NOT_CONNECTED` | Client-side: request while disconnected. |
| `CONNECTION_CLOSED` | Client-side: pending work aborted by disconnection. |
| `REQUEST_TIMEOUT` | Client-side request deadline exceeded. |
| `PROTOCOL_ERROR` | Client-side or lifecycle misuse. |

## Transport resilience

- JSON message limit: 1 MiB (explicit check plus `ws` `maxPayload`).
- Binary frame limit: 16 MiB payload and 64 KiB header.
- Invalid JSON closes with `1007`; oversized messages close with `1009`.
- Event backpressure: bounded critical FIFO (default 1 MiB / 1,024 events),
  explicit drops for normal/high-frequency events, controlled `1013` close on
  critical overflow; requests/responses do not participate in event drops.
- Heartbeat: server pings every 30 s and terminates clients that miss a pong.
- Authentication timeout: 5 s.
- Server closes connections with `1001` during shutdown.
- No automatic reconnection, event replay or persistence in v1.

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
await client.request("room.sendAnnouncement", { message: "Welcome" });
await client.request("room.startGame");
client.on("room.playerJoin", (player, meta) => console.log(meta.sequence, player));
await client.disconnect();
```

## Commands

```bash
cd engine
bun run test              # unit and REP tests; live integration skipped
bun run test:integration  # real official host + real RepClient
bun run smoke             # host-only smoke test
```

The live integration run needs network access to `https://rosikball.com` and a
Chromium executable.

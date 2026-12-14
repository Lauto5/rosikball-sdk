# Game Control and Room Lifecycle

`RosikBall` owns exactly one room and an Engine child process. `createRoom()`
starts the Engine, waits for the REP bootstrap, creates the official room and
resolves only when the host publishes a join link.

```ts
import { RosikBall } from "rosikball-sdk";

const bot = new RosikBall({ logLevel: "silent" });
try {
  const room = await bot.createRoom({
    roomName: "API Parity Test",
    maxPlayers: 10,
    timeLimit: 5,
    scoreLimit: 3,
  });

  await room.startGame();
  console.log(await room.isGameRunning());
  await room.pauseGame(true, "Host");
  await room.pauseGame(false);
  await room.stopGame();
  await room.close();
} finally {
  await bot.close();
}
```

## Creation options

| Field | Rules |
| --- | --- |
| `roomName` / deprecated `name` | Required non-empty, trimmed, max 32 chars. |
| `maxPlayers` | Integer 2–24. |
| `password` | String without NUL, max 64 chars. Never logged. |
| `public` | Boolean. |
| `field` | Official field identifier validated by the SDK. |
| `map` | Custom map value forwarded to the official host. |
| `timeLimit` | Non-negative number of minutes. |
| `scoreLimit` | Non-negative integer. |
| `teamsLock` | Boolean. |
| `discord` | Valid Discord invite. |
| `platforms` | `all`, `web` or `app`. |
| `league` | Boolean. |
| `admins` | Non-empty player ids. |
| `playerName` | Max 32 chars; host player name. |
| `noPlayer` | Boolean; create without the host player. |

Invalid values reject with `InvalidRoomConfigError` before the Engine starts.

## Game and room operations

| Method | Parameters | Result |
| --- | --- | --- |
| `startGame()` | None. | Starts or restarts the match. |
| `stopGame()` | None. | Stops the match. |
| `pauseGame(paused?, by?)` | `paused` defaults to `true`; `by` max 20 chars. | Pauses/resumes; `false` if state already matches. |
| `setTimeLimit(minutes)` | Integer 0–99; `0` disables. | Updates the limit. |
| `setScoreLimit(goals)` | Integer 0–99; `0` disables. | Updates the limit. |
| `setField(field)` | Official field id. | Changes the field. |
| `setMap(map)` | Custom map value. | Applies a custom map. |
| `setCustomStadium(data)` | Stadium data. | Applies a custom stadium. |
| `setDefaultStadium(name)` | Official stadium name. | Applies a default stadium. |
| `setKickRateLimit(min, rate, burst?)` | Rate-limit values. | Updates kick rate limits. |
| `setRoomName(name)` | Max 32 chars. | Renames the room. |
| `setPublic(public)` | Boolean. | Changes visibility. |
| `setPassword(password)` | Max 64 chars. | Changes or clears the password. |
| `setMaxPlayers(max)` | Integer 2–24. | Changes player capacity. |
| `setDiscord(invite)` | Discord invite. | Changes the invite. |
| `setPlatforms(platform)` | `all`, `web`, `app`. | Changes allowed platforms. |
| `setLeague(on)` | Boolean. | Toggles league mode. |
| `sendAnnouncement(message, targetId?, options?)` | Max 1000 chars; optional target; style options. | Styled system message. |
| `sendChat(message, targetId?)` | Max 1000 chars; optional target. | Host chat line. |
| `playSound(name, target?, options?)` | Official sound name; volume, pitch, position. | Plays a sound. |
| `getInfo()` | None. | `RoomInfo`. |
| `isGameRunning()` | None. | `boolean` from `getInfo().gameRunning`. |
| `getScores()` | None. | Scores, time, limits, phase, kickoff team. |
| `getBallPosition()` | None. | First ball position as `Vec3` or `null`. |
| `getBallPosition(ballId)` | Ball id. | That ball's position as `Vec3`, or `null` when the id does not exist. |
| `getTeamCaptain(team)` | `red` / `blue`. | Captain id or `null`. |
| `getMap()` | None. | Map metadata or `null`. |
| `getScoreboard()` | None. | Current scoreboard or `null`. |
| `getPlatforms()` | None. | Current platform rule or `null`. |
| `getLeague()` | None. | League state or `null`. |
| `getReclaimKey()` | None. | Reclaim key or `null`; sensitive, never logged. |
| `close()` | None. | Closes the room; later operations reject with `RoomClosedError`. |

Actions are queued by the official host. `true` means queued, `false` means
declined or no transition. Bad parameters and missing players reject with a
typed error rather than resolving `false`.

## Lifecycle and errors

```text
IDLE -> STARTING -> READY -> RUNNING -> STOPPING -> STOPPED
                                  \-> FAILED
```

After `room.close()` the same SDK instance may create a new room; the Engine is
reused. `bot.close()` is idempotent and enforces the shutdown timeout. Errors:
`InvalidRoomConfigError`, `RoomCreationError`, `RoomClosedError`, `SdkStateError`,
`RoomOperationError`, `UnsupportedOperationError`, `EngineStartupError`,
`EngineConnectionError`, `EngineProcessError`, `EngineRequestError`.

Chromium is the reference runtime. The Node runtime is experimental and its
host-dependent operations are marked `PARTIAL`.

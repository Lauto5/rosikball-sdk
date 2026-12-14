# Players

Player reads and administration use the public `Room` API. Every method returns
plain snapshots; the official host objects are never exposed.

## Reads

| Method | Result |
| --- | --- |
| `getPlayers()` | `Player[]`, empty when the room is closed or nobody is connected. |
| `getPlayer(id)` | `Player \| null`. |
| `getPlayerBadges(id)` | `PlayerBadge[] \| null`. |
| `getSuspensions()` | Active and recent `Suspension[]`. |
| `getAfkSeconds()` | Current AFK threshold in seconds, or `null` if unavailable. |
| `getPlayerEnergy(id)` | Normalized energy value or `null` for an unknown player/legacy host. |
| `getKickRateLimit()` | `{ min, rate, burst }` or `null`. |
| `getPlayerDiscProperties(id)` | Detached disc snapshot or `null`. |

`Player` includes `id`, `name`, `team`, `admin`, `owner`, `bot`, `verified`,
`avatar`, `color`, `look`, `card`, `badges`, `suspended`, `account`, `auth`,
`conn`, `input`, `country`, `platform`, `afk`, `watchingAd`, `captain`,
`roomAdmin`, `position` and `afk` state. `auth` and `conn` are sensitive opaque
identifiers: they are snapshots, never network addresses, and are never logged.

```ts
const players = await room.getPlayers();
const ana = await room.getPlayer("p1");
if (ana) console.log(ana.name, ana.team);
```

## Administration

| Method | Parameters | Behavior |
| --- | --- | --- |
| `setPlayerTeam(id, team)` | `team`: `red`, `blue`, `spec`, or legacy `1`, `2`, `0`. | Moves or spectators a player. |
| `setPlayerAdmin(id, on)` | Boolean. | Grants or removes room admin. |
| `kickPlayer(id, reason?, ban?)` | Reason max 100 chars; `ban` defaults to `false`. | Kicks, optionally banning. |
| `clearBan(id)` | Player id. | Clears one stored ban. |
| `clearBans()` | None. | Clears every stored ban when the host supports it. |
| `reorderPlayers(ids)` | Ordered player ids. | Applies the official player ordering. |
| `mutePlayer(id, muted)` | Player id; boolean. | Mutes or unmutes chat. |
| `setPlayerAfk(id, afk)` | Player id; boolean. | Sets AFK state. |
| `setTeamCaptain(id, captain)` | Player id; boolean. | Sets or clears the team captain. |
| `setRoomAdmins(ids)` | Player ids. | Replaces the room admin list. |
| `setTeamsLock(locked)` | Boolean. | Locks or unlocks team switching. |
| `suspendPlayer(id, seconds)` | Player id; seconds. | Applies a suspension. |
| `setPlayerBadges(id, badges)` | Player id; badge list, max 32. | Replaces visible badges. |
| `setAfkSeconds(seconds)` | Non-negative seconds. | Changes the AFK threshold. |
| `setPlayerAfkPaused(id, paused)` | Player id; boolean. | Toggles AFK pause handling. |
| `setPlayerEnergy(id, energy)` | Player id; energy value. | Sets player energy. |

Player-targeted operations check the current room list first. A missing player
rejects with `PlayerNotFoundError` (`playerId` property); it is never reported
as queued success. Mutations return `true` when the host queued the action and
`false` when the host declined it.

```ts
await room.setPlayerTeam("p1", "blue");
await room.setPlayerAdmin("p1", true);
await room.setPlayerBadges("p1", [{ text: "MOD", color: "#ffd166", bold: true }]);
await room.kickPlayer("p1", "spam", true);
```

## Errors and restrictions

- `PlayerNotFoundError`: unknown target for an operation or targeted message.
- `RoomClosedError`: the room has already been closed.
- `EngineRequestError`: the host rejected parameters or the operation.
- `UnsupportedOperationError`: the running host does not expose the call.
- `auth`/`conn` are documented but should not be treated as user-facing values
  or logged. Badge icons accept SVG path data only; arbitrary markup is not
  allowed.

## Runtime compatibility

Chromium is the reference runtime and all player calls are wired end to end.
Node uses the legacy host adapter and is explicitly `PARTIAL` for operations
whose host behavior is not guaranteed.

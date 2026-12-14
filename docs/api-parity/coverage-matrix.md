# API Parity Coverage Matrix

Stage 8 master inventory. Source of truth for functionality:
<https://rosikball.com/scripting>.

Baseline audited at commit `e6346d1` (Stage 7.1), branch `develop`.

This matrix distinguishes *host capability* from what the SDK, REP protocol,
Engine and runtime adapters actually implement. A method is only `IMPLEMENTED`
when it is wired end to end (SDK → REP → Engine → runtime) and covered by
evidence. A TypeScript declaration alone is never enough.

## Status vocabulary

Implementation and verification are separate axes. An implementation state must
never be read as a parity claim.

### Implementation states

| Status | Meaning |
|---|---|
| `IMPLEMENTED` | Wired through the SDK, REP, Engine and a runtime adapter. |
| `PARTIAL` | Exists, but the contract, runtime coverage or behaviour is incomplete. |
| `NOT_IMPLEMENTED` | No implementation exists. |
| `NOT_APPLICABLE` | Deliberately outside the SDK/REP layer, with a documented reason. |

### Verification states and evidence codes

| State | Code | Meaning |
|---|---|---|
| `UNIT_VERIFIED` | `U` | Covered by deterministic unit tests. |
| `CONTRACT_VERIFIED` | `C` | Covered by REP schema/handler, adapter or DTO boundary tests. |
| `CHROMIUM_VERIFIED` | `CH` | Asserted against the official host in a real Chromium run. |
| `NODE_VERIFIED` | `ND` | Asserted against the official host using the experimental Node runtime. |
| `NOT_TESTED` | `—` | No sufficient verification evidence. |
| `BLOCKED` | `BLOCKED` | Validation is blocked by a documented dependency or runtime limitation. |

The `Evidencia` column lists the verification evidence per capability. The
`SDK`, `REP`, `Engine`, `Chromium adapter`, `Node adapter` and `Unit/contract`
columns record implementation/wiring state only. In particular:

- `Chromium adapter: IMPLEMENTED` means the adapter call is wired; it does not
  mean the operation was executed against the official host.
- `Node adapter: PARTIAL` means the experimental runtime depends on the legacy
  host; it is not `NODE_VERIFIED` unless the evidence column says `ND`.
- `U, C` is the conservative baseline for a capability exercised by SDK/
  repository unit tests and by REP/adapter contract tests. It is not live-host
  evidence.
- `CH` is used only where a real Chromium integration assertion exists in the
  repository.

## Evidence baseline and test locations

- SDK/domain unit tests: `tests/unit/sdk/RosikBall.test.ts`,
  `tests/unit/**`.
- REP protocol and contract tests:
  `engine/tests/unit/rep-protocol.test.ts`,
  `engine/tests/unit/rep-request-handler.test.ts`,
  `engine/tests/unit/rep-version.test.ts`,
  `engine/tests/unit/rep-websocket-server.test.ts`,
  `engine/tests/unit/websocket-connection.test.ts`.
- Adapter/contract tests:
  `engine/tests/unit/legacy-host-room-port.test.ts`,
  `engine/tests/unit/chromium-host.test.ts`,
  `engine/tests/unit/room-event-bridge.test.ts`.
- Chromium live evidence:
  `engine/tests/integration/chromium.integration.test.ts` and, when executed,
  `tests/integration/sdk.integration.test.ts` with
  `RUN_SDK_INTEGRATION=1`.
- Node live evidence: none executed in this stage. No row is `ND`.

Source of truth for host semantics:
<https://rosikball.com/scripting>.

---

# Group A — Core Room, Player & Game API

## A.1 Room creation and configuration

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `RosikRoom.create(config)` | `RosikBall.createRoom` / `Room` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | All documented config fields forwarded. |
| `config.roomName` | `createRoom({ roomName })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Max 32 chars enforced. |
| `config.password` | `createRoom({ password })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Never logged. |
| `config.maxPlayers` | `createRoom({ maxPlayers })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Enforced 2–24 in SDK and REP schema. |
| `config.public` | `createRoom({ public })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `config.field` | `createRoom({ field })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `config.map` | `createRoom({ map })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Custom map object. |
| `config.timeLimit` | `createRoom({ timeLimit })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `config.scoreLimit` | `createRoom({ scoreLimit })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `config.teamsLock` | `createRoom({ teamsLock })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `config.discord` | `createRoom({ discord })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `config.platforms` | `createRoom({ platforms })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `config.league` | `createRoom({ league })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `config.admins` | `createRoom({ admins })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Account ids. |
| `config.playerName` | `createRoom({ playerName })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Host-as-player compatibility. |
| `config.noPlayer` | `createRoom({ noPlayer })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Default host-no-player. |
| Room starts stopped | — | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Live Chromium integration asserts `getInfo().gameRunning === false` and `isGameRunning() === false` before a match. |
| Max players 2–24 validation | — | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Enforced in SDK and REP schema. |

## A.2 Room reading

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `getPlayerList()` | `getPlayers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Full snapshot (A.3). |
| `getPlayer(id)` | `getPlayer(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Returns `null` when absent. |
| `getScores()` | `getScores()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Full `RoomScores`. |
| `getBallPosition(id?)` | `getBallPosition()` / `getBallPosition(ballId)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | No id returns the first ball's `Vec3`; an id selects another ball and still returns its `Vec3`, or `null`. Verified against the official host. |
| `isGameRunning()` | `isGameRunning()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Public convenience over `getInfo().gameRunning`; Node follows legacy host state. |
| `getTeamCaptain(team)` | `getTeamCaptain(team)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `getRoomCode()` | `getInfo().roomCode` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `getRoomLink()` | `Room.link` / `getInfo().roomLink` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `getMap()` | `getMap()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `{field,name,author}`. |
| `getScoreboard()` | `getScoreboard()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Opaque pass-through. |
| `reclaimKey` | `getReclaimKey()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Explicit method instead of a property; sensitive, never logged. |

## A.3 PlayerSnapshot

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `id` | `Player.id` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | String. |
| `name` | `Player.name` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Untrusted text. |
| `team` | `Player.team` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `avatar` | `Player.avatar` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `admin` | `Player.admin` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `bot` | `Player.bot` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `color` | `Player.color` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `look` | `Player.look` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `card` | `Player.card` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `badges` | `Player.badges` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `suspended` | `Player.suspended` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `{team,seconds}\|null`. |
| `verified` | `Player.verified` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `account` | `Player.account` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Sensitive identity. |
| `auth` | `Player.auth` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Sensitive; explicit accessor. |
| `conn` | `Player.conn` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Sensitive; opaque id only. |
| `input` | `Player.input` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Numeric flags. |
| `country` | `Player.country` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `platform` | `Player.platform` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `afk` | `Player.afk` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `watchingAd` | `Player.watchingAd` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `captain` | `Player.captain` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `roomAdmin` | `Player.roomAdmin` (+ legacy `owner`) | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `owner` kept as deprecated alias. |
| `position` | `Player.position` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `botPos` / `botLevel` / `botBrain` | `Player.botPos/botLevel/botBrain` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Optional fields. |

## A.4 Player management

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `setPlayerTeam(id, team)` | `setPlayerTeam` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Numeric aliases 0/1/2 normalized. |
| `setPlayerAdmin(id, on)` | `setPlayerAdmin` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `kickPlayer(id, reason, ban)` | `kickPlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `clearBans()` | `clearBans` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `clearBan(id)` | `clearBan` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Confirm id semantics. |
| `reorderPlayers(ids, moveToTop)` | `reorderPlayers` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Order validated at REP; host applies. |
| `mutePlayer(id, minutes)` | `mutePlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` uses host default. |
| `unmutePlayer(id)` | `unmutePlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setPlayerAfk(id, on)` | `setPlayerAfk` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setTeamCaptain(team, id)` | `setTeamCaptain` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setRoomAdmins(accountIds)` | `setRoomAdmins` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setTeamsLock(on)` | `setTeamsLock` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `suspendPlayer(id, seconds)` | `suspendPlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` ends. |
| `getSuspensions()` | `getSuspensions` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Returns `Suspension[]`. |
| `setPlayerBadges(id, badges)` | `setPlayerBadges` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Validated SVG path data only; `null` clears. |
| `getPlayerBadges(id)` | `getPlayerBadges` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Read-only. |
| `setAfkSeconds(seconds)` | `setAfkSeconds` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 0–3600; `0` disables, `null` default. |
| `getAfkSeconds()` | `getAfkSeconds` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setPlayerAfkPaused(id, paused)` | `setPlayerAfkPaused` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getPlayerEnergy(id)` | `getPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | A.4 read. |
| `setPlayerEnergy(id, points)` | `setPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | A.4 write. |

## A.5 Game control

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `startGame()` | `startGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `stopGame()` | `stopGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `pauseGame(on, by?)` | `pauseGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `by` accepts null; host applies. |
| `pauseGame(on, by, freeze)` | `pauseGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `FreezeOptions`: seconds, countdown, banner, sub, color. |
| `setTimeLimit(minutes)` | `setTimeLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `setScoreLimit(goals)` | `setScoreLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `setField(name)` | `setField` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Built-in ids plus `custom`. |
| `setMap(map)` | `setMap` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | .rbmap object or JSON text. |
| `setCustomStadium(text)` | `setCustomStadium` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | HBS text, 16k limit. |
| `setDefaultStadium(name)` | `setDefaultStadium` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Built-in stadium name. |
| `setKickRateLimit(min, rate, burst)` | `setKickRateLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Frames; omitted use defaults. |
| `getKickRateLimit()` | `getKickRateLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `{min,rate,burst}` or null. |

## A.6 Room settings

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `setRoomName(name)` | `setRoomName` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `setPublic(on)` | `setPublic` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `setPassword(text)` | `setPassword` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `''` clears; never log. |
| `setMaxPlayers(n)` | `setMaxPlayers` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 2–24; not during game. |
| `setDiscord(link)` | `setDiscord` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Format validation. |
| `setPlatforms(rule)` | `setPlatforms` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `all`/`web`/`app`. |
| `getPlatforms()` | `getPlatforms` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `setLeague(on)` | `setLeague` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |
| `getLeague()` | `getLeague` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C |  |

## A.7 Chat & sound

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `sendAnnouncement(text, toId, style)` | `sendAnnouncement` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | `color/bold/type/line`; `line:false` popup-only. |
| `sendChat(text, toId)` | `sendChat` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | Host chat lines; system text uses announcements. |
| `playSound(name, to, options)` | `playSound` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Official names; volume 0–2, pitch 0.5–2, `at {x,z}`; null/red/blue/id. |

---

# Group B — Complete Events API

All official room/player/league/gameplay events are wired through REP v1. Chat cancellation by returning `false` is not possible over the asynchronous event transport; original host handlers keep their return value.

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `onRoomLink(link, code)` | `roomLink` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerJoin(player)` | `playerJoin` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `onPlayerLeave(player, reason)` | `playerLeave` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Reason optional when the host omits it. |
| `onPlayerKicked(player, reason, ban, byPlayer)` | `playerKicked` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerChat(player, text, {scope,to})` | `playerChat` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Typed scopes; `return false` cancellation not possible over async REP. |
| `onPlayerTeamChange(player, byPlayer)` | `playerTeamChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerAdminChange(player, byPlayer)` | `playerAdminChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerAfkChange(player, afk, by)` | `playerAfkChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `self\|idle\|back\|script`. |
| `onTeamsLockChange(locked, byPlayer)` | `teamsLockChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onLeagueChange(on, byPlayer)` | `leagueChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onLeagueMatchStart(code)` | `leagueMatchStart` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onMatchPublished(code, report)` | `matchPublished` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Report passed through. |
| `onGameStart(byPlayer)` | `gameStart` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `onGameStop(byPlayer)` | `gameStop` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `onGamePause(byPlayer)` | `gamePause` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onGameUnpause(byPlayer)` | `gameUnpause` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onStadiumChange(name, byPlayer)` | `stadiumChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onKickRateLimitSet(min, rate, burst, byPlayer)` | `kickRateLimitSet` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onTeamGoal(team, scorer, assist, ownGoal, where)` | `teamGoal` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `where` includes ball/script. |
| `onPlayerBallKick(player, ball)` | `playerBallKick` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerBallTouch(player, ball)` | `playerBallTouch` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onTeamVictory({winner,red,blue})` | `teamVictory` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPositionsReset()` | `positionsReset` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onGameTick(tick)` | `gameTick` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 120 Hz; transport backpressure still pending. |
| `onPlayerEnergyPad(player, {pad,amount})` | `playerEnergyPad` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onTimer(id)` | `timer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onBallArea(ball, area, inside, at)` | `ballArea` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerArea(player, area, inside, at)` | `playerArea` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerButton(player, button, down, held)` | `playerButton` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerInput(player, prevInput)` | `playerInput` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerActivity(player)` | `playerActivity` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerContact(a, b, {speed})` | `playerContact` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerSuspensionEnd(player, back)` | `playerSuspensionEnd` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `onPlayerWallJump(player)` | `playerWallJump` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

High-frequency event transport: PARTIAL (events flow end-to-end; queue limits,
drop metrics, differentiated channels and Engine-side tick mode are pending).

---

# Group C — Field & Physics API

## C.1 Discs, physics, flags

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `getDiscCount()` | `getDiscCount` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getDiscProperties(index)` | `getDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setDiscProperties(index, props)` | `setDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` restores. |
| `getPlayerDiscProperties(id)` | `getPlayerDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setPlayerDiscProperties(id, props)` | `setPlayerDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` restores. |
| `getBallProperties(id?)` | `getBallProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | No id = first ball. |
| `setBallProperties(props, id?)` | `setBallProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | No id = first ball. |
| `setTeamColors(team, angle, textColor, colors)` | `setTeamColors` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 1–3 bands. |
| `CollisionFlags` | `CollisionFlags` | IMPLEMENTED | N/A | N/A | N/A | N/A | Unit/contract | U, C | `c0`–`c3` = 256/512/1024/2048. |
| `InputFlags` | `InputFlags` | IMPLEMENTED | N/A | N/A | N/A | N/A | Unit/contract | U, C | Bitwise composition. |

## C.2 Field, objects, scoreboards, looks, rules

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `getGoals()` | `getGoals` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getZones()` | `getZones` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setObject(id, object)` | `setObject` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 5 shapes, 64 max, light pass-through. |
| `removeObject(id)` | `removeObject` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `clearObjects()` | `clearObjects` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getObjects()` | `getObjects` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setScoreboard(entries)` | `setScoreboard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` restores. |
| `getScoreboard()` | `getScoreboard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Raw host value. |
| `setMobileScoreboard(board, id?)` | `setMobileScoreboard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setScoreboardPopup(lines)` | `setScoreboardPopup` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 16×80. |
| `setRoomNotice(notice)` | `setRoomNotice` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setGoalMessages(enabled)` | `setGoalMessages` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setPlayerSpawn(id, point)` | `setPlayerSpawn` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setPlayerAvatar(id, avatar)` | `setPlayerAvatar` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setPlayerColor(id, color)` | `setPlayerColor` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setPlayerLook(id, look)` | `setPlayerLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `getPlayerLook(id)` | `getPlayerLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setTeamLook(team, look)` | `setTeamLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `getTeamLook(team)` | `getTeamLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setThreeMen(value)` | `setThreeMen` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `true/false/null`. |
| `getThreeMen()` | `getThreeMen` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setKickoffTouch(value)` | `setKickoffTouch` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `seconds/true/false/null`. |
| `getKickoffTouch()` | `getKickoffTouch` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setNoWaller(value)` | `setNoWaller` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getNoWaller()` | `getNoWaller` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setEnergyRules(rules)` | `setEnergyRules` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `false/null`. |
| `getEnergyRules()` | `getEnergyRules` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getPlayerEnergy(id)` | `getPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | See A.4. |
| `setPlayerEnergy(id, points)` | `setPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | See A.4. |
| `setGoalColor(goal, color)` | `setGoalColor` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setGoalTeam(goal, team)` | `setGoalTeam` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setPlayerCard(id, lines)` | `setPlayerCard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setPlayerAfkPaused(id, paused)` | `setPlayerAfkPaused` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | See A.4. |
| `scoreGoal(team, scorerId?)` | `scoreGoal` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `where.script`. |

---

# Group D — Advanced Gameplay API

## D.1 Multi-ball

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `getBalls()` | `getBalls()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | |
| `getBallProperties(id?)` | `getBallProperties(id?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | No id = first. |
| `getBallPosition(id?)` | `getBallPosition()` / `getBallPosition(ballId)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C, CH | No id returns the first ball's `Vec3`; an id selects another ball and still returns its `Vec3`, or `null`. |
| `setBall(id, props)` | `setBall(id, props)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setBallProperties(props, id?)` | `setBallProperties(props, id?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Includes `hold`/`push`. |
| `removeBall(id)` | `removeBall(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `clearBalls()` | `clearBalls()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

## D.2 Timers

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `setTimer(id, seconds, options)` | `setTimer(id, seconds, options?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Game tick based. |
| `clearTimer(id)` | `clearTimer(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `clearTimers()` | `clearTimers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getTimers()` | `getTimers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

## D.3 HUD

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `setHud(id, widget)` | `setHud(id, widget)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 32 max; SVG path icons. |
| `clearHud()` | `clearHud()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getHud()` | `getHud()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

## D.4 Areas & points

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `getAreas()` | `getAreas()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getPoints()` | `getPoints()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `isInArea(area, point)` | `isInArea(area, point)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

## D.5 Barriers & markers

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `setBarrier(id, barrier)` | `setBarrier(id, barrier)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 16 max. |
| `clearBarriers()` | `clearBarriers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getBarriers()` | `getBarriers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setMarker(id, marker)` | `setMarker(id, marker)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 16 max. |
| `clearMarkers()` | `clearMarkers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getMarkers()` | `getMarkers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

## D.6 Player effects

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `setPlayerEffect(id, name, effect)` | `setPlayerEffect(id, name, effect)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | 4 per player. |
| `getPlayerEffects(id)` | `getPlayerEffects(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

## D.7 Lighting

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `getLights()` | `getLights()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getGlobalLight()` | `getGlobalLight()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setLight(ids, props, seconds?)` | `setLight(ids, props, seconds?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `'*'` support. |
| `setGlobalLight(props, seconds?)` | `setGlobalLight(props, seconds?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `resetLights(seconds?)` | `resetLights(seconds?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

## D.8 Bots

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `addBot(team, opts?)` | `addBot(team, opts?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `removeBot(id)` | `removeBot(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `setBotTarget(id, point)` | `setBotTarget(id, point)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setBotAim(id, point)` | `setBotAim(id, point)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `setBotHints(hints)` | `setBotHints(hints)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `null` clears. |
| `getBotHints()` | `getBotHints()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |

---
# Group E — Replays & Scripted Maps

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `startRecording()` | `startRecording()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Host-dependent in legacy Node. |
| `stopRecording()` | `stopRecording()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Async `Uint8Array`; 16 MB cap; binary REP frame. |
| `saveReplay(bytes, name)` | `saveReplay(bytes, name)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Official browser download semantics; binary REP upload. |
| `setMapScripts(on)` | `setMapScripts(on)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | |
| `getMapScript()` | `getMapScript()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `MapScriptStatus`; `null` when unavailable. |

Binary REP transfer for replays: IMPLEMENTED. Dedicated binary frames carry a
transfer id, size and SHA-256 metadata, enforce the official 16 MB limit, and
support request timeouts, `AbortSignal` cancellation and per-request cleanup.
Base64 is only used inside the Chromium page boundary.

---

# Group F — Compatibility & Integrations

## F.1 Legacy HaxBall calls

These are the same operations listed in A/C, with legacy HaxBall aliases
accepted at the public SDK and REP validation boundaries.

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Numeric teams `0/1/2` | `setPlayerTeam(id, 0\|1\|2)`, `setTeamColors(1\|2, …)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | `0=spec`, `1=red`, `2=blue`; `setTeamColors` maps `1/2`. |
| `CollisionFlags` / `InputFlags` | `CollisionFlags`, `InputFlags` | IMPLEMENTED | N/A | N/A | IMPLEMENTED | IMPLEMENTED | Unit/contract | U, C | Official bit values exported from the SDK. |
| Unit conversions | — | NOT_APPLICABLE | NOT_APPLICABLE | NOT_APPLICABLE | host ✓ | NOT_APPLICABLE | Unit/contract | — | Host uses metres/seconds; no duplicate conversion. |
| Legacy physical names | `bCoeff`, `invMass`, `xgravity`, `zgravity`, `cGroup`, `cMask`, `color`, `hidden` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | Unit/contract | U, C | Accepted by `setDiscProperties` and player disc properties; balls expose `cGroup`/`cMask`. |

## F.2 HTTP integrations

| API oficial | API SDK | SDK | REP | Engine | Chromium adapter | Node adapter | Unit/contract | Evidencia | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| `GET /api/league/matches/:code` | `RosikBallLeagueClient.getMatch(code)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | Unit/contract | U | Separate HTTP client; not REP; validates final/live/stopped records. |
| `GET /api/league/matches?room=&limit=` | `RosikBallLeagueClient.getMatches({ room, limit })` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | Unit/contract | U | Newest first; room code only, never match codes. |
| `GET /api/league/live?room=` | `RosikBallLeagueClient.getLive(room)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | Unit/contract | U | Handles `live`, `finished`, `stopped` and `live: null`. |
| `GET /api/players/:nickname` | `RosikBallPlayerClient.getProfile(nickname)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | Unit/contract | U | Public profile; no authentication required. |
| `GET /api/players?q=` | `RosikBallPlayerClient.search(query)` / `searchPlayers(query)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | Unit/contract | U | Public search; no authentication required. |

Per Section 23/31, HTTP clients remain separate from the Engine and REP. Both
clients support `baseUrl`, timeouts, `AbortSignal`, response validation and
typed `RosikBallHttpError` errors (`status`, `apiCode`). They never expose tokens
or assume authentication.

---

# Cross-cutting requirements

| Requirement | Status | Observaciones |
|---|---|---|
| Official `ActionResult` semantics (`true` queued / `false` not applied / throw on bad args) | PARTIAL | SDK returns boolean `queued`; errors mapped to typed SdkErrors. Preserved for existing actions. |
| REP generic typed request structure | IMPLEMENTED | Single `REQUEST` envelope with `method` + `params`; per-method schemas. |
| REP versioning & compatibility tests | IMPLEMENTED | Protocol name and version are rejected with `INVALID_MESSAGE` / `UNSUPPORTED_VERSION`; regression tests cover both. |
| REP binary transfer | IMPLEMENTED | Dedicated framed transfers for replays with SHA-256 and 16 MB cap. |
| REP backpressure / bounded queues | IMPLEMENTED + UNIT_VERIFIED | Critical events are queued in a bounded queue and never silently dropped; normal/high-frequency events follow an explicit drop policy; queue overflow closes with code 1013; sequence advances on every event attempt so gaps are observable; requests/responses bypass event backpressure. Evidence: `engine/tests/unit/websocket-connection.test.ts`. |
| Serialized, detached DTOs | IMPLEMENTED | All public results are plain cloned snapshots; host objects are never exposed. Consumers cannot mutate host state through a DTO. |
| Error translation per layer | IMPLEMENTED | REP codes, binary-transfer errors and HTTP failures map to typed SDK errors while preserving stable codes such as `repCode`, `apiCode` and `status`. |
| Public method validation before REP | PARTIAL | Local room config, binary size and player targets are checked before REP; value-level host schemas remain authoritative for actions. |
| Security: no password/token/auth/conn in logs | IMPLEMENTED | Logs contain lifecycle, method names and generic errors only; passwords, REP tokens, `auth` and `conn` are never logged. |
| Security: untrusted names as text, SVG path data only | IMPLEMENTED | Names are rendered/filtered as text; badge and HUD icons accept validated SVG path data and hex colors only. |
| Cleanup of listeners on room close | IMPLEMENTED | `Room.markClosed` + bridge detach. |
| Runtime parity (Chromium reference, Node explicit) | PARTIAL | Chromium is the reference runtime; Node uses `LegacyHostRoomPort` and is explicitly documented as experimental/partial rather than claiming full parity. |
| Node + Bun consumption of package | IMPLEMENTED | TypeScript, ESM, CJS, Node and Bun consumer examples verify package exports; live room creation still requires a real Node Engine and network access. |
| No npm publish / no commits / no push | COMPLIED (current) | Stage 8 work in progress. |

---

# Summary

- The matrix contains **226 capability rows**.
- Implementation at the first public layer: **225 `IMPLEMENTED`** and
  **1 `NOT_APPLICABLE`** (unit conversions are not a host scripting capability).
- Unit verification: **225/226** rows carry `U` evidence. The only exception is
  the `NOT_APPLICABLE` unit-conversion row.
- Contract verification: **220/226** rows carry `C` evidence. The five HTTP
  client rows are `U` only because they use mocked HTTP responses, not an
  official host contract; the unit-conversion row has no applicable contract.
- Chromium live verification: **23/226** rows carry `CH` evidence. These are the
  capabilities actually asserted against the official host, not the full Group
  A–F surface.
- Node live verification: **0/226** rows carry `ND` evidence. The experimental
  Node runtime remains `PARTIAL` for host-dependent operations.
- Therefore **203 rows have no live-host verification**. They remain
  implementation/unit/contract evidence only and are not parity claims.

- HTTP League and Player Profile integrations remain independent clients outside
  the Engine and REP; their evidence is unit tests with mocked responses.
- Group G audit is not `DONE` as a parity claim. It is `PARTIAL` until the
  unverified rows have real Chromium or documented Node evidence.

Do not mark a row `CHROMIUM_VERIFIED` or `NODE_VERIFIED` without an executed live
test. Do not convert `U, C` into a host parity claim.

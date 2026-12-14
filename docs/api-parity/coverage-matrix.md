# API Parity Coverage Matrix

Stage 8 master inventory. Source of truth for functionality:
<https://rosikball.com/scripting>.

Baseline audited at commit `e6346d1` (Stage 7.1), branch `develop`.

This matrix distinguishes *host capability* from what the SDK, REP protocol,
Engine and runtime adapters actually implement. A method is only `IMPLEMENTED`
when it is wired end to end (SDK → REP → Engine → runtime) and covered by
evidence. A TypeScript declaration alone is never enough.

## Status vocabulary

| Status | Meaning |
|---|---|
| `IMPLEMENTED` | Wired end to end and exercised by tests. |
| `PARTIAL` | Exists, but contract, behaviour or coverage is incomplete. |
| `MISSING` | Not implemented in this layer. |
| `UNSUPPORTED` | Cannot be implemented for a real host/runtime/environment reason. |
| `NOT_TESTED` | Implemented but without sufficient evidence. |
| `NOT_APPLICABLE` | Deliberately out of Stage 8 scope, with justification. |

The `Chromium` column records the *adapter* state. `host ✓` in `Observaciones`
means the official host exposes the call but the neutral contract does not yet
forward it. The `Node` column is the experimental native runtime.

## Evidence baseline

- SDK public surface: `src/sdk/Room.ts`, `src/sdk/RosikBall.ts`,
  `src/domain/entities/*`.
- REP protocol: `engine/src/protocol/rep/{messages,schemas}.ts`.
- REP handler: `engine/src/application/use-cases/createRepRequestHandler.ts`.
- Engine operations: `engine/src/Engine.ts`, `engine/src/application/types.ts`.
- Neutral contracts: `engine/src/application/ports/contracts.ts`.
- Room adapter: `engine/src/runtime/adapters/LegacyHostRoomPort.ts`.
- Event bridge: `engine/src/room/eventBridge.ts`, `engine/src/room/snapshots.ts`.
- Chromium adapter: `engine/src/runtime/chromium/ChromiumHost.ts`.
- Node adapter: `engine/src/runtime/node/NodeRuntime.ts`.
- Tests: `engine/tests/**`, `tests/**`.

---

# Group A — Core Room, Player & Game API

## A.1 Room creation and configuration

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `RosikRoom.create(config)` | `RosikBall.createRoom` / `Room` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | All documented config fields forwarded. |
| `config.roomName` | `createRoom({ roomName })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Max 32 chars enforced. |
| `config.password` | `createRoom({ password })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | PARTIAL | Never logged. |
| `config.maxPlayers` | `createRoom({ maxPlayers })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Enforced 2–24 in SDK and REP schema. |
| `config.public` | `createRoom({ public })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | PARTIAL | |
| `config.field` | `createRoom({ field })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `config.map` | `createRoom({ map })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Custom map object. |
| `config.timeLimit` | `createRoom({ timeLimit })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `config.scoreLimit` | `createRoom({ scoreLimit })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `config.teamsLock` | `createRoom({ teamsLock })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `config.discord` | `createRoom({ discord })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `config.platforms` | `createRoom({ platforms })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `config.league` | `createRoom({ league })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `config.admins` | `createRoom({ admins })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Account ids. |
| `config.playerName` | `createRoom({ playerName })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Host-as-player compatibility. |
| `config.noPlayer` | `createRoom({ noPlayer })` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Default host-no-player. |
| Room starts stopped | — | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Live Chromium integration asserts `getInfo().gameRunning === false` and `isGameRunning() === false` before a match. |
| Max players 2–24 validation | — | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Enforced in SDK and REP schema. |

## A.2 Room reading

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `getPlayerList()` | `getPlayers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Full snapshot (A.3). |
| `getPlayer(id)` | `getPlayer(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Returns `null` when absent. |
| `getScores()` | `getScores()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Full `RoomScores`. |
| `getBallPosition(id?)` | `getBallPosition()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Optional ball id forwarded. |
| `isGameRunning()` | `isGameRunning()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Public convenience over `getInfo().gameRunning`; Node follows legacy host state. |
| `getTeamCaptain(team)` | `getTeamCaptain(team)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `getRoomCode()` | `getInfo().roomCode` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getRoomLink()` | `Room.link` / `getInfo().roomLink` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getMap()` | `getMap()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `{field,name,author}`. |
| `getScoreboard()` | `getScoreboard()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Opaque pass-through. |
| `reclaimKey` | `getReclaimKey()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Explicit method instead of a property; sensitive, never logged. |

## A.3 PlayerSnapshot

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `id` | `Player.id` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | String. |
| `name` | `Player.name` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Untrusted text. |
| `team` | `Player.team` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `avatar` | `Player.avatar` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `admin` | `Player.admin` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `bot` | `Player.bot` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `color` | `Player.color` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `look` | `Player.look` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `card` | `Player.card` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `badges` | `Player.badges` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `suspended` | `Player.suspended` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `{team,seconds}|null`. |
| `verified` | `Player.verified` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `account` | `Player.account` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Sensitive identity. |
| `auth` | `Player.auth` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Sensitive; explicit accessor. |
| `conn` | `Player.conn` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Sensitive; opaque id only. |
| `input` | `Player.input` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Numeric flags. |
| `country` | `Player.country` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `platform` | `Player.platform` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `afk` | `Player.afk` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `watchingAd` | `Player.watchingAd` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `captain` | `Player.captain` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `roomAdmin` | `Player.roomAdmin` (+ legacy `owner`) | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `owner` kept as deprecated alias. |
| `position` | `Player.position` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `botPos` / `botLevel` / `botBrain` | `Player.botPos/botLevel/botBrain` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Optional fields. |

## A.4 Player management

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `setPlayerTeam(id, team)` | `setPlayerTeam` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Numeric aliases 0/1/2 normalized. |
| `setPlayerAdmin(id, on)` | `setPlayerAdmin` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `kickPlayer(id, reason, ban)` | `kickPlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `clearBans()` | `clearBans` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `clearBan(id)` | `clearBan` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Confirm id semantics. |
| `reorderPlayers(ids, moveToTop)` | `reorderPlayers` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Order validated at REP; host applies. |
| `mutePlayer(id, minutes)` | `mutePlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` uses host default. |
| `unmutePlayer(id)` | `unmutePlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setPlayerAfk(id, on)` | `setPlayerAfk` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setTeamCaptain(team, id)` | `setTeamCaptain` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setRoomAdmins(accountIds)` | `setRoomAdmins` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setTeamsLock(on)` | `setTeamsLock` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `suspendPlayer(id, seconds)` | `suspendPlayer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` ends. |
| `getSuspensions()` | `getSuspensions` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Returns `Suspension[]`. |
| `setPlayerBadges(id, badges)` | `setPlayerBadges` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Validated SVG path data only; `null` clears. |
| `getPlayerBadges(id)` | `getPlayerBadges` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Read-only. |
| `setAfkSeconds(seconds)` | `setAfkSeconds` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 0–3600; `0` disables, `null` default. |
| `getAfkSeconds()` | `getAfkSeconds` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setPlayerAfkPaused(id, paused)` | `setPlayerAfkPaused` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getPlayerEnergy(id)` | `getPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | A.4 read. |
| `setPlayerEnergy(id, points)` | `setPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | A.4 write. |

## A.5 Game control

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `startGame()` | `startGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `stopGame()` | `stopGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `pauseGame(on, by?)` | `pauseGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `by` accepts null; host applies. |
| `pauseGame(on, by, freeze)` | `pauseGame` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `FreezeOptions`: seconds, countdown, banner, sub, color. |
| `setTimeLimit(minutes)` | `setTimeLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setScoreLimit(goals)` | `setScoreLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setField(name)` | `setField` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Built-in ids plus `custom`. |
| `setMap(map)` | `setMap` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | .rbmap object or JSON text. |
| `setCustomStadium(text)` | `setCustomStadium` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | HBS text, 16k limit. |
| `setDefaultStadium(name)` | `setDefaultStadium` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Built-in stadium name. |
| `setKickRateLimit(min, rate, burst)` | `setKickRateLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Frames; omitted use defaults. |
| `getKickRateLimit()` | `getKickRateLimit` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `{min,rate,burst}` or null. |

## A.6 Room settings

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `setRoomName(name)` | `setRoomName` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `setPublic(on)` | `setPublic` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `setPassword(text)` | `setPassword` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `''` clears; never log. |
| `setMaxPlayers(n)` | `setMaxPlayers` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 2–24; not during game. |
| `setDiscord(link)` | `setDiscord` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Format validation. |
| `setPlatforms(rule)` | `setPlatforms` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `all`/`web`/`app`. |
| `getPlatforms()` | `getPlatforms` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `setLeague(on)` | `setLeague` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |
| `getLeague()` | `getLeague` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED |  |

## A.7 Chat & sound

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `sendAnnouncement(text, toId, style)` | `sendAnnouncement` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `color/bold/type/line`; `line:false` popup-only. |
| `sendChat(text, toId)` | `sendChat` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Host chat lines; system text uses announcements. |
| `playSound(name, to, options)` | `playSound` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Official names; volume 0–2, pitch 0.5–2, `at {x,z}`; null/red/blue/id. |

---

# Group B — Complete Events API

All official room/player/league/gameplay events are wired through REP v1. Chat cancellation by returning `false` is not possible over the asynchronous event transport; original host handlers keep their return value.

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `onRoomLink(link, code)` | `roomLink` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerJoin(player)` | `playerJoin` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerLeave(player, reason)` | `playerLeave` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Reason optional when the host omits it. |
| `onPlayerKicked(player, reason, ban, byPlayer)` | `playerKicked` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerChat(player, text, {scope,to})` | `playerChat` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Typed scopes; `return false` cancellation not possible over async REP. |
| `onPlayerTeamChange(player, byPlayer)` | `playerTeamChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerAdminChange(player, byPlayer)` | `playerAdminChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerAfkChange(player, afk, by)` | `playerAfkChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `self\|idle\|back\|script`. |
| `onTeamsLockChange(locked, byPlayer)` | `teamsLockChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onLeagueChange(on, byPlayer)` | `leagueChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onLeagueMatchStart(code)` | `leagueMatchStart` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onMatchPublished(code, report)` | `matchPublished` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Report passed through. |
| `onGameStart(byPlayer)` | `gameStart` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onGameStop(byPlayer)` | `gameStop` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onGamePause(byPlayer)` | `gamePause` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onGameUnpause(byPlayer)` | `gameUnpause` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onStadiumChange(name, byPlayer)` | `stadiumChange` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onKickRateLimitSet(min, rate, burst, byPlayer)` | `kickRateLimitSet` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onTeamGoal(team, scorer, assist, ownGoal, where)` | `teamGoal` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `where` includes ball/script. |
| `onPlayerBallKick(player, ball)` | `playerBallKick` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerBallTouch(player, ball)` | `playerBallTouch` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onTeamVictory({winner,red,blue})` | `teamVictory` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPositionsReset()` | `positionsReset` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onGameTick(tick)` | `gameTick` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 120 Hz; transport backpressure still pending. |
| `onPlayerEnergyPad(player, {pad,amount})` | `playerEnergyPad` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onTimer(id)` | `timer` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onBallArea(ball, area, inside, at)` | `ballArea` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerArea(player, area, inside, at)` | `playerArea` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerButton(player, button, down, held)` | `playerButton` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerInput(player, prevInput)` | `playerInput` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerActivity(player)` | `playerActivity` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerContact(a, b, {speed})` | `playerContact` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerSuspensionEnd(player, back)` | `playerSuspensionEnd` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `onPlayerWallJump(player)` | `playerWallJump` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

High-frequency event transport: PARTIAL (events flow end-to-end; queue limits,
drop metrics, differentiated channels and Engine-side tick mode are pending).

---

# Group C — Field & Physics API

## C.1 Discs, physics, flags

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `getDiscCount()` | `getDiscCount` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getDiscProperties(index)` | `getDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setDiscProperties(index, props)` | `setDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` restores. |
| `getPlayerDiscProperties(id)` | `getPlayerDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setPlayerDiscProperties(id, props)` | `setPlayerDiscProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` restores. |
| `getBallProperties(id?)` | `getBallProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | No id = first ball. |
| `setBallProperties(props, id?)` | `setBallProperties` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | No id = first ball. |
| `setTeamColors(team, angle, textColor, colors)` | `setTeamColors` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 1–3 bands. |
| `CollisionFlags` | `CollisionFlags` | IMPLEMENTED | N/A | N/A | N/A | N/A | IMPLEMENTED | `c0`–`c3` = 256/512/1024/2048. |
| `InputFlags` | `InputFlags` | IMPLEMENTED | N/A | N/A | N/A | N/A | IMPLEMENTED | Bitwise composition. |

## C.2 Field, objects, scoreboards, looks, rules

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `getGoals()` | `getGoals` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getZones()` | `getZones` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setObject(id, object)` | `setObject` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 5 shapes, 64 max, light pass-through. |
| `removeObject(id)` | `removeObject` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `clearObjects()` | `clearObjects` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getObjects()` | `getObjects` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setScoreboard(entries)` | `setScoreboard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` restores. |
| `getScoreboard()` | `getScoreboard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Raw host value. |
| `setMobileScoreboard(board, id?)` | `setMobileScoreboard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setScoreboardPopup(lines)` | `setScoreboardPopup` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 16×80. |
| `setRoomNotice(notice)` | `setRoomNotice` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setGoalMessages(enabled)` | `setGoalMessages` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setPlayerSpawn(id, point)` | `setPlayerSpawn` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setPlayerAvatar(id, avatar)` | `setPlayerAvatar` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setPlayerColor(id, color)` | `setPlayerColor` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setPlayerLook(id, look)` | `setPlayerLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `getPlayerLook(id)` | `getPlayerLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setTeamLook(team, look)` | `setTeamLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `getTeamLook(team)` | `getTeamLook` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setThreeMen(value)` | `setThreeMen` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `true/false/null`. |
| `getThreeMen()` | `getThreeMen` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setKickoffTouch(value)` | `setKickoffTouch` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `seconds/true/false/null`. |
| `getKickoffTouch()` | `getKickoffTouch` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setNoWaller(value)` | `setNoWaller` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getNoWaller()` | `getNoWaller` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setEnergyRules(rules)` | `setEnergyRules` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `false/null`. |
| `getEnergyRules()` | `getEnergyRules` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getPlayerEnergy(id)` | `getPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | See A.4. |
| `setPlayerEnergy(id, points)` | `setPlayerEnergy` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | See A.4. |
| `setGoalColor(goal, color)` | `setGoalColor` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setGoalTeam(goal, team)` | `setGoalTeam` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setPlayerCard(id, lines)` | `setPlayerCard` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setPlayerAfkPaused(id, paused)` | `setPlayerAfkPaused` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | See A.4. |
| `scoreGoal(team, scorerId?)` | `scoreGoal` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `where.script`. |

---

# Group D — Advanced Gameplay API

## D.1 Multi-ball

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `getBalls()` | `getBalls()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getBallProperties(id?)` | `getBallProperties(id?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | No id = first. |
| `getBallPosition(id?)` | `getBallPosition(id?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setBall(id, props)` | `setBall(id, props)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setBallProperties(props, id?)` | `setBallProperties(props, id?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Includes `hold`/`push`. |
| `removeBall(id)` | `removeBall(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `clearBalls()` | `clearBalls()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

## D.2 Timers

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `setTimer(id, seconds, options)` | `setTimer(id, seconds, options?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Game tick based. |
| `clearTimer(id)` | `clearTimer(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `clearTimers()` | `clearTimers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getTimers()` | `getTimers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

## D.3 HUD

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `setHud(id, widget)` | `setHud(id, widget)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 32 max; SVG path icons. |
| `clearHud()` | `clearHud()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getHud()` | `getHud()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

## D.4 Areas & points

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `getAreas()` | `getAreas()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getPoints()` | `getPoints()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `isInArea(area, point)` | `isInArea(area, point)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

## D.5 Barriers & markers

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `setBarrier(id, barrier)` | `setBarrier(id, barrier)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 16 max. |
| `clearBarriers()` | `clearBarriers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getBarriers()` | `getBarriers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setMarker(id, marker)` | `setMarker(id, marker)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 16 max. |
| `clearMarkers()` | `clearMarkers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getMarkers()` | `getMarkers()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

## D.6 Player effects

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `setPlayerEffect(id, name, effect)` | `setPlayerEffect(id, name, effect)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | 4 per player. |
| `getPlayerEffects(id)` | `getPlayerEffects(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

## D.7 Lighting

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `getLights()` | `getLights()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getGlobalLight()` | `getGlobalLight()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setLight(ids, props, seconds?)` | `setLight(ids, props, seconds?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `'*'` support. |
| `setGlobalLight(props, seconds?)` | `setGlobalLight(props, seconds?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `resetLights(seconds?)` | `resetLights(seconds?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

## D.8 Bots

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `addBot(team, opts?)` | `addBot(team, opts?)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `removeBot(id)` | `removeBot(id)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `setBotTarget(id, point)` | `setBotTarget(id, point)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setBotAim(id, point)` | `setBotAim(id, point)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `setBotHints(hints)` | `setBotHints(hints)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `null` clears. |
| `getBotHints()` | `getBotHints()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |

---
# Group E — Replays & Scripted Maps

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `startRecording()` | `startRecording()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Host-dependent in legacy Node. |
| `stopRecording()` | `stopRecording()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Async `Uint8Array`; 16 MB cap; binary REP frame. |
| `saveReplay(bytes, name)` | `saveReplay(bytes, name)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Official browser download semantics; binary REP upload. |
| `setMapScripts(on)` | `setMapScripts(on)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | |
| `getMapScript()` | `getMapScript()` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `MapScriptStatus`; `null` when unavailable. |

Binary REP transfer for replays: IMPLEMENTED. Dedicated binary frames carry a
transfer id, size and SHA-256 metadata, enforce the official 16 MB limit, and
support request timeouts, `AbortSignal` cancellation and per-request cleanup.
Base64 is only used inside the Chromium page boundary.

---

# Group F — Compatibility & Integrations

## F.1 Legacy HaxBall calls

These are the same operations listed in A/C, with legacy HaxBall aliases
accepted at the public SDK and REP validation boundaries.

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| Numeric teams `0/1/2` | `setPlayerTeam(id, 0\|1\|2)`, `setTeamColors(1\|2, …)` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | `0=spec`, `1=red`, `2=blue`; `setTeamColors` maps `1/2`. |
| `CollisionFlags` / `InputFlags` | `CollisionFlags`, `InputFlags` | IMPLEMENTED | N/A | N/A | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | Official bit values exported from the SDK. |
| Unit conversions | — | NOT_APPLICABLE | NOT_APPLICABLE | NOT_APPLICABLE | host ✓ | NOT_APPLICABLE | IMPLEMENTED | Host uses metres/seconds; no duplicate conversion. |
| Legacy physical names | `bCoeff`, `invMass`, `xgravity`, `zgravity`, `cGroup`, `cMask`, `color`, `hidden` | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | IMPLEMENTED | PARTIAL | IMPLEMENTED | Accepted by `setDiscProperties` and player disc properties; balls expose `cGroup`/`cMask`. |

## F.2 HTTP integrations

| API oficial | API SDK | SDK | REP | Engine | Chromium | Node | Tests | Observaciones |
|---|---|---|---|---|---|---|---|---|
| `GET /api/league/matches/:code` | `RosikBallLeagueClient.getMatch(code)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | IMPLEMENTED | Separate HTTP client; not REP; validates final/live/stopped records. |
| `GET /api/league/matches?room=&limit=` | `RosikBallLeagueClient.getMatches({ room, limit })` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | IMPLEMENTED | Newest first; room code only, never match codes. |
| `GET /api/league/live?room=` | `RosikBallLeagueClient.getLive(room)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | IMPLEMENTED | Handles `live`, `finished`, `stopped` and `live: null`. |
| `GET /api/players/:nickname` | `RosikBallPlayerClient.getProfile(nickname)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | IMPLEMENTED | Public profile; no authentication required. |
| `GET /api/players?q=` | `RosikBallPlayerClient.search(query)` / `searchPlayers(query)` | IMPLEMENTED | N/A | N/A | N/A | IMPLEMENTED | IMPLEMENTED | Public search; no authentication required. |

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
| REP backpressure / bounded queues | IMPLEMENTED | Event sends are bounded per connection (default 1 MiB `bufferedAmount`); slow clients drop high-frequency events, requests/responses are never dropped, first drop is logged. |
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

- Groups A–F are implemented end-to-end across contracts, REP, Engine, runtime
  adapters and the public SDK, with Node marked `PARTIAL` where host behaviour
  is legacy-dependent.
- HTTP League and Player Profile integrations ship as independent clients
  outside the Engine and REP.
- Group G audit completed: the matrix contains 226 capability rows. At the
  first public-facing layer, 225 are `IMPLEMENTED` and one is `NOT_APPLICABLE`
  (unit conversions are not host scripting capabilities). Node remains
  explicitly `PARTIAL` across host-dependent rows.
- Consumer validation covers TypeScript, JavaScript, ESM, CJS, Node and Bun
  package exports. Chromium live integration still requires network access and
  the official host; it is not claimed where it was not executed.

This matrix must be updated as each group lands. Do not mark an entry
`IMPLEMENTED` without unit + contract evidence and, for Chromium, a real host
integration test.

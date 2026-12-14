# Field, Balls and Physics

These APIs read or mutate neutral snapshots. Live host physics objects are never
returned.

## Discs and physics

| Method | Parameters | Result |
| --- | --- | --- |
| `getDiscCount()` | None. | Number of discs. |
| `getDiscProperties(index)` | Disc index. | `DiscSnapshot \| null`. |
| `setDiscProperties(index, props)` | Index; `DiscProperties`. | Queued boolean. |
| `getPlayerDiscProperties(id)` | Player id. | `DiscSnapshot \| null`. |
| `setPlayerDiscProperties(id, props)` | Player id; `DiscProperties`. | Queued boolean. |

`DiscProperties` accepts `x`, `y`, `z`, `xspeed`, `yspeed`, `zspeed`, `radius`,
`bounce`, `mass`, `damping`, `gravity`, `color`, `hidden` and the legacy aliases
`bCoeff`, `invMass`, `xgravity`, `zgravity`, `cGroup`, `cMask`. Values are
validated by the REP schema before reaching the host.

```ts
await room.setDiscProperties(0, { x: 0, y: 0, radius: 0.3, bounce: 0.4 });
await room.setPlayerDiscProperties("p1", { xspeed: 0, yspeed: 0 });
```

## Balls

| Method | Parameters | Result |
| --- | --- | --- |
| `getBalls()` | None. | `BallSnapshot[]` including spawn, pattern, texture, last touch. |
| `getBallProperties(ballId?)` | Optional ball id; first ball when omitted. | `BallSnapshot \| null`. |
| `getBallPosition()` | None. | First ball position as `Vec3` or `null`. |
| `getBallPosition(ballId)` | Ball id. | That ball's position as `Vec3`, or `null` when absent. |
| `setBall(ballId, props)` | Ball id; `BallProperties`. | Creates/updates the ball. |
| `setBallProperties(ballId, props)` | Ball id; `BallProperties`. | Queued boolean. |
| `removeBall(ballId)` | Ball id. | Removes one ball. |
| `clearBalls()` | None. | Removes all custom balls. |

`BallProperties` covers position, velocity, `radius`, `mass`, `damping`,
`bounce`, `playerBounce`, `maxSpeed`, `gravity`, `kick`, `curve`, `lob`,
`pattern`, `texture`, `color`, `color2`, `hold`, `holdFor`, `push`, `pushFade`,
`cGroup` and `cMask`. Pattern, texture and color values are validated; `hold`
and `push` are optional features exposed by the host.

```ts
await room.setBall("extra", { x: 0, y: 0, radius: 0.15, pattern: "stripes" });
const balls = await room.getBalls();
await room.removeBall("extra");
```

## Field, stadium, goals and objects

| Method | Parameters |
| --- | --- |
| `setField(field)` | Official field identifier. |
| `setMap(map)` | Custom map value. |
| `setCustomStadium(text)` | HaxBall `.hbs` stadium text. |
| `setDefaultStadium(name)` | Official stadium name. |
| `getGoals()` | Returns `RoomGoal[]`. |
| `getZones()` | Returns `RoomZone[]`. |
| `getObjects()` | Returns the current `RoomObjects` map. |
| `setObject(id, definition)` | Object id and shape/position/physics definition. |
| `removeObject(id)` | Removes one object. |
| `clearObjects()` | Removes all custom objects. |
| `setGoalMessages(enabled)` | Enables or disables goal celebration messages. |
| `setGoalColor(goal, color)` | Goal index and color. |
| `setGoalTeam(goal, team)` | Goal index and owning team. |
| `scoreGoal(team)` | Forces a goal for `red` or `blue`. |

Object shapes are `box`, `cylinder`, `sphere`, `ring` and `net`; `stops` is
`all`, `ball`, `players` or `none`. Object colors and opacity are validated.
`CollisionFlags` and `InputFlags` constants are exported for official integer
flag values.

## Players, looks and scoring surfaces

| Method | Parameters |
| --- | --- |
| `setPlayerSpawn(id, point)` | Player spawn position. |
| `setPlayerAvatar(id, url)` | Avatar URL. |
| `setPlayerColor(id, color)` | Color value. |
| `setPlayerLook(id, look)` | `PlayerLook`. |
| `setTeamLook(team, look)` | Team and `PlayerLook`. |
| `setTeamColors(team, angle, color, colors?)` | Team `red`/`blue` or legacy `1`/`2`. |
| `setPlayerCard(id, card)` | Card value. |
| `setThreeMen(on)` | Three-men rule toggle. |
| `setKickoffTouch(mode)` | Kickoff-touch mode. |
| `setNoWaller(mode)` | No-waller mode. |
| `setEnergyRules(rules)` | `EnergyRules`: label, max, start, drain, regen, color and effect multipliers. |
| `getPlayerLook(id)` | Look or `null`. |
| `getTeamLook(team)` | Team look or `null`. |
| `getThreeMen()` | Current three-men state. |
| `getKickoffTouch()` | Current kickoff-touch state. |
| `getNoWaller()` | Current no-waller state. |
| `getEnergyRules()` | Current energy rules. |
| `setScoreboard(entries)` | Main scoreboard entries. |
| `setMobileScoreboard(board, playerId?)` | `"score"`, `null` or entries; optional player target. |
| `setScoreboardPopup(entries)` | Popup lines with text/color/bold. |
| `setRoomNotice(notice)` | `{ text, sub?, color?, seconds? }`. |

All setters return `Promise<boolean>` using official queued semantics. Invalid
values reject with `EngineRequestError`; missing players reject with
`PlayerNotFoundError`.

## Runtime compatibility

Chromium is the reference implementation for every method above. Node forwards
the same neutral contract through the legacy host adapter where the host
supports it; unsupported host calls surface as `UnsupportedOperationError` and
are never simulated.

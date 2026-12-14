# Events

Subscribe with `room.on(event, listener)`. It returns an unsubscribe function;
`room.off(event, listener)` also removes a listener. Listener exceptions are
isolated, and `room.close()` removes every listener.

```ts
const unsubscribe = room.on("playerJoin", (player) => {
  console.log(`${player.name} joined`);
});

unsubscribe();
```

## Official event surface

| Event | Payload |
| --- | --- |
| `roomLink` | `{ link, code }` |
| `playerJoin` | `Player` |
| `playerLeave` | `{ player, reason? }` |
| `playerKicked` | `{ player, reason?, ban, byPlayer }` |
| `playerChat` | `{ player, text, scope, to }` |
| `playerTeamChange` | `{ player, byPlayer }` |
| `playerAdminChange` | `{ player, byPlayer }` |
| `playerAfkChange` | `{ player, afk, by }` |
| `teamsLockChange` | `{ locked, byPlayer }` |
| `leagueChange` | `{ on, byPlayer }` |
| `leagueMatchStart` | `{ code }` |
| `matchPublished` | `{ code, report }` |
| `gameStart`, `gameStop`, `gamePause`, `gameUnpause` | `{ player }` |
| `stadiumChange` | `{ name, byPlayer }` |
| `kickRateLimitSet` | `{ min, rate, burst, byPlayer }` |
| `teamGoal` | `{ team, scorer, assist, ownGoal, where }` |
| `playerBallKick`, `playerBallTouch` | `{ player, ball }` |
| `teamVictory` | `{ winner, red, blue }` |
| `positionsReset` | `{}` |
| `gameTick` | `{ tick }` |
| `playerEnergyPad` | `{ player, pad, amount }` |
| `timer` | `{ id }` |
| `ballArea`, `playerArea` | `{ ball\|player, area, inside, at }` |
| `playerButton` | `{ player, button, down, held }` |
| `playerInput` | `{ player, prevInput }` |
| `playerActivity` | `{ player }` |
| `playerContact` | `{ a, b, speed }` |
| `playerSuspensionEnd` | `{ player, back }` |
| `playerWallJump` | `{ player }` |

All payloads are neutral snapshots suitable for serialization. Host objects
are not exposed.

## Delivery and high-frequency events

REP events carry a monotonically increasing per-connection sequence number. The
sequence advances on every event attempt, so a gap means that at least one event
was dropped. Consumers should treat a gap as a signal to re-read authoritative
state.

`gameTick`, `playerInput`, `playerButton`, `playerActivity` and `playerContact`
are high-frequency. All other events except the critical set below are normal.
When an authenticated client does not drain its WebSocket queue and
`bufferedAmount` reaches 1 MiB, normal and high-frequency events are dropped
instead of blocking the Engine or growing an unbounded queue. No coalescing is
implemented in v1.

Critical state events are never silently dropped: `roomLink`, player
join/leave/kick/team/admin/AFK changes, teams lock, league changes, match
publication, game start/stop/pause/unpause, stadium change, goals, victory,
timers and suspension end. They are queued in a bounded FIFO (default 1 MiB /
1,024 events) and flushed in order as the socket drains. If the queue overflows,
the connection is closed with WebSocket code `1013`; the Engine logs
`event_backpressure_disconnect` without event contents or secrets.

Explicit request/response traffic is never dropped by event backpressure.
Reconnecting starts a new connection with a new sequence space and no inherited
queue. Delivery is at-most-once; there is no replay or exactly-once guarantee.
After saturation or reconnection, use reads such as `getPlayers()`,
`getScores()`, `getInfo()` and `getBalls()` to rebuild state.

## Restrictions

- `playerChat` is observational. The asynchronous REP channel cannot return
  `false` from a listener to cancel the official host message.
- No event guarantees at-least-once delivery. Do not use ticks as a reliable
  clock; use `getScores()` / `getInfo()` for authoritative state.
- A sequence gap is expected when the transport dropped an event under
  backpressure. It is not an ordering error.
- Node runtime event coverage inherits the legacy host limitations and is
  documented as `PARTIAL`.

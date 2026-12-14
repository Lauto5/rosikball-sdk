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

REP events carry a monotonically increasing per-connection sequence number.
`gameTick`, `playerInput`, `playerButton`, `playerActivity` and contact events
are high frequency. If an authenticated client does not drain its WebSocket
queue and `bufferedAmount` reaches 1 MiB, new events are dropped for that client
instead of blocking the Engine or growing an unbounded queue. The first drop is
logged as `event_backpressure`; explicit request/response traffic is never
dropped. Consumers should treat events as best-effort state notifications and
recover current state with reads after a slow period.

## Restrictions

- `playerChat` is observational. The asynchronous REP channel cannot return
  `false` from a listener to cancel the official host message.
- No event guarantees at-least-once delivery. Do not use ticks as a reliable
  clock; use `getScores()` / `getInfo()` for authoritative state.
- Node runtime event coverage inherits the legacy host limitations and is
  documented as `PARTIAL`.

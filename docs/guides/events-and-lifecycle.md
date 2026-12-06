# Events and lifecycle

## Subscribe to events

`Room.on(event, listener)` registers a typed listener and returns an unsubscribe function.

```ts
const offJoin = room.on("playerJoin", (player) => {
  console.log(player.name, player.id);
});

const offLeave = room.on("playerLeave", ({ player, reason }) => {
  console.log(player.name, reason);
});

room.on("playerTeamChange", ({ player, byPlayer }) => {
  console.log(player.name, "team changed by", byPlayer?.name ?? "system");
});

room.on("playerAdminChange", ({ player, byPlayer }) => {
  console.log(player.name, "admin changed by", byPlayer?.name ?? "system");
});

room.on("gameStart", ({ player }) => console.log("start", player?.name));
room.on("gameStop", ({ player }) => console.log("stop", player?.name));
room.on("gamePause", ({ player }) => console.log("pause", player?.name));
room.on("gameUnpause", ({ player }) => console.log("resume", player?.name));

// Later:
offJoin();
offLeave();
```

Supported events:

| Event | Payload |
| --- | --- |
| `playerJoin` | `Player` |
| `playerLeave` | `{ player: Player; reason?: string }` |
| `playerTeamChange` | `{ player: Player; byPlayer: Player \| null }` |
| `playerAdminChange` | `{ player: Player; byPlayer: Player \| null }` |
| `gameStart` | `{ player: Player \| null }` |
| `gameStop` | `{ player: Player \| null }` |
| `gamePause` | `{ player: Player \| null }` |
| `gameUnpause` | `{ player: Player \| null }` |

Listener exceptions are isolated from other listeners. Closing a room removes its listeners and internal subscriptions.

## State machine

The SDK lifecycle is:

```text
IDLE -> STARTING -> READY -> RUNNING -> STOPPING -> STOPPED
                              \-> FAILED
```

- `IDLE`: SDK constructed; Engine not started.
- `STARTING`: Engine and runtime are starting; host is initializing.
- `READY`: Engine is ready; no active room exists.
- `RUNNING`: one room is active.
- `STOPPING`: SDK is shutting down.
- `STOPPED`: SDK has been closed.
- `FAILED`: Engine exited unexpectedly or the REP connection failed.

The Engine is reused when a room is closed normally, so the same SDK instance can create another room. Only one room can be active at a time.

## Cleanup

Prefer one owner and one cleanup path:

```ts
const bot = new RosikBall();

try {
  const room = await bot.createRoom({ name: "Lifecycle example" });
  // Application work...
} finally {
  await bot.close();
}
```

`bot.close()` is idempotent. It closes the REP connection, requests graceful Engine shutdown and enforces a timeout before terminating the child if required. The Engine owns Chromium and closes the browser context/process during shutdown.

You can call `room.close()` to close only the room while retaining the Engine for another room. Then call `bot.close()` when the application is finished.

## Failure handling

Catch errors at application boundaries. All public errors extend `RosikBallError` and expose a stable `code`.

If the Engine exits or its REP connection disconnects unexpectedly, the SDK transitions to `FAILED`, marks the room closed and performs best-effort cleanup. Create a new `RosikBall` instance after closing a failed instance.

Do not assume that a room is healthy solely because its invite link exists. For operational monitoring, combine SDK lifecycle state, Engine logs, player events and actual client connectivity.

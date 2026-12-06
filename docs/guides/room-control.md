# Room control

A `Room` is the public handle for the single room owned by a `RosikBall` instance. All methods are asynchronous and communicate with the official host through the Engine.

## Query room state

```ts
const info = await room.getInfo();
console.log(info.roomCode, info.roomLink, info.gameRunning, info.playerCount);

const players = await room.getPlayers();
for (const player of players) {
  console.log(player.id, player.name, player.team, player.admin);
}
```

The SDK returns serializable snapshots, not live host objects. Call `getPlayers()` again or listen to events to obtain fresh state.

## Announcements and chat

```ts
await room.sendAnnouncement("Welcome!", null, {
  type: "success",
  bold: true,
  color: "#ffd166",
});

await room.sendAnnouncement("Please check your connection.", "player-id", {
  type: "warning",
  line: false,
});

await room.sendChat("Good game!");
await room.sendChat("A private host message", "player-id");
```

Announcement options:

| Option | Meaning |
| --- | --- |
| `color` | Optional color string (maximum 32 characters). |
| `bold` | Bold announcement text. |
| `type` | `info`, `success`, `warning` or `error`. |
| `line` | `false` requests popup-only behavior. |

Messages are limited to 1000 characters by the current SDK validation.

## Player administration

```ts
await room.setPlayerTeam("player-id", "red"); // "red" | "blue" | "spec"
await room.setPlayerAdmin("player-id", true);
await room.setPlayerAdmin("player-id", false);

await room.kickPlayer("player-id", "Please follow the rules");
await room.kickPlayer("player-id", "Repeated misconduct", true); // kick + ban

await room.clearBan("player-id");
```

Player IDs are strings. Team values are RosikBall's string values; do not pass HaxBall numeric team IDs.

Player-targeted operations verify that the player exists in the current player snapshot. Missing players reject with `PlayerNotFoundError`.

## Match controls

```ts
await room.startGame();
await room.pauseGame();
await room.pauseGame(false); // resume
await room.setTimeLimit(5);
await room.setScoreLimit(3);
await room.stopGame();
```

Important semantics:

- `startGame()` follows the official host's start/restart behavior. Calling it while a match is running may restart the match.
- `pauseGame(paused = true, by?)` pauses or resumes. It may return `false` when no transition is possible.
- Time and score limits accept integers from 0 to 99; zero means no limit.

## Queued operation semantics

The official host queues actions for application on a subsequent game tick.

- `true`: the host accepted and queued the action.
- `false`: the host declined it or there was no transition to perform.
- Rejected Promise: validation failed, the player was missing, the room was closed, or the host reported an error.

A resolved `true` is **not** confirmation that the visible room state has already changed. Query the state again or observe the corresponding event.

## Deferred capabilities

The official host exposes additional settings and features, but the SDK intentionally does not expose them yet. Examples include changing room name/password/publicity/max players after creation, maps and custom stadiums, bots, AFK/mute, badges, suspensions and sounds. Do not infer support from the underlying host API; consult the public API reference for the currently exposed surface.

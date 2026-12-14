# Bots

Bots are official host players. The SDK exposes management calls and returns
normal `Player` snapshots from `getPlayers()` / `getPlayer()`.

| Method | Parameters | Result |
| --- | --- | --- |
| `addBot(team, options?)` | `red` or `blue`; optional official bot options. | Queued boolean. |
| `removeBot(id)` | Bot player id. | Queued boolean. |
| `setBotTarget(id, point)` | Bot id and target point, or `null` to clear. | Queued boolean. |
| `setBotAim(id, point)` | Bot id and aim point, or `null` to clear. | Queued boolean. |
| `setBotHints(hints)` | Bot hints object, or `null` to clear. | Queued boolean. |
| `getBotHints()` | None. | Current hints snapshot. |

```ts
await room.addBot("red");
const bot = (await room.getPlayers()).find((player) => player.bot);
if (bot) {
  await room.setBotTarget(bot.id, { x: 0, y: 0 });
  await room.setBotAim(bot.id, { x: 10, y: 0 });
  await room.removeBot(bot.id);
}
```

A missing bot id rejects with `PlayerNotFoundError`. Invalid points or host
rejections reject with `EngineRequestError`; unavailable host operations reject
with `UnsupportedOperationError`. Bot behavior itself is owned by the official
host and is not reimplemented by the SDK.

Chromium is the reference runtime. Node support depends on the legacy host
adapter and is marked `PARTIAL` where that adapter cannot guarantee the same
behavior.

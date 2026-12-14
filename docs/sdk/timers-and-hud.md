# Timers and HUD

Timers and HUD widgets are detached snapshots. Changes are queued on the
official host.

## Timers

| Method | Parameters | Result |
| --- | --- | --- |
| `setTimer(timerId, seconds, options?)` | Timer id; seconds; optional `{ repeat?, paused? }`. | Queued boolean. |
| `clearTimer(timerId)` | Timer id. | Queued boolean. |
| `clearTimers()` | None. | Clears every timer. |
| `getTimers()` | None. | `GameTimerSnapshot[]` with `{ id, seconds }`. |

```ts
await room.setTimer("warmup", 30, { repeat: false });
await room.clearTimer("warmup");
```

## HUD

| Method | Parameters | Result |
| --- | --- | --- |
| `setHud(id, widget)` | Widget id and definition. | Queued boolean. |
| `clearHud()` | None. | Clears all widgets. |
| `getHud()` | None. | Current `HudSnapshot[]`. |

Widgets support:
- `type`: text, timer, bar, dots or an official widget type exposed by types.
- `at`: `top`, `top-left`, `top-right`, `left`, `center`, etc.
- `attach`, `to`, `text`, `value`, `count`, `time`.
- `color`, `bold`, `size`, `title`.
- `icon`: `{ view: [x, y, w, h], paths }` with 1–4 SVG path entries.

```ts
await room.setHud("score", { type: "text", at: "top", text: "0 - 0" });
await room.setHud("clock", { type: "timer", at: "top-right", time: { seconds: 300 } });
await room.setHud("logo", {
  type: "text",
  at: "top-left",
  icon: { view: [0, 0, 24, 24], paths: ["M2 2h20v20H2z"] },
});
```

HUD icons accept **SVG path data only** and valid hex colors; arbitrary HTML or
markup is rejected. At most 32 widgets are visible, and limits are enforced by
the REP schema. Errors: `EngineRequestError` for validation/host rejection,
`RoomClosedError` after close, `UnsupportedOperationError` for unavailable host
calls.

Chromium is the reference runtime. Node support inherits legacy host behavior
and is `PARTIAL` where event/widget behavior is host-dependent.

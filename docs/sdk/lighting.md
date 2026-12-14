# Lighting

Lighting calls expose the official light snapshots and mutation API.

| Method | Parameters | Result |
| --- | --- | --- |
| `getLights()` | None. | `LightSnapshot[]`. |
| `getGlobalLight()` | None. | `GlobalLightSnapshot \| null`. |
| `setLight(ids, props, seconds?)` | Light id or array of ids (including `"*"`); `LightProps`; optional transition seconds. | Queued boolean. |
| `setGlobalLight(props, seconds?)` | `GlobalLightProps`; optional transition seconds. | Queued boolean. |
| `resetLights(seconds?)` | Optional transition seconds. | Resets lights and global light. |

```ts
await room.setLight("*", { color: "#ffd166", intensity: 1.2 }, 0.5);
await room.setGlobalLight({ color: "#101820", intensity: 0.4 }, 1);
await room.resetLights();
```

`LightProps` and `GlobalLightProps` values are validated by the REP schema
before reaching the host. A missing light id or a host rejection rejects with
`EngineRequestError`; closing the room first rejects with `RoomClosedError`.
Unavailable host operations surface as `UnsupportedOperationError` and are not
simulated.

Chromium is the reference runtime. Node forwards lighting through the legacy
host adapter where available; its status is `PARTIAL` for host-dependent
lighting behavior.

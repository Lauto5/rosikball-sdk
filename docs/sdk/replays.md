# Replays

Replay transfer uses a dedicated binary REP frame, not base64 or a JSON field.
The SDK exposes browser-compatible recording semantics while keeping the bytes
available to Node.js and Bun consumers.

## Methods

| Method | Parameters | Result |
| --- | --- | --- |
| `startRecording()` | None. | Queued boolean; starts official recording. |
| `stopRecording()` | None. | `Promise<Uint8Array>` with the recording bytes. |
| `saveReplay(bytes, name)` | `Uint8Array`; replay name. | Queued boolean; uploads/stores the replay. |
| `setMapScripts(on)` | Boolean. | Enables or disables map scripts when supported. |
| `getMapScript()` | None. | `MapScriptStatus \| null`. |

```ts
await room.startRecording();
await room.startGame();
await room.stopGame();
const replay = await room.stopRecording();
await room.saveReplay(replay, "match.rep");
```

## Transfer guarantees

- The binary upload uses a framed REP transfer with a transfer id, declared
  size, SHA-256 digest and a 16 MiB payload cap.
- The Engine verifies size and digest before invoking the host, rejects stale or
  invalid transfers with typed REP errors, and never logs replay contents.
- `saveReplay` has browser-download-like intent, but the protocol returns the
  bytes and a queued result instead of faking a browser download in Node.
- Map scripts are managed, not executed by the SDK; arbitrary script sandboxing
  is out of scope.

## Errors and compatibility

Errors include `EngineRequestError` (invalid bytes/name or host rejection),
`RoomClosedError`, and `UnsupportedOperationError` when the host lacks recording
or script support. `stopRecording` is asynchronous because the binary download
must complete before resolving.

Chromium is the reference runtime. Node replay recording/script behavior is
host-dependent and marked `PARTIAL`; binary transfer itself is implemented and
tested.

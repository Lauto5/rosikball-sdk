# Node.js Research PoC

**Status:** Research-only reproduction notes. Not part of the SDK runtime and **not** to be shipped.
**Date:** 2026-12-05
**Environment:** Node.js 20.19.2, npm 9.2.0, Linux (x64)

This document records how the official RosikBall host was booted in Node.js with no browser or Chromium. It complements [`runtime-research.md`](./runtime-research.md). The PoC lives in a temporary directory (`/tmp/opencode/poc`) and downloads official files at runtime; none of it is committed.

## 1. Result

The official application booted, exposed `window.RosikRoom`, and created a real WebRTC room that stayed alive:

```text
[RosikBall] headless room host: waiting for a script (RosikRoom.create)
[RosikBall] ready — engine 2.24.3 | field classic | players:  | jump 1.2 m / 0.66 s
ROSIKROOM READY: [ 'create', 'current', 'events', 'ranked', 'hostScript' ]

[RosikBall:net] hosting room "RBS46" (online, WebRTC, private, max 12)
[RosikBall:net] room E5B3X is open (signaling id rosikball-E5B3X)

LINK: http://localhost/?join=E5B3X
CODE: E5B3X
t+5s..t+30s  running=true players=[] link=http://localhost/?join=E5B3X
```

`RosikRoom.create()` executed the official host code. Physics ran on real Ammo WASM. Networking used a real Node WebRTC implementation and a real `WebSocket` client.

## 2. What was downloaded (not committed)

From the official origin at runtime:

- `https://rosikball.com/js/index.mjs`
- `https://rosikball.com/js/__settings__.mjs`
- `https://rosikball.com/js/__modules__.mjs`
- `https://rosikball.com/js/__loading__.mjs`
- `https://rosikball.com/js/playcanvas-stable.min.mjs` (2.24.3)
- `config.json`, scene `2611408.json`, and all `js/esm-scripts/scripts/*.mjs`
- `files/assets/309692937/1/ammo.wasm.js` (Emscripten glue)
- `files/assets/309692939/1/ammo.wasm.wasm` (real WASM; note the different asset id)

The local copies were patched **only** for the research harness. Production must not bundle or redistribute these files.

## 3. Dependencies used by the harness

```bash
npm i xhr2 htmlparser2 ws @roamhq/wrtc
```

- `xhr2`: PlayCanvas `Http` uses `XMLHttpRequest` for `config.json` and assets.
- `htmlparser2`: parse `innerHTML` assigned by the UI modules.
- `ws`: Node `WebSocket` (Node 20 has no global WebSocket).
- `@roamhq/wrtc`: real `RTCPeerConnection`, `RTCSessionDescription`, `RTCIceCandidate`, data channels.

## 4. Required patches to the downloaded files

1. **Absolute asset URLs.** In `__settings__.mjs`, set `ASSET_PREFIX` and `SCRIPT_PREFIX` to `https://rosikball.com/`, and make `CONFIG_FILENAME` / `SCENE_PATH` absolute URLs.
2. **Single PlayCanvas instance.** In `index.mjs`, `__settings__.mjs`, and `__modules__.mjs`, import PlayCanvas from the same URL that the application scripts use (`https://rosikball.com/js/playcanvas-stable.min.mjs`). Mixing a local copy with the remote copy makes `module.prototype instanceof Script` fail, so `game-root` never registers.
3. **Ammo in Node.** Point `PRELOAD_MODULES` at a local Emscripten glue file and the real WASM path. Patch `__modules__.mjs` to leave absolute `file://`/`/` URLs untouched instead of prefixing `ASSET_PREFIX`.
4. **Skip the loading screen.** Replace `__loading__.mjs` with an empty stub for the research harness.
5. **Network imports.** Run Node with `--experimental-network-imports` so `import("https://rosikball.com/...")` works and relative imports resolve on the official origin.

## 5. Compatibility shim surface (minimum that worked)

- `window`, `self`, `document`, `location` (`?headless=1`), `navigator`, `localStorage`.
- `Element`/`Document` with `createElement`, `head`/`body`, `appendChild`, `prepend`, `insertBefore`, `after`/`before`, `replaceChildren`, `remove`, `classList`, `className`, `dataset`, `style.setProperty`, `options`, `getAttribute`/`setAttribute`, `getBoundingClientRect`.
- `innerHTML` parsing via `htmlparser2`.
- CSS selector subset: tag, `#id`, `.class`, compound, `[attr=value]`, descendant, `>`.
- Canvas 2D no-op context (`getContext('2d')`) for pitch texture generation; `toDataURL`.
- Script-element loader that executes the Ammo Emscripten glue via `require` and assigns `window.Ammo`.
- `Worker` shim backed by a timer for the headless frame driver.
- `Image`, `Audio`, `Option`, `Event`/`CustomEvent` constructors as needed by UI modules.
- Real globals: `RTCPeerConnection`, `RTCSessionDescription`, `RTCIceCandidate`, `WebSocket`.
- `XMLHttpRequest` from `xhr2`.

## 6. Observed limitations and follow-ups

- **Boot time**: ~60–85 s because ~190 official modules are fetched over the network imports path. Production should cache modules and/or use a loader with retries.
- **Origin**: `getRoomLink()` derives from `location.origin`; the PoC used `http://localhost`. Consumers should use the room code or configure the public origin deliberately.
- **UI code still runs**: even headless, `game-root` constructs HUD/menu/room-list/chat/replay objects. The DOM shim must be resilient, but gameplay must never depend on it.
- **No misleading simulation**: only presentational DOM/canvas was stubbed; physics, room logic and networking were real. Keep this boundary in the Engine.
- **Version drift**: the official code is minified and changes independently; add version/integrity checks and fail explicitly.
- **Legal**: loading and automating the official host may be restricted by the Terms; do not redistribute official files.

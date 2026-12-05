# Runtime Research

**Status:** Phase 1 deliverable + research PoC — native Node.js execution **proven at PoC level**: the official host boots, `RosikRoom.create()` runs, and a WebRTC room stays alive without a browser or Chromium.
**Date:** 2026-12-05
**Scope:** Determine how the official RosikBall host is delivered and executed, and whether it can run in Node.js without a browser or browser automation.

This document records facts observed from the official RosikBall site and its served application bundle. It does not reproduce proprietary host code.

## 1. Method and sources

Investigation performed against the live site:

- Scripting documentation: <https://rosikball.com/scripting>
- Play page: <https://rosikball.com/>
- Headless page: <https://rosikball.com/?headless=1>
- Application entry module: `https://rosikball.com/js/index.mjs`
- PlayCanvas bootstrap settings: `https://rosikball.com/js/__settings__.mjs`, `__modules__.mjs`, `__loading__.mjs`
- PlayCanvas asset manifest: `https://rosikball.com/config.json`
- Engine scripts: `https://rosikball.com/js/esm-scripts/scripts/*.mjs` (184 script assets declared in the manifest)
- Reference architecture: <https://github.com/mertushka/haxball.js> (`src/index.ts`, `src/runtime.ts`, `src/generated/headless.ts`)

All files were downloaded to a temporary, non-committed directory only to inspect them.

## 2. How the official host is delivered

RosikBall is **not** distributed as a standalone headless host script (unlike HaxBall). It is a full **PlayCanvas** web application:

- `index.mjs` creates a PlayCanvas `AppBase`, loads `config.json`, the scene (`2611408.json`), and ~184 application scripts.
- The application scripts are ES modules served from `js/esm-scripts/scripts/`.
- The world uses **Ammo.js/WASM** for physics (`ammo.wasm.js`, `ammo.wasm.wasm`).
- The room host logic lives inside the application (`game-root.mjs`), not in a separately downloadable file.
- `RosikRoom` is exposed by `game-root.mjs` on the browser global `window.RosikRoom`, only after the PlayCanvas application has initialized.

Consequences:

- There is no documented public URL to download "the host script" independently.
- Any Node.js integration must either (a) execute the official PlayCanvas application with a headless graphics device, or (b) reverse-engineer and re-host the room logic — which is explicitly out of scope and forbidden by the project constraints.
- The room code is served in an obfuscated/minified form and is versioned by the site.

## 3. Headless mode and graphics

The headless page is the same application instance with a special URL flag, not a separate runtime.

Evidence from `index.mjs`:

```js
// RosikBall: a room host page (?headless=1) draws nothing
var deviceTypes = [
  ...(/[?&]headless=1(&|$)/.test(location.search) ? ['null'] : []),
  ...deviceOptions.deviceTypes,
  LEGACY_WEBGL
];
```

- In `?headless=1`, PlayCanvas is asked for its **`null` graphics device** first. This means **no WebGL/canvas rendering is required** in headless mode.
- `game-root.mjs` detects `headless` from `location.search`, skips UI/audio/camera/effects/toasts, and drives frames from a `Worker` timer (so a hidden tab keeps ticking).
- Headless still initializes the PlayCanvas `AppBase`, the scene/scripts, physics (Ammo), networking, and the scripting API.
- The docs confirm the model: *"The room runs where your script runs: in a browser tab on your computer."* No CLI/headless binary is offered.

## 4. Host API and lifecycle (scripting contract)

From the official documentation:

- Entry point: `const room = RosikRoom.create({ roomName, password, maxPlayers, public, field, map, ... })`.
- One room per page; a scripted room starts stopped; the script starts games with `room.startGame()`.
- Actions return `true` when queued (applied next tick) and `false` when they cannot be queued; this matches the engine's tick-based command queue.
- Tick rate is documented as **120 gameplay ticks per second** (`onGameTick`).
- Player objects and many reads are **snapshots**.
- Networking is part of the room host; clients connect via room code/link or invite.

This confirms the architectural note in the project README: command accepted ≠ command applied.

## 5. Networking

Observed in the served modules:

- `net-webrtc.mjs`: peer-to-peer transport built on `RTCPeerConnection`, `createDataChannel`, `setLocalDescription`/`setRemoteDescription`, `createOffer`/`createAnswer`.
- `net-mqtt.mjs`: signaling/coordination over `WebSocket` (MQTT-style protocol).
- `net-host.mjs`, `net-client.mjs`, `net-protocol.mjs`, `net-transport.mjs`, `net-sources.mjs`, `lobby-client.mjs`, `room-directory.mjs` implement room hosting, clients, discovery and lobby.
- `navigator.userAgent` is used (e.g. platform detection).
- Online mode talks to the site's lobby APIs and WebSocket endpoints.

Implications for Node.js:

- WebSocket: replaceable with `ws`.
- WebRTC: requires a Node WebRTC implementation (`@webrtc-node/webrtc`, `node-datachannel`, `wrtc`). These are not guaranteed to be 100% browser-compatible (ICE, data channels, SDP). This must be validated, not assumed.
- The engine's future REP/WebSocket transport and the host's own WebRTC/WebSocket networking are **separate** and must not be merged (per spec §7).

## 6. Required browser/Node APIs

A full inventory with evidence and proposed strategy is in [`browser-api-compatibility.md`](./browser-api-compatibility.md).

Summary of the most important needs:

- Globals: `window`, `document`, `navigator`, `location`, `localStorage`, `performance`, `crypto`.
- Timers / scheduling: `setTimeout`, `setInterval`, `requestAnimationFrame`, `Worker` (headless frame driver uses a `Blob` + `URL.createObjectURL` worker).
- Text: `TextEncoder`, `TextDecoder`.
- Binary/blob: `Blob`, `URL.createObjectURL`, `ArrayBuffer`, `Uint8Array`.
- Networking: `WebSocket`, `RTCPeerConnection`, data channels.
- Graphics: PlayCanvas with `null` device (no WebGL needed in headless).
- Assets: dynamic `import()` of the official script modules, `fetch`/HTTP loading of `config.json`, scene and Ammo WASM.
- Canvas: some modules call `getContext` (textures/UI). Headless code paths may skip most of it, but this must be verified.

## 7. Feasibility prototype (proven)

### 7.1 Null graphics device

A minimal probe was run under Node.js 20.19.2 with the official PlayCanvas bundle (`playcanvas-stable.min.mjs`, version **2.24.3**):

```js
import { createGraphicsDevice } from './playcanvas-stable.min.mjs';

const canvas = { width: 1280, height: 720, style: {}, addEventListener(){}, removeEventListener(){}, getBoundingClientRect(){...} };
const device = await createGraphicsDevice(canvas, { deviceTypes: ['null'] });
// Result: DEVICE OK — NullGraphicsDevice (isNull === true)
```

### 7.2 Full application boot and real room

The full application was then booted in Node.js using a research-only compatibility shim (see [`node-poc.md`](./node-poc.md)). Observed log sequence (abridged):

```text
[RosikBall:net] headless: frames from a worker timer (never throttled)
[RosikBall] headless room host: waiting for a script (RosikRoom.create)
[RosikBall] ready — engine 2.24.3 | field classic | players:  | jump 1.2 m / 0.66 s
ROSIKROOM READY: [ 'create', 'current', 'events', 'ranked', 'hostScript' ]

[RosikBall:net] hosting room "RBS46" (online, WebRTC, private, max 12)
[RosikBall:net] room E5B3X is open (signaling id rosikball-E5B3X)

LINK: http://localhost/?join=E5B3X
CODE: E5B3X
t+5s  running=true players=[] link=http://localhost/?join=E5B3X
t+10s running=true players=[] link=http://localhost/?join=E5B3X
...
t+30s running=true players=[] link=http://localhost/?join=E5B3X
```

Key results:

- `window.RosikRoom` becomes available after the official app initializes.
- `RosikRoom.create(...)` runs the **official** room host code, not a simulator.
- A real **WebRTC room** is opened on the official signaling service and stays alive for at least 30 s with no players.
- `getRoomCode()` returns a stable room code; `getRoomLink()` returns a link derived from `location.origin` (the PoC used `http://localhost`, hence the localhost link).
- `isGameRunning()` reported `true` while running; `getPlayerList()` returned `[]` (no clients joined).

This proves the core feasibility question for the Engine: **the official host can execute in Node.js without Chromium**, provided a browser-compatibility harness and real Node networking implementations are supplied.

### 7.3 Critical implementation pitfall

PlayCanvas registers application scripts by checking `moduleExport.prototype instanceof Script`. If the bootstrapping module and the application scripts import **different copies** of PlayCanvas, the check fails silently and no script (including `game-root`) is registered. The PoC fixed this by ensuring every module imports the **same PlayCanvas instance** (same resolved URL).

### 7.4 What the PoC had to provide

- A minimal DOM (`document`, `window`, `location`, `navigator`, `localStorage`, events).
- `innerHTML` parsing (using `htmlparser2`) and a small CSS selector engine (`#id`, `.class`, `tag`, `[attr=value]`, descendant and `>` combinators).
- `style.setProperty`, `className`, `dataset`, `options`, canvas 2D no-op context, `after`/`before`/`replaceChildren`, etc.
- `XMLHttpRequest` via `xhr2` (PlayCanvas `Http` uses it for `config.json` and assets).
- A script-element loader to execute the Emscripten **Ammo** glue in Node and load the real `ammo.wasm.wasm`.
- Real networking: `ws` for `WebSocket` and `@roamhq/wrtc` for `RTCPeerConnection`/data channels.
- Node `--experimental-network-imports` to import the official `.mjs` modules from `https://rosikball.com` (same-origin relative resolution).

What was **not** simulated: physics (real Ammo WASM), room logic (real official `game-root`), networking (real WebRTC/WebSocket). The DOM/canvas shim is a compatibility layer for UI/asset code that headless mode still touches; it must not be used to fake gameplay or network behavior.

## 8. Comparison with `haxball.js`

`haxball.js` works because HaxBall publishes a **standalone headless host script** with a narrow, known API surface. Its runtime shim only provides a handful of globals (`WebSocket`, `XMLHttpRequest`, `JSON5`, `pako`, WebRTC constructors, `crypto`, `performance`, `TextEncoder`, a tiny `window`/`document`).

RosikBall differs fundamentally:

- No standalone host script is published; the host is embedded in a PlayCanvas application.
- The application expects a larger DOM/browser surface, dynamic ESM asset loading, Ammo WASM, and online networking.
- Therefore `haxball.js` is an **architectural reference only**, not a drop-in strategy.

A useful discovery is that RosikBall already supports a `null` graphics device and has explicit headless code paths, which makes a native Node.js shim more plausible than for a typical WebGL game.

## 9. Distribution and licensing

- The host code is served minified/obfuscated from `rosikball.com`; it is not an openly licensed package.
- The site Terms (`https://rosikball.com/terms`) prohibit cheating, exploiting bugs, and tampering with the game or its servers. They do not explicitly grant redistribution rights.
- **Do not bundle, copy, or redistribute the official host code** without verified permission.
- Recommended strategy: load the official code **at runtime from the official origin** (as a browser does), or require the user to supply a compatible copy. Pin/verify versions and fail explicitly on protocol/version mismatch.
- Because the site updates independently, compatibility can break at any time; the engine must detect version drift.

## 10. Risks and blockers

1. **No standalone host** — the whole PlayCanvas application must be bootstrapped in Node.
2. **Dynamic ESM asset loading** — modules are imported relative to the site; Node needs a loader/shim or a local mirror of the official assets (for personal/validated use only).
3. **DOM surface** — `document`/`window` are used pervasively (481 `document.createElement` calls across 50 modules); headless paths reduce but do not eliminate this.
4. **Web Workers via Blob URL** — the headless frame driver depends on `Worker` + `Blob` + `URL.createObjectURL`.
5. **WebRTC** — native implementations may differ from browser behavior; must validate ICE, data channels, SDP and cleanup.
6. **Ammo WASM loading** — must be fetched/resolved correctly outside a browser.
7. **Audio/canvas code paths** — mostly skipped in headless, but some `getContext` usage must be confirmed safe.
8. **Version drift and integrity** — the official code changes without notice.
9. **Legal/ToS** — redistribution and automation implications are unresolved.
10. **PoC ≠ production** — the PoC used local patched copies of official files, downloaded assets, and a ~60–85 s boot; the production engine must load from the official origin, cache safely, and handle version drift.

## 11. Recommendation and next phase

Native Node.js execution is **proven at PoC level** (null device, full app boot, real Ammo physics, real WebRTC room kept alive). It still requires a substantial compatibility harness, real Node networking dependencies, and careful legal/versioning handling. It is not a small `haxball.js`-style shim.

Phase 2 was implemented as an independent `engine/` package (see [`engine/README.md`](../../engine/README.md)). Remaining hardening work:

1. Harden the extracted `HeadlessEnvironment` / `HostLoader` so it:
   - loads official modules from the official origin (never bundled),
   - uses a single PlayCanvas module instance,
   - provides the document/canvas shim only for UI/asset paths,
   - fails explicitly (`UnsupportedBrowserAPIError`) for anything missing.
2. Implement `RoomManager` and lifecycle on top of `window.RosikRoom`, with clear command/queued/applied semantics.
3. Add configurable networking (`ws`, a Node WebRTC implementation) and validate join/leave, data channels, reconnect and cleanup.
4. Add version/integrity detection and a documented failure mode on drift.
5. Keep the research PoC non-production: reproducible, not redistributed.

The MVP already boots the official host, creates a real room, keeps it alive and shuts down in Node.js. What remains is robustness (versioning, retries, multi-run isolation, legal review), not feasibility.

Open feasibility risk remaining: legal/ToS acceptability of loading and automating the official host. This is a product/legal decision, not a technical blocker.

## 12. Open questions

- Are we allowed to load and execute the official host at runtime for automation, given the Terms?
- Should the engine load assets from the official origin, or require a user-provided/mirrored copy?
- Which Node WebRTC implementation is acceptable for production (`@roamhq/wrtc` proved viable for the PoC; licensing/native-build constraints must be reviewed)?
- Minimum supported Node.js version: the PoC used Node 20.19.2 with `--experimental-network-imports`; decide whether to require Node 20.19+/22+ and whether to replace network imports with a custom loader.
- How should `getRoomLink()` origin be presented to SDK consumers (room code vs. official URL)?

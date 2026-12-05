# Browser API Compatibility

Companion to [`runtime-research.md`](./runtime-research.md). This matrix records which browser/node APIs the official RosikBall headless application appears to require, the evidence found in the served modules, and a proposed Node.js strategy.

**Legend:** `Supported` = native in Node.js; `Shim` = small adapter required; `Dependency` = external Node package; `Proven` = validated by the Node.js research PoC; `TBD` = not yet validated.

| API | Evidence (served modules) | Node.js strategy |
| --- | --- | --- |
| `window` | `game-root.mjs`, 32 modules | Shim with a global object; expose `RosikRoom`, harmless stubs. |
| `document` | `game-root.mjs`, 50 modules; 481 `document.createElement` calls | Minimal DOM shim (createElement, head/body, getElementById, classList, addEventListener). Headless paths skip most UI. |
| `navigator` | 11 modules (`userAgent`, `languages`, `webdriver`, `serviceWorker`) | Shim: `userAgent`, `languages`, `webdriver=false`; service worker disabled. |
| `location` | `game-root.mjs`, `index.mjs` | Shim with URL/search; must support `?headless=1`. |
| `localStorage` | 10 modules | In-memory `Map` shim; optionally file-backed later. |
| `performance` | 12 modules (`now`) | Native (`perf_hooks` / global). |
| `crypto` | 3 modules | Native WebCrypto / `node:crypto`. |
| `setTimeout` / `setInterval` | throughout | Native. |
| `requestAnimationFrame` | 13 modules | Shim over `setTimeout` (headless uses a worker timer instead). |
| `Worker` | `game-root.mjs` headless frame driver (`new Worker`, `Blob`, `URL.createObjectURL`) | **Proven:** timer-backed `Worker` shim drives the headless frame loop. A real worker path was not required. |
| `Blob` | 5 modules | Not exercised by the proven headless path; native `Blob` exists in Node 18+. |
| `URL.createObjectURL` | 2 modules (headless worker) | Not exercised in the PoC (Worker replaced by timer). Verify only if a real worker is adopted. |
| `TextEncoder` / `TextDecoder` | 9 / 4 modules | Native. |
| `WebSocket` | 12 modules; `net-mqtt.mjs` signaling | **Proven:** `ws` assigned to `globalThis.WebSocket`; required for signaling (Node 20 has no global). |
| `XMLHttpRequest` | PlayCanvas `Http` (config/assets) | **Proven:** `xhr2` is required; PlayCanvas loads `config.json`/assets through it. |
| `fetch` | not observed via literal `fetch(` in host modules; asset loading uses PlayCanvas `Http` | Provide global `fetch` (Node 18+) for any asset loader path. |
| `RTCPeerConnection` | `net-webrtc.mjs` (`createOffer`, `createAnswer`, `setLocal/RemoteDescription`, `createDataChannel`) | **Proven:** `@roamhq/wrtc` opened a real room; `RTCSessionDescription`/`RTCIceCandidate` also supplied. |
| `RTCIceCandidate` / `RTCSessionDescription` | not referenced literally; may be created internally by the WebRTC impl | Provide if the chosen package requires them. |
| `Ammo` (WASM) | `ammo.wasm.js`, `ammo.wasm.wasm` in manifest | **Proven:** Emscripten glue loaded via `require`; real `ammo.wasm.wasm` instantiated in Node. |
| PlayCanvas graphics device | `index.mjs` uses `deviceTypes: ['null']` for `?headless=1` | Use `createGraphicsDevice(canvas, { deviceTypes: ['null'] })`; **proven to work in Node 20**. |
| Canvas / `getContext` | 41 `getContext` calls across UI/texture modules | **Proven:** a no-op 2D context is needed (pitch texture generation runs even headless); null device ignores drawing. |
| `AudioContext` | 2 modules; `game-root.mjs` sets `audio = null` when headless | Not needed in headless. |
| `OffscreenCanvas` | 2 modules | Likely not needed in headless; verify. |
| `serviceWorker` | 1 module; disabled when headless | Not needed. |
| WebGL | none observed in host module source (PlayCanvas null device) | Not needed in headless. |
| ESM dynamic `import()` | application script loading | **Proven:** Node 20.19 `--experimental-network-imports` loads official `https://` modules and resolves relatives on the official origin. |
| `URL`, `URLSearchParams` | used by PlayCanvas/UI | Native. |

## Notes

- The research PoC (see [`node-poc.md`](./node-poc.md)) booted the official app and created a live WebRTC room in Node 20.19.2. Rows marked **Proven** were validated in that run.
- **Single PlayCanvas instance:** all modules must resolve to the same PlayCanvas module URL, otherwise `module.prototype instanceof Script` fails and `game-root` is never registered. This was the main silent failure in early attempts.
- PlayCanvas needs `XMLHttpRequest`, not just `fetch`, to load `config.json` and assets (hence `xhr2`).
- The `null` graphics device discovery means **WebGL is not required**, which is the single biggest enabler for native Node.js execution.
- Headless mode explicitly disables audio, toasts, camera, tutorials, ads, service worker, and most UI. This significantly reduces the DOM surface, but `game-root.mjs` still touches `document`/`window` for status and lifecycle.
- `room-sim.mjs` (`RoomSim`) is the **map-script sandbox simulator**, not the official room host. It must not be substituted for the real host; doing so would violate the project's "no misleading compatibility layer" rule.

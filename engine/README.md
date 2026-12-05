# RosikBall Engine

Native Node.js runtime that executes the **official** RosikBall host without a browser, Chromium, Puppeteer, Playwright, or Selenium. It provides the minimum browser-compatible environment required by the official PlayCanvas application and exposes a small lifecycle/room API.

This package is intentionally independent from the public SDK. The REP protocol and SDK communication are **not** implemented here.

## Status

Engine bootstrap (spec `.opencode/steps/2.md`). Native Node.js execution and real WebRTC room creation were proven in the research PoC; this package ports that harness into TypeScript. It is an MVP, not production-ready.

## Requirements

- Node.js `>= 20.19.0` (developed against 20.19.2).
- Network access to `https://rosikball.com` **or** a local mirror of the official bootstrap.
- Run Node with `--experimental-network-imports` because the official application scripts are `https://` ES modules.

```bash
node --experimental-network-imports --import tsx/esm src/smoke.ts
```

## Install

```bash
bun install
# or npm install
```

Dependencies and justification:

| Dependency | Why |
| --- | --- |
| `ws` | Node 20 has no global `WebSocket`; the official signaling client needs it. |
| `@roamhq/wrtc` | Real `RTCPeerConnection`/data channels for hosting a room. |
| `xhr2` | PlayCanvas `Http` uses `XMLHttpRequest` to load `config.json` and assets. |
| `htmlparser2` | The official UI assigns `innerHTML`; the shim must parse it. |

## Usage

```ts
import { RosikBallEngine } from "@rosikball/engine";

const engine = new RosikBallEngine({ search: "?headless=1" });

await engine.initialize();
const room = await engine.createRoom({ roomName: "My room", maxPlayers: 12, public: false });

console.log(room.getRoomCode(), room.getRoomLink());

await engine.close();
```

Lifecycle: `STOPPED → STARTING → READY → RUNNING → STOPPING → STOPPED`.

## How it works

1. `HeadlessEnvironment` installs the browser globals the host reads (`window`, `document`, `location`, `navigator`, `localStorage`, timers, `Worker`, canvas 2D, real `WebSocket`/WebRTC/XMLHttpRequest) and restores the previous Node globals on shutdown.
2. `prepareHostCache` downloads only the official bootstrap (`index.mjs`, `__settings__.mjs`, `__modules__.mjs`) and Ammo files into a temporary cache. It rewrites:
   - asset/script/scene/config URLs to the official origin,
   - PlayCanvas imports to a single official module URL (critical: mixed instances break `instanceof Script`),
   - Ammo preload paths to the cached local files.
3. `loadRosikBallHost` imports the cached bootstrap, waits for `window.RosikRoom`, and wraps it.
4. `SingleRoomManager` creates exactly one room and closes it through the official internal `_close()` hook.

Official application scripts, scenes, maps and assets are loaded from the official origin at runtime; none are bundled or redistributed.

## Limitations

- **Network required** (origin + signaling/WebRTC).
- **Boot time** is significant (~60–85 s in the PoC) because the official modules are fetched on demand.
- **One host per process** in this MVP; the official PlayCanvas module keeps global state.
- **Version drift**: the official code is minified and changes without notice; add integrity/version checks before relying on it.
- **UI is not real**: DOM/canvas shims exist only because headless UI/asset code still touches them. Gameplay, physics and networking are official.
- **`getRoomLink()`** derives from `location.origin`; configure the origin deliberately or use the room code.
- **Legal/ToS**: verify that automating the official host is permitted; do not redistribute proprietary files.

## Tests

```bash
npm run typecheck
npm run test
```

The integration test that boots the real host is opt-in (network + Node flags); see `tests/integration/host.integration.test.ts`.

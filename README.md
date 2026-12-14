# RosikBall SDK

**A TypeScript-first SDK for creating, observing and controlling RosikBall rooms from Node.js and Bun.**

RosikBall SDK wraps the official RosikBall host behind a typed JavaScript API. It manages the host runtime as a child process and exposes room operations and events without requiring application code to deal with browser automation, WebSockets, authentication tokens, IPC or the internal Engine protocol.

> [!WARNING]
> **Early development / pre-release.** The public API and core room operations are implemented, and a real external player has successfully joined a room hosted by the Chromium runtime. The package is not yet ready for a general npm release: Engine packaging, cross-platform validation and legal/terms review are still pending. APIs may change.

## What it does

- Create and manage one RosikBall room per `RosikBall` instance.
- Query room information, scores, players and full player snapshots.
- Subscribe to the complete official typed event surface.
- Send announcements and host chat messages; play official sounds.
- Change teams, admin permissions, captains, badges, AFK, suspensions and energy; kick, ban and clear bans.
- Start, stop, pause and resume matches; configure time/score limits, fields, maps and stadiums.
- Manage balls, timers, HUD, areas, barriers, markers, lighting, bots and replays.
- Use independent League and Player Profile HTTP clients.
- Run from either Node.js or Bun (the Engine itself runs under Node.js).

## Quick example

The following example uses the public API currently implemented in the repository:

```ts
import { RosikBall } from "rosikball-sdk";

const bot = new RosikBall({ logLevel: "info" });

try {
  const room = await bot.createRoom({
    name: "My RosikBall Room",
    maxPlayers: 16,
    public: true,
  });

  console.log("Join:", room.link);

  room.on("playerJoin", async (player) => {
    console.log(`${player.name} joined (id: ${player.id})`);
    await room.sendAnnouncement(`Welcome, ${player.name}!`);
  });

  room.on("playerLeave", ({ player, reason }) => {
    console.log(`${player.name} left`, reason ?? "");
  });

  room.on("gameStart", () => console.log("Match started"));
  room.on("gameStop", () => console.log("Match stopped"));

  console.log(await room.getInfo());
  console.log(await room.getPlayers());

  await room.sendAnnouncement("Welcome to the room!", null, {
    type: "success",
    bold: true,
  });
} finally {
  // Closes the room, Engine and Chromium process.
  await bot.close();
}
```

The `true` result from a control operation means the official host accepted and queued the action. It does not mean the action has already been applied; RosikBall applies queued actions on a subsequent game tick.

## Runtime

The SDK starts an isolated Engine child process. **Chromium Headless is the default runtime** because it executes the official host with real browser APIs and has passed the external-player join test.

- Browser automation: Playwright Core.
- Browser: an installed Chrome/Chromium executable.
- Mode: headless; no visible browser window is opened.
- Runtime selection: Chromium by default. Set `ROSIKBALL_RUNTIME=node` to opt into the experimental Node.js compatibility runtime.
- The Chromium binary is not bundled by `playwright-core`; install it separately or point the Engine to an existing executable with `ROSIKBALL_CHROMIUM_EXECUTABLE`.

**Known trade-off:** local validation observed approximately **1 GB of RAM** for the Chromium-based host. This is an observed development measurement, not a guaranteed upper bound. The Node.js-native runtime starts more slowly and has not yet passed the same external join scenario reliably. See [Runtime guide](docs/runtime/chromium.md).

## Requirements

For applications using the SDK:

- Node.js `>= 20.19.0` or Bun.
- A real Node.js `>= 20.19.0` executable available to launch the Engine child process (even when the consumer application runs on Bun).
- A compatible Chrome/Chromium executable for the default runtime.
- Outbound network access to RosikBall's official site, assets and signaling services.
- Enough memory for the Chromium process and the application.

For repository development:

- Bun (package manager and project scripts).
- Node.js `>= 20.19.0`.
- Chrome/Chromium for real Engine integration tests.

Platform support is not yet comprehensively validated across Linux, macOS and Windows.

## Installation status

The project is **not yet published as a supported npm package**. Do not assume that `npm install rosikball-sdk` is available or production-ready.

Until the Engine distribution strategy is finalized, use the repository workspace and the external-consumer validation workflow documented in [Getting started](docs/getting-started.md). The Engine is currently a private workspace package; publishing the SDK requires packaging and distributing that Engine dependency correctly.

## Documentation

| Document | Description |
| --- | --- |
| [Getting started](docs/getting-started.md) | Requirements, repository setup and first room |
| [Public API reference](docs/sdk/public-api.md) | Classes, options, methods, events, errors and result semantics |
| [Room control guide](docs/guides/room-control.md) | Player administration, chat, match controls and limits |
| [Events and lifecycle](docs/guides/events-and-lifecycle.md) | Event subscriptions, snapshots and cleanup |
| [Chromium runtime](docs/runtime/chromium.md) | Browser installation, configuration, diagnostics and trade-offs |
| [Architecture overview](docs/architecture/overview.md) | SDK, Engine, REP and runtime boundaries |
| [REP protocol](docs/rep/protocol.md) | Internal SDK ↔ Engine protocol |
| [Runtime research](docs/runtime/runtime-research.md) | Investigation of the official RosikBall host |

Start at the [documentation index](docs/README.md).

## Architecture at a glance

```text
Consumer application (Node.js / Bun)
              |
              v
       Public TypeScript SDK
              |
       local IPC bootstrap
              |
              v
       Engine child process (Node.js)
              |
       REP v1 over loopback WebSocket
              |
              v
       Host adapter / Room manager
              |
              v
     Chromium Headless (default)
              |
              v
       Official RosikBall host
              |
              v
      RosikBall room + WebRTC
```

The SDK uses Clean Architecture and Hexagonal Architecture principles. The public API depends on application ports; the Engine owns the runtime, browser lifecycle, room integration and REP server. The SDK never exposes Playwright objects.

## Development

```bash
# Install workspace dependencies
bun install

# Build SDK and Engine
bun run build

# Static checks
bun run lint
bun run typecheck

# Unit tests
bun run test

# Real integration tests (requires network, Node.js and Chromium)
bun run test:integration
```

The Engine can also be checked independently:

```bash
cd engine
bun run typecheck
bun run test
bun run build
```

See [Contributing](docs/contributing.md) before opening changes. Do not commit generated browser binaries or downloaded official host assets.

## Current limitations

- One active room per SDK instance.
- Chromium Headless is the validated default and has a significant memory footprint (~1 GB observed locally).
- The alternative Node.js-native runtime remains experimental.
- The official host and its assets are downloaded from RosikBall at runtime; upstream changes can break compatibility.
- Room action promises report whether an action was queued, not whether its effect has already appeared in the room.
- The Engine package is not yet independently distributable through npm.
- Windows/macOS/container deployment and long-running production stability still need broader validation.
- No multi-room orchestration, persistence, matchmaking, stadium editor or automatic reconnection is provided. Replay transfer and scripted-map management are supported.
- High-frequency events are best-effort; slow clients drop events after a 1 MiB queue instead of blocking the host.

## Security and legal notes

- The REP WebSocket server binds to loopback and authenticates the local SDK process.
- Do not expose the Engine's local WebSocket endpoint or browser debugging interfaces publicly.
- Do not log or disclose Engine bootstrap tokens.
- The official host is fetched at runtime. This repository does not intend to redistribute proprietary RosikBall application files.
- Verify RosikBall's terms, permissions and applicable licensing before deploying or distributing an automated host.

## Contributing

Bug reports, reproducible test cases and focused pull requests are welcome. Before changing behavior, read the [architecture overview](docs/architecture/overview.md), [public API contract](docs/sdk/public-api.md) and relevant runtime/protocol documentation.

The project prioritizes verified host behavior, explicit contracts, resource cleanup and small vertical slices over speculative abstractions.

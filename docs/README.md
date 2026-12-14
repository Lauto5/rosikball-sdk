# Documentation

Welcome to the RosikBall SDK documentation.

## For SDK users

1. [Getting started](getting-started.md) — requirements, installation from source/workspace and first room.
2. [Public API reference](sdk/public-api.md) — `RosikBall`, `Room`, configuration, methods, events and errors.
3. [Players](sdk/players.md) — reads, administration, bans, badges, AFK, energy and teams.
4. [Events](sdk/events.md) — event payloads, subscriptions, high-frequency delivery and backpressure.
5. [Game control](sdk/game-control.md) — lifecycle, match controls, room settings, chat and sound.
6. [Field and physics](sdk/field-and-physics.md) — discs, balls, maps, stadiums, objects and looks.
7. [Bots](sdk/bots.md), [timers and HUD](sdk/timers-and-hud.md) and [lighting](sdk/lighting.md).
8. [Replays](sdk/replays.md) and [League/Player HTTP integrations](sdk/league.md).
9. [Room control guide](guides/room-control.md) — player administration, announcements, chat and match controls.
10. [Events and lifecycle](guides/events-and-lifecycle.md) — subscriptions, snapshots, cleanup and failure handling.

## For contributors

- [Dependency rules](architecture/dependency-rules.md) — layer boundaries and enforcement.
- [Extending the API](architecture/api-extension.md) — end-to-end checklist for new capabilities.
- [REP protocol](rep/protocol.md) — internal SDK ↔ Engine communication contract.
- [API parity coverage](api-parity/coverage-matrix.md) — capability-by-capability implementation status.
- [Unsupported capabilities](api-parity/unsupported-capabilities.md) — explicit runtime and host limitations.

## Research and implementation notes

- [Runtime research](runtime/runtime-research.md) — how the official RosikBall application is delivered and what its headless mode means.
- [Node.js runtime PoC](runtime/node-poc.md) — native runtime investigation and limitations.
- [Browser API compatibility](runtime/browser-api-compatibility.md) — browser APIs inspected for the native runtime.

## Documentation policy

The public README and guides describe supported public behavior. Research documents record experiments and may contain limitations or conclusions that are not production guarantees. When these conflict, prefer the public API reference for SDK contracts and the current runtime guide for runtime selection.

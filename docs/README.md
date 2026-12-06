# Documentation

Welcome to the RosikBall SDK documentation.

## For SDK users

1. [Getting started](getting-started.md) — requirements, installation from source/workspace and first room.
2. [Public API reference](sdk/public-api.md) — `RosikBall`, `Room`, configuration, methods, events and errors.
3. [Room control guide](guides/room-control.md) — player administration, announcements, chat and match controls.
4. [Events and lifecycle](guides/events-and-lifecycle.md) — subscriptions, snapshots, cleanup and failure handling.
5. [Chromium runtime](runtime/chromium.md) — browser setup, environment variables, diagnostics and resource trade-offs.

## For contributors

- [Architecture overview](architecture/overview.md) — process boundaries and Clean/Hexagonal Architecture.
- [REP protocol](rep/protocol.md) — internal SDK ↔ Engine communication contract.
- [Contributing guide](contributing.md) — development workflow and quality requirements.

## Research and implementation notes

- [Runtime research](runtime/runtime-research.md) — how the official RosikBall application is delivered and what its headless mode means.
- [Node.js runtime PoC](runtime/node-poc.md) — native runtime investigation and limitations.
- [Browser API compatibility](runtime/browser-api-compatibility.md) — browser APIs inspected for the native runtime.

## Documentation policy

The public README and guides describe supported public behavior. Research documents record experiments and may contain limitations or conclusions that are not production guarantees. When these conflict, prefer the public API reference for SDK contracts and the current runtime guide for runtime selection.

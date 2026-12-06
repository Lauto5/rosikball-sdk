# RosikBall SDK

**A TypeScript/JavaScript SDK for controlling and automating RosikBall rooms.**

<escape> </escape>

> **Project status:** Early Development — the public `RosikBall` SDK, the Node.js Engine process manager and REP v1 are implemented and validated against the official host. Packaging and npm distribution are still pending.

## 1. Overview

RosikBall SDK is an open-source TypeScript/JavaScript library designed to provide developers with a high-level programming interface for creating, managing, and automating RosikBall rooms.

The project aims to abstract the underlying RosikBall scripting environment and expose a clean, consistent, and developer-friendly API.

Instead of requiring developers to interact directly with RosikBall's low-level scripting API, the SDK will provide structured abstractions for room management, players, teams, game events, physics, and other supported capabilities.

The long-term objective is to make RosikBall automation accessible through a reusable library with a maintainable architecture.

## 2. Project Vision

The SDK should provide a developer experience similar to:

```typescript
import { RosikBall } from "rosikball-sdk";

const rosikball = new RosikBall();

const room = await rosikball.createRoom({
  name: "My RosikBall Room",
  maxPlayers: 16,
});

room.on("playerJoin", (player) => {
  console.log(`${player.name} joined the room`);
});

await room.sendAnnouncement("Welcome!");
await room.startGame();

console.log(room.link);
await rosikball.close();
```

This is part of the implemented public SDK contract, including verified room control operations. See [`docs/sdk/public-api.md`](docs/sdk/public-api.md) for the full reference.

The final API must be designed based on the actual capabilities and constraints of the official RosikBall scripting API.

### Main goals

- Provide a high-level TypeScript API.
- Support JavaScript consumers without requiring a separate implementation.
- Hide low-level runtime and communication details.
- Provide strongly typed events, commands, and responses.
- Establish a modular and extensible architecture.
- Make the library easy to install and integrate into existing projects.
- Keep the SDK independent of the underlying execution environment.
- Prioritize developer experience and long-term maintainability.

## 3. RosikBall Integration

The SDK will interact with RosikBall through its official scripting capabilities.

Official documentation:

- [RosikBall Scripting Documentation](https://rosikball.com/scripting)

Before implementing any integration, developers and AI agents must investigate the official documentation and verify the actual behavior of the available API.

Do not assume that RosikBall exposes a Node.js-compatible runtime.

### Important technical considerations

The following aspects must be investigated:

- How `RosikRoom.create()` works.
- Which browser APIs are required by the scripting environment.
- Whether the official scripting runtime can execute directly in Node.js or Bun.
- Whether browser automation is necessary.
- How room lifecycle and game ticks behave.
- How commands are queued and applied.
- Whether player and game state reads are snapshots.
- Which events and capabilities are available.
- What limitations exist when running a room without a graphical interface.

**Critical distinction:** Headless scripting does not necessarily mean browser-independent execution. A headless room may still require browser APIs.

Never implement a runtime based on assumptions without first validating the official RosikBall environment.

## 4. Architecture

The project follows two complementary architectural approaches:

- Clean Architecture.
- Hexagonal Architecture (Ports & Adapters).

Their purpose is to isolate the core application logic from external technologies and implementation details.

### Architectural principles

1. Dependencies must point inward.
2. The domain must remain independent of infrastructure.
3. Application logic must depend on abstractions, not concrete implementations.
4. Infrastructure must implement the interfaces defined by inner layers.
5. The public API must not expose unnecessary infrastructure details.
6. External runtime changes must not require rewriting the domain or application layers.

### High-level architecture

```text
                Consumer Application
                        |
                        v
                 Public SDK API
                        |
                        v
                Application Layer
                        |
                        v
                   Domain Layer
                        ^
                        |
                 Application Ports
                        ^
                        |
              Infrastructure Adapters
                        |
                        v
               RosikBall Runtime
```

### Layer responsibilities

#### Domain

Contains the core concepts and business rules required by the SDK.

Potential responsibilities:

- Entities.
- Value Objects.
- Domain Errors.
- Domain invariants.

The domain must not depend on external frameworks, transports, runtimes, or infrastructure implementations.

Do not introduce domain entities merely to represent every object returned by RosikBall. Use the simplest appropriate model.

#### Application

Contains application use cases and orchestration logic.

Potential responsibilities:

- Use Cases.
- Application Ports.
- Operation coordination.
- Application-level validation.

Application services must communicate with external systems through interfaces.

#### Infrastructure

Contains technical implementations of the application's ports.

Potential responsibilities:

- WebSocket transport.
- REP protocol implementation.
- Message serialization.
- Message validation.
- Runtime communication.
- Connection management.

Infrastructure is replaceable without changing the domain.

#### Presentation

Contains the public interface exposed to SDK consumers.

Potential responsibilities:

- Main SDK facade.
- Public API.
- Configuration.
- Public exports.

Presentation must delegate operations to Application rather than implementing business logic or network communication directly.

## 5. Runtime Independence

One of the most important architectural requirements is that the SDK must remain independent of the RosikBall execution environment.

The project currently considers two possible approaches:

### Option A — Node.js-native runtime

Execute the RosikBall scripting environment directly in a Node.js-compatible runtime, implementing only the necessary browser API adapters if possible.

Potential advantages:

- Lower infrastructure complexity.
- No Chromium dependency.
- Potentially lower memory consumption.
- Simpler local deployment.

Potential limitations:

- RosikBall may require browser-specific APIs.
- WebRTC and browser behavior may differ.
- Additional compatibility work may be necessary.

### Option B — Browser-based runtime

Execute the RosikBall scripting environment inside Chromium using browser automation.

Potential advantages:

- Greater compatibility with browser-dependent APIs.
- More faithful execution of the official scripting environment.

Potential limitations:

- Higher resource consumption.
- Additional runtime dependencies.
- More complex lifecycle management.

**Current decision:** Option A is validated at MVP level. The independent `engine/` package boots the official PlayCanvas host with the `null` graphics device, creates a real WebRTC room in Node.js, and requires no browser or Chromium. See [`docs/runtime/node-poc.md`](docs/runtime/node-poc.md) and [`engine/README.md`](engine/README.md).

Option B remains documented as a fallback, not the selected direction.

## 6. Runtime and Distribution Model

The initial SDK targets TypeScript and JavaScript developers.

### Development environment

- Bun is the project's runtime and package manager for development.
- TypeScript is the primary development language.
- Bun scripts are used for dependency management and project tooling.

### Runtime compatibility

- The **consumer application** can run on Node.js >= 20.19 or Bun; both paths have been validated.
- The **Engine child process always runs on Node.js >= 20.19**, even when the consumer uses Bun. The SDK resolves a real Node.js executable, rejects Bun shims and passes `--experimental-network-imports` explicitly.
- `nodePath`, `enginePath`, `startupTimeout`, `shutdownTimeout` and `logLevel` are the supported overrides.

### Distribution

The intended distribution target is npm.

The library should eventually provide:

- ESM builds.
- CommonJS builds.
- TypeScript declaration files.
- A stable public API.

JavaScript and TypeScript consumers must use the same implementation.

## 7. Communication Architecture

The project intends to use a common communication protocol called **REP (RosikBall Engine Protocol)**.

REP will define the communication contract between the SDK and the RosikBall execution runtime.

The protocol should remain independent of the underlying transport.

### Initial conceptual message types

- `REQUEST`: requests an operation.
- `RESPONSE`: returns the result of a request.
- `EVENT`: communicates an event generated by the runtime.

### Conceptual communication flow

```text
TypeScript Application
        |
        v
    Public SDK
        |
        v
 Application Use Cases
        |
        v
  RoomConnection Port
        |
        v
 WebSocket Adapter
        |
        v
   REP Protocol
        |
        v
 RosikBall Runtime
        |
        v
 RosikBall Room
```

REP v1 is implemented in `engine/` and documented in [`docs/rep/protocol.md`](docs/rep/protocol.md): authenticated loopback WebSocket transport, versioned envelopes, lifecycle/query methods, verified room control operations, real room events with per-connection sequences, stable error codes, message limits and heartbeat. Engine startup uses a private Node.js IPC handshake that carries the host, port, token and protocol version; tokens are never logged or passed as process arguments.

### Important consistency requirement

A command being accepted by the runtime does not necessarily mean it has already been applied by RosikBall.

The SDK must distinguish between:

- Command received.
- Command accepted or queued.
- Command applied, if verifiable.

Never report an operation as successfully applied without evidence from the underlying runtime.

## 8. Initial Scope

The first development phase focuses on creating the SDK foundation.

### In scope

- Project initialization.
- Architecture and dependency boundaries.
- TypeScript configuration.
- Build tooling.
- Testing infrastructure.
- Linting.
- Public API design.
- Domain research.
- Application ports.
- REP protocol design.

### Out of scope for the initial foundation

- Full RosikBall runtime implementation.
- Actual room creation.
- WebSocket communication.
- Browser automation.
- Multi-room management.
- Persistent databases.
- Authentication infrastructure.
- Distributed deployment.
- Competitive matchmaking systems.

These capabilities may be introduced in future development phases when justified by requirements.

## 9. Project Constraints and Decisions

The following decisions are currently established:

| Decision | Selected approach |
|---|---|
| Project name | `rosikball-sdk` |
| Primary language | TypeScript |
| Secondary consumer language | JavaScript |
| Development runtime | Bun |
| Package manager | Bun |
| Architecture | Clean Architecture + Hexagonal |
| Distribution target | npm |
| Initial room model | One room per SDK application |
| Deployment direction | Local execution |
| Runtime strategy | Node.js-native runtime (Engine MVP validated) |
| Communication protocol | REP |
| Initial implementation scope | SDK foundation + Engine bootstrap MVP + REP v1 + room control |

### Single-room constraint

An SDK application will initially manage one RosikBall room.

Do not introduce multi-room orchestration or multi-tenant abstractions into the initial design.

This is a deliberate scope restriction, not an accidental limitation.

## 10. Engineering Principles

All contributors and AI agents must follow these principles.

### Simplicity over premature abstraction

Do not introduce interfaces, factories, managers, or design patterns without a concrete reason.

Architecture should solve actual problems, not create additional layers without value.

### Explicit contracts

Use well-defined TypeScript interfaces and types at architectural boundaries.

Avoid excessive use of `any`.

Prefer explicit error handling over silently swallowing errors.

### Dependency inversion

Application code must depend on ports, not infrastructure implementations.

Infrastructure must implement the contracts defined by the inner layers.

### Testability

Core application behavior should be testable without requiring a real RosikBall room.

Use mocks and test doubles where appropriate.

### Runtime independence

Avoid coupling application logic to Bun, Node.js, Chromium, or Playwright.

Runtime-specific functionality belongs behind infrastructure boundaries.

### Production-oriented engineering

Consider:

- Connection lifecycle.
- Timeouts.
- Error propagation.
- Reconnection behavior.
- Resource cleanup.
- Observability.
- Input validation.
- Security boundaries.

Do not implement complex resilience mechanisms before the requirements justify them.

## 11. Development Workflow

The project uses Bun.

Common commands:

```bash
# Install dependencies
bun install

# Run in development mode
bun run dev

# Run tests (unit; the real integration test is skipped)
bun run test

# Run tests in watch mode
bun run test:watch

# Run the real end-to-end SDK integration (official host + network)
bun run test:integration

# Run lint
bun run lint

# Check TypeScript types
bun run typecheck

# Build the library
bun run build

# Engine (Node.js >= 20.19, requires --experimental-network-imports for the host)
cd engine
bun install
bun run typecheck
bun run test
bun run build
bun run smoke
```

The exact scripts must correspond to the project's `package.json`.

## 12. Documentation Structure

Technical decisions and detailed specifications should be documented separately from this README.

Recommended documentation:

```text
docs/
│
├── sdk/
│   └── public-api.md
│
├── architecture/
│   ├── system-architecture.md
│   ├── clean-architecture.md
│   └── dependency-rules.md
│
├── domain/
│   ├── domain-overview.md
│   └── ubiquitous-language.md
│
├── protocol/
│   └── rep-specification.md
│
├── runtime/
│   └── runtime-research.md
│
└── decisions/
    └── architecture-decision-records/
```

The README describes the project's vision and established constraints.

Detailed technical decisions, contracts, and implementation specifications belong in their respective documents.

## 13. Instructions for AI Agents

Any AI agent working on this repository must treat this README as the primary source of project context.

Before implementing a feature:

1. Read this README.
2. Inspect the existing repository structure.
3. Identify the affected architectural layer.
4. Review relevant documentation under `docs/`.
5. Understand existing interfaces and dependency rules.
6. Avoid duplicating existing abstractions.
7. Identify assumptions that require validation.
8. Implement only the requested scope.
9. Run the relevant tests, lint, type checks, and build.
10. Report architectural decisions and unresolved issues.

### Mandatory restrictions

- Do not modify established architectural decisions without explaining why.
- Do not invent RosikBall API capabilities.
- Do not assume browser independence.
- Do not introduce unnecessary dependencies.
- Do not introduce a monorepo.
- Do not implement multi-room support.
- Do not couple the domain to infrastructure.
- Do not expose internal implementation details through the public API.
- Do not implement features outside the requested scope.

When requirements are ambiguous, identify the ambiguity and request clarification rather than silently making architectural decisions.

## 14. Current Development Roadmap

### Phase 1 — Project Foundation

- [x] Initialize repository with Bun.
- [x] Configure TypeScript.
- [x] Configure Vitest.
- [x] Configure ESLint.
- [x] Establish directory structure.
- [x] Establish dependency rules.
- [x] Validate build and testing workflows.

### Phase 2 — Domain and Application Design

- [ ] Research RosikBall concepts.
- [ ] Define the SDK's domain model.
- [ ] Establish the Ubiquitous Language.
- [ ] Identify application use cases.
- [ ] Define application ports.
- [ ] Document architecture decisions.

### Phase 3 — Runtime Research

- [x] Investigate the official RosikBall scripting environment.
- [x] Determine browser API dependencies.
- [x] Evaluate Node.js-native execution.
- [x] Evaluate Chromium-based execution if necessary.
- [x] Validate room lifecycle.
- [ ] Measure resource consumption.

### Phase 4 — Communication Protocol

- [x] Define REP message envelopes.
- [x] Define requests and responses.
- [x] Define event subscriptions.
- [x] Define errors and acknowledgments.
- [x] Define protocol versioning.
- [x] Establish security requirements.

### Phase 5 — SDK Implementation

- [x] Implement communication adapters.
- [x] Implement application use cases.
- [x] Implement public API.
- [x] Add unit and real integration tests.
- [x] Validate JavaScript and TypeScript consumption from Node.js and Bun.
- [ ] Decide Engine packaging and publish the initial npm release.

---

## 15. Final Project Objective

The ultimate objective is to deliver a reliable, maintainable, and developer-friendly RosikBall SDK that hides the complexity of the underlying scripting runtime.

Developers should be able to install the package, initialize a room, subscribe to events, and interact with RosikBall through a consistent and strongly typed API.

The SDK must remain modular, testable, runtime-independent, and ready to evolve as the RosikBall ecosystem and its capabilities grow.

**Build a clean foundation first. Validate assumptions. Implement only what the architecture and requirements justify.**

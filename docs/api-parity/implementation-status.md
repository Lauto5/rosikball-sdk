# Stage 8.1 Implementation & Verification Status

Tracks delivery against `docs/api-parity/coverage-matrix.md` and the groups in
`.opencode/steps/8.md` §31, with the evidence correction from Stage 8.1 H-3.

Baseline: Stage 7.1 (`e6346d1`). Stage 8/8.1 changes are intentionally
uncommitted and unpublished in this workspace.

## Status model

Implementation and verification are distinct:

| State | Meaning |
|---|---|
| `NOT_IMPLEMENTED` | No implementation exists. |
| `IMPLEMENTED` | Code is wired through the relevant layers. |
| `UNIT_VERIFIED` | Deterministic unit tests pass. |
| `CONTRACT_VERIFIED` | REP schema/handler, adapter or DTO boundary tests pass. |
| `CHROMIUM_VERIFIED` | The capability was asserted against the official host using Chromium. |
| `NODE_VERIFIED` | The capability was asserted against the official host using Node.js. |
| `PARTIAL` | Implementation or verification is incomplete. |
| `NOT_TESTED` | Insufficient evidence. |
| `BLOCKED` | Verification is blocked by a documented dependency or limitation. |

An `IMPLEMENTED` row is not a parity claim. Mocks, unit tests and adapter tests
are never counted as Chromium or Node live verification.

## Phase status

| Phase | Scope | Implementation | Verification | Notes |
|---|---|---|---|---|
| Audit | Coverage matrix, unsupported capabilities | DONE | PARTIAL | Documentation corrected; unavailable live evidence is not claimed. |
| Group A | Core room, player, game, room settings, chat, sound | IMPLEMENTED | CHROMIUM_VERIFIED (core subset) + U/C | Live assertions cover create, info, core reads, ball positions, announcements, chat, time/score, start/stop and missing-player errors. |
| Group B | Complete events API + high-frequency transport | IMPLEMENTED | UNIT_VERIFIED + CONTRACT_VERIFIED; CHROMIUM_VERIFIED (lifecycle subset) | Live Chromium asserts `playerJoin`, `gameStart` and `gameStop`; other event rows are not live-verified. |
| Group C | Field & physics | IMPLEMENTED | UNIT_VERIFIED + CONTRACT_VERIFIED | No per-operation Chromium assertions. |
| Group D | Balls, timers, HUD, areas, barriers, markers, effects, lighting, bots | IMPLEMENTED | UNIT_VERIFIED + CONTRACT_VERIFIED; CHROMIUM_VERIFIED (ball reads only) | `getBalls` and `getBallPosition` with and without an id are live-verified; `getBallProperties` is unit/contract-verified only in this stage, and other D operations are not live-verified. |
| Group E | Replays & scripted maps | IMPLEMENTED | UNIT_VERIFIED + CONTRACT_VERIFIED | No live replay/map-script assertion. |
| Group F | Legacy compatibility & HTTP clients | IMPLEMENTED | UNIT_VERIFIED + CONTRACT_VERIFIED (HTTP: unit only) | HTTP tests use mocked responses, not an official host. |
| Group G | Final audit, consumer validation, packaging | PARTIAL | PARTIAL | Not `DONE`: most capability rows still lack live-host verification. |

## Capability totals

From `coverage-matrix.md` (226 capability rows):

| Measure | Count | Calculation |
|---|---|---|
| Implemented at first public layer | 225 | SDK column `IMPLEMENTED`. |
| Not applicable | 1 | Unit conversions. |
| Unit verified (`U`) | 225 | Rows with `U` evidence in the matrix. |
| Contract verified (`C`) | 220 | Rows with `C` evidence. HTTP rows are `U` only; unit conversion has no contract. |
| Chromium verified (`CH`) | 23 | Rows with an executed live Chromium assertion. |
| Node verified (`ND`) | 0 | No live Node evidence was produced in this stage. |
| No live-host evidence | 203 | 226 − 23 `CH` rows. |
| Node adapter partial | 217 | Host-dependent rows marked `PARTIAL`; this is implementation state, not verification. |

These percentages must not be collapsed into one "parity" number. Always state
which measure is being reported.

## Evidence by domain

| Domain | Implementation | Unit | Contract | Chromium | Node | Test locations |
|---|---|---|---|---|---|---|
| Room lifecycle, core reads, game control, chat/sound | IMPLEMENTED | Verified | Verified | Verified for core subset | Not tested | `tests/unit/sdk/RosikBall.test.ts`, `engine/tests/unit/rep-request-handler.test.ts`, `engine/tests/integration/chromium.integration.test.ts`, `tests/integration/sdk.integration.test.ts` |
| Events and transport | IMPLEMENTED | Verified | Verified | Lifecycle events only | Not tested | `engine/tests/unit/room-event-bridge.test.ts`, `engine/tests/unit/websocket-connection.test.ts`, live integration files above |
| Field, physics, balls and advanced gameplay | IMPLEMENTED | Verified | Verified | Ball reads only | Not tested | `engine/tests/unit/rep-request-handler.test.ts`, `engine/tests/unit/legacy-host-room-port.test.ts` |
| Replays and scripted maps | IMPLEMENTED | Verified | Verified | Not tested | Not tested | `engine/tests/unit/rep-websocket-server.test.ts`, `engine/tests/unit/rep-request-handler.test.ts` |
| Legacy compatibility | IMPLEMENTED | Verified | Verified | Not tested | Not tested | `engine/tests/unit/legacy-host-room-port.test.ts` |
| HTTP League/Player clients | IMPLEMENTED | Verified | Not applicable (mocked HTTP) | Not applicable | Not applicable | `tests/unit/**` HTTP client tests |
| REP backpressure | IMPLEMENTED | Verified | Verified | No live saturation test | Not tested | `engine/tests/unit/websocket-connection.test.ts` |

## H-1 backpressure status

- Critical and non-critical event names are classified centrally in
  `engine/src/transport/websocket/eventPolicy.ts`.
- Critical events are queued in a bounded FIFO and close with code `1013` on
  overflow. Normal/high-frequency events have an explicit drop policy.
- Sequence advances on every event attempt, making drops observable as gaps.
- Requests/responses bypass event backpressure.
- Counters are exposed via `WebSocketConnection.getBackpressureStats()` and
  `RepWebSocketServer.getDiagnostics()`.
- Evidence is unit/contract only. No live saturation run is claimed.

## H-2 getBallPosition status

Official documentation and host behaviour establish:

- `getBallPosition()` returns the first ball's position (`{x, y, z}`).
- `getBallPosition(id)` selects that ball and also returns only its position
  (`{x, y, z}`); use `getBallProperties(id)` for the full snapshot.
- Unknown ids return `null`; a missing first ball returns `null`.

The SDK exposes both TypeScript overloads, REP forwards `{ ballId }`, and the
legacy adapter returns a validated vector for either form. Unit and contract
tests cover no id, valid id, unknown id, `null`, invalid structure, extra host
properties and parameter validation. Live Chromium coverage asserts both forms.

## Known limitations

- `playerChat` return-false cancellation is impossible over asynchronous REP
  events; the event is observational only.
- Node fatal-failure detection and clean teardown are host limitations.
- Node live parity was not executed; no row is `NODE_VERIFIED`.
- Most operations have no per-operation Chromium assertion. Their adapter is
  wired and unit/contract-tested, but they are not parity claims.
- HTTP clients are verified with mocked responses, not against the live HTTP
  APIs in this stage.
- Official npm publication remains out of scope.

## Verification record

| Check | Command | Result |
|---|---|---|
| TypeScript (Engine) | `cd engine && bun run typecheck` | PASS |
| TypeScript (SDK) | `bun run typecheck` | PASS |
| Lint | `bun run lint` | PASS |
| Build | `bun run build` | PASS |
| SDK unit tests | `bun run test` | PASS |
| Engine/REP unit tests | `cd engine && bunx vitest run -c vitest.config.ts` | PASS |
| Consumer exports | `bun run test:consumer` | PASS |
| Chromium live integration | `RUN_CHROMIUM_INTEGRATION=1 ... vitest run engine/tests/integration/chromium.integration.test.ts` | PASS |
| SDK live integration (Chromium) | `RUN_SDK_INTEGRATION=1 ... vitest run tests/integration/sdk.integration.test.ts` | PASS |
| Node live integration | Not executed | `ND` not claimed |

The final hardening report records the exact commands and results for this
workspace. A check is not evidence for an operation it does not exercise.

## Definition of done for each group

1. Neutral contract + REP schema + Engine operation + SDK public method/event.
2. Unit tests for validation, serialization, DTO mapping, errors and lifecycle.
3. Contract tests at REP/adapter boundaries.
4. Live Chromium evidence for the operation before marking it
   `CHROMIUM_VERIFIED`.
5. Explicit Node state: implemented, unsupported, blocked or not tested.
6. Coverage matrix evidence updated per capability.

Group G remains `PARTIAL` until the unverified rows have real host evidence or a
documented blocked/unsupported reason.

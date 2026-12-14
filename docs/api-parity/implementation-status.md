# Stage 8 Implementation Status

Tracks delivery against `docs/api-parity/coverage-matrix.md` and the groups in
`.opencode/steps/8.md` §31.

Baseline: Stage 7.1 (`e6346d1`). Stage 8 changes are intentionally uncommitted
and unpublished.

## Phase status

| Phase | Scope | Status |
|---|---|---|
| Audit | Coverage matrix, unsupported capabilities | DONE |
| Group A | Core room, player, game, room settings, chat, sound | IMPLEMENTED (Node PARTIAL) |
| Group B | Complete events API + high-frequency transport | IMPLEMENTED (Node PARTIAL) |
| Group C | Field & physics | IMPLEMENTED (Node PARTIAL) |
| Group D | Balls, timers, HUD, areas, barriers, markers, effects, lighting, bots | IMPLEMENTED (Node PARTIAL) |
| Group E | Replays & scripted maps | IMPLEMENTED (Node PARTIAL) |
| Group F | Legacy compatibility & HTTP clients | IMPLEMENTED (Node PARTIAL) |
| Group G | Final audit, consumer validation, packaging | DONE |

## Capability totals

From `coverage-matrix.md` (226 capability rows, first public-facing layer):

- Implemented: 225.
- Partial: 0 at the first public layer.
- Missing: 0.
- Unsupported: 0 at the first public layer; runtime-specific limitations are
  listed in `unsupported-capabilities.md`.
- Not applicable: 1 (unit conversions).
- Not tested: 0 at the public layer. Live Chromium room creation/core was run;
  broader per-domain live suites still require network access and the official
  host.
- Node: explicitly `PARTIAL` for legacy-host-dependent rows; no full parity
  claim.

## Implemented surface

- Single-room lifecycle with runtime-agnostic ports (Chromium default, Node
  experimental), lifecycle reuse and cleanup.
- REP v1 local WebSocket transport with token handshake, request correlation,
  typed errors, binary replay transfer and bounded high-frequency events.
- Full room creation config and A.4/A.5 controls: player administration, bans,
  reorder, mute, AFK, captains, room admins, teams lock, suspensions, badges,
  energy; fields, maps, HBS/default stadiums and kick-rate limits.
- A.6 room settings: name, public, password, max players 2–24, Discord invite,
  platforms and league.
- A.7 chat and sound: styled/targeted announcements, host chat and official
  sounds with volume, pitch and position.
- Full `PlayerSnapshot` shape. `owner` remains a deprecated alias of
  `roomAdmin`; numeric team aliases `0/1/2` normalize at the REP boundary.
- Group B events: room link, players (join/leave/kicked/chat/team/admin/AFK),
  teams lock, league change/match/published, game lifecycle, stadium, kick rate,
  goals, ball kick/touch, victory, positions reset, game tick, energy pad,
  timers, ball/player areas, buttons, input, activity, contact, suspension end
  and wall jump.
- Group C field and physics: disc/ball property reads and writes, player disc
  teleports and physics, team colours, flag constants, goals, zones, 3D objects,
  scoreboards, notices, spawns, avatars, colours, looks, three-men, kickoff
  touch, no-waller, energy rules, goal color/team, cards and `scoreGoal`.
- Group D advanced gameplay: multi-ball, timers, HUD widgets with SVG path
  icons, areas and points, barriers and markers, per-player effects, lighting,
  and bots with targets, aim and hints.
- Group E replays: `startRecording`, binary `stopRecording`, binary `saveReplay`,
  map-script management and typed transfer errors.
- Group F legacy compatibility and independent League/Player HTTP clients with
  validation, timeouts, aborts and `RosikBallHttpError`.

## Known limitations

- `playerChat` return-false cancellation is impossible over asynchronous REP
  events; the event is observational only.
- Node fatal-failure detection and clean teardown are host limitations.
- Node runtime parity for newly added operations remains partial and requires
  real integration evidence per operation.
- Live Chromium room creation, core reads, announcements, chat, time/score
  limits, start/stop, missing-player errors and shutdown were executed
  successfully. Broader per-domain Chromium suites and Node live integration
  were not executed in the final audit environment.
- Official npm publication remains pending a packaging/legal decision; the
  Engine is a separate `@rosikball/engine` package.

## Definition of done for each group

1. Neutral contract + REP schema + Engine operation + SDK public method/event.
2. Chromium adapter wired and observed with a real host integration test.
3. Node behavior stated explicitly (implemented / unsupported / untested).
4. Unit tests for validation, serialization, DTO mapping, errors, lifecycle.
5. Coverage matrix row updated with evidence.

Group G adds consumer evidence for TypeScript, JavaScript, ESM, CJS, Node and
Bun package exports through `bun run test:consumer` and the files under
`examples/`. An external project installed from `npm pack` also verified both
ESM and CJS exports.

## Verification record

Executed in the Stage 8 workspace:

| Check | Command | Result |
|---|---|---|
| TypeScript | `bun run typecheck` | PASS |
| Lint | `bun run lint` | PASS |
| Build | `bun run build` | PASS |
| SDK tests | `bun run test` | 58 passed, 1 skipped |
| Engine/REP tests | `cd engine && NODE_OPTIONS="--require /tmp/polyfill.cjs" bunx vitest run -c vitest.config.ts` | 80 passed, 5 skipped |
| Consumer exports | `bun run test:consumer` | PASS (Node ESM, Node CJS, Bun ESM, TypeScript) |
| External package | `npm pack` + `npm install` in a temporary project | PASS (ESM and CJS imports) |
| Chromium live integration | `NODE_OPTIONS="--require /tmp/polyfill.cjs" RUN_SDK_INTEGRATION=1 ROSIKBALL_CHROMIUM_EXECUTABLE=<cached chrome> bunx vitest run tests/integration/sdk.integration.test.ts` | PASS (1 test, real room) |
| Node live integration | Not executed | Not claimed |
| npm publication | Not executed | Out of scope |

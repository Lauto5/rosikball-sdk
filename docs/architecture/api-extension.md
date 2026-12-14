# Extending the API

Every capability must travel through the same runtime-agnostic pipeline. Do not
call Chromium, Playwright, a host object, or a Node private field from the SDK.

```text
public SDK method/event
  -> REP request/event schema
  -> Engine request handler
  -> neutral Engine operation
  -> HostRoomPort contract
  -> runtime adapter (Chromium reference, Node experimental)
```

HTTP League/Player APIs are the exception: they are independent clients and
must not import Engine or REP code.

## 1. Define the neutral contract

1. Add or extend a neutral DTO in `engine/src/application/ports/contracts.ts`
   and `engine/src/room/snapshots.ts`. Use plain JSON-serializable values only.
2. Add the operation to `HostRoomPort` and `RepEngineOperations`. Do not expose
   live host objects, functions, DOM nodes, sockets or `conn` as a network
   address.
3. Keep runtime-specific details out of the contract. Represent unsupported
   behavior explicitly instead of simulating success.
4. Mirror the public DTO in `src/domain/entities/` and extend the mapper in
   `src/application/mappers/room.ts`.

## 2. Define REP v1 messages and validation

1. Add request/response/event types in
   `engine/src/protocol/rep/messages.ts`.
2. Add strict runtime validation in `engine/src/protocol/rep/schemas.ts`:
   reject unknown keys where practical, enforce string/array/object limits,
   validate colors, points, ids and SVG path data.
3. Add the method to `createRepRequestHandler.ts` and map protocol errors to
   stable `RepErrorCode` values.
4. Do not break the existing REP v1 envelope. A breaking change needs a new
   version and compatibility tests. Binary payloads use the framed transfer
   mechanism, never a base64 JSON field.

## 3. Wire both runtimes

1. Add the Chromium adapter call in
   `engine/src/runtime/chromium/ChromiumHost.ts` and
   `LegacyHostRoomPort.ts`.
2. Add the Node behavior in `engine/src/runtime/adapters/LegacyHostRoomPort.ts`
   or its host bridge. If legacy Node cannot support the call, return a typed
   unsupported error and document the limitation.
3. Forward events through `engine/src/room/eventBridge.ts`, preserving the
   official payload and using snapshots.
4. Never route HTTP integrations through the Engine.

## 4. Add public SDK surface

1. Add the method/event to `src/sdk/Room.ts` or `RosikBall.ts` and export the
   public types from `src/index.ts`.
2. Use `execute()` for queued actions, `request()` for queries and
   `requestBinary()` only for framed binary transfers.
3. Check current player state for player-targeted actions so missing players
   become `PlayerNotFoundError`, not a silent success.
4. Validate local-only rules before REP (for example room config); leave
   value-level host validation in the REP schema.

## 5. Tests and evidence

Add tests at every layer touched:

- REP schema: valid/invalid params, unknown keys, limits and serialization.
- REP handler: routing, errors, correlation and binary transfer.
- Engine: operation behavior, events, cleanup, room reuse and shutdown.
- SDK: mapping, errors, queue semantics, lifecycle and listener cleanup.
- Transport: large payloads, timeout, disconnect and backpressure.
- Runtime: Chromium integration evidence for supported capabilities; explicit
  Node evidence or limitation.
- Consumer examples: TypeScript, JavaScript, ESM, CJS, Node and Bun.

A feature is only `IMPLEMENTED` after end-to-end evidence. Update
`docs/api-parity/coverage-matrix.md`, `implementation-status.md` and, when
limited, `unsupported-capabilities.md` in the same change.

## 6. Documentation rules

Document parameters, return values, errors, events, examples, restrictions,
runtime differences and compatibility. Never document a method as available
before all layers are wired. Never describe HaxBall behavior as RosikBall
behavior without checking the official RosikBall scripting documentation.

## 7. Architecture invariants

- SDK Application must not depend on the concrete Engine.
- Engine Core must not depend on Chromium or Node concretes.
- Runtime adapters depend inward on ports, never the reverse.
- Domain DTOs are detached and serializable.
- No unbounded queues; high-frequency events use bounded, explicit drop
  behavior.
- No npm publication, commits or pushes are part of this stage.

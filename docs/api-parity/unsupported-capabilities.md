# Unsupported & Limited Capabilities

Real limitations that must be represented explicitly, never simulated as
success. Source of truth for the `UNSUPPORTED` / `NOT_APPLICABLE` / `PARTIAL`
states in `coverage-matrix.md`.

## Runtime

| Capability | Runtime | Reason | Representation |
|---|---|---|---|
| Fatal failure detection | Node | The native host runs in-process; death/loss of responsiveness cannot be observed reliably. | `RuntimeHealth.failureDetection = "unsupported"`; `onFailure` may never fire. |
| Clean room teardown | Node | The native host only exposes private hooks (`game._teardown`, `room._close`); teardown residue is possible. | Documented as experimental in `docs/runtime/node-poc.md`. |
| Guaranteed event delivery at 120 Hz | Node | No verified transport guarantees. | High-frequency events are best-effort and subject to the REP drop policy. |
| Full functional parity | Node | The legacy host adapter cannot prove the same behavior as Chromium for every operation. | Individual matrix rows stay `PARTIAL`; no parity claim is made. |

## REP transport

| Capability | Reason | Representation |
|---|---|---|
| Chat cancellation | REP events are asynchronous; a listener cannot return a value to the host before the message is published. | `playerChat` is observational only; original host handlers keep their `return false`. |
| At-least-once event delivery | Events are state notifications, not a durable log. | Delivery is at-most-once. Sequence numbers advance for every event attempt, including dropped events; clients must read authoritative state after gaps/slow periods. |
| Guaranteed delivery for slow consumers | The Engine must not block the host or grow an unbounded queue for one client. | Non-critical events are dropped under saturation. Critical events use a bounded FIFO (default 1 MiB / 1,024 events); overflow closes the connection with code `1013`. Requests and responses are never dropped. |
| Exactly-once or replayable events | REP v1 has no durable log, acknowledgements or replay. | No replay after a gap or disconnection; reconnect starts a new sequence space. |
| Binary payloads over the JSON channel | REP v1 JSON is for control messages. | Replays use framed binary transfers with transfer id, size, SHA-256 and a 16 MiB cap. |
| Script execution sandbox | Managing map scripts is not the same as running arbitrary scripts. | Only public management calls; no sandbox without a separate architectural decision. |

## Environment / host

| Capability | Reason | Representation |
|---|---|---|
| Browser download from `saveReplay` | Downloads are a browser-tab behavior; Node has no equivalent. | Preserve bytes and expose `saveReplay`; do not fake a download. |
| `reclaimKey` / `auth` / `conn` exposure | Sensitive identifiers; `conn` is opaque and must never become a network address. | `getReclaimKey()` is explicit and sensitive; `auth`/`conn` are snapshots and are never logged. |
| HTTP League/Player APIs | Not `Room` methods; separate integrations. | `RosikBallLeagueClient` and `RosikBallPlayerClient` are independent from the Engine and REP. |
| Adventure/HaxBall calls absent from RosikBall | The host does not expose them. | Do not assume HaxBall parity; do not invent host methods. |
| Geo override / room tokens / captchas | Explicitly outside the scripting API. | Do not implement. |
| Unit conversions | Not host scripting capabilities. | `NOT_APPLICABLE`; consumers use ordinary numeric conversions. |

## Evolutionary

These may become supported once the documented prerequisite is met; they are
listed here so they are not silently promised.

- Node runtime parity for newly added operations: requires real integration
  evidence, not unit tests alone.
- Synchronous `onPlayerChat` cancellation: requires a request/response hook
  that can answer inside the host callback.
- Stronger event-delivery guarantees: require a durable/acknowledged transport
  rather than best-effort WebSocket events.
- Node integration evidence for every newly added operation: live Chromium
  covers the core room flow, but Node remains experimental.

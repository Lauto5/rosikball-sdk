# Bug Investigation — Host Detected as Minimized

## Context

The `rosikball-sdk` successfully creates a real RosikBall room using the official host running inside Node.js, without Chromium or a real browser window.

However, when another player attempts to join the room, RosikBall displays the following message:

> The host has the game window minimized.

The room is created successfully and its invite link is published, but external players cannot join.

## Objective

Identify the exact mechanism used by the official RosikBall host to determine whether its window/page is minimized or visible, and implement the correct compatibility behavior in our headless Node.js environment.

## Investigation

Inspect the official host bootstrap and the runtime implementation.

Search for:

- `document.hidden`
- `document.visibilityState`
- `visibilitychange`
- `document.hasFocus()`
- `window.focus()`
- `window.blur()`
- `focus` and `blur` events
- Page Visibility API
- Any custom host activity or visibility heartbeat.
- Any signaling/lobby message that communicates host availability.

Inspect these project components:

- `engine/src/runtime/environment/createWindow`
- `engine/src/runtime/environment/HeadlessEnvironment`
- Related DOM and document adapters.
- Official host bootstrap loaded by `loadHost`.

Determine exactly which condition causes the lobby to consider the host minimized.

## Implementation requirements

1. Implement the minimum browser compatibility behavior required by the official host.
2. Ensure the headless runtime reports a consistent, active visibility state if that is what the official host requires.
3. Implement the necessary event behavior rather than only changing property values.
4. Avoid introducing Chromium, Puppeteer, Playwright or Selenium.
5. Do not modify or bypass the RosikBall lobby's server-side protections.
6. Do not simulate successful player connections.

## Tests

Add tests verifying:

- Initial visibility state.
- `document.hidden` consistency with `document.visibilityState`.
- `document.hasFocus()` behavior, if required.
- Visibility and focus event behavior, if required.
- Compatibility with the official host.

## End-to-end validation

Use the actual SDK and official RosikBall host:

1. Create a room.
2. Obtain its invite link.
3. Attempt to join from a separate real RosikBall client.
4. Verify that the lobby accepts the host as active.
5. Verify that the player actually enters the room.
6. Verify that `onPlayerJoin` reaches the SDK.
7. Close the room and verify clean Engine shutdown.

A room being created successfully is not sufficient evidence of a fix.

## Constraints

- Do not make commits.
- Preserve the existing architecture.
- Do not introduce unnecessary abstractions.
- Do not make unrelated changes.
- Report the root cause, files modified, tests executed and actual end-to-end results.

If the issue is caused by a different mechanism, document the evidence before implementing a workaround.

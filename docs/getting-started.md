# Getting started

This guide helps you run the SDK from the repository. The package is not yet published as a supported npm release, so these instructions use the workspace and the external-consumer validation setup.

## 1. Requirements

- Node.js `>=20.19.0`. The Engine is always a Node.js child process.
- Bun for workspace installation and scripts.
- Chrome or Chromium installed on the machine.
- Network access to RosikBall's official application, assets and signaling endpoints.
- Approximately 1 GB of available RAM for the Chromium host based on current local testing. Leave additional memory for the consumer application and operating system.

The SDK consumer may run under Node.js or Bun. Using Bun does not remove the Node.js requirement for the Engine child process.

## 2. Install the repository workspace

Clone the repository and install its workspace dependencies:

```bash
git clone https://github.com/Lauto5/rosikball-sdk.git
cd rosikball-sdk
bun install
```

The Engine uses `playwright-core`, which does not download a browser automatically. Install a compatible Chromium using Playwright's browser installer:

```bash
bunx playwright install chromium
```

If you manage Chrome/Chromium yourself, skip the browser download and set `ROSIKBALL_CHROMIUM_EXECUTABLE` to the absolute executable path.

On Linux, the browser may require system shared libraries. If Chromium fails to launch, inspect the Playwright/Chromium error and install the missing OS dependencies for your distribution. Do not disable the browser sandbox as a generic troubleshooting step.

## 3. Create a room

```ts
import { RosikBall } from "rosikball-sdk";

const bot = new RosikBall({ logLevel: "info" });

try {
  const room = await bot.createRoom({
    name: "SDK playground",
    maxPlayers: 16,
    public: true,
  });

  console.log("Room link:", room.link);
  console.log("Room info:", await room.getInfo());

  room.on("playerJoin", (player) => {
    console.log("Player joined:", player.name, player.id);
  });

  room.on("playerLeave", ({ player, reason }) => {
    console.log("Player left:", player.name, reason);
  });

  await room.sendAnnouncement("The room is ready!", null, {
    type: "success",
    bold: true,
  });

  // Keep your application alive while the room is in use.
  await new Promise<void>((resolve) => {
    process.once("SIGINT", resolve);
    process.once("SIGTERM", resolve);
  });
} finally {
  await bot.close();
}
```

Use `finally` to ensure that the room, Engine and Chromium browser are closed even if application code throws.

## 4. Configure Chromium

The default Engine entrypoint selects Chromium. Relevant environment variables:

| Variable | Purpose |
| --- | --- |
| `ROSIKBALL_RUNTIME` | Runtime selection. Defaults to `chromium`; set to `node` only to test the experimental native runtime. |
| `ROSIKBALL_CHROMIUM_EXECUTABLE` | Explicit Chrome/Chromium executable path. |
| `ROSIKBALL_CHROMIUM_URL` | Override the official application URL. Default: `https://rosikball.com/?headless=1`. |
| `ROSIKBALL_CHROMIUM_NO_SANDBOX` | Set to `1` to add `--no-sandbox`. Use only in a controlled environment where the security implications are understood. |
| `ROSIKBALL_CHROMIUM_LOG_LEVEL` | Chromium logs: `debug`, `info`, `warn`, `error`. |
| `ROSIKBALL_LOG_LEVEL` | Fallback log-level setting used by the Chromium runtime. |

The SDK's `logLevel` option controls parent-process logs. Chromium has its own log-level environment variable.

Example:

```bash
ROSIKBALL_CHROMIUM_EXECUTABLE=/usr/bin/chromium \
ROSIKBALL_CHROMIUM_LOG_LEVEL=debug \
bun run playground.ts
```

## 5. Run a real consumer project

The supported development validation is to consume the built SDK from a separate project, not to import internal files from this repository.

Until Engine packaging is finalized, use the local workspace/package artifact workflow from the repository's external-consumer validation notes. Do not publish the package or assume a plain npm installation works yet.

## 6. Troubleshooting

### Chromium executable not found

Install Chromium with `bunx playwright install chromium`, or set `ROSIKBALL_CHROMIUM_EXECUTABLE` to a valid executable file.

### Chromium launches but the room is not created

Set `ROSIKBALL_CHROMIUM_LOG_LEVEL=debug`. Inspect navigation, host initialization, room creation and page errors. Confirm the machine can reach the official RosikBall site and its signaling endpoints.

### The room appears but players cannot join

Verify that the Engine process remains alive and that the Chromium host continues producing snapshots. Do not diagnose this as a visibility issue without evidence. Capture the browser and host logs and reproduce with a real external client.

### Engine cannot find Node.js

Install Node.js >=20.19 and ensure the real Node executable is on PATH. When running the consumer under Bun, the Engine still requires Node.js.

### Shutdown leaves browser processes

Always await `bot.close()`. If the problem is reproducible, report the operating system, Node version, Chromium version and Engine logs. Do not manually kill processes as the normal shutdown mechanism.

## Next

Read the [Public API reference](sdk/public-api.md) and [Room control guide](guides/room-control.md).

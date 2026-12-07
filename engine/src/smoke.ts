import { RosikBallEngine } from "./Engine.js";

/**
 * Manual smoke test. Requires network access and:
 *   node --experimental-network-imports --import tsx/esm src/smoke.ts
 */
const runtime =
  process.env.ROSIKBALL_RUNTIME === "node" ? "node" : "chromium";
const engine = new RosikBallEngine({ runtime, search: "?headless=1" });
let closing = false;

async function shutdown(): Promise<void> {
  if (closing) return;
  closing = true;
  await engine.close();
}

process.on("SIGINT", () => {
  void shutdown().finally(() => process.exit(0));
});

try {
  console.log("[smoke] initializing engine…");
  await engine.initialize();
  console.log("[smoke] host ready, creating room…");
  const room = await engine.createRoom({
    roomName: process.env.ROOM_NAME ?? "RosikBall Engine smoke test",
    maxPlayers: Number(process.env.MAX_PLAYERS ?? 12),
    public: false,
  });

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const link = room.getInfo().roomLink;
    if (link) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  const info = room.getInfo();
  console.log("[smoke] room code:", info.roomCode);
  console.log("[smoke] room link:", info.roomLink);
  console.log("[smoke] running:", info.gameRunning);
  console.log("[smoke] keeping the room alive for 30 s…");
  await new Promise((resolve) => setTimeout(resolve, 30_000));
  console.log("[smoke] shutting down…");
  await shutdown();
  console.log("[smoke] done");
} catch (error) {
  console.error("[smoke] failed:", error);
  await shutdown();
  process.exitCode = 1;
}

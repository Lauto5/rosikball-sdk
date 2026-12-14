import { chromium, type Browser } from "playwright-core";
import { describe, expect, it } from "vitest";

import { RosikBallEngine } from "../../src/Engine.js";
import { resolveChromiumExecutable } from "../../src/runtime/chromium/ChromiumHost.js";

/**
 * Opt-in Chromium runtime test. Requires:
 *   RUN_CHROMIUM_INTEGRATION=1
 *   ROSIKBALL_CHROMIUM_EXECUTABLE=/path/to/chrome (or Playwright-installed Chromium)
 * and network access to https://rosikball.com.
 *
 * It starts the Chromium host, creates a real room, then joins that room from a
 * second real Chromium client and verifies the SDK sees the player.
 */
const enabled = process.env.RUN_CHROMIUM_INTEGRATION === "1";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe.skipIf(!enabled)("Chromium host integration", () => {
  it("creates a room and accepts a player from a second Chromium client", async () => {
    const executablePath = resolveChromiumExecutable(
      process.env.ROSIKBALL_CHROMIUM_EXECUTABLE,
    );
    const engine = new RosikBallEngine({
      runtime: "chromium",
      chromium: { executablePath, roomLinkTimeoutMs: 60_000 },
    });
    let clientBrowser: Browser | null = null;

    try {
      await engine.initialize();
      expect(engine.getState()).toBe("READY");

      const room = await engine.createRoom({
        roomName: "RosikBall Chromium integration test",
        maxPlayers: 8,
        public: false,
      });
      expect(room.getInfo().roomCode.length).toBeGreaterThan(0);
      expect(room.getInfo().roomLink).toMatch(/^https:\/\/rosikball\.com\/\?join=/);
      expect(room.getInfo().gameRunning).toBe(false);

      const position = await room.getBallPosition();
      expect(position).toMatchObject({
        x: expect.any(Number),
        y: expect.any(Number),
        z: expect.any(Number),
      });
      const balls = await room.getBalls();
      expect(balls.length).toBeGreaterThan(0);
      const firstBall = balls[0];
      if (!firstBall) throw new Error("The official host did not expose a ball.");
      await expect(room.getBallPosition(firstBall.id)).resolves.toMatchObject({
        x: expect.any(Number),
        y: expect.any(Number),
        z: expect.any(Number),
      });
      await expect(room.getBallPosition("missing-ball-id")).resolves.toBeNull();

      let joinedPlayerId: string | null = null;
      const unsubscribeJoin = room.onEvent((event) => {
        if (event.event !== "room.playerJoin") return;
        const data = event.data as { id?: unknown };
        if (typeof data.id === "string") joinedPlayerId = data.id;
      });

      clientBrowser = await chromium.launch({ executablePath, headless: true });
      const clientPage = await clientBrowser.newPage();
      await clientPage.goto("https://rosikball.com/?headless=1", {
        waitUntil: "domcontentloaded",
        timeout: 60_000,
      });
      await clientPage.waitForFunction(
        () => {
          const game = (window as unknown as Record<string, any>).rosikball;
          return !!game && typeof game.joinRoom === "function";
        },
        null,
        { timeout: 60_000, polling: 250 },
      );

      const roomCode = room.getInfo().roomCode;
      await clientPage.evaluate((code) => {
        (window as unknown as Record<string, any>).rosikball.joinRoom(
          code,
          {},
          { transport: "online" },
        );
      }, roomCode);

      let joined = false;
      const joinDeadline = Date.now() + 30_000;
      while (!joined && Date.now() < joinDeadline) {
        joined = await clientPage
          .evaluate(() => {
            const game = (window as unknown as Record<string, any>).rosikball;
            const status = game?.netStatus?.();
            return Boolean(
              status &&
              (status.joined === true ||
                status.state === "connected" ||
                (Array.isArray(status.players) && status.players.length > 0)),
            );
          })
          .catch(() => false);
        if (!joined) await sleep(500);
      }
      expect(joined).toBe(true);

      const playerDeadline = Date.now() + 15_000;
      while (
        (engine.getPlayers()?.length ?? 0) === 0 &&
        Date.now() < playerDeadline
      ) {
        await sleep(250);
      }
      expect(engine.getPlayers()?.length ?? 0).toBeGreaterThan(0);
      unsubscribeJoin();
      expect(joinedPlayerId).not.toBeNull();
      if (!joinedPlayerId) throw new Error("The room did not emit playerJoin.");
      await expect(room.getPlayer(joinedPlayerId)).resolves.toMatchObject({
        id: joinedPlayerId,
      });

      await expect(
        room.executeAction({
          type: "sendAnnouncement",
          message: "Chromium integration announcement",
          targetId: null,
          options: { type: "info" },
        }),
      ).resolves.toEqual({ queued: true });
    } finally {
      await clientBrowser?.close();
      await engine.close();
    }

    expect(engine.getState()).toBe("STOPPED");
  }, 240_000);
});

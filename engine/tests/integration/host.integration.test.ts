import { describe, expect, it } from "vitest";

import { RosikBallEngine } from "../../src/Engine.js";

/**
 * Opt-in integration test. Requires:
 *   RUN_ENGINE_INTEGRATION=1
 *   NODE_OPTIONS=--experimental-network-imports
 * and network access to https://rosikball.com.
 *
 * It boots the official host and creates a real WebRTC room.
 */
const enabled = process.env.RUN_ENGINE_INTEGRATION === "1";

describe.skipIf(!enabled)("official host integration", () => {
  it(
    "boots the host, creates a room and shuts down",
    async () => {
      const engine = new RosikBallEngine({ runtime: "node", search: "?headless=1" });
      try {
        await engine.initialize();
        expect(engine.getState()).toBe("READY");

        const room = await engine.createRoom({
          roomName: "RosikBall Engine integration test",
          maxPlayers: 12,
          public: false,
        });

        const deadline = Date.now() + 30_000;
        while (!room.getInfo().roomLink && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }

        expect(room.getInfo().roomCode.length).toBeGreaterThan(0);
        expect(room.getInfo().roomLink).toBeTruthy();
        expect(engine.getState()).toBe("RUNNING");
      } finally {
        await engine.close();
      }
      expect(engine.getState()).toBe("STOPPED");
    },
    180_000,
  );
});

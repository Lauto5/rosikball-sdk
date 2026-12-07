import { describe, expect, it } from "vitest";

import { RepClient } from "../../src/client/index.js";
import { RosikBallEngine } from "../../src/Engine.js";

/**
 * Opt-in end-to-end test of the official host through REP:
 *   RUN_ENGINE_INTEGRATION=1
 *   NODE_OPTIONS=--experimental-network-imports
 * Requires network access to https://rosikball.com and takes ~1-2 minutes.
 */
const enabled = process.env.RUN_ENGINE_INTEGRATION === "1";

describe.skipIf(!enabled)("REP Engine integration", () => {
  it(
    "serves status, room info, players, close and events through a real REP client",
    async () => {
      const engine = new RosikBallEngine({ runtime: "node", search: "?headless=1" });
      let client: RepClient | null = null;
      try {
        await engine.initialize();

        const server = await engine.startRepServer({ port: 0 });
        expect(server.url.startsWith("ws://127.0.0.1:")).toBe(true);
        expect(server.token.length).toBeGreaterThan(20);

        client = new RepClient({ url: server.url, token: server.token });
        await client.connect();

        await expect(client.request("engine.ping")).resolves.toMatchObject({ pong: true });
        await expect(client.request("engine.getStatus")).resolves.toMatchObject({
          state: "READY",
          roomCreated: false,
        });
        await expect(client.request("room.getInfo")).rejects.toMatchObject({ code: "ROOM_NOT_FOUND" });

        const events: string[] = [];
        client.onAnyEvent((_data, meta) => events.push(meta.event));

        const room = await engine.createRoom({
          roomName: "REP Engine integration test",
          maxPlayers: 12,
          public: false,
        });

        const deadline = Date.now() + 30_000;
        while (!room.getInfo().roomLink && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
        expect(room.getInfo().roomLink).toBeTruthy();

        const status = (await client.request("engine.getStatus")) as {
          state: string;
          roomCreated: boolean;
          connected: boolean;
        };
        expect(status.state).toBe("RUNNING");
        expect(status.roomCreated).toBe(true);
        expect(status.connected).toBe(true);

        const info = (await client.request("room.getInfo")) as {
          roomCode: string;
          roomLink: string;
          gameRunning: boolean;
          playerCount: number;
        };
        expect(info.roomCode).toBe(room.getInfo().roomCode);
        expect(info.roomLink).toBe(room.getInfo().roomLink);
        expect(typeof info.gameRunning).toBe("boolean");
        expect(info.playerCount).toBeGreaterThanOrEqual(0);

        const players = await client.request<unknown[]>("room.getPlayers");
        expect(Array.isArray(players)).toBe(true);

        await expect(
          client.request("room.sendAnnouncement", {
            message: "REP integration announcement",
            options: { type: "info", bold: true },
          }),
        ).resolves.toEqual({ queued: true });
        await expect(client.request("room.sendChat", { message: "REP integration chat" })).resolves.toEqual({
          queued: true,
        });
        await expect(client.request("room.setTimeLimit", { minutes: 5 })).resolves.toEqual({ queued: true });
        await expect(client.request("room.setScoreLimit", { goals: 3 })).resolves.toEqual({ queued: true });
        await expect(client.request("room.startGame")).resolves.toEqual({ queued: true });
        await expect(client.request("room.stopGame")).resolves.toEqual({ queued: true });
        await expect(
          client.request("room.setPlayerTeam", { playerId: "missing-player", team: "red" }),
        ).rejects.toMatchObject({ code: "PLAYER_NOT_FOUND" });
        await expect(
          client.request("room.setPlayerAdmin", { playerId: "missing-player", admin: true }),
        ).rejects.toMatchObject({ code: "PLAYER_NOT_FOUND" });

        await expect(client.request("room.close")).resolves.toEqual({ closed: true });
        await expect(client.request("engine.getStatus")).resolves.toMatchObject({
          state: "READY",
          roomCreated: false,
        });
        await expect(client.request("room.close")).resolves.toEqual({ closed: false });

        await client.disconnect();
        expect(client.connected).toBe(false);
        client = null;
      } finally {
        await client?.disconnect().catch(() => undefined);
        await engine.close();
      }
      expect(engine.getState()).toBe("STOPPED");
    },
    180_000,
  );
});

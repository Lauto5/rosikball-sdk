import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

import { PlayerNotFoundError, RoomClosedError } from "../../src/domain/errors/SdkError";
import { RosikBall } from "../../src/sdk/RosikBall";

const RUN_INTEGRATION = process.env.RUN_SDK_INTEGRATION === "1";

function engineChildPids(): number[] {
  try {
    const output = execFileSync("ps", ["-o", "pid=,args=", "--ppid", String(process.pid)], {
      encoding: "utf8",
    });
    return output
      .split("\n")
      .filter((line) => line.includes("engine-server.js") || line.includes("engine-server.ts"))
      .map((line) => Number(line.trim().split(/\s+/)[0]))
      .filter((pid) => Number.isInteger(pid) && pid > 0);
  } catch {
    return [];
  }
}

async function waitFor(predicate: () => boolean, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return predicate();
}

describe.skipIf(!RUN_INTEGRATION)("public SDK integration", () => {
  it(
    "creates a real room, queries it, closes it and terminates the engine",
    async () => {
      const sdk = new RosikBall({
        startupTimeout: 180_000,
        shutdownTimeout: 20_000,
        logLevel: process.env.SDK_LOG === "1" ? "debug" : "silent",
      });

      try {
        const name = `SDK ${Date.now().toString(36)}`.slice(0, 32);
        const room = await sdk.createRoom({ name, maxPlayers: 4 });
        expect(sdk.state).toBe("RUNNING");
        expect(room.link).toMatch(/^https?:\/\//);
        expect(engineChildPids().length).toBeGreaterThan(0);

        const info = await room.getInfo();
        expect(info.roomCode.length).toBeGreaterThan(0);
        expect(info.playerCount).toBe(0);
        expect(info.gameRunning).toBe(false);
        await expect(room.isGameRunning()).resolves.toBe(false);

        const players = await room.getPlayers();
        expect(players).toEqual([]);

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

        const gameEvents: string[] = [];
        const unsubscribeGameStart = room.on("gameStart", () => {
          gameEvents.push("gameStart");
        });
        const unsubscribeGameStop = room.on("gameStop", () => {
          gameEvents.push("gameStop");
        });

        await expect(
          room.sendAnnouncement("SDK integration announcement", null, { type: "info", bold: true }),
        ).resolves.toBe(true);
        await expect(room.sendChat("SDK integration chat")).resolves.toBe(true);
        await expect(room.setTimeLimit(5)).resolves.toBe(true);
        await expect(room.setScoreLimit(3)).resolves.toBe(true);
        await expect(room.startGame()).resolves.toBe(true);
        await expect(room.getScores()).resolves.not.toBeNull();
        await expect(room.stopGame()).resolves.toBe(true);
        expect(
          await waitFor(
            () =>
              gameEvents.includes("gameStart") &&
              gameEvents.includes("gameStop"),
            10_000,
          ),
        ).toBe(true);
        unsubscribeGameStart();
        unsubscribeGameStop();
        await expect(room.setPlayerTeam("missing-player", "red")).rejects.toBeInstanceOf(
          PlayerNotFoundError,
        );

        const unsubscribe = room.on("playerJoin", () => undefined);
        expect(typeof unsubscribe).toBe("function");
        unsubscribe();

        await room.close();
        await expect(room.getPlayers()).rejects.toBeInstanceOf(RoomClosedError);
      } finally {
        await sdk.close();
      }

      expect(sdk.state).toBe("STOPPED");
      expect(await waitFor(() => engineChildPids().length === 0, 10_000)).toBe(true);
    },
    300_000,
  );
});

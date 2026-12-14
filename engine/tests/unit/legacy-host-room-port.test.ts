import { describe, expect, it, vi } from "vitest";

import {
  HostOperationError,
  RoomClosedError,
  UnsupportedHostOperationError,
} from "../../src/errors.js";
import { LegacyHostRoomPort } from "../../src/runtime/adapters/LegacyHostRoomPort.js";
import type { RosikRoom } from "../../src/runtime/host/host.types.js";

function legacyRoom(
  overrides: Partial<RosikRoom> = {},
): RosikRoom {
  return {
    getRoomLink: () => "https://example.test/?join=AAAAA",
    getRoomCode: () => "AAAAA",
    isGameRunning: () => false,
    getPlayerList: () => [],
    sendAnnouncement: vi.fn(() => true),
    ...overrides,
  } as RosikRoom;
}

describe("LegacyHostRoomPort", () => {
  it("reads a vector with or without a ball id", async () => {
    const getBallPosition = vi.fn((ballId?: string) =>
      ballId === undefined
        ? { x: 1, y: 2, z: 3 }
        : ballId === "ball:1"
          ? { x: 1, y: 0.5, z: 2 }
          : null,
    );
    const port = new LegacyHostRoomPort(
      legacyRoom({ getBallPosition }),
      async () => undefined,
    );

    await expect(port.getBallPosition()).resolves.toEqual({ x: 1, y: 2, z: 3 });
    await expect(port.getBallPosition("ball:1")).resolves.toEqual({
      x: 1,
      y: 0.5,
      z: 2,
    });
    await expect(port.getBallPosition("missing")).resolves.toBeNull();
    expect(getBallPosition.mock.calls).toEqual([[], ["ball:1"], ["missing"]]);
  });

  it("reports a closed room instead of an unsupported operation", async () => {
    const port = new LegacyHostRoomPort(legacyRoom(), async () => undefined);
    await port.close();

    await expect(
      port.executeAction({ type: "sendAnnouncement", message: "hello" }),
    ).rejects.toBeInstanceOf(RoomClosedError);
  });

  it("wraps host method failures as operation errors", async () => {
    const port = new LegacyHostRoomPort(
      legacyRoom({
        kickPlayer: () => {
          throw new Error("Player not found");
        },
      }),
      async () => undefined,
    );

    const failure = port.executeAction({
      type: "kickPlayer",
      playerId: "missing",
    });
    await expect(failure).rejects.toBeInstanceOf(HostOperationError);
    await expect(failure).rejects.toMatchObject({
      cause: expect.objectContaining({ message: "Player not found" }),
    });
  });

  it("keeps unsupported operations distinct", async () => {
    const port = new LegacyHostRoomPort(legacyRoom(), async () => undefined);

    await expect(
      port.executeAction({ type: "startGame" }),
    ).rejects.toBeInstanceOf(UnsupportedHostOperationError);
  });

  it("maps a false host result to queued false", async () => {
    const port = new LegacyHostRoomPort(
      legacyRoom({ sendAnnouncement: () => false }),
      async () => undefined,
    );

    await expect(
      port.executeAction({ type: "sendAnnouncement", message: "hello" }),
    ).resolves.toEqual({ queued: false });
  });
});

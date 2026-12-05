import { describe, expect, it, vi } from "vitest";

import { RoomCreationError } from "../../src/errors.js";
import { SingleRoomManager } from "../../src/room/RoomManager.js";
import type { RosikBallHost, RosikRoom } from "../../src/runtime/host/host.types.js";

function createRoom(): { room: RosikRoom; close: ReturnType<typeof vi.fn> } {
  const close = vi.fn();
  const room: RosikRoom = {
    getRoomCode: () => "ABCDE",
    getRoomLink: () => "https://example.test/?join=ABCDE",
    isGameRunning: () => true,
    getPlayerList: () => [],
    _close: close,
  };
  return { room, close };
}

function createHost(room: RosikRoom): RosikBallHost & { destroy: ReturnType<typeof vi.fn> } {
  return {
    api: { create: () => room },
    createRoom: vi.fn(async () => room),
    destroy: vi.fn(async () => undefined),
  };
}

describe("SingleRoomManager", () => {
  it("creates one room and exposes it", async () => {
    const { room } = createRoom();
    const host = createHost(room);
    const manager = new SingleRoomManager(host);

    await manager.create({ roomName: "Test" });

    expect(manager.getRoom()).toBe(room);
    expect(host.createRoom).toHaveBeenCalledTimes(1);
  });

  it("rejects a second room", async () => {
    const { room } = createRoom();
    const manager = new SingleRoomManager(createHost(room));

    await manager.create({ roomName: "First" });

    await expect(manager.create({ roomName: "Second" })).rejects.toBeInstanceOf(RoomCreationError);
  });

  it("closes the official room and forgets it", async () => {
    const { room, close } = createRoom();
    const host = createHost(room);
    const manager = new SingleRoomManager(host);
    await manager.create({ roomName: "Test" });

    await manager.close();

    expect(close).toHaveBeenCalledTimes(1);
    expect(host.destroy).toHaveBeenCalledTimes(1);
    expect(manager.getRoom()).toBeNull();
  });
});

import { describe, expect, it, vi } from "vitest";

import { RoomCreationError } from "../../src/errors.js";
import { SingleRoomManager } from "../../src/room/RoomManager.js";
import type {
  HostRoomPort,
} from "../../src/application/ports/HostRoomPort.js";
import type {
  HostRuntimePort,
} from "../../src/application/ports/HostRuntimePort.js";
import type {
  HostEvent,
  RoomConfig,
} from "../../src/application/ports/contracts.js";

function createRoom(code = "ABCDE"): HostRoomPort {
  return {
    getInfo: () => ({
      roomCode: code,
      roomLink: `https://example.test/?join=${code}`,
      gameRunning: true,
      playerCount: 0,
    }),
    getPlayers: () => [],
    getPlayer: async () => null,
    getScores: async () => null,
    getBallPosition: async () => null,
    getTeamCaptain: async () => null,
    getMap: async () => null,
    getScoreboard: async () => null,
    getPlatforms: async () => null,
    getLeague: async () => null,
    getReclaimKey: async () => null,
    getPlayerBadges: async () => null,
    getSuspensions: async () => null,
    getAfkSeconds: async () => null,
    getPlayerEnergy: async () => null,
    getKickRateLimit: async () => null,
    getDiscCount: async () => 0,
    getDiscProperties: async () => null,
    getBalls: async () => [],
    getBallProperties: async () => null,
    getPlayerDiscProperties: async () => null,
    getGoals: async () => [],
    getZones: async () => [],
    getObjects: async () => ({}),
    getPlayerLook: async () => null,
    getTeamLook: async () => null,
    getThreeMen: async () => null,
    getKickoffTouch: async () => 0,
    getNoWaller: async () => null,
    getEnergyRules: async () => null,
    getTimers: async () => [],
    getHud: async () => [],
    getAreas: async () => [],
    getPoints: async () => [],
    isInArea: async () => false,
    getBarriers: async () => [],
    getMarkers: async () => [],
    getPlayerEffects: async () => [],
    getLights: async () => [],
    getGlobalLight: async () => null,
    getBotHints: async () => null,
    getMapScript: async () => null,
    stopRecording: async () => ({ bytes: new Uint8Array() }),
    executeAction: vi.fn(async () => ({ queued: true })),
    onEvent: () => () => undefined,
    close: vi.fn(async () => undefined),
  };
}

function createRuntime(rooms: HostRoomPort[]): HostRuntimePort & {
  createRoom: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
} {
  let index = 0;
  return {
    type: "chromium",
    failureDetection: "guaranteed" as const,
    start: vi.fn(async () => undefined),
    createRoom: vi.fn(async (_config: RoomConfig) => {
      const room = rooms[index++];
      if (!room) throw new Error("No room fixture left.");
      return room;
    }),
    getHealth: vi.fn(async () => ({
      runtime: "chromium" as const,
      status: "READY" as const,
      healthy: true,
      failureDetection: "guaranteed" as const,
    })),
    stop: vi.fn(async () => undefined),
    onFailure: vi.fn(() => () => undefined),
  };
}

describe("SingleRoomManager", () => {
  it("creates one room and exposes it", async () => {
    const room = createRoom();
    const runtime = createRuntime([room]);
    const manager = new SingleRoomManager(runtime);

    const created = await manager.create({ roomName: "Test" });

    expect(created).toBe(room);
    expect(manager.getRoom()).toBe(room);
    expect(runtime.createRoom).toHaveBeenCalledTimes(1);
  });

  it("rejects a second room", async () => {
    const runtime = createRuntime([createRoom()]);
    const manager = new SingleRoomManager(runtime);

    await manager.create({ roomName: "First" });

    await expect(manager.create({ roomName: "Second" })).rejects.toBeInstanceOf(
      RoomCreationError,
    );
  });

  it("closes only the room and keeps the runtime reusable", async () => {
    const first = createRoom("AAAAA");
    const second = createRoom("BBBBB");
    const runtime = createRuntime([first, second]);
    const manager = new SingleRoomManager(runtime);
    await manager.create({ roomName: "Test" });

    await manager.close();

    expect(first.close).toHaveBeenCalledTimes(1);
    expect(runtime.stop).not.toHaveBeenCalled();
    expect(manager.getRoom()).toBeNull();

    const created = await manager.create({ roomName: "Again" });
    expect(created).toBe(second);
    expect(runtime.createRoom).toHaveBeenCalledTimes(2);
  });

  it("forwards normalized events and stops after close", async () => {
    const eventListeners = new Set<(event: HostEvent) => void>();
    const room = createRoom();
    room.onEvent = (listener) => {
      eventListeners.add(listener);
      return () => {
        eventListeners.delete(listener);
      };
    };
    const manager = new SingleRoomManager(createRuntime([room]));
    const listener = vi.fn();
    manager.onEvent(listener);
    await manager.create({ roomName: "Test" });

    for (const eventListener of eventListeners) {
      eventListener({ event: "room.gameStart", data: { player: null } });
    }
    expect(listener).toHaveBeenCalledTimes(1);

    await manager.close();
    expect(eventListeners.size).toBe(0);
  });

  it("invalidates the room without closing the runtime", async () => {
    const room = createRoom();
    const runtime = createRuntime([room]);
    const manager = new SingleRoomManager(runtime);
    await manager.create({ roomName: "Test" });

    manager.invalidate();

    expect(manager.getRoom()).toBeNull();
    expect(room.close).not.toHaveBeenCalled();
    expect(runtime.stop).not.toHaveBeenCalled();
  });

  it("rejects rooms resolved after invalidation and closes them", async () => {
    const room = createRoom();
    const runtime = createRuntime([]);
    let resolveRoom!: (value: HostRoomPort) => void;
    runtime.createRoom.mockImplementation(
      () =>
        new Promise<HostRoomPort>((resolve) => {
          resolveRoom = resolve;
        }),
    );
    const manager = new SingleRoomManager(runtime);

    const creating = manager.create({ roomName: "Late" });
    manager.invalidate();
    resolveRoom(room);

    await expect(creating).rejects.toBeInstanceOf(RoomCreationError);
    expect(room.close).toHaveBeenCalledTimes(1);
    expect(manager.getRoom()).toBeNull();
    await expect(manager.create({ roomName: "Again" })).rejects.toBeInstanceOf(
      RoomCreationError,
    );
  });

  it("closes the room when listener registration fails", async () => {
    const room = createRoom();
    room.onEvent = () => {
      throw new Error("attach failed");
    };
    const manager = new SingleRoomManager(createRuntime([room]));

    await expect(manager.create({ roomName: "Test" })).rejects.toBeInstanceOf(
      RoomCreationError,
    );
    expect(room.close).toHaveBeenCalledTimes(1);
    expect(manager.getRoom()).toBeNull();
  });

  it("rejects a concurrent second create", async () => {
    const first = createRoom("AAAAA");
    const runtime = createRuntime([first]);
    let resolveRoom!: (value: HostRoomPort) => void;
    runtime.createRoom.mockImplementation(
      () =>
        new Promise<HostRoomPort>((resolve) => {
          resolveRoom = resolve;
        }),
    );
    const manager = new SingleRoomManager(runtime);

    const creating = manager.create({ roomName: "First" });
    await expect(manager.create({ roomName: "Second" })).rejects.toBeInstanceOf(
      RoomCreationError,
    );
    resolveRoom(first);
    await expect(creating).resolves.toBe(first);
  });

  it("shutdown closes the active room and prevents reuse", async () => {
    const first = createRoom("AAAAA");
    const runtime = createRuntime([first, createRoom("BBBBB")]);
    const manager = new SingleRoomManager(runtime);
    await manager.create({ roomName: "Test" });

    await manager.shutdown();

    expect(first.close).toHaveBeenCalledTimes(1);
    expect(manager.getRoom()).toBeNull();
    await expect(manager.create({ roomName: "Again" })).rejects.toBeInstanceOf(
      RoomCreationError,
    );
  });
});

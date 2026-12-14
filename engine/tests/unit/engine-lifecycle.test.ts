import { describe, expect, it, vi } from "vitest";

import { RosikBallEngine } from "../../src/Engine.js";
import {
  RoomCreationError,
  RuntimeInitializationError,
  RuntimeShutdownError,
  UnsupportedHostOperationError,
} from "../../src/errors.js";
import type {
  HostRoomPort,
} from "../../src/application/ports/HostRoomPort.js";
import type {
  HostRuntimePort,
  RuntimeFailureListener,
} from "../../src/application/ports/HostRuntimePort.js";
import type {
  HostEvent,
  RoomConfig,
} from "../../src/application/ports/contracts.js";

function room(code: string): HostRoomPort {
  return {
    getInfo: () => ({
      roomCode: code,
      roomLink: `https://example.test/?join=${code}`,
      gameRunning: false,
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
    onEvent: (_listener: (event: HostEvent) => void) => () => undefined,
    close: vi.fn(async () => undefined),
  };
}

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function runtimeFixture(): {
  runtime: HostRuntimePort;
  emitted: { failure: RuntimeFailureListener | null };
  stop: ReturnType<typeof vi.fn>;
  rooms: HostRoomPort[];
} {
  const rooms = [room("AAAAA"), room("BBBBB")];
  const emitted: { failure: RuntimeFailureListener | null } = { failure: null };
  const stop = vi.fn(async () => undefined);
  let started = false;
  let index = 0;
  const runtime: HostRuntimePort = {
    type: "chromium",
    failureDetection: "guaranteed",
    start: vi.fn(async () => {
      started = true;
    }),
    createRoom: vi.fn(async (_config: RoomConfig) => {
      const created = rooms[index++];
      if (!created) throw new Error("No room fixture left.");
      return created;
    }),
    getHealth: vi.fn(async () => ({
      runtime: "chromium" as const,
      status: started ? ("READY" as const) : ("STOPPED" as const),
      healthy: started,
      failureDetection: "guaranteed" as const,
    })),
    stop,
    onFailure: (listener) => {
      emitted.failure = listener;
      return () => {
        emitted.failure = null;
      };
    },
  };
  return { runtime, emitted, stop, rooms };
}

function deferredRoomRuntime(): {
  runtime: HostRuntimePort;
  gate: ReturnType<typeof deferred<HostRoomPort>>;
  emitFailure: (error: Error) => void;
  stop: ReturnType<typeof vi.fn>;
} {
  const gate = deferred<HostRoomPort>();
  let listener: RuntimeFailureListener | null = null;
  const stop = vi.fn(async () => undefined);
  const runtime: HostRuntimePort = {
    type: "chromium",
    failureDetection: "guaranteed",
    start: vi.fn(async () => undefined),
    createRoom: vi.fn(() => gate.promise),
    getHealth: vi.fn(async () => ({
      runtime: "chromium" as const,
      status: "READY" as const,
      healthy: true,
      failureDetection: "guaranteed" as const,
    })),
    stop,
    onFailure: (registered) => {
      listener = registered;
      return () => {
        if (listener === registered) listener = null;
      };
    },
  };
  return {
    runtime,
    gate,
    emitFailure: (error) => listener?.(error),
    stop,
  };
}

describe("RosikBallEngine lifecycle", () => {
  it("reuses the runtime after closing a room and stops it only on close", async () => {
    const fixture = runtimeFixture();
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => fixture.runtime },
    );

    await engine.initialize();
    expect(engine.getState()).toBe("READY");
    expect(engine.getStatus()).toMatchObject({
      runtime: "chromium",
      runtimeHealth: { status: "READY", healthy: true },
    });

    const first = await engine.createRoom({ roomName: "First" });
    expect(first).toBe(fixture.rooms[0]);
    expect(engine.getState()).toBe("RUNNING");

    await engine.closeRoom();
    expect(engine.getState()).toBe("READY");
    expect(fixture.stop).not.toHaveBeenCalled();

    const second = await engine.createRoom({ roomName: "Second" });
    expect(second).toBe(fixture.rooms[1]);
    expect(engine.getState()).toBe("RUNNING");

    await engine.close();
    expect(fixture.stop).toHaveBeenCalledTimes(1);
    expect(engine.getState()).toBe("STOPPED");
    expect(engine.getStatus()).toMatchObject({
      state: "STOPPED",
      roomCreated: false,
      runtimeHealth: { status: "STOPPED", healthy: false },
    });
  });

  it("marks the engine failed and invalidates the room on runtime failure", async () => {
    const fixture = runtimeFixture();
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => fixture.runtime },
    );

    await engine.initialize();
    await engine.createRoom({ roomName: "Failure" });

    fixture.emitted.failure?.(new Error("browser disconnected"));

    expect(engine.getState()).toBe("FAILED");
    expect(engine.getRoom()).toBeNull();
    expect(engine.getStatus()).toMatchObject({
      state: "FAILED",
      roomCreated: false,
      runtimeHealth: {
        status: "FAILED",
        healthy: false,
        message: "browser disconnected",
      },
    });
    await expect(engine.createRoom({ roomName: "Again" })).rejects.toThrow();

    await engine.close();
    expect(engine.getState()).toBe("STOPPED");
  });

  it("translates unsupported host operations to REP errors", async () => {
    const fixture = runtimeFixture();
    fixture.rooms[0]!.executeAction = vi.fn(async () => {
      throw new UnsupportedHostOperationError("startGame");
    });
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => fixture.runtime },
    );

    await engine.initialize();
    await engine.createRoom({ roomName: "Unsupported" });

    await expect(engine.startGame()).rejects.toMatchObject({
      code: "UNSUPPORTED_OPERATION",
    });
  });

  it("does not publish a room when the runtime fails during creation", async () => {
    const { runtime, gate, emitFailure } = deferredRoomRuntime();
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => runtime },
    );

    await engine.initialize();
    const creating = engine.createRoom({ roomName: "Race" });
    emitFailure(new Error("browser disconnected"));
    const late = room("CCCCC");
    gate.resolve(late);

    await expect(creating).rejects.toBeInstanceOf(RoomCreationError);
    expect(engine.getState()).toBe("FAILED");
    expect(engine.getRoom()).toBeNull();
    expect(late.close).toHaveBeenCalledTimes(1);

    await engine.close();
  });

  it("rejects a room resolved right before a fatal failure is delivered", async () => {
    const { runtime, gate, emitFailure } = deferredRoomRuntime();
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => runtime },
    );

    await engine.initialize();
    const creating = engine.createRoom({ roomName: "Race" });
    const late = room("DDDDD");
    gate.resolve(late);
    emitFailure(new Error("browser disconnected"));

    await expect(creating).rejects.toBeInstanceOf(RoomCreationError);
    expect(engine.getState()).toBe("FAILED");
    expect(engine.getRoom()).toBeNull();
    expect(late.close).toHaveBeenCalledTimes(1);

    await engine.close();
  });

  it("rejects and cleans a room published while the runtime fails", async () => {
    const fixture = runtimeFixture();
    const published = fixture.rooms[0]!;
    published.onEvent = () => {
      queueMicrotask(() => fixture.emitted.failure?.(new Error("page crashed")));
      return () => undefined;
    };
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => fixture.runtime },
    );

    await engine.initialize();

    await expect(
      engine.createRoom({ roomName: "Race" }),
    ).rejects.toBeInstanceOf(RuntimeInitializationError);
    expect(engine.getState()).toBe("FAILED");
    expect(engine.getRoom()).toBeNull();
    expect(published.close).toHaveBeenCalledTimes(1);

    await engine.close();
  });

  it("keeps FAILED when cleaning a late room result fails", async () => {
    const { runtime, gate, emitFailure } = deferredRoomRuntime();
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => runtime },
    );

    await engine.initialize();
    const creating = engine.createRoom({ roomName: "Race" });
    const late = room("EEEEE");
    late.close = vi.fn(async () => {
      throw new Error("cleanup failed");
    });
    emitFailure(new Error("browser disconnected"));
    gate.resolve(late);

    await expect(creating).rejects.toBeInstanceOf(RoomCreationError);
    expect(engine.getState()).toBe("FAILED");
    expect(engine.getRoom()).toBeNull();

    await engine.close();
  });

  it("rejects creation when shutdown starts first", async () => {
    const { runtime, gate, stop } = deferredRoomRuntime();
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => runtime },
    );

    await engine.initialize();
    const creating = engine.createRoom({ roomName: "Race" });
    const closing = engine.close();
    const late = room("FFFFF");
    gate.resolve(late);

    await expect(creating).rejects.toBeInstanceOf(RoomCreationError);
    await closing;
    expect(engine.getState()).toBe("STOPPED");
    expect(stop).toHaveBeenCalledTimes(1);
    expect(late.close).toHaveBeenCalledTimes(1);
  });

  it("shares one shutdown across concurrent close calls", async () => {
    const fixture = runtimeFixture();
    const stopGate = deferred<void>();
    const stop = vi.fn(() => stopGate.promise);
    fixture.runtime.stop = stop;
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => fixture.runtime },
    );

    await engine.initialize();
    const first = engine.close();
    const second = engine.close();
    const third = engine.close();
    expect(second).toBe(first);
    expect(third).toBe(first);
    expect(engine.getState()).toBe("STOPPING");

    stopGate.resolve();
    await Promise.all([first, second, third]);
    expect(engine.getState()).toBe("STOPPED");
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it("does not resurrect FAILED when close races a fatal failure", async () => {
    const fixture = runtimeFixture();
    const stopGate = deferred<void>();
    fixture.runtime.stop = vi.fn(() => stopGate.promise);
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => fixture.runtime },
    );

    await engine.initialize();
    await engine.createRoom({ roomName: "Failure" });

    const closing = engine.close();
    fixture.emitted.failure?.(new Error("browser disconnected"));
    stopGate.resolve();

    await closing;
    expect(engine.getState()).toBe("STOPPED");
    expect(engine.getRoom()).toBeNull();
  });

  it("propagates shutdown errors to every concurrent close call", async () => {
    const fixture = runtimeFixture();
    let rejectStop!: (error: unknown) => void;
    fixture.runtime.stop = vi.fn(
      () =>
        new Promise<void>((_resolve, reject) => {
          rejectStop = reject;
        }),
    );
    const engine = new RosikBallEngine(
      { runtime: "chromium" },
      { createRuntime: () => fixture.runtime },
    );

    await engine.initialize();
    const first = engine.close();
    const second = engine.close();
    await vi.waitFor(() => expect(fixture.runtime.stop).toHaveBeenCalledTimes(1));
    rejectStop(new Error("stop failed"));

    await expect(first).rejects.toBeInstanceOf(RuntimeShutdownError);
    await expect(second).rejects.toBeInstanceOf(RuntimeShutdownError);
    expect(engine.getState()).toBe("STOPPED");

    const repeated = engine.close();
    expect(repeated).toBe(first);
    await expect(repeated).rejects.toBeInstanceOf(RuntimeShutdownError);
  });
});

import { describe, expect, it, vi } from "vitest";

import type { EngineLauncherLike } from "../../../src/infrastructure/process/EngineLauncher";
import type { EngineLocatorLike } from "../../../src/infrastructure/process/EngineLocator";
import { EngineProcessManager } from "../../../src/infrastructure/process/EngineProcessManager";
import { FakeChild } from "./fakes";

const BOOTSTRAP = {
  type: "rosikball-engine/bootstrap",
  host: "127.0.0.1",
  port: 4242,
  token: "test-token-0123456789",
  protocolVersion: 1,
};

function setup(overrides: { startupTimeout?: number; shutdownTimeout?: number } = {}) {
  const child = new FakeChild();
  const launcher: EngineLauncherLike = {
    resolveNode: vi.fn(async () => "/usr/bin/node"),
    assertCompatible: vi.fn(async () => undefined),
    launch: vi.fn(async () => child.asChildProcess()),
  };
  const locator: EngineLocatorLike = {
    locate: () => ({
      directory: "/engine",
      entryPath: "/engine/dist/bin/engine-server.js",
      usesTsx: false,
    }),
  };
  const manager = new EngineProcessManager({
    locator,
    launcher,
    startupTimeout: overrides.startupTimeout ?? 100,
    shutdownTimeout: overrides.shutdownTimeout ?? 100,
    logLevel: "silent",
  });
  return { manager, child, launcher, locator };
}

async function waitForLaunch(child: FakeChild): Promise<void> {
  await vi.waitFor(() => expect(child.listenerCount("message")).toBeGreaterThan(0));
}

function boot(child: FakeChild): void {
  child.emit("message", BOOTSTRAP);
}

describe("EngineProcessManager", () => {
  it("launches the engine and resolves with the validated bootstrap", async () => {
    const { manager, child, launcher } = setup();
    const starting = manager.start();
    await waitForLaunch(child);
    boot(child);

    await expect(starting).resolves.toEqual({
      host: "127.0.0.1",
      port: 4242,
      token: "test-token-0123456789",
      protocolVersion: 1,
    });
    expect(launcher.launch).toHaveBeenCalledWith(
      expect.objectContaining({ entryPath: "/engine/dist/bin/engine-server.js" }),
      "/usr/bin/node",
    );
    expect(launcher.assertCompatible).toHaveBeenCalledWith("/usr/bin/node");
    await manager.stop();
    child.exit(0, null);
  });

  it("returns the same bootstrap without relaunching while alive", async () => {
    const { manager, child, launcher } = setup();
    const starting = manager.start();
    await waitForLaunch(child);
    boot(child);
    const first = await starting;
    await expect(manager.start()).resolves.toEqual(first);
    expect(launcher.launch).toHaveBeenCalledTimes(1);
    const stopping = manager.stop();
    child.exit(0, null);
    await stopping;
  });

  it("rejects when the bootstrap message is invalid", async () => {
    const { manager, child } = setup();
    const starting = manager.start();
    await waitForLaunch(child);
    child.emit("message", { type: "rosikball-engine/bootstrap", host: "0.0.0.0" });
    child.emit("message", { type: "rosikball-engine/error", message: "host failed" });

    await expect(starting).rejects.toMatchObject({
      code: "ENGINE_STARTUP",
      message: expect.stringContaining("host failed"),
    });
    await manager.stop();
  });

  it("rejects when the engine exits during startup", async () => {
    const { manager, child } = setup();
    const starting = manager.start();
    await waitForLaunch(child);
    child.exit(1, null);

    await expect(starting).rejects.toMatchObject({ code: "ENGINE_STARTUP" });
    child.onKill = (signal) => {
      if (signal !== "SIGKILL") child.exit(143, "SIGTERM");
    };
    await manager.stop().catch(() => undefined);
  });

  it("rejects and terminates the child after the startup timeout", async () => {
    const { manager, child } = setup({ startupTimeout: 10 });
    child.onKill = (signal) => {
      if (signal !== "SIGKILL") child.exit(143, "SIGTERM");
    };

    await expect(manager.start()).rejects.toMatchObject({
      code: "ENGINE_STARTUP",
      message: expect.stringContaining("did not report ready"),
    });
    expect(child.kills).toContain("SIGTERM");
  });

  it("notifies unexpected exits only after the engine is ready", async () => {
    const { manager, child } = setup();
    const listener = vi.fn();
    const unsubscribe = manager.onExit(listener);
    const starting = manager.start();
    await waitForLaunch(child);
    boot(child);
    await starting;

    child.exit(2, null);
    expect(listener).toHaveBeenCalledWith({ code: 2, signal: null });

    unsubscribe();
    child.exit(3, null);
    expect(listener).toHaveBeenCalledTimes(1);
    await manager.stop();
  });

  it("stops gracefully through the IPC shutdown message", async () => {
    const { manager, child } = setup();
    const starting = manager.start();
    await waitForLaunch(child);
    boot(child);
    await starting;

    const stopping = manager.stop();
    expect(child.sent[0]).toEqual({ type: "rosikball-engine/shutdown" });
    child.exit(0, null);
    await stopping;

    expect(child.kills).toEqual([]);
  });

  it("forces termination with SIGKILL when graceful shutdown times out", async () => {
    const { manager, child } = setup({ shutdownTimeout: 10 });
    child.onKill = (signal) => {
      if (signal === "SIGKILL") child.exit(null, "SIGKILL");
    };
    const starting = manager.start();
    await waitForLaunch(child);
    boot(child);
    await starting;

    await manager.stop();
    expect(child.kills).toEqual(["SIGTERM", "SIGKILL"]);
  }, 10_000);

  it("does not notify exits produced by an orderly stop", async () => {
    const { manager, child } = setup();
    const listener = vi.fn();
    manager.onExit(listener);
    const starting = manager.start();
    await waitForLaunch(child);
    boot(child);
    await starting;

    const stopping = manager.stop();
    child.exit(0, null);
    await stopping;

    expect(listener).not.toHaveBeenCalled();
  });

  it("is a no-op when stopped before starting", async () => {
    const { manager, child, launcher } = setup();
    await manager.stop();
    expect(launcher.launch).not.toHaveBeenCalled();
    expect(child.kills).toEqual([]);
  });

  it("rejects startup when the launcher throws", async () => {
    const { manager, launcher } = setup();
    (launcher.launch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("spawn failed"));
    await expect(manager.start()).rejects.toMatchObject({ code: "ENGINE_STARTUP" });
  });
});

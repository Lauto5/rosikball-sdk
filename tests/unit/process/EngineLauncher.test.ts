import type { spawn } from "node:child_process";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

import { EngineLauncher } from "../../../src/infrastructure/process/EngineLauncher";
import { FakeChild } from "./fakes";

const location = {
  directory: "/engine",
  entryPath: "/engine/dist/bin/engine-server.js",
  usesTsx: false,
};

describe("EngineLauncher", () => {
  it("accepts supported Node.js versions", async () => {
    const launcher = new EngineLauncher({ getNodeVersion: async () => "v20.19.0" });
    await expect(launcher.assertCompatible("/usr/bin/node")).resolves.toBeUndefined();
  });

  it("rejects old or non-Node runtimes with a clear error", async () => {
    const old = new EngineLauncher({ getNodeVersion: async () => "v20.18.9" });
    await expect(old.assertCompatible("/usr/bin/node")).rejects.toThrow(/20\.19\.0 is required/);

    const bun = new EngineLauncher({ getNodeVersion: async () => "1.4.5" });
    await expect(bun.assertCompatible("/usr/bin/bun")).rejects.toThrow(/must run under Node\.js/);
  });

  it("resolves an explicit runtime path", async () => {
    const launcher = new EngineLauncher();
    await expect(launcher.resolveNode("bin/node")).resolves.toBe(path.resolve("bin/node"));
  });

  it("spawns Node with the required flags, IPC and no shell", async () => {
    const child = new FakeChild();
    const spawnMock = vi.fn(() => child.asChildProcess());
    const launcher = new EngineLauncher({
      spawn: spawnMock as unknown as typeof spawn,
      env: { PATH: "/usr/bin" },
    });

    await launcher.launch(location, "/usr/bin/node");

    expect(spawnMock).toHaveBeenCalledTimes(1);
    const [command, args, options] = spawnMock.mock.calls[0] as unknown as [
      string,
      string[],
      Record<string, unknown>,
    ];
    expect(command).toBe("/usr/bin/node");
    expect(args).toEqual([
      "--experimental-network-imports",
      "--no-warnings",
      "/engine/dist/bin/engine-server.js",
    ]);
    expect(options).toMatchObject({
      cwd: "/engine",
      shell: false,
      stdio: ["ignore", "pipe", "pipe", "ipc"],
      env: expect.objectContaining({ ROSIKBALL_ENGINE_CHILD: "1" }),
    });
  });

  it("loads the TypeScript entrypoint through tsx when needed", async () => {
    const child = new FakeChild();
    const spawnMock = vi.fn(() => child.asChildProcess());
    const launcher = new EngineLauncher({ spawn: spawnMock as unknown as typeof spawn });

    await launcher.launch({ ...location, entryPath: "/engine/src/bin/engine-server.ts", usesTsx: true }, "/node");

    const [, args] = spawnMock.mock.calls[0] as unknown as [string, string[]];
    expect(args).toContain("tsx/esm");
    expect(args.at(-1)).toBe("/engine/src/bin/engine-server.ts");
  });
});

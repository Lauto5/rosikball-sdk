import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  ChromiumRuntimeError,
  RuntimeInitializationError,
} from "../../src/errors.js";
import { RosikBallEngine } from "../../src/Engine.js";
import { resolveChromiumExecutable } from "../../src/runtime/chromium/ChromiumHost.js";

const temporaryDirectories: string[] = [];

function createExecutable(name: string): string {
  const directory = mkdtempSync(join(tmpdir(), "rosikball-chromium-"));
  temporaryDirectories.push(directory);
  const file = join(directory, name);
  writeFileSync(file, "#!/bin/sh\nexit 0\n");
  chmodSync(file, 0o755);
  return file;
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("resolveChromiumExecutable", () => {
  it("uses an explicitly configured executable", () => {
    const executable = createExecutable("chrome");
    expect(resolveChromiumExecutable(executable)).toBe(executable);
  });

  it("rejects a configured executable that is missing", () => {
    expect(() =>
      resolveChromiumExecutable("/definitely/missing/rosikball-chrome"),
    ).toThrow(ChromiumRuntimeError);
  });
});

describe("RosikBallEngine runtime selection", () => {
  it("rejects unsupported runtimes before loading a host", async () => {
    const engine = new RosikBallEngine({ runtime: "bogus" as never });
    await expect(engine.initialize()).rejects.toBeInstanceOf(
      RuntimeInitializationError,
    );
    expect(engine.getState()).toBe("STOPPED");
  });
});

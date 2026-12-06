import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { EngineLocator } from "../../../src/infrastructure/process/EngineLocator";

const directories: string[] = [];

async function makeEngineDirectory(options: { source?: boolean; dist?: boolean; name?: string } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), "rosikball-engine-"));
  directories.push(directory);
  await writeFile(
    path.join(directory, "package.json"),
    JSON.stringify({ name: options.name ?? "@rosikball/engine" }),
  );
  if (options.dist !== false) {
    await mkdir(path.join(directory, "dist", "bin"), { recursive: true });
    await writeFile(path.join(directory, "dist", "bin", "engine-server.js"), "");
  }
  if (options.source) {
    await mkdir(path.join(directory, "src", "bin"), { recursive: true });
    await writeFile(path.join(directory, "src", "bin", "engine-server.ts"), "");
  }
  return directory;
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe("EngineLocator", () => {
  it("prefers the built dist entrypoint", async () => {
    const directory = await makeEngineDirectory({ source: true });
    const location = new EngineLocator(directory).locate();

    expect(location.directory).toBe(path.resolve(directory));
    expect(location.entryPath).toBe(path.join(directory, "dist", "bin", "engine-server.js"));
    expect(location.usesTsx).toBe(false);
  });

  it("falls back to the TypeScript source entrypoint", async () => {
    const directory = await makeEngineDirectory({ dist: false, source: true });
    const location = new EngineLocator(directory).locate();

    expect(location.entryPath).toBe(path.join(directory, "src", "bin", "engine-server.ts"));
    expect(location.usesTsx).toBe(true);
  });

  it("rejects paths that are not the engine package", async () => {
    const directory = await makeEngineDirectory({ name: "not-the-engine" });
    expect(() => new EngineLocator(directory).locate()).toThrow(/does not point to a @rosikball\/engine/);
  });

  it("reports a missing entrypoint with a build hint", async () => {
    const directory = await makeEngineDirectory({ dist: false });
    expect(() => new EngineLocator(directory).locate()).toThrow(/bun run build:engine/);
  });
});

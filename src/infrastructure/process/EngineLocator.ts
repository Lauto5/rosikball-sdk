import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { EngineStartupError } from "../../domain/errors/SdkError.js";

export interface EngineLocation {
  directory: string;
  entryPath: string;
  usesTsx: boolean;
}

export interface EngineLocatorLike {
  locate(): EngineLocation;
}

function isEngineDirectory(directory: string): boolean {
  const packagePath = path.join(directory, "package.json");
  if (!existsSync(packagePath)) return false;
  try {
    const parsed = JSON.parse(readFileSync(packagePath, "utf8")) as { name?: unknown };
    return parsed.name === "@rosikball/engine";
  } catch {
    return false;
  }
}

function resolveInstalledPackage(): string | null {
  try {
    const resolver = createRequire(path.join(process.cwd(), "package.json"));
    return path.dirname(resolver.resolve("@rosikball/engine/package.json"));
  } catch {
    return null;
  }
}

function ancestorCandidates(): string[] {
  const candidates: string[] = [];
  let directory = path.resolve(process.cwd());
  for (;;) {
    candidates.push(path.join(directory, "engine"));
    candidates.push(path.join(directory, "node_modules", "@rosikball", "engine"));
    const parent = path.dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }
  return candidates;
}

export class EngineLocator implements EngineLocatorLike {
  public constructor(private readonly explicitPath?: string) {}

  public locate(): EngineLocation {
    const directory = this.resolveDirectory();
    const distEntry = path.join(directory, "dist", "bin", "engine-server.js");
    const sourceEntry = path.join(directory, "src", "bin", "engine-server.ts");

    if (existsSync(distEntry)) {
      return { directory, entryPath: distEntry, usesTsx: false };
    }
    if (existsSync(sourceEntry)) {
      return { directory, entryPath: sourceEntry, usesTsx: true };
    }
    throw new EngineStartupError(
      `Found the engine package at "${directory}" but no engine-server entrypoint. Run "bun run build:engine".`,
    );
  }

  private resolveDirectory(): string {
    if (this.explicitPath) {
      const resolved = path.resolve(this.explicitPath);
      if (!isEngineDirectory(resolved)) {
        throw new EngineStartupError(
          `enginePath does not point to a @rosikball/engine package: ${resolved}`,
        );
      }
      return resolved;
    }

    const candidates: string[] = [];
    const envPath = process.env.ROSIKBALL_ENGINE_PATH;
    if (envPath) candidates.push(path.resolve(envPath));
    const installed = resolveInstalledPackage();
    if (installed) candidates.push(installed);
    candidates.push(...ancestorCandidates());

    for (const candidate of candidates) {
      if (isEngineDirectory(candidate)) return candidate;
    }
    throw new EngineStartupError(
      "Could not locate the @rosikball/engine package. Set the enginePath option to the engine directory.",
    );
  }
}

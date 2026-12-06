import { execFile, spawn, type ChildProcess } from "node:child_process";
import { constants as fsConstants } from "node:fs";
import { accessSync } from "node:fs";
import path from "node:path";

import { EngineStartupError } from "../../domain/errors/SdkError.js";
import type { EngineLocation } from "./EngineLocator.js";

const MINIMUM_NODE_MAJOR = 20;
const MINIMUM_NODE_MINOR = 19;

export interface EngineLauncherDependencies {
  spawn?: typeof spawn;
  getNodeVersion?: (nodePath: string) => Promise<string>;
  env?: NodeJS.ProcessEnv;
}

export interface EngineLauncherLike {
  resolveNode(explicitPath?: string): Promise<string>;
  assertCompatible(nodePath: string): Promise<void>;
  launch(location: EngineLocation, nodePath: string): Promise<ChildProcess>;
}

function defaultGetNodeVersion(nodePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(nodePath, ["--version"], { timeout: 5_000, encoding: "utf8" }, (error, stdout) => {
      if (error) reject(error);
      else resolve(stdout.trim());
    });
  });
}

function isNodeProcess(): boolean {
  const versions = process.versions as Record<string, string | undefined>;
  return (
    process.release.name === "node" &&
    versions.bun === undefined &&
    !process.execPath.toLowerCase().includes("bun")
  );
}

function findAllOnPath(executable: string, env: NodeJS.ProcessEnv): string[] {
  const pathValue = env.PATH ?? env.Path ?? "";
  const extensions =
    process.platform === "win32" ? (env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  const candidates: string[] = [];
  for (const directory of pathValue.split(path.delimiter)) {
    if (!directory) continue;
    for (const extension of extensions) {
      const candidate = path.join(directory, `${executable}${extension}`);
      try {
        accessSync(candidate, fsConstants.X_OK);
        candidates.push(candidate);
      } catch {
        // Keep searching.
      }
    }
  }
  return candidates;
}

export class EngineLauncher implements EngineLauncherLike {
  private readonly spawn: typeof spawn;
  private readonly getNodeVersion: (nodePath: string) => Promise<string>;
  private readonly env: NodeJS.ProcessEnv;

  public constructor(dependencies: EngineLauncherDependencies = {}) {
    this.spawn = dependencies.spawn ?? spawn;
    this.getNodeVersion = dependencies.getNodeVersion ?? defaultGetNodeVersion;
    this.env = dependencies.env ?? process.env;
  }

  public async resolveNode(explicitPath?: string): Promise<string> {
    if (explicitPath) return path.resolve(explicitPath);
    const candidates: string[] = [];
    if (isNodeProcess()) candidates.push(process.execPath);
    candidates.push(...findAllOnPath("node", this.env));
    for (const candidate of candidates) {
      try {
        const version = await this.getNodeVersion(candidate);
        if (/^v\d+\.\d+\.\d+/.test(version)) return candidate;
      } catch {
        // Bun installs a "node" shim in some environments; skip runtimes that cannot answer --version.
      }
    }
    throw new EngineStartupError(
      "Could not find a Node.js executable. Install Node.js >= 20.19 or set the nodePath option.",
    );
  }

  public async assertCompatible(nodePath: string): Promise<void> {
    let version: string;
    try {
      version = await this.getNodeVersion(nodePath);
    } catch (error) {
      throw new EngineStartupError(`Could not execute the Node.js runtime at "${nodePath}".`, { cause: error });
    }
    const match = /^v(\d+)\.(\d+)\.(\d+)/.exec(version);
    if (!match) {
      throw new EngineStartupError(
        `The configured runtime "${nodePath}" did not report a Node.js version (got "${version}"). ` +
          "The Engine must run under Node.js, not Bun.",
      );
    }
    const major = Number(match[1]);
    const minor = Number(match[2]);
    if (major < MINIMUM_NODE_MAJOR || (major === MINIMUM_NODE_MAJOR && minor < MINIMUM_NODE_MINOR)) {
      throw new EngineStartupError(
        `Node.js >= ${MINIMUM_NODE_MAJOR}.${MINIMUM_NODE_MINOR}.0 is required by the engine; found ${version}.`,
      );
    }
  }

  public async launch(location: EngineLocation, nodePath: string): Promise<ChildProcess> {
    const args = ["--experimental-network-imports", "--no-warnings"];
    if (location.usesTsx) args.push("--import", "tsx/esm");
    args.push(location.entryPath);

    const child = this.spawn(nodePath, args, {
      cwd: location.directory,
      env: { ...this.env, ROSIKBALL_ENGINE_CHILD: "1" },
      stdio: ["ignore", "pipe", "pipe", "ipc"],
      shell: false,
      windowsHide: true,
    });
    return child;
  }
}

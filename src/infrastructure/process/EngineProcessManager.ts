import type { ChildProcess } from "node:child_process";

import {
  ENGINE_SHUTDOWN_MESSAGE,
  parseEngineBootstrapMessage,
  parseEngineErrorMessage,
} from "@rosikball/engine/process";

import type { EngineBootstrapInfo } from "../../application/ports/EngineBootstrapInfo.js";
import type { EngineExitInfo, EngineProcessPort } from "../../application/ports/EngineProcessPort.js";
import type { SdkLogLevel } from "../../domain/entities/SdkTypes.js";
import { EngineProcessError, EngineStartupError, RosikBallError } from "../../domain/errors/SdkError.js";
import { EngineLauncher, type EngineLauncherLike } from "./EngineLauncher.js";
import { EngineLocator, type EngineLocatorLike } from "./EngineLocator.js";

const DEFAULT_STARTUP_TIMEOUT_MS = 120_000;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10_000;
const KILL_GRACE_MS = 2_000;
const MAX_LOG_BUFFER = 64 * 1024;

export interface EngineProcessManagerOptions {
  startupTimeout?: number;
  shutdownTimeout?: number;
  enginePath?: string;
  nodePath?: string;
  logLevel?: SdkLogLevel;
  locator?: EngineLocatorLike;
  launcher?: EngineLauncherLike;
}

const LEVEL_WEIGHT: Record<Exclude<SdkLogLevel, "silent">, number> = {
  error: 40,
  warn: 30,
  info: 20,
  debug: 10,
};

function positive(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * Owns the Node.js child process that runs the RosikBall Engine. It locates the
 * entrypoint, validates the runtime, waits for the IPC bootstrap, detects
 * unexpected exits and guarantees orderly or forced termination.
 */
export class EngineProcessManager implements EngineProcessPort {
  private readonly startupTimeout: number;
  private readonly shutdownTimeout: number;
  private readonly nodePath: string | undefined;
  private readonly logLevel: SdkLogLevel;
  private readonly locator: EngineLocatorLike;
  private readonly launcher: EngineLauncherLike;
  private readonly exitListeners = new Set<(info: EngineExitInfo) => void>();

  private child: ChildProcess | null = null;
  private info: EngineBootstrapInfo | null = null;
  private startPromise: Promise<EngineBootstrapInfo> | null = null;
  private stopPromise: Promise<void> | null = null;
  private stopping = false;

  public constructor(options: EngineProcessManagerOptions = {}) {
    this.startupTimeout = positive(options.startupTimeout ?? DEFAULT_STARTUP_TIMEOUT_MS, DEFAULT_STARTUP_TIMEOUT_MS);
    this.shutdownTimeout = positive(options.shutdownTimeout ?? DEFAULT_SHUTDOWN_TIMEOUT_MS, DEFAULT_SHUTDOWN_TIMEOUT_MS);
    this.nodePath = options.nodePath;
    this.logLevel = options.logLevel ?? "silent";
    this.locator = options.locator ?? new EngineLocator(options.enginePath);
    this.launcher = options.launcher ?? new EngineLauncher();
  }

  public start(): Promise<EngineBootstrapInfo> {
    if (this.info && this.child) return Promise.resolve(this.info);
    if (this.startPromise) return this.startPromise;
    this.startPromise = this.doStart().finally(() => {
      this.startPromise = null;
    });
    return this.startPromise;
  }

  public async stop(): Promise<void> {
    if (this.stopPromise) return this.stopPromise;
    this.stopPromise = this.doStop().finally(() => {
      this.stopPromise = null;
    });
    return this.stopPromise;
  }

  public onExit(listener: (info: EngineExitInfo) => void): () => void {
    this.exitListeners.add(listener);
    return () => {
      this.exitListeners.delete(listener);
    };
  }

  private async doStart(): Promise<EngineBootstrapInfo> {
    let child: ChildProcess | null = null;
    try {
      const location = this.locator.locate();
      const nodePath = await this.launcher.resolveNode(this.nodePath);
      await this.launcher.assertCompatible(nodePath);
      this.log("debug", "engine_launch", { nodePath, entryPath: location.entryPath });

      child = await this.launcher.launch(location, nodePath);
      this.child = child;
      this.attachOutput(child, "stdout");
      this.attachOutput(child, "stderr");

      const info = await this.waitForBootstrap(child, this.startupTimeout);
      this.info = info;
      this.attachExitHandler(child);
      this.log("info", "engine_ready", { host: info.host, port: info.port });
      return info;
    } catch (error) {
      if (child) await this.forceTerminate(child);
      this.child = null;
      this.info = null;
      if (error instanceof RosikBallError) throw error;
      throw new EngineStartupError("The RosikBall Engine failed to start.", { cause: error });
    }
  }

  private waitForBootstrap(child: ChildProcess, timeoutMs: number): Promise<EngineBootstrapInfo> {
    return new Promise<EngineBootstrapInfo>((resolve, reject) => {
      let settled = false;
      const finish = (error?: Error, info?: EngineBootstrapInfo): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        child.off("message", onMessage);
        child.off("exit", onExit);
        child.off("error", onError);
        if (error) reject(error);
        else if (info) resolve(info);
      };

      const timer = setTimeout(() => {
        finish(new EngineStartupError(`The engine did not report ready within ${timeoutMs} ms.`));
      }, timeoutMs);
      timer.unref?.();

      const onMessage = (message: unknown): void => {
        const info = parseEngineBootstrapMessage(message);
        if (info) {
          finish(undefined, info);
          return;
        }
        const errorMessage = parseEngineErrorMessage(message);
        if (errorMessage) {
          finish(new EngineStartupError(`The engine failed to start: ${errorMessage}`));
        }
      };
      const onExit = (code: number | null, signal: NodeJS.Signals | null): void => {
        finish(new EngineStartupError(`The engine exited during startup (code ${String(code)}, signal ${String(signal)}).`));
      };
      const onError = (error: Error): void => {
        finish(new EngineStartupError("The engine process could not be started.", { cause: error }));
      };

      child.on("message", onMessage);
      child.once("exit", onExit);
      child.once("error", onError);
    });
  }

  private attachExitHandler(child: ChildProcess): void {
    child.once("exit", (code, signal) => this.handleExit(child, code, signal));
    if (child.exitCode !== null || child.signalCode !== null) {
      this.handleExit(child, child.exitCode, child.signalCode);
    }
  }

  private handleExit(child: ChildProcess, code: number | null, signal: NodeJS.Signals | null): void {
    if (this.child !== child) return;
    const unexpected = !this.stopping;
    this.child = null;
    this.info = null;
    this.log(unexpected ? "warn" : "debug", "engine_exit", { code, signal, unexpected });
    if (!unexpected) return;
    const info: EngineExitInfo = { code, signal };
    for (const listener of [...this.exitListeners]) {
      try {
        listener(info);
      } catch {
        // Exit listeners must not prevent process cleanup.
      }
    }
  }

  private async doStop(): Promise<void> {
    const child = this.child;
    if (!child) {
      this.info = null;
      return;
    }
    this.stopping = true;
    this.log("info", "engine_stopping", {});
    try {
      if (child.connected) {
        try {
          child.send({ type: ENGINE_SHUTDOWN_MESSAGE });
        } catch {
          // Fall through to signals.
        }
      } else {
        child.kill("SIGTERM");
      }

      if (!(await this.waitForExit(child, this.shutdownTimeout))) {
        this.log("warn", "engine_shutdown_timeout", {});
        child.kill("SIGTERM");
        if (!(await this.waitForExit(child, KILL_GRACE_MS))) {
          child.kill("SIGKILL");
          await this.waitForExit(child, KILL_GRACE_MS);
        }
      }
    } catch (error) {
      throw new EngineProcessError("The engine process could not be stopped cleanly.", { cause: error });
    } finally {
      this.stopping = false;
      this.child = null;
      this.info = null;
    }
  }

  private waitForExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
    if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (exited: boolean): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        child.off("exit", onExit);
        resolve(exited);
      };
      const timer = setTimeout(() => finish(false), timeoutMs);
      timer.unref?.();
      const onExit = (): void => finish(true);
      child.once("exit", onExit);
    });
  }

  private async forceTerminate(child: ChildProcess): Promise<void> {
    if (child.exitCode !== null || child.signalCode !== null) return;
    child.kill("SIGTERM");
    if (!(await this.waitForExit(child, KILL_GRACE_MS))) {
      child.kill("SIGKILL");
      await this.waitForExit(child, KILL_GRACE_MS);
    }
  }

  private attachOutput(child: ChildProcess, streamName: "stdout" | "stderr"): void {
    const stream = child[streamName];
    if (!stream) return;
    let buffer = "";
    stream.setEncoding("utf8");
    stream.on("data", (chunk: string) => {
      buffer += chunk;
      if (buffer.length > MAX_LOG_BUFFER) buffer = buffer.slice(-MAX_LOG_BUFFER);
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim().length > 0) this.log(streamName === "stdout" ? "debug" : "warn", "engine_output", { stream: streamName, line });
      }
    });
  }

  private log(level: Exclude<SdkLogLevel, "silent">, event: string, fields: Record<string, unknown>): void {
    if (this.logLevel === "silent" || LEVEL_WEIGHT[level] < LEVEL_WEIGHT[this.logLevel]) return;
    const line = JSON.stringify({ timestamp: new Date().toISOString(), scope: "sdk-process", level, event, ...fields });
    if (level === "error" || level === "warn") console.error(line);
    else console.info(line);
  }
}

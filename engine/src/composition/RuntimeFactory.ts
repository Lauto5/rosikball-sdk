import type { RuntimeType } from "../application/ports/contracts.js";
import type { HostRuntimePort } from "../application/ports/HostRuntimePort.js";
import { RuntimeInitializationError } from "../errors.js";
import type { HeadlessEnvironmentConfig } from "../runtime/environment/HeadlessEnvironment.js";
import {
  ChromiumRuntime,
  type ChromiumHostOptions,
} from "../runtime/chromium/index.js";
import { NodeRuntime } from "../runtime/node/NodeRuntime.js";

export interface RuntimeFactoryOptions {
  runtime?: RuntimeType;
  origin?: string;
  cacheDirectory?: string;
  search?: string;
  environment?: HeadlessEnvironmentConfig;
  chromium?: ChromiumHostOptions;
  readyTimeoutMs?: number;
  readyPollMs?: number;
}

export const DEFAULT_RUNTIME: RuntimeType = "chromium";

/**
 * Composition root for runtime selection. This is the only place where the
 * concrete Chromium and Node.js adapters are referenced.
 */
export function createHostRuntime(
  options: RuntimeFactoryOptions = {},
): HostRuntimePort {
  const runtime = options.runtime ?? DEFAULT_RUNTIME;
  switch (runtime) {
    case "chromium":
      return new ChromiumRuntime(options.chromium ?? {});
    case "node":
      return new NodeRuntime({
        ...(options.origin !== undefined ? { origin: options.origin } : {}),
        ...(options.cacheDirectory !== undefined
          ? { cacheDirectory: options.cacheDirectory }
          : {}),
        ...(options.search !== undefined ? { search: options.search } : {}),
        ...(options.environment !== undefined
          ? { environment: options.environment }
          : {}),
        ...(options.readyTimeoutMs !== undefined
          ? { readyTimeoutMs: options.readyTimeoutMs }
          : {}),
        ...(options.readyPollMs !== undefined
          ? { readyPollMs: options.readyPollMs }
          : {}),
      });
    default:
      throw new RuntimeInitializationError(
        `Unsupported host runtime "${String(runtime)}".`,
      );
  }
}

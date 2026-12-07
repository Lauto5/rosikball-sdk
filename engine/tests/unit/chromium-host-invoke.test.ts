import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ChromiumRuntimeError,
  HostOperationError,
  UnsupportedHostOperationError,
} from "../../src/errors.js";
import { ChromiumHost } from "../../src/runtime/chromium/ChromiumHost.js";

interface HostHarness {
  closing: boolean;
  failure: string | null;
  failureListeners: Set<(error: Error) => void>;
  page: {
    isClosed: () => boolean;
    evaluate: (...args: unknown[]) => Promise<unknown>;
  };
}

function createHost(
  evaluate: (...args: unknown[]) => Promise<unknown>,
): HostHarness {
  const host = Object.create(ChromiumHost.prototype) as HostHarness;
  host.closing = false;
  host.failure = null;
  host.failureListeners = new Set();
  host.page = {
    isClosed: () => false,
    evaluate,
  };
  return host;
}

function invoke(
  host: HostHarness,
  method: string,
  args: unknown[] = [],
): Promise<boolean> {
  return ChromiumHost.prototype.invoke.call(
    host as unknown as ChromiumHost,
    method,
    args,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ChromiumHost.invoke classification", () => {
  it("fails only the operation when the host method rejects", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const host = createHost(async () => ({
      supported: true,
      queued: false,
      ok: false,
      message: "Player not found",
    }));
    const listener = vi.fn();
    host.failureListeners.add(listener);

    await expect(invoke(host, "kickPlayer", ["missing"])).rejects.toBeInstanceOf(
      HostOperationError,
    );
    expect(host.failure).toBeNull();
    expect(listener).not.toHaveBeenCalled();
  });

  it("treats an unsupported method as an operation-level error", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const host = createHost(async () => ({
      supported: false,
      queued: false,
    }));

    await expect(
      invoke(host, "unsupportedMethod"),
    ).rejects.toBeInstanceOf(UnsupportedHostOperationError);
    expect(host.failure).toBeNull();
  });

  it("treats an evaluate rejection as a fatal runtime failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const host = createHost(async () => {
      throw new Error("Target page, context or browser has been closed");
    });
    const listener = vi.fn();
    host.failureListeners.add(listener);

    await expect(invoke(host, "kickPlayer", ["missing"])).rejects.toBeInstanceOf(
      ChromiumRuntimeError,
    );
    expect(host.failure).toBe("room operation failed");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

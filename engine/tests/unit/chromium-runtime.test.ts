import { describe, expect, it, vi } from "vitest";

import type { ChromiumHost } from "../../src/runtime/chromium/ChromiumHost.js";
import { ChromiumRuntime } from "../../src/runtime/chromium/ChromiumRuntime.js";

function fakeHost(): {
  host: ChromiumHost;
  fail: (error: Error) => void;
  destroy: ReturnType<typeof vi.fn>;
} {
  let failure: ((error: Error) => void) | null = null;
  const destroy = vi.fn(async () => undefined);
  const host = {
    createRoom: vi.fn(),
    closeRoom: vi.fn(async () => undefined),
    destroy,
    onFailure: (listener: (error: Error) => void) => {
      failure = listener;
      return () => {
        failure = null;
      };
    },
  } as unknown as ChromiumHost;
  return {
    host,
    fail: (error) => failure?.(error),
    destroy,
  };
}

describe("ChromiumRuntime failure propagation", () => {
  it("marks the runtime failed and notifies subscribers", async () => {
    const fixture = fakeHost();
    const runtime = new ChromiumRuntime({}, async () => fixture.host);
    const listener = vi.fn();
    runtime.onFailure(listener);

    await runtime.start();
    fixture.fail(new Error("browser disconnected"));

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ message: "browser disconnected" }),
    );
    await expect(runtime.getHealth()).resolves.toMatchObject({
      runtime: "chromium",
      status: "FAILED",
      healthy: false,
      message: "browser disconnected",
    });
    await runtime.stop();
    expect(fixture.destroy).toHaveBeenCalledTimes(1);
  });

  it("unsubscribes failure listeners", async () => {
    const fixture = fakeHost();
    const runtime = new ChromiumRuntime({}, async () => fixture.host);
    const listener = vi.fn();
    const unsubscribe = runtime.onFailure(listener);
    await runtime.start();

    unsubscribe();
    fixture.fail(new Error("page crashed"));

    expect(listener).not.toHaveBeenCalled();
  });
});

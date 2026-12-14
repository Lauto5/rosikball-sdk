import { describe, expect, it } from "vitest";

import { parseRepServerIncoming } from "../../src/protocol/rep/index.js";

describe("REP envelope compatibility", () => {
  it("rejects a different protocol name", () => {
    const result = parseRepServerIncoming({
      protocol: "HAXBALL",
      version: 1,
      type: "AUTH",
      token: "secret",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("INVALID_MESSAGE");
  });

  it("reports unsupported versions with a stable error code", () => {
    const result = parseRepServerIncoming({
      protocol: "REP",
      version: 2,
      type: "AUTH",
      token: "secret",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UNSUPPORTED_VERSION");
      expect(result.error.message).toContain("version 1");
    }
  });
});

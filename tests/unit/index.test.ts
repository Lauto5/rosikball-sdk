import { describe, expect, it } from "vitest";

import { SDK_NAME } from "../../src/index";

describe("sdk entry", () => {
  it("exposes the package name", () => {
    expect(SDK_NAME).toBe("rosikball-sdk");
  });
});

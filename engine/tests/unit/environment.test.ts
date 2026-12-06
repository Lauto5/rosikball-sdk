import { afterEach, describe, expect, it } from "vitest";

import { HeadlessEnvironment } from "../../src/runtime/environment/HeadlessEnvironment.js";
import type { HeadlessEnvironmentDependencies } from "../../src/runtime/environment/HeadlessEnvironment.js";

class FakeWebSocket {}
class FakeXmlHttpRequest {}
class FakePeerConnection {}

const dependencies: HeadlessEnvironmentDependencies = {
  webSocket: FakeWebSocket as unknown as HeadlessEnvironmentDependencies["webSocket"],
  xmlHttpRequest: FakeXmlHttpRequest,
  rtc: {
    RTCPeerConnection: FakePeerConnection,
    RTCSessionDescription: class RTCSessionDescription {},
    RTCIceCandidate: class RTCIceCandidate {},
  },
};

let environment: HeadlessEnvironment | null = null;

afterEach(async () => {
  await environment?.destroy();
  environment = null;
});

describe("HeadlessEnvironment", () => {
  it("creates browser-compatible globals with headless defaults", () => {
    environment = new HeadlessEnvironment({ dependencies });
    const window = environment.createWindow();

    expect(window.location.search).toBe("?headless=1");
    expect(window.document).toBeDefined();
    expect(window.WebSocket).toBe(FakeWebSocket);
    expect((globalThis as Record<string, unknown>).WebSocket).toBe(FakeWebSocket);
    expect((globalThis as Record<string, unknown>).XMLHttpRequest).toBe(FakeXmlHttpRequest);
    expect((globalThis as Record<string, unknown>).RTCPeerConnection).toBe(FakePeerConnection);
  });


  it("supports the DOM fragment and multi-node append APIs used by the chat UI", () => {
    environment = new HeadlessEnvironment({ dependencies });
    const window = environment.createWindow();
    const document = window.document as unknown as {
      createElement(tag: string): Element;
      createTextNode(text: string): Element;
      createDocumentFragment(): Element;
    };

    const fragment = document.createDocumentFragment();
    const span = document.createElement("span");
    fragment.append(document.createTextNode("host"), span);

    expect(fragment.childElementCount).toBe(2);
    expect(fragment.children[0]?.textContent).toBe("host");
    expect(fragment.children[1]).toBe(span);
  });

  it("returns the same window on repeated calls", () => {
    environment = new HeadlessEnvironment({ dependencies });
    expect(environment.createWindow()).toBe(environment.createWindow());
  });

  it("restores globals on destroy", async () => {
    environment = new HeadlessEnvironment({ dependencies });
    environment.createWindow();
    expect("window" in globalThis).toBe(true);

    await environment.destroy();
    environment = null;

    expect("window" in globalThis).toBe(false);
    expect((globalThis as Record<string, unknown>).WebSocket).not.toBe(FakeWebSocket);
  });
});

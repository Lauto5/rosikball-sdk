import {
  createBrowserGlobals,
  terminateAllWorkers,
  type AnyRecord,
  type BrowserGlobals,
  type BrowserGlobalsOptions,
  type ScriptLoader,
} from "../adapters/browser-apis/dom.js";
import { createAmmoScriptLoader } from "../adapters/browser-apis/scriptLoader.js";
import { createWebSocketConstructor, type WebSocketConstructor } from "../adapters/websocket/websocket.js";
import { createRtcGlobals, type RtcGlobals } from "../adapters/webrtc/webrtc.js";
import { createXmlHttpRequestConstructor } from "../adapters/xhr/xhr.js";
import { RuntimeInitializationError } from "../../errors.js";
import type { HeadlessEnvironment as HeadlessEnvironmentContract, HeadlessWindow } from "./types.js";

export interface HeadlessEnvironmentDependencies {
  webSocket?: WebSocketConstructor;
  rtc?: RtcGlobals;
  xmlHttpRequest?: unknown;
  scriptLoader?: ScriptLoader;
}

export interface HeadlessEnvironmentConfig extends BrowserGlobalsOptions {
  dependencies?: HeadlessEnvironmentDependencies;
}

interface InstalledGlobal {
  key: string;
  descriptor: PropertyDescriptor | undefined;
}

/**
 * Provides the browser-compatible globals required by the official host and
 * restores the previous Node.js globals on shutdown.
 */
export class HeadlessEnvironment implements HeadlessEnvironmentContract {
  private readonly config: HeadlessEnvironmentConfig;
  private readonly dependencies: HeadlessEnvironmentDependencies;
  private globals: BrowserGlobals | null = null;
  private installedNetworkGlobals: InstalledGlobal[] = [];

  public constructor(config: HeadlessEnvironmentConfig = {}) {
    this.config = config;
    this.dependencies = config.dependencies ?? {};
  }

  public get window(): HeadlessWindow | null {
    return (this.globals?.window as HeadlessWindow | undefined) ?? null;
  }

  public createWindow(): HeadlessWindow {
    if (this.globals) return this.globals.window as HeadlessWindow;

    try {
      const holder: { window: AnyRecord | null } = { window: null };
      const scriptLoader = this.dependencies.scriptLoader ?? createAmmoScriptLoader(() => {
        if (!holder.window) throw new RuntimeInitializationError("Script loader invoked before window creation.");
        return holder.window;
      });

      const globals = createBrowserGlobals({
        headless: this.config.headless ?? true,
        ...(this.config.origin ? { origin: this.config.origin } : {}),
        ...(this.config.pathname ? { pathname: this.config.pathname } : {}),
        ...(this.config.search !== undefined ? { search: this.config.search } : {}),
        ...(this.config.userAgent ? { userAgent: this.config.userAgent } : {}),
        scriptLoader,
      });
      holder.window = globals.window;
      this.globals = globals;
      this.installNetworkGlobals(globals.window);
      return globals.window as HeadlessWindow;
    } catch (error) {
      throw new RuntimeInitializationError("Failed to create the headless browser environment.", { cause: error });
    }
  }

  public async destroy(): Promise<void> {
    terminateAllWorkers();
    for (const installed of this.installedNetworkGlobals.reverse()) {
      try {
        if (installed.descriptor) Object.defineProperty(globalThis, installed.key, installed.descriptor);
        else delete (globalThis as AnyRecord)[installed.key];
      } catch {
        // Best-effort restoration of a global that may be non-configurable.
      }
    }
    this.installedNetworkGlobals = [];
    this.globals?.restore();
    this.globals = null;
  }

  private installNetworkGlobals(window: AnyRecord): void {
    const webSocket = this.dependencies.webSocket ?? createWebSocketConstructor();
    const rtc = this.dependencies.rtc ?? createRtcGlobals();
    const xmlHttpRequest = this.dependencies.xmlHttpRequest ?? createXmlHttpRequestConstructor();

    window.WebSocket = webSocket;
    window.navigator.mediaDevices = {
      getUserMedia: async (): Promise<never> => {
        throw new Error("Media devices are not available in the headless runtime.");
      },
      enumerateDevices: async (): Promise<unknown[]> => [],
    };

    this.installGlobal("WebSocket", webSocket);
    this.installGlobal("XMLHttpRequest", xmlHttpRequest);

    for (const [key, value] of Object.entries(rtc)) {
      if (value === undefined) continue;
      window[key] = value;
      this.installGlobal(key, value);
    }
  }

  private installGlobal(key: string, value: unknown): void {
    this.installedNetworkGlobals.push({
      key,
      descriptor: Object.getOwnPropertyDescriptor(globalThis, key),
    });
    try {
      Object.defineProperty(globalThis, key, {
        value,
        configurable: true,
        writable: true,
        enumerable: false,
      });
    } catch {
      try {
        (globalThis as AnyRecord)[key] = value;
      } catch {
        // If assignment fails, the window object still exposes the adapter.
      }
    }
  }
}

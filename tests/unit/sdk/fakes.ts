import type { EngineBootstrapInfo } from "../../../src/application/ports/EngineBootstrapInfo.js";

import type { EngineExitInfo, EngineProcessPort } from "../../../src/application/ports/EngineProcessPort";
import type { RepConnectionPort } from "../../../src/application/ports/RepConnectionPort";

export const BOOTSTRAP: EngineBootstrapInfo = {
  host: "127.0.0.1",
  port: 12345,
  token: "test-token-0123456789",
  protocolVersion: 1,
};

export interface RecordedRequest {
  method: string;
  params: unknown;
}

type RequestHandler = (params: unknown) => unknown | Promise<unknown>;

export class FakeConnection implements RepConnectionPort {
  public readonly requests: RecordedRequest[] = [];
  public connectInfo: EngineBootstrapInfo | null = null;
  public connectCalls = 0;
  public disconnectCalls = 0;
  public connectError: Error | null = null;

  private readonly handlers = new Map<string, Set<(data: unknown) => void>>();
  private readonly disconnectHandlers = new Set<(error: Error) => void>();
  private readonly responses = new Map<string, RequestHandler>();

  public constructor() {
    this.responses.set("engine.getStatus", () => ({ state: "READY", roomCreated: false, connected: false }));
    this.responses.set("room.create", () => ({
      roomCode: "ABC123",
      roomLink: "http://localhost/?join=ABC123",
      gameRunning: false,
      playerCount: 0,
    }));
    this.responses.set("room.getInfo", () => ({
      roomCode: "ABC123",
      roomLink: "http://localhost/?join=ABC123",
      gameRunning: false,
      playerCount: 0,
    }));
    this.responses.set("room.getPlayers", () => []);
    this.responses.set("room.close", () => ({ closed: true }));
    for (const method of [
      "room.sendAnnouncement",
      "room.sendChat",
      "room.setPlayerTeam",
      "room.setPlayerAdmin",
      "room.kickPlayer",
      "room.clearBan",
      "room.startGame",
      "room.stopGame",
      "room.pauseGame",
      "room.setTimeLimit",
      "room.setScoreLimit",
    ]) {
      this.responses.set(method, () => ({ queued: true }));
    }
  }

  public setResponse(method: string, handler: RequestHandler): void {
    this.responses.set(method, handler);
  }

  public async connect(info: EngineBootstrapInfo): Promise<void> {
    this.connectCalls += 1;
    if (this.connectError) throw this.connectError;
    this.connectInfo = info;
  }

  public async request<T = unknown>(method: string, params?: unknown): Promise<T> {
    this.requests.push({ method, params });
    const handler = this.responses.get(method);
    if (!handler) throw new Error(`Unexpected request: ${method}`);
    return (await handler(params)) as T;
  }

  public on(event: string, listener: (data: unknown) => void): () => void {
    let group = this.handlers.get(event);
    if (!group) {
      group = new Set();
      this.handlers.set(event, group);
    }
    group.add(listener);
    return () => group?.delete(listener);
  }

  public onDisconnect(listener: (error: Error) => void): () => void {
    this.disconnectHandlers.add(listener);
    return () => this.disconnectHandlers.delete(listener);
  }

  public async disconnect(): Promise<void> {
    this.disconnectCalls += 1;
  }

  public emit(event: string, data: unknown): void {
    for (const listener of this.handlers.get(event) ?? []) listener(data);
  }

  public emitDisconnect(error: Error): void {
    for (const listener of [...this.disconnectHandlers]) listener(error);
  }

  public methods(): string[] {
    return this.requests.map((request) => request.method);
  }
}

export class FakeProcessManager implements EngineProcessPort {
  public startCalls = 0;
  public stopCalls = 0;
  public startError: Error | null = null;
  public startGate: Promise<void> | null = null;

  private readonly exitListeners = new Set<(info: EngineExitInfo) => void>();

  public async start(): Promise<EngineBootstrapInfo> {
    this.startCalls += 1;
    if (this.startGate) await this.startGate;
    if (this.startError) throw this.startError;
    return BOOTSTRAP;
  }

  public async stop(): Promise<void> {
    this.stopCalls += 1;
  }

  public onExit(listener: (info: EngineExitInfo) => void): () => void {
    this.exitListeners.add(listener);
    return () => this.exitListeners.delete(listener);
  }

  public emitExit(info: EngineExitInfo = { code: 1, signal: null }): void {
    for (const listener of [...this.exitListeners]) listener(info);
  }
}

export const PLAYER = {
  id: "p1",
  name: "Alice",
  team: "red",
  admin: false,
  owner: true,
  bot: false,
  verified: true,
};

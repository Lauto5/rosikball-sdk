import {
  HostOperationError,
  RoomClosedError,
  UnsupportedHostOperationError,
} from "../../errors.js";
import type {
  HostActionResult,
  HostEvent,
  HostRoomAction,
  PlayerSnapshot,
  RoomInfoSnapshot,
} from "../../application/ports/contracts.js";
import type {
  HostEventListener,
  HostRoomPort,
} from "../../application/ports/HostRoomPort.js";
import { RoomEventBridge } from "../../room/eventBridge.js";
import { readPlayers, readRoomInfo } from "../../room/snapshots.js";
import type { RosikRoom } from "../host/host.types.js";

type LegacyRoomMethod = (...args: unknown[]) => unknown;

interface ActionInvocation {
  method: string;
  args: unknown[];
}

function actionInvocation(action: HostRoomAction): ActionInvocation {
  switch (action.type) {
    case "sendAnnouncement":
      return {
        method: "sendAnnouncement",
        args: [action.message, action.targetId ?? null, action.options ?? {}],
      };
    case "sendChat":
      return {
        method: "sendChat",
        args: [action.message, action.targetId ?? null],
      };
    case "setPlayerTeam":
      return {
        method: "setPlayerTeam",
        args: [action.playerId, action.team],
      };
    case "setPlayerAdmin":
      return {
        method: "setPlayerAdmin",
        args: [action.playerId, action.admin ?? true],
      };
    case "kickPlayer":
      return {
        method: "kickPlayer",
        args: [action.playerId, action.reason ?? "", action.ban ?? false],
      };
    case "clearBan":
      return { method: "clearBan", args: [action.playerId] };
    case "startGame":
      return { method: "startGame", args: [] };
    case "stopGame":
      return { method: "stopGame", args: [] };
    case "pauseGame":
      return {
        method: "pauseGame",
        args: [action.paused ?? true, action.by ?? null],
      };
    case "setTimeLimit":
      return { method: "setTimeLimit", args: [action.minutes] };
    case "setScoreLimit":
      return { method: "setScoreLimit", args: [action.goals] };
  }
}

/**
 * Adapts the legacy callback-based official room to HostRoomPort. It reuses
 * RoomEventBridge for event normalization and never exposes the live room.
 */
export class LegacyHostRoomPort implements HostRoomPort {
  private readonly room: RosikRoom;
  private readonly closeRoom: () => Promise<void>;
  private readonly bridge: RoomEventBridge;
  private readonly listeners = new Set<HostEventListener>();
  private closed = false;
  private closePromise: Promise<void> | null = null;

  public constructor(room: RosikRoom, closeRoom: () => Promise<void>) {
    this.room = room;
    this.closeRoom = closeRoom;
    this.bridge = new RoomEventBridge(room, (event) => this.emit(event));
    this.bridge.attach();
  }

  public getInfo(): RoomInfoSnapshot {
    return readRoomInfo(this.room);
  }

  public getPlayers(): PlayerSnapshot[] {
    return readPlayers(this.room);
  }

  public async executeAction(
    action: HostRoomAction,
  ): Promise<HostActionResult> {
    if (this.closed) {
      throw new RoomClosedError(action.type);
    }
    const { method, args } = actionInvocation(action);
    const candidate = (this.room as unknown as Record<string, unknown>)[method];
    if (typeof candidate !== "function") {
      throw new UnsupportedHostOperationError(method);
    }
    let result: unknown;
    try {
      result = await (candidate as LegacyRoomMethod).apply(this.room, args);
    } catch (error) {
      throw new HostOperationError(action.type, error);
    }
    return { queued: result !== false };
  }

  public onEvent(listener: HostEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public close(): Promise<void> {
    if (this.closePromise) return this.closePromise;
    this.closePromise = this.performClose();
    return this.closePromise;
  }

  private async performClose(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    this.bridge.detach();
    this.listeners.clear();
    await this.closeRoom();
  }

  private emit(event: HostEvent): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch {
        // A faulty subscriber must not break room callbacks or other listeners.
      }
    }
  }
}

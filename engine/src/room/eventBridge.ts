import type { RosikPlayer, RosikRoom } from "../runtime/host/host.types.js";
import type { RoomRuntimeEvent } from "./events.js";
import { toPlayerSnapshot, toPlayerSnapshotOrNull } from "./snapshots.js";

type HostHandler = (...args: unknown[]) => unknown;
type EventEmitter = (event: RoomRuntimeEvent) => void;

interface InstalledHandler {
  name: string;
  original: HostHandler | undefined;
  hadOwnProperty: boolean;
}

/**
 * Subscribes to the official room callbacks without replacing their behaviour.
 * The official host exposes events as assignable callback properties, not as an
 * EventEmitter, so the bridge installs wrappers and restores them on detach.
 *
 * Verified against room-script.mjs:
 *   onPlayerJoin(player)
 *   onPlayerLeave(player, reason)
 *   onPlayerTeamChange(player, byPlayer | null)
 *   onPlayerAdminChange(player, byPlayer | null)
 *   onGameStart(player | null)
 *   onGameStop(player | null)
 *   onGamePause(player | null)
 *   onGameUnpause(player | null)
 */
export class RoomEventBridge {
  private readonly room: RosikRoom;
  private readonly surface: Record<string, unknown>;
  private readonly emit: EventEmitter;
  private readonly installed: InstalledHandler[] = [];
  private attached = false;

  public constructor(room: RosikRoom, emit: EventEmitter) {
    this.room = room;
    this.surface = room as unknown as Record<string, unknown>;
    this.emit = emit;
  }

  public attach(): void {
    if (this.attached) return;
    this.attached = true;

    this.install("onPlayerJoin", (player) => {
      this.send({ event: "room.playerJoin", data: toPlayerSnapshot(player as RosikPlayer) });
    });

    this.install("onPlayerLeave", (player, reason) => {
      this.send({
        event: "room.playerLeave",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          ...(typeof reason === "string" ? { reason } : {}),
        },
      });
    });

    this.install("onPlayerTeamChange", (player, byPlayer) => {
      this.send({
        event: "room.playerTeamChange",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          byPlayer: toPlayerSnapshotOrNull(byPlayer),
        },
      });
    });

    this.install("onPlayerAdminChange", (player, byPlayer) => {
      this.send({
        event: "room.playerAdminChange",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          byPlayer: toPlayerSnapshotOrNull(byPlayer),
        },
      });
    });

    this.install("onGameStart", (player) => {
      this.send({ event: "room.gameStart", data: { player: toPlayerSnapshotOrNull(player) } });
    });

    this.install("onGameStop", (player) => {
      this.send({ event: "room.gameStop", data: { player: toPlayerSnapshotOrNull(player) } });
    });

    this.install("onGamePause", (player) => {
      this.send({ event: "room.gamePause", data: { player: toPlayerSnapshotOrNull(player) } });
    });

    this.install("onGameUnpause", (player) => {
      this.send({ event: "room.gameUnpause", data: { player: toPlayerSnapshotOrNull(player) } });
    });
  }

  public detach(): void {
    if (!this.attached) return;
    this.attached = false;
    for (const { name, original, hadOwnProperty } of this.installed.reverse()) {
      if (hadOwnProperty && original) this.surface[name] = original;
      else delete this.surface[name];
    }
    this.installed.length = 0;
  }

  private install(name: string, handler: HostHandler): void {
    const original = this.surface[name];
    const originalHandler = typeof original === "function" ? (original as HostHandler) : undefined;
    const hadOwnProperty = Object.prototype.hasOwnProperty.call(this.surface, name);
    this.installed.push({ name, original: originalHandler, hadOwnProperty });

    this.surface[name] = (...args: unknown[]): unknown => {
      let result: unknown;
      if (originalHandler) {
        try {
          result = originalHandler.apply(this.room, args);
        } catch {
          // The official host already isolates callback failures. Preserve its
          // behaviour and keep forwarding events to protocol clients.
        }
      }
      try {
        handler(...args);
      } catch {
        // Event serialization/broadcast failures must not break the room loop.
      }
      return result;
    };
  }

  private send(event: RoomRuntimeEvent): void {
    this.emit(event);
  }
}

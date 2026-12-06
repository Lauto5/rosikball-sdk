import type { Player } from "../domain/entities/Player.js";
import type { AnnouncementOptions, PlayerTeam } from "../domain/entities/RoomControl.js";
import type { RoomEvents } from "../domain/entities/RoomEvents.js";
import type { RoomInfo } from "../domain/entities/RoomInfo.js";
import {
  EngineRequestError,
  PlayerNotFoundError,
  RoomClosedError,
  RoomOperationError,
  UnsupportedOperationError,
} from "../domain/errors/SdkError.js";
import { parsePlayer, parsePlayers, parseRoomInfo } from "../application/mappers/room.js";
import type { RepConnectionPort } from "../application/ports/RepConnectionPort.js";
import { TypedEventEmitter } from "./events/TypedEventEmitter.js";

export interface RoomDependencies {
  link: string;
  connection: RepConnectionPort;
  onClosed?: () => void;
  onEventError?: (error: unknown) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseQueuedResult(value: unknown): boolean {
  if (!isRecord(value) || typeof value.queued !== "boolean") {
    throw new EngineRequestError("The engine returned an invalid room operation result.");
  }
  return value.queued;
}

/**
 * Public handle for the single room owned by a RosikBall SDK instance.
 */
export class Room {
  public readonly link: string;

  private readonly connection: RepConnectionPort;
  private readonly emitter = new TypedEventEmitter<RoomEvents>();
  private readonly unsubscribers: Array<() => void> = [];
  private readonly onClosed: (() => void) | undefined;
  private readonly onEventError: ((error: unknown) => void) | undefined;
  private closed = false;

  public constructor(dependencies: RoomDependencies) {
    this.link = dependencies.link;
    this.connection = dependencies.connection;
    this.onClosed = dependencies.onClosed;
    this.onEventError = dependencies.onEventError;
    this.subscribeEvents();
  }

  public async getInfo(): Promise<RoomInfo> {
    return this.parse(await this.request("room.getInfo"), parseRoomInfo);
  }

  public async getPlayers(): Promise<Player[]> {
    return this.parse(await this.request("room.getPlayers"), parsePlayers);
  }

  /**
   * Sends a system announcement. Returns true when the host queued it for the
   * next tick, false when the host declined it (for example while a map script
   * controls the room). Queued does not mean already displayed.
   */
  public sendAnnouncement(
    message: string,
    targetId?: string | null,
    options?: AnnouncementOptions,
  ): Promise<boolean> {
    return this.execute(
      "room.sendAnnouncement",
      {
        message,
        ...(targetId !== undefined ? { targetId } : {}),
        ...(options !== undefined ? { options } : {}),
      },
      targetId ?? undefined,
    );
  }

  /** Sends a host chat line to everyone or to one player. */
  public sendChat(message: string, targetId?: string | null): Promise<boolean> {
    return this.execute(
      "room.sendChat",
      { message, ...(targetId !== undefined ? { targetId } : {}) },
      targetId ?? undefined,
    );
  }

  public setPlayerTeam(playerId: string, team: PlayerTeam): Promise<boolean> {
    return this.execute("room.setPlayerTeam", { playerId, team }, playerId);
  }

  public setPlayerAdmin(playerId: string, admin: boolean): Promise<boolean> {
    return this.execute("room.setPlayerAdmin", { playerId, admin }, playerId);
  }

  public kickPlayer(playerId: string, reason?: string, ban = false): Promise<boolean> {
    return this.execute(
      "room.kickPlayer",
      { playerId, ...(reason !== undefined ? { reason } : {}), ban },
      playerId,
    );
  }

  public clearBan(playerId: string): Promise<boolean> {
    return this.execute("room.clearBan", { playerId });
  }

  /** Starts or restarts the match, matching the official host semantics. */
  public startGame(): Promise<boolean> {
    return this.execute("room.startGame", undefined);
  }

  public stopGame(): Promise<boolean> {
    return this.execute("room.stopGame", undefined);
  }

  /** Pauses or resumes the match. False means there was no transition to make. */
  public pauseGame(paused = true, by?: string): Promise<boolean> {
    return this.execute("room.pauseGame", {
      paused,
      ...(by !== undefined ? { by } : {}),
    });
  }

  public setTimeLimit(minutes: number): Promise<boolean> {
    return this.execute("room.setTimeLimit", { minutes });
  }

  public setScoreLimit(goals: number): Promise<boolean> {
    return this.execute("room.setScoreLimit", { goals });
  }

  public async close(): Promise<void> {
    if (this.closed) return;
    try {
      await this.request("room.close");
    } finally {
      this.markClosed();
    }
  }

  public on<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): () => void {
    return this.emitter.on(event, listener);
  }

  public off<K extends keyof RoomEvents>(event: K, listener: (payload: RoomEvents[K]) => void): void {
    this.emitter.off(event, listener);
  }

  /** @internal Called by the SDK during shutdown or after a fatal error. */
  public markClosed(): void {
    if (this.closed) return;
    this.closed = true;
    for (const unsubscribe of this.unsubscribers.splice(0)) {
      try {
        unsubscribe();
      } catch {
        // Event bridge cleanup must be best-effort.
      }
    }
    this.emitter.removeAllListeners();
    this.onClosed?.();
  }

  private async execute(method: string, params: unknown, playerId?: string): Promise<boolean> {
    try {
      return parseQueuedResult(await this.request(method, params));
    } catch (error) {
      if (error instanceof EngineRequestError) {
        if (error.repCode === "PLAYER_NOT_FOUND") {
          throw new PlayerNotFoundError(playerId ?? "unknown", { cause: error });
        }
        if (error.repCode === "ROOM_ACTION_REJECTED") {
          throw new RoomOperationError(`The official host rejected the "${method}" operation.`, {
            cause: error,
          });
        }
        if (error.repCode === "UNSUPPORTED_OPERATION") {
          throw new UnsupportedOperationError(
            `This RosikBall host does not support the "${method}" operation.`,
            { cause: error },
          );
        }
      }
      throw error;
    }
  }

  private async request(method: string, params?: unknown): Promise<unknown> {
    if (this.closed) throw new RoomClosedError();
    try {
      return await this.connection.request(method, params);
    } catch (error) {
      if (error instanceof EngineRequestError && error.repCode === "ROOM_NOT_FOUND") {
        this.markClosed();
        throw new RoomClosedError("The room no longer exists.", { cause: error });
      }
      throw error;
    }
  }

  private parse<T>(value: unknown, parser: (input: unknown) => T): T {
    try {
      return parser(value);
    } catch (error) {
      this.onEventError?.(error);
      throw error;
    }
  }

  private subscribeEvents(): void {
    this.unsubscribers.push(
      this.connection.on("room.playerJoin", (data) => {
        this.emitSafely("playerJoin", () => parsePlayer(data));
      }),
      this.connection.on("room.playerLeave", (data) => {
        this.emitSafely("playerLeave", () => {
          if (!isRecord(data)) throw new Error("Invalid playerLeave payload.");
          const player = parsePlayer(data.player);
          const reason = typeof data.reason === "string" ? data.reason : undefined;
          return { player, ...(reason !== undefined ? { reason } : {}) };
        });
      }),
      this.connection.on("room.playerTeamChange", (data) => {
        this.emitSafely("playerTeamChange", () => this.readPlayerChange(data));
      }),
      this.connection.on("room.playerAdminChange", (data) => {
        this.emitSafely("playerAdminChange", () => this.readPlayerChange(data));
      }),
      this.connection.on("room.gameStart", (data) => {
        this.emitSafely("gameStart", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.gameStop", (data) => {
        this.emitSafely("gameStop", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.gamePause", (data) => {
        this.emitSafely("gamePause", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.gameUnpause", (data) => {
        this.emitSafely("gameUnpause", () => ({ player: this.readOptionalPlayer(data) }));
      }),
    );
  }

  private readOptionalPlayer(data: unknown): Player | null {
    if (!isRecord(data)) throw new Error("Invalid game state payload.");
    return data.player === null ? null : parsePlayer(data.player);
  }

  private readPlayerChange(data: unknown): { player: Player; byPlayer: Player | null } {
    if (!isRecord(data)) throw new Error("Invalid player change payload.");
    return {
      player: parsePlayer(data.player),
      byPlayer: data.byPlayer === null ? null : parsePlayer(data.byPlayer),
    };
  }

  private emitSafely<K extends keyof RoomEvents>(event: K, build: () => RoomEvents[K]): void {
    if (this.closed) return;
    try {
      this.emitter.emit(event, build());
    } catch (error) {
      this.onEventError?.(error);
    }
  }
}

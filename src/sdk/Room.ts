import type { Player } from "../domain/entities/Player.js";
import type { RoomEvents } from "../domain/entities/RoomEvents.js";
import type { RoomInfo } from "../domain/entities/RoomInfo.js";
import { EngineRequestError, RoomClosedError } from "../domain/errors/SdkError.js";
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

  private async request(method: string): Promise<unknown> {
    if (this.closed) throw new RoomClosedError();
    try {
      return await this.connection.request(method);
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
      this.connection.on("room.gameStart", (data) => {
        this.emitSafely("gameStart", () => ({ player: this.readOptionalPlayer(data) }));
      }),
      this.connection.on("room.gameStop", (data) => {
        this.emitSafely("gameStop", () => ({ player: this.readOptionalPlayer(data) }));
      }),
    );
  }

  private readOptionalPlayer(data: unknown): Player | null {
    if (!isRecord(data)) throw new Error("Invalid game state payload.");
    return data.player === null ? null : parsePlayer(data.player);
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

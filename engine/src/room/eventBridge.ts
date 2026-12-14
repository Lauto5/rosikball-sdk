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

    this.install("onRoomLink", (link, code) => {
      this.send({
        event: "room.link",
        data: { link: asString(link), code: asString(code) },
      });
    });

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

    this.install("onPlayerKicked", (player, reason, ban, byPlayer) => {
      this.send({
        event: "room.playerKicked",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          ...(typeof reason === "string" ? { reason } : {}),
          ban: ban === true,
          byPlayer: toPlayerSnapshotOrNull(byPlayer),
        },
      });
    });

    this.install("onPlayerChat", (player, text, context) => {
      const chat = isRecord(context) ? context : {};
      this.send({
        event: "room.playerChat",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          text: asString(text),
          scope: asChatScope(chat.scope),
          to: toPlayerSnapshotOrNull(chat.to),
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

    this.install("onPlayerAfkChange", (player, afk, by) => {
      this.send({
        event: "room.playerAfkChange",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          afk: afk === true,
          by: asAfkBy(by),
        },
      });
    });

    this.install("onTeamsLockChange", (locked, byPlayer) => {
      this.send({
        event: "room.teamsLockChange",
        data: {
          locked: locked === true,
          byPlayer: toPlayerSnapshotOrNull(byPlayer),
        },
      });
    });

    this.install("onLeagueChange", (on, byPlayer) => {
      this.send({
        event: "room.leagueChange",
        data: {
          on: on === true,
          byPlayer: toPlayerSnapshotOrNull(byPlayer),
        },
      });
    });

    this.install("onLeagueMatchStart", (code) => {
      this.send({ event: "room.leagueMatchStart", data: { code: asString(code) } });
    });

    this.install("onMatchPublished", (code, report) => {
      this.send({
        event: "room.matchPublished",
        data: { code: asString(code), report: toPlain(report) },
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

    this.install("onStadiumChange", (name, byPlayer) => {
      this.send({
        event: "room.stadiumChange",
        data: { name: asString(name), byPlayer: toPlayerSnapshotOrNull(byPlayer) },
      });
    });

    this.install("onKickRateLimitSet", (min, rate, burst, byPlayer) => {
      this.send({
        event: "room.kickRateLimitSet",
        data: {
          min: asNumber(min),
          rate: asNumber(rate),
          burst: asNumber(burst),
          byPlayer: toPlayerSnapshotOrNull(byPlayer),
        },
      });
    });

    this.install("onTeamGoal", (team, scorer, assist, ownGoal, where) => {
      this.send({
        event: "room.teamGoal",
        data: {
          team: team === "blue" ? "blue" : "red",
          scorer: toPlayerSnapshotOrNull(scorer),
          assist: toPlayerSnapshotOrNull(assist),
          ownGoal: ownGoal === true,
          where: readGoalWhere(where),
        },
      });
    });

    this.install("onPlayerBallKick", (player, ball) => {
      this.send({
        event: "room.playerBallKick",
        data: { player: toPlayerSnapshot(player as RosikPlayer), ball: toPlain(ball) },
      });
    });

    this.install("onPlayerBallTouch", (player, ball) => {
      this.send({
        event: "room.playerBallTouch",
        data: { player: toPlayerSnapshot(player as RosikPlayer), ball: toPlain(ball) },
      });
    });

    this.install("onTeamVictory", (result) => {
      const record = isRecord(result) ? result : {};
      this.send({
        event: "room.teamVictory",
        data: {
          winner:
            record.winner === "red" || record.winner === "blue" || record.winner === "draw"
              ? record.winner
              : null,
          red: asNumber(record.red),
          blue: asNumber(record.blue),
        },
      });
    });

    this.install("onPositionsReset", () => {
      this.send({ event: "room.positionsReset", data: {} });
    });

    this.install("onGameTick", (tick) => {
      this.send({ event: "room.gameTick", data: { tick: asNumber(tick) } });
    });

    this.install("onPlayerEnergyPad", (player, info) => {
      const record = isRecord(info) ? info : {};
      this.send({
        event: "room.playerEnergyPad",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          pad: toPlain(record.pad),
          amount: asNumber(record.amount),
        },
      });
    });

    this.install("onTimer", (id) => {
      this.send({ event: "room.timer", data: { id: toPlain(id) } });
    });

    this.install("onBallArea", (ball, area, inside, at) => {
      this.send({
        event: "room.ballArea",
        data: {
          ball: toPlain(ball),
          area: toPlain(area),
          inside: inside === true,
          at: readAreaCrossing(at),
        },
      });
    });

    this.install("onPlayerArea", (player, area, inside, at) => {
      this.send({
        event: "room.playerArea",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          area: toPlain(area),
          inside: inside === true,
          at: readAreaCrossing(at),
        },
      });
    });

    this.install("onPlayerButton", (player, button, down, held) => {
      this.send({
        event: "room.playerButton",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          button: asString(button),
          down: down === true,
          held: asNumber(held),
        },
      });
    });

    this.install("onPlayerInput", (player, prevInput) => {
      this.send({
        event: "room.playerInput",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          prevInput: toPlain(prevInput),
        },
      });
    });

    this.install("onPlayerActivity", (player) => {
      this.send({
        event: "room.playerActivity",
        data: { player: toPlayerSnapshot(player as RosikPlayer) },
      });
    });

    this.install("onPlayerContact", (a, b, info) => {
      const record = isRecord(info) ? info : {};
      this.send({
        event: "room.playerContact",
        data: {
          a: toPlayerSnapshot(a as RosikPlayer),
          b: toPlayerSnapshot(b as RosikPlayer),
          speed: asNumber(record.speed),
        },
      });
    });

    this.install("onPlayerSuspensionEnd", (player, back) => {
      this.send({
        event: "room.playerSuspensionEnd",
        data: {
          player: toPlayerSnapshot(player as RosikPlayer),
          back: back === true,
        },
      });
    });

    this.install("onPlayerWallJump", (player) => {
      this.send({
        event: "room.playerWallJump",
        data: { player: toPlayerSnapshot(player as RosikPlayer) },
      });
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function asChatScope(value: unknown): "all" | "team" | "private" {
  return value === "team" || value === "private" ? value : "all";
}

function asAfkBy(value: unknown): "self" | "idle" | "back" | "script" {
  return value === "self" || value === "idle" || value === "back" ? value : "script";
}

function toPlain(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return undefined;
  seen.add(value);
  if (Array.isArray(value)) return value.map((entry) => toPlain(entry, seen));
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry !== "function") result[key] = toPlain(entry, seen);
  }
  return result;
}

function readGoalWhere(value: unknown): {
  goal: unknown;
  zone?: unknown;
  defendedBy?: "red" | "blue" | null;
  x: number;
  y: number;
  z: number;
  ball?: unknown;
  script?: boolean;
} {
  const record = isRecord(value) ? value : {};
  const defendedBy =
    record.defendedBy === "red" || record.defendedBy === "blue"
      ? record.defendedBy
      : record.defendedBy === null
        ? null
        : undefined;
  return {
    goal: toPlain(record.goal),
    ...(record.zone !== undefined ? { zone: toPlain(record.zone) } : {}),
    ...(defendedBy !== undefined ? { defendedBy } : {}),
    x: asNumber(record.x),
    y: asNumber(record.y),
    z: asNumber(record.z),
    ...(record.ball !== undefined ? { ball: toPlain(record.ball) } : {}),
    ...(typeof record.script === "boolean" ? { script: record.script } : {}),
  };
}

function readAreaCrossing(value: unknown): {
  x: number;
  y: number;
  z: number;
  edge: string;
  lastTouch?: ReturnType<typeof toPlayerSnapshotOrNull>;
} {
  const record = isRecord(value) ? value : {};
  return {
    x: asNumber(record.x),
    y: asNumber(record.y),
    z: asNumber(record.z),
    edge: asString(record.edge),
    ...(record.lastTouch !== undefined
      ? { lastTouch: toPlayerSnapshotOrNull(record.lastTouch) }
      : {}),
  };
}

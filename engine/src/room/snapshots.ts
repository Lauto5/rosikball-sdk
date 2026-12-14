import type {
  CardLine,
  PlayerBadge,
  PlayerLook,
  PlayerSnapshot,
  PlayerSuspension,
  RoomInfoSnapshot,
  Vec3,
} from "../application/ports/contracts.js";
import type { RosikPlayer, RosikRoom } from "../runtime/host/host.types.js";

export type { PlayerSnapshot } from "../application/ports/contracts.js";
export type RoomInfo = RoomInfoSnapshot;

function readBoolean(input: Record<string, unknown>, key: string): boolean {
  return input[key] === true;
}

function readString(input: Record<string, unknown>, key: string): string | null {
  return typeof input[key] === "string" ? (input[key] as string) : null;
}

function readOptionalString(input: Record<string, unknown>, key: string): string | undefined {
  return typeof input[key] === "string" ? (input[key] as string) : undefined;
}

function readFiniteNumber(input: Record<string, unknown>, key: string): number | undefined {
  const value = input[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/**
 * Deep-copies plain JSON-like values so consumers never receive references to
 * live host objects. Functions and class instances are dropped.
 */
function clonePlain(value: unknown, depth = 0): unknown {
  if (depth > 12 || value === null) return value;
  if (typeof value !== "object") {
    return typeof value === "function" ? undefined : value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => clonePlain(entry, depth + 1));
  }
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const cloned = clonePlain(entry, depth + 1);
    if (cloned !== undefined) result[key] = cloned;
  }
  return result;
}

function readLook(value: unknown): PlayerLook | null {
  if (typeof value !== "object" || value === null) return null;
  const source = value as Record<string, unknown>;
  if (typeof source.pattern !== "string") return null;
  return {
    pattern: source.pattern,
    ...(typeof source.color === "string" || source.color === null
      ? { color: source.color as string | null }
      : {}),
    ...(typeof source.color2 === "string" || source.color2 === null
      ? { color2: source.color2 as string | null }
      : {}),
    ...(typeof source.avatar === "string" || source.avatar === null
      ? { avatar: source.avatar as string | null }
      : {}),
    ...(typeof source.avatarBorder === "string" || source.avatarBorder === null
      ? { avatarBorder: source.avatarBorder as string | null }
      : {}),
  };
}

function readCard(value: unknown): CardLine[] | null {
  if (!Array.isArray(value)) return null;
  return value
    .filter((line): line is Record<string, unknown> => typeof line === "object" && line !== null)
    .map((line) => ({
      text: typeof line.text === "string" ? line.text : "",
      ...(typeof line.color === "string" || line.color === null
        ? { color: line.color as string | null }
        : {}),
      ...(typeof line.bold === "boolean" ? { bold: line.bold } : {}),
    }));
}

function readBadges(value: unknown): PlayerBadge[] | null {
  if (!Array.isArray(value)) return null;
  return clonePlain(value) as PlayerBadge[];
}

function readSuspension(value: unknown): PlayerSuspension | null {
  if (typeof value !== "object" || value === null) return null;
  const source = value as Record<string, unknown>;
  if (source.team !== "red" && source.team !== "blue") return null;
  if (typeof source.seconds !== "number" || !Number.isFinite(source.seconds)) return null;
  return { team: source.team, seconds: source.seconds };
}

function readPosition(value: unknown): Vec3 | null {
  if (typeof value !== "object" || value === null) return null;
  const source = value as Record<string, unknown>;
  if (
    typeof source.x !== "number" ||
    typeof source.y !== "number" ||
    typeof source.z !== "number" ||
    !Number.isFinite(source.x) ||
    !Number.isFinite(source.y) ||
    !Number.isFinite(source.z)
  ) {
    return null;
  }
  return { x: source.x, y: source.y, z: source.z };
}

function readPlatform(value: unknown): PlayerSnapshot["platform"] {
  return value === "web" || value === "app-android" || value === "app-ios" ? value : null;
}

function readCaptain(value: unknown): PlayerSnapshot["captain"] {
  return value === "red" || value === "blue" ? value : null;
}

/**
 * Converts the live host player object into a plain, serializable snapshot.
 * Never expose host objects or getters to protocol consumers.
 */
export function toPlayerSnapshot(player: RosikPlayer): PlayerSnapshot {
  const source = player as unknown as Record<string, unknown>;
  const roomAdmin = readBoolean(source, "roomAdmin") || readBoolean(source, "owner");
  const botPos = readOptionalString(source, "botPos");
  const botLevel = readFiniteNumber(source, "botLevel");
  const botBrain = readOptionalString(source, "botBrain");
  return {
    id: String(source.id ?? ""),
    name: typeof source.name === "string" ? source.name : "",
    team: typeof source.team === "string" ? source.team : "spec",
    avatar: readString(source, "avatar"),
    admin: readBoolean(source, "admin"),
    bot: readBoolean(source, "bot"),
    color: readString(source, "color"),
    look: readLook(source.look),
    card: readCard(source.card),
    badges: readBadges(source.badges),
    suspended: readSuspension(source.suspended),
    verified: readBoolean(source, "verified"),
    account: readString(source, "account"),
    auth: readString(source, "auth"),
    conn: readString(source, "conn"),
    input: readFiniteNumber(source, "input") ?? 0,
    country: readString(source, "country"),
    platform: readPlatform(source.platform),
    afk: readBoolean(source, "afk"),
    watchingAd: readBoolean(source, "watchingAd"),
    captain: readCaptain(source.captain),
    roomAdmin,
    position: readPosition(source.position),
    ...(botPos !== undefined ? { botPos } : {}),
    ...(botLevel !== undefined ? { botLevel } : {}),
    ...(botBrain !== undefined ? { botBrain } : {}),
    owner: roomAdmin,
  };
}

export function toPlayerSnapshotOrNull(player: unknown): PlayerSnapshot | null {
  if (typeof player !== "object" || player === null) return null;
  return toPlayerSnapshot(player as RosikPlayer);
}

export function readPlayers(room: RosikRoom): PlayerSnapshot[] {
  const players = room.getPlayerList();
  if (!Array.isArray(players)) return [];
  return players
    .filter((player): player is RosikPlayer => typeof player === "object" && player !== null)
    .map(toPlayerSnapshot);
}

export function readRoomInfo(room: RosikRoom): RoomInfo {
  const link = room.getRoomLink();
  const players = room.getPlayerList();
  return {
    roomCode: room.getRoomCode(),
    roomLink: typeof link === "string" ? link : null,
    gameRunning: room.isGameRunning(),
    playerCount: Array.isArray(players) ? players.length : 0,
  };
}

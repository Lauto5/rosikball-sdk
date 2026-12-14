import type {
  BadgeIcon,
  CardLine,
  Player,
  PlayerBadge,
  PlayerLook,
  PlayerSuspension,
  Suspension,
  Vec3,
} from "../../domain/entities/Player.js";
import type { KickRateLimit } from "../../domain/entities/RoomControl.js";
import type { RoomInfo, RoomMap, RoomScores } from "../../domain/entities/RoomInfo.js";
import type * as Field from "../../domain/entities/RoomField.js";
import { EngineRequestError } from "../../domain/errors/SdkError.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBool(value: unknown, field: string): boolean {
  if (value === undefined) return false;
  if (typeof value !== "boolean") {
    throw new EngineRequestError(`The engine returned an invalid "${field}" flag.`);
  }
  return value;
}

function readStringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function readNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function readLook(value: unknown): PlayerLook | null {
  if (!isRecord(value) || typeof value.pattern !== "string") return null;
  return {
    pattern: value.pattern,
    ...(value.color === null || typeof value.color === "string"
      ? { color: value.color as string | null }
      : {}),
    ...(value.color2 === null || typeof value.color2 === "string"
      ? { color2: value.color2 as string | null }
      : {}),
    ...(value.avatar === null || typeof value.avatar === "string"
      ? { avatar: value.avatar as string | null }
      : {}),
    ...(value.avatarBorder === null || typeof value.avatarBorder === "string"
      ? { avatarBorder: value.avatarBorder as string | null }
      : {}),
  };
}

function readCard(value: unknown): CardLine[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter(isRecord).map((line) => ({
    text: typeof line.text === "string" ? line.text : "",
    ...(line.color === null || typeof line.color === "string"
      ? { color: line.color as string | null }
      : {}),
    ...(typeof line.bold === "boolean" ? { bold: line.bold } : {}),
  }));
}

function readBadges(value: unknown): PlayerBadge[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter(isRecord).map((badge) => {
    const icon = isRecord(badge.icon)
      ? (badge.icon as unknown as BadgeIcon)
      : undefined;
    return {
      ...(typeof badge.text === "string" ? { text: badge.text } : {}),
      ...(icon !== undefined ? { icon } : {}),
      ...(isRecord(badge.time) &&
      typeof badge.time.seconds === "number"
        ? {
            time: {
              seconds: badge.time.seconds,
              ...(badge.time.mode === "up" || badge.time.mode === "down"
                ? { mode: badge.time.mode }
                : {}),
            },
          }
        : {}),
      ...(typeof badge.color === "string" ? { color: badge.color } : {}),
      ...(typeof badge.bold === "boolean" ? { bold: badge.bold } : {}),
      ...(typeof badge.size === "number" ? { size: badge.size } : {}),
      ...(typeof badge.title === "string" ? { title: badge.title } : {}),
    };
  });
}

function readSuspension(value: unknown): PlayerSuspension | null {
  if (!isRecord(value)) return null;
  if (value.team !== "red" && value.team !== "blue") return null;
  if (typeof value.seconds !== "number" || !Number.isFinite(value.seconds)) return null;
  return { team: value.team, seconds: value.seconds };
}

function readPosition(value: unknown): Vec3 | null {
  if (value === undefined) return null;
  return parseVec3(value);
}

export function parsePlayer(value: unknown): Player {
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid player snapshot.");
  }
  const { id, name, team } = value;
  if (typeof id !== "string" || id.length === 0) {
    throw new EngineRequestError("The engine returned a player without a valid id.");
  }
  if (typeof name !== "string" || typeof team !== "string") {
    throw new EngineRequestError("The engine returned a player with invalid text fields.");
  }

  const roomAdmin = readBool(
    value.roomAdmin !== undefined ? value.roomAdmin : value.owner,
    "roomAdmin",
  );
  const botPos = typeof value.botPos === "string" ? value.botPos : undefined;
  const botLevel = readNumber(value.botLevel);
  const botBrain = typeof value.botBrain === "string" ? value.botBrain : undefined;
  const platform =
    value.platform === "web" || value.platform === "app-android" || value.platform === "app-ios"
      ? value.platform
      : null;
  const captain =
    value.captain === "red" || value.captain === "blue" ? value.captain : null;

  return {
    id,
    name,
    team,
    avatar: readStringOrNull(value.avatar),
    admin: readBool(value.admin, "admin"),
    bot: readBool(value.bot, "bot"),
    color: readStringOrNull(value.color),
    look: readLook(value.look),
    card: readCard(value.card),
    badges: readBadges(value.badges),
    suspended: readSuspension(value.suspended),
    verified: readBool(value.verified, "verified"),
    account: readStringOrNull(value.account),
    auth: readStringOrNull(value.auth),
    conn: readStringOrNull(value.conn),
    input: readNumber(value.input) ?? 0,
    country: readStringOrNull(value.country),
    platform,
    afk: readBool(value.afk, "afk"),
    watchingAd: readBool(value.watchingAd, "watchingAd"),
    captain,
    roomAdmin,
    position: readPosition(value.position),
    ...(botPos !== undefined ? { botPos } : {}),
    ...(botLevel !== undefined ? { botLevel } : {}),
    ...(botBrain !== undefined ? { botBrain } : {}),
    owner: roomAdmin,
  };
}

export function parsePlayers(value: unknown): Player[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid player list.");
  }
  return value.map(parsePlayer);
}

export function parsePlayerOrNull(value: unknown): Player | null {
  return value === null ? null : parsePlayer(value);
}

export function parseRoomInfo(value: unknown): RoomInfo {
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid room snapshot.");
  }
  const { roomCode, roomLink, gameRunning, playerCount } = value;
  if (typeof roomCode !== "string" || roomCode.length === 0 || roomCode.length > 64) {
    throw new EngineRequestError("The engine returned a room snapshot without a valid code.");
  }
  if (roomLink !== null && (typeof roomLink !== "string" || roomLink.length > 2_048)) {
    throw new EngineRequestError("The engine returned a room snapshot with an invalid link.");
  }
  if (typeof gameRunning !== "boolean") {
    throw new EngineRequestError("The engine returned a room snapshot without a valid game state.");
  }
  if (typeof playerCount !== "number" || !Number.isSafeInteger(playerCount) || playerCount < 0) {
    throw new EngineRequestError("The engine returned a room snapshot without a valid player count.");
  }
  return { roomCode, roomLink, gameRunning, playerCount };
}

export function parseVec3(value: unknown): Vec3 | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid position.");
  }
  const { x, y, z } = value;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof z !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z)
  ) {
    throw new EngineRequestError("The engine returned an invalid position.");
  }
  return { x, y, z };
}

export function parseScores(value: unknown): RoomScores | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned invalid scores.");
  }
  const { red, blue, time, timeLimit, scoreLimit, overtime, phase, kickoffTeam } = value;
  if (
    typeof red !== "number" ||
    typeof blue !== "number" ||
    typeof time !== "number" ||
    typeof timeLimit !== "number" ||
    typeof scoreLimit !== "number" ||
    typeof overtime !== "boolean" ||
    typeof phase !== "string"
  ) {
    throw new EngineRequestError("The engine returned invalid scores.");
  }
  return {
    red,
    blue,
    time,
    timeLimit,
    scoreLimit,
    overtime,
    phase,
    kickoffTeam: kickoffTeam === "red" || kickoffTeam === "blue" ? kickoffTeam : null,
  };
}

export function parseMap(value: unknown): RoomMap | null {
  if (value === null) return null;
  if (!isRecord(value) || typeof value.field !== "string") {
    throw new EngineRequestError("The engine returned an invalid map.");
  }
  return {
    field: value.field,
    name: typeof value.name === "string" ? value.name : "",
    author: typeof value.author === "string" ? value.author : "",
  };
}

export function parseStringOrNull(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new EngineRequestError("The engine returned an invalid string value.");
  }
  return value;
}

export function parseBooleanOrNull(value: unknown): boolean | null {
  if (value === null) return null;
  if (typeof value !== "boolean") {
    throw new EngineRequestError("The engine returned an invalid boolean value.");
  }
  return value;
}

export function parsePlatformOrNull(value: unknown): "all" | "web" | "app" | null {
  if (value === null) return null;
  if (value !== "all" && value !== "web" && value !== "app") {
    throw new EngineRequestError("The engine returned an invalid platform rule.");
  }
  return value;
}

export function parseBadgesOrNull(value: unknown): PlayerBadge[] | null {
  if (value === null) return null;
  return readBadges(value);
}

export function parseKickRateLimitOrNull(value: unknown): KickRateLimit | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid kick rate limit.");
  }
  const { min, rate, burst } = value;
  if (
    typeof min !== "number" ||
    typeof rate !== "number" ||
    typeof burst !== "number" ||
    !Number.isFinite(min) ||
    !Number.isFinite(rate) ||
    !Number.isFinite(burst)
  ) {
    throw new EngineRequestError("The engine returned an invalid kick rate limit.");
  }
  return { min, rate, burst };
}

export function parseNumberOrNull(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new EngineRequestError("The engine returned an invalid number value.");
  }
  return value;
}

export function parseSuspensions(value: unknown): Suspension[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid suspension list.");
  }
  return value.map((entry) => {
    if (!isRecord(entry)) {
      throw new EngineRequestError("The engine returned an invalid suspension.");
    }
    const { id, team, seconds } = entry;
    if (
      typeof id !== "string" ||
      (team !== "red" && team !== "blue") ||
      typeof seconds !== "number" ||
      !Number.isFinite(seconds)
    ) {
      throw new EngineRequestError("The engine returned an invalid suspension.");
    }
    return { id, team, seconds };
  });
}

export function parseDiscOrNull(value: unknown): import("../../domain/entities/RoomField.js").DiscSnapshot | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned invalid disc properties.");
  }
  const read = (key: string): number => {
    const entry = value[key];
    if (typeof entry !== "number" || !Number.isFinite(entry)) {
      throw new EngineRequestError("The engine returned invalid disc properties.");
    }
    return entry;
  };
  return {
    x: read("x"),
    y: read("y"),
    z: read("z"),
    xspeed: read("xspeed"),
    yspeed: read("yspeed"),
    zspeed: read("zspeed"),
    radius: read("radius"),
  };
}

function readVec2(value: unknown): import("../../domain/entities/Player.js").Vec2 {
  if (!isRecord(value) || typeof value.x !== "number" || typeof value.z !== "number") {
    throw new EngineRequestError("The engine returned an invalid point.");
  }
  return { x: value.x, z: value.z };
}

export function parseGoals(value: unknown): import("../../domain/entities/RoomField.js").RoomGoal[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid goal list.");
  }
  return value.map((entry) => {
    if (!isRecord(entry) || typeof entry.index !== "number" || (entry.team !== "red" && entry.team !== "blue")) {
      throw new EngineRequestError("The engine returned an invalid goal.");
    }
    return {
      index: entry.index,
      team: entry.team,
      ...(entry.mapTeam === "red" || entry.mapTeam === "blue" ? { mapTeam: entry.mapTeam } : {}),
      a: readVec2(entry.a),
      b: readVec2(entry.b),
      middle: readVec2(entry.middle),
      normal: readVec2(entry.normal),
      width: typeof entry.width === "number" ? entry.width : 0,
      height: typeof entry.height === "number" ? entry.height : 0,
      depth: typeof entry.depth === "number" ? entry.depth : 0,
    };
  });
}

export function parseZones(value: unknown): import("../../domain/entities/RoomField.js").RoomZone[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid zone list.");
  }
  return value.filter(isRecord).map((entry) => ({
    index: typeof entry.index === "number" ? entry.index : 0,
    effect: typeof entry.effect === "string" ? entry.effect : "",
    team: entry.team === "red" || entry.team === "blue" ? entry.team : null,
    ...("from" in entry ? { from: entry.from } : {}),
    ...(typeof entry.x === "number" ? { x: entry.x } : {}),
    ...(typeof entry.z === "number" ? { z: entry.z } : {}),
    ...(typeof entry.bottom === "number" ? { bottom: entry.bottom } : {}),
    ...(typeof entry.top === "number" ? { top: entry.top } : {}),
  }));
}

export function parseObjects(value: unknown): import("../../domain/entities/RoomField.js").RoomObjects {
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid object list.");
  }
  const result: import("../../domain/entities/RoomField.js").RoomObjects = {};
  for (const [id, entry] of Object.entries(value)) {
    if (isRecord(entry) && typeof entry.shape === "string" && Array.isArray(entry.at)) {
      result[id] = entry as unknown as import("../../domain/entities/RoomField.js").RoomObjectDefinition;
    }
  }
  return result;
}

export function parsePlayerLookOrNull(value: unknown): import("../../domain/entities/Player.js").PlayerLook | null {
  if (value === null) return null;
  return readLook(value);
}

export function parseThreeMenOrNull(value: unknown): boolean | null {
  if (value === null) return null;
  if (typeof value !== "boolean") {
    throw new EngineRequestError("The engine returned an invalid three-men flag.");
  }
  return value;
}

export function parseKickoffTouchOrNull(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new EngineRequestError("The engine returned an invalid kickoff touch value.");
  }
  return value;
}

export function parseEnergyRulesOrNull(value: unknown): import("../../domain/entities/RoomField.js").EnergyRules | false | null {
  if (value === null || value === false) return value;
  if (!isRecord(value) || typeof value.label !== "string" || typeof value.color !== "string") {
    throw new EngineRequestError("The engine returned invalid energy rules.");
  }
  const effects = isRecord(value.effects) ? value.effects : {};
  return {
    label: value.label,
    max: typeof value.max === "number" ? value.max : 0,
    start: typeof value.start === "number" ? value.start : 0,
    drain: typeof value.drain === "number" ? value.drain : 0,
    regen: typeof value.regen === "number" ? value.regen : 0,
    color: value.color,
    effects: {
      ...(typeof effects.speed === "number" ? { speed: effects.speed } : {}),
      ...(typeof effects.accel === "number" ? { accel: effects.accel } : {}),
      ...(typeof effects.jump === "number" ? { jump: effects.jump } : {}),
      ...(typeof effects.kick === "number" ? { kick: effects.kick } : {}),
      ...(typeof effects.size === "number" ? { size: effects.size } : {}),
    },
  };
}

type PlayerEntity = import("../../domain/entities/Player.js").Player;

function readFiniteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function parseBall(value: unknown): Field.BallSnapshot {
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned invalid ball properties.");
  }
  return {
    id: readString(value.id),
    x: readFiniteOr(value.x, 0),
    y: readFiniteOr(value.y, 0),
    z: readFiniteOr(value.z, 0),
    xspeed: readFiniteOr(value.xspeed, 0),
    yspeed: readFiniteOr(value.yspeed, 0),
    zspeed: readFiniteOr(value.zspeed, 0),
    radius: readFiniteOr(value.radius, 0.12),
    mass: readFiniteOr(value.mass, 1),
    damping: readFiniteOr(value.damping, 0),
    bounce: readFiniteOr(value.bounce, 0),
    playerBounce: readFiniteOr(value.playerBounce, 0),
    maxSpeed: readFiniteOr(value.maxSpeed, 0),
    gravity: readFiniteOr(value.gravity, 0),
    pattern: readString(value.pattern, "plain"),
    texture: readString(value.texture, "smooth"),
    color: readStringOrNull(value.color),
    color2: readStringOrNull(value.color2),
    spawn: isRecord(value.spawn)
      ? {
          x: readFiniteOr(value.spawn.x, 0),
          y: readFiniteOr(value.spawn.y, 0),
          z: readFiniteOr(value.spawn.z, 0),
        }
      : null,
    map: value.map === true,
    lastTouch: parsePlayerOrNull(value.lastTouch) as PlayerEntity | null,
  };
}

export function parseBalls(value: unknown): Field.BallSnapshot[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid ball list.");
  }
  return value.map(parseBall);
}

export function parseBallOrNull(value: unknown): Field.BallSnapshot | null {
  if (value === null) return null;
  return parseBall(value);
}

export function parseTimers(value: unknown): Field.GameTimerSnapshot[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid timer list.");
  }
  return value.filter(isRecord).map((entry) => ({
    id: readString(entry.id),
    seconds: readFiniteOr(entry.seconds, 0),
  }));
}

export function parseHud(value: unknown): Field.HudSnapshot[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid HUD list.");
  }
  return value.filter(isRecord).map((entry) => ({
    ...(entry as unknown as Field.HudWidget),
    id: readString(entry.id),
    up: readFiniteOr(entry.up, 0),
  })) as Field.HudSnapshot[];
}

export function parseAreas(value: unknown): Field.RoomArea[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid area list.");
  }
  return value.filter(isRecord).map((entry) => ({
    index: readFiniteOr(entry.index, 0),
    name: readString(entry.name),
    shape: readString(entry.shape),
    x: readFiniteOr(entry.x, 0),
    y: readFiniteOr(entry.y, 0),
    z: readFiniteOr(entry.z, 0),
    w: readFiniteOr(entry.w, 0),
    d: readFiniteOr(entry.d, 0),
    h: readFiniteOr(entry.h, 0),
    yaw: readFiniteOr(entry.yaw, 0),
  }));
}

export function parsePoints(value: unknown): Field.NamedPoint[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid point list.");
  }
  return value.filter(isRecord).map((entry) => ({
    name: readString(entry.name),
    x: readFiniteOr(entry.x, 0),
    z: readFiniteOr(entry.z, 0),
  }));
}

export function parseBarriers(value: unknown): Field.RoomBarrier[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid barrier list.");
  }
  return value.filter(isRecord) as unknown as Field.RoomBarrier[];
}

export function parseMarkers(value: unknown): Field.RoomMarker[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid marker list.");
  }
  return value.filter(isRecord) as unknown as Field.RoomMarker[];
}

export function parsePlayerEffects(value: unknown): Field.PlayerEffect[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid player effect list.");
  }
  return value.filter(isRecord).map((entry) => ({
    name: readString(entry.name),
    ...(typeof entry.speed === "number" ? { speed: entry.speed } : {}),
    ...(typeof entry.accel === "number" ? { accel: entry.accel } : {}),
    ...(typeof entry.jump === "number" ? { jump: entry.jump } : {}),
    ...(typeof entry.kick === "number" ? { kick: entry.kick } : {}),
    ...(typeof entry.size === "number" ? { size: entry.size } : {}),
    ...(typeof entry.seconds === "number" ? { seconds: entry.seconds } : {}),
  }));
}

export function parseLights(value: unknown): Field.LightSnapshot[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid light list.");
  }
  return value.filter(isRecord).map((entry) => ({
    id: readString(entry.id),
    name: readString(entry.name),
    from: entry.from === "script" ? "script" : "map",
    x: readFiniteOr(entry.x, 0),
    y: readFiniteOr(entry.y, 0),
    z: readFiniteOr(entry.z, 0),
    kind: entry.kind === "spot" ? "spot" : "point",
    on: entry.on !== false,
    color: readString(entry.color, "#ffffff"),
    intensity: readFiniteOr(entry.intensity, 0),
    range: readFiniteOr(entry.range, 0),
    angle: readFiniteOr(entry.angle, 0),
    glow: readFiniteOr(entry.glow, 0),
    shadows: entry.shadows === true,
  }));
}

export function parseGlobalLightOrNull(value: unknown): Field.GlobalLightSnapshot | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned invalid global light values.");
  }
  return {
    on: value.on !== false,
    turn: readFiniteOr(value.turn, 0),
    elevation: readFiniteOr(value.elevation, 0),
    intensity: readFiniteOr(value.intensity, 0),
    color: readString(value.color, "#ffffff"),
    ambient: readString(value.ambient, "#ffffff"),
    shadows: value.shadows === true,
  };
}

export function parseBotHintsOrNull(value: unknown): Field.BotHints | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned invalid bot hints.");
  }
  return {
    ...(typeof value.offside === "number" ? { offside: value.offside } : {}),
    ...(typeof value.outOfPlay === "boolean" ? { outOfPlay: value.outOfPlay } : {}),
  };
}

export function parseMapScriptOrNull(value: unknown): Field.MapScriptStatus | null {
  if (value === null) return null;
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid map script status.");
  }
  return {
    allowed: value.allowed === true,
    map: readStringOrNull(value.map),
    run: value.run === "map" || value.run === "custom" ? value.run : null,
    name: readStringOrNull(value.name),
    off: value.off === true,
    error: readStringOrNull(value.error),
  };
}

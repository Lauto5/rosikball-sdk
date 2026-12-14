import { RepError, type RepErrorCode } from "./errors.js";
import {
  REP_PROTOCOL,
  REP_VERSION,
  type RepAuthRequest,
  type RepAnnouncementOptions,
  type RepClientIncomingMessage,
  type RepErrorPayload,
  type RepIncomingMessage,
  type RepMessage,
  type RepPlayerTeam,
  type RepRequest,
  type RepRoomAnnouncementParams,
  type RepRoomChatParams,
  type RepRoomCreateParams,
  type RepRoomKickPlayerParams,
  type RepRoomFreeze,
  type RepRoomPauseParams,
  type RepRoomPlayerParams,
  type RepRoomScoreLimitParams,
  type RepRoomSetCustomStadiumParams,
  type RepRoomSetDefaultStadiumParams,
  type RepRoomSetFieldParams,
  type RepRoomSetKickRateLimitParams,
  type RepRoomSetMapParams,
  type RepRoomSetPlayerAdminParams,
  type RepRoomSetPlayerTeamParams,
  type RepRoomTimeLimitParams,
} from "./messages.js";
import type {
  RepPlatformRule,
  RepPlayerBadge,
  RepRoomGetBallPositionParams,
  RepRoomGetPlayerEnergyParams,
  RepRoomGetPlayerParams,
  RepRoomGetTeamCaptainParams,
  RepRoomMutePlayerParams,
  RepRoomPlaySoundParams,
  RepRoomReorderPlayersParams,
  RepRoomSetAfkSecondsParams,
  RepRoomSetDiscordParams,
  RepRoomSetLeagueParams,
  RepRoomSetMaxPlayersParams,
  RepRoomSetPasswordParams,
  RepRoomSetPlatformsParams,
  RepRoomSetPlayerAfkParams,
  RepRoomSetPlayerAfkPausedParams,
  RepRoomSetPlayerBadgesParams,
  RepRoomSetPlayerEnergyParams,
  RepRoomSetPublicParams,
  RepRoomSetRoomAdminsParams,
  RepRoomSetRoomNameParams,
  RepRoomSetTeamCaptainParams,
  RepRoomSetTeamsLockParams,
  RepRoomSuspendPlayerParams,
  RepSoundName,
  RepDiscProperties,
  RepPlayerLook,
  RepScoreboardEntry,
  RepScoreboardPopupLine,
  RepScoreboardPips,
  RepMobileScoreboard,
  RepRoomNotice,
  RepRoomObjectDefinition,
  RepRoomObjectShape,
  RepRoomObjectStops,
  RepEnergyRules,
  RepRoomSetDiscPropertiesParams,
  RepRoomSetPlayerDiscPropertiesParams,
  RepRoomSetBallPropertiesParams,
  RepRoomSetTeamColorsParams,
  RepRoomGetDiscPropertiesParams,
  RepRoomSetObjectParams,
  RepRoomObjectParams,
  RepRoomSetScoreboardParams,
  RepRoomSetMobileScoreboardParams,
  RepRoomSetScoreboardPopupParams,
  RepRoomSetRoomNoticeParams,
  RepRoomSetGoalMessagesParams,
  RepRoomSetPlayerSpawnParams,
  RepRoomSetPlayerAvatarParams,
  RepRoomSetPlayerColorParams,
  RepRoomSetPlayerLookParams,
  RepRoomGetTeamLookParams,
  RepRoomSetTeamLookParams,
  RepRoomSetThreeMenParams,
  RepRoomSetKickoffTouchParams,
  RepRoomSetNoWallerParams,
  RepRoomSetEnergyRulesParams,
  RepRoomSetGoalColorParams,
  RepRoomSetGoalTeamParams,
  RepRoomSetPlayerCardParams,
  RepRoomScoreGoalParams,
  RepBallProperties,
  RepRoomSetBallParams,
  RepRoomBallParams,
  RepGameTimerOptions,
  RepRoomSetTimerParams,
  RepRoomTimerParams,
  RepHudWidget,
  RepRoomSetHudParams,
  RepRoomHudParams,
  RepRoomBarrier,
  RepRoomMarker,
  RepRoomSetBarrierParams,
  RepRoomSetMarkerParams,
  RepRoomIdParams,
  RepPlayerEffect,
  RepRoomSetPlayerEffectParams,
  RepLightProps,
  RepGlobalLightProps,
  RepRoomSetLightParams,
  RepRoomSetGlobalLightParams,
  RepRoomResetLightsParams,
  RepAddBotOptions,
  RepRoomAddBotParams,
  RepBotHints,
  RepRoomSetBotTargetParams,
  RepRoomSetBotHintsParams,
  RepRoomIsInAreaParams,
  RepRoomGetPlayerEffectsParams,
  RepRoomSetMapScriptsParams,
  RepRoomSaveReplayParams,
} from "./messages.js";
import { MAX_REPLAY_BYTES } from "./binary.js";

const MAX_ID_LENGTH = 128;
const MAX_METHOD_LENGTH = 128;
const MAX_TOKEN_LENGTH = 512;
const MAX_EVENT_NAME_LENGTH = 128;
const METHOD_PATTERN = /^[A-Za-z][A-Za-z0-9._-]*$/;
const EVENT_PATTERN = /^[A-Za-z][A-Za-z0-9._-]*$/;

export type RepParseFailure = {
  ok: false;
  error: RepError;
  id?: string;
};

export type RepParseSuccess<T> = {
  ok: true;
  message: T;
};

export type RepParseResult<T> = RepParseSuccess<T> | RepParseFailure;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalid(message: string, code: RepErrorCode = "INVALID_MESSAGE", id?: string): RepParseFailure {
  return {
    ok: false,
    error: new RepError(code, message),
    ...(id !== undefined ? { id } : {}),
  };
}

function readEnvelope(value: unknown): RepParseFailure | { protocol: string; version: unknown; type: unknown; id?: string } {
  if (!isRecord(value)) return invalid("The message must be a JSON object.");
  const id = typeof value.id === "string" ? value.id : undefined;
  if (value.protocol !== REP_PROTOCOL) {
    return invalid("The message protocol must be REP.", "INVALID_MESSAGE", id);
  }
  if (value.version !== REP_VERSION) {
    return invalid(
      `Unsupported REP version. This engine implements version ${REP_VERSION}.`,
      "UNSUPPORTED_VERSION",
      id,
    );
  }
  return {
    protocol: REP_PROTOCOL,
    version: value.version,
    type: value.type,
    ...(id !== undefined ? { id } : {}),
  };
}

function parseErrorPayload(value: unknown): RepErrorPayload | null {
  if (!isRecord(value)) return null;
  if (typeof value.code !== "string" || typeof value.message !== "string") return null;
  return {
    code: value.code,
    message: value.message,
    ...(value.details !== undefined ? { details: value.details } : {}),
  };
}

/**
 * Parses a JSON text received from a peer. Returns a stable protocol error for
 * malformed input instead of throwing.
 */
export function parseRepJson(text: string): RepParseResult<RepIncomingMessage | RepClientIncomingMessage> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return invalid("The message is not valid JSON.");
  }
  return { ok: true, message: parsed as RepIncomingMessage | RepClientIncomingMessage };
}

export function parseRepServerIncoming(value: unknown): RepParseResult<RepIncomingMessage> {
  const envelope = readEnvelope(value);
  if ("ok" in envelope) return envelope;

  if (envelope.type === "AUTH") {
    const token = (value as Record<string, unknown>).token;
    if (typeof token !== "string" || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
      return invalid("The authentication token is missing or malformed.", "UNAUTHORIZED", envelope.id);
    }
    return {
      ok: true,
      message: {
        protocol: REP_PROTOCOL,
        version: REP_VERSION,
        type: "AUTH",
        token,
      } satisfies RepAuthRequest,
    };
  }

  if (envelope.type !== "REQUEST") {
    return invalid("Only AUTH and REQUEST messages are accepted by the server.", "INVALID_MESSAGE", envelope.id);
  }

  const record = value as Record<string, unknown>;
  const id = record.id;
  if (typeof id !== "string" || id.length === 0 || id.length > MAX_ID_LENGTH) {
    return invalid("The request id must be a non-empty string (max 128 characters).");
  }
  const method = record.method;
  if (
    typeof method !== "string" ||
    method.length === 0 ||
    method.length > MAX_METHOD_LENGTH ||
    !METHOD_PATTERN.test(method)
  ) {
    return invalid("The request method must be a dotted identifier (max 128 characters).", "INVALID_MESSAGE", id);
  }

  return {
    ok: true,
    message: {
      protocol: REP_PROTOCOL,
      version: REP_VERSION,
      type: "REQUEST",
      id,
      method,
      ...(record.params !== undefined ? { params: record.params } : {}),
    } satisfies RepRequest,
  };
}

const ROOM_CREATE_KEYS = new Set([
  "roomName",
  "maxPlayers",
  "password",
  "public",
  "field",
  "map",
  "timeLimit",
  "scoreLimit",
  "teamsLock",
  "discord",
  "platforms",
  "league",
  "admins",
  "playerName",
  "noPlayer",
]);

export function parseRoomCreateParams(value: unknown): RepRoomCreateParams {
  if (!isRecord(value)) {
    throw new RepError("INVALID_PARAMS", "room.create params must be an object.");
  }
  for (const key of Object.keys(value)) {
    if (!ROOM_CREATE_KEYS.has(key)) {
      throw new RepError("INVALID_PARAMS", `Unknown room.create parameter: ${key}.`);
    }
  }

  const roomName = value.roomName;
  if (
    typeof roomName !== "string" ||
    roomName.trim().length === 0 ||
    roomName.length > 32 ||
    roomName.includes("\u0000")
  ) {
    throw new RepError("INVALID_PARAMS", "roomName must be a non-empty string without NUL characters (max 32 characters).");
  }

  const maxPlayers = value.maxPlayers;
  if (
    maxPlayers !== undefined &&
    (typeof maxPlayers !== "number" || !Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 24)
  ) {
    throw new RepError("INVALID_PARAMS", "maxPlayers must be an integer between 2 and 24.");
  }

  const password = value.password;
  if (password !== undefined && (typeof password !== "string" || password.length > 64 || password.includes("\u0000"))) {
    throw new RepError("INVALID_PARAMS", "password must be a string without NUL characters (max 64 characters).");
  }

  const isPublic = value.public;
  if (isPublic !== undefined && typeof isPublic !== "boolean") {
    throw new RepError("INVALID_PARAMS", "public must be a boolean.");
  }

  const field = value.field;
  if (
    field !== undefined &&
    (typeof field !== "string" || !ROOM_FIELDS.has(field) || field === "custom")
  ) {
    throw new RepError("INVALID_PARAMS", "field must be a known field id.");
  }

  const map = value.map;
  if (map !== undefined && map !== null && !isRecord(map)) {
    throw new RepError("INVALID_PARAMS", "map must be an object or null.");
  }

  const timeLimit = value.timeLimit;
  if (timeLimit !== undefined && (typeof timeLimit !== "number" || !Number.isInteger(timeLimit) || timeLimit < 0 || timeLimit > 99)) {
    throw new RepError("INVALID_PARAMS", "timeLimit must be an integer between 0 and 99.");
  }

  const scoreLimit = value.scoreLimit;
  if (scoreLimit !== undefined && (typeof scoreLimit !== "number" || !Number.isInteger(scoreLimit) || scoreLimit < 0 || scoreLimit > 99)) {
    throw new RepError("INVALID_PARAMS", "scoreLimit must be an integer between 0 and 99.");
  }

  const teamsLock = value.teamsLock;
  if (teamsLock !== undefined && typeof teamsLock !== "boolean") {
    throw new RepError("INVALID_PARAMS", "teamsLock must be a boolean.");
  }

  const discord =
    value.discord !== undefined ? readDiscordLink(value.discord, "discord") : undefined;

  const platforms = value.platforms;
  if (platforms !== undefined && (typeof platforms !== "string" || !PLATFORM_RULES.has(platforms as RepPlatformRule))) {
    throw new RepError("INVALID_PARAMS", "platforms must be all, web or app.");
  }

  const league = value.league;
  if (league !== undefined && typeof league !== "boolean") {
    throw new RepError("INVALID_PARAMS", "league must be a boolean.");
  }

  const admins = value.admins;
  if (admins !== undefined) {
    if (!Array.isArray(admins) || admins.length > 64) {
      throw new RepError("INVALID_PARAMS", "admins must be an array of account ids (max 64).");
    }
    for (const admin of admins) {
      if (typeof admin !== "string" || admin.length === 0 || admin.length > 128 || admin.includes("\u0000")) {
        throw new RepError("INVALID_PARAMS", "each admin account id must be a non-empty string (max 128 characters).");
      }
    }
  }

  const playerName = value.playerName;
  if (playerName !== undefined && (typeof playerName !== "string" || playerName.trim().length === 0 || playerName.length > 32 || playerName.includes("\u0000"))) {
    throw new RepError("INVALID_PARAMS", "playerName must be a non-empty string (max 32 characters).");
  }

  const noPlayer = value.noPlayer;
  if (noPlayer !== undefined && typeof noPlayer !== "boolean") {
    throw new RepError("INVALID_PARAMS", "noPlayer must be a boolean.");
  }

  return {
    roomName: roomName.trim(),
    ...(maxPlayers !== undefined ? { maxPlayers } : {}),
    ...(password !== undefined ? { password } : {}),
    ...(isPublic !== undefined ? { public: isPublic } : {}),
    ...(field !== undefined ? { field } : {}),
    ...(map !== undefined ? { map } : {}),
    ...(timeLimit !== undefined ? { timeLimit } : {}),
    ...(scoreLimit !== undefined ? { scoreLimit } : {}),
    ...(teamsLock !== undefined ? { teamsLock } : {}),
    ...(discord !== undefined ? { discord } : {}),
    ...(platforms !== undefined ? { platforms: platforms as RepPlatformRule } : {}),
    ...(league !== undefined ? { league } : {}),
    ...(admins !== undefined ? { admins: admins as string[] } : {}),
    ...(playerName !== undefined ? { playerName } : {}),
    ...(noPlayer !== undefined ? { noPlayer } : {}),
  };
}

const MAX_PLAYER_ID_LENGTH = 128;
const MAX_MESSAGE_LENGTH = 1_000;
const MAX_REASON_LENGTH = 100;
const MAX_COLOR_LENGTH = 32;
const MAX_PAUSE_BY_LENGTH = 20;
const MAX_FIELD_LENGTH = 32;
const MAX_STADIUM_NAME_LENGTH = 64;
const MAX_MAP_LENGTH = 192_000;
const MAX_CUSTOM_STADIUM_LENGTH = 16_000;
const MAX_BANNER_LENGTH = 128;
const MAX_SUB_LENGTH = 128;
const ROOM_FIELDS = new Set<string>([
  "classic",
  "easy",
  "small",
  "big",
  "rounded",
  "bigeasy",
  "bigrounded",
  "futsal",
  "futsalbig",
  "sixman",
  "basketball",
  "night",
  "floodlights",
  "skilltraining",
  "custom",
]);
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const DISCORD_INVITE_PATTERN =
  /^(?:https?:\/\/)?(?:discord\.gg\/[A-Za-z0-9-]{2,64}|discord(?:app)?\.com\/invite\/[A-Za-z0-9-]{2,64})$/;
const PLAYER_TEAMS = new Set<RepPlayerTeam>(["red", "blue", "spec"]);
const ANNOUNCEMENT_TYPES = new Set<string>(["info", "success", "warning", "error"]);

function requireRecord(value: unknown, method: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new RepError("INVALID_PARAMS", `${method} params must be an object.`);
  }
  return value;
}

function rejectUnknownKeys(value: Record<string, unknown>, allowed: Set<string>, method: string): void {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      throw new RepError("INVALID_PARAMS", `Unknown ${method} parameter: ${key}.`);
    }
  }
}

function readPlayerId(value: unknown, field = "playerId"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_PLAYER_ID_LENGTH) {
    throw new RepError(
      "INVALID_PARAMS",
      `${field} must be a non-empty string (max ${MAX_PLAYER_ID_LENGTH} characters).`,
    );
  }
  return value;
}

function readOptionalTargetId(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return value;
  return readPlayerId(value, "targetId");
}

function readMessage(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.length > MAX_MESSAGE_LENGTH ||
    value.includes("\u0000")
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `message must be a non-empty string without NUL characters (max ${MAX_MESSAGE_LENGTH} characters).`,
    );
  }
  return value;
}

function readAnnouncementOptions(value: unknown): RepAnnouncementOptions | undefined {
  if (value === undefined) return undefined;
  const record = requireRecord(value, "room.sendAnnouncement");
  rejectUnknownKeys(record, new Set(["color", "bold", "type", "line"]), "room.sendAnnouncement");

  const color = record.color;
  if (
    color !== undefined &&
    (typeof color !== "string" || color.length === 0 || color.length > MAX_COLOR_LENGTH)
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `options.color must be a non-empty string (max ${MAX_COLOR_LENGTH} characters).`,
    );
  }

  const bold = record.bold;
  if (bold !== undefined && typeof bold !== "boolean") {
    throw new RepError("INVALID_PARAMS", "options.bold must be a boolean.");
  }

  const type = record.type;
  if (type !== undefined && (typeof type !== "string" || !ANNOUNCEMENT_TYPES.has(type))) {
    throw new RepError("INVALID_PARAMS", "options.type must be info, success, warning or error.");
  }

  const line = record.line;
  if (line !== undefined && typeof line !== "boolean") {
    throw new RepError("INVALID_PARAMS", "options.line must be a boolean.");
  }

  return {
    ...(color !== undefined ? { color } : {}),
    ...(bold !== undefined ? { bold } : {}),
    ...(type !== undefined ? { type: type as RepAnnouncementOptions["type"] } : {}),
    ...(line !== undefined ? { line } : {}),
  };
}

export function parseRoomAnnouncementParams(value: unknown): RepRoomAnnouncementParams {
  const record = requireRecord(value, "room.sendAnnouncement");
  rejectUnknownKeys(record, new Set(["message", "targetId", "options"]), "room.sendAnnouncement");
  const targetId = readOptionalTargetId(record.targetId);
  const options = readAnnouncementOptions(record.options);
  return {
    message: readMessage(record.message),
    ...(targetId !== undefined ? { targetId } : {}),
    ...(options !== undefined ? { options } : {}),
  };
}

export function parseRoomChatParams(value: unknown): RepRoomChatParams {
  const record = requireRecord(value, "room.sendChat");
  rejectUnknownKeys(record, new Set(["message", "targetId"]), "room.sendChat");
  const targetId = readOptionalTargetId(record.targetId);
  return {
    message: readMessage(record.message),
    ...(targetId !== undefined ? { targetId } : {}),
  };
}

export function parseRoomSetPlayerTeamParams(value: unknown): RepRoomSetPlayerTeamParams {
  const record = requireRecord(value, "room.setPlayerTeam");
  rejectUnknownKeys(record, new Set(["playerId", "team"]), "room.setPlayerTeam");
  const raw = record.team;
  const team =
    raw === 0 ? "spec" : raw === 1 ? "red" : raw === 2 ? "blue" : raw;
  if (typeof team !== "string" || !PLAYER_TEAMS.has(team as RepPlayerTeam)) {
    throw new RepError("INVALID_PARAMS", "team must be red, blue, spec or a legacy 0/1/2 alias.");
  }
  return { playerId: readPlayerId(record.playerId), team: team as RepPlayerTeam };
}

export function parseRoomSetPlayerAdminParams(value: unknown): RepRoomSetPlayerAdminParams {
  const record = requireRecord(value, "room.setPlayerAdmin");
  rejectUnknownKeys(record, new Set(["playerId", "admin"]), "room.setPlayerAdmin");
  if (typeof record.admin !== "boolean") {
    throw new RepError("INVALID_PARAMS", "admin must be a boolean.");
  }
  return { playerId: readPlayerId(record.playerId), admin: record.admin };
}

export function parseRoomKickPlayerParams(value: unknown): RepRoomKickPlayerParams {
  const record = requireRecord(value, "room.kickPlayer");
  rejectUnknownKeys(record, new Set(["playerId", "reason", "ban"]), "room.kickPlayer");
  const reason = record.reason;
  if (
    reason !== undefined &&
    (typeof reason !== "string" || reason.length > MAX_REASON_LENGTH || reason.includes("\u0000"))
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `reason must be a string without NUL characters (max ${MAX_REASON_LENGTH} characters).`,
    );
  }
  const ban = record.ban;
  if (ban !== undefined && typeof ban !== "boolean") {
    throw new RepError("INVALID_PARAMS", "ban must be a boolean.");
  }
  return {
    playerId: readPlayerId(record.playerId),
    ...(reason !== undefined ? { reason } : {}),
    ...(ban !== undefined ? { ban } : {}),
  };
}

export function parseRoomPlayerParams(value: unknown, method: string): RepRoomPlayerParams {
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(["playerId"]), method);
  return { playerId: readPlayerId(record.playerId) };
}

export function parseRoomPauseParams(value: unknown): RepRoomPauseParams {
  const record = value === undefined ? {} : requireRecord(value, "room.pauseGame");
  rejectUnknownKeys(record, new Set(["paused", "by", "freeze"]), "room.pauseGame");
  const paused = record.paused;
  if (paused !== undefined && typeof paused !== "boolean") {
    throw new RepError("INVALID_PARAMS", "paused must be a boolean.");
  }
  const by = record.by;
  if (
    by !== undefined &&
    by !== null &&
    (typeof by !== "string" || by.length === 0 || by.length > MAX_PAUSE_BY_LENGTH || by.includes("\u0000"))
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `by must be a non-empty string without NUL characters (max ${MAX_PAUSE_BY_LENGTH} characters).`,
    );
  }
  const freeze = record.freeze === undefined ? undefined : readFreeze(record.freeze);
  return {
    ...(paused !== undefined ? { paused } : {}),
    ...(by !== undefined ? { by: by as string | null } : {}),
    ...(freeze !== undefined ? { freeze } : {}),
  };
}

function readFreeze(value: unknown): RepRoomFreeze {
  const record = requireRecord(value, "room.pauseGame");
  rejectUnknownKeys(
    record,
    new Set(["seconds", "countdown", "banner", "sub", "color"]),
    "room.pauseGame",
  );
  const seconds = record.seconds;
  if (
    seconds !== undefined &&
    (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0 || seconds > 3600)
  ) {
    throw new RepError("INVALID_PARAMS", "freeze.seconds must be a number between 0 and 3600.");
  }
  const countdown = record.countdown;
  if (countdown !== undefined && typeof countdown !== "boolean") {
    throw new RepError("INVALID_PARAMS", "freeze.countdown must be a boolean.");
  }
  const banner = readOptionalText(record.banner, "freeze.banner", MAX_BANNER_LENGTH);
  const sub = readOptionalText(record.sub, "freeze.sub", MAX_SUB_LENGTH);
  const color = record.color;
  if (color !== undefined && (typeof color !== "string" || !HEX_COLOR_PATTERN.test(color))) {
    throw new RepError("INVALID_PARAMS", "freeze.color must be #rrggbb.");
  }
  return {
    ...(seconds !== undefined ? { seconds } : {}),
    ...(countdown !== undefined ? { countdown } : {}),
    ...(banner !== undefined ? { banner } : {}),
    ...(sub !== undefined ? { sub } : {}),
    ...(color !== undefined ? { color } : {}),
  };
}

function readOptionalText(value: unknown, field: string, max: number): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > max || value.includes("\u0000")) {
    throw new RepError(
      "INVALID_PARAMS",
      `${field} must be a string without NUL characters (max ${max} characters).`,
    );
  }
  return value;
}

export function parseRoomSetFieldParams(value: unknown): RepRoomSetFieldParams {
  const record = requireRecord(value, "room.setField");
  rejectUnknownKeys(record, new Set(["field"]), "room.setField");
  const field = record.field;
  if (
    typeof field !== "string" ||
    field.length === 0 ||
    field.length > MAX_FIELD_LENGTH ||
    !ROOM_FIELDS.has(field)
  ) {
    throw new RepError("INVALID_PARAMS", "field must be a known field id.");
  }
  return { field };
}

export function parseRoomSetMapParams(value: unknown): RepRoomSetMapParams {
  const record = requireRecord(value, "room.setMap");
  rejectUnknownKeys(record, new Set(["map"]), "room.setMap");
  const map = record.map;
  const validText =
    typeof map === "string" &&
    map.length > 0 &&
    map.length <= MAX_MAP_LENGTH &&
    !map.includes("\u0000");
  if (!validText && !isRecord(map)) {
    throw new RepError(
      "INVALID_PARAMS",
      `map must be a non-empty string without NUL characters (max ${MAX_MAP_LENGTH} characters) or a map object.`,
    );
  }
  return { map };
}

export function parseRoomSetCustomStadiumParams(value: unknown): RepRoomSetCustomStadiumParams {
  const record = requireRecord(value, "room.setCustomStadium");
  rejectUnknownKeys(record, new Set(["text"]), "room.setCustomStadium");
  const text = record.text;
  if (
    typeof text !== "string" ||
    text.length === 0 ||
    text.length > MAX_CUSTOM_STADIUM_LENGTH ||
    text.includes("\u0000")
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `text must be a non-empty string without NUL characters (max ${MAX_CUSTOM_STADIUM_LENGTH} characters).`,
    );
  }
  return { text };
}

export function parseRoomSetDefaultStadiumParams(value: unknown): RepRoomSetDefaultStadiumParams {
  const record = requireRecord(value, "room.setDefaultStadium");
  rejectUnknownKeys(record, new Set(["name"]), "room.setDefaultStadium");
  const name = record.name;
  if (
    typeof name !== "string" ||
    name.length === 0 ||
    name.length > MAX_STADIUM_NAME_LENGTH ||
    name.includes("\u0000")
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `name must be a non-empty string without NUL characters (max ${MAX_STADIUM_NAME_LENGTH} characters).`,
    );
  }
  return { name };
}

export function parseRoomSetKickRateLimitParams(value: unknown): RepRoomSetKickRateLimitParams {
  const record = value === undefined ? {} : requireRecord(value, "room.setKickRateLimit");
  rejectUnknownKeys(record, new Set(["min", "rate", "burst"]), "room.setKickRateLimit");
  const read = (key: "min" | "rate" | "burst"): number | undefined => {
    const entry = record[key];
    if (entry === undefined) return undefined;
    if (
      typeof entry !== "number" ||
      !Number.isInteger(entry) ||
      entry < 0 ||
      entry > 9999
    ) {
      throw new RepError("INVALID_PARAMS", `${key} must be an integer between 0 and 9999.`);
    }
    return entry;
  };
  const min = read("min");
  const rate = read("rate");
  const burst = read("burst");
  return {
    ...(min !== undefined ? { min } : {}),
    ...(rate !== undefined ? { rate } : {}),
    ...(burst !== undefined ? { burst } : {}),
  };
}

function readLimit(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 99) {
    throw new RepError("INVALID_PARAMS", `${field} must be an integer between 0 and 99.`);
  }
  return value;
}

export function parseRoomTimeLimitParams(value: unknown): RepRoomTimeLimitParams {
  const record = requireRecord(value, "room.setTimeLimit");
  rejectUnknownKeys(record, new Set(["minutes"]), "room.setTimeLimit");
  return { minutes: readLimit(record.minutes, "minutes") };
}

export function parseRoomScoreLimitParams(value: unknown): RepRoomScoreLimitParams {
  const record = requireRecord(value, "room.setScoreLimit");
  rejectUnknownKeys(record, new Set(["goals"]), "room.setScoreLimit");
  return { goals: readLimit(record.goals, "goals") };
}

const SOUND_NAMES = new Set<RepSoundName>([
  "whistle",
  "whistle-long",
  "whistle-double",
  "horn",
]);
const PLATFORM_RULES = new Set<RepPlatformRule>(["all", "web", "app"]);

export function parseRoomSetRoomNameParams(value: unknown): RepRoomSetRoomNameParams {
  const record = requireRecord(value, "room.setRoomName");
  rejectUnknownKeys(record, new Set(["name"]), "room.setRoomName");
  const name = record.name;
  if (
    typeof name !== "string" ||
    name.trim().length === 0 ||
    name.length > 32 ||
    name.includes("\u0000")
  ) {
    throw new RepError("INVALID_PARAMS", "name must be a non-empty string without NUL characters (max 32 characters).");
  }
  return { name: name.trim() };
}

export function parseRoomSetPublicParams(value: unknown): RepRoomSetPublicParams {
  const record = requireRecord(value, "room.setPublic");
  rejectUnknownKeys(record, new Set(["enabled"]), "room.setPublic");
  if (typeof record.enabled !== "boolean") {
    throw new RepError("INVALID_PARAMS", "enabled must be a boolean.");
  }
  return { enabled: record.enabled };
}

export function parseRoomSetPasswordParams(value: unknown): RepRoomSetPasswordParams {
  const record = requireRecord(value, "room.setPassword");
  rejectUnknownKeys(record, new Set(["password"]), "room.setPassword");
  const password = record.password;
  if (typeof password !== "string" || password.length > 64 || password.includes("\u0000")) {
    throw new RepError("INVALID_PARAMS", "password must be a string without NUL characters (max 64 characters).");
  }
  return { password };
}

export function parseRoomSetMaxPlayersParams(value: unknown): RepRoomSetMaxPlayersParams {
  const record = requireRecord(value, "room.setMaxPlayers");
  rejectUnknownKeys(record, new Set(["maxPlayers"]), "room.setMaxPlayers");
  const maxPlayers = record.maxPlayers;
  if (
    typeof maxPlayers !== "number" ||
    !Number.isInteger(maxPlayers) ||
    maxPlayers < 2 ||
    maxPlayers > 24
  ) {
    throw new RepError("INVALID_PARAMS", "maxPlayers must be an integer between 2 and 24.");
  }
  return { maxPlayers };
}

function readDiscordLink(value: unknown, field: string): string {
  if (
    typeof value !== "string" ||
    value.length > 255 ||
    value.includes("\u0000") ||
    (value !== "" && !DISCORD_INVITE_PATTERN.test(value))
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `${field} must be empty or a Discord invite (discord.gg/… or discord.com/invite/…).`,
    );
  }
  return value;
}

export function parseRoomSetDiscordParams(value: unknown): RepRoomSetDiscordParams {
  const record = requireRecord(value, "room.setDiscord");
  rejectUnknownKeys(record, new Set(["link"]), "room.setDiscord");
  return { link: readDiscordLink(record.link, "link") };
}

export function parseRoomSetPlatformsParams(value: unknown): RepRoomSetPlatformsParams {
  const record = requireRecord(value, "room.setPlatforms");
  rejectUnknownKeys(record, new Set(["platforms"]), "room.setPlatforms");
  const platforms = record.platforms;
  if (typeof platforms !== "string" || !PLATFORM_RULES.has(platforms as RepPlatformRule)) {
    throw new RepError("INVALID_PARAMS", "platforms must be all, web or app.");
  }
  return { platforms: platforms as RepPlatformRule };
}

export function parseRoomSetLeagueParams(value: unknown): RepRoomSetLeagueParams {
  const record = requireRecord(value, "room.setLeague");
  rejectUnknownKeys(record, new Set(["enabled"]), "room.setLeague");
  if (typeof record.enabled !== "boolean") {
    throw new RepError("INVALID_PARAMS", "enabled must be a boolean.");
  }
  return { enabled: record.enabled };
}

export function parseRoomPlaySoundParams(value: unknown): RepRoomPlaySoundParams {
  const record = requireRecord(value, "room.playSound");
  rejectUnknownKeys(record, new Set(["name", "target", "volume", "pitch", "at"]), "room.playSound");
  const name = record.name;
  if (typeof name !== "string" || !SOUND_NAMES.has(name as RepSoundName)) {
    throw new RepError("INVALID_PARAMS", "name must be whistle, whistle-long, whistle-double or horn.");
  }
  const target = readOptionalTargetId(record.target);
  const volume = record.volume;
  if (volume !== undefined && (typeof volume !== "number" || !Number.isFinite(volume) || volume < 0 || volume > 2)) {
    throw new RepError("INVALID_PARAMS", "volume must be a number between 0 and 2.");
  }
  const pitch = record.pitch;
  if (pitch !== undefined && (typeof pitch !== "number" || !Number.isFinite(pitch) || pitch < 0.5 || pitch > 2)) {
    throw new RepError("INVALID_PARAMS", "pitch must be a number between 0.5 and 2.");
  }
  let at: { x: number; z: number } | undefined;
  if (record.at !== undefined) {
    const point = requireRecord(record.at, "room.playSound.at");
    rejectUnknownKeys(point, new Set(["x", "z"]), "room.playSound.at");
    if (
      typeof point.x !== "number" ||
      typeof point.z !== "number" ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.z)
    ) {
      throw new RepError("INVALID_PARAMS", "at must contain finite numeric x and z.");
    }
    at = { x: point.x, z: point.z };
  }
  return {
    name: name as RepSoundName,
    ...(target !== undefined ? { target } : {}),
    ...(volume !== undefined ? { volume } : {}),
    ...(pitch !== undefined ? { pitch } : {}),
    ...(at !== undefined ? { at } : {}),
  };
}

export function parseRoomGetTeamCaptainParams(value: unknown): RepRoomGetTeamCaptainParams {
  const record = requireRecord(value, "room.getTeamCaptain");
  rejectUnknownKeys(record, new Set(["team"]), "room.getTeamCaptain");
  if (record.team !== "red" && record.team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red or blue.");
  }
  return { team: record.team };
}

export function parseRoomGetPlayerParams(value: unknown): RepRoomGetPlayerParams {
  const record = requireRecord(value, "room.getPlayer");
  rejectUnknownKeys(record, new Set(["playerId"]), "room.getPlayer");
  return { playerId: readPlayerId(record.playerId) };
}

export function parseRoomGetBallPositionParams(value: unknown): RepRoomGetBallPositionParams {
  const record = value === undefined ? {} : requireRecord(value, "room.getBallPosition");
  rejectUnknownKeys(record, new Set(["ballId"]), "room.getBallPosition");
  const ballId = record.ballId;
  if (
    ballId !== undefined &&
    ballId !== null &&
    (typeof ballId !== "string" || ballId.length === 0 || ballId.length > MAX_PLAYER_ID_LENGTH)
  ) {
    throw new RepError("INVALID_PARAMS", `ballId must be a non-empty string (max ${MAX_PLAYER_ID_LENGTH} characters).`);
  }
  return { ...(ballId !== undefined ? { ballId: ballId as string | null } : {}) };
}

export function parseRoomReorderPlayersParams(value: unknown): RepRoomReorderPlayersParams {
  const record = requireRecord(value, "room.reorderPlayers");
  rejectUnknownKeys(record, new Set(["ids", "moveToTop"]), "room.reorderPlayers");
  const ids = record.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 64) {
    throw new RepError("INVALID_PARAMS", "ids must be an array of 1 to 64 player ids.");
  }
  const parsedIds = ids.map((id) => readPlayerId(id, "ids[]"));
  if (record.moveToTop !== undefined && typeof record.moveToTop !== "boolean") {
    throw new RepError("INVALID_PARAMS", "moveToTop must be a boolean.");
  }
  return {
    ids: parsedIds,
    ...(record.moveToTop !== undefined ? { moveToTop: record.moveToTop } : {}),
  };
}

export function parseRoomMutePlayerParams(value: unknown): RepRoomMutePlayerParams {
  const record = requireRecord(value, "room.mutePlayer");
  rejectUnknownKeys(record, new Set(["playerId", "minutes"]), "room.mutePlayer");
  const minutes = record.minutes;
  if (
    minutes !== undefined &&
    minutes !== null &&
    (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 0)
  ) {
    throw new RepError("INVALID_PARAMS", "minutes must be null or a non-negative number.");
  }
  return {
    playerId: readPlayerId(record.playerId),
    minutes: minutes === undefined ? null : (minutes as number | null),
  };
}

export function parseRoomUnmutePlayerParams(value: unknown): RepRoomPlayerParams {
  const record = requireRecord(value, "room.unmutePlayer");
  rejectUnknownKeys(record, new Set(["playerId"]), "room.unmutePlayer");
  return { playerId: readPlayerId(record.playerId) };
}

export function parseRoomSetPlayerAfkParams(value: unknown): RepRoomSetPlayerAfkParams {
  const record = requireRecord(value, "room.setPlayerAfk");
  rejectUnknownKeys(record, new Set(["playerId", "afk"]), "room.setPlayerAfk");
  if (typeof record.afk !== "boolean") {
    throw new RepError("INVALID_PARAMS", "afk must be a boolean.");
  }
  return { playerId: readPlayerId(record.playerId), afk: record.afk };
}

export function parseRoomSetTeamCaptainParams(value: unknown): RepRoomSetTeamCaptainParams {
  const record = requireRecord(value, "room.setTeamCaptain");
  rejectUnknownKeys(record, new Set(["team", "playerId"]), "room.setTeamCaptain");
  if (record.team !== "red" && record.team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red or blue.");
  }
  const playerId =
    record.playerId === null
      ? null
      : record.playerId === undefined
        ? null
        : readPlayerId(record.playerId);
  return { team: record.team, playerId };
}

export function parseRoomSetRoomAdminsParams(value: unknown): RepRoomSetRoomAdminsParams {
  const record = requireRecord(value, "room.setRoomAdmins");
  rejectUnknownKeys(record, new Set(["accountIds"]), "room.setRoomAdmins");
  const accountIds = record.accountIds;
  if (!Array.isArray(accountIds) || accountIds.length > 256) {
    throw new RepError("INVALID_PARAMS", "accountIds must be an array of at most 256 account ids.");
  }
  return {
    accountIds: accountIds.map((id) => {
      if (typeof id !== "string" || id.length === 0 || id.length > 128) {
        throw new RepError(
          "INVALID_PARAMS",
          "accountIds must contain non-empty strings (max 128 characters).",
        );
      }
      return id;
    }),
  };
}

export function parseRoomSetTeamsLockParams(value: unknown): RepRoomSetTeamsLockParams {
  const record = requireRecord(value, "room.setTeamsLock");
  rejectUnknownKeys(record, new Set(["locked"]), "room.setTeamsLock");
  if (typeof record.locked !== "boolean") {
    throw new RepError("INVALID_PARAMS", "locked must be a boolean.");
  }
  return { locked: record.locked };
}

export function parseRoomSuspendPlayerParams(value: unknown): RepRoomSuspendPlayerParams {
  const record = requireRecord(value, "room.suspendPlayer");
  rejectUnknownKeys(record, new Set(["playerId", "seconds"]), "room.suspendPlayer");
  const seconds = record.seconds;
  if (
    seconds !== undefined &&
    seconds !== null &&
    (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0)
  ) {
    throw new RepError("INVALID_PARAMS", "seconds must be null or a non-negative number.");
  }
  return {
    playerId: readPlayerId(record.playerId),
    seconds: seconds === undefined ? null : (seconds as number | null),
  };
}

const BADGE_MAX = 4;
const BADGE_TEXT_MAX = 14;
const BADGE_TITLE_MAX = 128;
const BADGE_PATHS_MAX = 4;
const BADGE_PATH_MAX = 600;
const BADGE_PATH_PATTERN = /^[MLHVCSQTAZmlhvcsqtaz0-9.,\s+-]*$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

function readBadgeColor(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !COLOR_PATTERN.test(value)) {
    throw new RepError("INVALID_PARAMS", `${field} must be a #rrggbb colour.`);
  }
  return value;
}

function readBadgePathData(value: unknown): string {
  if (typeof value !== "string" || value.length > BADGE_PATH_MAX || !BADGE_PATH_PATTERN.test(value)) {
    throw new RepError(
      "INVALID_PARAMS",
      `badge icon paths must be SVG path data (max ${BADGE_PATH_MAX} characters).`,
    );
  }
  return value;
}

function readBadgeIcon(value: unknown) {
  const record = requireRecord(value, "badge.icon");
  rejectUnknownKeys(record, new Set(["view", "paths"]), "badge.icon");
  let view: [number, number, number, number] | undefined;
  if (record.view !== undefined) {
    const raw = record.view;
    if (
      !Array.isArray(raw) ||
      raw.length !== 4 ||
      raw.some((entry) => typeof entry !== "number" || !Number.isFinite(entry))
    ) {
      throw new RepError("INVALID_PARAMS", "badge.icon.view must be four finite numbers.");
    }
    view = raw as [number, number, number, number];
  }
  const paths = record.paths;
  if (!Array.isArray(paths) || paths.length === 0 || paths.length > BADGE_PATHS_MAX) {
    throw new RepError(
      "INVALID_PARAMS",
      `badge.icon.paths must contain 1 to ${BADGE_PATHS_MAX} paths.`,
    );
  }
  return {
    ...(view !== undefined ? { view } : {}),
    paths: paths.map((path) => {
      if (typeof path === "string") return readBadgePathData(path);
      const entry = requireRecord(path, "badge.icon.paths[]");
      rejectUnknownKeys(entry, new Set(["d", "fill", "stroke", "width"]), "badge.icon.paths[]");
      const width = entry.width;
      if (width !== undefined && (typeof width !== "number" || !Number.isFinite(width) || width <= 0)) {
        throw new RepError("INVALID_PARAMS", "badge icon width must be a positive number.");
      }
      return {
        d: readBadgePathData(entry.d),
        ...(entry.fill !== undefined ? { fill: readBadgeColor(entry.fill, "badge icon fill") } : {}),
        ...(entry.stroke !== undefined
          ? { stroke: readBadgeColor(entry.stroke, "badge icon stroke") }
          : {}),
        ...(width !== undefined ? { width } : {}),
      };
    }),
  };
}

function readBadgeTime(value: unknown) {
  const record = requireRecord(value, "badge.time");
  rejectUnknownKeys(record, new Set(["seconds", "mode"]), "badge.time");
  const seconds = record.seconds;
  if (
    typeof seconds !== "number" ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 3600
  ) {
    throw new RepError("INVALID_PARAMS", "badge.time.seconds must be an integer between 0 and 3600.");
  }
  if (record.mode !== undefined && record.mode !== "down" && record.mode !== "up") {
    throw new RepError("INVALID_PARAMS", "badge.time.mode must be down or up.");
  }
  return {
    seconds,
    ...(record.mode !== undefined ? { mode: record.mode as "down" | "up" } : {}),
  };
}

function readPlayerBadges(value: unknown): RepPlayerBadge[] | null {
  if (value === null) return null;
  if (!Array.isArray(value) || value.length > BADGE_MAX) {
    throw new RepError("INVALID_PARAMS", `badges must be null or an array of at most ${BADGE_MAX} badges.`);
  }
  return value.map((badge) => {
    const record = requireRecord(badge, "badge");
    rejectUnknownKeys(
      record,
      new Set(["text", "icon", "time", "color", "bold", "size", "title"]),
      "badge",
    );
    if (record.text !== undefined) {
      if (
        typeof record.text !== "string" ||
        record.text.length === 0 ||
        record.text.length > BADGE_TEXT_MAX ||
        record.text.includes("\n") ||
        record.text.includes("\u0000")
      ) {
        throw new RepError(
          "INVALID_PARAMS",
          `badge.text must be a single line of 1 to ${BADGE_TEXT_MAX} characters.`,
        );
      }
    }
    if (record.title !== undefined && (typeof record.title !== "string" || record.title.length > BADGE_TITLE_MAX)) {
      throw new RepError("INVALID_PARAMS", `badge.title must be a string (max ${BADGE_TITLE_MAX} characters).`);
    }
    if (record.size !== undefined && (typeof record.size !== "number" || !Number.isInteger(record.size) || record.size < 11 || record.size > 13)) {
      throw new RepError("INVALID_PARAMS", "badge.size must be an integer between 11 and 13.");
    }
    if (record.bold !== undefined && typeof record.bold !== "boolean") {
      throw new RepError("INVALID_PARAMS", "badge.bold must be a boolean.");
    }
    if (record.text === undefined && record.icon === undefined && record.time === undefined) {
      throw new RepError("INVALID_PARAMS", "a badge needs text, icon or time.");
    }
    return {
      ...(record.text !== undefined ? { text: record.text as string } : {}),
      ...(record.icon !== undefined ? { icon: readBadgeIcon(record.icon) } : {}),
      ...(record.time !== undefined ? { time: readBadgeTime(record.time) } : {}),
      ...(record.color !== undefined ? { color: readBadgeColor(record.color, "badge.color") } : {}),
      ...(record.bold !== undefined ? { bold: record.bold as boolean } : {}),
      ...(record.size !== undefined ? { size: record.size as number } : {}),
      ...(record.title !== undefined ? { title: record.title as string } : {}),
    };
  });
}

export function parseRoomSetPlayerBadgesParams(value: unknown): RepRoomSetPlayerBadgesParams {
  const record = requireRecord(value, "room.setPlayerBadges");
  rejectUnknownKeys(record, new Set(["playerId", "badges"]), "room.setPlayerBadges");
  return {
    playerId: readPlayerId(record.playerId),
    badges: readPlayerBadges(record.badges),
  };
}

export function parseRoomSetAfkSecondsParams(value: unknown): RepRoomSetAfkSecondsParams {
  const record = requireRecord(value, "room.setAfkSeconds");
  rejectUnknownKeys(record, new Set(["seconds"]), "room.setAfkSeconds");
  const seconds = record.seconds;
  if (
    seconds !== null &&
    (typeof seconds !== "number" || !Number.isInteger(seconds) || seconds < 0 || seconds > 3600)
  ) {
    throw new RepError("INVALID_PARAMS", "seconds must be null or an integer between 0 and 3600.");
  }
  return { seconds: seconds as number | null };
}

export function parseRoomSetPlayerAfkPausedParams(value: unknown): RepRoomSetPlayerAfkPausedParams {
  const record = requireRecord(value, "room.setPlayerAfkPaused");
  rejectUnknownKeys(record, new Set(["playerId", "paused"]), "room.setPlayerAfkPaused");
  if (typeof record.paused !== "boolean") {
    throw new RepError("INVALID_PARAMS", "paused must be a boolean.");
  }
  return { playerId: readPlayerId(record.playerId), paused: record.paused };
}

export function parseRoomGetPlayerEnergyParams(value: unknown): RepRoomGetPlayerEnergyParams {
  const record = requireRecord(value, "room.getPlayerEnergy");
  rejectUnknownKeys(record, new Set(["playerId"]), "room.getPlayerEnergy");
  return { playerId: readPlayerId(record.playerId) };
}

export function parseRoomSetPlayerEnergyParams(value: unknown): RepRoomSetPlayerEnergyParams {
  const record = requireRecord(value, "room.setPlayerEnergy");
  rejectUnknownKeys(record, new Set(["playerId", "points"]), "room.setPlayerEnergy");
  const points = record.points;
  if (typeof points !== "number" || !Number.isFinite(points) || points < 0) {
    throw new RepError("INVALID_PARAMS", "points must be a non-negative number.");
  }
  return { playerId: readPlayerId(record.playerId), points };
}

export function parseNoParams(value: unknown, method: string): void {
  if (value === undefined) return;
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(), method);
}

export function parseRepClientIncoming(value: unknown): RepParseResult<RepClientIncomingMessage> {
  const envelope = readEnvelope(value);
  if ("ok" in envelope) return envelope;

  const record = value as Record<string, unknown>;
  if (envelope.type === "AUTH_RESULT") {
    if (typeof record.ok !== "boolean") {
      return invalid("AUTH_RESULT must include a boolean ok field.");
    }
    const error = record.error !== undefined ? parseErrorPayload(record.error) : undefined;
    if (record.error !== undefined && !error) {
      return invalid("AUTH_RESULT contains an invalid error payload.");
    }
    return {
      ok: true,
      message: {
        protocol: REP_PROTOCOL,
        version: REP_VERSION,
        type: "AUTH_RESULT",
        ok: record.ok,
        ...(error ? { error } : {}),
      },
    };
  }

  if (envelope.type === "RESPONSE") {
    if (typeof record.id !== "string" || record.id.length === 0) {
      return invalid("A RESPONSE must include a non-empty id.");
    }
    if (typeof record.ok !== "boolean") {
      return invalid("A RESPONSE must include a boolean ok field.", "INVALID_MESSAGE", record.id);
    }
    if (!record.ok) {
      const error = parseErrorPayload(record.error);
      if (!error) {
        return invalid("A failed RESPONSE must include a valid error payload.", "INVALID_MESSAGE", record.id);
      }
      return {
        ok: true,
        message: {
          protocol: REP_PROTOCOL,
          version: REP_VERSION,
          type: "RESPONSE",
          id: record.id,
          ok: false,
          error,
        },
      };
    }
    return {
      ok: true,
      message: {
        protocol: REP_PROTOCOL,
        version: REP_VERSION,
        type: "RESPONSE",
        id: record.id,
        ok: true,
        ...(record.result !== undefined ? { result: record.result } : {}),
      },
    };
  }

  if (envelope.type === "EVENT") {
    if (
      typeof record.sequence !== "number" ||
      !Number.isSafeInteger(record.sequence) ||
      record.sequence < 0
    ) {
      return invalid("An EVENT must include a non-negative integer sequence.");
    }
    if (typeof record.timestamp !== "number" || !Number.isFinite(record.timestamp)) {
      return invalid("An EVENT must include a numeric timestamp.");
    }
    if (
      typeof record.event !== "string" ||
      record.event.length === 0 ||
      record.event.length > MAX_EVENT_NAME_LENGTH ||
      !EVENT_PATTERN.test(record.event)
    ) {
      return invalid("An EVENT must include a valid event name.");
    }
    return {
      ok: true,
      message: {
        protocol: REP_PROTOCOL,
        version: REP_VERSION,
        type: "EVENT",
        sequence: record.sequence,
        timestamp: record.timestamp,
        event: record.event,
        data: record.data,
      },
    };
  }

  return invalid("Unsupported REP message type from server.", "INVALID_MESSAGE", envelope.id);
}

export function serializeRepMessage(message: RepMessage): string {
  return JSON.stringify(message);
}

const DISC_KEYS = new Set([
  "x", "y", "z", "xspeed", "yspeed", "zspeed", "radius", "bounce", "bCoeff",
  "mass", "invMass", "damping", "gravity", "xgravity", "zgravity", "cGroup",
  "cMask", "color", "hidden",
]);
const LOOK_PATTERNS = new Set([
  "plain", "ring", "stripes", "hoops", "halves", "sash", "quarters", "dots", "star",
]);
const LOOK_KEYS = new Set(["pattern", "color", "color2", "avatar", "avatarBorder"]);
const OBJECT_SHAPES = new Set<RepRoomObjectShape>(["box", "cylinder", "sphere", "ring", "net"]);
const OBJECT_STOPS = new Set<RepRoomObjectStops>(["all", "ball", "players", "none"]);
const OBJECT_ID_PATTERN = /^[A-Za-z0-9_.:-]+$/;
const OBJECT_KEYS = new Set([
  "shape", "at", "y", "w", "d", "h", "yaw", "tilt", "stops", "bounce",
  "opacity", "color", "name", "light",
]);

function readFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RepError("INVALID_PARAMS", `${field} must be a finite number.`);
  }
  return value;
}

function readInteger(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new RepError("INVALID_PARAMS", `${field} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function readOptionalNullableNumber(
  record: Record<string, unknown>,
  key: string,
  field: string,
): number | null | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (value === null) return null;
  return readFiniteNumber(value, field);
}

function readHexColor(value: unknown, field: string): string {
  if (typeof value !== "string" || !HEX_COLOR_PATTERN.test(value)) {
    throw new RepError("INVALID_PARAMS", `${field} must be #rrggbb.`);
  }
  return value;
}

function readDiscProperties(value: unknown): RepDiscProperties | null {
  if (value === null) return null;
  const record = requireRecord(value, "disc properties");
  rejectUnknownKeys(record, DISC_KEYS, "disc properties");
  const props: RepDiscProperties = {};
  for (const key of [
    "x", "y", "z", "xspeed", "yspeed", "zspeed", "radius", "bounce", "bCoeff",
    "mass", "invMass", "damping", "gravity", "xgravity", "zgravity", "cGroup", "cMask",
  ] as const) {
    const entry = readOptionalNullableNumber(record, key, key);
    if (entry !== undefined) props[key] = entry;
  }
  const color = record.color;
  if (color !== undefined) {
    if (color === null) props.color = null;
    else if (typeof color === "number") {
      if (!Number.isFinite(color)) throw new RepError("INVALID_PARAMS", "color must be a finite number or #rrggbb.");
      props.color = color;
    } else {
      props.color = readHexColor(color, "color");
    }
  }
  const hidden = record.hidden;
  if (hidden !== undefined) {
    if (hidden !== null && typeof hidden !== "boolean") {
      throw new RepError("INVALID_PARAMS", "hidden must be a boolean or null.");
    }
    props.hidden = hidden as boolean | null;
  }
  return props;
}

export function parseRoomSetDiscPropertiesParams(value: unknown): RepRoomSetDiscPropertiesParams {
  const record = requireRecord(value, "room.setDiscProperties");
  rejectUnknownKeys(record, new Set(["index", "props"]), "room.setDiscProperties");
  return {
    index: readInteger(record.index, "index", 0, 2_147_483_647),
    props: readDiscProperties(record.props),
  };
}

export function parseRoomGetDiscPropertiesParams(value: unknown): RepRoomGetDiscPropertiesParams {
  const record = requireRecord(value, "room.getDiscProperties");
  rejectUnknownKeys(record, new Set(["index"]), "room.getDiscProperties");
  return { index: readInteger(record.index, "index", 0, 2_147_483_647) };
}

export function parseRoomSetPlayerDiscPropertiesParams(value: unknown): RepRoomSetPlayerDiscPropertiesParams {
  const record = requireRecord(value, "room.setPlayerDiscProperties");
  rejectUnknownKeys(record, new Set(["playerId", "props"]), "room.setPlayerDiscProperties");
  return {
    playerId: readPlayerId(record.playerId),
    props: readDiscProperties(record.props),
  };
}

export function parseRoomSetTeamColorsParams(value: unknown): RepRoomSetTeamColorsParams {
  const record = requireRecord(value, "room.setTeamColors");
  rejectUnknownKeys(record, new Set(["team", "angle", "textColor", "colors"]), "room.setTeamColors");
  const rawTeam = record.team;
  const team =
    rawTeam === 1 ? "red" : rawTeam === 2 ? "blue" : rawTeam;
  if (team !== "red" && team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red, blue or a legacy 1/2 alias.");
  }
  const angle = readFiniteNumber(record.angle, "angle");
  const textColor = readInteger(record.textColor, "textColor", 0, 0xffffff);
  const colors = record.colors;
  if (!Array.isArray(colors) || colors.length < 1 || colors.length > 3) {
    throw new RepError("INVALID_PARAMS", "colors must be an array of 1 to 3 colours.");
  }
  const parsed = colors.map((entry, index) =>
    readInteger(entry, `colors[${index}]`, 0, 0xffffff),
  ) as [number, number?, number?];
  return { team, angle, textColor, colors: parsed };
}

function readLook(value: unknown, field: string): RepPlayerLook | null {
  if (value === null) return null;
  const record = requireRecord(value, field);
  rejectUnknownKeys(record, LOOK_KEYS, field);
  if (typeof record.pattern !== "string" || !LOOK_PATTERNS.has(record.pattern)) {
    throw new RepError("INVALID_PARAMS", `${field}.pattern must be an official look pattern.`);
  }
  const look: RepPlayerLook = { pattern: record.pattern };
  for (const key of ["color", "color2", "avatar", "avatarBorder"] as const) {
    const entry = record[key];
    if (entry === undefined) continue;
    if (entry === null) {
      look[key] = null;
      continue;
    }
    look[key] = key === "avatar" || key === "avatarBorder"
      ? readOptionalText(entry, `${field}.${key}`, 64) ?? ""
      : readHexColor(entry, `${field}.${key}`);
  }
  return look;
}

export function parseRoomSetPlayerLookParams(value: unknown): RepRoomSetPlayerLookParams {
  const record = requireRecord(value, "room.setPlayerLook");
  rejectUnknownKeys(record, new Set(["playerId", "look"]), "room.setPlayerLook");
  return { playerId: readPlayerId(record.playerId), look: readLook(record.look, "look") };
}

export function parseRoomGetTeamLookParams(value: unknown): RepRoomGetTeamLookParams {
  const record = requireRecord(value, "room.getTeamLook");
  rejectUnknownKeys(record, new Set(["team"]), "room.getTeamLook");
  if (record.team !== "red" && record.team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red or blue.");
  }
  return { team: record.team };
}

export function parseRoomSetTeamLookParams(value: unknown): RepRoomSetTeamLookParams {
  const record = requireRecord(value, "room.setTeamLook");
  rejectUnknownKeys(record, new Set(["team", "look"]), "room.setTeamLook");
  if (record.team !== "red" && record.team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red or blue.");
  }
  return { team: record.team, look: readLook(record.look, "look") };
}

function readObjectId(value: unknown, field: string): string {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.length > 128 ||
    !OBJECT_ID_PATTERN.test(value)
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `${field} must use letters, digits, _ - . : (max 128 characters).`,
    );
  }
  return value;
}

function readObject(value: unknown): RepRoomObjectDefinition {
  const record = requireRecord(value, "object");
  rejectUnknownKeys(record, OBJECT_KEYS, "object");
  if (typeof record.shape !== "string" || !OBJECT_SHAPES.has(record.shape as RepRoomObjectShape)) {
    throw new RepError("INVALID_PARAMS", "object.shape must be box, cylinder, sphere, ring or net.");
  }
  const at = record.at;
  if (!Array.isArray(at) || at.length !== 2) {
    throw new RepError("INVALID_PARAMS", "object.at must be [x, z].");
  }
  const x = readFiniteNumber(at[0], "object.at[0]");
  const z = readFiniteNumber(at[1], "object.at[1]");
  const object: RepRoomObjectDefinition = {
    shape: record.shape as RepRoomObjectShape,
    at: [x, z],
  };
  for (const key of ["y", "w", "d", "h", "yaw", "tilt", "bounce", "opacity"] as const) {
    if (record[key] !== undefined) object[key] = readFiniteNumber(record[key], `object.${key}`);
  }
  if (record.stops !== undefined) {
    if (typeof record.stops !== "string" || !OBJECT_STOPS.has(record.stops as RepRoomObjectStops)) {
      throw new RepError("INVALID_PARAMS", "object.stops must be all, ball, players or none.");
    }
    object.stops = record.stops as RepRoomObjectStops;
  }
  if (record.color !== undefined) object.color = readHexColor(record.color, "object.color");
  if (record.name !== undefined) object.name = readOptionalText(record.name, "object.name", 128);
  if (record.light !== undefined) object.light = record.light;
  return object;
}

export function parseRoomSetObjectParams(value: unknown): RepRoomSetObjectParams {
  const record = requireRecord(value, "room.setObject");
  rejectUnknownKeys(record, new Set(["objectId", "object"]), "room.setObject");
  return { objectId: readObjectId(record.objectId, "objectId"), object: readObject(record.object) };
}

export function parseRoomObjectParams(value: unknown, method: string): RepRoomObjectParams {
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(["objectId"]), method);
  return { objectId: readObjectId(record.objectId, "objectId") };
}

function readScoreboardEntry(value: unknown, field: string): RepScoreboardEntry {
  if (typeof value === "string") {
    if (value.length > 128 || value.includes("\u0000")) {
      throw new RepError("INVALID_PARAMS", `${field} must be a string without NUL (max 128 characters).`);
    }
    return value;
  }
  const record = requireRecord(value, field);
  rejectUnknownKeys(record, new Set(["text", "color", "faded", "pips"]), field);
  const entry: Exclude<RepScoreboardEntry, string> = {};
  if (record.text !== undefined) entry.text = readOptionalText(record.text, `${field}.text`, 128);
  if (record.color !== undefined) entry.color = readHexColor(record.color, `${field}.color`);
  if (record.faded !== undefined) {
    if (typeof record.faded !== "boolean") throw new RepError("INVALID_PARAMS", `${field}.faded must be a boolean.`);
    entry.faded = record.faded;
  }
  if (record.pips !== undefined) {
    const pips = requireRecord(record.pips, `${field}.pips`);
    rejectUnknownKeys(pips, new Set(["count", "max", "color"]), `${field}.pips`);
    const parsed: RepScoreboardPips = {
      count: readInteger(pips.count, `${field}.pips.count`, 0, 12),
    };
    if (pips.max !== undefined) parsed.max = readInteger(pips.max, `${field}.pips.max`, 0, 12);
    if (pips.color !== undefined) parsed.color = readHexColor(pips.color, `${field}.pips.color`);
    entry.pips = parsed;
  }
  if (entry.text === undefined && entry.pips === undefined) {
    throw new RepError("INVALID_PARAMS", `${field} must have text or pips.`);
  }
  return entry;
}

function readScoreboard(value: unknown): RepScoreboardEntry[] {
  if (!Array.isArray(value) || value.length > 64) {
    throw new RepError("INVALID_PARAMS", "entries must be an array (max 64).");
  }
  return value.map((entry, index) => readScoreboardEntry(entry, `entries[${index}]`));
}

export function parseRoomSetScoreboardParams(value: unknown): RepRoomSetScoreboardParams {
  const record = requireRecord(value, "room.setScoreboard");
  rejectUnknownKeys(record, new Set(["entries"]), "room.setScoreboard");
  return { entries: record.entries === null ? null : readScoreboard(record.entries) };
}

export function parseRoomSetMobileScoreboardParams(value: unknown): RepRoomSetMobileScoreboardParams {
  const record = requireRecord(value, "room.setMobileScoreboard");
  rejectUnknownKeys(record, new Set(["board", "playerId"]), "room.setMobileScoreboard");
  const board = record.board;
  const parsed: RepMobileScoreboard =
    board === null || board === "score" ? board : readScoreboard(board);
  const playerId = record.playerId;
  if (playerId !== undefined && playerId !== null) readPlayerId(playerId);
  return {
    board: parsed,
    ...(playerId !== undefined ? { playerId: playerId as string | null } : {}),
  };
}

export function parseRoomSetScoreboardPopupParams(value: unknown): RepRoomSetScoreboardPopupParams {
  const record = requireRecord(value, "room.setScoreboardPopup");
  rejectUnknownKeys(record, new Set(["lines"]), "room.setScoreboardPopup");
  if (record.lines === null) return { lines: null };
  if (!Array.isArray(record.lines) || record.lines.length > 16) {
    throw new RepError("INVALID_PARAMS", "lines must be an array (max 16).");
  }
  const lines = record.lines.map((line, index): RepScoreboardPopupLine => {
    if (typeof line === "string") return readOptionalText(line, `lines[${index}]`, 80) ?? "";
    const entry = requireRecord(line, `lines[${index}]`);
    rejectUnknownKeys(entry, new Set(["text", "color", "bold"]), `lines[${index}]`);
    const text = readOptionalText(entry.text, `lines[${index}].text`, 80);
    if (text === undefined) throw new RepError("INVALID_PARAMS", `lines[${index}].text is required.`);
    return {
      text,
      ...(entry.color !== undefined ? { color: readHexColor(entry.color, `lines[${index}].color`) } : {}),
      ...(entry.bold !== undefined ? { bold: entry.bold === true } : {}),
    };
  });
  return { lines };
}

export function parseRoomSetRoomNoticeParams(value: unknown): RepRoomSetRoomNoticeParams {
  const record = requireRecord(value, "room.setRoomNotice");
  rejectUnknownKeys(record, new Set(["notice"]), "room.setRoomNotice");
  const notice = record.notice;
  if (notice === null || typeof notice === "string") {
    return { notice: notice === null ? null : readOptionalText(notice, "notice", 200) ?? "" };
  }
  const entry = requireRecord(notice, "notice");
  rejectUnknownKeys(entry, new Set(["text", "sub", "color", "seconds"]), "notice");
  const text = readOptionalText(entry.text, "notice.text", 200);
  if (text === undefined) throw new RepError("INVALID_PARAMS", "notice.text is required.");
  const parsed: RepRoomNotice = { text };
  if (entry.sub !== undefined) parsed.sub = readOptionalText(entry.sub, "notice.sub", 200);
  if (entry.color !== undefined) parsed.color = readHexColor(entry.color, "notice.color");
  if (entry.seconds !== undefined) parsed.seconds = readInteger(entry.seconds, "notice.seconds", 0, 900);
  return { notice: parsed };
}

export function parseRoomSetGoalMessagesParams(value: unknown): RepRoomSetGoalMessagesParams {
  const record = requireRecord(value, "room.setGoalMessages");
  rejectUnknownKeys(record, new Set(["enabled"]), "room.setGoalMessages");
  if (typeof record.enabled !== "boolean") {
    throw new RepError("INVALID_PARAMS", "enabled must be a boolean.");
  }
  return { enabled: record.enabled };
}

export function parseRoomSetPlayerSpawnParams(value: unknown): RepRoomSetPlayerSpawnParams {
  const record = requireRecord(value, "room.setPlayerSpawn");
  rejectUnknownKeys(record, new Set(["playerId", "point"]), "room.setPlayerSpawn");
  let point: { x: number; z: number } | null = null;
  if (record.point !== null) {
    const entry = requireRecord(record.point, "point");
    rejectUnknownKeys(entry, new Set(["x", "z"]), "point");
    point = { x: readFiniteNumber(entry.x, "point.x"), z: readFiniteNumber(entry.z, "point.z") };
  }
  return { playerId: readPlayerId(record.playerId), point };
}

export function parseRoomSetPlayerAvatarParams(value: unknown): RepRoomSetPlayerAvatarParams {
  const record = requireRecord(value, "room.setPlayerAvatar");
  rejectUnknownKeys(record, new Set(["playerId", "avatar"]), "room.setPlayerAvatar");
  let avatar: string | null = null;
  if (record.avatar !== null) {
    if (typeof record.avatar !== "string" || Array.from(record.avatar).length > 2 || record.avatar.includes("\u0000")) {
      throw new RepError("INVALID_PARAMS", "avatar must be at most two characters.");
    }
    avatar = record.avatar;
  }
  return { playerId: readPlayerId(record.playerId), avatar };
}

export function parseRoomSetPlayerColorParams(value: unknown): RepRoomSetPlayerColorParams {
  const record = requireRecord(value, "room.setPlayerColor");
  rejectUnknownKeys(record, new Set(["playerId", "color"]), "room.setPlayerColor");
  return {
    playerId: readPlayerId(record.playerId),
    color: record.color === null ? null : readHexColor(record.color, "color"),
  };
}

export function parseRoomSetThreeMenParams(value: unknown): RepRoomSetThreeMenParams {
  const record = requireRecord(value, "room.setThreeMen");
  rejectUnknownKeys(record, new Set(["value"]), "room.setThreeMen");
  if (record.value !== null && typeof record.value !== "boolean") {
    throw new RepError("INVALID_PARAMS", "value must be a boolean or null.");
  }
  return { value: record.value as boolean | null };
}

export function parseRoomSetKickoffTouchParams(value: unknown): RepRoomSetKickoffTouchParams {
  const record = requireRecord(value, "room.setKickoffTouch");
  rejectUnknownKeys(record, new Set(["value"]), "room.setKickoffTouch");
  const entry = record.value;
  if (entry === null || typeof entry === "boolean") return { value: entry };
  return { value: readInteger(entry, "value", 0, 3600) };
}

export function parseRoomSetNoWallerParams(value: unknown): RepRoomSetNoWallerParams {
  const record = requireRecord(value, "room.setNoWaller");
  rejectUnknownKeys(record, new Set(["value"]), "room.setNoWaller");
  if (record.value !== null && typeof record.value !== "boolean") {
    throw new RepError("INVALID_PARAMS", "value must be a boolean or null.");
  }
  return { value: record.value as boolean | null };
}

function readEnergyRules(value: unknown): RepEnergyRules {
  const record = requireRecord(value, "rules");
  rejectUnknownKeys(record, new Set(["label", "max", "start", "drain", "regen", "color", "effects"]), "rules");
  const label = readOptionalText(record.label, "rules.label", 64);
  if (label === undefined || label.trim().length === 0) throw new RepError("INVALID_PARAMS", "rules.label is required.");
  const effectsRecord = requireRecord(record.effects, "rules.effects");
  rejectUnknownKeys(effectsRecord, new Set(["speed", "accel", "jump", "kick", "size"]), "rules.effects");
  const effects: RepEnergyRules["effects"] = {};
  for (const key of ["speed", "accel", "jump", "kick", "size"] as const) {
    if (effectsRecord[key] !== undefined) {
      effects[key] = readFiniteNumber(effectsRecord[key], `rules.effects.${key}`);
    }
  }
  return {
    label,
    max: readFiniteNumber(record.max, "rules.max"),
    start: readFiniteNumber(record.start, "rules.start"),
    drain: readFiniteNumber(record.drain, "rules.drain"),
    regen: readFiniteNumber(record.regen, "rules.regen"),
    color: readHexColor(record.color, "rules.color"),
    effects,
  };
}

export function parseRoomSetEnergyRulesParams(value: unknown): RepRoomSetEnergyRulesParams {
  const record = requireRecord(value, "room.setEnergyRules");
  rejectUnknownKeys(record, new Set(["rules"]), "room.setEnergyRules");
  const rules = record.rules;
  if (rules === null || rules === false) return { rules };
  return { rules: readEnergyRules(rules) };
}

export function parseRoomSetGoalColorParams(value: unknown): RepRoomSetGoalColorParams {
  const record = requireRecord(value, "room.setGoalColor");
  rejectUnknownKeys(record, new Set(["goal", "color"]), "room.setGoalColor");
  return {
    goal: readInteger(record.goal, "goal", 0, 255),
    color: record.color === null ? null : readHexColor(record.color, "color"),
  };
}

export function parseRoomSetGoalTeamParams(value: unknown): RepRoomSetGoalTeamParams {
  const record = requireRecord(value, "room.setGoalTeam");
  rejectUnknownKeys(record, new Set(["goal", "team"]), "room.setGoalTeam");
  if (record.team !== null && record.team !== "red" && record.team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red, blue or null.");
  }
  return { goal: readInteger(record.goal, "goal", 0, 255), team: record.team };
}

export function parseRoomSetPlayerCardParams(value: unknown): RepRoomSetPlayerCardParams {
  const record = requireRecord(value, "room.setPlayerCard");
  rejectUnknownKeys(record, new Set(["playerId", "lines"]), "room.setPlayerCard");
  if (record.lines === null) return { playerId: readPlayerId(record.playerId), lines: null };
  if (!Array.isArray(record.lines) || record.lines.length > 8) {
    throw new RepError("INVALID_PARAMS", "lines must be an array (max 8).");
  }
  const lines = record.lines.map((line, index) => {
    if (typeof line === "string") {
      return readOptionalText(line, `lines[${index}]`, 80) ?? "";
    }
    const entry = requireRecord(line, `lines[${index}]`);
    rejectUnknownKeys(entry, new Set(["text", "color", "bold"]), `lines[${index}]`);
    const text = readOptionalText(entry.text, `lines[${index}].text`, 80);
    if (text === undefined) throw new RepError("INVALID_PARAMS", `lines[${index}].text is required.`);
    return {
      text,
      ...(entry.color !== undefined ? { color: entry.color === null ? null : readHexColor(entry.color, `lines[${index}].color`) } : {}),
      ...(entry.bold !== undefined ? { bold: entry.bold === true } : {}),
    };
  });
  return { playerId: readPlayerId(record.playerId), lines };
}

export function parseRoomScoreGoalParams(value: unknown): RepRoomScoreGoalParams {
  const record = requireRecord(value, "room.scoreGoal");
  rejectUnknownKeys(record, new Set(["team", "scorerId"]), "room.scoreGoal");
  if (record.team !== "red" && record.team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red or blue.");
  }
  return {
    team: record.team,
    scorerId: record.scorerId === null ? null : readPlayerId(record.scorerId, "scorerId"),
  };
}

const BALL_PATTERNS = new Set(["plain", "football", "stripes", "halves", "segments", "dots", "ring"]);
const BALL_TEXTURES = new Set(["smooth", "matte", "leather", "pebbled", "dimpled", "felt", "rubber"]);
const BALL_KEYS = new Set([
  "x", "y", "z", "xspeed", "yspeed", "zspeed", "radius", "mass", "damping",
  "bounce", "playerBounce", "maxSpeed", "gravity", "kick", "curve", "lob",
  "pattern", "texture", "color", "color2", "hold", "holdFor", "push",
  "pushFade", "cGroup", "cMask",
]);

function readOptionalNumber(record: Record<string, unknown>, key: string, field: string): number | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  return readFiniteNumber(value, field);
}

function readBallProperties(value: unknown): RepBallProperties {
  const record = requireRecord(value, "ball properties");
  rejectUnknownKeys(record, BALL_KEYS, "ball properties");
  const props: RepBallProperties = {};
  for (const key of [
    "x", "y", "z", "xspeed", "yspeed", "zspeed", "radius", "mass", "damping",
    "bounce", "playerBounce", "maxSpeed", "gravity", "kick", "curve", "lob",
    "pushFade", "cGroup", "cMask",
  ] as const) {
    const entry = readOptionalNumber(record, key, key);
    if (entry !== undefined) props[key] = entry;
  }
  if (record.pattern !== undefined) {
    if (typeof record.pattern !== "string" || !BALL_PATTERNS.has(record.pattern)) {
      throw new RepError("INVALID_PARAMS", "pattern must be an official ball pattern.");
    }
    props.pattern = record.pattern as RepBallProperties["pattern"];
  }
  if (record.texture !== undefined) {
    if (typeof record.texture !== "string" || !BALL_TEXTURES.has(record.texture)) {
      throw new RepError("INVALID_PARAMS", "texture must be an official ball texture.");
    }
    props.texture = record.texture as RepBallProperties["texture"];
  }
  for (const key of ["color", "color2"] as const) {
    const entry = record[key];
    if (entry === undefined) continue;
    props[key] = entry === null ? null : readHexColor(entry, key);
  }
  if (record.hold !== undefined) {
    if (typeof record.hold !== "boolean") throw new RepError("INVALID_PARAMS", "hold must be a boolean.");
    props.hold = record.hold;
  }
  if (record.holdFor !== undefined) {
    if (record.holdFor !== null && record.holdFor !== "red" && record.holdFor !== "blue") {
      throw new RepError("INVALID_PARAMS", "holdFor must be red, blue or null.");
    }
    props.holdFor = record.holdFor;
  }
  if (record.push !== undefined) {
    if (record.push === null) props.push = null;
    else {
      const push = requireRecord(record.push, "push");
      rejectUnknownKeys(push, new Set(["x", "z"]), "push");
      props.push = {
        x: readFiniteNumber(push.x, "push.x"),
        z: readFiniteNumber(push.z, "push.z"),
      };
    }
  }
  return props;
}

export function parseRoomSetBallParams(value: unknown): RepRoomSetBallParams {
  const record = requireRecord(value, "room.setBall");
  rejectUnknownKeys(record, new Set(["ballId", "props"]), "room.setBall");
  return {
    ballId: readObjectId(record.ballId, "ballId"),
    props: readBallProperties(record.props),
  };
}

export function parseRoomSetBallPropertiesParams(value: unknown): RepRoomSetBallPropertiesParams {
  const record = requireRecord(value, "room.setBallProperties");
  rejectUnknownKeys(record, new Set(["props", "ballId"]), "room.setBallProperties");
  const ballId = record.ballId;
  if (ballId !== undefined && ballId !== null) readObjectId(ballId, "ballId");
  return {
    props: readBallProperties(record.props),
    ...(ballId !== undefined ? { ballId: ballId as string | null } : {}),
  };
}

export function parseRoomBallParams(value: unknown, method: string): RepRoomBallParams {
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(["ballId"]), method);
  return { ballId: readObjectId(record.ballId, "ballId") };
}

function readTimerOptions(value: unknown): RepGameTimerOptions {
  const record = requireRecord(value, "timer options");
  rejectUnknownKeys(record, new Set(["repeat", "paused"]), "timer options");
  const options: RepGameTimerOptions = {};
  for (const key of ["repeat", "paused"] as const) {
    if (record[key] !== undefined) {
      if (typeof record[key] !== "boolean") {
        throw new RepError("INVALID_PARAMS", `options.${key} must be a boolean.`);
      }
      options[key] = record[key] as boolean;
    }
  }
  return options;
}

export function parseRoomSetTimerParams(value: unknown): RepRoomSetTimerParams {
  const record = requireRecord(value, "room.setTimer");
  rejectUnknownKeys(record, new Set(["timerId", "seconds", "options"]), "room.setTimer");
  const seconds = readFiniteNumber(record.seconds, "seconds");
  if (seconds < 0 || seconds > 86_400) {
    throw new RepError("INVALID_PARAMS", "seconds must be between 0 and 86400.");
  }
  return {
    timerId: readHudId(record.timerId, "timerId"),
    seconds,
    ...(record.options !== undefined ? { options: readTimerOptions(record.options) } : {}),
  };
}

export function parseRoomTimerParams(value: unknown, method: string): RepRoomTimerParams {
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(["timerId"]), method);
  return { timerId: readHudId(record.timerId, "timerId") };
}

function readHudId(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 128 || value.includes("\u0000")) {
    throw new RepError("INVALID_PARAMS", `${field} must be a non-empty string (max 128 characters).`);
  }
  return value;
}

const HUD_POSITIONS = new Set([
  "top", "top-left", "top-right", "left", "center", "right",
  "bottom", "bottom-left", "bottom-right",
]);
const HUD_TYPES = new Set(["text", "timer", "bar", "dots"]);
const HUD_FORMATS = new Set(["ss", "mm:ss", "s.t"]);
const HUD_SIZES = new Set(["s", "m", "l", "xl"]);
const SVG_PATH_PATTERN = /^[MLHVCSQTAZmlhvcsqtaz0-9eE+.,\-\s]*$/;

function readHudIcon(value: unknown): RepHudWidget["icon"] {
  const record = requireRecord(value, "icon");
  rejectUnknownKeys(record, new Set(["view", "paths"]), "icon");
  const paths = record.paths;
  if (!Array.isArray(paths) || paths.length === 0 || paths.length > 4) {
    throw new RepError("INVALID_PARAMS", "icon.paths must contain 1 to 4 paths.");
  }
  if (record.view !== undefined) {
    if (!Array.isArray(record.view) || record.view.length !== 4) {
      throw new RepError("INVALID_PARAMS", "icon.view must be [x, y, w, h].");
    }
    for (const [index, entry] of record.view.entries()) {
      readFiniteNumber(entry, `icon.view[${index}]`);
    }
  }
  return {
    ...(record.view !== undefined
      ? { view: record.view as [number, number, number, number] }
      : {}),
    paths: paths.map((path, index) => {
      if (typeof path === "string") {
        if (path.length > 600 || !SVG_PATH_PATTERN.test(path)) {
          throw new RepError("INVALID_PARAMS", `icon.paths[${index}] must be SVG path data.`);
        }
        return path;
      }
      const entry = requireRecord(path, `icon.paths[${index}]`);
      rejectUnknownKeys(entry, new Set(["d", "fill", "stroke", "width"]), `icon.paths[${index}]`);
      if (typeof entry.d !== "string" || entry.d.length > 600 || !SVG_PATH_PATTERN.test(entry.d)) {
        throw new RepError("INVALID_PARAMS", `icon.paths[${index}].d must be SVG path data.`);
      }
      return {
        d: entry.d,
        ...(entry.fill !== undefined ? { fill: readHexColor(entry.fill, `icon.paths[${index}].fill`) } : {}),
        ...(entry.stroke !== undefined ? { stroke: readHexColor(entry.stroke, `icon.paths[${index}].stroke`) } : {}),
        ...(entry.width !== undefined ? { width: readFiniteNumber(entry.width, `icon.paths[${index}].width`) } : {}),
      };
    }),
  };
}

function readOptionalHex(record: Record<string, unknown>, key: string, field: string): string | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (value === "none") return "none";
  return readHexColor(value, field);
}

function readHudWidget(value: unknown): RepHudWidget {
  const record = requireRecord(value, "widget");
  rejectUnknownKeys(record, new Set([
    "type", "at", "attach", "to", "icon", "text", "value", "count", "time",
    "format", "steps", "color", "color2", "empty", "background", "size",
    "bold", "blink", "seconds",
  ]), "widget");
  if (typeof record.type !== "string" || !HUD_TYPES.has(record.type)) {
    throw new RepError("INVALID_PARAMS", "widget.type must be text, timer, bar or dots.");
  }
  const widget: RepHudWidget = { type: record.type as RepHudWidget["type"] };
  if (record.at !== undefined) {
    if (typeof record.at !== "string" || !HUD_POSITIONS.has(record.at)) {
      throw new RepError("INVALID_PARAMS", "widget.at must be a screen position.");
    }
    widget.at = record.at as RepHudWidget["at"];
  }
  if (record.attach !== undefined) {
    const attach = requireRecord(record.attach, "widget.attach");
    const keys = ["player", "ball", "point"].filter((key) => attach[key] !== undefined);
    if (keys.length !== 1) {
      throw new RepError("INVALID_PARAMS", "widget.attach needs exactly one of player, ball or point.");
    }
    rejectUnknownKeys(attach, new Set(["player", "ball", "point", "dx", "dy"]), "widget.attach");
    if (attach.player !== undefined) {
      widget.attach = { player: readPlayerId(attach.player, "attach.player") };
    } else if (attach.ball !== undefined) {
      widget.attach = { ball: readObjectId(attach.ball, "attach.ball") };
    } else {
      const point = requireRecord(attach.point, "attach.point");
      rejectUnknownKeys(point, new Set(["x", "y", "z"]), "attach.point");
      widget.attach = {
        point: {
          x: readFiniteNumber(point.x, "attach.point.x"),
          y: readFiniteNumber(point.y, "attach.point.y"),
          z: readFiniteNumber(point.z, "attach.point.z"),
        },
      };
    }
    for (const key of ["dx", "dy"] as const) {
      if (attach[key] !== undefined) {
        widget.attach = { ...widget.attach, [key]: readFiniteNumber(attach[key], `attach.${key}`) };
      }
    }
  }
  if (record.to !== undefined) {
    if (record.to === null || record.to === "red" || record.to === "blue") widget.to = record.to;
    else widget.to = readPlayerId(record.to, "to");
  }
  if (record.icon !== undefined) widget.icon = readHudIcon(record.icon);
  if (record.text !== undefined) widget.text = readOptionalText(record.text, "text", 200) ?? "";
  for (const key of ["value", "count", "blink", "seconds"] as const) {
    if (record[key] !== undefined) widget[key] = readFiniteNumber(record[key], key);
  }
  if (widget.count !== undefined && (widget.count < 0 || widget.count > 12)) {
    throw new RepError("INVALID_PARAMS", "widget.count must be between 0 and 12.");
  }
  if (record.time !== undefined) {
    const time = requireRecord(record.time, "widget.time");
    rejectUnknownKeys(time, new Set(["seconds", "mode"]), "widget.time");
    widget.time = {
      seconds: readFiniteNumber(time.seconds, "time.seconds"),
      ...(time.mode !== undefined
        ? time.mode === "down" || time.mode === "up"
          ? { mode: time.mode }
          : (() => { throw new RepError("INVALID_PARAMS", "time.mode must be down or up."); })()
        : {}),
    };
  }
  if (record.format !== undefined) {
    if (typeof record.format !== "string" || !HUD_FORMATS.has(record.format)) {
      throw new RepError("INVALID_PARAMS", "format must be ss, mm:ss or s.t.");
    }
    widget.format = record.format as RepHudWidget["format"];
  }
  if (record.steps !== undefined) {
    if (!Array.isArray(record.steps) || record.steps.length > 32) {
      throw new RepError("INVALID_PARAMS", "steps must be an array (max 32).");
    }
    widget.steps = record.steps.map((step, index) => {
      const entry = requireRecord(step, `steps[${index}]`);
      rejectUnknownKeys(entry, new Set(["at", "text", "color"]), `steps[${index}]`);
      return {
        at: readFiniteNumber(entry.at, `steps[${index}].at`),
        ...(entry.text !== undefined ? { text: readOptionalText(entry.text, `steps[${index}].text`, 200) ?? "" } : {}),
        ...(entry.color !== undefined ? { color: readHexColor(entry.color, `steps[${index}].color`) } : {}),
      };
    });
  }
  for (const key of ["color", "color2", "empty", "background"] as const) {
    const entry = readOptionalHex(record, key, key);
    if (entry !== undefined) widget[key] = entry;
  }
  if (record.size !== undefined) {
    if (typeof record.size !== "string" || !HUD_SIZES.has(record.size)) {
      throw new RepError("INVALID_PARAMS", "size must be s, m, l or xl.");
    }
    widget.size = record.size as RepHudWidget["size"];
  }
  if (record.bold !== undefined) {
    if (typeof record.bold !== "boolean") throw new RepError("INVALID_PARAMS", "bold must be a boolean.");
    widget.bold = record.bold;
  }
  return widget;
}

export function parseRoomSetHudParams(value: unknown): RepRoomSetHudParams {
  const record = requireRecord(value, "room.setHud");
  rejectUnknownKeys(record, new Set(["hudId", "widget"]), "room.setHud");
  return {
    hudId: readHudId(record.hudId, "hudId"),
    widget: record.widget === null ? null : readHudWidget(record.widget),
  };
}

export function parseRoomHudParams(value: unknown, method: string): RepRoomHudParams {
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(["hudId"]), method);
  return { hudId: readHudId(record.hudId, "hudId") };
}

function readVec2Point(value: unknown, field: string): { x: number; z: number } {
  const record = requireRecord(value, field);
  rejectUnknownKeys(record, new Set(["x", "z"]), field);
  return { x: readFiniteNumber(record.x, `${field}.x`), z: readFiniteNumber(record.z, `${field}.z`) };
}

function readBarrierLine(value: unknown): NonNullable<RepRoomBarrier["line"]> {
  const record = requireRecord(value, "line");
  rejectUnknownKeys(record, new Set(["a", "b", "side"]), "line");
  return {
    a: readVec2Point(record.a, "line.a"),
    b: readVec2Point(record.b, "line.b"),
    ...(record.side !== undefined ? { side: readVec2Point(record.side, "line.side") } : {}),
  };
}

function readBarrierCircle(value: unknown): NonNullable<RepRoomBarrier["circle"]> {
  const record = requireRecord(value, "circle");
  rejectUnknownKeys(record, new Set(["x", "z", "r"]), "circle");
  const r = readFiniteNumber(record.r, "circle.r");
  if (r < 0) throw new RepError("INVALID_PARAMS", "circle.r must be positive.");
  return { x: readFiniteNumber(record.x, "circle.x"), z: readFiniteNumber(record.z, "circle.z"), r };
}

function readBarrierBox(value: unknown): NonNullable<RepRoomBarrier["box"]> {
  const record = requireRecord(value, "box");
  rejectUnknownKeys(record, new Set(["x", "z", "w", "d", "yaw"]), "box");
  return {
    x: readFiniteNumber(record.x, "box.x"),
    z: readFiniteNumber(record.z, "box.z"),
    w: readFiniteNumber(record.w, "box.w"),
    d: readFiniteNumber(record.d, "box.d"),
    ...(record.yaw !== undefined ? { yaw: readFiniteNumber(record.yaw, "box.yaw") } : {}),
  };
}

function readBarrierCommon(record: Record<string, unknown>, kind: "barrier" | "marker"): {
  line?: RepRoomBarrier["line"];
  circle?: RepRoomBarrier["circle"];
  box?: RepRoomBarrier["box"];
  style?: RepRoomBarrier["style"];
  height?: number;
  color?: string;
  seconds?: number;
} {
  const shapes = ["line", "circle", "box"].filter((key) => record[key] !== undefined);
  if (shapes.length !== 1) {
    throw new RepError("INVALID_PARAMS", `${kind} needs exactly one of line, circle or box.`);
  }
  const result: ReturnType<typeof readBarrierCommon> = {};
  if (record.line !== undefined) result.line = readBarrierLine(record.line);
  if (record.circle !== undefined) result.circle = readBarrierCircle(record.circle);
  if (record.box !== undefined) result.box = readBarrierBox(record.box);
  if (record.style !== undefined) {
    if (record.style !== "ground" && record.style !== "wall") {
      throw new RepError("INVALID_PARAMS", `${kind}.style must be ground or wall.`);
    }
    result.style = record.style;
  }
  if (record.height !== undefined) result.height = readFiniteNumber(record.height, `${kind}.height`);
  if (record.color !== undefined) result.color = readHexColor(record.color, `${kind}.color`);
  if (record.seconds !== undefined) {
    result.seconds = readFiniteNumber(record.seconds, `${kind}.seconds`);
    if (result.seconds < 0 || result.seconds > 3600) {
      throw new RepError("INVALID_PARAMS", `${kind}.seconds must be between 0 and 3600.`);
    }
  }
  return result;
}

function readBarrier(value: unknown): RepRoomBarrier {
  const record = requireRecord(value, "barrier");
  rejectUnknownKeys(record, new Set([
    "team", "players", "line", "circle", "box", "keep", "until", "seconds",
    "color", "style", "height",
  ]), "barrier");
  const result: RepRoomBarrier = readBarrierCommon(record, "barrier");
  if (record.team !== undefined) {
    if (record.team !== "red" && record.team !== "blue" && record.team !== "all") {
      throw new RepError("INVALID_PARAMS", "barrier.team must be red, blue or all.");
    }
    result.team = record.team;
  }
  if (record.players !== undefined) {
    if (!Array.isArray(record.players) || record.players.length > 24) {
      throw new RepError("INVALID_PARAMS", "barrier.players must be an array (max 24).");
    }
    result.players = record.players.map((id, index) => readPlayerId(id, `players[${index}]`));
  }
  if (result.team !== undefined && result.players !== undefined) {
    throw new RepError("INVALID_PARAMS", "barrier accepts team or players, not both.");
  }
  if (record.keep !== undefined) {
    if (record.keep !== "in" && record.keep !== "out") {
      throw new RepError("INVALID_PARAMS", "barrier.keep must be in or out.");
    }
    result.keep = record.keep;
  }
  if (record.until !== undefined) {
    if (record.until !== "kick" && record.until !== "touch") {
      throw new RepError("INVALID_PARAMS", "barrier.until must be kick or touch.");
    }
    result.until = record.until;
  }
  return result;
}

function readMarker(value: unknown): RepRoomMarker {
  const record = requireRecord(value, "marker");
  rejectUnknownKeys(record, new Set(["line", "circle", "box", "style", "height", "color", "seconds"]), "marker");
  return readBarrierCommon(record, "marker");
}

export function parseRoomSetBarrierParams(value: unknown): RepRoomSetBarrierParams {
  const record = requireRecord(value, "room.setBarrier");
  rejectUnknownKeys(record, new Set(["barrierId", "barrier"]), "room.setBarrier");
  return {
    barrierId: readHudId(record.barrierId, "barrierId"),
    barrier: record.barrier === null ? null : readBarrier(record.barrier),
  };
}

export function parseRoomSetMarkerParams(value: unknown): RepRoomSetMarkerParams {
  const record = requireRecord(value, "room.setMarker");
  rejectUnknownKeys(record, new Set(["markerId", "marker"]), "room.setMarker");
  return {
    markerId: readHudId(record.markerId, "markerId"),
    marker: record.marker === null ? null : readMarker(record.marker),
  };
}

export function parseRoomIdParams(value: unknown, method: string): RepRoomIdParams {
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(["id"]), method);
  return { id: readHudId(record.id, "id") };
}

function readPlayerEffect(value: unknown): RepPlayerEffect {
  const record = requireRecord(value, "effect");
  rejectUnknownKeys(record, new Set(["name", "speed", "accel", "jump", "kick", "size", "seconds"]), "effect");
  const name = readHudId(record.name, "effect.name");
  const effect: RepPlayerEffect = { name };
  for (const key of ["speed", "accel", "jump", "kick", "size", "seconds"] as const) {
    if (record[key] !== undefined) effect[key] = readFiniteNumber(record[key], `effect.${key}`);
  }
  return effect;
}

export function parseRoomSetPlayerEffectParams(value: unknown): RepRoomSetPlayerEffectParams {
  const record = requireRecord(value, "room.setPlayerEffect");
  rejectUnknownKeys(record, new Set(["playerId", "name", "effect"]), "room.setPlayerEffect");
  return {
    playerId: readPlayerId(record.playerId),
    name: readHudId(record.name, "name"),
    effect: record.effect === null ? null : readPlayerEffect(record.effect),
  };
}

function readLightProps(value: unknown): RepLightProps {
  const record = requireRecord(value, "light props");
  rejectUnknownKeys(record, new Set(["on", "color", "intensity", "range", "angle", "glow"]), "light props");
  const props: RepLightProps = {};
  if (record.on !== undefined) {
    if (typeof record.on !== "boolean") throw new RepError("INVALID_PARAMS", "light.on must be a boolean.");
    props.on = record.on;
  }
  if (record.color !== undefined) props.color = readHexColor(record.color, "light.color");
  for (const key of ["intensity", "range", "angle", "glow"] as const) {
    if (record[key] !== undefined) props[key] = readFiniteNumber(record[key], `light.${key}`);
  }
  return props;
}

export function parseRoomSetLightParams(value: unknown): RepRoomSetLightParams {
  const record = requireRecord(value, "room.setLight");
  rejectUnknownKeys(record, new Set(["ids", "props", "seconds"]), "room.setLight");
  const ids = record.ids;
  if (typeof ids !== "string") {
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 32) {
      throw new RepError("INVALID_PARAMS", "ids must be an id, '*' or a non-empty list (max 32).");
    }
    for (const [index, id] of ids.entries()) readHudId(id, `ids[${index}]`);
  } else if (ids.length === 0 || ids.length > 128) {
    throw new RepError("INVALID_PARAMS", "ids must be a non-empty string.");
  }
  return {
    ids: ids as string | string[],
    props: readLightProps(record.props),
    ...(record.seconds !== undefined ? { seconds: readFiniteNumber(record.seconds, "seconds") } : {}),
  };
}

function readGlobalLightProps(value: unknown): RepGlobalLightProps {
  const record = requireRecord(value, "global light props");
  rejectUnknownKeys(record, new Set(["on", "turn", "elevation", "intensity", "color", "ambient", "shadows"]), "global light props");
  const props: RepGlobalLightProps = {};
  if (record.on !== undefined) {
    if (typeof record.on !== "boolean") throw new RepError("INVALID_PARAMS", "on must be a boolean.");
    props.on = record.on;
  }
  if (record.shadows !== undefined) {
    if (typeof record.shadows !== "boolean") throw new RepError("INVALID_PARAMS", "shadows must be a boolean.");
    props.shadows = record.shadows;
  }
  for (const key of ["turn", "elevation", "intensity"] as const) {
    if (record[key] !== undefined) props[key] = readFiniteNumber(record[key], key);
  }
  for (const key of ["color", "ambient"] as const) {
    if (record[key] !== undefined) props[key] = readHexColor(record[key], key);
  }
  return props;
}

export function parseRoomSetGlobalLightParams(value: unknown): RepRoomSetGlobalLightParams {
  const record = requireRecord(value, "room.setGlobalLight");
  rejectUnknownKeys(record, new Set(["props", "seconds"]), "room.setGlobalLight");
  return {
    props: readGlobalLightProps(record.props),
    ...(record.seconds !== undefined ? { seconds: readFiniteNumber(record.seconds, "seconds") } : {}),
  };
}

export function parseRoomResetLightsParams(value: unknown): RepRoomResetLightsParams {
  const record = value === undefined ? {} : requireRecord(value, "room.resetLights");
  rejectUnknownKeys(record, new Set(["seconds"]), "room.resetLights");
  return record.seconds !== undefined ? { seconds: readFiniteNumber(record.seconds, "seconds") } : {};
}

function readBotOptions(value: unknown): RepAddBotOptions {
  const record = requireRecord(value, "bot options");
  rejectUnknownKeys(record, new Set(["position", "level", "brain"]), "bot options");
  const options: RepAddBotOptions = {};
  if (record.position !== undefined) {
    if (!["auto", "GK", "DM", "AM", "ST"].includes(record.position as string)) {
      throw new RepError("INVALID_PARAMS", "position must be auto, GK, DM, AM or ST.");
    }
    options.position = record.position as RepAddBotOptions["position"];
  }
  if (record.level !== undefined) {
    if (![1, 2, 3, 4, 5].includes(record.level as number)) {
      throw new RepError("INVALID_PARAMS", "level must be between 1 and 5.");
    }
    options.level = record.level as RepAddBotOptions["level"];
  }
  if (record.brain !== undefined) {
    if (!["smart", "light", "press"].includes(record.brain as string)) {
      throw new RepError("INVALID_PARAMS", "brain must be smart, light or press.");
    }
    options.brain = record.brain as RepAddBotOptions["brain"];
  }
  return options;
}

export function parseRoomAddBotParams(value: unknown): RepRoomAddBotParams {
  const record = requireRecord(value, "room.addBot");
  rejectUnknownKeys(record, new Set(["team", "options"]), "room.addBot");
  if (record.team !== "red" && record.team !== "blue") {
    throw new RepError("INVALID_PARAMS", "team must be red or blue.");
  }
  return {
    team: record.team,
    ...(record.options !== undefined ? { options: readBotOptions(record.options) } : {}),
  };
}

function readBotHints(value: unknown): RepBotHints {
  const record = requireRecord(value, "bot hints");
  rejectUnknownKeys(record, new Set(["offside", "outOfPlay"]), "bot hints");
  const hints: RepBotHints = {};
  if (record.offside !== undefined) {
    const offside = readInteger(record.offside, "offside", 0, 24);
    hints.offside = offside;
  }
  if (record.outOfPlay !== undefined) {
    if (typeof record.outOfPlay !== "boolean") {
      throw new RepError("INVALID_PARAMS", "outOfPlay must be a boolean.");
    }
    hints.outOfPlay = record.outOfPlay;
  }
  return hints;
}

export function parseRoomSetBotTargetParams(value: unknown, method: string): RepRoomSetBotTargetParams {
  const record = requireRecord(value, method);
  rejectUnknownKeys(record, new Set(["playerId", "point"]), method);
  return {
    playerId: readPlayerId(record.playerId),
    point: record.point === null ? null : readVec2Point(record.point, "point"),
  };
}

export function parseRoomSetBotHintsParams(value: unknown): RepRoomSetBotHintsParams {
  const record = requireRecord(value, "room.setBotHints");
  rejectUnknownKeys(record, new Set(["hints"]), "room.setBotHints");
  return { hints: record.hints === null ? null : readBotHints(record.hints) };
}

export function parseRoomIsInAreaParams(value: unknown): RepRoomIsInAreaParams {
  const record = requireRecord(value, "room.isInArea");
  rejectUnknownKeys(record, new Set(["area", "point"]), "room.isInArea");
  const area = record.area;
  if (typeof area !== "string" && !(typeof area === "number" && Number.isInteger(area) && area >= 0)) {
    throw new RepError("INVALID_PARAMS", "area must be a name or index.");
  }
  return { area, point: readVec2Point(record.point, "point") };
}

export function parseRoomGetPlayerEffectsParams(value: unknown): RepRoomGetPlayerEffectsParams {
  const record = requireRecord(value, "room.getPlayerEffects");
  rejectUnknownKeys(record, new Set(["playerId"]), "room.getPlayerEffects");
  return { playerId: readPlayerId(record.playerId) };
}

export function parseRoomSetMapScriptsParams(value: unknown): RepRoomSetMapScriptsParams {
  const record = requireRecord(value, "room.setMapScripts");
  rejectUnknownKeys(record, new Set(["enabled"]), "room.setMapScripts");
  if (typeof record.enabled !== "boolean") {
    throw new RepError("INVALID_PARAMS", "enabled must be a boolean.");
  }
  return { enabled: record.enabled };
}

export function parseRoomSaveReplayParams(value: unknown): RepRoomSaveReplayParams {
  const record = requireRecord(value, "room.saveReplay");
  rejectUnknownKeys(record, new Set(["name", "bytes"]), "room.saveReplay");
  const name = record.name;
  if (
    typeof name !== "string" ||
    name.length === 0 ||
    name.length > 128 ||
    name.includes("\u0000") ||
    name.includes("/") ||
    name.includes("\\")
  ) {
    throw new RepError("INVALID_PARAMS", "name must be a plain file name (max 128 characters).");
  }
  const bytes = record.bytes;
  if (!(bytes instanceof Uint8Array)) {
    throw new RepError("INVALID_PARAMS", "bytes must be transferred as binary data.");
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_REPLAY_BYTES) {
    throw new RepError("INVALID_PARAMS", "bytes must contain 1 byte to 16 MB.");
  }
  return { name, bytes };
}

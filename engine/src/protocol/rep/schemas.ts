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
  type RepRoomPauseParams,
  type RepRoomPlayerParams,
  type RepRoomScoreLimitParams,
  type RepRoomSetPlayerAdminParams,
  type RepRoomSetPlayerTeamParams,
  type RepRoomTimeLimitParams,
} from "./messages.js";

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

const ROOM_CREATE_KEYS = new Set(["roomName", "maxPlayers", "password", "public"]);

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
  if (typeof roomName !== "string" || roomName.trim().length === 0 || roomName.length > 32) {
    throw new RepError("INVALID_PARAMS", "roomName must be a non-empty string (max 32 characters).");
  }

  const maxPlayers = value.maxPlayers;
  if (
    maxPlayers !== undefined &&
    (typeof maxPlayers !== "number" || !Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 64)
  ) {
    throw new RepError("INVALID_PARAMS", "maxPlayers must be an integer between 2 and 64.");
  }

  const password = value.password;
  if (password !== undefined && (typeof password !== "string" || password.length > 32)) {
    throw new RepError("INVALID_PARAMS", "password must be a string of at most 32 characters.");
  }

  const isPublic = value.public;
  if (isPublic !== undefined && typeof isPublic !== "boolean") {
    throw new RepError("INVALID_PARAMS", "public must be a boolean.");
  }

  return {
    roomName: roomName.trim(),
    ...(maxPlayers !== undefined ? { maxPlayers } : {}),
    ...(password !== undefined ? { password } : {}),
    ...(isPublic !== undefined ? { public: isPublic } : {}),
  };
}

const MAX_PLAYER_ID_LENGTH = 128;
const MAX_MESSAGE_LENGTH = 1_000;
const MAX_REASON_LENGTH = 100;
const MAX_COLOR_LENGTH = 32;
const MAX_PAUSE_BY_LENGTH = 20;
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
  const team = record.team;
  if (typeof team !== "string" || !PLAYER_TEAMS.has(team as RepPlayerTeam)) {
    throw new RepError("INVALID_PARAMS", "team must be red, blue or spec.");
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
  rejectUnknownKeys(record, new Set(["paused", "by"]), "room.pauseGame");
  const paused = record.paused;
  if (paused !== undefined && typeof paused !== "boolean") {
    throw new RepError("INVALID_PARAMS", "paused must be a boolean.");
  }
  const by = record.by;
  if (
    by !== undefined &&
    (typeof by !== "string" || by.length === 0 || by.length > MAX_PAUSE_BY_LENGTH || by.includes("\u0000"))
  ) {
    throw new RepError(
      "INVALID_PARAMS",
      `by must be a non-empty string without NUL characters (max ${MAX_PAUSE_BY_LENGTH} characters).`,
    );
  }
  return {
    ...(paused !== undefined ? { paused } : {}),
    ...(by !== undefined ? { by } : {}),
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

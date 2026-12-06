import { RepError, type RepErrorCode } from "./errors.js";
import {
  REP_PROTOCOL,
  REP_VERSION,
  type RepAuthRequest,
  type RepClientIncomingMessage,
  type RepErrorPayload,
  type RepIncomingMessage,
  type RepMessage,
  type RepRequest,
  type RepRoomCreateParams,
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

export const REP_PROTOCOL = "REP" as const;
export const REP_VERSION = 1 as const;

export type RepProtocolVersion = typeof REP_VERSION;

export interface RepErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface RepRequest {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "REQUEST";
  id: string;
  method: string;
  params?: unknown;
}

export interface RepResponse {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "RESPONSE";
  id: string;
  ok: boolean;
  result?: unknown;
  error?: RepErrorPayload;
}

export interface RepRoomCreateParams {
  roomName: string;
  maxPlayers?: number;
  password?: string;
  public?: boolean;
}

export type RepPlayerTeam = "red" | "blue" | "spec";

export type RepAnnouncementType = "info" | "success" | "warning" | "error";

export interface RepAnnouncementOptions {
  color?: string;
  bold?: boolean;
  type?: RepAnnouncementType;
  line?: boolean;
}

export interface RepRoomAnnouncementParams {
  message: string;
  targetId?: string | null;
  options?: RepAnnouncementOptions;
}

export interface RepRoomChatParams {
  message: string;
  targetId?: string | null;
}

export interface RepRoomSetPlayerTeamParams {
  playerId: string;
  team: RepPlayerTeam;
}

export interface RepRoomSetPlayerAdminParams {
  playerId: string;
  admin: boolean;
}

export interface RepRoomKickPlayerParams {
  playerId: string;
  reason?: string;
  ban?: boolean;
}

export interface RepRoomPlayerParams {
  playerId: string;
}

export interface RepRoomPauseParams {
  paused?: boolean;
  by?: string;
}

export interface RepRoomTimeLimitParams {
  minutes: number;
}

export interface RepRoomScoreLimitParams {
  goals: number;
}

/** The host queues actions for the next tick; `queued` is not an applied confirmation. */
export interface RepRoomActionResult {
  queued: boolean;
}

export interface RepEvent {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "EVENT";
  sequence: number;
  timestamp: number;
  event: string;
  data: unknown;
}

/**
 * Handshake message. The token is only ever sent in this first message and is
 * never included in later application messages or logs.
 */
export interface RepAuthRequest {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "AUTH";
  token: string;
}

export interface RepAuthResult {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "AUTH_RESULT";
  ok: boolean;
  error?: RepErrorPayload;
}

export type RepIncomingMessage = RepAuthRequest | RepRequest;
export type RepClientIncomingMessage = RepAuthResult | RepResponse | RepEvent;

export type RepMessage = RepIncomingMessage | RepClientIncomingMessage;

export function createRepResponse(id: string, result: unknown): RepResponse {
  return {
    protocol: REP_PROTOCOL,
    version: REP_VERSION,
    type: "RESPONSE",
    id,
    ok: true,
    ...(result !== undefined ? { result } : {}),
  };
}

export function createRepErrorResponse(id: string, error: RepErrorPayload): RepResponse {
  return {
    protocol: REP_PROTOCOL,
    version: REP_VERSION,
    type: "RESPONSE",
    id,
    ok: false,
    error,
  };
}

export function createRepAuthResult(ok: boolean, error?: RepErrorPayload): RepAuthResult {
  return {
    protocol: REP_PROTOCOL,
    version: REP_VERSION,
    type: "AUTH_RESULT",
    ok,
    ...(error ? { error } : {}),
  };
}

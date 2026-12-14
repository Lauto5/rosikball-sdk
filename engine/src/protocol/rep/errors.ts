export type RepErrorCode =
  | "INVALID_MESSAGE"
  | "UNSUPPORTED_VERSION"
  | "UNAUTHORIZED"
  | "AUTH_REQUIRED"
  | "METHOD_NOT_FOUND"
  | "INVALID_PARAMS"
  | "ENGINE_NOT_READY"
  | "ROOM_NOT_FOUND"
  | "ROOM_ALREADY_EXISTS"
  | "ROOM_ACTION_REJECTED"
  | "PLAYER_NOT_FOUND"
  | "UNSUPPORTED_OPERATION"
  | "INTERNAL_ERROR"
  | "MESSAGE_TOO_LARGE"
  | "PAYLOAD_TOO_LARGE"
  | "INVALID_TRANSFER"
  | "TRANSFER_ABORTED"
  | "NOT_CONNECTED"
  | "CONNECTION_CLOSED"
  | "REQUEST_TIMEOUT"
  | "PROTOCOL_ERROR";

export interface RepErrorOptions {
  details?: unknown;
  cause?: unknown;
}

/**
 * A protocol-level error with a stable, public code. Internal details and
 * stacks are never serialized to clients; `details` must be explicitly safe.
 */
export class RepError extends Error {
  public readonly code: RepErrorCode;
  public readonly details?: unknown;

  public constructor(code: RepErrorCode, message: string, options: RepErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = new.target.name;
    this.code = code;
    if (options.details !== undefined) this.details = options.details;
  }

  public toPayload(): { code: string; message: string; details?: unknown } {
    return {
      code: this.code,
      message: this.message,
      ...(this.details !== undefined ? { details: this.details } : {}),
    };
  }
}

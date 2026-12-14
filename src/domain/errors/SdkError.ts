export type SdkErrorCode =
  | "ENGINE_STARTUP"
  | "ENGINE_CONNECTION"
  | "ENGINE_PROCESS"
  | "ENGINE_REQUEST"
  | "ROOM_CREATION"
  | "ROOM_CLOSED"
  | "ROOM_OPERATION"
  | "PLAYER_NOT_FOUND"
  | "UNSUPPORTED_OPERATION"
  | "INVALID_ROOM_CONFIG"
  | "SDK_STATE"
  | "HTTP_REQUEST";

export interface SdkErrorOptions {
  cause?: unknown;
}

export class RosikBallError extends Error {
  public readonly code: SdkErrorCode;

  public constructor(code: SdkErrorCode, message: string, options: SdkErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = new.target.name;
    this.code = code;
  }
}

export class EngineStartupError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("ENGINE_STARTUP", message, options);
  }
}

export class EngineConnectionError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("ENGINE_CONNECTION", message, options);
  }
}

export class EngineProcessError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("ENGINE_PROCESS", message, options);
  }
}

export class EngineRequestError extends RosikBallError {
  public readonly repCode: string | null;

  public constructor(message: string, options: SdkErrorOptions & { repCode?: string | null } = {}) {
    super("ENGINE_REQUEST", message, { cause: options.cause });
    this.repCode = options.repCode ?? null;
  }
}

export class RoomCreationError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("ROOM_CREATION", message, options);
  }
}

export class RoomClosedError extends RosikBallError {
  public constructor(message = "The room is closed.", options?: SdkErrorOptions) {
    super("ROOM_CLOSED", message, options);
  }
}

export class PlayerNotFoundError extends RosikBallError {
  public readonly playerId: string;

  public constructor(playerId: string, options?: SdkErrorOptions) {
    super("PLAYER_NOT_FOUND", `Player "${playerId}" is not in this room.`, options);
    this.playerId = playerId;
  }
}

export class RoomOperationError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("ROOM_OPERATION", message, options);
  }
}

export class UnsupportedOperationError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("UNSUPPORTED_OPERATION", message, options);
  }
}

export class InvalidRoomConfigError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("INVALID_ROOM_CONFIG", message, options);
  }
}

export class SdkStateError extends RosikBallError {
  public constructor(message: string, options?: SdkErrorOptions) {
    super("SDK_STATE", message, options);
  }
}

export interface RosikBallHttpErrorOptions extends SdkErrorOptions {
  url: string;
  status?: number | null;
  apiCode?: string | null;
}

export class RosikBallHttpError extends RosikBallError {
  public readonly url: string;
  public readonly status: number | null;
  public readonly apiCode: string | null;

  public constructor(message: string, options: RosikBallHttpErrorOptions) {
    super("HTTP_REQUEST", message, { cause: options.cause });
    this.url = options.url;
    this.status = options.status ?? null;
    this.apiCode = options.apiCode ?? null;
  }
}

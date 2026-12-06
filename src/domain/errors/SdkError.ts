export type SdkErrorCode =
  | "ENGINE_STARTUP"
  | "ENGINE_CONNECTION"
  | "ENGINE_PROCESS"
  | "ENGINE_REQUEST"
  | "ROOM_CREATION"
  | "ROOM_CLOSED"
  | "INVALID_ROOM_CONFIG"
  | "SDK_STATE";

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

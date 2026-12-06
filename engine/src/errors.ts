export type EngineErrorCode =
  | "RUNTIME_INITIALIZATION"
  | "HOST_LOADING"
  | "CHROMIUM_RUNTIME"
  | "UNSUPPORTED_BROWSER_API"
  | "ROOM_CREATION"
  | "NETWORK_INITIALIZATION"
  | "RUNTIME_SHUTDOWN"
  | "REP_SERVER";

export class EngineError extends Error {
  public readonly code: EngineErrorCode;

  public constructor(code: EngineErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
    this.code = code;
  }
}

export class RuntimeInitializationError extends EngineError {
  public constructor(message: string, options?: { cause?: unknown }) {
    super("RUNTIME_INITIALIZATION", message, options);
  }
}

export class HostLoadingError extends EngineError {
  public constructor(message: string, options?: { cause?: unknown }) {
    super("HOST_LOADING", message, options);
  }
}

export class ChromiumRuntimeError extends EngineError {
  public constructor(message: string, options?: { cause?: unknown }) {
    super("CHROMIUM_RUNTIME", message, options);
  }
}

export class UnsupportedBrowserAPIError extends EngineError {
  public constructor(api: string) {
    super(
      "UNSUPPORTED_BROWSER_API",
      `The official host requires the browser API "${api}", which the Node.js runtime does not provide.`,
    );
  }
}

export class RoomCreationError extends EngineError {
  public constructor(message: string, options?: { cause?: unknown }) {
    super("ROOM_CREATION", message, options);
  }
}

export class NetworkInitializationError extends EngineError {
  public constructor(message: string, options?: { cause?: unknown }) {
    super("NETWORK_INITIALIZATION", message, options);
  }
}

export class RuntimeShutdownError extends EngineError {
  public constructor(message: string, options?: { cause?: unknown }) {
    super("RUNTIME_SHUTDOWN", message, options);
  }
}

export class RepServerError extends EngineError {
  public constructor(message: string, options?: { cause?: unknown }) {
    super("REP_SERVER", message, options);
  }
}

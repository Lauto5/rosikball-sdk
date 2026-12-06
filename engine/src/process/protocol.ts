export const ENGINE_BOOTSTRAP_MESSAGE = "rosikball-engine/bootstrap";
export const ENGINE_ERROR_MESSAGE = "rosikball-engine/error";
export const ENGINE_SHUTDOWN_MESSAGE = "rosikball-engine/shutdown";
export const ENGINE_PROTOCOL_VERSION = 1 as const;

export interface EngineBootstrapInfo {
  host: "127.0.0.1";
  port: number;
  token: string;
  protocolVersion: typeof ENGINE_PROTOCOL_VERSION;
}

export interface EngineBootstrapMessage extends EngineBootstrapInfo {
  type: typeof ENGINE_BOOTSTRAP_MESSAGE;
}

export interface EngineErrorMessage {
  type: typeof ENGINE_ERROR_MESSAGE;
  message: string;
}

export interface EngineShutdownMessage {
  type: typeof ENGINE_SHUTDOWN_MESSAGE;
}

export type EngineParentMessage = EngineShutdownMessage;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function createEngineBootstrapMessage(info: EngineBootstrapInfo): EngineBootstrapMessage {
  return { type: ENGINE_BOOTSTRAP_MESSAGE, ...info };
}

export function parseEngineBootstrapMessage(value: unknown): EngineBootstrapInfo | null {
  if (!isRecord(value) || value.type !== ENGINE_BOOTSTRAP_MESSAGE) return null;
  if (value.host !== "127.0.0.1") return null;
  if (value.protocolVersion !== ENGINE_PROTOCOL_VERSION) return null;
  if (typeof value.port !== "number" || !Number.isInteger(value.port) || value.port < 1 || value.port > 65535) {
    return null;
  }
  if (typeof value.token !== "string" || value.token.length < 16 || value.token.length > 512) return null;
  return {
    host: "127.0.0.1",
    port: value.port,
    token: value.token,
    protocolVersion: ENGINE_PROTOCOL_VERSION,
  };
}

export function parseEngineErrorMessage(value: unknown): string | null {
  if (!isRecord(value) || value.type !== ENGINE_ERROR_MESSAGE) return null;
  return typeof value.message === "string" && value.message.length > 0 && value.message.length <= 2_000
    ? value.message
    : null;
}

export function isEngineShutdownMessage(value: unknown): value is EngineShutdownMessage {
  return isRecord(value) && value.type === ENGINE_SHUTDOWN_MESSAGE;
}

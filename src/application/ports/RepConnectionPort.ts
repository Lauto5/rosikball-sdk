import type { EngineBootstrapInfo } from "./EngineBootstrapInfo.js";

export interface RepConnectionPort {
  connect(info: EngineBootstrapInfo): Promise<void>;
  request<T = unknown>(method: string, params?: unknown): Promise<T>;
  requestBinary(method: string, params?: unknown): Promise<Uint8Array>;
  requestWithBytes<T = unknown>(
    method: string,
    params: unknown,
    bytes: Uint8Array,
  ): Promise<T>;
  on(event: string, listener: (data: unknown) => void): () => void;
  onDisconnect(listener: (error: Error) => void): () => void;
  disconnect(): Promise<void>;
}

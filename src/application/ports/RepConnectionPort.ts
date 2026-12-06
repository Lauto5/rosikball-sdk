import type { EngineBootstrapInfo } from "@rosikball/engine/process";

export interface RepConnectionPort {
  connect(info: EngineBootstrapInfo): Promise<void>;
  request<T = unknown>(method: string, params?: unknown): Promise<T>;
  on(event: string, listener: (data: unknown) => void): () => void;
  onDisconnect(listener: (error: Error) => void): () => void;
  disconnect(): Promise<void>;
}

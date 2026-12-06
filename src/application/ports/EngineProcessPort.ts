import type { EngineBootstrapInfo } from "@rosikball/engine/process";

export interface EngineExitInfo {
  code: number | null;
  signal: NodeJS.Signals | null;
}

export interface EngineProcessPort {
  start(): Promise<EngineBootstrapInfo>;
  stop(): Promise<void>;
  onExit(listener: (info: EngineExitInfo) => void): () => void;
}

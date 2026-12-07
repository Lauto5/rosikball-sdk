import type { EngineBootstrapInfo } from "./EngineBootstrapInfo.js";

export interface EngineExitInfo {
  code: number | null;
  signal: NodeJS.Signals | null;
}

export interface EngineProcessPort {
  start(): Promise<EngineBootstrapInfo>;
  stop(): Promise<void>;
  onExit(listener: (info: EngineExitInfo) => void): () => void;
}

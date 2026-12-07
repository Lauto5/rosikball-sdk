/**
 * Transport information published by the engine bootstrap. This is an SDK-owned
 * contract so the application layer does not depend on the Engine package.
 */
export interface EngineBootstrapInfo {
  host: string;
  port: number;
  token: string;
  protocolVersion: 1;
}

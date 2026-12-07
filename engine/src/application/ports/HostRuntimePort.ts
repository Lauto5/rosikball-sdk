import type {
  FailureDetectionCapability,
  RuntimeHealth,
  RuntimeType,
  RoomConfig,
} from "./contracts.js";
import type { HostRoomPort } from "./HostRoomPort.js";

export type RuntimeFailureListener = (error: Error) => void;

/**
 * Execution environment for the official RosikBall host. It owns the runtime
 * resources and can create multiple rooms over its lifetime.
 */
export interface HostRuntimePort {
  readonly type: RuntimeType;

  /**
   * Guarantee level of the onFailure() channel. Consumers must check this
   * capability instead of assuming every runtime detects fatal failures.
   */
  readonly failureDetection: FailureDetectionCapability;

  start(): Promise<void>;

  createRoom(config: RoomConfig): Promise<HostRoomPort>;

  getHealth(): Promise<RuntimeHealth>;

  /** Closes any active room and releases the runtime resources. */
  stop(): Promise<void>;

  /** Subscribes to fatal runtime failures; returns an unsubscribe function. */
  onFailure(listener: RuntimeFailureListener): () => void;
}

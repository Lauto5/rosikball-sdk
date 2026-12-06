export { RosikBall, Room } from "./sdk/index.js";
export type { RosikBallOptions } from "./sdk/index.js";
export type {
  Player,
  RoomConfig,
  RoomEvents,
  RoomInfo,
  PlayerLeaveEvent,
  GameStartEvent,
  GameStopEvent,
  SdkLogLevel,
  SdkState,
} from "./domain/entities/index.js";
export {
  RosikBallError,
  EngineStartupError,
  EngineConnectionError,
  EngineProcessError,
  EngineRequestError,
  RoomCreationError,
  RoomClosedError,
  InvalidRoomConfigError,
  SdkStateError,
} from "./domain/errors/SdkError.js";
export type { SdkErrorCode, SdkErrorOptions } from "./domain/errors/SdkError.js";

export const SDK_NAME = "rosikball-sdk";

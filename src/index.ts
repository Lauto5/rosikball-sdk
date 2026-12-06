export { RosikBall, Room } from "./sdk/index.js";
export type { RosikBallOptions } from "./sdk/index.js";
export type {
  AnnouncementOptions,
  AnnouncementType,
  Player,
  PlayerTeam,
  RoomConfig,
  RoomEvents,
  RoomInfo,
  PlayerLeaveEvent,
  PlayerTeamChangeEvent,
  PlayerAdminChangeEvent,
  GameStartEvent,
  GameStopEvent,
  GamePauseEvent,
  GameUnpauseEvent,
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
  PlayerNotFoundError,
  RoomOperationError,
  UnsupportedOperationError,
  InvalidRoomConfigError,
  SdkStateError,
} from "./domain/errors/SdkError.js";
export type { SdkErrorCode, SdkErrorOptions } from "./domain/errors/SdkError.js";

export const SDK_NAME = "rosikball-sdk";

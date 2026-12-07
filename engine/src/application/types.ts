import type { EngineState } from "../Engine.js";
import type {
  RuntimeHealth,
  RuntimeType,
} from "./ports/contracts.js";
import type {
  RepRoomAnnouncementParams,
  RepRoomActionResult,
  RepRoomChatParams,
  RepRoomCreateParams,
  RepRoomKickPlayerParams,
  RepRoomPauseParams,
  RepRoomPlayerParams,
  RepRoomScoreLimitParams,
  RepRoomSetPlayerAdminParams,
  RepRoomSetPlayerTeamParams,
  RepRoomTimeLimitParams,
} from "../protocol/rep/messages.js";
import type { PlayerSnapshot, RoomInfo } from "../room/snapshots.js";

export interface EngineStatus {
  state: EngineState;
  roomCreated: boolean;
  connected: boolean;
  runtime: RuntimeType;
  runtimeHealth: RuntimeHealth;
}

export interface CloseRoomResult {
  closed: boolean;
}

/**
 * Port consumed by the REP use cases. It keeps protocol handling independent
 * from the concrete Engine and room implementations.
 */
export interface RepEngineOperations {
  getStatus(): EngineStatus;
  /** Returns null when there is no active room. */
  getRoomInfo(): RoomInfo | null;
  /** Returns null when there is no active room. */
  getPlayers(): PlayerSnapshot[] | null;
  createRoom(config: RepRoomCreateParams): Promise<void>;
  closeRoom(): Promise<void>;
  sendAnnouncement(params: RepRoomAnnouncementParams): Promise<RepRoomActionResult>;
  sendChat(params: RepRoomChatParams): Promise<RepRoomActionResult>;
  setPlayerTeam(params: RepRoomSetPlayerTeamParams): Promise<RepRoomActionResult>;
  setPlayerAdmin(params: RepRoomSetPlayerAdminParams): Promise<RepRoomActionResult>;
  kickPlayer(params: RepRoomKickPlayerParams): Promise<RepRoomActionResult>;
  clearBan(params: RepRoomPlayerParams): Promise<RepRoomActionResult>;
  startGame(): Promise<RepRoomActionResult>;
  stopGame(): Promise<RepRoomActionResult>;
  pauseGame(params: RepRoomPauseParams): Promise<RepRoomActionResult>;
  setTimeLimit(params: RepRoomTimeLimitParams): Promise<RepRoomActionResult>;
  setScoreLimit(params: RepRoomScoreLimitParams): Promise<RepRoomActionResult>;
}

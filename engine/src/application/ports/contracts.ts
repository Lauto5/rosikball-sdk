export type RuntimeType = "chromium" | "node";

export type RuntimeStatus = "STOPPED" | "STARTING" | "READY" | "FAILED";

/**
 * How much fatal-failure detection a runtime can guarantee to consumers.
 * "guaranteed" means fatal failures are always reported through onFailure();
 * "unsupported" means the runtime cannot reliably detect them.
 */
export type FailureDetectionCapability = "guaranteed" | "unsupported";

export interface RuntimeHealth {
  runtime: RuntimeType;
  status: RuntimeStatus;
  healthy: boolean;
  failureDetection: FailureDetectionCapability;
  message?: string;
}

export interface RoomConfig {
  roomName?: string;
  password?: string;
  maxPlayers?: number;
  public?: boolean;
  field?: string;
  map?: unknown;
  noPlayer?: boolean;
  ranked?: unknown;
  [key: string]: unknown;
}

export type RoomTeam = "red" | "blue" | "spec";

export interface RoomAnnouncementOptions {
  color?: string;
  bold?: boolean;
  type?: "info" | "success" | "warning" | "error";
  line?: boolean;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: string;
  admin: boolean;
  owner: boolean;
  bot: boolean;
  verified: boolean;
}

export interface RoomInfoSnapshot {
  roomCode: string;
  roomLink: string | null;
  gameRunning: boolean;
  playerCount: number;
}

export type RoomEventName =
  | "room.playerJoin"
  | "room.playerLeave"
  | "room.playerTeamChange"
  | "room.playerAdminChange"
  | "room.gameStart"
  | "room.gameStop"
  | "room.gamePause"
  | "room.gameUnpause";

export interface RoomEventData {
  "room.playerJoin": PlayerSnapshot;
  "room.playerLeave": { player: PlayerSnapshot; reason?: string };
  "room.playerTeamChange": {
    player: PlayerSnapshot;
    byPlayer: PlayerSnapshot | null;
  };
  "room.playerAdminChange": {
    player: PlayerSnapshot;
    byPlayer: PlayerSnapshot | null;
  };
  "room.gameStart": { player: PlayerSnapshot | null };
  "room.gameStop": { player: PlayerSnapshot | null };
  "room.gamePause": { player: PlayerSnapshot | null };
  "room.gameUnpause": { player: PlayerSnapshot | null };
}

export type HostEvent = {
  [K in RoomEventName]: { event: K; data: RoomEventData[K] };
}[RoomEventName];

export type HostRoomAction =
  | {
      type: "sendAnnouncement";
      message: string;
      targetId?: string | null;
      options?: RoomAnnouncementOptions;
    }
  | { type: "sendChat"; message: string; targetId?: string | null }
  | { type: "setPlayerTeam"; playerId: string; team: RoomTeam }
  | { type: "setPlayerAdmin"; playerId: string; admin?: boolean }
  | {
      type: "kickPlayer";
      playerId: string;
      reason?: string;
      ban?: boolean;
    }
  | { type: "clearBan"; playerId: string }
  | { type: "startGame" }
  | { type: "stopGame" }
  | { type: "pauseGame"; paused?: boolean; by?: string | null }
  | { type: "setTimeLimit"; minutes: number }
  | { type: "setScoreLimit"; goals: number };

export interface HostActionResult {
  queued: boolean;
}

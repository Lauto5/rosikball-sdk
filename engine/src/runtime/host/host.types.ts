export interface RosikPlayer {
  id: string;
  name: string;
  team: "red" | "blue" | "spec" | string;
  avatar?: string;
  admin?: boolean;
  owner?: boolean;
  bot?: boolean;
  verified?: boolean;
  [key: string]: unknown;
}

export interface RosikRoomConfiguration {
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

export type RosikTeam = "red" | "blue" | "spec";

export interface RosikAnnouncementOptions {
  color?: string;
  bold?: boolean;
  type?: "info" | "success" | "warning" | "error";
  line?: boolean;
}

export interface RosikRoom {
  getRoomLink(): string | null;
  getRoomCode(): string;
  isGameRunning(): boolean;
  getPlayerList(): RosikPlayer[];
  startGame?(): boolean;
  stopGame?(): boolean;
  pauseGame?(on?: boolean, by?: string | null): boolean;
  setPlayerTeam?(playerId: string, team: RosikTeam): boolean;
  setPlayerAdmin?(playerId: string, on?: boolean): boolean;
  kickPlayer?(playerId: string, reason?: string, ban?: boolean): boolean;
  clearBan?(playerId: string): boolean;
  sendAnnouncement?(
    text: string,
    targetId?: string | null,
    options?: RosikAnnouncementOptions,
  ): boolean;
  sendChat?(text: string, targetId?: string | null): boolean;
  setTimeLimit?(minutes: number): boolean;
  setScoreLimit?(goals: number): boolean;
  /** Official event callback properties invoked by the room's _emit method. */
  onPlayerJoin?: (player: RosikPlayer) => void;
  onPlayerLeave?: (player: RosikPlayer, reason?: string) => void;
  onPlayerTeamChange?: (player: RosikPlayer, byPlayer?: RosikPlayer | null) => void;
  onPlayerAdminChange?: (player: RosikPlayer, byPlayer?: RosikPlayer | null) => void;
  onGameStart?: (byPlayer?: RosikPlayer | null) => void;
  onGameStop?: (byPlayer?: RosikPlayer | null) => void;
  onGamePause?: (byPlayer?: RosikPlayer | null) => void;
  onGameUnpause?: (byPlayer?: RosikPlayer | null) => void;
  /** Official internal close hook used by game-root; not part of the scripting API. */
  _close?(): void;
}

export interface RosikHostApi {
  create(configuration: RosikRoomConfiguration): RosikRoom;
  current?: unknown;
  events?: unknown;
  ranked?: unknown;
  hostScript?: unknown;
}

export interface RosikBallHost {
  readonly api: RosikHostApi;
  createRoom(configuration: RosikRoomConfiguration): Promise<RosikRoom>;
  destroy(): Promise<void>;
}

export interface HostLoaderOptions {
  origin?: string;
  cacheDirectory?: string;
  search?: string;
  /** Maximum time to wait for `window.RosikRoom` to appear. */
  readyTimeoutMs?: number;
  /** Polling interval while waiting for the host. */
  readyPollMs?: number;
}

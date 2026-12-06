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

export interface RosikRoom {
  getRoomLink(): string | null;
  getRoomCode(): string;
  isGameRunning(): boolean;
  getPlayerList(): RosikPlayer[];
  startGame?(): boolean;
  stopGame?(): boolean;
  /** Official event callback properties invoked by the room's _emit method. */
  onPlayerJoin?: (player: RosikPlayer) => void;
  onPlayerLeave?: (player: RosikPlayer, reason?: string) => void;
  onGameStart?: (byPlayer?: RosikPlayer | null) => void;
  onGameStop?: (byPlayer?: RosikPlayer | null) => void;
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

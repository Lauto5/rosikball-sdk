import type {
  RoomAnnouncementOptions,
  RoomConfig,
  RoomTeam,
} from "../../application/ports/contracts.js";

export type RosikRoomConfiguration = RoomConfig;

export type RosikTeam = RoomTeam;

export type RosikAnnouncementOptions = RoomAnnouncementOptions;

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

export interface RosikRoom {
  getRoomLink(): string | null;
  getRoomCode(): string;
  isGameRunning(): boolean;
  getPlayerList(): RosikPlayer[];
  onRoomLink?(link: string, code: string): void;
  onPlayerJoin?(player: RosikPlayer): void;
  onPlayerLeave?(player: RosikPlayer, reason?: string): void;
  onPlayerKicked?(
    player: RosikPlayer,
    reason?: string,
    ban?: boolean,
    byPlayer?: RosikPlayer | null,
  ): void;
  onPlayerChat?(
    player: RosikPlayer,
    text: string,
    context?: { scope?: string; to?: RosikPlayer | null },
  ): boolean | void;
  onPlayerTeamChange?(player: RosikPlayer, byPlayer?: RosikPlayer | null): void;
  onPlayerAdminChange?(player: RosikPlayer, byPlayer?: RosikPlayer | null): void;
  onPlayerAfkChange?(player: RosikPlayer, afk?: boolean, by?: string): void;
  onTeamsLockChange?(locked?: boolean, byPlayer?: RosikPlayer | null): void;
  onLeagueChange?(on?: boolean, byPlayer?: RosikPlayer | null): void;
  onLeagueMatchStart?(code: string): void;
  onMatchPublished?(code: string, report?: unknown): void;
  onGameStart?(byPlayer?: RosikPlayer | null): void;
  onGameStop?(byPlayer?: RosikPlayer | null): void;
  onGamePause?(byPlayer?: RosikPlayer | null): void;
  onGameUnpause?(byPlayer?: RosikPlayer | null): void;
  onStadiumChange?(name: string, byPlayer?: RosikPlayer | null): void;
  onKickRateLimitSet?(
    min?: number,
    rate?: number,
    burst?: number,
    byPlayer?: RosikPlayer | null,
  ): void;
  onTeamGoal?(
    team?: string,
    scorer?: RosikPlayer | null,
    assist?: RosikPlayer | null,
    ownGoal?: boolean,
    where?: unknown,
  ): void;
  onPlayerBallKick?(player: RosikPlayer, ball?: unknown): void;
  onPlayerBallTouch?(player: RosikPlayer, ball?: unknown): void;
  onTeamVictory?(result?: { winner?: string; red?: number; blue?: number }): void;
  onPositionsReset?(): void;
  onGameTick?(tick?: number): void;
  onPlayerEnergyPad?(player: RosikPlayer, info?: unknown): void;
  onTimer?(id?: unknown): void;
  onBallArea?(ball?: unknown, area?: unknown, inside?: boolean, at?: unknown): void;
  onPlayerArea?(
    player: RosikPlayer,
    area?: unknown,
    inside?: boolean,
    at?: unknown,
  ): void;
  onPlayerButton?(
    player: RosikPlayer,
    button?: string,
    down?: boolean,
    held?: number,
  ): void;
  onPlayerInput?(player: RosikPlayer, prevInput?: unknown): void;
  onPlayerActivity?(player: RosikPlayer): void;
  onPlayerContact?(
    a: RosikPlayer,
    b: RosikPlayer,
    info?: { speed?: number },
  ): void;
  onPlayerSuspensionEnd?(player: RosikPlayer, back?: boolean): void;
  onPlayerWallJump?(player: RosikPlayer): void;
  startGame?(): boolean | Promise<boolean>;
  stopGame?(): boolean | Promise<boolean>;
  pauseGame?(
    on?: boolean,
    by?: string | null,
    freeze?: Record<string, unknown>,
  ): boolean | Promise<boolean>;
  setPlayerTeam?(playerId: string, team: RosikTeam): boolean | Promise<boolean>;
  setPlayerAdmin?(playerId: string, on?: boolean): boolean | Promise<boolean>;
  kickPlayer?(
    playerId: string,
    reason?: string,
    ban?: boolean,
  ): boolean | Promise<boolean>;
  clearBan?(playerId: string): boolean | Promise<boolean>;
  clearBans?(): boolean | Promise<boolean>;
  reorderPlayers?(ids: string[], moveToTop?: boolean): boolean | Promise<boolean>;
  mutePlayer?(playerId: string, minutes?: number | null): boolean | Promise<boolean>;
  unmutePlayer?(playerId: string): boolean | Promise<boolean>;
  setPlayerAfk?(playerId: string, afk: boolean): boolean | Promise<boolean>;
  setTeamCaptain?(team: string, playerId: string | null): boolean | Promise<boolean>;
  setRoomAdmins?(accountIds: string[]): boolean | Promise<boolean>;
  setTeamsLock?(locked: boolean): boolean | Promise<boolean>;
  suspendPlayer?(playerId: string, seconds: number | null): boolean | Promise<boolean>;
  getSuspensions?(): unknown;
  setPlayerBadges?(playerId: string, badges: unknown): boolean | Promise<boolean>;
  setAfkSeconds?(seconds: number | null): boolean | Promise<boolean>;
  getAfkSeconds?(): unknown;
  setPlayerAfkPaused?(playerId: string, paused: boolean): boolean | Promise<boolean>;
  getPlayerEnergy?(playerId: string): unknown;
  setPlayerEnergy?(playerId: string, points: number): boolean | Promise<boolean>;
  sendAnnouncement?(
    text: string,
    targetId?: string | null,
    options?: RosikAnnouncementOptions,
  ): boolean | Promise<boolean>;
  sendChat?(text: string, targetId?: string | null): boolean | Promise<boolean>;
  playSound?(
    name: string,
    target?: string | null,
    options?: Record<string, unknown>,
  ): boolean | Promise<boolean>;
  setTimeLimit?(minutes: number): boolean | Promise<boolean>;
  setScoreLimit?(goals: number): boolean | Promise<boolean>;
  setField?(field: string): boolean | Promise<boolean>;
  setMap?(map: unknown): boolean | Promise<boolean>;
  setCustomStadium?(text: string): boolean | Promise<boolean>;
  setDefaultStadium?(name: string): boolean | Promise<boolean>;
  setKickRateLimit?(min?: number, rate?: number, burst?: number): boolean | Promise<boolean>;
  getKickRateLimit?(): unknown;
  setRoomName?(name: string): boolean | Promise<boolean>;
  setPublic?(enabled: boolean): boolean | Promise<boolean>;
  setPassword?(password: string): boolean | Promise<boolean>;
  setMaxPlayers?(maxPlayers: number): boolean | Promise<boolean>;
  setDiscord?(link: string): boolean | Promise<boolean>;
  setPlatforms?(platforms: string): boolean | Promise<boolean>;
  setLeague?(enabled: boolean): boolean | Promise<boolean>;
  getPlayer?(playerId: string): unknown;
  getScores?(): unknown;
  getBallPosition?(ballId?: string | null): unknown;
  getTeamCaptain?(team: string): unknown;
  getMap?(): unknown;
  getScoreboard?(): unknown;
  getPlatforms?(): unknown;
  getLeague?(): unknown;
  getPlayerBadges?(playerId: string): unknown;
  reclaimKey?: string;
  /** Official event callback properties invoked by the room's _emit method. */
  onPlayerJoin?: (player: RosikPlayer) => void;
  onPlayerLeave?: (player: RosikPlayer, reason?: string) => void;
  onPlayerTeamChange?: (
    player: RosikPlayer,
    byPlayer?: RosikPlayer | null,
  ) => void;
  onPlayerAdminChange?: (
    player: RosikPlayer,
    byPlayer?: RosikPlayer | null,
  ) => void;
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
  readonly api?: RosikHostApi;
  createRoom(configuration: RosikRoomConfiguration): Promise<RosikRoom>;
  /** Optional async room teardown for hosts whose room internals run in another process. */
  closeRoom?(): Promise<void>;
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
  startRecording?(): boolean | Promise<boolean>;
  stopRecording?(): unknown;
  saveReplay?(bytes: Uint8Array, name: string): boolean | Promise<boolean>;
  setMapScripts?(enabled: boolean): boolean | Promise<boolean>;
  getMapScript?(): unknown;
}

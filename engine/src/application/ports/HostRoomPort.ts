import type {
  BallSnapshot,
  BotHints,
  GameTimerSnapshot,
  GlobalLightSnapshot,
  HudSnapshot,
  LightSnapshot,
  NamedPoint,
  PlayerEffect,
  MapScriptStatus,
  RecordingBytes,
  RoomArea,
  RoomBarrier,
  RoomMarker,
  HostActionResult,
  HostEvent,
  HostRoomAction,
  DiscSnapshot,
  EnergyRules,
  PlatformRule,
  PlayerBadge,
  PlayerLook,
  PlayerSnapshot,
  RoomGoal,
  RoomObjectDefinition,
  RoomZone,
  PlayerSuspensionEntry,
  RoomInfoSnapshot,
  RoomKickRateLimit,
  RoomMap,
  RoomScores,
  Vec2,
  Vec3,
} from "./contracts.js";

export type HostEventListener = (event: HostEvent) => void;

/**
 * A single room exposed by the official host. Implementations must only
 * surface normalized snapshots and events, never live host objects.
 */
export interface HostRoomPort {
  getInfo(): RoomInfoSnapshot;

  getPlayers(): PlayerSnapshot[];

  getPlayer(playerId: string): Promise<PlayerSnapshot | null>;

  getScores(): Promise<RoomScores | null>;

  getBallPosition(ballId?: string | null): Promise<Vec3 | null>;

  getTeamCaptain(team: "red" | "blue"): Promise<string | null>;

  getMap(): Promise<RoomMap | null>;

  getScoreboard(): Promise<unknown>;

  getPlatforms(): Promise<PlatformRule | null>;

  getLeague(): Promise<boolean | null>;

  getReclaimKey(): Promise<string | null>;

  /** Reads the badges currently assigned to a player, or null when unknown. */
  getPlayerBadges(playerId: string): Promise<PlayerBadge[] | null>;

  /** Active suspensions, or null when the host cannot report them. */
  getSuspensions(): Promise<PlayerSuspensionEntry[] | null>;

  /** The room's AFK threshold in seconds, or null when unavailable. */
  getAfkSeconds(): Promise<number | null>;

  /** A player's energy points, or null when energy is not enabled. */
  getPlayerEnergy(playerId: string): Promise<number | null>;

  /** The room's kick rate limit, or null when it uses the default. */
  getKickRateLimit(): Promise<RoomKickRateLimit | null>;

  getDiscCount(): Promise<number>;
  getDiscProperties(index: number): Promise<DiscSnapshot | null>;
  getBalls(): Promise<BallSnapshot[]>;
  getBallProperties(ballId?: string | null): Promise<BallSnapshot | null>;
  getPlayerDiscProperties(playerId: string): Promise<DiscSnapshot | null>;
  getGoals(): Promise<RoomGoal[]>;
  getZones(): Promise<RoomZone[]>;
  getObjects(): Promise<Record<string, RoomObjectDefinition>>;
  getPlayerLook(playerId: string): Promise<PlayerLook | null>;
  getTeamLook(team: "red" | "blue"): Promise<PlayerLook | null>;
  getThreeMen(): Promise<boolean | null>;
  getKickoffTouch(): Promise<number | null>;
  getNoWaller(): Promise<boolean | null>;
  getEnergyRules(): Promise<EnergyRules | false | null>;
  getTimers(): Promise<GameTimerSnapshot[]>;
  getHud(): Promise<HudSnapshot[]>;
  getAreas(): Promise<RoomArea[]>;
  getPoints(): Promise<NamedPoint[]>;
  isInArea(area: string | number, point: Vec2): Promise<boolean>;
  getBarriers(): Promise<RoomBarrier[]>;
  getMarkers(): Promise<RoomMarker[]>;
  getPlayerEffects(playerId: string): Promise<PlayerEffect[]>;
  getLights(): Promise<LightSnapshot[]>;
  getGlobalLight(): Promise<GlobalLightSnapshot | null>;
  getBotHints(): Promise<BotHints | null>;
  getMapScript(): Promise<MapScriptStatus | null>;
  stopRecording(): Promise<RecordingBytes>;

  executeAction(action: HostRoomAction): Promise<HostActionResult>;

  /** Subscribes to normalized room events; returns an unsubscribe function. */
  onEvent(listener: HostEventListener): () => void;

  /** Closes this room only. It must never destroy the owning runtime. */
  close(): Promise<void>;
}

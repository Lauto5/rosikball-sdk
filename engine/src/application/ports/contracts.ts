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

export type PlatformRule = "all" | "web" | "app";

export interface RoomConfig {
  roomName?: string;
  password?: string;
  maxPlayers?: number;
  public?: boolean;
  field?: string;
  map?: unknown;
  timeLimit?: number;
  scoreLimit?: number;
  teamsLock?: boolean;
  discord?: string;
  platforms?: PlatformRule;
  league?: boolean;
  admins?: string[];
  playerName?: string;
  noPlayer?: boolean;
  ranked?: unknown;
  [key: string]: unknown;
}

export type RoomTeam = "red" | "blue" | "spec";

/** Numeric team aliases accepted for legacy HaxBall compatibility. */
export type RoomTeamInput = RoomTeam | 0 | 1 | 2;

export interface RoomFreeze {
  seconds?: number;
  countdown?: boolean;
  banner?: string;
  sub?: string;
  color?: string;
}

export interface RoomKickRateLimit {
  min: number;
  rate: number;
  burst: number;
}

export interface RoomAnnouncementOptions {
  color?: string;
  bold?: boolean;
  type?: "info" | "success" | "warning" | "error";
  line?: boolean;
}

export type RoomSoundName = "whistle" | "whistle-long" | "whistle-double" | "horn";

/** `null` targets everyone; `red`/`blue` target a team; a string is a player id. */
export type RoomSoundTarget = "red" | "blue" | string | null;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface PlayerLook {
  pattern: string;
  color?: string | null;
  color2?: string | null;
  avatar?: string | null;
  avatarBorder?: string | null;
}

export interface CardLine {
  text: string;
  color?: string | null;
  bold?: boolean;
}

export interface BadgeIconPath {
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
}

export interface BadgeIcon {
  view?: [number, number, number, number];
  paths: Array<BadgeIconPath | string>;
}

export interface BadgeTime {
  seconds: number;
  mode?: "down" | "up";
}

export interface PlayerBadge {
  text?: string;
  icon?: BadgeIcon;
  time?: BadgeTime;
  color?: string;
  bold?: boolean;
  size?: number;
  title?: string;
}

export interface PlayerSuspension {
  team: "red" | "blue";
  seconds: number;
}

export interface PlayerSuspensionEntry {
  id: string;
  team: "red" | "blue";
  seconds: number;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: string;

  avatar: string | null;
  admin: boolean;
  bot: boolean;

  color: string | null;
  look: PlayerLook | null;
  card: CardLine[] | null;
  badges: PlayerBadge[] | null;

  suspended: PlayerSuspension | null;

  verified: boolean;
  /** Account id, null for guests. Sensitive identity: never log. */
  account: string | null;
  /** Browser key, null when unavailable. Sensitive: never log. */
  auth: string | null;
  /** Opaque connection id, never a network address. Sensitive: never log. */
  conn: string | null;

  input: number;
  country: string | null;
  platform: "web" | "app-android" | "app-ios" | null;

  afk: boolean;
  watchingAd: boolean;
  captain: "red" | "blue" | null;
  roomAdmin: boolean;

  position: Vec3 | null;

  botPos?: string;
  botLevel?: number;
  botBrain?: string;

  /**
   * @deprecated Legacy alias kept for backward compatibility. Use `roomAdmin`.
   * It mirrors `roomAdmin` on hosts that still expose `owner`.
   */
  owner: boolean;
}

export interface RoomInfoSnapshot {
  roomCode: string;
  roomLink: string | null;
  gameRunning: boolean;
  playerCount: number;
}

export interface DiscProperties {
  x?: number | null;
  y?: number | null;
  z?: number | null;
  xspeed?: number | null;
  yspeed?: number | null;
  zspeed?: number | null;
  radius?: number | null;
  bounce?: number | null;
  bCoeff?: number | null;
  mass?: number | null;
  invMass?: number | null;
  damping?: number | null;
  gravity?: number | null;
  xgravity?: number | null;
  zgravity?: number | null;
  cGroup?: number | null;
  cMask?: number | null;
  color?: number | string | null;
  hidden?: boolean | null;
}

export interface DiscSnapshot {
  x: number;
  y: number;
  z: number;
  xspeed: number;
  yspeed: number;
  zspeed: number;
  radius: number;
  [key: string]: unknown;
}

export interface RoomGoal {
  index: number;
  team: "red" | "blue";
  mapTeam?: "red" | "blue";
  a: Vec2;
  b: Vec2;
  middle: Vec2;
  normal: Vec2;
  width: number;
  height: number;
  depth: number;
  [key: string]: unknown;
}

export interface RoomZone {
  index: number;
  effect: string;
  team: "red" | "blue" | null;
  from?: unknown;
  x?: number;
  z?: number;
  bottom?: number;
  top?: number;
  [key: string]: unknown;
}

export type RoomObjectShape = "box" | "cylinder" | "sphere" | "ring" | "net";
export type RoomObjectStops = "all" | "ball" | "players" | "none";

export interface RoomObjectDefinition {
  shape: RoomObjectShape;
  at: [number, number];
  y?: number;
  w?: number;
  d?: number;
  h?: number;
  yaw?: number;
  tilt?: number;
  stops?: RoomObjectStops;
  bounce?: number;
  opacity?: number;
  color?: string;
  name?: string;
  light?: unknown;
  [key: string]: unknown;
}

export interface ScoreboardPips {
  count: number;
  max?: number;
  color?: string;
}

export interface ScoreboardEntry {
  text?: string;
  color?: string;
  faded?: boolean;
  pips?: ScoreboardPips;
  [key: string]: unknown;
}

export type ScoreboardInput = Array<string | ScoreboardEntry>;
export type MobileScoreboardInput = ScoreboardInput | "score" | null;

export interface ScoreboardPopupLine {
  text: string;
  color?: string;
  bold?: boolean;
}

export type ScoreboardPopupInput = Array<string | ScoreboardPopupLine>;

export interface RoomNotice {
  text: string;
  sub?: string;
  color?: string;
  seconds?: number;
}

export interface EnergyEffectMultipliers {
  speed?: number;
  accel?: number;
  jump?: number;
  kick?: number;
  size?: number;
}

export interface EnergyRules {
  label: string;
  max: number;
  start: number;
  drain: number;
  regen: number;
  color: string;
  effects: EnergyEffectMultipliers;
}

export type TeamColors = [number, number?, number?];export type BallPattern =
  | "plain"
  | "football"
  | "stripes"
  | "halves"
  | "segments"
  | "dots"
  | "ring";
export type BallTexture =
  | "smooth"
  | "matte"
  | "leather"
  | "pebbled"
  | "dimpled"
  | "felt"
  | "rubber";

export interface BallProperties {
  x?: number;
  y?: number;
  z?: number;
  xspeed?: number;
  yspeed?: number;
  zspeed?: number;
  radius?: number;
  mass?: number;
  damping?: number;
  bounce?: number;
  playerBounce?: number;
  maxSpeed?: number;
  gravity?: number;
  kick?: number;
  curve?: number;
  lob?: number;
  pattern?: BallPattern;
  texture?: BallTexture;
  color?: string | null;
  color2?: string | null;
  hold?: boolean;
  holdFor?: "red" | "blue" | null;
  push?: Vec2 | null;
  pushFade?: number;
  cGroup?: number;
  cMask?: number;
}

export interface BallSnapshot {
  id: string;
  x: number;
  y: number;
  z: number;
  xspeed: number;
  yspeed: number;
  zspeed: number;
  radius: number;
  mass: number;
  damping: number;
  bounce: number;
  playerBounce: number;
  maxSpeed: number;
  gravity: number;
  pattern: string;
  texture: string;
  color: string | null;
  color2: string | null;
  spawn: Vec3 | null;
  map: boolean;
  lastTouch: PlayerSnapshot | null;
}

export interface GameTimerOptions {
  repeat?: boolean;
  paused?: boolean;
}

export interface GameTimerSnapshot {
  id: string;
  seconds: number;
}

export type HudPosition =
  | "top"
  | "top-left"
  | "top-right"
  | "left"
  | "center"
  | "right"
  | "bottom"
  | "bottom-left"
  | "bottom-right";

export type HudAttach =
  | { player: string; dx?: number; dy?: number }
  | { ball: string; dx?: number; dy?: number }
  | { point: Vec3; dx?: number; dy?: number };

export interface HudTime {
  seconds: number;
  mode?: "down" | "up";
}

export interface HudStep {
  at: number;
  text?: string;
  color?: string;
}

export interface HudWidget {
  type: "text" | "timer" | "bar" | "dots";
  at?: HudPosition;
  attach?: HudAttach;
  to?: "red" | "blue" | string | null;
  icon?: BadgeIcon;
  text?: string;
  value?: number;
  count?: number;
  time?: HudTime;
  format?: "ss" | "mm:ss" | "s.t";
  steps?: HudStep[];
  color?: string;
  color2?: string;
  empty?: string;
  background?: string;
  size?: "s" | "m" | "l" | "xl";
  bold?: boolean;
  blink?: number;
  seconds?: number;
}

export interface HudSnapshot extends HudWidget {
  id: string;
  up: number;
}

export interface RoomArea {
  index: number;
  name: string;
  shape: "box" | "cylinder" | string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  yaw: number;
}

export interface NamedPoint {
  name: string;
  x: number;
  z: number;
}

export interface BarrierLine {
  a: Vec2;
  b: Vec2;
  side?: Vec2;
}

export interface BarrierCircle {
  x: number;
  z: number;
  r: number;
}

export interface BarrierBox {
  x: number;
  z: number;
  w: number;
  d: number;
  yaw?: number;
}

export interface RoomBarrier {
  id?: string;
  team?: "red" | "blue" | "all";
  players?: string[];
  line?: BarrierLine;
  circle?: BarrierCircle;
  box?: BarrierBox;
  keep?: "in" | "out";
  until?: "kick" | "touch";
  seconds?: number;
  color?: string;
  style?: "ground" | "wall";
  height?: number;
  lifted?: boolean;
}

export interface RoomMarker {
  id?: string;
  line?: BarrierLine;
  circle?: BarrierCircle;
  box?: BarrierBox;
  style?: "ground" | "wall";
  height?: number;
  color?: string;
  seconds?: number;
}

export interface PlayerEffect {
  name: string;
  speed?: number;
  accel?: number;
  jump?: number;
  kick?: number;
  size?: number;
  seconds?: number;
}

export interface LightSnapshot {
  id: string;
  name: string;
  from: "map" | "script";
  x: number;
  y: number;
  z: number;
  kind: "point" | "spot";
  on: boolean;
  color: string;
  intensity: number;
  range: number;
  angle: number;
  glow: number;
  shadows: boolean;
}

export interface LightProps {
  on?: boolean;
  color?: string;
  intensity?: number;
  range?: number;
  angle?: number;
  glow?: number;
}

export interface GlobalLightProps {
  on?: boolean;
  turn?: number;
  elevation?: number;
  intensity?: number;
  color?: string;
  ambient?: string;
  shadows?: boolean;
}

export interface GlobalLightSnapshot {
  on: boolean;
  turn: number;
  elevation: number;
  intensity: number;
  color: string;
  ambient: string;
  shadows: boolean;
}

export interface AddBotOptions {
  position?: "auto" | "GK" | "DM" | "AM" | "ST";
  level?: 1 | 2 | 3 | 4 | 5;
  brain?: "smart" | "light" | "press";
}

export interface BotHints {
  offside?: number;
  outOfPlay?: boolean;
}
export interface MapScriptStatus {
  allowed: boolean;
  map: string | null;
  run: "map" | "custom" | null;
  name: string | null;
  off: boolean;
  error: string | null;
}

export interface RecordingBytes {
  bytes: Uint8Array;
  name?: string;
}



export interface RoomScores {
  red: number;
  blue: number;
  time: number;
  timeLimit: number;
  scoreLimit: number;
  overtime: boolean;
  phase: string;
  kickoffTeam: "red" | "blue" | null;
}

export interface RoomMap {
  field: string;
  name: string;
  author: string;
}

export type RoomChatScope = "all" | "team" | "private";

export type RoomAfkBy = "self" | "idle" | "back" | "script";

export interface RoomGoalWhere {
  goal: unknown;
  zone?: unknown;
  defendedBy?: "red" | "blue" | null;
  x: number;
  y: number;
  z: number;
  ball?: unknown;
  script?: boolean;
}

export interface RoomAreaCrossing {
  x: number;
  y: number;
  z: number;
  edge: string;
  lastTouch?: PlayerSnapshot | null;
}

export type RoomEventName =
  | "room.link"
  | "room.playerJoin"
  | "room.playerLeave"
  | "room.playerKicked"
  | "room.playerChat"
  | "room.playerTeamChange"
  | "room.playerAdminChange"
  | "room.playerAfkChange"
  | "room.teamsLockChange"
  | "room.leagueChange"
  | "room.leagueMatchStart"
  | "room.matchPublished"
  | "room.gameStart"
  | "room.gameStop"
  | "room.gamePause"
  | "room.gameUnpause"
  | "room.stadiumChange"
  | "room.kickRateLimitSet"
  | "room.teamGoal"
  | "room.playerBallKick"
  | "room.playerBallTouch"
  | "room.teamVictory"
  | "room.positionsReset"
  | "room.gameTick"
  | "room.playerEnergyPad"
  | "room.timer"
  | "room.ballArea"
  | "room.playerArea"
  | "room.playerButton"
  | "room.playerInput"
  | "room.playerActivity"
  | "room.playerContact"
  | "room.playerSuspensionEnd"
  | "room.playerWallJump";

export interface RoomEventData {
  "room.link": { link: string; code: string };
  "room.playerJoin": PlayerSnapshot;
  "room.playerLeave": { player: PlayerSnapshot; reason?: string };
  "room.playerKicked": {
    player: PlayerSnapshot;
    reason?: string;
    ban: boolean;
    byPlayer: PlayerSnapshot | null;
  };
  "room.playerChat": {
    player: PlayerSnapshot;
    text: string;
    scope: RoomChatScope;
    to: PlayerSnapshot | null;
  };
  "room.playerTeamChange": {
    player: PlayerSnapshot;
    byPlayer: PlayerSnapshot | null;
  };
  "room.playerAdminChange": {
    player: PlayerSnapshot;
    byPlayer: PlayerSnapshot | null;
  };
  "room.playerAfkChange": {
    player: PlayerSnapshot;
    afk: boolean;
    by: RoomAfkBy;
  };
  "room.teamsLockChange": {
    locked: boolean;
    byPlayer: PlayerSnapshot | null;
  };
  "room.leagueChange": {
    on: boolean;
    byPlayer: PlayerSnapshot | null;
  };
  "room.leagueMatchStart": { code: string };
  "room.matchPublished": { code: string; report: unknown };
  "room.gameStart": { player: PlayerSnapshot | null };
  "room.gameStop": { player: PlayerSnapshot | null };
  "room.gamePause": { player: PlayerSnapshot | null };
  "room.gameUnpause": { player: PlayerSnapshot | null };
  "room.stadiumChange": {
    name: string;
    byPlayer: PlayerSnapshot | null;
  };
  "room.kickRateLimitSet": {
    min: number;
    rate: number;
    burst: number;
    byPlayer: PlayerSnapshot | null;
  };
  "room.teamGoal": {
    team: "red" | "blue";
    scorer: PlayerSnapshot | null;
    assist: PlayerSnapshot | null;
    ownGoal: boolean;
    where: RoomGoalWhere;
  };
  "room.playerBallKick": { player: PlayerSnapshot; ball: unknown };
  "room.playerBallTouch": { player: PlayerSnapshot; ball: unknown };
  "room.teamVictory": {
    winner: "red" | "blue" | "draw" | null;
    red: number;
    blue: number;
  };
  "room.positionsReset": Record<string, never>;
  "room.gameTick": { tick: number };
  "room.playerEnergyPad": {
    player: PlayerSnapshot;
    pad: unknown;
    amount: number;
  };
  "room.timer": { id: unknown };
  "room.ballArea": {
    ball: unknown;
    area: unknown;
    inside: boolean;
    at: RoomAreaCrossing;
  };
  "room.playerArea": {
    player: PlayerSnapshot;
    area: unknown;
    inside: boolean;
    at: RoomAreaCrossing;
  };
  "room.playerButton": {
    player: PlayerSnapshot;
    button: string;
    down: boolean;
    held: number;
  };
  "room.playerInput": {
    player: PlayerSnapshot;
    prevInput: unknown;
  };
  "room.playerActivity": { player: PlayerSnapshot };
  "room.playerContact": {
    a: PlayerSnapshot;
    b: PlayerSnapshot;
    speed: number;
  };
  "room.playerSuspensionEnd": { player: PlayerSnapshot; back: boolean };
  "room.playerWallJump": { player: PlayerSnapshot };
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
  | {
      type: "playSound";
      name: RoomSoundName;
      target?: RoomSoundTarget;
      volume?: number;
      pitch?: number;
      at?: Vec2;
    }
  | { type: "setPlayerTeam"; playerId: string; team: RoomTeam }
  | { type: "setPlayerAdmin"; playerId: string; admin?: boolean }
  | {
      type: "kickPlayer";
      playerId: string;
      reason?: string;
      ban?: boolean;
    }
  | { type: "clearBan"; playerId: string }
  | { type: "clearBans" }
  | { type: "reorderPlayers"; ids: string[]; moveToTop?: boolean }
  | { type: "mutePlayer"; playerId: string; minutes: number | null }
  | { type: "unmutePlayer"; playerId: string }
  | { type: "setPlayerAfk"; playerId: string; afk: boolean }
  | { type: "setTeamCaptain"; team: RoomTeam; playerId: string | null }
  | { type: "setRoomAdmins"; accountIds: string[] }
  | { type: "setTeamsLock"; locked: boolean }
  | { type: "suspendPlayer"; playerId: string; seconds: number | null }
  | { type: "setPlayerBadges"; playerId: string; badges: PlayerBadge[] | null }
  | { type: "setAfkSeconds"; seconds: number | null }
  | { type: "setPlayerAfkPaused"; playerId: string; paused: boolean }
  | { type: "setPlayerEnergy"; playerId: string; points: number }
  | { type: "setDiscProperties"; index: number; props: DiscProperties | null }
  | { type: "setPlayerDiscProperties"; playerId: string; props: DiscProperties | null }
  | {
      type: "setBallProperties";
      props: DiscProperties | null;
      ballId?: string | null;
    }
  | {
      type: "setTeamColors";
      team: "red" | "blue";
      angle: number;
      textColor: number;
      colors: TeamColors;
    }
  | { type: "setObject"; objectId: string; object: RoomObjectDefinition }
  | { type: "removeObject"; objectId: string }
  | { type: "clearObjects" }
  | { type: "setScoreboard"; entries: ScoreboardInput | null }
  | {
      type: "setMobileScoreboard";
      board: MobileScoreboardInput;
      playerId?: string | null;
    }
  | { type: "setScoreboardPopup"; lines: ScoreboardPopupInput | null }
  | { type: "setRoomNotice"; notice: RoomNotice | string | null }
  | { type: "setGoalMessages"; enabled: boolean }
  | { type: "setPlayerSpawn"; playerId: string; point: Vec2 | null }
  | { type: "setPlayerAvatar"; playerId: string; avatar: string | null }
  | { type: "setPlayerColor"; playerId: string; color: string | null }
  | { type: "setPlayerLook"; playerId: string; look: PlayerLook | null }
  | { type: "setTeamLook"; team: "red" | "blue"; look: PlayerLook | null }
  | { type: "setThreeMen"; value: boolean | null }
  | { type: "setKickoffTouch"; value: number | boolean | null }
  | { type: "setNoWaller"; value: boolean | null }
  | { type: "setEnergyRules"; rules: EnergyRules | false | null }
  | { type: "setGoalColor"; goal: number; color: string | null }
  | { type: "setGoalTeam"; goal: number; team: "red" | "blue" | null }
  | { type: "setPlayerCard"; playerId: string; lines: Array<string | CardLine> | null }
  | { type: "scoreGoal"; team: "red" | "blue"; scorerId: string | null }
  | { type: "setBall"; ballId: string; props: BallProperties }
  | {
      type: "setBallProperties";
      props: BallProperties;
      ballId?: string | null;
    }
  | { type: "removeBall"; ballId: string }
  | { type: "clearBalls" }
  | {
      type: "setTimer";
      timerId: string;
      seconds: number;
      options?: GameTimerOptions;
    }
  | { type: "clearTimer"; timerId: string }
  | { type: "clearTimers" }
  | { type: "setHud"; hudId: string; widget: HudWidget | null }
  | { type: "clearHud" }
  | { type: "setBarrier"; barrierId: string; barrier: RoomBarrier | null }
  | { type: "clearBarriers" }
  | { type: "setMarker"; markerId: string; marker: RoomMarker | null }
  | { type: "clearMarkers" }
  | {
      type: "setPlayerEffect";
      playerId: string;
      name: string;
      effect: PlayerEffect | null;
    }
  | {
      type: "setLight";
      ids: string | string[];
      props: LightProps;
      seconds?: number;
    }
  | { type: "setGlobalLight"; props: GlobalLightProps; seconds?: number }
  | { type: "resetLights"; seconds?: number }
  | {
      type: "addBot";
      team: "red" | "blue";
      options?: AddBotOptions;
    }
  | { type: "removeBot"; playerId: string }
  | { type: "setBotTarget"; playerId: string; point: Vec2 | null }
  | { type: "setBotAim"; playerId: string; point: Vec2 | null }
  | { type: "setBotHints"; hints: BotHints | null }
  | { type: "startRecording" }
  | { type: "stopRecording" }
  | { type: "saveReplay"; bytes: Uint8Array; name: string }
  | { type: "setMapScripts"; enabled: boolean }
  | { type: "startGame" }
  | { type: "stopGame" }
  | { type: "pauseGame"; paused?: boolean; by?: string | null; freeze?: RoomFreeze }
  | { type: "setTimeLimit"; minutes: number }
  | { type: "setScoreLimit"; goals: number }
  | { type: "setField"; field: string }
  | { type: "setMap"; map: unknown }
  | { type: "setCustomStadium"; text: string }
  | { type: "setDefaultStadium"; name: string }
  | { type: "setKickRateLimit"; min?: number; rate?: number; burst?: number }
  | { type: "setRoomName"; name: string }
  | { type: "setPublic"; enabled: boolean }
  | { type: "setPassword"; password: string }
  | { type: "setMaxPlayers"; maxPlayers: number }
  | { type: "setDiscord"; link: string }
  | { type: "setPlatforms"; platforms: PlatformRule }
  | { type: "setLeague"; enabled: boolean };

export interface HostActionResult {
  queued: boolean;
}

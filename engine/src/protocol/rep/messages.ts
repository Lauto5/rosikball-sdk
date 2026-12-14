export const REP_PROTOCOL = "REP" as const;
export const REP_VERSION = 1 as const;

export type RepProtocolVersion = typeof REP_VERSION;

export interface RepErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface RepRequest {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "REQUEST";
  id: string;
  method: string;
  params?: unknown;
}

export interface RepResponse {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "RESPONSE";
  id: string;
  ok: boolean;
  result?: unknown;
  error?: RepErrorPayload;
}

export interface RepRoomCreateParams {
  roomName: string;
  maxPlayers?: number;
  password?: string;
  public?: boolean;
  field?: string;
  map?: unknown;
  timeLimit?: number;
  scoreLimit?: number;
  teamsLock?: boolean;
  discord?: string;
  platforms?: RepPlatformRule;
  league?: boolean;
  admins?: string[];
  playerName?: string;
  noPlayer?: boolean;
}

export interface RepDiscProperties {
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

export interface RepPlayerLook {
  pattern: string;
  color?: string | null;
  color2?: string | null;
  avatar?: string | null;
  avatarBorder?: string | null;
}

export type RepScoreboardPips = {
  count: number;
  max?: number;
  color?: string;
};

export type RepScoreboardEntry =
  | string
  | {
      text?: string;
      color?: string;
      faded?: boolean;
      pips?: RepScoreboardPips;
    };

export type RepMobileScoreboard = RepScoreboardEntry[] | "score" | null;

export type RepScoreboardPopupLine =
  | string
  | { text: string; color?: string; bold?: boolean };

export interface RepRoomNotice {
  text: string;
  sub?: string;
  color?: string;
  seconds?: number;
}

export type RepRoomObjectShape = "box" | "cylinder" | "sphere" | "ring" | "net";
export type RepRoomObjectStops = "all" | "ball" | "players" | "none";

export interface RepRoomObjectDefinition {
  shape: RepRoomObjectShape;
  at: [number, number];
  y?: number;
  w?: number;
  d?: number;
  h?: number;
  yaw?: number;
  tilt?: number;
  stops?: RepRoomObjectStops;
  bounce?: number;
  opacity?: number;
  color?: string;
  name?: string;
  light?: unknown;
}

export interface RepEnergyRules {
  label: string;
  max: number;
  start: number;
  drain: number;
  regen: number;
  color: string;
  effects: {
    speed?: number;
    accel?: number;
    jump?: number;
    kick?: number;
    size?: number;
  };
}

export interface RepRoomSetDiscPropertiesParams {
  index: number;
  props: RepDiscProperties | null;
}

export interface RepRoomSetPlayerDiscPropertiesParams {
  playerId: string;
  props: RepDiscProperties | null;
}

export interface RepRoomSetTeamColorsParams {
  team: "red" | "blue";
  angle: number;
  textColor: number;
  colors: [number, number?, number?];
}

export interface RepRoomGetDiscPropertiesParams {
  index: number;
}

export interface RepRoomSetObjectParams {
  objectId: string;
  object: RepRoomObjectDefinition;
}

export interface RepRoomObjectParams {
  objectId: string;
}

export interface RepRoomSetScoreboardParams {
  entries: RepScoreboardEntry[] | null;
}

export interface RepRoomSetMobileScoreboardParams {
  board: RepMobileScoreboard;
  playerId?: string | null;
}

export interface RepRoomSetScoreboardPopupParams {
  lines: RepScoreboardPopupLine[] | null;
}

export interface RepRoomSetRoomNoticeParams {
  notice: RepRoomNotice | string | null;
}

export interface RepRoomSetGoalMessagesParams {
  enabled: boolean;
}

export interface RepRoomSetPlayerSpawnParams {
  playerId: string;
  point: { x: number; z: number } | null;
}

export interface RepRoomSetPlayerAvatarParams {
  playerId: string;
  avatar: string | null;
}

export interface RepRoomSetPlayerColorParams {
  playerId: string;
  color: string | null;
}

export interface RepRoomSetPlayerLookParams {
  playerId: string;
  look: RepPlayerLook | null;
}

export interface RepRoomGetTeamLookParams {
  team: "red" | "blue";
}

export interface RepRoomSetTeamLookParams {
  team: "red" | "blue";
  look: RepPlayerLook | null;
}

export interface RepRoomSetThreeMenParams {
  value: boolean | null;
}

export interface RepRoomSetKickoffTouchParams {
  value: number | boolean | null;
}

export interface RepRoomSetNoWallerParams {
  value: boolean | null;
}

export interface RepRoomSetEnergyRulesParams {
  rules: RepEnergyRules | false | null;
}

export interface RepRoomSetGoalColorParams {
  goal: number;
  color: string | null;
}

export interface RepRoomSetGoalTeamParams {
  goal: number;
  team: "red" | "blue" | null;
}

export interface RepRoomSetPlayerCardParams {
  playerId: string;
  lines: Array<string | { text: string; color?: string | null; bold?: boolean }> | null;
}

export interface RepRoomScoreGoalParams {
  team: "red" | "blue";
  scorerId: string | null;
}

export type RepPlayerTeam = "red" | "blue" | "spec";

export type RepAnnouncementType = "info" | "success" | "warning" | "error";

export interface RepAnnouncementOptions {
  color?: string;
  bold?: boolean;
  type?: RepAnnouncementType;
  line?: boolean;
}

export interface RepRoomAnnouncementParams {
  message: string;
  targetId?: string | null;
  options?: RepAnnouncementOptions;
}

export interface RepRoomChatParams {
  message: string;
  targetId?: string | null;
}

export interface RepRoomSetPlayerTeamParams {
  playerId: string;
  team: RepPlayerTeam;
}

export interface RepRoomSetPlayerAdminParams {
  playerId: string;
  admin: boolean;
}

export interface RepRoomKickPlayerParams {
  playerId: string;
  reason?: string;
  ban?: boolean;
}

export interface RepRoomPlayerParams {
  playerId: string;
}

export interface RepRoomFreeze {
  seconds?: number;
  countdown?: boolean;
  banner?: string;
  sub?: string;
  color?: string;
}

export interface RepRoomPauseParams {
  paused?: boolean;
  by?: string | null;
  freeze?: RepRoomFreeze;
}

export interface RepRoomTimeLimitParams {
  minutes: number;
}

export interface RepRoomScoreLimitParams {
  goals: number;
}

export interface RepRoomSetFieldParams {
  field: string;
}

export interface RepRoomSetMapParams {
  map: unknown;
}

export interface RepRoomSetCustomStadiumParams {
  text: string;
}

export interface RepRoomSetDefaultStadiumParams {
  name: string;
}

export interface RepRoomSetKickRateLimitParams {
  min?: number;
  rate?: number;
  burst?: number;
}

export interface RepKickRateLimit {
  min: number;
  rate: number;
  burst: number;
}

export type RepPlatformRule = "all" | "web" | "app";

export type RepSoundName = "whistle" | "whistle-long" | "whistle-double" | "horn";

export interface RepRoomPlaySoundParams {
  name: RepSoundName;
  target?: string | null;
  volume?: number;
  pitch?: number;
  at?: { x: number; z: number };
}

export interface RepRoomSetRoomNameParams {
  name: string;
}

export interface RepRoomSetPublicParams {
  enabled: boolean;
}

export interface RepRoomSetPasswordParams {
  password: string;
}

export interface RepRoomSetMaxPlayersParams {
  maxPlayers: number;
}

export interface RepRoomSetDiscordParams {
  link: string;
}

export interface RepRoomSetPlatformsParams {
  platforms: RepPlatformRule;
}

export interface RepRoomSetLeagueParams {
  enabled: boolean;
}

export interface RepRoomGetTeamCaptainParams {
  team: "red" | "blue";
}

export interface RepRoomGetPlayerParams {
  playerId: string;
}

export interface RepRoomGetBallPositionParams {
  ballId?: string | null;
}

export interface RepBadgeIconPath {
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
}

export interface RepBadgeIcon {
  view?: [number, number, number, number];
  paths: Array<string | RepBadgeIconPath>;
}

export interface RepBadgeTime {
  seconds: number;
  mode?: "down" | "up";
}

export interface RepPlayerBadge {
  text?: string;
  icon?: RepBadgeIcon;
  time?: RepBadgeTime;
  color?: string;
  bold?: boolean;
  size?: number;
  title?: string;
}

export interface RepRoomReorderPlayersParams {
  ids: string[];
  moveToTop?: boolean;
}

export interface RepRoomMutePlayerParams {
  playerId: string;
  minutes: number | null;
}

export interface RepRoomSetPlayerAfkParams {
  playerId: string;
  afk: boolean;
}

export interface RepRoomSetTeamCaptainParams {
  team: "red" | "blue";
  playerId: string | null;
}

export interface RepRoomSetRoomAdminsParams {
  accountIds: string[];
}

export interface RepRoomSetTeamsLockParams {
  locked: boolean;
}

export interface RepRoomSuspendPlayerParams {
  playerId: string;
  seconds: number | null;
}

export interface RepSuspensionEntry {
  id: string;
  team: "red" | "blue";
  seconds: number;
}

export interface RepRoomSetPlayerBadgesParams {
  playerId: string;
  badges: RepPlayerBadge[] | null;
}

export interface RepRoomSetAfkSecondsParams {
  seconds: number | null;
}

export interface RepRoomSetPlayerAfkPausedParams {
  playerId: string;
  paused: boolean;
}

export interface RepRoomGetPlayerEnergyParams {
  playerId: string;
}

export interface RepRoomSetPlayerEnergyParams {
  playerId: string;
  points: number;
}

export type RepBallPattern = "plain" | "football" | "stripes" | "halves" | "segments" | "dots" | "ring";
export type RepBallTexture = "smooth" | "matte" | "leather" | "pebbled" | "dimpled" | "felt" | "rubber";

export interface RepBallProperties {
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
  pattern?: RepBallPattern;
  texture?: RepBallTexture;
  color?: string | null;
  color2?: string | null;
  hold?: boolean;
  holdFor?: "red" | "blue" | null;
  push?: { x: number; z: number } | null;
  pushFade?: number;
  cGroup?: number;
  cMask?: number;
}

export interface RepRoomSetBallParams {
  ballId: string;
  props: RepBallProperties;
}

export interface RepRoomSetBallPropertiesParams {
  props: RepBallProperties;
  ballId?: string | null;
}

export interface RepRoomBallParams {
  ballId: string;
}

export interface RepGameTimerOptions {
  repeat?: boolean;
  paused?: boolean;
}

export interface RepRoomSetTimerParams {
  timerId: string;
  seconds: number;
  options?: RepGameTimerOptions;
}

export interface RepRoomTimerParams {
  timerId: string;
}

export type RepHudPosition =
  | "top" | "top-left" | "top-right" | "left" | "center" | "right"
  | "bottom" | "bottom-left" | "bottom-right";

export type RepHudAttach =
  | { player: string; dx?: number; dy?: number }
  | { ball: string; dx?: number; dy?: number }
  | { point: { x: number; y: number; z: number }; dx?: number; dy?: number };

export interface RepHudTime {
  seconds: number;
  mode?: "down" | "up";
}

export interface RepHudStep {
  at: number;
  text?: string;
  color?: string;
}

export interface RepHudWidget {
  type: "text" | "timer" | "bar" | "dots";
  at?: RepHudPosition;
  attach?: RepHudAttach;
  to?: "red" | "blue" | string | null;
  icon?: RepBadgeIcon;
  text?: string;
  value?: number;
  count?: number;
  time?: RepHudTime;
  format?: "ss" | "mm:ss" | "s.t";
  steps?: RepHudStep[];
  color?: string;
  color2?: string;
  empty?: string;
  background?: string;
  size?: "s" | "m" | "l" | "xl";
  bold?: boolean;
  blink?: number;
  seconds?: number;
}

export interface RepRoomSetHudParams {
  hudId: string;
  widget: RepHudWidget | null;
}

export interface RepRoomHudParams {
  hudId: string;
}

export type RepBarrierLine = {
  a: { x: number; z: number };
  b: { x: number; z: number };
  side?: { x: number; z: number };
};
export type RepBarrierCircle = { x: number; z: number; r: number };
export type RepBarrierBox = { x: number; z: number; w: number; d: number; yaw?: number };

export interface RepRoomBarrier {
  team?: "red" | "blue" | "all";
  players?: string[];
  line?: RepBarrierLine;
  circle?: RepBarrierCircle;
  box?: RepBarrierBox;
  keep?: "in" | "out";
  until?: "kick" | "touch";
  seconds?: number;
  color?: string;
  style?: "ground" | "wall";
  height?: number;
}

export interface RepRoomMarker {
  line?: RepBarrierLine;
  circle?: RepBarrierCircle;
  box?: RepBarrierBox;
  style?: "ground" | "wall";
  height?: number;
  color?: string;
  seconds?: number;
}

export interface RepRoomSetBarrierParams {
  barrierId: string;
  barrier: RepRoomBarrier | null;
}

export interface RepRoomSetMarkerParams {
  markerId: string;
  marker: RepRoomMarker | null;
}

export interface RepRoomIdParams {
  id: string;
}

export interface RepPlayerEffect {
  name: string;
  speed?: number;
  accel?: number;
  jump?: number;
  kick?: number;
  size?: number;
  seconds?: number;
}

export interface RepRoomSetPlayerEffectParams {
  playerId: string;
  name: string;
  effect: RepPlayerEffect | null;
}

export interface RepLightProps {
  on?: boolean;
  color?: string;
  intensity?: number;
  range?: number;
  angle?: number;
  glow?: number;
}

export interface RepGlobalLightProps {
  on?: boolean;
  turn?: number;
  elevation?: number;
  intensity?: number;
  color?: string;
  ambient?: string;
  shadows?: boolean;
}

export interface RepRoomSetLightParams {
  ids: string | string[];
  props: RepLightProps;
  seconds?: number;
}

export interface RepRoomSetGlobalLightParams {
  props: RepGlobalLightProps;
  seconds?: number;
}

export interface RepRoomResetLightsParams {
  seconds?: number;
}

export interface RepAddBotOptions {
  position?: "auto" | "GK" | "DM" | "AM" | "ST";
  level?: 1 | 2 | 3 | 4 | 5;
  brain?: "smart" | "light" | "press";
}

export interface RepRoomAddBotParams {
  team: "red" | "blue";
  options?: RepAddBotOptions;
}

export interface RepBotHints {
  offside?: number;
  outOfPlay?: boolean;
}

export interface RepRoomSetBotTargetParams {
  playerId: string;
  point: { x: number; z: number } | null;
}

export interface RepRoomSetBotHintsParams {
  hints: RepBotHints | null;
}

export interface RepRoomIsInAreaParams {
  area: string | number;
  point: { x: number; z: number };
}

export interface RepRoomGetPlayerEffectsParams {
  playerId: string;
}

export interface RepMapScriptStatus {
  allowed: boolean;
  map: string | null;
  run: "map" | "custom" | null;
  name: string | null;
  off: boolean;
  error: string | null;
}

export interface RepRoomSetMapScriptsParams {
  enabled: boolean;
}

export interface RepRoomSaveReplayParams {
  name: string;
  bytes: Uint8Array;
}

export interface RepRecordingBytes {
  bytes: Uint8Array;
  name?: string;
}

/** The host queues actions for the next tick; `queued` is not an applied confirmation. */
export interface RepRoomActionResult {
  queued: boolean;
}

export interface RepEvent {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "EVENT";
  sequence: number;
  timestamp: number;
  event: string;
  data: unknown;
}

/**
 * Handshake message. The token is only ever sent in this first message and is
 * never included in later application messages or logs.
 */
export interface RepAuthRequest {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "AUTH";
  token: string;
}

export interface RepAuthResult {
  protocol: typeof REP_PROTOCOL;
  version: RepProtocolVersion;
  type: "AUTH_RESULT";
  ok: boolean;
  error?: RepErrorPayload;
}

export type RepIncomingMessage = RepAuthRequest | RepRequest;
export type RepClientIncomingMessage = RepAuthResult | RepResponse | RepEvent;

export type RepMessage = RepIncomingMessage | RepClientIncomingMessage;

export function createRepResponse(id: string, result: unknown): RepResponse {
  return {
    protocol: REP_PROTOCOL,
    version: REP_VERSION,
    type: "RESPONSE",
    id,
    ok: true,
    ...(result !== undefined ? { result } : {}),
  };
}

export function createRepErrorResponse(id: string, error: RepErrorPayload): RepResponse {
  return {
    protocol: REP_PROTOCOL,
    version: REP_VERSION,
    type: "RESPONSE",
    id,
    ok: false,
    error,
  };
}

export function createRepAuthResult(ok: boolean, error?: RepErrorPayload): RepAuthResult {
  return {
    protocol: REP_PROTOCOL,
    version: REP_VERSION,
    type: "AUTH_RESULT",
    ok,
    ...(error ? { error } : {}),
  };
}

import type { PlayerLook, Vec2, Vec3 } from "./Player.js";

export interface DiscProperties {
  x?: number;
  y?: number;
  z?: number;
  xspeed?: number;
  yspeed?: number;
  zspeed?: number;
  radius?: number;
  bounce?: number;
  bCoeff?: number;
  mass?: number;
  invMass?: number;
  damping?: number;
  gravity?: number;
  xgravity?: number;
  zgravity?: number;
  cGroup?: number;
  cMask?: number;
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
}

export type RoomObjects = Record<string, RoomObjectDefinition>;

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

export type TeamColors = [number, number?, number?];

export type LookPattern =
  | "plain"
  | "ring"
  | "stripes"
  | "hoops"
  | "halves"
  | "sash"
  | "quarters"
  | "dots"
  | "star";

export type { PlayerLook };

export const CollisionFlags = {
  ball: 1,
  red: 2,
  blue: 4,
  redKO: 8,
  blueKO: 16,
  wall: 32,
  all: 63,
  kick: 64,
  score: 128,
  c0: 256,
  c1: 512,
  c2: 1024,
  c3: 2048,
} as const;

export const InputFlags = {
  up: 1,
  down: 2,
  left: 4,
  right: 8,
  kick: 16,
  jump: 32,
  use: 64,
} as const;

export type CollisionFlag = (typeof CollisionFlags)[keyof typeof CollisionFlags];
export type InputFlag = (typeof InputFlags)[keyof typeof InputFlags];

export type BallPattern =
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
  lastTouch: import("./Player.js").Player | null;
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
  icon?: import("./Player.js").BadgeIcon;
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
  shape: string;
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
}

export interface RoomMarker {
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

import type { Player } from "./Player.js";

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
  lastTouch?: Player | null;
}

export interface RoomLinkEvent {
  link: string;
  code: string;
}

export interface PlayerLeaveEvent {
  player: Player;
  reason?: string;
}

export interface PlayerKickedEvent {
  player: Player;
  reason?: string;
  ban: boolean;
  byPlayer: Player | null;
}

export interface PlayerChatEvent {
  player: Player;
  text: string;
  scope: RoomChatScope;
  to: Player | null;
}

export interface PlayerTeamChangeEvent {
  player: Player;
  byPlayer: Player | null;
}

export interface PlayerAdminChangeEvent {
  player: Player;
  byPlayer: Player | null;
}

export interface PlayerAfkChangeEvent {
  player: Player;
  afk: boolean;
  by: RoomAfkBy;
}

export interface TeamsLockChangeEvent {
  locked: boolean;
  byPlayer: Player | null;
}

export interface LeagueChangeEvent {
  on: boolean;
  byPlayer: Player | null;
}

export interface LeagueMatchStartEvent {
  code: string;
}

export interface MatchPublishedEvent {
  code: string;
  report: unknown;
}

export interface GameStartEvent {
  player: Player | null;
}

export interface GameStopEvent {
  player: Player | null;
}

export interface GamePauseEvent {
  player: Player | null;
}

export interface GameUnpauseEvent {
  player: Player | null;
}

export interface StadiumChangeEvent {
  name: string;
  byPlayer: Player | null;
}

export interface KickRateLimitSetEvent {
  min: number;
  rate: number;
  burst: number;
  byPlayer: Player | null;
}

export interface TeamGoalEvent {
  team: "red" | "blue";
  scorer: Player | null;
  assist: Player | null;
  ownGoal: boolean;
  where: RoomGoalWhere;
}

export interface PlayerBallKickEvent {
  player: Player;
  ball: unknown;
}

export interface PlayerBallTouchEvent {
  player: Player;
  ball: unknown;
}

export interface TeamVictoryEvent {
  winner: "red" | "blue" | "draw" | null;
  red: number;
  blue: number;
}

export interface PositionsResetEvent {
  [key: string]: never;
}

export interface GameTickEvent {
  tick: number;
}

export interface PlayerEnergyPadEvent {
  player: Player;
  pad: unknown;
  amount: number;
}

export interface TimerEvent {
  id: unknown;
}

export interface BallAreaEvent {
  ball: unknown;
  area: unknown;
  inside: boolean;
  at: RoomAreaCrossing;
}

export interface PlayerAreaEvent {
  player: Player;
  area: unknown;
  inside: boolean;
  at: RoomAreaCrossing;
}

export interface PlayerButtonEvent {
  player: Player;
  button: string;
  down: boolean;
  held: number;
}

export interface PlayerInputEvent {
  player: Player;
  prevInput: unknown;
}

export interface PlayerActivityEvent {
  player: Player;
}

export interface PlayerContactEvent {
  a: Player;
  b: Player;
  speed: number;
}

export interface PlayerSuspensionEndEvent {
  player: Player;
  back: boolean;
}

export interface PlayerWallJumpEvent {
  player: Player;
}

export interface RoomEvents {
  roomLink: RoomLinkEvent;
  playerJoin: Player;
  playerLeave: PlayerLeaveEvent;
  playerKicked: PlayerKickedEvent;
  playerChat: PlayerChatEvent;
  playerTeamChange: PlayerTeamChangeEvent;
  playerAdminChange: PlayerAdminChangeEvent;
  playerAfkChange: PlayerAfkChangeEvent;
  teamsLockChange: TeamsLockChangeEvent;
  leagueChange: LeagueChangeEvent;
  leagueMatchStart: LeagueMatchStartEvent;
  matchPublished: MatchPublishedEvent;
  gameStart: GameStartEvent;
  gameStop: GameStopEvent;
  gamePause: GamePauseEvent;
  gameUnpause: GameUnpauseEvent;
  stadiumChange: StadiumChangeEvent;
  kickRateLimitSet: KickRateLimitSetEvent;
  teamGoal: TeamGoalEvent;
  playerBallKick: PlayerBallKickEvent;
  playerBallTouch: PlayerBallTouchEvent;
  teamVictory: TeamVictoryEvent;
  positionsReset: PositionsResetEvent;
  gameTick: GameTickEvent;
  playerEnergyPad: PlayerEnergyPadEvent;
  timer: TimerEvent;
  ballArea: BallAreaEvent;
  playerArea: PlayerAreaEvent;
  playerButton: PlayerButtonEvent;
  playerInput: PlayerInputEvent;
  playerActivity: PlayerActivityEvent;
  playerContact: PlayerContactEvent;
  playerSuspensionEnd: PlayerSuspensionEndEvent;
  playerWallJump: PlayerWallJumpEvent;
}

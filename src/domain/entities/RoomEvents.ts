import type { Player } from "./Player.js";

export interface PlayerLeaveEvent {
  player: Player;
  reason?: string;
}

export interface PlayerTeamChangeEvent {
  player: Player;
  byPlayer: Player | null;
}

export interface PlayerAdminChangeEvent {
  player: Player;
  byPlayer: Player | null;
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

export interface RoomEvents {
  playerJoin: Player;
  playerLeave: PlayerLeaveEvent;
  playerTeamChange: PlayerTeamChangeEvent;
  playerAdminChange: PlayerAdminChangeEvent;
  gameStart: GameStartEvent;
  gameStop: GameStopEvent;
  gamePause: GamePauseEvent;
  gameUnpause: GameUnpauseEvent;
}

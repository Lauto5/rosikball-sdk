import type { Player } from "./Player.js";

export interface PlayerLeaveEvent {
  player: Player;
  reason?: string;
}

export interface GameStartEvent {
  player: Player | null;
}

export interface GameStopEvent {
  player: Player | null;
}

export interface RoomEvents {
  playerJoin: Player;
  playerLeave: PlayerLeaveEvent;
  gameStart: GameStartEvent;
  gameStop: GameStopEvent;
}

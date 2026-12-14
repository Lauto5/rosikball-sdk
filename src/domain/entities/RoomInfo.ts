export type PlatformRule = "all" | "web" | "app";

export interface RoomInfo {
  roomCode: string;
  roomLink: string | null;
  gameRunning: boolean;
  playerCount: number;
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

export interface RoomConfig {
  /** @deprecated Use `roomName`. Kept for backward compatibility. */
  name?: string;
  roomName?: string;
  maxPlayers?: number;
  password?: string;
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
}

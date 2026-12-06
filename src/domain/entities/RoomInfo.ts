export interface RoomInfo {
  roomCode: string;
  roomLink: string | null;
  gameRunning: boolean;
  playerCount: number;
}

export interface RoomConfig {
  name: string;
  maxPlayers?: number;
  password?: string;
  public?: boolean;
}

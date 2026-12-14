export type LeagueMatchState = "live" | "final" | "stopped";
export type LeagueLiveState = "live" | "finished" | "stopped";
export type LeagueTeam = "red" | "blue";

export interface LeagueLimits {
  time: number;
  score: number;
}

export interface LeagueScore {
  red: number;
  blue: number;
}

export interface LeaguePossession {
  red: number | null;
  blue: number | null;
}

export interface LeagueGoal {
  t: number;
  team: LeagueTeam;
  scorer: string;
  assist: string | null;
  own: boolean;
  golden: boolean;
}

export interface LeagueMatchPlayer {
  nick: string;
  team: LeagueTeam | null;
  seconds: number;
  goals: number;
  assists: number;
  ownGoals: number;
  account: boolean;
  pid: string | null;
}

export interface LeagueMatch {
  code: string;
  state: LeagueMatchState;
  at: number;
  room: string;
  host?: string;
  source?: string;
  field?: string;
  map?: string | null;
  seconds?: number;
  end?: string | null;
  overtime?: boolean;
  limits?: LeagueLimits;
  winner?: LeagueTeam | null;
  score?: LeagueScore;
  possession?: LeaguePossession | null;
  goals?: LeagueGoal[];
  players?: LeagueMatchPlayer[];
  updated?: number;
}

export interface LeagueMatchSummary {
  state: LeagueMatchState;
  at: number;
  room: string;
  field?: string;
  map?: string | null;
  score?: LeagueScore;
  winner?: LeagueTeam | null;
  seconds?: number;
}

export interface LeagueMatchesResult {
  room: string;
  matches: LeagueMatchSummary[];
}

export interface LeagueLiveMatch {
  state: LeagueLiveState;
  field?: string;
  map?: string | null;
  seconds?: number;
  overtime?: boolean;
  limits?: LeagueLimits;
  score?: LeagueScore;
  possession?: LeaguePossession | null;
  goals?: LeagueGoal[];
  players?: LeagueMatchPlayer[];
}

export interface LeagueLiveResult {
  room: string;
  open: boolean;
  at: number | null;
  live: LeagueLiveMatch | null;
}

export interface LeagueMatchesQuery {
  room: string;
  limit?: number;
}

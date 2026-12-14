export type PlayerTeam = "red" | "blue" | "spec";

/** Numeric team aliases accepted for legacy HaxBall compatibility. */
export type PlayerTeamInput = PlayerTeam | 0 | 1 | 2;

export function normalizePlayerTeam(team: PlayerTeamInput): PlayerTeam {
  if (team === 0) return "spec";
  if (team === 1) return "red";
  if (team === 2) return "blue";
  return team;
}

/** Legacy HaxBall team aliases for actions that only accept red or blue. */
export type TeamSideInput = "red" | "blue" | 1 | 2;

export function normalizeTeamSide(team: TeamSideInput): "red" | "blue" {
  if (team === 1) return "red";
  if (team === 2) return "blue";
  return team;
}

export type AnnouncementType = "info" | "success" | "warning" | "error";

export interface AnnouncementOptions {
  color?: string;
  bold?: boolean;
  type?: AnnouncementType;
  line?: boolean;
}

export type SoundName = "whistle" | "whistle-long" | "whistle-double" | "horn";

/** `null` targets everyone; `red`/`blue` target a team; a string is a player id. */
export type SoundTarget = "red" | "blue" | string | null;

export interface PlaySoundOptions {
  volume?: number;
  pitch?: number;
  at?: {
    x: number;
    z: number;
  };
}

export type RoomField =
  | "classic"
  | "easy"
  | "small"
  | "big"
  | "rounded"
  | "bigeasy"
  | "bigrounded"
  | "futsal"
  | "futsalbig"
  | "sixman"
  | "basketball"
  | "night"
  | "floodlights"
  | "skilltraining"
  | "custom";

export interface FreezeOptions {
  seconds?: number;
  countdown?: boolean;
  banner?: string;
  sub?: string;
  color?: string;
}

export interface KickRateLimit {
  min: number;
  rate: number;
  burst: number;
}

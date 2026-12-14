export interface PlayerSearchResult {
  nick: string;
  pid: string;
  avatar?: string;
  disc?: string;
  discText?: string;
  country?: string | null;
  since?: number;
  positions?: Array<string | null>;
  premium?: boolean;
}

export interface PlayerProfile extends PlayerSearchResult {
  self?: boolean;
  relation?: string;
  banner?: unknown;
  wearing?: unknown;
  friendsVisible?: boolean;
  achievements?: unknown;
  friendsCount?: number;
  friends?: unknown[];
  takesRequests?: boolean;
  clips?: unknown[];
  ranked?: unknown;
  [key: string]: unknown;
}

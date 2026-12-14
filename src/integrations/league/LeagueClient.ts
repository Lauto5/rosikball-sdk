import { RosikBallHttpError } from "../../domain/errors/SdkError.js";
import {
  type HttpClientOptions,
  type HttpRequestOptions,
  invalidRequest,
  requestJson,
} from "../http/request.js";
import {
  expectRecord,
  readArray,
  readBoolean,
  readEnum,
  readNullableNumber,
  readNullableString,
  readNumber,
  readOptionalString,
  readString,
  readTeamOrNull,
} from "../http/validate.js";
import type {
  LeagueGoal,
  LeagueLimits,
  LeagueLiveMatch,
  LeagueLiveResult,
  LeagueMatch,
  LeagueMatchesQuery,
  LeagueMatchesResult,
  LeagueMatchPlayer,
  LeagueMatchState,
  LeagueMatchSummary,
  LeaguePossession,
  LeagueScore,
} from "./types.js";

const MATCH_STATES = ["live", "final", "stopped"] as const;
const LIVE_STATES = ["live", "finished", "stopped"] as const;

function parseLimits(value: unknown, label: string): LeagueLimits {
  const record = expectRecord(value, label);
  return {
    time: readNumber(record, "time", label),
    score: readNumber(record, "score", label),
  };
}

function parseScore(value: unknown, label: string): LeagueScore {
  const record = expectRecord(value, label);
  return {
    red: readNumber(record, "red", label),
    blue: readNumber(record, "blue", label),
  };
}

function parsePossession(value: unknown, label: string): LeaguePossession | null {
  if (value === null || value === undefined) return null;
  const record = expectRecord(value, label);
  return {
    red: readNullableNumber(record, "red"),
    blue: readNullableNumber(record, "blue"),
  };
}

function parseGoal(value: unknown, label: string): LeagueGoal {
  const record = expectRecord(value, label);
  return {
    t: readNumber(record, "t", label),
    team: readEnum(record, "team", label, ["red", "blue"] as const),
    scorer: readString(record, "scorer", label),
    assist: readNullableString(record, "assist", label),
    own: readBoolean(record, "own", label),
    golden: readBoolean(record, "golden", label),
  };
}

function parseMatchPlayer(value: unknown, label: string): LeagueMatchPlayer {
  const record = expectRecord(value, label);
  return {
    nick: readString(record, "nick", label),
    team: readTeamOrNull(record, "team", label),
    seconds: readNumber(record, "seconds", label),
    goals: readNumber(record, "goals", label),
    assists: readNumber(record, "assists", label),
    ownGoals: readNumber(record, "ownGoals", label),
    account: readBoolean(record, "account", label),
    pid: readNullableString(record, "pid", label),
  };
}

function parseMatch(value: unknown): LeagueMatch {
  const record = expectRecord(value, "match");
  const state = readEnum(record, "state", "match", MATCH_STATES);
  const match: LeagueMatch = {
    code: readString(record, "code", "match"),
    state,
    at: readNumber(record, "at", "match"),
    room: readString(record, "room", "match"),
  };

  const host = readOptionalString(record, "host", "match");
  if (host !== undefined) match.host = host;
  const source = readOptionalString(record, "source", "match");
  if (source !== undefined) match.source = source;
  if (record.field !== undefined) match.field = readString(record, "field", "match");
  if (record.map !== undefined) match.map = readNullableString(record, "map", "match");
  if (record.seconds !== undefined) match.seconds = readNumber(record, "seconds", "match");
  if (record.end !== undefined) match.end = readNullableString(record, "end", "match");
  if (record.overtime !== undefined) match.overtime = readBoolean(record, "overtime", "match");
  if (record.limits !== undefined) match.limits = parseLimits(record.limits, "match.limits");
  if (record.winner !== undefined) match.winner = readTeamOrNull(record, "winner", "match");
  if (record.score !== undefined) match.score = parseScore(record.score, "match.score");
  if (record.possession !== undefined) {
    match.possession = parsePossession(record.possession, "match.possession");
  }
  if (record.goals !== undefined) {
    match.goals = readArray(record, "goals", "match").map((goal, index) =>
      parseGoal(goal, `match.goals[${index}]`),
    );
  }
  if (record.players !== undefined) {
    match.players = readArray(record, "players", "match").map((player, index) =>
      parseMatchPlayer(player, `match.players[${index}]`),
    );
  }
  if (record.updated !== undefined) match.updated = readNumber(record, "updated", "match");

  if (state !== "stopped") {
    for (const key of ["field", "map", "seconds", "overtime", "limits", "score"] as const) {
      if (record[key] === undefined) {
        throw new Error(`match.${key} is required while the match is ${state}.`);
      }
    }
    if (record.goals === undefined) throw new Error("match.goals is required.");
    if (record.players === undefined) throw new Error("match.players is required.");
  }
  return match;
}

function parseSummary(value: unknown, index: number): LeagueMatchSummary {
  const label = `matches[${index}]`;
  const record = expectRecord(value, label);
  const summary: LeagueMatchSummary = {
    state: readEnum(record, "state", label, MATCH_STATES),
    at: readNumber(record, "at", label),
    room: readString(record, "room", label),
  };
  if (record.field !== undefined) summary.field = readString(record, "field", label);
  if (record.map !== undefined) summary.map = readNullableString(record, "map", label);
  if (record.score !== undefined) summary.score = parseScore(record.score, `${label}.score`);
  if (record.winner !== undefined) summary.winner = readTeamOrNull(record, "winner", label);
  if (record.seconds !== undefined) summary.seconds = readNumber(record, "seconds", label);
  return summary;
}

function parseLiveMatch(value: unknown): LeagueLiveMatch {
  const record = expectRecord(value, "live");
  const live: LeagueLiveMatch = {
    state: readEnum(record, "state", "live", LIVE_STATES),
  };
  if (record.field !== undefined) live.field = readString(record, "field", "live");
  if (record.map !== undefined) live.map = readNullableString(record, "map", "live");
  if (record.seconds !== undefined) live.seconds = readNumber(record, "seconds", "live");
  if (record.overtime !== undefined) live.overtime = readBoolean(record, "overtime", "live");
  if (record.limits !== undefined) live.limits = parseLimits(record.limits, "live.limits");
  if (record.score !== undefined) live.score = parseScore(record.score, "live.score");
  if (record.possession !== undefined) {
    live.possession = parsePossession(record.possession, "live.possession");
  }
  if (record.goals !== undefined) {
    live.goals = readArray(record, "goals", "live").map((goal, index) =>
      parseGoal(goal, `live.goals[${index}]`),
    );
  }
  if (record.players !== undefined) {
    live.players = readArray(record, "players", "live").map((player, index) =>
      parseMatchPlayer(player, `live.players[${index}]`),
    );
  }
  return live;
}

function normaliseBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim();
  if (trimmed.length === 0) throw invalidRequest("baseUrl cannot be empty.");
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("unsupported protocol");
    }
    return trimmed;
  } catch (error) {
    throw invalidRequest(`baseUrl must be an absolute http(s) URL: ${String(error)}`);
  }
}

/** Independent client for the official read-only League HTTP API. */
export class RosikBallLeagueClient {
  private readonly config: HttpClientOptions;

  public constructor(options: HttpClientOptions = {}) {
    this.config = {
      ...options,
      baseUrl: normaliseBaseUrl(options.baseUrl ?? "https://rosikball.com"),
    };
  }

  public async getMatch(code: string, options: HttpRequestOptions = {}): Promise<LeagueMatch> {
    const cleanCode = code.trim();
    if (cleanCode.length === 0) throw invalidRequest("match code cannot be empty.");
    const body = await requestJson(
      this.config,
      `/api/league/matches/${encodeURIComponent(cleanCode)}`,
      undefined,
      options,
    );
    try {
      return parseMatch(body.match);
    } catch (error) {
      throw new RosikBallHttpError("The RosikBall League API returned an invalid match.", {
        url: `${this.config.baseUrl ?? ""}/api/league/matches`,
        cause: error,
      });
    }
  }

  public async getMatches(
    query: LeagueMatchesQuery,
    options: HttpRequestOptions = {},
  ): Promise<LeagueMatchesResult> {
    const room = query.room.trim();
    if (room.length === 0) throw invalidRequest("room code cannot be empty.");
    const limit = query.limit ?? 20;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw invalidRequest("limit must be an integer between 1 and 100.");
    }
    const body = await requestJson(
      this.config,
      "/api/league/matches",
      { room, limit },
      options,
    );
    try {
      const matches = readArray(body, "matches", "response").map(parseSummary);
      return { room: readString(body, "room", "response"), matches };
    } catch (error) {
      throw new RosikBallHttpError("The RosikBall League API returned an invalid match list.", {
        url: `${this.config.baseUrl ?? ""}/api/league/matches`,
        cause: error,
      });
    }
  }

  public async getLive(
    room: string,
    options: HttpRequestOptions = {},
  ): Promise<LeagueLiveResult> {
    const cleanRoom = room.trim();
    if (cleanRoom.length === 0) throw invalidRequest("room code cannot be empty.");
    const body = await requestJson(
      this.config,
      "/api/league/live",
      { room: cleanRoom },
      options,
    );
    try {
      return {
        room: readString(body, "room", "response"),
        open: readBoolean(body, "open", "response"),
        at: readNullableNumber(body, "at"),
        live:
          body.live === null || body.live === undefined ? null : parseLiveMatch(body.live),
      };
    } catch (error) {
      throw new RosikBallHttpError("The RosikBall League API returned an invalid live view.", {
        url: `${this.config.baseUrl ?? ""}/api/league/live`,
        cause: error,
      });
    }
  }
}

export type {
  LeagueGoal,
  LeagueLimits,
  LeagueLiveMatch,
  LeagueLiveResult,
  LeagueMatch,
  LeagueMatchesQuery,
  LeagueMatchesResult,
  LeagueMatchPlayer,
  LeagueMatchState,
  LeagueMatchSummary,
  LeaguePossession,
  LeagueScore,
};

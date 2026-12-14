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
  readNullableString,
  readOptionalBoolean,
  readOptionalNumber,
  readOptionalString,
  readString,
} from "../http/validate.js";
import type { PlayerProfile, PlayerSearchResult } from "./types.js";

function parsePositions(value: unknown, label: string): Array<string | null> | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new Error(`${label}.positions must be an array.`);
  return value.map((entry, index) => {
    if (entry === null) return null;
    if (typeof entry !== "string") {
      throw new Error(`${label}.positions[${index}] must be a string or null.`);
    }
    return entry;
  });
}

function parseSearchResult(value: unknown, index: number): PlayerSearchResult {
  const label = `players[${index}]`;
  const record = expectRecord(value, label);
  const result: PlayerSearchResult = {
    nick: readString(record, "nick", label),
    pid: readString(record, "pid", label),
  };
  const avatar = readOptionalString(record, "avatar", label);
  if (avatar !== undefined) result.avatar = avatar;
  const disc = readOptionalString(record, "disc", label);
  if (disc !== undefined) result.disc = disc;
  const discText = readOptionalString(record, "discText", label);
  if (discText !== undefined) result.discText = discText;
  if (record.country !== undefined) {
    result.country = readNullableString(record, "country", label);
  }
  const since = readOptionalNumber(record, "since", label);
  if (since !== undefined) result.since = since;
  const positions = parsePositions(record.positions, label);
  if (positions !== undefined) result.positions = positions;
  const premium = readOptionalBoolean(record, "premium", label);
  if (premium !== undefined) result.premium = premium;
  return result;
}

function parseProfile(value: unknown): PlayerProfile {
  const record = expectRecord(value, "profile");
  const profile: PlayerProfile = {
    ...record,
    nick: readString(record, "nick", "profile"),
    pid: readString(record, "pid", "profile"),
  };
  const avatar = readOptionalString(record, "avatar", "profile");
  if (avatar !== undefined) profile.avatar = avatar;
  const disc = readOptionalString(record, "disc", "profile");
  if (disc !== undefined) profile.disc = disc;
  const discText = readOptionalString(record, "discText", "profile");
  if (discText !== undefined) profile.discText = discText;
  if (record.country !== undefined) {
    profile.country = readNullableString(record, "country", "profile");
  }
  const since = readOptionalNumber(record, "since", "profile");
  if (since !== undefined) profile.since = since;
  const positions = parsePositions(record.positions, "profile");
  if (positions !== undefined) profile.positions = positions;
  const premium = readOptionalBoolean(record, "premium", "profile");
  if (premium !== undefined) profile.premium = premium;
  const self = readOptionalBoolean(record, "self", "profile");
  if (self !== undefined) profile.self = self;
  const relation = readOptionalString(record, "relation", "profile");
  if (relation !== undefined) profile.relation = relation;
  return profile;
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

/** Independent client for the official public player profile HTTP API. */
export class RosikBallPlayerClient {
  private readonly config: HttpClientOptions;

  public constructor(options: HttpClientOptions = {}) {
    this.config = {
      ...options,
      baseUrl: normaliseBaseUrl(options.baseUrl ?? "https://rosikball.com"),
    };
  }

  public async getProfile(
    nickname: string,
    options: HttpRequestOptions = {},
  ): Promise<PlayerProfile> {
    const nick = nickname.trim();
    if (nick.length === 0) throw invalidRequest("nickname cannot be empty.");
    const body = await requestJson(
      this.config,
      `/api/players/${encodeURIComponent(nick)}`,
      undefined,
      options,
    );
    try {
      return parseProfile(body.profile);
    } catch (error) {
      throw new RosikBallHttpError("The RosikBall player API returned an invalid profile.", {
        url: `${this.config.baseUrl ?? ""}/api/players`,
        cause: error,
      });
    }
  }

  public async search(
    query: string,
    options: HttpRequestOptions = {},
  ): Promise<PlayerSearchResult[]> {
    const term = query.trim();
    if (term.length === 0) throw invalidRequest("search query cannot be empty.");
    const body = await requestJson(
      this.config,
      "/api/players",
      { q: term },
      options,
    );
    try {
      return readArray(body, "players", "response").map(parseSearchResult);
    } catch (error) {
      throw new RosikBallHttpError("The RosikBall player API returned an invalid search result.", {
        url: `${this.config.baseUrl ?? ""}/api/players`,
        cause: error,
      });
    }
  }

  public searchPlayers(
    query: string,
    options: HttpRequestOptions = {},
  ): Promise<PlayerSearchResult[]> {
    return this.search(query, options);
  }
}

export type { PlayerProfile, PlayerSearchResult };

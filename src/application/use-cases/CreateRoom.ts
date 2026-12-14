import type { RoomConfig, RoomInfo } from "../../domain/entities/RoomInfo.js";
import { InvalidRoomConfigError, RoomCreationError } from "../../domain/errors/SdkError.js";
import { parseRoomInfo } from "../mappers/room.js";
import type { RepConnectionPort } from "../ports/RepConnectionPort.js";

const ROOM_FIELDS = new Set<string>([
  "classic",
  "easy",
  "small",
  "big",
  "rounded",
  "bigeasy",
  "bigrounded",
  "futsal",
  "futsalbig",
  "sixman",
  "basketball",
  "night",
  "floodlights",
  "skilltraining",
]);

const DISCORD_INVITE_PATTERN =
  /^(?:https?:\/\/)?(?:discord\.gg\/[A-Za-z0-9-]{2,64}|discord(?:app)?\.com\/invite\/[A-Za-z0-9-]{2,64})$/;

function readDiscord(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length > 255 ||
    value.includes("\u0000") ||
    (value !== "" && !DISCORD_INVITE_PATTERN.test(value))
  ) {
    throw new InvalidRoomConfigError(
      'discord must be empty or a Discord invite (discord.gg/… or discord.com/invite/…).',
    );
  }
  return value;
}

function readField(value: unknown): string {
  if (typeof value !== "string" || !ROOM_FIELDS.has(value)) {
    throw new InvalidRoomConfigError("field must be a known built-in field id.");
  }
  return value;
}

function readPlatform(value: unknown): "all" | "web" | "app" | undefined {
  if (value === undefined) return undefined;
  if (value === "all" || value === "web" || value === "app") return value;
  throw new InvalidRoomConfigError('platforms must be "all", "web" or "app".');
}

export function validateRoomConfig(config: RoomConfig): RoomConfig {
  if (typeof config !== "object" || config === null) {
    throw new InvalidRoomConfigError("Room configuration must be an object.");
  }
  const rawName = config.roomName !== undefined ? config.roomName : config.name;
  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (name.length === 0 || name.length > 32) {
    throw new InvalidRoomConfigError("Room name must be a non-empty string (max 32 characters).");
  }

  const maxPlayers = config.maxPlayers;
  if (
    maxPlayers !== undefined &&
    (typeof maxPlayers !== "number" || !Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 24)
  ) {
    throw new InvalidRoomConfigError("maxPlayers must be an integer between 2 and 24.");
  }

  if (
    config.password !== undefined &&
    (typeof config.password !== "string" ||
      config.password.length > 64 ||
      config.password.includes("\u0000"))
  ) {
    throw new InvalidRoomConfigError(
      "password must be a string without NUL characters (max 64 characters).",
    );
  }
  if (config.public !== undefined && typeof config.public !== "boolean") {
    throw new InvalidRoomConfigError("public must be a boolean.");
  }
  if (config.teamsLock !== undefined && typeof config.teamsLock !== "boolean") {
    throw new InvalidRoomConfigError("teamsLock must be a boolean.");
  }
  if (config.league !== undefined && typeof config.league !== "boolean") {
    throw new InvalidRoomConfigError("league must be a boolean.");
  }
  if (config.noPlayer !== undefined && typeof config.noPlayer !== "boolean") {
    throw new InvalidRoomConfigError("noPlayer must be a boolean.");
  }
  const field = config.field !== undefined ? readField(config.field) : undefined;
  const discord = config.discord !== undefined ? readDiscord(config.discord) : undefined;
  if (config.playerName !== undefined && (typeof config.playerName !== "string" || config.playerName.length > 32)) {
    throw new InvalidRoomConfigError("playerName must be a string of at most 32 characters.");
  }
  if (config.timeLimit !== undefined && (typeof config.timeLimit !== "number" || !Number.isFinite(config.timeLimit) || config.timeLimit < 0)) {
    throw new InvalidRoomConfigError("timeLimit must be a non-negative number.");
  }
  if (config.scoreLimit !== undefined && (typeof config.scoreLimit !== "number" || !Number.isInteger(config.scoreLimit) || config.scoreLimit < 0)) {
    throw new InvalidRoomConfigError("scoreLimit must be a non-negative integer.");
  }
  if (config.admins !== undefined) {
    if (!Array.isArray(config.admins) || config.admins.some((id) => typeof id !== "string" || id.length === 0)) {
      throw new InvalidRoomConfigError("admins must be an array of non-empty player ids.");
    }
  }
  const platforms = readPlatform(config.platforms);

  return {
    name,
    ...(maxPlayers !== undefined ? { maxPlayers } : {}),
    ...(config.password !== undefined ? { password: config.password } : {}),
    ...(config.public !== undefined ? { public: config.public } : {}),
    ...(field !== undefined ? { field } : {}),
    ...(config.map !== undefined ? { map: config.map } : {}),
    ...(config.timeLimit !== undefined ? { timeLimit: config.timeLimit } : {}),
    ...(config.scoreLimit !== undefined ? { scoreLimit: config.scoreLimit } : {}),
    ...(config.teamsLock !== undefined ? { teamsLock: config.teamsLock } : {}),
    ...(discord !== undefined ? { discord } : {}),
    ...(platforms !== undefined ? { platforms } : {}),
    ...(config.league !== undefined ? { league: config.league } : {}),
    ...(config.admins !== undefined ? { admins: [...config.admins] } : {}),
    ...(config.playerName !== undefined ? { playerName: config.playerName } : {}),
    ...(config.noPlayer !== undefined ? { noPlayer: config.noPlayer } : {}),
  };
}

/**
 * Creates the single room owned by the engine. The public configuration is
 * mapped to the verified REP/host field names.
 */
export class CreateRoomUseCase {
  public constructor(private readonly connection: RepConnectionPort) {}

  public async execute(config: RoomConfig): Promise<RoomInfo> {
    const validated = validateRoomConfig(config);
    try {
      const result = await this.connection.request("room.create", {
        roomName: validated.name,
        ...(validated.maxPlayers !== undefined ? { maxPlayers: validated.maxPlayers } : {}),
        ...(validated.password !== undefined ? { password: validated.password } : {}),
        ...(validated.public !== undefined ? { public: validated.public } : {}),
        ...(validated.field !== undefined ? { field: validated.field } : {}),
        ...(validated.map !== undefined ? { map: validated.map } : {}),
        ...(validated.timeLimit !== undefined ? { timeLimit: validated.timeLimit } : {}),
        ...(validated.scoreLimit !== undefined ? { scoreLimit: validated.scoreLimit } : {}),
        ...(validated.teamsLock !== undefined ? { teamsLock: validated.teamsLock } : {}),
        ...(validated.discord !== undefined ? { discord: validated.discord } : {}),
        ...(validated.platforms !== undefined ? { platforms: validated.platforms } : {}),
        ...(validated.league !== undefined ? { league: validated.league } : {}),
        ...(validated.admins !== undefined ? { admins: validated.admins } : {}),
        ...(validated.playerName !== undefined ? { playerName: validated.playerName } : {}),
        ...(validated.noPlayer !== undefined ? { noPlayer: validated.noPlayer } : {}),
      });
      return parseRoomInfo(result);
    } catch (error) {
      const code = readErrorCode(error);
      if (code === "ROOM_ALREADY_EXISTS") {
        throw new RoomCreationError("The engine already owns an active room.", { cause: error });
      }
      if (code === "INVALID_PARAMS") {
        throw new InvalidRoomConfigError("The engine rejected the room configuration.", { cause: error });
      }
      if (error instanceof RoomCreationError || error instanceof InvalidRoomConfigError) throw error;
      throw new RoomCreationError("The RosikBall host could not create the room.", { cause: error });
    }
  }
}

function readErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const repCode = (error as { repCode?: unknown }).repCode;
  if (typeof repCode === "string") return repCode;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

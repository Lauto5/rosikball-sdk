import type { RoomConfig, RoomInfo } from "../../domain/entities/RoomInfo.js";
import { InvalidRoomConfigError, RoomCreationError } from "../../domain/errors/SdkError.js";
import { parseRoomInfo } from "../mappers/room.js";
import type { RepConnectionPort } from "../ports/RepConnectionPort.js";

export function validateRoomConfig(config: RoomConfig): RoomConfig {
  if (typeof config !== "object" || config === null) {
    throw new InvalidRoomConfigError("Room configuration must be an object.");
  }
  const name = typeof config.name === "string" ? config.name.trim() : "";
  if (name.length === 0 || name.length > 32) {
    throw new InvalidRoomConfigError("Room name must be a non-empty string (max 32 characters).");
  }

  const maxPlayers = config.maxPlayers;
  if (
    maxPlayers !== undefined &&
    (typeof maxPlayers !== "number" || !Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 64)
  ) {
    throw new InvalidRoomConfigError("maxPlayers must be an integer between 2 and 64.");
  }

  if (config.password !== undefined && (typeof config.password !== "string" || config.password.length > 32)) {
    throw new InvalidRoomConfigError("password must be a string of at most 32 characters.");
  }
  if (config.public !== undefined && typeof config.public !== "boolean") {
    throw new InvalidRoomConfigError("public must be a boolean.");
  }

  return {
    name,
    ...(maxPlayers !== undefined ? { maxPlayers } : {}),
    ...(config.password !== undefined ? { password: config.password } : {}),
    ...(config.public !== undefined ? { public: config.public } : {}),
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

import type { Player } from "../../domain/entities/Player.js";
import type { RoomInfo } from "../../domain/entities/RoomInfo.js";
import { EngineRequestError } from "../../domain/errors/SdkError.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseRoomInfo(value: unknown): RoomInfo {
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid room snapshot.");
  }
  const { roomCode, roomLink, gameRunning, playerCount } = value;
  if (typeof roomCode !== "string" || roomCode.length === 0 || roomCode.length > 64) {
    throw new EngineRequestError("The engine returned a room snapshot without a valid code.");
  }
  if (roomLink !== null && (typeof roomLink !== "string" || roomLink.length > 2_048)) {
    throw new EngineRequestError("The engine returned a room snapshot with an invalid link.");
  }
  if (typeof gameRunning !== "boolean") {
    throw new EngineRequestError("The engine returned a room snapshot without a valid game state.");
  }
  if (typeof playerCount !== "number" || !Number.isSafeInteger(playerCount) || playerCount < 0) {
    throw new EngineRequestError("The engine returned a room snapshot without a valid player count.");
  }
  return { roomCode, roomLink, gameRunning, playerCount };
}

export function parsePlayer(value: unknown): Player {
  if (!isRecord(value)) {
    throw new EngineRequestError("The engine returned an invalid player snapshot.");
  }
  const { id, name, team, admin, owner, bot, verified } = value;
  if (typeof id !== "string" || id.length === 0) {
    throw new EngineRequestError("The engine returned a player without a valid id.");
  }
  if (typeof name !== "string" || typeof team !== "string") {
    throw new EngineRequestError("The engine returned a player with invalid text fields.");
  }
  if (
    typeof admin !== "boolean" ||
    typeof owner !== "boolean" ||
    typeof bot !== "boolean" ||
    typeof verified !== "boolean"
  ) {
    throw new EngineRequestError("The engine returned a player with invalid flags.");
  }
  return { id, name, team, admin, owner, bot, verified };
}

export function parsePlayers(value: unknown): Player[] {
  if (!Array.isArray(value)) {
    throw new EngineRequestError("The engine returned an invalid player list.");
  }
  return value.map(parsePlayer);
}

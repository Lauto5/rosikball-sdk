export type RepEventDeliveryClass = "critical" | "normal" | "high-frequency";

/**
 * Events that change identity, membership, lifecycle or authoritative score
 * state. They must not be dropped silently when a client is slow.
 */
const CRITICAL_EVENTS: ReadonlySet<string> = new Set([
  "room.link",
  "room.playerJoin",
  "room.playerLeave",
  "room.playerKicked",
  "room.playerTeamChange",
  "room.playerAdminChange",
  "room.playerAfkChange",
  "room.teamsLockChange",
  "room.leagueChange",
  "room.leagueMatchStart",
  "room.matchPublished",
  "room.gameStart",
  "room.gameStop",
  "room.gamePause",
  "room.gameUnpause",
  "room.stadiumChange",
  "room.teamGoal",
  "room.teamVictory",
  "room.timer",
  "room.playerSuspensionEnd",
]);

/**
 * Replayable/state-like events that may arrive many times per second. These
 * are the only events the transport is allowed to discard under backpressure.
 */
const HIGH_FREQUENCY_EVENTS: ReadonlySet<string> = new Set([
  "room.gameTick",
  "room.playerInput",
  "room.playerButton",
  "room.playerActivity",
  "room.playerContact",
]);

export function classifyRepEvent(event: string): RepEventDeliveryClass {
  if (CRITICAL_EVENTS.has(event)) return "critical";
  if (HIGH_FREQUENCY_EVENTS.has(event)) return "high-frequency";
  return "normal";
}

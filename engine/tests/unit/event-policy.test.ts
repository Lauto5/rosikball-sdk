import { describe, expect, it } from "vitest";

import { classifyRepEvent } from "../../src/transport/websocket/eventPolicy.js";

describe("REP event delivery policy", () => {
  it("classifies all critical state events as non-droppable", () => {
    for (const event of [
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
    ]) {
      expect(classifyRepEvent(event), event).toBe("critical");
    }
  });

  it("classifies replaceable high-frequency events as droppable", () => {
    for (const event of [
      "room.gameTick",
      "room.playerInput",
      "room.playerButton",
      "room.playerActivity",
      "room.playerContact",
    ]) {
      expect(classifyRepEvent(event), event).toBe("high-frequency");
    }
  });

  it("treats the remaining implemented events as normal", () => {
    expect(classifyRepEvent("room.playerChat")).toBe("normal");
    expect(classifyRepEvent("room.playerBallKick")).toBe("normal");
    expect(classifyRepEvent("room.unknownFutureEvent")).toBe("normal");
  });
});

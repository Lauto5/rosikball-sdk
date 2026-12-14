import { describe, expect, it, vi } from "vitest";

import { RoomEventBridge } from "../../src/room/eventBridge.js";
import type { RoomRuntimeEvent } from "../../src/room/events.js";
import type { RosikPlayer, RosikRoom } from "../../src/runtime/host/host.types.js";

const player: RosikPlayer = {
  id: "p1",
  name: "Player",
  team: "red",
  admin: true,
  owner: false,
  bot: false,
  verified: false,
};

function createRoom(overrides: Partial<RosikRoom> = {}): RosikRoom {
  return {
    getRoomCode: () => "ABCDE",
    getRoomLink: () => "https://example.test/?join=ABCDE",
    isGameRunning: () => false,
    getPlayerList: () => [player],
    ...overrides,
  };
}

describe("RoomEventBridge", () => {
  it("maps official callbacks to serializable REP events", () => {
    const room = createRoom();
    const events: RoomRuntimeEvent[] = [];
    const bridge = new RoomEventBridge(room, (event) => events.push(event));
    bridge.attach();

    room.onPlayerJoin?.(player);
    room.onPlayerLeave?.(player, "left");
    room.onPlayerTeamChange?.(player, null);
    room.onPlayerAdminChange?.(player, player);
    room.onGameStart?.(player);
    room.onGameStop?.(null);
    room.onGamePause?.(player);
    room.onGameUnpause?.(null);
    bridge.detach();

    const snapshot = {
      id: "p1",
      name: "Player",
      team: "red",
      avatar: null,
      admin: true,
      bot: false,
      color: null,
      look: null,
      card: null,
      badges: null,
      suspended: null,
      verified: false,
      account: null,
      auth: null,
      conn: null,
      input: 0,
      country: null,
      platform: null,
      afk: false,
      watchingAd: false,
      captain: null,
      roomAdmin: false,
      position: null,
      owner: false,
    };

    expect(events).toEqual([
      { event: "room.playerJoin", data: snapshot },
      { event: "room.playerLeave", data: { player: snapshot, reason: "left" } },
      { event: "room.playerTeamChange", data: { player: snapshot, byPlayer: null } },
      { event: "room.playerAdminChange", data: { player: snapshot, byPlayer: snapshot } },
      { event: "room.gameStart", data: { player: snapshot } },
      { event: "room.gameStop", data: { player: null } },
      { event: "room.gamePause", data: { player: snapshot } },
      { event: "room.gameUnpause", data: { player: null } },
    ]);
  });

  it("maps the full official event surface", () => {
    const room = createRoom();
    const events: RoomRuntimeEvent[] = [];
    const bridge = new RoomEventBridge(room, (event) => events.push(event));
    bridge.attach();

    room.onRoomLink?.("https://example.test/?join=ABCDE", "ABCDE");
    room.onPlayerKicked?.(player, "spam", true, player);
    room.onPlayerChat?.(player, "hi", { scope: "private", to: player });
    room.onPlayerAfkChange?.(player, true, "idle");
    room.onTeamsLockChange?.(true, player);
    room.onLeagueChange?.(true, player);
    room.onLeagueMatchStart?.("M1");
    room.onMatchPublished?.("M1", { state: "final" });
    room.onStadiumChange?.("Big", player);
    room.onKickRateLimitSet?.(2, 1, 0, player);
    room.onTeamGoal?.("red", player, null, false, { goal: 0, x: 1, y: 2, z: 3 });
    room.onPlayerBallKick?.(player, { id: "b1" });
    room.onPlayerBallTouch?.(player, { id: "b1" });
    room.onTeamVictory?.({ winner: "red", red: 2, blue: 1 });
    room.onPositionsReset?.();
    room.onGameTick?.(42);
    room.onPlayerEnergyPad?.(player, { pad: 1, amount: 5 });
    room.onTimer?.("t1");
    room.onBallArea?.({ id: "b1" }, { id: "a1" }, true, {
      x: 0,
      y: 0,
      z: 0,
      edge: "x+",
      lastTouch: player,
    });
    room.onPlayerArea?.(player, { id: "a1" }, false, {
      x: 0,
      y: 0,
      z: 0,
      edge: "side",
    });
    room.onPlayerButton?.(player, "kick", true, 0);
    room.onPlayerInput?.(player, { up: true });
    room.onPlayerActivity?.(player);
    room.onPlayerContact?.(player, player, { speed: 3 });
    room.onPlayerSuspensionEnd?.(player, true);
    room.onPlayerWallJump?.(player);
    bridge.detach();

    expect(events.map((event) => event.event)).toEqual([
      "room.link",
      "room.playerKicked",
      "room.playerChat",
      "room.playerAfkChange",
      "room.teamsLockChange",
      "room.leagueChange",
      "room.leagueMatchStart",
      "room.matchPublished",
      "room.stadiumChange",
      "room.kickRateLimitSet",
      "room.teamGoal",
      "room.playerBallKick",
      "room.playerBallTouch",
      "room.teamVictory",
      "room.positionsReset",
      "room.gameTick",
      "room.playerEnergyPad",
      "room.timer",
      "room.ballArea",
      "room.playerArea",
      "room.playerButton",
      "room.playerInput",
      "room.playerActivity",
      "room.playerContact",
      "room.playerSuspensionEnd",
      "room.playerWallJump",
    ]);
    expect(events[0]).toEqual({ event: "room.link", data: { link: "https://example.test/?join=ABCDE", code: "ABCDE" } });
    expect(events[1]).toMatchObject({
      event: "room.playerKicked",
      data: { reason: "spam", ban: true },
    });
    expect(events[2]).toMatchObject({
      event: "room.playerChat",
      data: { text: "hi", scope: "private" },
    });
    expect(events[10]).toMatchObject({
      event: "room.teamGoal",
      data: { team: "red", ownGoal: false, where: { goal: 0, x: 1, y: 2, z: 3 } },
    });
    expect(events[19]).toMatchObject({
      event: "room.playerArea",
      data: { inside: false, at: { edge: "side" } },
    });
  });

  it("preserves existing callbacks and restores them on detach", () => {
    const original = vi.fn();
    const room = createRoom({ onPlayerJoin: original });
    const bridge = new RoomEventBridge(room, () => undefined);
    bridge.attach();

    room.onPlayerJoin?.(player);
    expect(original).toHaveBeenCalledWith(player);

    bridge.detach();
    expect(room.onPlayerJoin).toBe(original);
  });
});

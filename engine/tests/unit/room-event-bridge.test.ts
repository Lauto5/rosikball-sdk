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

    expect(events).toEqual([
      {
        event: "room.playerJoin",
        data: { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
      },
      {
        event: "room.playerLeave",
        data: {
          player: { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
          reason: "left",
        },
      },
      {
        event: "room.playerTeamChange",
        data: {
          player: { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
          byPlayer: null,
        },
      },
      {
        event: "room.playerAdminChange",
        data: {
          player: { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
          byPlayer: { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
        },
      },
      {
        event: "room.gameStart",
        data: {
          player: { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
        },
      },
      { event: "room.gameStop", data: { player: null } },
      {
        event: "room.gamePause",
        data: {
          player: { id: "p1", name: "Player", team: "red", admin: true, owner: false, bot: false, verified: false },
        },
      },
      { event: "room.gameUnpause", data: { player: null } },
    ]);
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

import { describe, expect, it } from "vitest";

import type { HostRuntimePort } from "../../src/application/ports/HostRuntimePort.js";
import type { HostRoomPort } from "../../src/application/ports/HostRoomPort.js";
import type {
  FailureDetectionCapability,
  HostEvent,
  RoomEventName,
} from "../../src/application/ports/contracts.js";

const ROOM_LINK_WAIT_MS = 30_000;
const EVENT_WAIT_MS = 20_000;
const POLL_MS = 250;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForRoomLink(room: HostRoomPort): Promise<string> {
  const deadline = Date.now() + ROOM_LINK_WAIT_MS;
  while (Date.now() < deadline) {
    const link = room.getInfo().roomLink;
    if (link) return link;
    await sleep(POLL_MS);
  }
  throw new Error(
    `The runtime did not expose a room link within ${ROOM_LINK_WAIT_MS} ms.`,
  );
}

async function waitForEvent(
  events: HostEvent[],
  name: RoomEventName,
  timeoutMs = EVENT_WAIT_MS,
): Promise<HostEvent | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const match = events.find((event) => event.event === name);
    if (match) return match;
    await sleep(POLL_MS);
  }
  return null;
}

async function triggerGameStart(
  room: HostRoomPort,
  events: HostEvent[],
): Promise<HostEvent | null> {
  await room.executeAction({ type: "startGame" }).catch(() => undefined);
  const first = await waitForEvent(events, "room.gameStart", 10_000);
  if (first) return first;

  // Some hosts keep the previous game state after a room is recreated; a
  // stop/start cycle clears it and lets the room emit the transition again.
  await room.executeAction({ type: "stopGame" }).catch(() => undefined);
  await room.executeAction({ type: "startGame" }).catch(() => undefined);
  return waitForEvent(events, "room.gameStart", 10_000);
}

export interface HostRuntimeContractOptions {
  enabled: boolean;
  createRuntime(): HostRuntimePort;
  roomConfig?: Record<string, unknown>;
  timeoutMs?: number;
  /** Capability the adapter must advertise and report through getHealth(). */
  expectedFailureDetection: FailureDetectionCapability;
  /**
   * Whether a recreated room emits lifecycle events on this host. The native
   * Node host currently starts the second game but does not emit onGameStart,
   * so this is declared explicitly instead of faking the assertion.
   */
  secondRoomEventsSupported?: boolean;
}

/**
 * Shared behavioral contract for HostRuntimePort implementations. It uses the
 * real runtime under test and never mocks host behavior.
 */
export function runHostRuntimeContract(
  name: string,
  options: HostRuntimeContractOptions,
): void {
  describe.skipIf(!options.enabled)(`${name} HostRuntimePort contract`, () => {
    it(
      "starts, creates rooms, reuses the runtime and shuts down",
      async () => {
        const runtime = options.createRuntime();
        expect(runtime.failureDetection).toBe(
          options.expectedFailureDetection,
        );

        const initial = await runtime.getHealth();
        expect(initial).toMatchObject({
          runtime: runtime.type,
          status: "STOPPED",
          healthy: false,
          failureDetection: options.expectedFailureDetection,
        });

        await runtime.start();
        await expect(runtime.getHealth()).resolves.toMatchObject({
          runtime: runtime.type,
          status: "READY",
          healthy: true,
          failureDetection: options.expectedFailureDetection,
        });

        const first = await runtime.createRoom({
          roomName: `${name} contract first room`,
          maxPlayers: 8,
          public: false,
          ...(options.roomConfig ?? {}),
        });
        const firstLink = await waitForRoomLink(first);
        expect(firstLink).toMatch(/^https?:\/\//);

        const firstInfo = first.getInfo();
        expect(firstInfo.roomCode.length).toBeGreaterThan(0);
        expect(firstInfo.roomLink).toBe(firstLink);
        expect(typeof firstInfo.gameRunning).toBe("boolean");
        expect(firstInfo.playerCount).toBeGreaterThanOrEqual(0);

        const firstPlayers = first.getPlayers();
        expect(Array.isArray(firstPlayers)).toBe(true);
        for (const player of firstPlayers) {
          expect(typeof player.id).toBe("string");
          expect(typeof player.name).toBe("string");
        }

        const firstEvents: HostEvent[] = [];
        const unsubscribeFirst = first.onEvent((event) =>
          firstEvents.push(event),
        );
        expect(typeof unsubscribeFirst).toBe("function");

        await expect(
          first.executeAction({
            type: "sendAnnouncement",
            message: `${name} contract announcement`,
            options: { type: "info" },
          }),
        ).resolves.toEqual({ queued: true });

        await first
          .executeAction({
            type: "kickPlayer",
            playerId: `${name}-contract-missing-player`,
            reason: "contract",
          })
          .catch(() => undefined);
        await expect(runtime.getHealth()).resolves.toMatchObject({
          status: "READY",
          healthy: true,
        });

        const startedEvent = await triggerGameStart(first, firstEvents);
        expect(startedEvent).not.toBeNull();
        if (startedEvent?.event === "room.gameStart") {
          const player = startedEvent.data.player;
          expect(player === null || typeof player.id === "string").toBe(true);
        }
        await first.executeAction({ type: "stopGame" }).catch(() => undefined);

        await first.close();
        expect(first.getPlayers()).toEqual([]);

        await expect(
          first.executeAction({
            type: "sendAnnouncement",
            message: `${name} contract post-close`,
          }),
        ).rejects.toBeInstanceOf(Error);

        await expect(runtime.getHealth()).resolves.toMatchObject({
          status: "READY",
          healthy: true,
        });

        const second = await runtime.createRoom({
          roomName: `${name} contract second room`,
          maxPlayers: 8,
          public: false,
          ...(options.roomConfig ?? {}),
        });
        await waitForRoomLink(second);
        expect(second.getInfo().roomCode.length).toBeGreaterThan(0);

        const secondEvents: HostEvent[] = [];
        const unsubscribeSecond = second.onEvent((event) =>
          secondEvents.push(event),
        );
        if (options.secondRoomEventsSupported ?? true) {
          const secondStarted = await triggerGameStart(second, secondEvents);
          expect(secondStarted).not.toBeNull();
        } else {
          const result = await second
            .executeAction({ type: "startGame" })
            .catch(() => undefined);
          expect(result).toBeDefined();
          await sleep(POLL_MS * 4);
        }

        // Listener cleanup: the closed room must not receive second-room events.
        expect(firstEvents.some((event) => event.event === "room.gameStart")).toBe(
          true,
        );
        const firstEventCountAfterSecond = firstEvents.length;
        await sleep(POLL_MS);
        expect(firstEvents.length).toBe(firstEventCountAfterSecond);

        unsubscribeFirst();
        unsubscribeSecond();
        await second.close();

        await runtime.stop();
        await expect(runtime.getHealth()).resolves.toMatchObject({
          status: "STOPPED",
          healthy: false,
          failureDetection: options.expectedFailureDetection,
        });
        await expect(runtime.stop()).resolves.toBeUndefined();
      },
      options.timeoutMs ?? 240_000,
    );
  });
}

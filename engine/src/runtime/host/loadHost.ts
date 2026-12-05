import { pathToFileURL } from "node:url";

import { HostLoadingError, RoomCreationError } from "../../errors.js";
import type { HeadlessEnvironment } from "../environment/types.js";
import { prepareHostCache } from "./cache.js";
import type {
  HostLoaderOptions,
  RosikBallHost,
  RosikHostApi,
  RosikRoom,
  RosikRoomConfiguration,
} from "./host.types.js";

const DEFAULT_READY_TIMEOUT_MS = 120_000;
const DEFAULT_POLL_MS = 250;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRequirementsError(error: unknown): boolean {
  const message = String((error as Error | undefined)?.message ?? error);
  return (
    message.includes("Only file and data URLs are supported") ||
    message.includes("ERR_UNSUPPORTED_ESM_URL_SCHEME") ||
    message.includes("network imports")
  );
}

async function waitForHost(window: Record<string, unknown>, timeoutMs: number, pollMs: number): Promise<RosikHostApi> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const api = window.RosikRoom as RosikHostApi | undefined;
    if (api && typeof api.create === "function") return api;
    await sleep(pollMs);
  }
  throw new HostLoadingError(
    `The official host did not expose window.RosikRoom within ${timeoutMs} ms. ` +
      "The app may have failed to boot or a required browser API is missing.",
  );
}

function createHost(window: Record<string, unknown>, api: RosikHostApi): RosikBallHost {
  return {
    api,
    async createRoom(configuration: RosikRoomConfiguration): Promise<RosikRoom> {
      try {
        const room = api.create(configuration) as RosikRoom;
        if (!room || typeof room.getRoomCode !== "function") {
          throw new RoomCreationError("The official host returned an invalid room object.");
        }
        return room;
      } catch (error) {
        if (error instanceof RoomCreationError) throw error;
        throw new RoomCreationError("The official host failed to create a room.", { cause: error });
      }
    },
    async destroy(): Promise<void> {
      // The official host owns its own shutdown through the room's internal close
      // hook (invoked by RoomManager). The environment handles global cleanup.
    },
  };
}

/**
 * Loads and starts the official RosikBall application inside the provided
 * headless environment, returning a thin host API.
 */
export async function loadRosikBallHost(
  environment: HeadlessEnvironment,
  options: HostLoaderOptions = {},
): Promise<RosikBallHost> {
  const window = environment.createWindow() as Record<string, unknown>;

  if (options.search !== undefined) {
    const location = window.location as Record<string, unknown>;
    location.search = options.search;
    location.href = `${location.origin}${location.pathname}${options.search}`;
  }

  const cached = await prepareHostCache({
    ...(options.origin ? { origin: options.origin } : {}),
    ...(options.cacheDirectory ? { cacheDirectory: options.cacheDirectory } : {}),
  });

  const indexUrl = `${pathToFileURL(cached.indexPath).href}?engineRun=${Date.now()}`;
  try {
    await import(indexUrl);
  } catch (error) {
    if (isRequirementsError(error)) {
      throw new HostLoadingError(
        "The official host uses https ES modules. Run Node.js with --experimental-network-imports " +
          "(Node 20.19+) or provide a local mirror.",
        { cause: error },
      );
    }
    throw new HostLoadingError("Failed to import the official RosikBall bootstrap.", { cause: error });
  }

  const api = await waitForHost(
    window,
    options.readyTimeoutMs ?? DEFAULT_READY_TIMEOUT_MS,
    options.readyPollMs ?? DEFAULT_POLL_MS,
  );
  return createHost(window, api);
}

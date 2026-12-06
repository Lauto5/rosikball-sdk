import {
  createRepErrorResponse,
  createRepResponse,
  RepError,
  type RepRequest,
  type RepResponse,
} from "../../protocol/rep/index.js";
import type { RepEngineOperations } from "../types.js";

type MethodHandler = (params: unknown) => Promise<unknown> | unknown;

/**
 * REP v1 method table. Only the operations justified by the first vertical
 * slice are exposed; there is no generic reflection or host method access.
 */
export class RepRequestHandler {
  private readonly operations: RepEngineOperations;
  private readonly methods: ReadonlyMap<string, MethodHandler>;

  public constructor(operations: RepEngineOperations) {
    this.operations = operations;
    this.methods = new Map<string, MethodHandler>([
      ["engine.ping", () => ({ pong: true, timestamp: Date.now() })],
      ["engine.getStatus", () => this.operations.getStatus()],
      ["room.getInfo", () => {
        const info = this.operations.getRoomInfo();
        if (!info) throw new RepError("ROOM_NOT_FOUND", "There is no active room.");
        return info;
      }],
      ["room.getPlayers", () => {
        const players = this.operations.getPlayers();
        if (!players) throw new RepError("ROOM_NOT_FOUND", "There is no active room.");
        return players;
      }],
      ["room.close", async () => {
        if (!this.operations.getRoomInfo()) return { closed: false };
        await this.operations.closeRoom();
        return { closed: true };
      }],
    ]);
  }

  public hasMethod(method: string): boolean {
    return this.methods.has(method);
  }

  public async handle(request: RepRequest): Promise<RepResponse> {
    const handler = this.methods.get(request.method);
    if (!handler) {
      return createRepErrorResponse(
        request.id,
        new RepError("METHOD_NOT_FOUND", `Unknown REP method: ${request.method}.`).toPayload(),
      );
    }

    try {
      const result = await handler(request.params);
      return createRepResponse(request.id, result);
    } catch (error) {
      if (error instanceof RepError) {
        return createRepErrorResponse(request.id, error.toPayload());
      }
      return createRepErrorResponse(
        request.id,
        new RepError("INTERNAL_ERROR", "The engine failed to process the request.").toPayload(),
      );
    }
  }
}

export function createRepRequestHandler(operations: RepEngineOperations): RepRequestHandler {
  return new RepRequestHandler(operations);
}

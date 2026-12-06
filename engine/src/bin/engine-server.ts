import { RosikBallEngine } from "../Engine.js";
import {
  ENGINE_ERROR_MESSAGE,
  createEngineBootstrapMessage,
  isEngineShutdownMessage,
} from "../process/protocol.js";

function selectedRuntime(): "node" | "chromium" {
  const configured = process.env.ROSIKBALL_RUNTIME;
  if (
    configured === undefined ||
    configured === "" ||
    configured === "chromium"
  )
    return "chromium";
  if (configured === "node") return "node";
  throw new Error(
    `Unsupported ROSIKBALL_RUNTIME "${configured}". Use "chromium" or "node".`,
  );
}

let engine: RosikBallEngine | null = null;
let closing = false;

async function shutdown(code = 0): Promise<void> {
  if (closing) return;
  closing = true;
  try {
    await engine?.close();
  } catch {
    code = code === 0 ? 1 : code;
  }
  process.exit(code);
}

function send(message: unknown): void {
  if (typeof process.send === "function") {
    process.send(message);
    return;
  }
  const line = `##ROSIKBALL_ENGINE_BOOTSTRAP##${JSON.stringify(message)}`;
  process.stdout.write(`${line}\n`);
}

async function main(): Promise<void> {
  try {
    engine = new RosikBallEngine({
      search: "?headless=1",
      runtime: selectedRuntime(),
    });
    await engine.initialize();
    const server = await engine.startRepServer({ port: 0 });
    send(
      createEngineBootstrapMessage({
        host: "127.0.0.1",
        port: server.port,
        token: server.token,
        protocolVersion: 1,
      }),
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "The RosikBall Engine failed to start.";
    if (typeof process.send === "function") {
      process.send({ type: ENGINE_ERROR_MESSAGE, message } satisfies {
        type: string;
        message: string;
      });
    } else {
      process.stderr.write(`RosikBall Engine failed to start: ${message}\n`);
    }
    await shutdown(1);
  }
}

process.on("message", (message: unknown) => {
  if (isEngineShutdownMessage(message)) {
    void shutdown(0);
  }
});
process.once("disconnect", () => {
  void shutdown(0);
});
process.on("SIGTERM", () => {
  void shutdown(0);
});
process.on("SIGINT", () => {
  void shutdown(0);
});

void main();

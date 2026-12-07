import { NodeRuntime } from "../../src/index.js";
import { runHostRuntimeContract } from "../contracts/hostRuntimeContract.js";

const enabled = process.env.RUN_ENGINE_INTEGRATION === "1";

runHostRuntimeContract("Node", {
  enabled,
  expectedFailureDetection: "unsupported",
  secondRoomEventsSupported: false,
  createRuntime: () => new NodeRuntime({ search: "?headless=1" }),
  timeoutMs: 300_000,
});

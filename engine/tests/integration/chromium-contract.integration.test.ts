import { ChromiumRuntime, resolveChromiumExecutable } from "../../src/index.js";
import { runHostRuntimeContract } from "../contracts/hostRuntimeContract.js";

const enabled = process.env.RUN_CHROMIUM_INTEGRATION === "1";

runHostRuntimeContract("Chromium", {
  enabled,
  expectedFailureDetection: "guaranteed",
  createRuntime: () =>
    new ChromiumRuntime({
      executablePath: resolveChromiumExecutable(
        process.env.ROSIKBALL_CHROMIUM_EXECUTABLE,
      ),
      roomLinkTimeoutMs: 60_000,
    }),
});

import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import type { AnyRecord, ScriptLoader } from "./dom.js";

const require = createRequire(import.meta.url);

function moduleNameFromUrl(src: string): string {
  const file = src.split("/").pop() ?? "";
  const base = file.replace(/\.(c|m)?js$/i, "");
  const normalized = base.replace(/\.wasm$/i, "");
  if (/^ammo$/i.test(normalized)) return "Ammo";
  return normalized;
}

/**
 * PlayCanvas loads Emscripten glue with a `<script>` element. The official host
 * only does this for Ammo, so we execute the cached CommonJS glue with `require`
 * and expose the factory on `window[moduleName]`.
 */
export function createAmmoScriptLoader(getWindow: () => AnyRecord): ScriptLoader {
  return async (src: string): Promise<void> => {
    if (!src.startsWith("file://")) {
      throw new Error(`Refusing to execute non-local script from the headless runtime: ${src}`);
    }
    const filename = fileURLToPath(src);
    const exported = require(filename) as AnyRecord | (() => unknown);
    const factory = typeof exported === "function" ? exported : (exported.default as () => unknown);
    if (typeof factory !== "function") {
      throw new Error(`Script did not export a callable module factory: ${filename}`);
    }
    const window = getWindow();
    window[moduleNameFromUrl(src)] = factory;
  };
}

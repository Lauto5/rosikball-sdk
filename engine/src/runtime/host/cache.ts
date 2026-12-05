import { createHash } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { HostLoadingError } from "../../errors.js";

const BOOTSTRAP_FILES = ["index.mjs", "__settings__.mjs", "__modules__.mjs"] as const;

export interface HostCacheOptions {
  origin?: string;
  cacheDirectory?: string;
  /** Re-download the small bootstrap files even if they exist. */
  refresh?: boolean;
}

export interface CachedHost {
  directory: string;
  indexPath: string;
  origin: string;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function downloadText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new HostLoadingError(`Failed to download ${url}: HTTP ${response.status}`);
  return response.text();
}

async function downloadBinary(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new HostLoadingError(`Failed to download ${url}: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

function cacheDirectoryFor(origin: string): string {
  const hash = createHash("sha256").update(origin).digest("hex").slice(0, 12);
  return join(tmpdir(), "rosikball-engine", hash);
}

function extractConst(source: string, name: string): string | null {
  const match = new RegExp(`const\\s+${name}\\s*=\\s*["']([^"']*)["']`).exec(source);
  return match ? match[1] : null;
}

function absoluteUrl(origin: string, value: string): string {
  if (/^[a-z]+:\/\//i.test(value)) return value;
  return `${origin}/${value.replace(/^\.?\//, "")}`;
}

function replaceConst(source: string, name: string, value: string): string {
  const replacement = `const ${name} = ${JSON.stringify(value)};`;
  const pattern = new RegExp(`const\\s+${name}\\s*=\\s*["'][^"']*["'];`);
  if (!pattern.test(source)) throw new HostLoadingError(`Could not find ${name} in the official bootstrap.`);
  return source.replace(pattern, replacement);
}

function rewritePreloadModules(settings: string, glueFile: string, wasmFile: string): string {
  const pattern = /const PRELOAD_MODULES = \[[\s\S]*?\n\];/;
  if (!pattern.test(settings)) throw new HostLoadingError("Could not find PRELOAD_MODULES in the official bootstrap.");
  const glueUrl = pathToFileURL(glueFile).href;
  const wasmUrl = pathToFileURL(wasmFile).href;
  const block = [
    "const PRELOAD_MODULES = [",
    "    {",
    "        'moduleName': 'Ammo',",
    `        'glueUrl': ${JSON.stringify(glueUrl)},`,
    `        'wasmUrl': ${JSON.stringify(wasmUrl)},`,
    `        'fallbackUrl': ${JSON.stringify(glueUrl)},`,
    "        'preload': true",
    "    }",
    "];",
  ].join("\n");
  return settings.replace(pattern, block);
}

function rewriteModuleResolver(source: string): string {
  const original = [
    "WasmModule.setConfig(m.moduleName, {",
    "                    glueUrl: urlPrefix + m.glueUrl,",
    "                    wasmUrl: urlPrefix + m.wasmUrl,",
    "                    fallbackUrl: urlPrefix + m.fallbackUrl",
    "                });",
  ].join("\n");
  const replacement = [
    "const resolveUrl = (u) => /^[a-z]+:\\/\\//i.test(u) || u.startsWith('/') ? u : urlPrefix + u;",
    "                WasmModule.setConfig(m.moduleName, {",
    "                    glueUrl: resolveUrl(m.glueUrl),",
    "                    wasmUrl: resolveUrl(m.wasmUrl),",
    "                    fallbackUrl: resolveUrl(m.fallbackUrl)",
    "                });",
  ].join("\n");
  if (!source.includes(original)) throw new HostLoadingError("Could not patch the official WASM module loader.");
  return source.replace(original, replacement);
}

function rewritePlayCanvasImport(source: string, origin: string): string {
  return source.replace(
    /(from\s+)["']\.\/playcanvas-stable\.min\.mjs["']/g,
    `$1${JSON.stringify(`${origin}/js/playcanvas-stable.min.mjs`)}`,
  );
}

/**
 * Downloads the official bootstrap files (never the whole host bundle), rewrites
 * only the minimum required wiring, and stores them in a temporary cache.
 * Official application scripts, scenes and assets remain loaded from the origin.
 */
export async function prepareHostCache(options: HostCacheOptions = {}): Promise<CachedHost> {
  const origin = (options.origin ?? "https://rosikball.com").replace(/\/+$/, "");
  const directory = options.cacheDirectory ?? cacheDirectoryFor(origin);
  const jsDirectory = join(directory, "js");
  const originalDirectory = join(directory, "original");

  try {
    await mkdir(jsDirectory, { recursive: true });
    await mkdir(originalDirectory, { recursive: true });

    const files = new Map<string, string>();
    for (const name of BOOTSTRAP_FILES) {
      const url = `${origin}/js/${name}`;
      const cached = join(originalDirectory, name);
      if (!options.refresh && (await exists(cached))) {
        files.set(name, await readFile(cached, "utf8"));
      } else {
        const content = await downloadText(url);
        await writeFile(cached, content);
        files.set(name, content);
      }
    }

    const settingsOriginal = files.get("__settings__.mjs");
    const modulesOriginal = files.get("__modules__.mjs");
    const indexOriginal = files.get("index.mjs");
    if (!settingsOriginal || !modulesOriginal || !indexOriginal) {
      throw new HostLoadingError("Official bootstrap files are incomplete.");
    }

    const preloadBlock = /const PRELOAD_MODULES = \[[\s\S]*?\n\];/.exec(settingsOriginal)?.[0] ?? "";
    const gluePath = /['"]glueUrl['"]\s*:\s*['"]([^'"]+)['"]/.exec(preloadBlock)?.[1];
    const wasmPath = /['"]wasmUrl['"]\s*:\s*['"]([^'"]+)['"]/.exec(preloadBlock)?.[1];
    if (!gluePath || !wasmPath) throw new HostLoadingError("Could not locate the official Ammo assets.");

    const glueFile = join(directory, "ammo.wasm.js");
    const wasmFile = join(directory, "ammo.wasm.wasm");
    if (!(await exists(glueFile))) {
      await writeFile(glueFile, await downloadBinary(absoluteUrl(origin, gluePath)));
    }
    if (!(await exists(wasmFile))) {
      await writeFile(wasmFile, await downloadBinary(absoluteUrl(origin, wasmPath)));
    }

    const sceneValue = extractConst(settingsOriginal, "SCENE_PATH") ?? "2611408.json";
    const configValue = extractConst(settingsOriginal, "CONFIG_FILENAME") ?? "config.json";

    let settings = settingsOriginal;
    settings = rewritePlayCanvasImport(settings, origin);
    settings = replaceConst(settings, "ASSET_PREFIX", `${origin}/`);
    settings = replaceConst(settings, "SCRIPT_PREFIX", `${origin}/`);
    settings = replaceConst(settings, "SCENE_PATH", absoluteUrl(origin, sceneValue));
    settings = replaceConst(settings, "CONFIG_FILENAME", absoluteUrl(origin, configValue));
    settings = rewritePreloadModules(settings, glueFile, wasmFile);

    let modules = modulesOriginal;
    modules = rewritePlayCanvasImport(modules, origin);
    modules = rewriteModuleResolver(modules);

    const index = rewritePlayCanvasImport(indexOriginal, origin);

    await writeFile(join(jsDirectory, "index.mjs"), index);
    await writeFile(join(jsDirectory, "__settings__.mjs"), settings);
    await writeFile(join(jsDirectory, "__modules__.mjs"), modules);
    await writeFile(join(jsDirectory, "__loading__.mjs"), "export {};\n");

    return {
      directory,
      indexPath: join(jsDirectory, "index.mjs"),
      origin,
    };
  } catch (error) {
    if (error instanceof HostLoadingError) throw error;
    throw new HostLoadingError(`Failed to prepare the official host cache in ${directory}.`, { cause: error });
  }
}

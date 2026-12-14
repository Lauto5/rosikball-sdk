import { accessSync, constants, statSync } from "node:fs";
import { delimiter, isAbsolute, join, resolve } from "node:path";

import {
  chromium,
  type Browser,
  type BrowserContext,
  type BrowserServer,
  type Page,
} from "playwright-core";

import {
  ChromiumRuntimeError,
  HostOperationError,
  RoomCreationError,
  UnsupportedHostOperationError,
} from "../../errors.js";
import type {
  RosikAnnouncementOptions,
  RosikBallHost,
  RosikPlayer,
  RosikRoom,
  RosikRoomConfiguration,
  RosikTeam,
} from "../host/host.types.js";

export type ChromiumLogLevel = "debug" | "info" | "warn" | "error";

export interface ChromiumHostOptions {
  /** Official application URL. Defaults to https://rosikball.com/?headless=1 */
  url?: string;
  /** Explicit Chromium executable. Falls back to ROSIKBALL_CHROMIUM_EXECUTABLE. */
  executablePath?: string;
  launchTimeoutMs?: number;
  navigationTimeoutMs?: number;
  hostReadyTimeoutMs?: number;
  roomLinkTimeoutMs?: number;
  shutdownTimeoutMs?: number;
  statePollMs?: number;
  noSandbox?: boolean;
  extraArgs?: string[];
}

interface ChromiumRoomState {
  code: string;
  link: string | null;
  reclaimKey: string | null;
  gameRunning: boolean;
  players: RosikPlayer[];
  snapshots: number;
  peers: number;
}

interface BridgeStateMessage {
  type: "state";
  state: unknown;
}

interface BridgeEventMessage {
  type: "event";
  name: unknown;
  args: unknown;
}

interface BridgeLogMessage {
  type: "log";
  event: unknown;
  fields: unknown;
}

type BridgeMessage = BridgeStateMessage | BridgeEventMessage | BridgeLogMessage;

const DEFAULT_URL = "https://rosikball.com/?headless=1";
const DEFAULT_LAUNCH_TIMEOUT_MS = 60_000;
const DEFAULT_NAVIGATION_TIMEOUT_MS = 60_000;
const DEFAULT_HOST_READY_TIMEOUT_MS = 60_000;
const DEFAULT_ROOM_LINK_TIMEOUT_MS = 30_000;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 15_000;
const DEFAULT_STATE_POLL_MS = 250;
const BRIDGE_NAME = "__rosikChromiumBridge";
const PAGE_LOG_MARKER = "__ROSIK_CHROMIUM_LOG__";
const SNAPSHOT_LOG_INTERVAL_MS = 10_000;

const LEVEL_WEIGHT: Record<ChromiumLogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function configuredLogLevel(): ChromiumLogLevel {
  const value =
    process.env.ROSIKBALL_CHROMIUM_LOG_LEVEL ?? process.env.ROSIKBALL_LOG_LEVEL;
  return value === "debug" ||
    value === "info" ||
    value === "warn" ||
    value === "error"
    ? value
    : "info";
}

function chromiumLog(
  level: ChromiumLogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[configuredLogLevel()]) return;
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    scope: "chromium",
    level,
    event,
    ...fields,
  });
  if (level === "error" || level === "warn") console.error(line);
  else console.info(line);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  return new Promise<T>((resolvePromise, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${timeoutMs} ms`)),
      timeoutMs,
    );
    timer.unref?.();
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolvePromise(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function sanitizeUrl(value: string): string {
  try {
    const parsed = new URL(value);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return value.split("?")[0]?.slice(0, 300) ?? "invalid-url";
  }
}

function isExecutableFile(candidate: string): boolean {
  try {
    const fullPath = isAbsolute(candidate) ? candidate : resolve(candidate);
    if (!statSync(fullPath).isFile()) return false;
    if (process.platform !== "win32") accessSync(fullPath, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function findOnPath(command: string): string | null {
  const directories = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  const names =
    process.platform === "win32" && !command.toLowerCase().endsWith(".exe")
      ? [`${command}.exe`, command]
      : [command];
  for (const directory of directories) {
    for (const name of names) {
      const candidate = join(directory, name);
      if (isExecutableFile(candidate)) return candidate;
    }
  }
  return null;
}

function executableCandidates(explicit: string | undefined): string[] {
  const candidates: string[] = [];
  const configured = explicit ?? process.env.ROSIKBALL_CHROMIUM_EXECUTABLE;
  if (configured) {
    if (isExecutableFile(configured))
      return [isAbsolute(configured) ? configured : resolve(configured)];
    throw new ChromiumRuntimeError(
      `The configured Chromium executable "${configured}" does not exist or is not executable.`,
    );
  }
  try {
    candidates.push(chromium.executablePath());
  } catch {
    // Playwright's browser registry is optional when an explicit executable is used.
  }
  const commands =
    process.platform === "win32"
      ? ["chrome", "chromium"]
      : [
          "chromium",
          "chromium-browser",
          "google-chrome",
          "google-chrome-stable",
          "chrome",
        ];
  for (const command of commands) {
    const discovered = findOnPath(command);
    if (discovered) candidates.push(discovered);
  }
  return [...new Set(candidates.filter(Boolean))];
}

export function resolveChromiumExecutable(explicit?: string): string {
  for (const candidate of executableCandidates(explicit)) {
    if (isExecutableFile(candidate))
      return isAbsolute(candidate) ? candidate : resolve(candidate);
  }
  throw new ChromiumRuntimeError(
    "No Chromium executable was found. Set ROSIKBALL_CHROMIUM_EXECUTABLE to a Chrome/Chromium binary " +
      "or install Playwright's Chromium browser with `npx playwright install chromium`.",
  );
}

function normalizePlayer(input: unknown): RosikPlayer {
  const source =
    typeof input === "object" && input !== null
      ? (input as Record<string, unknown>)
      : {};
  // The browser bridge already sends a plain, serializable player snapshot.
  // Keep every host-provided field and only guarantee the required ones.
  const player: RosikPlayer = {
    ...(source as Record<string, unknown>),
    id: String(source.id ?? ""),
    name: typeof source.name === "string" ? source.name : "",
    team: typeof source.team === "string" ? source.team : "spec",
  };
  return player;
}

function normalizeState(input: unknown): ChromiumRoomState {
  const source =
    typeof input === "object" && input !== null
      ? (input as Record<string, unknown>)
      : {};
  const players = Array.isArray(source.players)
    ? source.players.map(normalizePlayer)
    : [];
  const link =
    typeof source.link === "string" && source.link.length > 0
      ? source.link
      : null;
  const reclaimKey =
    typeof source.reclaimKey === "string" && source.reclaimKey.length > 0
      ? source.reclaimKey
      : null;
  return {
    code: typeof source.code === "string" ? source.code : "",
    link,
    reclaimKey,
    gameRunning: source.gameRunning === true,
    players,
    snapshots: Number.isFinite(source.snapshots) ? Number(source.snapshots) : 0,
    peers: Number.isFinite(source.peers) ? Number(source.peers) : 0,
  };
}

const EMPTY_STATE: ChromiumRoomState = {
  code: "",
  link: null,
  reclaimKey: null,
  gameRunning: false,
  players: [],
  snapshots: 0,
  peers: 0,
};

class ChromiumRoom implements RosikRoom {
  public onPlayerJoin?: (player: RosikPlayer) => void;
  public onPlayerLeave?: (player: RosikPlayer, reason?: string) => void;
  public onPlayerTeamChange?: (
    player: RosikPlayer,
    byPlayer?: RosikPlayer | null,
  ) => void;
  public onPlayerAdminChange?: (
    player: RosikPlayer,
    byPlayer?: RosikPlayer | null,
  ) => void;
  public onGameStart?: (byPlayer?: RosikPlayer | null) => void;
  public onGameStop?: (byPlayer?: RosikPlayer | null) => void;
  public onGamePause?: (byPlayer?: RosikPlayer | null) => void;
  public onGameUnpause?: (byPlayer?: RosikPlayer | null) => void;

  public constructor(private readonly host: ChromiumHost) {}

  public getRoomLink(): string | null {
    return this.host.cachedState().link;
  }

  public getRoomCode(): string {
    return this.host.cachedState().code;
  }

  public isGameRunning(): boolean {
    return this.host.cachedState().gameRunning;
  }

  public getPlayerList(): RosikPlayer[] {
    return this.host.cachedState().players.map((player) => ({ ...player }));
  }

  public startGame(): Promise<boolean> {
    return this.host.invoke("startGame", []);
  }

  public stopGame(): Promise<boolean> {
    return this.host.invoke("stopGame", []);
  }

  public pauseGame(
    on?: boolean,
    by?: string | null,
    freeze?: Record<string, unknown>,
  ): Promise<boolean> {
    return this.host.invoke(
      "pauseGame",
      freeze === undefined ? [on ?? true, by ?? null] : [on ?? true, by ?? null, freeze],
    );
  }

  public setPlayerTeam(playerId: string, team: RosikTeam): Promise<boolean> {
    return this.host.invoke("setPlayerTeam", [playerId, team]);
  }

  public setPlayerAdmin(playerId: string, on?: boolean): Promise<boolean> {
    return this.host.invoke("setPlayerAdmin", [playerId, on ?? true]);
  }

  public kickPlayer(
    playerId: string,
    reason?: string,
    ban?: boolean,
  ): Promise<boolean> {
    return this.host.invoke("kickPlayer", [
      playerId,
      reason ?? "",
      ban ?? false,
    ]);
  }

  public clearBan(playerId: string): Promise<boolean> {
    return this.host.invoke("clearBan", [playerId]);
  }

  public clearBans(): Promise<boolean> {
    return this.host.invoke("clearBans", []);
  }

  public reorderPlayers(ids: string[], moveToTop?: boolean): Promise<boolean> {
    return this.host.invoke("reorderPlayers", [ids, moveToTop ?? false]);
  }

  public mutePlayer(playerId: string, minutes?: number | null): Promise<boolean> {
    return this.host.invoke("mutePlayer", [playerId, minutes ?? null]);
  }

  public unmutePlayer(playerId: string): Promise<boolean> {
    return this.host.invoke("unmutePlayer", [playerId]);
  }

  public setPlayerAfk(playerId: string, afk: boolean): Promise<boolean> {
    return this.host.invoke("setPlayerAfk", [playerId, afk]);
  }

  public setTeamCaptain(team: string, playerId: string | null): Promise<boolean> {
    return this.host.invoke("setTeamCaptain", [team, playerId]);
  }

  public setRoomAdmins(accountIds: string[]): Promise<boolean> {
    return this.host.invoke("setRoomAdmins", [accountIds]);
  }

  public setTeamsLock(locked: boolean): Promise<boolean> {
    return this.host.invoke("setTeamsLock", [locked]);
  }

  public suspendPlayer(playerId: string, seconds: number | null): Promise<boolean> {
    return this.host.invoke("suspendPlayer", [playerId, seconds]);
  }

  public setPlayerBadges(playerId: string, badges: unknown): Promise<boolean> {
    return this.host.invoke("setPlayerBadges", [playerId, badges]);
  }

  public setAfkSeconds(seconds: number | null): Promise<boolean> {
    return this.host.invoke("setAfkSeconds", [seconds]);
  }

  public setPlayerAfkPaused(playerId: string, paused: boolean): Promise<boolean> {
    return this.host.invoke("setPlayerAfkPaused", [playerId, paused]);
  }

  public setPlayerEnergy(playerId: string, points: number): Promise<boolean> {
    return this.host.invoke("setPlayerEnergy", [playerId, points]);
  }

  public sendAnnouncement(
    text: string,
    targetId?: string | null,
    options?: RosikAnnouncementOptions,
  ): Promise<boolean> {
    return this.host.invoke("sendAnnouncement", [
      text,
      targetId ?? null,
      options ?? {},
    ]);
  }

  public sendChat(text: string, targetId?: string | null): Promise<boolean> {
    return this.host.invoke("sendChat", [text, targetId ?? null]);
  }

  public setTimeLimit(minutes: number): Promise<boolean> {
    return this.host.invoke("setTimeLimit", [minutes]);
  }

  public setScoreLimit(goals: number): Promise<boolean> {
    return this.host.invoke("setScoreLimit", [goals]);
  }

  public setField(field: string): Promise<boolean> {
    return this.host.invoke("setField", [field]);
  }

  public setMap(map: unknown): Promise<boolean> {
    return this.host.invoke("setMap", [map]);
  }

  public setCustomStadium(text: string): Promise<boolean> {
    return this.host.invoke("setCustomStadium", [text]);
  }

  public setDefaultStadium(name: string): Promise<boolean> {
    return this.host.invoke("setDefaultStadium", [name]);
  }

  public setKickRateLimit(
    min?: number,
    rate?: number,
    burst?: number,
  ): Promise<boolean> {
    return this.host.invoke("setKickRateLimit", [min, rate, burst]);
  }

  public playSound(
    name: string,
    target?: string | null,
    options?: Record<string, unknown>,
  ): Promise<boolean> {
    return this.host.invoke("playSound", [name, target ?? null, options ?? {}]);
  }

  public setRoomName(name: string): Promise<boolean> {
    return this.host.invoke("setRoomName", [name]);
  }

  public setPublic(enabled: boolean): Promise<boolean> {
    return this.host.invoke("setPublic", [enabled]);
  }

  public setPassword(password: string): Promise<boolean> {
    return this.host.invoke("setPassword", [password]);
  }

  public setMaxPlayers(maxPlayers: number): Promise<boolean> {
    return this.host.invoke("setMaxPlayers", [maxPlayers]);
  }

  public setDiscord(link: string): Promise<boolean> {
    return this.host.invoke("setDiscord", [link]);
  }

  public setPlatforms(platforms: string): Promise<boolean> {
    return this.host.invoke("setPlatforms", [platforms]);
  }

  public setLeague(enabled: boolean): Promise<boolean> {
    return this.host.invoke("setLeague", [enabled]);
  }

  public getPlayer(playerId: string): Promise<unknown> {
    return this.host.read("getPlayer", [playerId]);
  }

  public getScores(): Promise<unknown> {
    return this.host.read("getScores", []);
  }

  public getBallPosition(ballId?: string | null): Promise<unknown> {
    return this.host.read("getBallPosition", ballId == null ? [] : [ballId]);
  }

  public getTeamCaptain(team: string): Promise<unknown> {
    return this.host.read("getTeamCaptain", [team]);
  }

  public getMap(): Promise<unknown> {
    return this.host.read("getMap", []);
  }

  public getScoreboard(): Promise<unknown> {
    return this.host.read("getScoreboard", []);
  }

  public getPlatforms(): Promise<unknown> {
    return this.host.read("getPlatforms", []);
  }

  public getLeague(): Promise<unknown> {
    return this.host.read("getLeague", []);
  }

  public getPlayerBadges(playerId: string): Promise<unknown> {
    return this.host.read("getPlayerBadges", [playerId]);
  }

  public getSuspensions(): Promise<unknown> {
    return this.host.read("getSuspensions", []);
  }

  public getAfkSeconds(): Promise<unknown> {
    return this.host.read("getAfkSeconds", []);
  }

  public getPlayerEnergy(playerId: string): Promise<unknown> {
    return this.host.read("getPlayerEnergy", [playerId]);
  }

  public get reclaimKey(): string {
    return this.host.cachedState().reclaimKey ?? "";
  }

  public setDiscProperties(index: number, props: unknown): Promise<boolean> {
    return this.host.invoke("setDiscProperties", [index, props]);
  }

  public setPlayerDiscProperties(playerId: string, props: unknown): Promise<boolean> {
    return this.host.invoke("setPlayerDiscProperties", [playerId, props]);
  }

  public setBallProperties(props: unknown, ballId?: string | null): Promise<boolean> {
    return this.host.invoke(
      "setBallProperties",
      ballId == null ? [props] : [props, ballId],
    );
  }

  public setBall(ballId: string, props: unknown): Promise<boolean> {
    return this.host.invoke("setBall", [ballId, props]);
  }

  public removeBall(ballId: string): Promise<boolean> {
    return this.host.invoke("removeBall", [ballId]);
  }

  public clearBalls(): Promise<boolean> {
    return this.host.invoke("clearBalls", []);
  }

  public setTimer(timerId: string, seconds: number, options?: unknown): Promise<boolean> {
    return this.host.invoke("setTimer", [timerId, seconds, options ?? {}]);
  }

  public clearTimer(timerId: string): Promise<boolean> {
    return this.host.invoke("clearTimer", [timerId]);
  }

  public clearTimers(): Promise<boolean> {
    return this.host.invoke("clearTimers", []);
  }

  public setHud(hudId: string, widget: unknown): Promise<boolean> {
    return this.host.invoke("setHud", [hudId, widget]);
  }

  public clearHud(): Promise<boolean> {
    return this.host.invoke("clearHud", []);
  }

  public setBarrier(barrierId: string, barrier: unknown): Promise<boolean> {
    return this.host.invoke("setBarrier", [barrierId, barrier]);
  }

  public clearBarriers(): Promise<boolean> {
    return this.host.invoke("clearBarriers", []);
  }

  public setMarker(markerId: string, marker: unknown): Promise<boolean> {
    return this.host.invoke("setMarker", [markerId, marker]);
  }

  public clearMarkers(): Promise<boolean> {
    return this.host.invoke("clearMarkers", []);
  }

  public setPlayerEffect(playerId: string, name: string, effect: unknown): Promise<boolean> {
    return this.host.invoke("setPlayerEffect", [playerId, name, effect]);
  }

  public setLight(ids: unknown, props: unknown, seconds?: number): Promise<boolean> {
    return this.host.invoke("setLight", [ids, props, seconds ?? 0]);
  }

  public setGlobalLight(props: unknown, seconds?: number): Promise<boolean> {
    return this.host.invoke("setGlobalLight", [props, seconds ?? 0]);
  }

  public resetLights(seconds?: number): Promise<boolean> {
    return this.host.invoke("resetLights", [seconds ?? 0]);
  }

  public addBot(team: string, options?: unknown): Promise<boolean> {
    return this.host.invoke("addBot", [team, options ?? {}]);
  }

  public removeBot(playerId: string): Promise<boolean> {
    return this.host.invoke("removeBot", [playerId]);
  }

  public setBotTarget(playerId: string, point: unknown): Promise<boolean> {
    return this.host.invoke("setBotTarget", [playerId, point]);
  }

  public setBotAim(playerId: string, point: unknown): Promise<boolean> {
    return this.host.invoke("setBotAim", [playerId, point]);
  }

  public setBotHints(hints: unknown): Promise<boolean> {
    return this.host.invoke("setBotHints", [hints]);
  }

  public startRecording(): Promise<boolean> {
    return this.host.invoke("startRecording", []);
  }

  public stopRecording(): Promise<Uint8Array> {
    return this.host.readBinary("stopRecording", []);
  }

  public saveReplay(bytes: Uint8Array, name: string): Promise<boolean> {
    return this.host.invokeBinary("saveReplay", [name], bytes);
  }

  public setMapScripts(enabled: boolean): Promise<boolean> {
    return this.host.invoke("setMapScripts", [enabled]);
  }

  public getMapScript(): Promise<unknown> {
    return this.host.read("getMapScript", []);
  }

  public setTeamColors(
    team: string,
    angle: number,
    textColor: number,
    colors: unknown,
  ): Promise<boolean> {
    return this.host.invoke("setTeamColors", [team, angle, textColor, colors]);
  }

  public setObject(objectId: string, object: unknown): Promise<boolean> {
    return this.host.invoke("setObject", [objectId, object]);
  }

  public removeObject(objectId: string): Promise<boolean> {
    return this.host.invoke("removeObject", [objectId]);
  }

  public clearObjects(): Promise<boolean> {
    return this.host.invoke("clearObjects", []);
  }

  public setScoreboard(entries: unknown): Promise<boolean> {
    return this.host.invoke("setScoreboard", [entries]);
  }

  public setMobileScoreboard(board: unknown, playerId?: string | null): Promise<boolean> {
    return this.host.invoke(
      "setMobileScoreboard",
      playerId == null ? [board] : [board, playerId],
    );
  }

  public setScoreboardPopup(lines: unknown): Promise<boolean> {
    return this.host.invoke("setScoreboardPopup", [lines]);
  }

  public setRoomNotice(notice: unknown): Promise<boolean> {
    return this.host.invoke("setRoomNotice", [notice]);
  }

  public setGoalMessages(enabled: boolean): Promise<boolean> {
    return this.host.invoke("setGoalMessages", [enabled]);
  }

  public setPlayerSpawn(playerId: string, point: unknown): Promise<boolean> {
    return this.host.invoke("setPlayerSpawn", [playerId, point]);
  }

  public setPlayerAvatar(playerId: string, avatar: string | null): Promise<boolean> {
    return this.host.invoke("setPlayerAvatar", [playerId, avatar]);
  }

  public setPlayerColor(playerId: string, color: string | null): Promise<boolean> {
    return this.host.invoke("setPlayerColor", [playerId, color]);
  }

  public setPlayerLook(playerId: string, look: unknown): Promise<boolean> {
    return this.host.invoke("setPlayerLook", [playerId, look]);
  }

  public setTeamLook(team: string, look: unknown): Promise<boolean> {
    return this.host.invoke("setTeamLook", [team, look]);
  }

  public setThreeMen(value: unknown): Promise<boolean> {
    return this.host.invoke("setThreeMen", [value]);
  }

  public setKickoffTouch(value: unknown): Promise<boolean> {
    return this.host.invoke("setKickoffTouch", [value]);
  }

  public setNoWaller(value: unknown): Promise<boolean> {
    return this.host.invoke("setNoWaller", [value]);
  }

  public setEnergyRules(rules: unknown): Promise<boolean> {
    return this.host.invoke("setEnergyRules", [rules]);
  }

  public setGoalColor(goal: number, color: string | null): Promise<boolean> {
    return this.host.invoke("setGoalColor", [goal, color]);
  }

  public setGoalTeam(goal: number, team: string | null): Promise<boolean> {
    return this.host.invoke("setGoalTeam", [goal, team]);
  }

  public setPlayerCard(playerId: string, lines: unknown): Promise<boolean> {
    return this.host.invoke("setPlayerCard", [playerId, lines]);
  }

  public scoreGoal(team: string, scorerId?: string | null): Promise<boolean> {
    return this.host.invoke(
      "scoreGoal",
      scorerId == null ? [team, null] : [team, scorerId],
    );
  }

  public getDiscCount(): Promise<unknown> {
    return this.host.read("getDiscCount", []);
  }

  public getDiscProperties(index: number): Promise<unknown> {
    return this.host.read("getDiscProperties", [index]);
  }

  public getBallProperties(ballId?: string | null): Promise<unknown> {
    return this.host.read("getBallProperties", ballId == null ? [] : [ballId]);
  }

  public getBalls(): Promise<unknown> {
    return this.host.read("getBalls", []);
  }

  public getPlayerDiscProperties(playerId: string): Promise<unknown> {
    return this.host.read("getPlayerDiscProperties", [playerId]);
  }

  public getGoals(): Promise<unknown> {
    return this.host.read("getGoals", []);
  }

  public getZones(): Promise<unknown> {
    return this.host.read("getZones", []);
  }

  public getObjects(): Promise<unknown> {
    return this.host.read("getObjects", []);
  }

  public getPlayerLook(playerId: string): Promise<unknown> {
    return this.host.read("getPlayerLook", [playerId]);
  }

  public getTeamLook(team: string): Promise<unknown> {
    return this.host.read("getTeamLook", [team]);
  }

  public getThreeMen(): Promise<unknown> {
    return this.host.read("getThreeMen", []);
  }

  public getKickoffTouch(): Promise<unknown> {
    return this.host.read("getKickoffTouch", []);
  }

  public getNoWaller(): Promise<unknown> {
    return this.host.read("getNoWaller", []);
  }

  public getEnergyRules(): Promise<unknown> {
    return this.host.read("getEnergyRules", []);
  }

  public getTimers(): Promise<unknown> {
    return this.host.read("getTimers", []);
  }

  public getHud(): Promise<unknown> {
    return this.host.read("getHud", []);
  }

  public getAreas(): Promise<unknown> {
    return this.host.read("getAreas", []);
  }

  public getPoints(): Promise<unknown> {
    return this.host.read("getPoints", []);
  }

  public isInArea(area: string | number, point: unknown): Promise<unknown> {
    return this.host.read("isInArea", [area, point]);
  }

  public getBarriers(): Promise<unknown> {
    return this.host.read("getBarriers", []);
  }

  public getMarkers(): Promise<unknown> {
    return this.host.read("getMarkers", []);
  }

  public getPlayerEffects(playerId: string): Promise<unknown> {
    return this.host.read("getPlayerEffects", [playerId]);
  }

  public getLights(): Promise<unknown> {
    return this.host.read("getLights", []);
  }

  public getGlobalLight(): Promise<unknown> {
    return this.host.read("getGlobalLight", []);
  }

  public getBotHints(): Promise<unknown> {
    return this.host.read("getBotHints", []);
  }

  public dispatchEvent(name: string, args: unknown[]): void {
    const handler = (this as unknown as Record<string, unknown>)[name];
    if (typeof handler !== "function") return;
    try {
      handler.apply(this, args);
    } catch (error) {
      chromiumLog("warn", "chromium.event.handler.failed", {
        event: name,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

export class ChromiumHost implements RosikBallHost {
  private readonly options: Required<
    Pick<
      ChromiumHostOptions,
      | "url"
      | "launchTimeoutMs"
      | "navigationTimeoutMs"
      | "hostReadyTimeoutMs"
      | "roomLinkTimeoutMs"
      | "shutdownTimeoutMs"
      | "statePollMs"
    >
  > &
    ChromiumHostOptions;
  private browser: Browser;
  private browserServer: BrowserServer;
  private context: BrowserContext;
  private page: Page;
  private room: ChromiumRoom | null = null;
  private state: ChromiumRoomState = { ...EMPTY_STATE };
  private failure: string | null = null;
  private readonly failureListeners = new Set<(error: Error) => void>();
  private closing = false;
  private destroyPromise: Promise<void> | null = null;
  private lastSnapshotLogAt = 0;

  private constructor(
    browser: Browser,
    browserServer: BrowserServer,
    context: BrowserContext,
    page: Page,
    options: ChromiumHost["options"],
  ) {
    this.browser = browser;
    this.browserServer = browserServer;
    this.context = context;
    this.page = page;
    this.options = options;
  }

  public static async launch(
    options: ChromiumHostOptions = {},
  ): Promise<ChromiumHost> {
    const resolved: ChromiumHost["options"] = {
      ...options,
      url: options.url ?? process.env.ROSIKBALL_CHROMIUM_URL ?? DEFAULT_URL,
      launchTimeoutMs: options.launchTimeoutMs ?? DEFAULT_LAUNCH_TIMEOUT_MS,
      navigationTimeoutMs:
        options.navigationTimeoutMs ?? DEFAULT_NAVIGATION_TIMEOUT_MS,
      hostReadyTimeoutMs:
        options.hostReadyTimeoutMs ?? DEFAULT_HOST_READY_TIMEOUT_MS,
      roomLinkTimeoutMs:
        options.roomLinkTimeoutMs ?? DEFAULT_ROOM_LINK_TIMEOUT_MS,
      shutdownTimeoutMs:
        options.shutdownTimeoutMs ?? DEFAULT_SHUTDOWN_TIMEOUT_MS,
      statePollMs: options.statePollMs ?? DEFAULT_STATE_POLL_MS,
      noSandbox:
        options.noSandbox ?? process.env.ROSIKBALL_CHROMIUM_NO_SANDBOX === "1",
      extraArgs: options.extraArgs ?? [],
    };
    const executablePath = resolveChromiumExecutable(options.executablePath);
    const args = [...(resolved.extraArgs ?? [])];
    if (resolved.noSandbox && !args.includes("--no-sandbox"))
      args.push("--no-sandbox");

    chromiumLog("info", "chromium.launch.started", {
      executablePath,
      headless: true,
      url: sanitizeUrl(resolved.url),
    });
    const started = Date.now();
    let browserServer: BrowserServer | null = null;
    let browser: Browser | null = null;
    let context: BrowserContext | null = null;
    try {
      browserServer = await chromium.launchServer({
        executablePath,
        headless: true,
        args,
        host: "127.0.0.1",
        timeout: resolved.launchTimeoutMs,
      });
      browser = await chromium.connect(browserServer.wsEndpoint(), {
        timeout: resolved.launchTimeoutMs,
      });
      chromiumLog("info", "chromium.launch.completed", {
        durationMs: Date.now() - started,
        browserVersion: browser.version(),
        browserPid: browserServer.process()?.pid ?? null,
      });

      context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      chromiumLog("info", "chromium.page.created", {});
      const host = new ChromiumHost(
        browser,
        browserServer,
        context,
        page,
        resolved,
      );
      host.attachPageListeners();
      await host.preparePage(executablePath);
      return host;
    } catch (error) {
      await context?.close().catch(() => undefined);
      await browser?.close().catch(() => undefined);
      if (browserServer) {
        await stopBrowserServer(
          browserServer,
          resolved.shutdownTimeoutMs,
        ).catch(() => undefined);
      }
      if (error instanceof ChromiumRuntimeError) throw error;
      throw new ChromiumRuntimeError(
        "Failed to launch and prepare the Chromium host runtime.",
        {
          cause: error,
        },
      );
    }
  }

  public async createRoom(
    configuration: RosikRoomConfiguration,
  ): Promise<RosikRoom> {
    this.assertUsable();
    if (this.room)
      throw new RoomCreationError("This Chromium host already owns a room.");
    const started = Date.now();
    try {
      const result = await this.page.evaluate(
        async ({ config, bridgeName, statePollMs }) => {
          const global = window as unknown as Record<string, any>;
          const create = global.RosikRoom?.create;
          if (typeof create !== "function") {
            throw new Error("window.RosikRoom.create is not available");
          }
          const room = create(config);
          if (!room || typeof room.getRoomCode !== "function") {
            throw new Error(
              "The official host returned an invalid room object",
            );
          }
          global.__rosikChromiumRoom = room;

          const plain = (value: any): any => {
            if (value === undefined) return null;
            try {
              return JSON.parse(JSON.stringify(value));
            } catch {
              return null;
            }
          };

          const toPlayer = (player: any): RosikPlayer => {
            const p = player ?? {};
            return {
              id: String(p.id ?? ""),
              name: typeof p.name === "string" ? p.name : "",
              team: typeof p.team === "string" ? p.team : "spec",
              avatar: typeof p.avatar === "string" ? p.avatar : null,
              admin: p.admin === true,
              bot: p.bot === true,
              color: typeof p.color === "string" ? p.color : null,
              look: plain(p.look),
              card: plain(p.card),
              badges: plain(p.badges),
              suspended: plain(p.suspended),
              verified: p.verified === true,
              account: typeof p.account === "string" ? p.account : null,
              auth: typeof p.auth === "string" ? p.auth : null,
              conn: typeof p.conn === "string" ? p.conn : null,
              input: typeof p.input === "number" ? p.input : 0,
              country: typeof p.country === "string" ? p.country : null,
              platform: typeof p.platform === "string" ? p.platform : null,
              afk: p.afk === true,
              watchingAd: p.watchingAd === true,
              captain: p.captain === "red" || p.captain === "blue" ? p.captain : null,
              roomAdmin: p.roomAdmin === true || p.owner === true,
              owner: p.owner === true || p.roomAdmin === true,
              position: plain(p.position),
              ...(typeof p.botPos === "string" ? { botPos: p.botPos } : {}),
              ...(typeof p.botLevel === "number" ? { botLevel: p.botLevel } : {}),
              ...(typeof p.botBrain === "string" ? { botBrain: p.botBrain } : {}),
            };
          };

          const readState = () => {
            const net =
              typeof room.netStatus === "function"
                ? room.netStatus()
                : typeof global.host?.net?.status === "function"
                  ? global.host.net.status()
                  : null;
            const list =
              typeof room.getPlayerList === "function"
                ? room.getPlayerList()
                : [];
            const link =
              typeof room.getRoomLink === "function"
                ? room.getRoomLink()
                : null;
            return {
              code: String(room.getRoomCode?.() ?? ""),
              link: typeof link === "string" && link.length > 0 ? link : null,
              reclaimKey:
                typeof room.reclaimKey === "string" ? room.reclaimKey : null,
              gameRunning: room.isGameRunning?.() === true,
              players: Array.isArray(list) ? list.map(toPlayer) : [],
              snapshots:
                Number(net?.snapshots ?? net?.stats?.snapshots ?? 0) || 0,
              peers: Number(net?.peers ?? net?.stats?.peers ?? 0) || 0,
            };
          };

          const sendState = () => {
            try {
              const bridge = global[bridgeName];
              if (typeof bridge === "function")
                bridge({ type: "state", state: readState() });
            } catch {
              // The Node bridge may be gone while the page is closing.
            }
          };
          global.__rosikChromiumSendState = sendState;

          const emit = (name: string, args: unknown[]) => {
            try {
              const bridge = global[bridgeName];
              if (typeof bridge === "function")
                bridge({ type: "event", name, args });
            } catch {
              // Ignore bridge failures; the room loop must remain healthy.
            }
          };

          const toPlayerOrNull = (player: any): any =>
            player ? toPlayer(player) : null;

          room.onRoomLink = (link: any, code: any) => {
            emit("onRoomLink", [
              typeof link === "string" ? link : "",
              typeof code === "string" ? code : "",
            ]);
          };
          room.onPlayerJoin = (player: any) => {
            emit("onPlayerJoin", [toPlayer(player)]);
            sendState();
          };
          room.onPlayerLeave = (player: any, reason: unknown) => {
            emit("onPlayerLeave", [
              toPlayer(player),
              ...(typeof reason === "string" ? [reason] : []),
            ]);
            sendState();
          };
          room.onPlayerKicked = (player: any, reason: any, ban: any, byPlayer: any) => {
            emit("onPlayerKicked", [
              toPlayer(player),
              typeof reason === "string" ? reason : "",
              ban === true,
              toPlayerOrNull(byPlayer),
            ]);
          };
          room.onPlayerChat = (player: any, text: any, context: any) => {
            const ctx = context ?? {};
            emit("onPlayerChat", [
              toPlayer(player),
              typeof text === "string" ? text : "",
              {
                scope:
                  ctx.scope === "team" || ctx.scope === "private"
                    ? ctx.scope
                    : "all",
                to: toPlayerOrNull(ctx.to),
              },
            ]);
          };
          room.onPlayerTeamChange = (player: any, byPlayer: any) => {
            emit("onPlayerTeamChange", [
              toPlayer(player),
              toPlayerOrNull(byPlayer),
            ]);
            sendState();
          };
          room.onPlayerAdminChange = (player: any, byPlayer: any) => {
            emit("onPlayerAdminChange", [
              toPlayer(player),
              toPlayerOrNull(byPlayer),
            ]);
            sendState();
          };
          room.onPlayerAfkChange = (player: any, afk: any, by: any) => {
            emit("onPlayerAfkChange", [
              toPlayer(player),
              afk === true,
              typeof by === "string" ? by : "script",
            ]);
            sendState();
          };
          room.onTeamsLockChange = (locked: any, byPlayer: any) => {
            emit("onTeamsLockChange", [locked === true, toPlayerOrNull(byPlayer)]);
          };
          room.onLeagueChange = (on: any, byPlayer: any) => {
            emit("onLeagueChange", [on === true, toPlayerOrNull(byPlayer)]);
          };
          room.onLeagueMatchStart = (code: any) => {
            emit("onLeagueMatchStart", [typeof code === "string" ? code : ""]);
          };
          room.onMatchPublished = (code: any, report: any) => {
            emit("onMatchPublished", [
              typeof code === "string" ? code : "",
              plain(report),
            ]);
          };
          room.onGameStart = (player: any) => {
            emit("onGameStart", [toPlayerOrNull(player)]);
            sendState();
          };
          room.onGameStop = (player: any) => {
            emit("onGameStop", [toPlayerOrNull(player)]);
            sendState();
          };
          room.onGamePause = (player: any) => {
            emit("onGamePause", [toPlayerOrNull(player)]);
            sendState();
          };
          room.onGameUnpause = (player: any) => {
            emit("onGameUnpause", [toPlayerOrNull(player)]);
            sendState();
          };
          room.onStadiumChange = (name: any, byPlayer: any) => {
            emit("onStadiumChange", [
              typeof name === "string" ? name : "",
              toPlayerOrNull(byPlayer),
            ]);
          };
          room.onKickRateLimitSet = (min: any, rate: any, burst: any, byPlayer: any) => {
            emit("onKickRateLimitSet", [
              Number(min) || 0,
              Number(rate) || 0,
              Number(burst) || 0,
              toPlayerOrNull(byPlayer),
            ]);
          };
          room.onTeamGoal = (team: any, scorer: any, assist: any, ownGoal: any, where: any) => {
            emit("onTeamGoal", [
              team === "blue" ? "blue" : "red",
              toPlayerOrNull(scorer),
              toPlayerOrNull(assist),
              ownGoal === true,
              plain(where) ?? {},
            ]);
          };
          room.onPlayerBallKick = (player: any, ball: any) => {
            emit("onPlayerBallKick", [toPlayer(player), plain(ball)]);
          };
          room.onPlayerBallTouch = (player: any, ball: any) => {
            emit("onPlayerBallTouch", [toPlayer(player), plain(ball)]);
          };
          room.onTeamVictory = (result: any) => {
            const record = result ?? {};
            emit("onTeamVictory", [
              {
                winner:
                  record.winner === "red" ||
                  record.winner === "blue" ||
                  record.winner === "draw"
                    ? record.winner
                    : null,
                red: Number(record.red) || 0,
                blue: Number(record.blue) || 0,
              },
            ]);
          };
          room.onPositionsReset = () => {
            emit("onPositionsReset", []);
          };
          room.onGameTick = (tick: any) => {
            emit("onGameTick", [Number(tick) || 0]);
          };
          room.onPlayerEnergyPad = (player: any, info: any) => {
            const record = info ?? {};
            emit("onPlayerEnergyPad", [
              toPlayer(player),
              {
                pad: plain(record.pad),
                amount: Number(record.amount) || 0,
              },
            ]);
          };
          room.onTimer = (id: any) => {
            emit("onTimer", [plain(id)]);
          };
          room.onBallArea = (ball: any, area: any, inside: any, at: any) => {
            emit("onBallArea", [
              plain(ball),
              plain(area),
              inside === true,
              plain(at) ?? {},
            ]);
          };
          room.onPlayerArea = (player: any, area: any, inside: any, at: any) => {
            emit("onPlayerArea", [
              toPlayer(player),
              plain(area),
              inside === true,
              plain(at) ?? {},
            ]);
          };
          room.onPlayerButton = (player: any, button: any, down: any, held: any) => {
            emit("onPlayerButton", [
              toPlayer(player),
              typeof button === "string" ? button : "",
              down === true,
              Number(held) || 0,
            ]);
          };
          room.onPlayerInput = (player: any, prevInput: any) => {
            emit("onPlayerInput", [toPlayer(player), plain(prevInput)]);
          };
          room.onPlayerActivity = (player: any) => {
            emit("onPlayerActivity", [toPlayer(player)]);
            sendState();
          };
          room.onPlayerContact = (a: any, b: any, info: any) => {
            const record = info ?? {};
            emit("onPlayerContact", [
              toPlayer(a),
              toPlayer(b),
              { speed: Number(record.speed) || 0 },
            ]);
          };
          room.onPlayerSuspensionEnd = (player: any, back: any) => {
            emit("onPlayerSuspensionEnd", [toPlayer(player), back === true]);
            sendState();
          };
          room.onPlayerWallJump = (player: any) => {
            emit("onPlayerWallJump", [toPlayer(player)]);
          };

          global.__rosikChromiumStateTimer = global.setInterval(
            sendState,
            statePollMs,
          );
          sendState();
          return { state: readState() };
        },
        {
          config: configuration,
          bridgeName: BRIDGE_NAME,
          statePollMs: this.options.statePollMs,
        },
      );

      this.room = new ChromiumRoom(this);
      this.updateState(result.state);
      if (!this.state.link) await this.waitForRoomLink();
      chromiumLog("info", "chromium.room.created", {
        durationMs: Date.now() - started,
        code: this.state.code,
        link: this.state.link ? sanitizeUrl(this.state.link) : null,
        players: this.state.players.length,
      });
      return this.room;
    } catch (error) {
      await this.closeRoom().catch(() => undefined);
      if (error instanceof RoomCreationError) throw error;
      throw new RoomCreationError(
        "Chromium failed to create the official room.",
        { cause: error },
      );
    }
  }

  public cachedState(): ChromiumRoomState {
    return this.state;
  }

  public getFailureReason(): string | null {
    return this.failure;
  }

  public onFailure(listener: (error: Error) => void): () => void {
    this.failureListeners.add(listener);
    return () => {
      this.failureListeners.delete(listener);
    };
  }

  public async invoke(method: string, args: unknown[]): Promise<boolean> {
    this.assertUsable();
    let result:
      | { supported: false; queued: false }
      | { supported: true; queued: boolean; ok: true }
      | { supported: true; queued: false; ok: false; message: string };
    try {
      result = await this.page.evaluate(
        async ({ methodName, methodArgs }) => {
          const global = window as unknown as Record<string, any>;
          const room = global.__rosikChromiumRoom;
          if (!room || typeof room[methodName] !== "function") {
            return { supported: false as const, queued: false as const };
          }
          try {
            const value = await room[methodName](...methodArgs);
            try {
              global.__rosikChromiumSendState?.();
            } catch {
              // State refresh is best-effort; the action result is authoritative.
            }
            return {
              supported: true as const,
              queued: value !== false,
              ok: true as const,
            };
          } catch (error) {
            return {
              supported: true as const,
              queued: false as const,
              ok: false as const,
              message:
                error instanceof Error
                  ? error.message.slice(0, 800)
                  : String(error).slice(0, 800),
            };
          }
        },
        { methodName: method, methodArgs: args },
      );
    } catch (error) {
      // A rejection here means the page/bridge itself failed, not the host
      // operation: the inner try/catch already converted operation errors.
      this.fail("room operation failed", error);
      throw new ChromiumRuntimeError(
        `Chromium could not execute the "${method}" room operation.`,
        {
          cause: error,
        },
      );
    }
    if (!result.supported) {
      chromiumLog("warn", "chromium.room.operation.unsupported", {
        operation: method,
      });
      throw new UnsupportedHostOperationError(method);
    }
    if (!result.ok) {
      chromiumLog("warn", "chromium.room.operation.failed", {
        operation: method,
        message: result.message,
      });
      throw new HostOperationError(method, new Error(result.message));
    }
    return result.queued;
  }

  /**
   * Invokes a synchronous host read and returns its value. Missing methods are
   * reported as unsupported, mirroring `invoke` for write actions.
   */
  public async read(method: string, args: unknown[] = []): Promise<unknown> {
    this.assertUsable();
    let result:
      | { status: "missing" }
      | { status: "ok"; value: unknown }
      | { status: "error"; message: string };
    try {
      result = await this.page.evaluate(
        async ({ methodName, methodArgs }) => {
          const global = window as unknown as Record<string, any>;
          const room = global.__rosikChromiumRoom;
          if (!room || typeof room[methodName] !== "function") {
            return { status: "missing" as const };
          }
          try {
            const value = await room[methodName](...methodArgs);
            let serialized: unknown;
            try {
              serialized = value === undefined ? null : JSON.parse(JSON.stringify(value));
            } catch {
              serialized = null;
            }
            return { status: "ok" as const, value: serialized };
          } catch (error) {
            return {
              status: "error" as const,
              message:
                error instanceof Error
                  ? error.message.slice(0, 800)
                  : String(error).slice(0, 800),
            };
          }
        },
        { methodName: method, methodArgs: args },
      );
    } catch (error) {
      this.fail("room read failed", error);
      throw new ChromiumRuntimeError(
        `Chromium could not execute the "${method}" room read.`,
        { cause: error },
      );
    }
    if (result.status === "missing") {
      throw new UnsupportedHostOperationError(method);
    }
    if (result.status === "error") {
      throw new HostOperationError(method, new Error(result.message));
    }
    return result.value;
  }

  /** Reads a host method that returns binary bytes without JSON-encoding them. */
  public async readBinary(method: string, args: unknown[] = []): Promise<Uint8Array> {
    this.assertUsable();
    let result:
      | { status: "missing" }
      | { status: "ok"; base64: string }
      | { status: "error"; message: string };
    try {
      result = await this.page.evaluate(
        async ({ methodName, methodArgs }) => {
          const global = window as unknown as Record<string, any>;
          const room = global.__rosikChromiumRoom;
          if (!room || typeof room[methodName] !== "function") {
            return { status: "missing" as const };
          }
          try {
            const value = await room[methodName](...methodArgs);
            let bytes: Uint8Array | null = null;
            if (value instanceof Uint8Array) bytes = value;
            else if (value instanceof ArrayBuffer) bytes = new Uint8Array(value);
            else if (ArrayBuffer.isView(value)) {
              bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
            }
            if (!bytes) {
              return { status: "error" as const, message: "The host did not return binary bytes." };
            }
            let binary = "";
            const chunk = 0x8000;
            for (let index = 0; index < bytes.length; index += chunk) {
              binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
            }
            return { status: "ok" as const, base64: btoa(binary) };
          } catch (error) {
            return {
              status: "error" as const,
              message:
                error instanceof Error
                  ? error.message.slice(0, 800)
                  : String(error).slice(0, 800),
            };
          }
        },
        { methodName: method, methodArgs: args },
      );
    } catch (error) {
      this.fail("room binary read failed", error);
      throw new ChromiumRuntimeError(
        `Chromium could not execute the "${method}" room read.`,
        { cause: error },
      );
    }
    if (result.status === "missing") {
      throw new UnsupportedHostOperationError(method);
    }
    if (result.status === "error") {
      throw new HostOperationError(method, new Error(result.message));
    }
    return new Uint8Array(Buffer.from(result.base64, "base64"));
  }

  /** Invokes a host method whose first argument is raw binary data. */
  public async invokeBinary(
    method: string,
    args: unknown[],
    bytes: Uint8Array,
  ): Promise<boolean> {
    this.assertUsable();
    let result:
      | { supported: false; queued: false }
      | { supported: true; queued: boolean; ok: true }
      | { supported: true; queued: false; ok: false; message: string };
    try {
      result = await this.page.evaluate(
        async ({ methodName, methodArgs, base64 }) => {
          const global = window as unknown as Record<string, any>;
          const room = global.__rosikChromiumRoom;
          if (!room || typeof room[methodName] !== "function") {
            return { supported: false as const, queued: false as const };
          }
          try {
            const binary = atob(base64);
            const data = new Uint8Array(binary.length);
            for (let index = 0; index < binary.length; index += 1) {
              data[index] = binary.charCodeAt(index);
            }
            const value = await room[methodName](data, ...methodArgs);
            try {
              global.__rosikChromiumSendState?.();
            } catch {
              // State refresh is best-effort.
            }
            return {
              supported: true as const,
              queued: value !== false,
              ok: true as const,
            };
          } catch (error) {
            return {
              supported: true as const,
              queued: false as const,
              ok: false as const,
              message:
                error instanceof Error
                  ? error.message.slice(0, 800)
                  : String(error).slice(0, 800),
            };
          }
        },
        {
          methodName: method,
          methodArgs: args,
          base64: Buffer.from(bytes).toString("base64"),
        },
      );
    } catch (error) {
      this.fail("room binary invocation failed", error);
      throw new ChromiumRuntimeError(
        `Chromium could not execute the "${method}" room action.`,
        { cause: error },
      );
    }
    if (!result.supported) {
      throw new UnsupportedHostOperationError(method);
    }
    if (!result.ok) {
      throw new HostOperationError(method, new Error(result.message));
    }
    return result.queued;
  }

  public async closeRoom(): Promise<void> {
    if (!this.page || this.page.isClosed()) {
      this.room = null;
      return;
    }
    chromiumLog("info", "chromium.room.closing", { code: this.state.code });
    try {
      await withTimeout(
        this.page.evaluate(() => {
          const global = window as unknown as Record<string, any>;
          if (global.__rosikChromiumStateTimer) {
            clearInterval(global.__rosikChromiumStateTimer);
            global.__rosikChromiumStateTimer = null;
          }
          const room = global.__rosikChromiumRoom;
          global.__rosikChromiumRoom = null;
          const game = global.rosikball;
          if (game && typeof game.leaveRoom === "function") {
            game.leaveRoom(true);
          }
          if (room && typeof room._close === "function") room._close();
          if (game && game.scriptRoom === room) game.scriptRoom = null;
        }),
        this.options.shutdownTimeoutMs,
        "Chromium room close",
      );
    } catch (error) {
      chromiumLog("warn", "chromium.room.close.failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      this.room = null;
      this.state = { ...EMPTY_STATE };
    }
  }

  public destroy(): Promise<void> {
    if (this.destroyPromise) return this.destroyPromise;
    this.destroyPromise = this.performDestroy();
    return this.destroyPromise;
  }

  private async performDestroy(): Promise<void> {
    this.closing = true;
    const started = Date.now();
    chromiumLog("info", "chromium.shutdown.started", { code: this.state.code });
    try {
      await this.closeRoom();
    } catch {
      // closeRoom already records the failure.
    }

    let failure: unknown;
    try {
      await withTimeout(
        this.context.close(),
        this.options.shutdownTimeoutMs,
        "Chromium context close",
      );
    } catch (error) {
      failure ??= error;
      chromiumLog("warn", "chromium.context.close.failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
    try {
      await withTimeout(
        this.browser.close(),
        this.options.shutdownTimeoutMs,
        "Chromium browser close",
      );
    } catch (error) {
      chromiumLog("warn", "chromium.browser.close.failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
    try {
      await stopBrowserServer(
        this.browserServer,
        this.options.shutdownTimeoutMs,
      );
    } catch (error) {
      failure ??= error;
      chromiumLog("error", "chromium.browser.server.close.failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    chromiumLog("info", "chromium.shutdown.completed", {
      durationMs: Date.now() - started,
    });
    if (failure) {
      throw new ChromiumRuntimeError("Chromium did not shut down cleanly.", {
        cause: failure,
      });
    }
  }

  private attachPageListeners(): void {
    this.browser.on("disconnected", () => {
      if (!this.closing) {
        chromiumLog("error", "chromium.browser.disconnected", {});
        this.fail("browser disconnected");
      }
    });
    this.page.on("crash", () => {
      chromiumLog("error", "chromium.page.crashed", {});
      if (!this.closing) this.fail("page crashed");
    });
    this.page.on("close", () => {
      chromiumLog("warn", "chromium.page.closed", { expected: this.closing });
      if (!this.closing) this.fail("page closed unexpectedly");
    });
    this.page.on("pageerror", (error) => {
      chromiumLog("error", "chromium.page.error", {
        message: error.message.slice(0, 800),
        stack: error.stack?.slice(0, 1600),
      });
    });
    this.page.on("console", (message) => {
      const text = message.text();
      if (text.startsWith(PAGE_LOG_MARKER)) {
        try {
          const payload = JSON.parse(
            text.slice(PAGE_LOG_MARKER.length),
          ) as BridgeLogMessage;
          chromiumLog("debug", String(payload.event ?? "chromium.page.log"), {
            ...(typeof payload.fields === "object" && payload.fields !== null
              ? payload.fields
              : {}),
          });
          return;
        } catch {
          // Fall through to ordinary console handling.
        }
      }
      if (message.type() === "error") {
        chromiumLog("error", "chromium.console.error", {
          message: text.slice(0, 800),
        });
      } else if (message.type() === "warning") {
        chromiumLog("debug", "chromium.console.warning", {
          message: text.slice(0, 800),
        });
      }
    });
    this.page.on("requestfailed", (request) => {
      const failure = request.failure();
      chromiumLog("debug", "chromium.request.failed", {
        url: sanitizeUrl(request.url()),
        resourceType: request.resourceType(),
        error: failure?.errorText ?? "unknown",
      });
    });
    this.page.on("websocket", (socket) => {
      const url = sanitizeUrl(socket.url());
      chromiumLog("info", "chromium.websocket.created", { url });
      socket.on("socketerror", (error) => {
        chromiumLog("warn", "chromium.websocket.error", {
          url,
          error: String(error).slice(0, 500),
        });
      });
      socket.on("close", () => {
        chromiumLog("info", "chromium.websocket.closed", { url });
      });
    });
  }

  private async preparePage(executablePath: string): Promise<void> {
    chromiumLog("info", "chromium.host.initialization.started", {
      url: sanitizeUrl(this.options.url),
    });
    await this.page.exposeFunction(BRIDGE_NAME, (payload: unknown) => {
      this.handleBridge(payload);
    });
    await this.page.addInitScript(() => {
      const marker = "__ROSIK_CHROMIUM_LOG__";
      const Native = window.RTCPeerConnection;
      if (typeof Native !== "function") return;
      const emit = (fields: Record<string, unknown>) => {
        try {
          console.log(
            marker +
              JSON.stringify({
                type: "log",
                event: "chromium.webrtc.state",
                fields,
              }),
          );
        } catch {
          // Instrumentation must never break the host.
        }
      };
      const Wrapped = function (this: unknown, ...args: unknown[]) {
        const pc = Reflect.construct(Native, args) as RTCPeerConnection;
        pc.addEventListener("connectionstatechange", () => {
          emit({
            connectionState: pc.connectionState,
            iceConnectionState: pc.iceConnectionState,
          });
        });
        pc.addEventListener("iceconnectionstatechange", () => {
          emit({ iceConnectionState: pc.iceConnectionState });
        });
        return pc;
      } as unknown as typeof RTCPeerConnection;
      Wrapped.prototype = Native.prototype;
      Object.setPrototypeOf(Wrapped, Native);
      window.RTCPeerConnection = Wrapped;
    });

    chromiumLog("info", "chromium.navigation.started", {
      url: sanitizeUrl(this.options.url),
      executablePath,
    });
    const started = Date.now();
    let response;
    try {
      response = await this.page.goto(this.options.url, {
        waitUntil: "domcontentloaded",
        timeout: this.options.navigationTimeoutMs,
      });
    } catch (error) {
      throw new ChromiumRuntimeError(
        "Chromium failed to navigate to the RosikBall application.",
        {
          cause: error,
        },
      );
    }
    if (response && response.status() >= 400) {
      throw new ChromiumRuntimeError(
        `Chromium navigation returned HTTP ${response.status()} for ${sanitizeUrl(this.options.url)}.`,
      );
    }
    chromiumLog("info", "chromium.navigation.completed", {
      durationMs: Date.now() - started,
      status: response?.status() ?? null,
    });

    const readyStarted = Date.now();
    try {
      await this.page.waitForFunction(
        () => {
          const global = window as unknown as Record<string, any>;
          return (
            !!global.RosikRoom && typeof global.RosikRoom.create === "function"
          );
        },
        null,
        { timeout: this.options.hostReadyTimeoutMs, polling: 250 },
      );
    } catch (error) {
      throw new ChromiumRuntimeError(
        `The official host did not expose window.RosikRoom within ${this.options.hostReadyTimeoutMs} ms.`,
        { cause: error },
      );
    }
    chromiumLog("info", "chromium.host.initialization.completed", {
      durationMs: Date.now() - readyStarted,
      totalDurationMs: Date.now() - started,
    });
  }

  private handleBridge(payload: unknown): void {
    if (typeof payload !== "object" || payload === null) return;
    const message = payload as BridgeMessage;
    if (message.type === "state") {
      this.updateState(message.state);
      return;
    }
    if (message.type === "event") {
      if (typeof message.name === "string" && Array.isArray(message.args)) {
        this.room?.dispatchEvent(message.name, message.args);
      }
      return;
    }
    if (message.type === "log") {
      chromiumLog(
        "debug",
        typeof message.event === "string" ? message.event : "chromium.page.log",
        {
          ...(typeof message.fields === "object" && message.fields !== null
            ? message.fields
            : {}),
        },
      );
    }
  }

  private updateState(input: unknown): void {
    this.state = normalizeState(input);
    const now = Date.now();
    if (now - this.lastSnapshotLogAt >= SNAPSHOT_LOG_INTERVAL_MS) {
      this.lastSnapshotLogAt = now;
      chromiumLog("info", "chromium.snapshot.activity", {
        code: this.state.code,
        snapshots: this.state.snapshots,
        peers: this.state.peers,
        players: this.state.players.length,
        gameRunning: this.state.gameRunning,
      });
    }
  }

  private async waitForRoomLink(): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < this.options.roomLinkTimeoutMs) {
      if (this.state.link) return;
      if (this.failure) break;
      await sleep(100);
    }
    throw new ChromiumRuntimeError(
      this.failure
        ? `The Chromium runtime failed while waiting for the room link: ${this.failure}.`
        : `The official room did not expose a room link within ${this.options.roomLinkTimeoutMs} ms.`,
    );
  }

  private assertUsable(): void {
    if (this.closing)
      throw new ChromiumRuntimeError("The Chromium runtime is shutting down.");
    if (this.failure)
      throw new ChromiumRuntimeError(
        `The Chromium runtime is unavailable: ${this.failure}.`,
      );
    if (!this.page || this.page.isClosed())
      throw new ChromiumRuntimeError("The Chromium page is closed.");
  }

  private fail(reason: string, error?: unknown): void {
    if (this.failure) return;
    this.failure = reason;
    chromiumLog("error", "chromium.runtime.failed", {
      reason,
      ...(error
        ? { error: error instanceof Error ? error.message : String(error) }
        : {}),
    });
    const failure =
      error instanceof Error
        ? error
        : new ChromiumRuntimeError(
            `The Chromium runtime is unavailable: ${reason}.`,
          );
    for (const listener of [...this.failureListeners]) {
      try {
        listener(failure);
      } catch {
        // Failure subscribers must not mask the original runtime failure.
      }
    }
  }
}

async function stopBrowserServer(
  server: BrowserServer,
  timeoutMs: number,
): Promise<void> {
  try {
    await withTimeout(
      server.close(),
      timeoutMs,
      "Chromium browser server close",
    );
    return;
  } catch (error) {
    chromiumLog("warn", "chromium.browser.server.forced", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
  await withTimeout(server.kill(), timeoutMs, "Chromium browser server kill");
}

export async function loadChromiumHost(
  options: ChromiumHostOptions = {},
): Promise<RosikBallHost> {
  return ChromiumHost.launch(options);
}

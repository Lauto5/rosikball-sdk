import { randomUUID } from "node:crypto";

import {
  createRepErrorResponse,
  createRepResponse,
  parseNoParams,
  parseRoomAnnouncementParams,
  parseRoomChatParams,
  parseRoomCreateParams,
  parseRoomGetBallPositionParams,
  parseRoomGetDiscPropertiesParams,
  parseRoomGetTeamLookParams,
  parseRoomObjectParams,
  parseRoomScoreGoalParams,
  parseRoomSetBallPropertiesParams,
  parseRoomSetBallParams,
  parseRoomBallParams,
  parseRoomSetTimerParams,
  parseRoomTimerParams,
  parseRoomSetHudParams,
  parseRoomSetBarrierParams,
  parseRoomSetMarkerParams,
  parseRoomIdParams,
  parseRoomSetPlayerEffectParams,
  parseRoomSetLightParams,
  parseRoomSetGlobalLightParams,
  parseRoomResetLightsParams,
  parseRoomAddBotParams,
  parseRoomSetBotTargetParams,
  parseRoomSetBotHintsParams,
  parseRoomIsInAreaParams,
  parseRoomGetPlayerEffectsParams,
  parseRoomSetMapScriptsParams,
  parseRoomSaveReplayParams,
  RepBinaryPayload,
  sha256Hex,
  type RepBinaryResponse,
  parseRoomSetDiscPropertiesParams,
  parseRoomSetEnergyRulesParams,
  parseRoomSetGoalColorParams,
  parseRoomSetGoalMessagesParams,
  parseRoomSetGoalTeamParams,
  parseRoomSetKickoffTouchParams,
  parseRoomSetMobileScoreboardParams,
  parseRoomSetNoWallerParams,
  parseRoomSetObjectParams,
  parseRoomSetPlayerAvatarParams,
  parseRoomSetPlayerCardParams,
  parseRoomSetPlayerColorParams,
  parseRoomSetPlayerDiscPropertiesParams,
  parseRoomSetPlayerLookParams,
  parseRoomSetPlayerSpawnParams,
  parseRoomSetRoomNoticeParams,
  parseRoomSetScoreboardParams,
  parseRoomSetScoreboardPopupParams,
  parseRoomSetTeamColorsParams,
  parseRoomSetTeamLookParams,
  parseRoomSetThreeMenParams,
  parseRoomGetPlayerEnergyParams,
  parseRoomGetPlayerParams,
  parseRoomGetTeamCaptainParams,
  parseRoomKickPlayerParams,
  parseRoomMutePlayerParams,
  parseRoomPauseParams,
  parseRoomPlaySoundParams,
  parseRoomPlayerParams,
  parseRoomReorderPlayersParams,
  parseRoomScoreLimitParams,
  parseRoomSetAfkSecondsParams,
  parseRoomSetCustomStadiumParams,
  parseRoomSetDefaultStadiumParams,
  parseRoomSetFieldParams,
  parseRoomSetKickRateLimitParams,
  parseRoomSetMapParams,
  parseRoomSetDiscordParams,
  parseRoomSetLeagueParams,
  parseRoomSetMaxPlayersParams,
  parseRoomSetPasswordParams,
  parseRoomSetPlatformsParams,
  parseRoomSetPlayerAdminParams,
  parseRoomSetPlayerAfkParams,
  parseRoomSetPlayerAfkPausedParams,
  parseRoomSetPlayerBadgesParams,
  parseRoomSetPlayerEnergyParams,
  parseRoomSetPlayerTeamParams,
  parseRoomSetPublicParams,
  parseRoomSetRoomAdminsParams,
  parseRoomSetRoomNameParams,
  parseRoomSetTeamCaptainParams,
  parseRoomSetTeamsLockParams,
  parseRoomSuspendPlayerParams,
  parseRoomTimeLimitParams,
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
      ["room.create", async (params) => {
        if (this.operations.getRoomInfo()) {
          throw new RepError("ROOM_ALREADY_EXISTS", "This engine instance already owns a room.");
        }
        await this.operations.createRoom(parseRoomCreateParams(params));
        const info = this.operations.getRoomInfo();
        if (!info) throw new RepError("INTERNAL_ERROR", "The room was created but is not available.");
        return info;
      }],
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
      ["room.getPlayer", (params) =>
        this.operations.getPlayer(parseRoomGetPlayerParams(params))],
      ["room.getScores", (params) => {
        parseNoParams(params, "room.getScores");
        return this.operations.getScores();
      }],
      ["room.getBallPosition", (params) =>
        this.operations.getBallPosition(parseRoomGetBallPositionParams(params))],
      ["room.getTeamCaptain", (params) =>
        this.operations.getTeamCaptain(parseRoomGetTeamCaptainParams(params))],
      ["room.getMap", (params) => {
        parseNoParams(params, "room.getMap");
        return this.operations.getMap();
      }],
      ["room.getScoreboard", (params) => {
        parseNoParams(params, "room.getScoreboard");
        return this.operations.getScoreboard();
      }],
      ["room.getPlatforms", (params) => {
        parseNoParams(params, "room.getPlatforms");
        return this.operations.getPlatforms();
      }],
      ["room.getLeague", (params) => {
        parseNoParams(params, "room.getLeague");
        return this.operations.getLeague();
      }],
      ["room.getReclaimKey", (params) => {
        parseNoParams(params, "room.getReclaimKey");
        return this.operations.getReclaimKey();
      }],
      ["room.getPlayerBadges", (params) =>
        this.operations.getPlayerBadges(parseRoomGetPlayerParams(params))],
      ["room.getSuspensions", (params) => {
        parseNoParams(params, "room.getSuspensions");
        return this.operations.getSuspensions();
      }],
      ["room.getAfkSeconds", (params) => {
        parseNoParams(params, "room.getAfkSeconds");
        return this.operations.getAfkSeconds();
      }],
      ["room.getPlayerEnergy", (params) =>
        this.operations.getPlayerEnergy(parseRoomGetPlayerEnergyParams(params))],
      ["room.getKickRateLimit", (params) => {
        parseNoParams(params, "room.getKickRateLimit");
        return this.operations.getKickRateLimit();
      }],
      ["room.getDiscCount", (params) => {
        parseNoParams(params, "room.getDiscCount");
        return this.operations.getDiscCount();
      }],
      ["room.getDiscProperties", (params) =>
        this.operations.getDiscProperties(parseRoomGetDiscPropertiesParams(params))],
      ["room.getBalls", (params) => {
        parseNoParams(params, "room.getBalls");
        return this.operations.getBalls();
      }],
      ["room.getBallProperties", (params) =>
        this.operations.getBallProperties(parseRoomGetBallPositionParams(params))],
      ["room.getPlayerDiscProperties", (params) =>
        this.operations.getPlayerDiscProperties(parseRoomGetPlayerParams(params))],
      ["room.getGoals", (params) => {
        parseNoParams(params, "room.getGoals");
        return this.operations.getGoals();
      }],
      ["room.getZones", (params) => {
        parseNoParams(params, "room.getZones");
        return this.operations.getZones();
      }],
      ["room.getObjects", (params) => {
        parseNoParams(params, "room.getObjects");
        return this.operations.getObjects();
      }],
      ["room.getPlayerLook", (params) =>
        this.operations.getPlayerLook(parseRoomGetPlayerParams(params))],
      ["room.getTeamLook", (params) =>
        this.operations.getTeamLook(parseRoomGetTeamLookParams(params))],
      ["room.getThreeMen", (params) => {
        parseNoParams(params, "room.getThreeMen");
        return this.operations.getThreeMen();
      }],
      ["room.getKickoffTouch", (params) => {
        parseNoParams(params, "room.getKickoffTouch");
        return this.operations.getKickoffTouch();
      }],
      ["room.getNoWaller", (params) => {
        parseNoParams(params, "room.getNoWaller");
        return this.operations.getNoWaller();
      }],
      ["room.getEnergyRules", (params) => {
        parseNoParams(params, "room.getEnergyRules");
        return this.operations.getEnergyRules();
      }],
      ["room.getTimers", (params) => {
        parseNoParams(params, "room.getTimers");
        return this.operations.getTimers();
      }],
      ["room.getHud", (params) => {
        parseNoParams(params, "room.getHud");
        return this.operations.getHud();
      }],
      ["room.getAreas", (params) => {
        parseNoParams(params, "room.getAreas");
        return this.operations.getAreas();
      }],
      ["room.getPoints", (params) => {
        parseNoParams(params, "room.getPoints");
        return this.operations.getPoints();
      }],
      ["room.isInArea", (params) => this.operations.isInArea(parseRoomIsInAreaParams(params))],
      ["room.getBarriers", (params) => {
        parseNoParams(params, "room.getBarriers");
        return this.operations.getBarriers();
      }],
      ["room.getMarkers", (params) => {
        parseNoParams(params, "room.getMarkers");
        return this.operations.getMarkers();
      }],
      ["room.getPlayerEffects", (params) =>
        this.operations.getPlayerEffects(parseRoomGetPlayerEffectsParams(params))],
      ["room.getLights", (params) => {
        parseNoParams(params, "room.getLights");
        return this.operations.getLights();
      }],
      ["room.getGlobalLight", (params) => {
        parseNoParams(params, "room.getGlobalLight");
        return this.operations.getGlobalLight();
      }],
      ["room.getBotHints", (params) => {
        parseNoParams(params, "room.getBotHints");
        return this.operations.getBotHints();
      }],
      ["room.getMapScript", (params) => {
        parseNoParams(params, "room.getMapScript");
        return this.operations.getMapScript();
      }],
      ["room.close", async () => {
        if (!this.operations.getRoomInfo()) return { closed: false };
        await this.operations.closeRoom();
        return { closed: true };
      }],
      ["room.sendAnnouncement", (params) =>
        this.operations.sendAnnouncement(parseRoomAnnouncementParams(params))],
      ["room.sendChat", (params) => this.operations.sendChat(parseRoomChatParams(params))],
      ["room.setPlayerTeam", (params) =>
        this.operations.setPlayerTeam(parseRoomSetPlayerTeamParams(params))],
      ["room.setPlayerAdmin", (params) =>
        this.operations.setPlayerAdmin(parseRoomSetPlayerAdminParams(params))],
      ["room.kickPlayer", (params) =>
        this.operations.kickPlayer(parseRoomKickPlayerParams(params))],
      ["room.clearBan", (params) =>
        this.operations.clearBan(parseRoomPlayerParams(params, "room.clearBan"))],
      ["room.clearBans", (params) => {
        parseNoParams(params, "room.clearBans");
        return this.operations.clearBans();
      }],
      ["room.reorderPlayers", (params) =>
        this.operations.reorderPlayers(parseRoomReorderPlayersParams(params))],
      ["room.mutePlayer", (params) =>
        this.operations.mutePlayer(parseRoomMutePlayerParams(params))],
      ["room.unmutePlayer", (params) =>
        this.operations.unmutePlayer(
          parseRoomPlayerParams(params, "room.unmutePlayer"),
        )],
      ["room.setPlayerAfk", (params) =>
        this.operations.setPlayerAfk(parseRoomSetPlayerAfkParams(params))],
      ["room.setTeamCaptain", (params) =>
        this.operations.setTeamCaptain(parseRoomSetTeamCaptainParams(params))],
      ["room.setRoomAdmins", (params) =>
        this.operations.setRoomAdmins(parseRoomSetRoomAdminsParams(params))],
      ["room.setTeamsLock", (params) =>
        this.operations.setTeamsLock(parseRoomSetTeamsLockParams(params))],
      ["room.suspendPlayer", (params) =>
        this.operations.suspendPlayer(parseRoomSuspendPlayerParams(params))],
      ["room.setPlayerBadges", (params) =>
        this.operations.setPlayerBadges(parseRoomSetPlayerBadgesParams(params))],
      ["room.setAfkSeconds", (params) =>
        this.operations.setAfkSeconds(parseRoomSetAfkSecondsParams(params))],
      ["room.setPlayerAfkPaused", (params) =>
        this.operations.setPlayerAfkPaused(parseRoomSetPlayerAfkPausedParams(params))],
      ["room.setPlayerEnergy", (params) =>
        this.operations.setPlayerEnergy(parseRoomSetPlayerEnergyParams(params))],
      ["room.setDiscProperties", (params) =>
        this.operations.setDiscProperties(parseRoomSetDiscPropertiesParams(params))],
      ["room.setPlayerDiscProperties", (params) =>
        this.operations.setPlayerDiscProperties(parseRoomSetPlayerDiscPropertiesParams(params))],
      ["room.setBall", (params) =>
        this.operations.setBall(parseRoomSetBallParams(params))],
      ["room.setBallProperties", (params) =>
        this.operations.setBallProperties(parseRoomSetBallPropertiesParams(params))],
      ["room.removeBall", (params) =>
        this.operations.removeBall(parseRoomBallParams(params, "room.removeBall"))],
      ["room.clearBalls", (params) => {
        parseNoParams(params, "room.clearBalls");
        return this.operations.clearBalls();
      }],
      ["room.setTimer", (params) =>
        this.operations.setTimer(parseRoomSetTimerParams(params))],
      ["room.clearTimer", (params) =>
        this.operations.clearTimer(parseRoomTimerParams(params, "room.clearTimer"))],
      ["room.clearTimers", (params) => {
        parseNoParams(params, "room.clearTimers");
        return this.operations.clearTimers();
      }],
      ["room.setHud", (params) =>
        this.operations.setHud(parseRoomSetHudParams(params))],
      ["room.clearHud", (params) => {
        parseNoParams(params, "room.clearHud");
        return this.operations.clearHud();
      }],
      ["room.setBarrier", (params) =>
        this.operations.setBarrier(parseRoomSetBarrierParams(params))],
      ["room.clearBarriers", (params) => {
        parseNoParams(params, "room.clearBarriers");
        return this.operations.clearBarriers();
      }],
      ["room.setMarker", (params) =>
        this.operations.setMarker(parseRoomSetMarkerParams(params))],
      ["room.clearMarkers", (params) => {
        parseNoParams(params, "room.clearMarkers");
        return this.operations.clearMarkers();
      }],
      ["room.setPlayerEffect", (params) =>
        this.operations.setPlayerEffect(parseRoomSetPlayerEffectParams(params))],
      ["room.setLight", (params) =>
        this.operations.setLight(parseRoomSetLightParams(params))],
      ["room.setGlobalLight", (params) =>
        this.operations.setGlobalLight(parseRoomSetGlobalLightParams(params))],
      ["room.resetLights", (params) =>
        this.operations.resetLights(parseRoomResetLightsParams(params))],
      ["room.addBot", (params) =>
        this.operations.addBot(parseRoomAddBotParams(params))],
      ["room.removeBot", (params) =>
        this.operations.removeBot(parseRoomIdParams(params, "room.removeBot"))],
      ["room.setBotTarget", (params) =>
        this.operations.setBotTarget(parseRoomSetBotTargetParams(params, "room.setBotTarget"))],
      ["room.setBotAim", (params) =>
        this.operations.setBotAim(parseRoomSetBotTargetParams(params, "room.setBotAim"))],
      ["room.setBotHints", (params) =>
        this.operations.setBotHints(parseRoomSetBotHintsParams(params))],
      ["room.startRecording", (params) => {
        parseNoParams(params, "room.startRecording");
        return this.operations.startRecording();
      }],
      ["room.stopRecording", async (params) => {
        parseNoParams(params, "room.stopRecording");
        const recording = await this.operations.stopRecording();
        return new RepBinaryPayload(recording.bytes);
      }],
      ["room.saveReplay", (params) =>
        this.operations.saveReplay(parseRoomSaveReplayParams(params))],
      ["room.setMapScripts", (params) =>
        this.operations.setMapScripts(parseRoomSetMapScriptsParams(params))],
      ["room.setTeamColors", (params) =>
        this.operations.setTeamColors(parseRoomSetTeamColorsParams(params))],
      ["room.setObject", (params) =>
        this.operations.setObject(parseRoomSetObjectParams(params))],
      ["room.removeObject", (params) =>
        this.operations.removeObject(parseRoomObjectParams(params, "room.removeObject"))],
      ["room.clearObjects", (params) => {
        parseNoParams(params, "room.clearObjects");
        return this.operations.clearObjects();
      }],
      ["room.setScoreboard", (params) =>
        this.operations.setScoreboard(parseRoomSetScoreboardParams(params))],
      ["room.setMobileScoreboard", (params) =>
        this.operations.setMobileScoreboard(parseRoomSetMobileScoreboardParams(params))],
      ["room.setScoreboardPopup", (params) =>
        this.operations.setScoreboardPopup(parseRoomSetScoreboardPopupParams(params))],
      ["room.setRoomNotice", (params) =>
        this.operations.setRoomNotice(parseRoomSetRoomNoticeParams(params))],
      ["room.setGoalMessages", (params) =>
        this.operations.setGoalMessages(parseRoomSetGoalMessagesParams(params))],
      ["room.setPlayerSpawn", (params) =>
        this.operations.setPlayerSpawn(parseRoomSetPlayerSpawnParams(params))],
      ["room.setPlayerAvatar", (params) =>
        this.operations.setPlayerAvatar(parseRoomSetPlayerAvatarParams(params))],
      ["room.setPlayerColor", (params) =>
        this.operations.setPlayerColor(parseRoomSetPlayerColorParams(params))],
      ["room.setPlayerLook", (params) =>
        this.operations.setPlayerLook(parseRoomSetPlayerLookParams(params))],
      ["room.setTeamLook", (params) =>
        this.operations.setTeamLook(parseRoomSetTeamLookParams(params))],
      ["room.setThreeMen", (params) =>
        this.operations.setThreeMen(parseRoomSetThreeMenParams(params))],
      ["room.setKickoffTouch", (params) =>
        this.operations.setKickoffTouch(parseRoomSetKickoffTouchParams(params))],
      ["room.setNoWaller", (params) =>
        this.operations.setNoWaller(parseRoomSetNoWallerParams(params))],
      ["room.setEnergyRules", (params) =>
        this.operations.setEnergyRules(parseRoomSetEnergyRulesParams(params))],
      ["room.setGoalColor", (params) =>
        this.operations.setGoalColor(parseRoomSetGoalColorParams(params))],
      ["room.setGoalTeam", (params) =>
        this.operations.setGoalTeam(parseRoomSetGoalTeamParams(params))],
      ["room.setPlayerCard", (params) =>
        this.operations.setPlayerCard(parseRoomSetPlayerCardParams(params))],
      ["room.scoreGoal", (params) =>
        this.operations.scoreGoal(parseRoomScoreGoalParams(params))],
      ["room.startGame", (params) => {
        parseNoParams(params, "room.startGame");
        return this.operations.startGame();
      }],
      ["room.stopGame", (params) => {
        parseNoParams(params, "room.stopGame");
        return this.operations.stopGame();
      }],
      ["room.pauseGame", (params) => this.operations.pauseGame(parseRoomPauseParams(params))],
      ["room.setTimeLimit", (params) =>
        this.operations.setTimeLimit(parseRoomTimeLimitParams(params))],
      ["room.setScoreLimit", (params) =>
        this.operations.setScoreLimit(parseRoomScoreLimitParams(params))],
      ["room.setField", (params) =>
        this.operations.setField(parseRoomSetFieldParams(params))],
      ["room.setMap", (params) =>
        this.operations.setMap(parseRoomSetMapParams(params))],
      ["room.setCustomStadium", (params) =>
        this.operations.setCustomStadium(parseRoomSetCustomStadiumParams(params))],
      ["room.setDefaultStadium", (params) =>
        this.operations.setDefaultStadium(parseRoomSetDefaultStadiumParams(params))],
      ["room.setKickRateLimit", (params) =>
        this.operations.setKickRateLimit(parseRoomSetKickRateLimitParams(params))],
      ["room.playSound", (params) =>
        this.operations.playSound(parseRoomPlaySoundParams(params))],
      ["room.setRoomName", (params) =>
        this.operations.setRoomName(parseRoomSetRoomNameParams(params))],
      ["room.setPublic", (params) =>
        this.operations.setPublic(parseRoomSetPublicParams(params))],
      ["room.setPassword", (params) =>
        this.operations.setPassword(parseRoomSetPasswordParams(params))],
      ["room.setMaxPlayers", (params) =>
        this.operations.setMaxPlayers(parseRoomSetMaxPlayersParams(params))],
      ["room.setDiscord", (params) =>
        this.operations.setDiscord(parseRoomSetDiscordParams(params))],
      ["room.setPlatforms", (params) =>
        this.operations.setPlatforms(parseRoomSetPlatformsParams(params))],
      ["room.setLeague", (params) =>
        this.operations.setLeague(parseRoomSetLeagueParams(params))],
    ]);
  }

  public hasMethod(method: string): boolean {
    return this.methods.has(method);
  }

  public async handle(request: RepRequest): Promise<RepResponse | RepBinaryResponse> {
    const handler = this.methods.get(request.method);
    if (!handler) {
      return createRepErrorResponse(
        request.id,
        new RepError("METHOD_NOT_FOUND", `Unknown REP method: ${request.method}.`).toPayload(),
      );
    }

    try {
      const result = await handler(request.params);
      if (result instanceof RepBinaryPayload) {
        const sha256 = sha256Hex(result.bytes);
        const transferId = randomUUID();
        return {
          ...createRepResponse(request.id, {
            transferId,
            size: result.bytes.byteLength,
            sha256,
          }),
          binary: {
            id: transferId,
            size: result.bytes.byteLength,
            sha256,
            bytes: result.bytes,
          },
        };
      }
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

import type { EngineState } from "../Engine.js";
import type {
  BallSnapshot,
  BotHints,
  DiscSnapshot,
  GameTimerSnapshot,
  GlobalLightSnapshot,
  HudSnapshot,
  LightSnapshot,
  NamedPoint,
  PlayerEffect,
  MapScriptStatus,
  RecordingBytes,
  RoomArea,
  RoomBarrier,
  RoomMarker,

  EnergyRules,
  PlatformRule,
  PlayerBadge,
  PlayerLook,
  RoomGoal,
  RoomObjectDefinition,
  RoomZone,
  PlayerSnapshot,
  PlayerSuspensionEntry,
  RoomKickRateLimit,
  RoomMap,
  RoomScores,
  RuntimeHealth,
  RuntimeType,
  Vec3,
} from "./ports/contracts.js";
import type {
  RepRoomAnnouncementParams,
  RepRoomActionResult,
  RepRoomChatParams,
  RepRoomCreateParams,
  RepRoomGetBallPositionParams,
  RepRoomGetPlayerEnergyParams,
  RepRoomGetPlayerParams,
  RepRoomGetTeamCaptainParams,
  RepRoomKickPlayerParams,
  RepRoomMutePlayerParams,
  RepRoomPauseParams,
  RepRoomGetDiscPropertiesParams,
  RepRoomGetTeamLookParams,
  RepRoomObjectParams,
  RepRoomScoreGoalParams,
  RepRoomSetBallPropertiesParams,
  RepRoomSetDiscPropertiesParams,
  RepRoomSetEnergyRulesParams,
  RepRoomSetGoalColorParams,
  RepRoomSetGoalMessagesParams,
  RepRoomSetGoalTeamParams,
  RepRoomSetKickoffTouchParams,
  RepRoomSetMobileScoreboardParams,
  RepRoomSetNoWallerParams,
  RepRoomSetObjectParams,
  RepRoomSetPlayerAvatarParams,
  RepRoomSetPlayerCardParams,
  RepRoomSetPlayerColorParams,
  RepRoomSetPlayerDiscPropertiesParams,
  RepRoomSetPlayerLookParams,
  RepRoomSetPlayerSpawnParams,
  RepRoomSetRoomNoticeParams,
  RepRoomSetScoreboardParams,
  RepRoomSetScoreboardPopupParams,
  RepRoomSetTeamColorsParams,
  RepRoomSetTeamLookParams,
  RepRoomSetThreeMenParams,
  RepRoomPlaySoundParams,
  RepRoomPlayerParams,
  RepRoomReorderPlayersParams,
  RepRoomScoreLimitParams,
  RepRoomSetAfkSecondsParams,
  RepRoomSetCustomStadiumParams,
  RepRoomSetDefaultStadiumParams,
  RepRoomSetDiscordParams,
  RepRoomSetFieldParams,
  RepRoomSetKickRateLimitParams,
  RepRoomSetMapParams,
  RepRoomSetLeagueParams,
  RepRoomSetMaxPlayersParams,
  RepRoomSetPasswordParams,
  RepRoomSetPlatformsParams,
  RepRoomSetPlayerAdminParams,
  RepRoomSetPlayerAfkParams,
  RepRoomSetPlayerAfkPausedParams,
  RepRoomSetPlayerBadgesParams,
  RepRoomSetPlayerEnergyParams,
  RepRoomSetPlayerTeamParams,
  RepRoomSetPublicParams,
  RepRoomSetRoomAdminsParams,
  RepRoomSetRoomNameParams,
  RepRoomSetTeamCaptainParams,
  RepRoomSetTeamsLockParams,
  RepRoomSuspendPlayerParams,
  RepRoomTimeLimitParams,
  RepRoomSetBallParams,
  RepRoomSetTimerParams,
  RepRoomTimerParams,
  RepRoomSetHudParams,
  RepRoomSetBarrierParams,
  RepRoomSetMarkerParams,
  RepRoomIdParams,
  RepRoomSetPlayerEffectParams,
  RepRoomSetLightParams,
  RepRoomSetGlobalLightParams,
  RepRoomResetLightsParams,
  RepRoomAddBotParams,
  RepRoomSetBotTargetParams,
  RepRoomSetBotHintsParams,
  RepRoomIsInAreaParams,
  RepRoomGetPlayerEffectsParams,
  RepRoomBallParams,
  RepRoomSetMapScriptsParams,
  RepRoomSaveReplayParams,
} from "../protocol/rep/messages.js";
import type { RoomInfo } from "../room/snapshots.js";

export interface EngineStatus {
  state: EngineState;
  roomCreated: boolean;
  connected: boolean;
  runtime: RuntimeType;
  runtimeHealth: RuntimeHealth;
}

export interface CloseRoomResult {
  closed: boolean;
}

/**
 * Port consumed by the REP use cases. It keeps protocol handling independent
 * from the concrete Engine and room implementations.
 */
export interface RepEngineOperations {
  getStatus(): EngineStatus;
  /** Returns null when there is no active room. */
  getRoomInfo(): RoomInfo | null;
  /** Returns null when there is no active room. */
  getPlayers(): PlayerSnapshot[] | null;
  getPlayer(params: RepRoomGetPlayerParams): Promise<PlayerSnapshot | null>;
  getScores(): Promise<RoomScores | null>;
  getBallPosition(
    params: RepRoomGetBallPositionParams,
  ): Promise<Vec3 | null>;
  getTeamCaptain(params: RepRoomGetTeamCaptainParams): Promise<string | null>;
  getMap(): Promise<RoomMap | null>;
  getScoreboard(): Promise<unknown>;
  getPlatforms(): Promise<PlatformRule | null>;
  getLeague(): Promise<boolean | null>;
  getReclaimKey(): Promise<string | null>;
  getPlayerBadges(params: RepRoomGetPlayerParams): Promise<PlayerBadge[] | null>;
  getSuspensions(): Promise<PlayerSuspensionEntry[] | null>;
  getAfkSeconds(): Promise<number | null>;
  getPlayerEnergy(params: RepRoomGetPlayerEnergyParams): Promise<number | null>;
  getKickRateLimit(): Promise<RoomKickRateLimit | null>;
  getDiscCount(): Promise<number>;
  getDiscProperties(params: RepRoomGetDiscPropertiesParams): Promise<DiscSnapshot | null>;
  getBalls(): Promise<BallSnapshot[]>;
  getBallProperties(params: RepRoomGetBallPositionParams): Promise<BallSnapshot | null>;
  getPlayerDiscProperties(params: RepRoomGetPlayerParams): Promise<DiscSnapshot | null>;
  getGoals(): Promise<RoomGoal[]>;
  getZones(): Promise<RoomZone[]>;
  getObjects(): Promise<Record<string, RoomObjectDefinition>>;
  getPlayerLook(params: RepRoomGetPlayerParams): Promise<PlayerLook | null>;
  getTeamLook(params: RepRoomGetTeamLookParams): Promise<PlayerLook | null>;
  getThreeMen(): Promise<boolean | null>;
  getKickoffTouch(): Promise<number | null>;
  getNoWaller(): Promise<boolean | null>;
  getEnergyRules(): Promise<EnergyRules | false | null>;
  getTimers(): Promise<GameTimerSnapshot[]>;
  getHud(): Promise<HudSnapshot[]>;
  getAreas(): Promise<RoomArea[]>;
  getPoints(): Promise<NamedPoint[]>;
  isInArea(params: RepRoomIsInAreaParams): Promise<boolean>;
  getBarriers(): Promise<RoomBarrier[]>;
  getMarkers(): Promise<RoomMarker[]>;
  getPlayerEffects(params: RepRoomGetPlayerEffectsParams): Promise<PlayerEffect[]>;
  getLights(): Promise<LightSnapshot[]>;
  getGlobalLight(): Promise<GlobalLightSnapshot | null>;
  getBotHints(): Promise<BotHints | null>;
  getMapScript(): Promise<MapScriptStatus | null>;
  createRoom(config: RepRoomCreateParams): Promise<void>;
  closeRoom(): Promise<void>;
  sendAnnouncement(params: RepRoomAnnouncementParams): Promise<RepRoomActionResult>;
  sendChat(params: RepRoomChatParams): Promise<RepRoomActionResult>;
  playSound(params: RepRoomPlaySoundParams): Promise<RepRoomActionResult>;
  setPlayerTeam(params: RepRoomSetPlayerTeamParams): Promise<RepRoomActionResult>;
  setPlayerAdmin(params: RepRoomSetPlayerAdminParams): Promise<RepRoomActionResult>;
  kickPlayer(params: RepRoomKickPlayerParams): Promise<RepRoomActionResult>;
  clearBan(params: RepRoomPlayerParams): Promise<RepRoomActionResult>;
  clearBans(): Promise<RepRoomActionResult>;
  reorderPlayers(params: RepRoomReorderPlayersParams): Promise<RepRoomActionResult>;
  mutePlayer(params: RepRoomMutePlayerParams): Promise<RepRoomActionResult>;
  unmutePlayer(params: RepRoomPlayerParams): Promise<RepRoomActionResult>;
  setPlayerAfk(params: RepRoomSetPlayerAfkParams): Promise<RepRoomActionResult>;
  setTeamCaptain(params: RepRoomSetTeamCaptainParams): Promise<RepRoomActionResult>;
  setRoomAdmins(params: RepRoomSetRoomAdminsParams): Promise<RepRoomActionResult>;
  setTeamsLock(params: RepRoomSetTeamsLockParams): Promise<RepRoomActionResult>;
  suspendPlayer(params: RepRoomSuspendPlayerParams): Promise<RepRoomActionResult>;
  setPlayerBadges(params: RepRoomSetPlayerBadgesParams): Promise<RepRoomActionResult>;
  setAfkSeconds(params: RepRoomSetAfkSecondsParams): Promise<RepRoomActionResult>;
  setPlayerAfkPaused(params: RepRoomSetPlayerAfkPausedParams): Promise<RepRoomActionResult>;
  setPlayerEnergy(params: RepRoomSetPlayerEnergyParams): Promise<RepRoomActionResult>;
  setDiscProperties(params: RepRoomSetDiscPropertiesParams): Promise<RepRoomActionResult>;
  setPlayerDiscProperties(params: RepRoomSetPlayerDiscPropertiesParams): Promise<RepRoomActionResult>;
  setBall(params: RepRoomSetBallParams): Promise<RepRoomActionResult>;
  setBallProperties(params: RepRoomSetBallPropertiesParams): Promise<RepRoomActionResult>;
  removeBall(params: RepRoomBallParams): Promise<RepRoomActionResult>;
  clearBalls(): Promise<RepRoomActionResult>;
  setTimer(params: RepRoomSetTimerParams): Promise<RepRoomActionResult>;
  clearTimer(params: RepRoomTimerParams): Promise<RepRoomActionResult>;
  clearTimers(): Promise<RepRoomActionResult>;
  setHud(params: RepRoomSetHudParams): Promise<RepRoomActionResult>;
  clearHud(): Promise<RepRoomActionResult>;
  setBarrier(params: RepRoomSetBarrierParams): Promise<RepRoomActionResult>;
  clearBarriers(): Promise<RepRoomActionResult>;
  setMarker(params: RepRoomSetMarkerParams): Promise<RepRoomActionResult>;
  clearMarkers(): Promise<RepRoomActionResult>;
  setPlayerEffect(params: RepRoomSetPlayerEffectParams): Promise<RepRoomActionResult>;
  setLight(params: RepRoomSetLightParams): Promise<RepRoomActionResult>;
  setGlobalLight(params: RepRoomSetGlobalLightParams): Promise<RepRoomActionResult>;
  resetLights(params: RepRoomResetLightsParams): Promise<RepRoomActionResult>;
  addBot(params: RepRoomAddBotParams): Promise<RepRoomActionResult>;
  removeBot(params: RepRoomIdParams): Promise<RepRoomActionResult>;
  setBotTarget(params: RepRoomSetBotTargetParams): Promise<RepRoomActionResult>;
  setBotAim(params: RepRoomSetBotTargetParams): Promise<RepRoomActionResult>;
  setBotHints(params: RepRoomSetBotHintsParams): Promise<RepRoomActionResult>;
  startRecording(): Promise<RepRoomActionResult>;
  stopRecording(): Promise<RecordingBytes>;
  saveReplay(params: RepRoomSaveReplayParams): Promise<RepRoomActionResult>;
  setMapScripts(params: RepRoomSetMapScriptsParams): Promise<RepRoomActionResult>;
  setTeamColors(params: RepRoomSetTeamColorsParams): Promise<RepRoomActionResult>;
  setObject(params: RepRoomSetObjectParams): Promise<RepRoomActionResult>;
  removeObject(params: RepRoomObjectParams): Promise<RepRoomActionResult>;
  clearObjects(): Promise<RepRoomActionResult>;
  setScoreboard(params: RepRoomSetScoreboardParams): Promise<RepRoomActionResult>;
  setMobileScoreboard(params: RepRoomSetMobileScoreboardParams): Promise<RepRoomActionResult>;
  setScoreboardPopup(params: RepRoomSetScoreboardPopupParams): Promise<RepRoomActionResult>;
  setRoomNotice(params: RepRoomSetRoomNoticeParams): Promise<RepRoomActionResult>;
  setGoalMessages(params: RepRoomSetGoalMessagesParams): Promise<RepRoomActionResult>;
  setPlayerSpawn(params: RepRoomSetPlayerSpawnParams): Promise<RepRoomActionResult>;
  setPlayerAvatar(params: RepRoomSetPlayerAvatarParams): Promise<RepRoomActionResult>;
  setPlayerColor(params: RepRoomSetPlayerColorParams): Promise<RepRoomActionResult>;
  setPlayerLook(params: RepRoomSetPlayerLookParams): Promise<RepRoomActionResult>;
  setTeamLook(params: RepRoomSetTeamLookParams): Promise<RepRoomActionResult>;
  setThreeMen(params: RepRoomSetThreeMenParams): Promise<RepRoomActionResult>;
  setKickoffTouch(params: RepRoomSetKickoffTouchParams): Promise<RepRoomActionResult>;
  setNoWaller(params: RepRoomSetNoWallerParams): Promise<RepRoomActionResult>;
  setEnergyRules(params: RepRoomSetEnergyRulesParams): Promise<RepRoomActionResult>;
  setGoalColor(params: RepRoomSetGoalColorParams): Promise<RepRoomActionResult>;
  setGoalTeam(params: RepRoomSetGoalTeamParams): Promise<RepRoomActionResult>;
  setPlayerCard(params: RepRoomSetPlayerCardParams): Promise<RepRoomActionResult>;
  scoreGoal(params: RepRoomScoreGoalParams): Promise<RepRoomActionResult>;
  startGame(): Promise<RepRoomActionResult>;
  stopGame(): Promise<RepRoomActionResult>;
  pauseGame(params: RepRoomPauseParams): Promise<RepRoomActionResult>;
  setTimeLimit(params: RepRoomTimeLimitParams): Promise<RepRoomActionResult>;
  setScoreLimit(params: RepRoomScoreLimitParams): Promise<RepRoomActionResult>;
  setField(params: RepRoomSetFieldParams): Promise<RepRoomActionResult>;
  setMap(params: RepRoomSetMapParams): Promise<RepRoomActionResult>;
  setCustomStadium(params: RepRoomSetCustomStadiumParams): Promise<RepRoomActionResult>;
  setDefaultStadium(params: RepRoomSetDefaultStadiumParams): Promise<RepRoomActionResult>;
  setKickRateLimit(params: RepRoomSetKickRateLimitParams): Promise<RepRoomActionResult>;
  setRoomName(params: RepRoomSetRoomNameParams): Promise<RepRoomActionResult>;
  setPublic(params: RepRoomSetPublicParams): Promise<RepRoomActionResult>;
  setPassword(params: RepRoomSetPasswordParams): Promise<RepRoomActionResult>;
  setMaxPlayers(params: RepRoomSetMaxPlayersParams): Promise<RepRoomActionResult>;
  setDiscord(params: RepRoomSetDiscordParams): Promise<RepRoomActionResult>;
  setPlatforms(params: RepRoomSetPlatformsParams): Promise<RepRoomActionResult>;
  setLeague(params: RepRoomSetLeagueParams): Promise<RepRoomActionResult>;
}

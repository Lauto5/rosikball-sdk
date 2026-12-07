export type EngineLogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_WEIGHT: Record<EngineLogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function configuredLogLevel(): EngineLogLevel {
  const value = process.env.ROSIKBALL_LOG_LEVEL;
  return value === "debug" ||
    value === "info" ||
    value === "warn" ||
    value === "error"
    ? value
    : "info";
}

export function engineLog(
  level: EngineLogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[configuredLogLevel()]) return;
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    scope: "engine",
    level,
    event,
    ...fields,
  });
  if (level === "error" || level === "warn") console.error(line);
  else console.info(line);
}

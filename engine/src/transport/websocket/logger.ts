export type RepLogLevel = "debug" | "info" | "warn" | "error";

export interface RepLogger {
  debug(event: string, fields?: Record<string, unknown>): void;
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
}

const LEVEL_WEIGHT: Record<RepLogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

/**
 * Emits one JSON object per log line. Callers must never pass tokens or other
 * secrets in `fields`.
 */
export class ConsoleRepLogger implements RepLogger {
  private readonly minimum: number;

  public constructor(minimumLevel: RepLogLevel = "info") {
    this.minimum = LEVEL_WEIGHT[minimumLevel];
  }

  public debug(event: string, fields: Record<string, unknown> = {}): void {
    this.write("debug", event, fields);
  }

  public info(event: string, fields: Record<string, unknown> = {}): void {
    this.write("info", event, fields);
  }

  public warn(event: string, fields: Record<string, unknown> = {}): void {
    this.write("warn", event, fields);
  }

  public error(event: string, fields: Record<string, unknown> = {}): void {
    this.write("error", event, fields);
  }

  private write(level: RepLogLevel, event: string, fields: Record<string, unknown>): void {
    if (LEVEL_WEIGHT[level] < this.minimum) return;
    const line = JSON.stringify({
      timestamp: new Date().toISOString(),
      scope: "rep",
      level,
      event,
      ...fields,
    });
    if (level === "error" || level === "warn") console.error(line);
    else console.info(line);
  }
}

export const silentRepLogger: RepLogger = {
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

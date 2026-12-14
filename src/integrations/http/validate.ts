export type JsonRecord = Record<string, unknown>;

export function expectRecord(value: unknown, label: string): JsonRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as JsonRecord;
}

export function readString(record: JsonRecord, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== "string") throw new Error(`${label}.${key} must be a string.`);
  return value;
}

export function readOptionalString(
  record: JsonRecord,
  key: string,
  label: string,
): string | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new Error(`${label}.${key} must be a string.`);
  return value;
}

export function readNullableString(record: JsonRecord, key: string, label: string): string | null {
  const value = record[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error(`${label}.${key} must be a string or null.`);
  return value;
}

export function readNumber(record: JsonRecord, key: string, label: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label}.${key} must be a finite number.`);
  }
  return value;
}

export function readOptionalNumber(
  record: JsonRecord,
  key: string,
  label: string,
): number | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label}.${key} must be a finite number.`);
  }
  return value;
}

export function readNullableNumber(record: JsonRecord, key: string): number | null {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function readInteger(record: JsonRecord, key: string, label: string): number {
  const value = readNumber(record, key, label);
  if (!Number.isInteger(value)) throw new Error(`${label}.${key} must be an integer.`);
  return value;
}

export function readBoolean(record: JsonRecord, key: string, label: string): boolean {
  const value = record[key];
  if (typeof value !== "boolean") throw new Error(`${label}.${key} must be a boolean.`);
  return value;
}

export function readOptionalBoolean(
  record: JsonRecord,
  key: string,
  label: string,
): boolean | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") throw new Error(`${label}.${key} must be a boolean.`);
  return value;
}

export function readArray(record: JsonRecord, key: string, label: string): unknown[] {
  const value = record[key];
  if (!Array.isArray(value)) throw new Error(`${label}.${key} must be an array.`);
  return value;
}

export function readEnum<const T extends readonly string[]>(
  record: JsonRecord,
  key: string,
  label: string,
  allowed: T,
): T[number] {
  const value = record[key];
  if (typeof value !== "string" || !allowed.includes(value)) {
    throw new Error(`${label}.${key} must be one of: ${allowed.join(", ")}.`);
  }
  return value as T[number];
}


export function readTeamOrNull(record: JsonRecord, key: string, label: string): "red" | "blue" | null {
  const value = record[key];
  if (value === null || value === undefined) return null;
  if (value !== "red" && value !== "blue") {
    throw new Error(`${label}.${key} must be "red", "blue" or null.`);
  }
  return value;
}

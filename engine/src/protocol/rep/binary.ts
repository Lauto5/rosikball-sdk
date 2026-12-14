import { createHash } from "node:crypto";

import { RepError } from "./errors.js";
import type { RepResponse } from "./messages.js";

/** Official per-replay limit. Binary REP frames never exceed this payload. */
export const MAX_REPLAY_BYTES = 16 * 1024 * 1024;
const MAX_HEADER_BYTES = 64 * 1024;
const TRANSFER_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/;

export interface RepTransferMeta {
  id: string;
  size: number;
  sha256: string;
}

export interface RepBinaryFrame {
  header: unknown;
  payload: Buffer;
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function parseTransferMeta(value: unknown): RepTransferMeta | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    !TRANSFER_ID_PATTERN.test(record.id) ||
    typeof record.size !== "number" ||
    !Number.isInteger(record.size) ||
    record.size < 0 ||
    record.size > MAX_REPLAY_BYTES ||
    typeof record.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(record.sha256)
  ) {
    return null;
  }
  return { id: record.id, size: record.size, sha256: record.sha256 };
}

/** 4-byte big-endian header length, JSON header and, optionally, raw bytes. */
export function encodeRepBinaryFrame(header: unknown, payload: Uint8Array = new Uint8Array()): Buffer {
  if (payload.byteLength > MAX_REPLAY_BYTES) {
    throw new RepError("PAYLOAD_TOO_LARGE", "The binary payload exceeds the 16 MB replay limit.");
  }
  const headerBytes = Buffer.from(JSON.stringify(header), "utf8");
  if (headerBytes.byteLength > MAX_HEADER_BYTES) {
    throw new RepError("INVALID_MESSAGE", "The binary frame header is too large.");
  }
  const prefix = Buffer.allocUnsafe(4);
  prefix.writeUInt32BE(headerBytes.byteLength, 0);
  return Buffer.concat([prefix, headerBytes, Buffer.from(payload)]);
}

export function decodeRepBinaryFrame(data: Buffer): RepBinaryFrame {
  if (data.byteLength < 4) {
    throw new RepError("INVALID_MESSAGE", "The binary frame is missing its header length.");
  }
  const headerSize = data.readUInt32BE(0);
  if (headerSize === 0 || headerSize > MAX_HEADER_BYTES || data.byteLength < 4 + headerSize) {
    throw new RepError("INVALID_MESSAGE", "The binary frame header is malformed.");
  }
  let header: unknown;
  try {
    header = JSON.parse(data.subarray(4, 4 + headerSize).toString("utf8")) as unknown;
  } catch {
    throw new RepError("INVALID_MESSAGE", "The binary frame header is not valid JSON.");
  }
  const payload = Buffer.from(data.subarray(4 + headerSize));
  if (payload.byteLength > MAX_REPLAY_BYTES) {
    throw new RepError("PAYLOAD_TOO_LARGE", "The binary payload exceeds the 16 MB replay limit.");
  }
  return { header, payload };
}

export function verifyTransfer(meta: RepTransferMeta, payload: Uint8Array): void {
  if (meta.size !== payload.byteLength) {
    throw new RepError("INVALID_TRANSFER", "The binary transfer size does not match its metadata.");
  }
  if (meta.sha256 !== sha256Hex(payload)) {
    throw new RepError("INVALID_TRANSFER", "The binary transfer failed its integrity check.");
  }
}

/** Internal marker returned by request handlers that produce binary bytes. */
export class RepBinaryPayload {
  public constructor(public readonly bytes: Uint8Array) {}
}

export interface RepBinaryResponse extends RepResponse {
  binary: RepTransferMeta & { bytes: Uint8Array };
}

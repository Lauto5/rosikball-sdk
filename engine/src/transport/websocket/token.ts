import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_BYTES = 32;

export function generateRepToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashRepToken(token: string): Buffer {
  return createHash("sha256").update(token, "utf8").digest();
}

export function verifyRepToken(token: string, expectedHash: Buffer): boolean {
  const candidate = hashRepToken(token);
  return candidate.length === expectedHash.length && timingSafeEqual(candidate, expectedHash);
}

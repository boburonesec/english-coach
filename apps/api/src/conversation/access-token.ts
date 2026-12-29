import { createHash } from "node:crypto";

export function isAccessToken(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

/** Only the hash is stored. A plain hash is enough because the token is 256 random bits. */
export function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

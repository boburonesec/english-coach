import { createHash } from "node:crypto";

const ACCESS_TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1_000;
const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function isAccessToken(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

/** Returns null when the header does not carry a well-formed token. */
export function readBearerToken(authorization: string | undefined): string | null {
  const token = authorization?.replace(/^Bearer /, "");
  return isAccessToken(token) ? token : null;
}

/** Only the hash is stored. A plain hash is enough because the token is 256 random bits. */
export function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Matches the conversation only with its own, unexpired token. */
export function accessibleConversation(conversationId: string, accessToken: string) {
  return {
    id: conversationId,
    accessTokenHash: hashAccessToken(accessToken),
    finalizedAt: { gt: new Date(Date.now() - ACCESS_TOKEN_LIFETIME_MS) },
  };
}

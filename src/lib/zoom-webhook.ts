import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_MAX_AGE_MS = 5 * 60 * 1000;

export function createZoomValidationResponse(
  plainToken: string,
  secretToken: string
): { plainToken: string; encryptedToken: string } {
  const encryptedToken = createHmac("sha256", secretToken)
    .update(plainToken)
    .digest("hex");
  return { plainToken, encryptedToken };
}

export function verifyZoomWebhookSignature(options: {
  rawBody: string;
  timestamp: string | null | undefined;
  signature: string | null | undefined;
  secretToken: string;
  nowMs?: number;
  maxAgeMs?: number;
}): boolean {
  const {
    rawBody,
    timestamp,
    signature,
    secretToken,
    nowMs = Date.now(),
    maxAgeMs = DEFAULT_MAX_AGE_MS,
  } = options;

  if (!timestamp || !signature || !secretToken) {
    return false;
  }
  if (!signature.startsWith("v0=")) {
    return false;
  }

  const parsedTs = Number(timestamp);
  if (Number.isFinite(parsedTs) && maxAgeMs > 0) {
    const tsMs = parsedTs < 1e12 ? parsedTs * 1000 : parsedTs;
    if (Math.abs(nowMs - tsMs) > maxAgeMs) {
      return false;
    }
  }

  const message = `v0:${timestamp}:${rawBody}`;
  const expectedSignature = `v0=${createHmac("sha256", secretToken)
    .update(message)
    .digest("hex")}`;

  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expectedSignature, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

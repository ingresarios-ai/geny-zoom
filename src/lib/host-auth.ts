import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const HOST_COOKIE_NAME = "geny_host_auth";
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

export interface HostTokenPayload {
  role: "host";
  via: "pin" | "zoom";
  roomCode?: string;
  exp: number;
}

function getSigningSecret(): string {
  const secret =
    process.env.HOST_PIN?.trim() ||
    process.env.ZOOM_CLIENT_SECRET?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secret) {
    throw new Error(
      "Falta configurar HOST_PIN o ZOOM_CLIENT_SECRET para firmar sesiones de anfitrión."
    );
  }
  return createHash("sha256").update(`geny-host:${secret}`).digest("hex");
}

export function verifyHostPin(candidate: string): boolean {
  const expected = process.env.HOST_PIN?.trim();
  if (!expected || !candidate) return false;

  const a = Buffer.from(candidate.trim(), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function signHostToken(
  input: Omit<HostTokenPayload, "exp">,
  ttlMs = TOKEN_TTL_MS
): string {
  const payload: HostTokenPayload = {
    ...input,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyHostToken(
  token: string,
  requiredRoomCode?: string
): HostTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  try {
    const expectedSig = createHmac("sha256", getSigningSecret())
      .update(encoded)
      .digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as HostTokenPayload;

    if (payload.role !== "host" || typeof payload.exp !== "number") {
      return null;
    }
    if (Date.now() > payload.exp) {
      return null;
    }
    if (
      payload.roomCode &&
      requiredRoomCode &&
      payload.roomCode !== requiredRoomCode
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function isAuthorizedHost(
  request?: Request,
  roomCode?: string
): Promise<boolean> {
  if (request) {
    const pinHeader = request.headers.get("x-host-pin");
    if (pinHeader && verifyHostPin(pinHeader)) {
      return true;
    }
    const tokenHeader = request.headers.get("x-host-token");
    if (tokenHeader && verifyHostToken(tokenHeader, roomCode)) {
      return true;
    }
  }

  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(HOST_COOKIE_NAME)?.value;
    if (cookieToken && verifyHostToken(cookieToken, roomCode)) {
      return true;
    }
  } catch {
    // Outside Next request context (e.g. unit tests)
  }

  return false;
}

export function hashParticipantToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

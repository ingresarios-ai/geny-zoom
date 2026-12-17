import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonNoStore } from "@/lib/api-utils";

export async function GET(request: Request) {
  const clientId = process.env.ZOOM_CLIENT_ID?.trim();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;

  if (!clientId) {
    return jsonNoStore(
      { error: "ZOOM_CLIENT_ID no está configurado en el servidor." },
      503
    );
  }

  const state = randomBytes(16).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");

  const redirectUri = `${appUrl.replace(/\/$/, "")}/api/zoom/callback`;
  const authUrl = new URL("https://zoom.us/oauth/authorize");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  const response = NextResponse.redirect(authUrl.toString());
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  };
  response.cookies.set("geny_zoom_oauth_state", state, cookieOpts);
  response.cookies.set("geny_zoom_pkce_verifier", codeVerifier, cookieOpts);
  return response;
}

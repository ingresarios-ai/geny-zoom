import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { jsonNoStore } from "@/lib/api-utils";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL?.trim() || url.origin
  ).replace(/\/$/, "");

  if (oauthError) {
    return NextResponse.redirect(
      `${appUrl}/zoom?oauth_error=${encodeURIComponent(oauthError)}`
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("geny_zoom_oauth_state")?.value;
  const codeVerifier = cookieStore.get("geny_zoom_pkce_verifier")?.value;

  if (!code) {
    return jsonNoStore(
      { error: "Falta el código de autorización de Zoom." },
      400
    );
  }

  // When flow was initiated via /api/zoom/auth, enforce CSRF state + PKCE
  if (expectedState && (!state || state !== expectedState)) {
    return jsonNoStore(
      { error: "Estado OAuth de Zoom inválido o expirado." },
      400
    );
  }

  const clientId = process.env.ZOOM_CLIENT_ID?.trim();
  const clientSecret = process.env.ZOOM_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return jsonNoStore(
      { error: "Faltan ZOOM_CLIENT_ID o ZOOM_CLIENT_SECRET en el servidor." },
      503
    );
  }

  const redirectUri = `${appUrl}/api/zoom/callback`;
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64"
  );

  const tokenParams = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });
  if (expectedState && codeVerifier) {
    tokenParams.set("code_verifier", codeVerifier);
  }

  const tokenRes = await fetch("https://zoom.us/oauth/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: tokenParams.toString(),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    console.error("[Zoom OAuth] Token exchange failed:", errText);
    return NextResponse.redirect(`${appUrl}/zoom?oauth_error=token_exchange`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  let redirectTarget = `${appUrl}/zoom?installed=1`;

  if (tokenData.access_token) {
    try {
      const deeplinkRes = await fetch(
        "https://api.zoom.us/v2/zoomapp/deeplink",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action: JSON.stringify({
              url: "/zoom",
              role_name: "host",
              verified: 1,
            }),
          }),
        }
      );

      if (deeplinkRes.ok) {
        const dl = (await deeplinkRes.json()) as { deeplink?: string };
        if (dl.deeplink) {
          redirectTarget = dl.deeplink;
        }
      }
    } catch (err) {
      console.warn("[Zoom Deeplink] Fallback to /zoom:", err);
    }
  }

  const response = NextResponse.redirect(redirectTarget);
  response.cookies.delete("geny_zoom_oauth_state");
  response.cookies.delete("geny_zoom_pkce_verifier");
  return response;
}

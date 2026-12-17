import { jsonNoStore } from "@/lib/api-utils";
import {
  createZoomValidationResponse,
  verifyZoomWebhookSignature,
} from "@/lib/zoom-webhook";

interface ZoomWebhookEvent {
  event?: string;
  payload?: {
    plainToken?: string;
    user_id?: string;
    account_id?: string;
    [key: string]: unknown;
  };
}

export async function POST(request: Request) {
  const secretToken =
    process.env.ZOOM_WEBHOOK_SECRET_TOKEN?.trim() ||
    process.env.ZOOM_CLIENT_SECRET?.trim();

  if (!secretToken) {
    return jsonNoStore(
      {
        error:
          "Falta configurar ZOOM_WEBHOOK_SECRET_TOKEN en el servidor.",
      },
      503
    );
  }

  const rawBody = await request.text();
  let eventData: ZoomWebhookEvent;
  try {
    eventData = JSON.parse(rawBody) as ZoomWebhookEvent;
  } catch {
    return jsonNoStore({ error: "Cuerpo JSON inválido." }, 400);
  }

  if (
    eventData.event === "endpoint.url_validation" &&
    typeof eventData.payload?.plainToken === "string"
  ) {
    return jsonNoStore(
      createZoomValidationResponse(eventData.payload.plainToken, secretToken),
      200
    );
  }

  const signature = request.headers.get("x-zm-signature");
  const timestamp = request.headers.get("x-zm-request-timestamp");

  const valid = verifyZoomWebhookSignature({
    rawBody,
    timestamp,
    signature,
    secretToken,
  });

  if (!valid) {
    return jsonNoStore({ error: "Firma de webhook Zoom inválida." }, 401);
  }

  if (eventData.event === "app_deauthorized") {
    // GENY ZOOM LIVE does not store user OAuth tokens or personal Zoom profile data.
    console.info("[Zoom Deauthorize] App desautorizada para cuenta:", {
      accountId: eventData.payload?.account_id ?? "unknown",
    });
  }

  return jsonNoStore({ ok: true }, 200);
}

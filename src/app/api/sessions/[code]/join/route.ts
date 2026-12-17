import { randomBytes } from "node:crypto";
import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { hashParticipantToken } from "@/lib/host-auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getSessionByCode } from "@/lib/session-service";
import { broadcastSessionUpdate, getSupabaseAdmin } from "@/lib/supabase-admin";

const joinSchema = z.object({
  alias: z
    .string()
    .trim()
    .min(1, "Escribe un alias para entrar a la arena.")
    .max(40, "El alias debe tener máximo 40 caracteres."),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`join:${ip}`, 25, 10 * 60 * 1000);
    if (!limit.allowed) {
      return new Response(
        JSON.stringify({
          error: `Demasiados registros seguidos. Espera ${limit.retryAfterSec} segundos.`,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            "Retry-After": String(limit.retryAfterSec),
          },
        }
      );
    }

    const { code } = await context.params;
    const session = await getSessionByCode(code);
    if (!session) {
      return jsonNoStore({ error: "Sala no encontrada." }, 404);
    }

    const body = joinSchema.parse(await request.json());
    const sb = getSupabaseAdmin();

    const { count, error: countErr } = await sb
      .from("geny_zoom_participants")
      .select("id", { count: "exact", head: true })
      .eq("session_id", session.id);

    if (!countErr && typeof count === "number" && count >= 500) {
      return jsonNoStore(
        { error: "Esta sala alcanzó el límite máximo de 500 participantes." },
        409
      );
    }

    const rawToken = randomBytes(24).toString("base64url");
    const tokenHash = hashParticipantToken(rawToken);

    const { data, error } = await sb
      .from("geny_zoom_participants")
      .insert({
        session_id: session.id,
        alias: body.alias,
        token_hash: tokenHash,
        xp: 0,
      })
      .select("id, alias, xp")
      .single();

    if (error || !data) {
      return jsonNoStore(
        { error: error?.message || "No se pudo registrar el jugador." },
        400
      );
    }

    await broadcastSessionUpdate(session.room_code, { type: "join" });

    return jsonNoStore({
      token: rawToken,
      participantId: data.id,
      alias: data.alias,
      sessionNonce: session.session_nonce,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

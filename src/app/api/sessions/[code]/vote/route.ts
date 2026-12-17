import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { calculateVoteXp } from "@/lib/game-rules";
import { hashParticipantToken } from "@/lib/host-auth";
import { getSessionByCode } from "@/lib/session-service";
import { broadcastSessionUpdate, getSupabaseAdmin } from "@/lib/supabase-admin";

const voteSchema = z.object({
  token: z.string().min(10, "Sesión de jugador inválida."),
  round: z.number().int().min(0),
  choice: z.enum(["Comprar", "Vender", "Esperar"]),
  hypothesis: z.string().trim().max(500).default(""),
  invalidation: z.string().trim().max(500).default(""),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const session = await getSessionByCode(code);
    if (!session) {
      return jsonNoStore({ error: "Sala no encontrada." }, 404);
    }

    const body = voteSchema.parse(await request.json());

    if (session.phase !== "open") {
      return jsonNoStore(
        { error: "La votación no está abierta en este momento." },
        409
      );
    }
    if (body.round !== session.current_round) {
      return jsonNoStore(
        { error: "La ronda cambió. Actualizando estado..." },
        409
      );
    }

    const sb = getSupabaseAdmin();
    const tokenHash = hashParticipantToken(body.token);
    const { data: participant, error: pErr } = await sb
      .from("geny_zoom_participants")
      .select("id, xp")
      .eq("session_id", session.id)
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (pErr || !participant) {
      return jsonNoStore(
        { error: "Tu sesión expiró o pertenece a otra sala. Vuelve a unirte." },
        401
      );
    }

    const xpAwarded = calculateVoteXp(body.hypothesis, body.invalidation);

    const { error: subErr } = await sb.from("geny_zoom_submissions").insert({
      session_id: session.id,
      participant_id: participant.id,
      round_index: session.current_round,
      choice: body.choice,
      hypothesis: body.hypothesis,
      invalidation: body.invalidation,
      xp_awarded: xpAwarded,
    });

    if (subErr) {
      if (subErr.code === "23505") {
        return jsonNoStore(
          { error: "Ya registraste tu decisión en esta ronda." },
          409
        );
      }
      return jsonNoStore({ error: subErr.message }, 400);
    }

    const { data: allSubs } = await sb
      .from("geny_zoom_submissions")
      .select("xp_awarded")
      .eq("participant_id", participant.id);

    const totalXp = (allSubs ?? []).reduce(
      (sum, row) => sum + (row.xp_awarded ?? 0),
      0
    );

    await sb
      .from("geny_zoom_participants")
      .update({ xp: totalXp })
      .eq("id", participant.id);

    await broadcastSessionUpdate(session.room_code, { type: "vote" });

    return jsonNoStore({ xpAwarded, totalXp });
  } catch (err) {
    return handleApiError(err);
  }
}

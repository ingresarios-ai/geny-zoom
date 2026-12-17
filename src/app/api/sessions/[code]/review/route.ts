import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { calculateReviewXp } from "@/lib/game-rules";
import { hashParticipantToken } from "@/lib/host-auth";
import { getSessionByCode } from "@/lib/session-service";
import { broadcastSessionUpdate, getSupabaseAdmin } from "@/lib/supabase-admin";

const reviewSchema = z.object({
  token: z.string().min(10, "Sesión de jugador inválida."),
  round: z.number().int().min(0),
  lesson: z
    .string()
    .trim()
    .min(3, "Escribe al menos 3 caracteres sobre tu aprendizaje.")
    .max(600),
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

    const body = reviewSchema.parse(await request.json());

    if (session.phase !== "reveal") {
      return jsonNoStore(
        { error: "El aprendizaje solo se registra durante la revelación." },
        409
      );
    }
    if (body.round !== session.current_round) {
      return jsonNoStore(
        { error: "La ronda ya avanzó." },
        409
      );
    }

    const sb = getSupabaseAdmin();
    const tokenHash = hashParticipantToken(body.token);
    const { data: participant, error: pErr } = await sb
      .from("geny_zoom_participants")
      .select("id")
      .eq("session_id", session.id)
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (pErr || !participant) {
      return jsonNoStore({ error: "Jugador no encontrado en esta sala." }, 401);
    }

    const { data: existingSub } = await sb
      .from("geny_zoom_submissions")
      .select("id, reviewed, xp_awarded")
      .eq("session_id", session.id)
      .eq("participant_id", participant.id)
      .eq("round_index", session.current_round)
      .maybeSingle();

    if (!existingSub) {
      return jsonNoStore(
        { error: "Debes haber registrado una decisión en esta ronda." },
        409
      );
    }
    if (existingSub.reviewed) {
      return jsonNoStore(
        { error: "Ya registraste tu aprendizaje en esta ronda." },
        409
      );
    }

    const bonusXp = calculateReviewXp(body.lesson);
    const newSubmissionXp = (existingSub.xp_awarded ?? 40) + bonusXp;

    const { data: updatedRows, error: updErr } = await sb
      .from("geny_zoom_submissions")
      .update({
        lesson: body.lesson,
        reviewed: true,
        xp_awarded: newSubmissionXp,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingSub.id)
      .eq("reviewed", false)
      .select("id");

    if (updErr || !updatedRows || updatedRows.length === 0) {
      return jsonNoStore(
        { error: "No se pudo guardar el aprendizaje." },
        409
      );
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

    await broadcastSessionUpdate(session.room_code, { type: "review" });

    return jsonNoStore({ ok: true, bonusXp, totalXp });
  } catch (err) {
    return handleApiError(err);
  }
}

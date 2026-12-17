import { randomBytes } from "node:crypto";
import { z } from "zod";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { computeNextRoundState } from "@/lib/game-rules";
import { isAuthorizedHost } from "@/lib/host-auth";
import { getSessionByCode } from "@/lib/session-service";
import { broadcastSessionUpdate, getSupabaseAdmin } from "@/lib/supabase-admin";

const hostActionSchema = z.object({
  action: z.enum(["open", "close", "reveal", "next", "reset"]),
  clearParticipants: z.boolean().optional(),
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

    if (!(await isAuthorizedHost(request, session.room_code))) {
      return jsonNoStore(
        { error: "Acceso denegado. Inicia sesión como anfitrión." },
        401
      );
    }

    const body = hostActionSchema.parse(await request.json());
    const totalRounds = session.scenario_ids.length || 3;
    const nextState = computeNextRoundState(
      session.phase,
      session.current_round,
      totalRounds,
      body.action
    );

    if (!nextState) {
      return jsonNoStore(
        {
          error: `Acción '${body.action}' no válida desde la fase '${session.phase}'.`,
        },
        409
      );
    }

    const sb = getSupabaseAdmin();

    if (body.action === "reset") {
      if (body.clearParticipants) {
        await sb
          .from("geny_zoom_participants")
          .delete()
          .eq("session_id", session.id);
      } else {
        await sb
          .from("geny_zoom_submissions")
          .delete()
          .eq("session_id", session.id);
        await sb
          .from("geny_zoom_participants")
          .update({ xp: 0 })
          .eq("session_id", session.id);
      }
    }

    const updates: Record<string, unknown> = {
      phase: nextState.phase,
      current_round: nextState.currentRound,
      updated_at: new Date().toISOString(),
    };
    if (nextState.rotateNonce) {
      updates.session_nonce = randomBytes(8).toString("hex");
    }

    const { error } = await sb
      .from("geny_zoom_sessions")
      .update(updates)
      .eq("id", session.id);

    if (error) {
      return jsonNoStore({ error: error.message }, 400);
    }

    await broadcastSessionUpdate(session.room_code, {
      type: "host_action",
      action: body.action,
      phase: nextState.phase,
      round: nextState.currentRound,
    });

    return jsonNoStore({
      ok: true,
      phase: nextState.phase,
      currentRound: nextState.currentRound,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

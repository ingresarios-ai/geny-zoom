import { NextResponse } from "next/server";
import { handleApiError, jsonNoStore } from "@/lib/api-utils";
import { isAuthorizedHost } from "@/lib/host-auth";
import { getSessionByCode } from "@/lib/session-service";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { ScenarioRow } from "@/lib/types";

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(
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

    const sb = getSupabaseAdmin();
    const [pRes, subRes, scRes] = await Promise.all([
      sb
        .from("geny_zoom_participants")
        .select("id, alias, xp, created_at")
        .eq("session_id", session.id)
        .order("xp", { ascending: false }),
      sb
        .from("geny_zoom_submissions")
        .select("*")
        .eq("session_id", session.id)
        .order("round_index", { ascending: true })
        .order("created_at", { ascending: true }),
      session.scenario_ids.length > 0
        ? sb
            .from("geny_zoom_scenarios")
            .select("*")
            .in("id", session.scenario_ids)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const participants = pRes.data ?? [];
    const submissions = subRes.data ?? [];
    const scenarios = (scRes.data ?? []) as ScenarioRow[];
    const participantMap = new Map(participants.map((p) => [p.id, p]));
    const scenarioMap = new Map(scenarios.map((s) => [s.id, s]));

    const enrichedSubmissions = submissions.map((sub) => {
      const participant = participantMap.get(sub.participant_id);
      const scenarioId = session.scenario_ids[sub.round_index];
      const scenario = scenarioId ? scenarioMap.get(scenarioId) : undefined;
      return {
        round: sub.round_index + 1,
        scenario: scenario?.title ?? `Ronda ${sub.round_index + 1}`,
        alias: participant?.alias ?? "Anónimo",
        choice: sub.choice,
        hypothesis: sub.hypothesis,
        invalidation: sub.invalidation,
        lesson: sub.lesson,
        reviewed: sub.reviewed,
        xpAwarded: sub.xp_awarded,
        createdAt: sub.created_at,
      };
    });

    const format = new URL(request.url).searchParams.get("format") || "json";

    if (format === "csv") {
      const headers = [
        "Ronda",
        "Escenario",
        "Jugador",
        "Decision",
        "Hipotesis",
        "Invalidacion",
        "Aprendizaje",
        "Revisado",
        "XP Ronda",
        "Fecha",
      ];
      const lines = [
        headers.map(escapeCsvCell).join(","),
        ...enrichedSubmissions.map((row) =>
          [
            row.round,
            row.scenario,
            row.alias,
            row.choice,
            row.hypothesis,
            row.invalidation,
            row.lesson,
            row.reviewed ? "Sí" : "No",
            row.xpAwarded,
            row.createdAt,
          ]
            .map(escapeCsvCell)
            .join(",")
        ),
      ];
      // UTF-8 BOM so Excel opens Spanish accents cleanly
      const csv = "\uFEFF" + lines.join("\r\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="geny-${session.room_code.toLowerCase()}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(
      JSON.stringify(
        {
          session: {
            roomCode: session.room_code,
            title: session.title,
            phase: session.phase,
            currentRound: session.current_round,
            exportedAt: new Date().toISOString(),
          },
          ranking: participants.map((p) => ({
            alias: p.alias,
            xp: p.xp,
          })),
          submissions: enrichedSubmissions,
        },
        null,
        2
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="geny-${session.room_code.toLowerCase()}.json"`,
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

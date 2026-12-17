import {
  emptyChoiceCounts,
  generateRoomCode,
  normalizeRoomCode,
} from "./game-rules";
import { hashParticipantToken } from "./host-auth";
import { getSupabaseAdmin } from "./supabase-admin";
import type {
  Choice,
  ParticipantSelfState,
  Phase,
  ScenarioPublic,
  ScenarioRow,
  SessionPublicState,
  SessionSummary,
} from "./types";

interface DbSessionRow {
  id: string;
  room_code: string;
  title: string;
  zoom_meeting_uuid: string | null;
  phase: Phase;
  current_round: number;
  scenario_ids: string[];
  session_nonce: string;
  created_at: string;
  updated_at: string;
}

export async function listAllScenarios(
  onlyActive = false
): Promise<ScenarioRow[]> {
  const sb = getSupabaseAdmin();
  let query = sb
    .from("geny_zoom_scenarios")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (onlyActive) {
    query = query.eq("is_active", true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Error al leer escenarios: ${error.message}`);
  }
  return (data ?? []) as ScenarioRow[];
}

export async function createSessionRecord(options: {
  title?: string;
  roomCode?: string;
  zoomMeetingUuid?: string | null;
  scenarioIds?: string[];
}): Promise<SessionSummary> {
  const sb = getSupabaseAdmin();

  let scenarioIds = options.scenarioIds?.filter(Boolean) ?? [];
  if (scenarioIds.length === 0) {
    const activeScenarios = await listAllScenarios(true);
    scenarioIds = activeScenarios.slice(0, 3).map((s) => s.id);
    if (scenarioIds.length === 0) {
      throw new Error(
        "No hay escenarios activos en geny_zoom_scenarios para crear la sala."
      );
    }
  }

  const requestedCode = options.roomCode
    ? normalizeRoomCode(options.roomCode)
    : "";

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = requestedCode || generateRoomCode();
    const { data, error } = await sb
      .from("geny_zoom_sessions")
      .insert({
        room_code: code,
        title: (options.title?.trim() || "GENY GAME NIGHT").slice(0, 80),
        zoom_meeting_uuid: options.zoomMeetingUuid?.trim() || null,
        scenario_ids: scenarioIds,
      })
      .select("*")
      .single();

    if (!error && data) {
      return data as SessionSummary;
    }

    if (requestedCode || error?.code !== "23505") {
      throw new Error(`No se pudo crear la sala: ${error?.message}`);
    }
  }

  throw new Error("No se pudo generar un código de sala único.");
}

export async function getOrCreateSessionForZoomMeeting(
  meetingUuid: string
): Promise<SessionSummary> {
  const sb = getSupabaseAdmin();
  const cleanUuid = meetingUuid.trim();

  const { data: existing, error: fetchError } = await sb
    .from("geny_zoom_sessions")
    .select("*")
    .eq("zoom_meeting_uuid", cleanUuid)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Error buscando reunión Zoom: ${fetchError.message}`);
  }
  if (existing) {
    return existing as SessionSummary;
  }

  try {
    return await createSessionRecord({
      title: "GENY GAME NIGHT · ZOOM",
      zoomMeetingUuid: cleanUuid,
    });
  } catch (err) {
    // Handle concurrent request race on zoom_meeting_uuid unique index
    const { data: retry } = await sb
      .from("geny_zoom_sessions")
      .select("*")
      .eq("zoom_meeting_uuid", cleanUuid)
      .maybeSingle();
    if (retry) return retry as SessionSummary;
    throw err;
  }
}

export async function getSessionByCode(
  roomCode: string
): Promise<DbSessionRow | null> {
  const sb = getSupabaseAdmin();
  const code = normalizeRoomCode(roomCode);
  if (!code) return null;

  const { data, error } = await sb
    .from("geny_zoom_sessions")
    .select("*")
    .eq("room_code", code)
    .maybeSingle();

  if (error) {
    throw new Error(`Error consultando sala: ${error.message}`);
  }
  return (data as DbSessionRow | null) ?? null;
}

export async function getSessionPublicState(
  roomCode: string,
  participantToken?: string | null
): Promise<SessionPublicState | null> {
  const session = await getSessionByCode(roomCode);
  if (!session) return null;

  const sb = getSupabaseAdmin();

  const [participantsRes, submissionsRes, scenariosRes] = await Promise.all([
    sb
      .from("geny_zoom_participants")
      .select("id, alias, xp")
      .eq("session_id", session.id)
      .order("xp", { ascending: false })
      .order("created_at", { ascending: true }),
    sb
      .from("geny_zoom_submissions")
      .select("participant_id, choice, reviewed")
      .eq("session_id", session.id)
      .eq("round_index", session.current_round),
    session.scenario_ids.length > 0
      ? sb
          .from("geny_zoom_scenarios")
          .select("*")
          .in("id", session.scenario_ids)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (participantsRes.error) {
    throw new Error(participantsRes.error.message);
  }
  if (submissionsRes.error) {
    throw new Error(submissionsRes.error.message);
  }
  if (scenariosRes.error) {
    throw new Error(scenariosRes.error.message);
  }

  const participants = participantsRes.data ?? [];
  const submissions = submissionsRes.data ?? [];
  const scenarioRows = (scenariosRes.data ?? []) as ScenarioRow[];
  const scenarioMap = new Map(scenarioRows.map((s) => [s.id, s]));
  const orderedScenarios = session.scenario_ids
    .map((id) => scenarioMap.get(id))
    .filter((s): s is ScenarioRow => Boolean(s));

  const currentScenarioRow =
    orderedScenarios[session.current_round] ?? orderedScenarios[0] ?? null;

  const isRevealed =
    session.phase === "reveal" || session.phase === "finished";

  const scenario: ScenarioPublic | null = currentScenarioRow
    ? {
        id: currentScenarioRow.id,
        slug: currentScenarioRow.slug,
        title: currentScenarioRow.title,
        description: currentScenarioRow.description,
        pastPrices: currentScenarioRow.past_prices,
        futurePrices: isRevealed ? currentScenarioRow.future_prices : null,
        lesson: isRevealed ? currentScenarioRow.lesson : null,
      }
    : null;

  let counts: Record<Choice, number> | null = null;
  if (isRevealed) {
    counts = emptyChoiceCounts();
    for (const sub of submissions) {
      const c = sub.choice as Choice;
      if (c in counts) counts[c] += 1;
    }
  }

  let me: ParticipantSelfState | null = null;
  if (participantToken && participantToken.trim().length > 0) {
    const tokenHash = hashParticipantToken(participantToken.trim());
    const { data: myParticipant } = await sb
      .from("geny_zoom_participants")
      .select("id, alias, xp")
      .eq("session_id", session.id)
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (myParticipant) {
      const mySubmission = submissions.find(
        (sub) => sub.participant_id === myParticipant.id
      );
      me = {
        participantId: myParticipant.id,
        alias: myParticipant.alias,
        xp: myParticipant.xp,
        hasVotedCurrentRound: Boolean(mySubmission),
        hasReviewedCurrentRound: Boolean(mySubmission?.reviewed),
        currentChoice: (mySubmission?.choice as Choice | undefined) ?? null,
      };
    }
  }

  return {
    sessionId: session.id,
    roomCode: session.room_code,
    title: session.title,
    phase: session.phase,
    currentRound: session.current_round,
    totalRounds: orderedScenarios.length || 3,
    sessionNonce: session.session_nonce,
    participantCount: participants.length,
    submittedCount: submissions.length,
    reviewedCount: submissions.filter((s) => s.reviewed).length,
    scenario,
    counts,
    ranking: participants.slice(0, 20).map((p) => ({
      alias: p.alias,
      xp: p.xp,
    })),
    me,
  };
}

export async function listSessionsWithCounts(): Promise<SessionSummary[]> {
  const sb = getSupabaseAdmin();
  const { data: sessions, error } = await sb
    .from("geny_zoom_sessions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    throw new Error(`Error al listar sesiones: ${error.message}`);
  }
  const rows = (sessions ?? []) as DbSessionRow[];
  if (rows.length === 0) return [];

  const sessionIds = rows.map((r) => r.id);
  const [pRes, sRes] = await Promise.all([
    sb
      .from("geny_zoom_participants")
      .select("session_id")
      .in("session_id", sessionIds),
    sb
      .from("geny_zoom_submissions")
      .select("session_id")
      .in("session_id", sessionIds),
  ]);

  const pCounts = new Map<string, number>();
  for (const row of pRes.data ?? []) {
    pCounts.set(row.session_id, (pCounts.get(row.session_id) ?? 0) + 1);
  }
  const sCounts = new Map<string, number>();
  for (const row of sRes.data ?? []) {
    sCounts.set(row.session_id, (sCounts.get(row.session_id) ?? 0) + 1);
  }

  return rows.map((r) => ({
    ...r,
    participantCount: pCounts.get(r.id) ?? 0,
    submissionCount: sCounts.get(r.id) ?? 0,
  }));
}

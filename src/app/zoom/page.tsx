import { headers } from "next/headers";
import Link from "next/link";
import { LiveArenaClient } from "@/components/LiveArenaClient";
import { signHostToken } from "@/lib/host-auth";
import {
  createSessionRecord,
  getOrCreateSessionForZoomMeeting,
  listSessionsWithCounts,
} from "@/lib/session-service";
import { SupabaseConfigError } from "@/lib/supabase-admin";
import { decryptZoomAppContext, isZoomHostContext } from "@/lib/zoom-context";

export const dynamic = "force-dynamic";

export default async function ZoomAppPage({
  searchParams,
}: {
  searchParams: Promise<{
    room?: string;
    installed?: string;
    oauth_error?: string;
  }>;
}) {
  const [hdrs, query] = await Promise.all([headers(), searchParams]);
  const zoomHeader = hdrs.get("x-zoom-app-context");
  const zoomSecret = process.env.ZOOM_CLIENT_SECRET?.trim();

  let inZoomContext = false;
  let meetingUuid: string | undefined;
  let hostModeFromZoom = false;
  let role: string | undefined;
  let meetingTyp: string | undefined;

  if (zoomHeader && zoomSecret) {
    try {
      const ctx = decryptZoomAppContext(zoomHeader, zoomSecret);
      inZoomContext = true;
      meetingUuid = ctx.mid ? String(ctx.mid) : undefined;
      role = ctx.role ? String(ctx.role) : undefined;
      meetingTyp = ctx.typ ? String(ctx.typ) : undefined;
      hostModeFromZoom = isZoomHostContext(ctx);
    } catch (err) {
      console.warn("[Zoom Context] No se pudo descifrar el contexto:", err);
    }
  }

  let roomCode = query.room?.trim().toUpperCase() || "";
  let configMissingMessage: string | null = null;

  try {
    if (meetingUuid) {
      const session = await getOrCreateSessionForZoomMeeting(meetingUuid);
      roomCode = session.room_code;
    } else if (!roomCode) {
      const existing = await listSessionsWithCounts();
      if (existing.length > 0) {
        roomCode = existing[0].room_code;
      } else {
        const created = await createSessionRecord({
          title: "GENY GAME NIGHT · ZOOM",
        });
        roomCode = created.room_code;
      }
    }
  } catch (err) {
    if (err instanceof SupabaseConfigError) {
      configMissingMessage = err.message;
    } else {
      configMissingMessage =
        err instanceof Error
          ? err.message
          : "No se pudo inicializar la sala en Supabase.";
    }
  }

  if (configMissingMessage || !roomCode) {
    return (
      <main className="min-h-dvh flex items-center justify-center p-4">
        <div className="geny-card max-w-md w-full p-6 space-y-4">
          <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48] uppercase">
            GENY LIVE · CONFIGURACIÓN PENDIENTE
          </p>
          <h1 className="text-xl font-black">Falta conectar la base de datos</h1>
          <p className="text-sm text-[#b9cbc1]">
            {configMissingMessage ||
              "Configura SUPABASE_SECRET_KEY en tus variables de entorno para activar las salas en vivo."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/play"
              className="rounded-xl bg-[#c5ff48] px-4 py-2 text-sm font-bold text-[#10180a]"
            >
              Probar modo individual
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-[#40574b] bg-[#172820] px-4 py-2 text-sm font-bold"
            >
              Inicio
            </Link>
          </div>
        </div>
      </main>
    );
  }

  let initialHostToken: string | null = null;
  if (hostModeFromZoom) {
    try {
      initialHostToken = signHostToken({
        role: "host",
        via: "zoom",
        roomCode,
      });
    } catch {
      initialHostToken = null;
    }
  }

  return (
    <LiveArenaClient
      initialRoomCode={roomCode}
      mode="zoom"
      initialHostToken={initialHostToken}
      initialZoomMeta={{
        inZoomContext,
        role,
        meetingTyp,
        installed: query.installed === "1",
        oauthError: query.oauth_error,
      }}
    />
  );
}

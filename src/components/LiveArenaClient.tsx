"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  PauseCircle,
  Radio,
  RotateCcw,
  Share2,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { CandlestickChart } from "./CandlestickChart";
import { copyTextToClipboard } from "@/lib/clipboard";
import { PHASE_LABELS, PHASE_TRANSITIONS } from "@/lib/game-rules";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import {
  CHOICES,
  type Choice,
  type HostAction,
  type SessionPublicState,
} from "@/lib/types";

interface LiveArenaClientProps {
  initialRoomCode: string;
  mode: "zoom" | "room" | "screen";
  initialHostToken?: string | null;
  initialZoomMeta?: {
    inZoomContext: boolean;
    role?: string;
    meetingTyp?: string;
    installed?: boolean;
    oauthError?: string;
  };
}

const CHOICE_META: Record<
  Choice,
  { label: string; hint: string; Icon: typeof TrendingUp }
> = {
  Comprar: {
    label: "Comprar",
    hint: "Escenario alcista con confirmación clara",
    Icon: TrendingUp,
  },
  Vender: {
    label: "Vender",
    hint: "Ruptura bajista o rechazo de resistencia",
    Icon: TrendingDown,
  },
  Esperar: {
    label: "Esperar",
    hint: "Sin ventaja identificable todavía",
    Icon: PauseCircle,
  },
};

export function LiveArenaClient({
  initialRoomCode,
  mode,
  initialHostToken = null,
  initialZoomMeta,
}: LiveArenaClientProps) {
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [state, setState] = useState<SessionPublicState | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [participantToken, setParticipantToken] = useState<string>("");
  const [hostToken, setHostToken] = useState<string | null>(initialHostToken);
  const [isHostSession, setIsHostSession] = useState<boolean>(
    Boolean(initialHostToken)
  );
  const [hostPinInput, setHostPinInput] = useState("");
  const [showHostAuthBox, setShowHostAuthBox] = useState(false);

  const [aliasInput, setAliasInput] = useState("");
  const [choice, setChoice] = useState<Choice | "">("");
  const [hypothesis, setHypothesis] = useState("");
  const [invalidation, setInvalidation] = useState("");
  const [lesson, setLesson] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manualCopyUrl, setManualCopyUrl] = useState<string | null>(null);

  const [zoomStatus, setZoomStatus] = useState<string>(
    initialZoomMeta?.inZoomContext
      ? "Conectando con Zoom SDK…"
      : mode === "zoom"
        ? "Modo navegador · abre desde Zoom Apps para invitar en 1 clic"
        : ""
  );
  const [zoomSdkReady, setZoomSdkReady] = useState(false);
  const [realtimeLive, setRealtimeLive] = useState(false);

  const tokenStorageKey = `geny_zoom_token_${roomCode}`;
  const nonceStorageKey = `geny_zoom_nonce_${roomCode}`;

  const aliasId = useId();
  const hypId = useId();
  const invId = useId();
  const lessonId = useId();
  const pinId = useId();

  const tokenRef = useRef(participantToken);
  useEffect(() => {
    tokenRef.current = participantToken;
  }, [participantToken]);

  useEffect(() => {
    if (hostToken) return;
    fetch("/api/host/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { authorized?: boolean }) => {
        if (d.authorized) setIsHostSession(true);
      })
      .catch(() => {});
  }, [hostToken]);

  const fetchState = useCallback(
    async (overrideToken?: string) => {
      let activeToken =
        overrideToken !== undefined ? overrideToken : tokenRef.current;
      if (!activeToken) {
        try {
          activeToken = window.localStorage.getItem(tokenStorageKey) || "";
        } catch {
          activeToken = "";
        }
      }
      try {
        const headers: Record<string, string> = {};
        if (activeToken) {
          headers["x-participant-token"] = activeToken;
        }
        const res = await fetch(
          `/api/sessions/${encodeURIComponent(roomCode)}/state`,
          {
            cache: "no-store",
            headers,
          }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "No se pudo consultar la sala.");
        }
        const nextState = data as SessionPublicState;

        if (activeToken && !tokenRef.current) {
          tokenRef.current = activeToken;
          setParticipantToken(activeToken);
        }

        try {
          const prevNonce = window.localStorage.getItem(nonceStorageKey);
          if (prevNonce && prevNonce !== nextState.sessionNonce) {
            window.localStorage.removeItem(tokenStorageKey);
            setParticipantToken("");
            setChoice("");
            setHypothesis("");
            setInvalidation("");
            setLesson("");
          }
          window.localStorage.setItem(nonceStorageKey, nextState.sessionNonce);
        } catch {
          // ignore
        }

        setState(nextState);
        setConnectionError(null);
      } catch (err) {
        setConnectionError(
          err instanceof Error
            ? err.message
            : "Sin conexión con el servidor. Reintentando…"
        );
      } finally {
        setLoading(false);
      }
    },
    [roomCode, nonceStorageKey, tokenStorageKey]
  );

  // Reset form inputs when round changes
  const prevRoundRef = useRef<number | null>(null);
  useEffect(() => {
    if (!state) return;
    const roundChanged =
      prevRoundRef.current !== null &&
      prevRoundRef.current !== state.currentRound;
    prevRoundRef.current = state.currentRound;
    if (!roundChanged) return;

    Promise.resolve().then(() => {
      setChoice("");
      setHypothesis("");
      setInvalidation("");
      setLesson("");
      setActionError(null);
      setActionMessage(null);
    });
  }, [state]);

  // Initial load + Supabase Realtime Broadcast + gentle fallback
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchState();
    });

    const sb = getSupabaseBrowser();
    let channel: ReturnType<NonNullable<typeof sb>["channel"]> | null = null;
    if (sb) {
      channel = sb
        .channel(`geny-zoom:${roomCode}`)
        .on("broadcast", { event: "state_updated" }, () => {
          fetchState();
        })
        .subscribe((status) => {
          setRealtimeLive(status === "SUBSCRIBED");
        });
    }

    const fallbackInterval = window.setInterval(() => {
      fetchState();
    }, 15000);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        fetchState();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.clearInterval(fallbackInterval);
      document.removeEventListener("visibilitychange", onVisible);
      if (sb && channel) {
        sb.removeChannel(channel);
      }
    };
  }, [roomCode, fetchState]);

  // Zoom Apps SDK initialization
  useEffect(() => {
    if (mode !== "zoom") return;
    let cancelled = false;
    let timeoutId: number | undefined;

    (async () => {
      try {
        const mod = await import("@zoom/appssdk");
        const zoomSdk = mod.default;

        const configResult = await Promise.race([
          zoomSdk.config({
            version: "0.16",
            capabilities: [
              "getRunningContext",
              "getMeetingUUID",
              "startCollaborate",
              "leaveCollaborate",
              "onCollaborateChange",
              "sendAppInvitationToAllParticipants",
              "openUrl",
            ],
          }),
          new Promise<never>((_, reject) => {
            timeoutId = window.setTimeout(
              () => reject(new Error("timeout")),
              3500
            );
          }),
        ]);

        if (cancelled) return;
        setZoomSdkReady(true);
        const ctxLabel = configResult.runningContext || "reunión";
        setZoomStatus(`Zoom SDK conectado · ${ctxLabel}`);

        // Resolve canonical room for this Zoom meeting if SDK reports a meetingUUID
        try {
          const uuidRes = await zoomSdk.getMeetingUUID();
          if (uuidRes?.meetingUUID && !cancelled) {
            const resolveRes = await fetch("/api/zoom/resolve", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ meetingUUID: uuidRes.meetingUUID }),
            });
            if (resolveRes.ok) {
              const resolved = (await resolveRes.json()) as {
                roomCode: string;
              };
              if (resolved.roomCode && resolved.roomCode !== roomCode) {
                setRoomCode(resolved.roomCode);
              }
            }
          }
        } catch {
          // Meeting UUID may not be available in main client context
        }
      } catch {
        if (!cancelled) {
          setZoomSdkReady(false);
          setZoomStatus(
            initialZoomMeta?.inZoomContext
              ? "Contexto Zoom detectado · SDK en modo limitado"
              : "Modo navegador · listo para probar o compartir link"
          );
        }
      } finally {
        if (timeoutId) window.clearTimeout(timeoutId);
      }
    })();

    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [mode, initialZoomMeta?.inZoomContext, roomCode]);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setActionMessage(null);
    const trimmed = aliasInput.trim();
    if (!trimmed) {
      setActionError("Escribe tu nombre o alias público para entrar.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(roomCode)}/join`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ alias: trimmed }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo unir a la sala.");

      setParticipantToken(data.token);
      try {
        window.localStorage.setItem(tokenStorageKey, data.token);
        window.localStorage.setItem(nonceStorageKey, data.sessionNonce);
      } catch {
        // ignore
      }
      await fetchState(data.token);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Error al entrar.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVote(e: React.FormEvent) {
    e.preventDefault();
    if (!state || !participantToken) return;
    setActionError(null);
    setActionMessage(null);
    if (!choice) {
      setActionError("Selecciona Comprar, Vender o Esperar antes de enviar.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(roomCode)}/vote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: participantToken,
            round: state.currentRound,
            choice,
            hypothesis,
            invalidation,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar tu voto.");
      setActionMessage(`Decisión registrada (+${data.xpAwarded} XP).`);
      await fetchState();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Error al votar.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    if (!state || !participantToken) return;
    setActionError(null);
    setActionMessage(null);
    if (lesson.trim().length < 3) {
      setActionError("Escribe al menos 3 caracteres sobre tu aprendizaje.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(roomCode)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: participantToken,
            round: state.currentRound,
            lesson,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudo guardar tu aprendizaje.");
      }
      setActionMessage(`Aprendizaje guardado (+${data.bonusXp} XP).`);
      await fetchState();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Error al guardar aprendizaje."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleHostPinLogin(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/host/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: hostPinInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "PIN incorrecto.");
      setHostToken(data.token);
      setIsHostSession(true);
      setHostPinInput("");
      setShowHostAuthBox(false);
      setActionMessage("Modo anfitrión desbloqueado.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Error de autenticación."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleHostAction(
    action: HostAction,
    clearParticipants = false
  ) {
    setActionError(null);
    setActionMessage(null);
    setBusy(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (hostToken) {
        headers["x-host-token"] = hostToken;
      }
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(roomCode)}/host`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ action, clearParticipants }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Acción no permitida.");
      await fetchState();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Error ejecutando acción."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleZoomInviteAll() {
    setActionError(null);
    setActionMessage(null);
    try {
      const mod = await import("@zoom/appssdk");
      const zoomSdk = mod.default;

      await zoomSdk.sendAppInvitationToAllParticipants();
      try {
        await zoomSdk.startCollaborate({ shareScreen: false });
      } catch {
        // Error 10090 expected in Webinars or breakout rooms; invitation still succeeds
      }
      setActionMessage(
        "Invitación enviada a todos los participantes de la reunión."
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? `No se pudo lanzar invitación en Zoom: ${err.message}`
          : "Solo el anfitrión dentro de una reunión de Zoom puede invitar participantes."
      );
    }
  }

  async function handleExport(format: "csv" | "json") {
    setActionError(null);
    setActionMessage(null);
    setBusy(true);
    try {
      const headers: Record<string, string> = {};
      if (hostToken) {
        headers["x-host-token"] = hostToken;
      }
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(roomCode)}/export?format=${format}`,
        { cache: "no-store", headers }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || "No se pudo exportar el reporte.");
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `geny-${roomCode.toLowerCase()}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
      setActionMessage(`Reporte ${format.toUpperCase()} generado.`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Error exportando reporte."
      );
    } finally {
      setBusy(false);
    }
  }

  async function openExternalPath(path: string) {
    const base = (
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      (typeof window !== "undefined" ? window.location.origin : "")
    ).replace(/\/$/, "");
    const url = `${base}${path}`;

    if (mode === "zoom" && zoomSdkReady) {
      try {
        const mod = await import("@zoom/appssdk");
        await mod.default.openUrl({ url });
        return;
      } catch {
        // Fall back to window.open if openUrl is unavailable
      }
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function copyRoomLink() {
    const base = (
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      (typeof window !== "undefined" ? window.location.origin : "")
    ).replace(/\/$/, "");
    const url = `${base}/room/${roomCode}`;
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setManualCopyUrl(null);
      setCopied(true);
      setActionMessage(`Enlace copiado: ${url}`);
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      setCopied(false);
      setManualCopyUrl(url);
      setActionMessage(`Copia este enlace manualmente: ${url}`);
    }
  }

  const isScreen = mode === "screen";
  const isZoom = mode === "zoom";
  const nextTransition =
    state && state.phase !== "finished"
      ? PHASE_TRANSITIONS[state.phase]
      : null;

  const isRevealed =
    state?.phase === "reveal" || state?.phase === "finished";

  return (
    <div className="@container min-h-dvh flex flex-col max-w-6xl mx-auto w-full px-3 py-4 @md:px-6 @md:py-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#31453c]">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="font-black tracking-[0.2em] text-sm @md:text-base flex items-center gap-1.5"
          >
            <span className="text-[#c5ff48]">◈</span>
            <span>INGRESARIOS</span>
            <span className="text-[#c5ff48]">/ LIVE</span>
          </Link>
          <span className="rounded-full border border-[#3a5448] bg-[#14231e] px-2.5 py-0.5 text-xs font-mono text-[#c5ff48]">
            SALA {roomCode}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[#30453c] bg-[#101b17] px-2.5 py-1 text-xs text-[#a9bcb1]"
            title="Estado de sincronización"
          >
            <Radio
              className={`w-3.5 h-3.5 ${
                realtimeLive ? "text-[#c5ff48]" : "text-amber-400"
              }`}
            />
            {realtimeLive ? "Tiempo real" : "Sincronizando"}
          </span>

          {!isScreen && (
            <>
              <button
                type="button"
                onClick={copyRoomLink}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  copied
                    ? "border-[#c5ff48] bg-[#c5ff48] text-[#10180a]"
                    : "border-[#40574b] bg-[#172820] hover:border-[#c5ff48]"
                }`}
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? "¡Copiado!" : "Copiar link"}
              </button>
              {isHostSession ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#c5ff48] bg-[#c5ff48]/15 px-3 py-1.5 text-xs font-semibold text-[#c5ff48]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Anfitrión activo
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowHostAuthBox((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-1.5 text-xs font-semibold text-[#edf5ef] hover:border-[#c5ff48] transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Anfitrión
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {isZoom && zoomStatus && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 rounded-xl border border-[#30453c] bg-[#101b17] px-3 py-2 text-xs text-[#a9bcb1] flex flex-wrap items-center justify-between gap-2"
        >
          <span>{zoomStatus}</span>
          {initialZoomMeta?.installed && (
            <span className="text-[#c5ff48] font-semibold">
              Zoom App autorizada correctamente
            </span>
          )}
          {initialZoomMeta?.oauthError && (
            <span className="text-[#ff6685]">
              Aviso OAuth: {initialZoomMeta.oauthError}
            </span>
          )}
        </div>
      )}

      {manualCopyUrl && (
        <div className="mt-3 geny-card p-3 space-y-2 border-[#c5ff48]/50">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="manual-room-url"
              className="text-xs font-bold text-[#c5ff48]"
            >
              Copia y comparte este enlace con tus participantes:
            </label>
            <button
              type="button"
              onClick={() => setManualCopyUrl(null)}
              className="text-xs text-[#9aafa7] hover:text-white"
            >
              Cerrar
            </button>
          </div>
          <input
            id="manual-room-url"
            type="text"
            readOnly
            value={manualCopyUrl}
            onFocus={(e) => e.currentTarget.select()}
            onClick={(e) => e.currentTarget.select()}
            className="w-full min-h-11 rounded-lg border border-[#3b5149] bg-[#0b1419] px-3 text-sm font-mono text-white"
          />
        </div>
      )}

      {showHostAuthBox && !isHostSession && (
        <form
          onSubmit={handleHostPinLogin}
          method="POST"
          className="mt-3 geny-card p-4 flex flex-col @md:flex-row items-stretch @md:items-end gap-3"
        >
          <div className="flex-1">
            <label
              htmlFor={pinId}
              className="block text-xs font-semibold uppercase tracking-wider text-[#a9bcb1] mb-1"
            >
              PIN de anfitrión
            </label>
            <input
              id={pinId}
              type="password"
              value={hostPinInput}
              onChange={(e) => setHostPinInput(e.target.value)}
              placeholder="Ingresa tu HOST_PIN"
              autoComplete="current-password"
              required
              className="w-full min-h-12 rounded-lg border border-[#3b5149] bg-[#0b1419] px-3 text-base text-white"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-12 rounded-lg bg-[#c5ff48] px-5 font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
          >
            Desbloquear controles
          </button>
        </form>
      )}

      <main className="flex-1 mt-4 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold tracking-[0.22em] text-[#c5ff48] uppercase">
              PIENSA · EXPERIMENTA · EVOLUCIONA
            </p>
            <h1 className="text-2xl @md:text-4xl font-black tracking-tight mt-1">
              {state?.title || "GENY GAME NIGHT"}
            </h1>
          </div>
          {isHostSession && !isScreen && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openExternalPath(`/screen/${roomCode}`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-2 text-xs font-semibold hover:border-[#c5ff48]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Pantalla transmisión
              </button>
              <button
                type="button"
                onClick={() => openExternalPath("/admin")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-2 text-xs font-semibold hover:border-[#c5ff48]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Panel Admin
              </button>
            </div>
          )}
        </div>

        {connectionError && (
          <div
            role="alert"
            className="rounded-xl border border-[#ff6685]/60 bg-[#ff6685]/10 px-4 py-3 text-sm text-[#ffb3c1]"
          >
            {connectionError}
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            aria-live="assertive"
            className="rounded-xl border border-[#ff6685]/60 bg-[#ff6685]/10 px-4 py-3 text-sm text-[#ffb3c1]"
          >
            {actionError}
          </div>
        )}

        {actionMessage && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#c5ff48]/50 bg-[#c5ff48]/10 px-4 py-3 text-sm text-[#e3ffad]"
          >
            {actionMessage}
          </div>
        )}

        {loading && !state ? (
          <div className="geny-card p-8 text-center text-[#9aafa7]">
            Cargando sala en vivo…
          </div>
        ) : state ? (
          <>
            {/* Status Bar */}
            <section
              aria-label="Estado de la ronda"
              className="geny-card p-4 grid grid-cols-2 @md:grid-cols-4 gap-3"
            >
              <div className="rounded-xl bg-[#0e171d] p-3">
                <div className="text-[11px] uppercase tracking-wider text-[#9aafa7]">
                  Ronda
                </div>
                <div className="text-2xl font-black text-[#c5ff48]">
                  {Math.min(state.currentRound + 1, state.totalRounds)}/
                  {state.totalRounds}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e171d] p-3">
                <div className="text-[11px] uppercase tracking-wider text-[#9aafa7]">
                  Fase
                </div>
                <div className="text-lg @md:text-xl font-black text-white">
                  {PHASE_LABELS[state.phase]}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e171d] p-3">
                <div className="text-[11px] uppercase tracking-wider text-[#9aafa7]">
                  Jugadores
                </div>
                <div className="text-2xl font-black text-[#c5ff48]">
                  {state.participantCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e171d] p-3">
                <div className="text-[11px] uppercase tracking-wider text-[#9aafa7]">
                  Respuestas
                </div>
                <div className="text-2xl font-black text-[#c5ff48]">
                  {state.submittedCount}
                </div>
              </div>
            </section>

            <div
              className={`grid gap-4 ${
                isZoom
                  ? "grid-cols-1"
                  : "grid-cols-1 @lg:grid-cols-[1.6fr_1fr]"
              }`}
            >
              {/* Left / Main column */}
              <div className="space-y-4">
                {state.scenario && (
                  <section className="geny-card p-4 @md:p-5">
                    <div className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48] uppercase">
                      {isRevealed
                        ? "MARKET REPLAY · RESULTADO REVELADO"
                        : "MARKET REPLAY · FUTURO OCULTO"}
                    </div>
                    <h2 className="text-xl @md:text-2xl font-bold mt-1">
                      {state.scenario.title}
                    </h2>
                    <p className="text-sm text-[#b9cbc1] mt-1">
                      {state.scenario.description}
                    </p>

                    <CandlestickChart
                      title={state.scenario.title}
                      pastPrices={state.scenario.pastPrices}
                      futurePrices={state.scenario.futurePrices}
                      compact={isZoom}
                    />

                    {isRevealed && state.scenario.lesson ? (
                      <div className="mt-3 border-l-4 border-[#c5ff48] bg-[#17251e] px-4 py-3 rounded-r-xl text-sm text-[#edf5ef]">
                        <strong className="text-[#c5ff48]">
                          Clave del escenario:{" "}
                        </strong>
                        {state.scenario.lesson}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[#9aafa7]">
                        El futuro permanece oculto hasta que el anfitrión revele
                        el mercado.
                      </p>
                    )}
                  </section>
                )}

                {/* Host Controls Panel */}
                {isHostSession && !isScreen && (
                  <section
                    aria-label="Controles de anfitrión"
                    className="geny-card p-4 @md:p-5 space-y-3 border-[#c5ff48]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-[#c5ff48]">
                        Control de emisión (Anfitrión)
                      </h2>
                      <span className="text-xs text-[#9aafa7]">
                        {state.reviewedCount}/{state.submittedCount} aprendizajes
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {nextTransition && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleHostAction(nextTransition.action)}
                          className="min-h-12 flex-1 rounded-xl bg-[#c5ff48] px-4 font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
                        >
                          {nextTransition.action === "next" &&
                          state.currentRound + 1 >= state.totalRounds
                            ? "Finalizar partida"
                            : nextTransition.label}
                        </button>
                      )}

                      {isZoom && zoomSdkReady && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleZoomInviteAll}
                          className="min-h-12 inline-flex items-center justify-center gap-2 rounded-xl border border-[#c5ff48]/60 bg-[#1c3322] px-4 font-bold text-[#c5ff48] hover:bg-[#24422c]"
                        >
                          <Share2 className="w-4 h-4" />
                          Abrir a todos en Zoom
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleHostAction("reset", false)}
                        className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#14231e] px-3 text-xs font-semibold hover:border-[#c5ff48]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reiniciar rondas
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleExport("csv")}
                        className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#14231e] px-3 text-xs font-semibold hover:border-[#c5ff48] disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Exportar CSV
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleExport("json")}
                        className="min-h-11 inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#14231e] px-3 text-xs font-semibold hover:border-[#c5ff48] disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        JSON
                      </button>
                    </div>
                  </section>
                )}

                {/* Participant Interactive Panel */}
                {!isScreen && (
                  <section
                    aria-label="Participación del jugador"
                    className="geny-card p-4 @md:p-5"
                  >
                    {!state.me ? (
                      <form onSubmit={handleJoin} method="POST" className="space-y-3">
                        <h2 className="text-xl font-bold">Entra a la arena</h2>
                        <p className="text-sm text-[#a9bcb1]">
                          Elige un alias público para registrar tus decisiones e
                          hipótesis en tiempo real.
                        </p>
                        <div>
                          <label
                            htmlFor={aliasId}
                            className="block text-sm font-semibold mb-1"
                          >
                            Alias público <span aria-hidden="true">*</span>
                          </label>
                          <input
                            id={aliasId}
                            name="alias"
                            type="text"
                            maxLength={40}
                            required
                            autoComplete="nickname"
                            value={aliasInput}
                            onChange={(e) => setAliasInput(e.target.value)}
                            placeholder="Ej. Ana · Estrategia"
                            className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base text-white"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full min-h-12 rounded-xl bg-[#c5ff48] font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
                        >
                          Entrar a la sala →
                        </button>
                      </form>
                    ) : state.phase === "open" &&
                      !state.me.hasVotedCurrentRound ? (
                      <form onSubmit={handleVote} method="POST" className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-xl font-bold">Tu decisión</h2>
                          <span className="text-xs font-semibold text-[#c5ff48]">
                            {state.me.alias} · {state.me.xp} XP
                          </span>
                        </div>

                        <fieldset className="space-y-2">
                          <legend className="text-sm font-semibold text-[#edf5ef] mb-2">
                            Elige tu postura ante el escenario{" "}
                            <span aria-hidden="true">*</span>
                          </legend>
                          <div className="grid grid-cols-1 @sm:grid-cols-3 gap-2">
                            {CHOICES.map((opt) => {
                              const { label, hint, Icon } = CHOICE_META[opt];
                              const selected = choice === opt;
                              return (
                                <label
                                  key={opt}
                                  className={`min-h-14 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition-colors ${
                                    selected
                                      ? "border-[#c5ff48] bg-[#2a3f24] text-[#c5ff48]"
                                      : "border-[#41564c] bg-[#16241f] text-white hover:border-[#c5ff48]/70"
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="decision"
                                    value={opt}
                                    checked={selected}
                                    onChange={() => setChoice(opt)}
                                    className="sr-only"
                                  />
                                  <Icon className="w-5 h-5 shrink-0" />
                                  <span className="flex flex-col">
                                    <span className="font-bold text-sm">
                                      {label}
                                    </span>
                                    <span className="text-[11px] text-[#9aafa7] leading-tight">
                                      {hint}
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>

                        <div>
                          <label
                            htmlFor={hypId}
                            className="block text-sm font-semibold mb-1"
                          >
                            Hipótesis (+20 XP si escribes ≥ 10 caracteres)
                          </label>
                          <textarea
                            id={hypId}
                            name="hypothesis"
                            rows={3}
                            maxLength={500}
                            value={hypothesis}
                            onChange={(e) => setHypothesis(e.target.value)}
                            placeholder="¿Qué observas en el precio y por qué tomas esta postura?"
                            className="w-full rounded-xl border border-[#3b5149] bg-[#0b1419] p-3 text-base text-white"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={invId}
                            className="block text-sm font-semibold mb-1"
                          >
                            Condición de invalidación (+20 XP si escribes ≥ 10
                            caracteres)
                          </label>
                          <textarea
                            id={invId}
                            name="invalidation"
                            rows={2}
                            maxLength={500}
                            value={invalidation}
                            onChange={(e) => setInvalidation(e.target.value)}
                            placeholder="¿Qué señal te demostraría que tu hipótesis falló?"
                            className="w-full rounded-xl border border-[#3b5149] bg-[#0b1419] p-3 text-base text-white"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full min-h-12 rounded-xl bg-[#c5ff48] font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
                        >
                          Registrar decisión (+40 a +80 XP)
                        </button>
                      </form>
                    ) : state.phase === "reveal" &&
                      state.me.hasVotedCurrentRound &&
                      !state.me.hasReviewedCurrentRound ? (
                      <form onSubmit={handleReview} method="POST" className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-xl font-bold">Evalúa y mejora</h2>
                          <span className="text-xs font-semibold text-[#c5ff48]">
                            Elegiste: {state.me.currentChoice}
                          </span>
                        </div>
                        <div>
                          <label
                            htmlFor={lessonId}
                            className="block text-sm font-semibold mb-1"
                          >
                            ¿Qué aprendiste tras ver el resultado?{" "}
                            <span aria-hidden="true">*</span>
                          </label>
                          <textarea
                            id={lessonId}
                            name="lesson"
                            rows={3}
                            required
                            maxLength={600}
                            value={lesson}
                            onChange={(e) => setLesson(e.target.value)}
                            placeholder="Mi ajuste o aprendizaje clave para la siguiente ronda…"
                            className="w-full rounded-xl border border-[#3b5149] bg-[#0b1419] p-3 text-base text-white"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full min-h-12 rounded-xl bg-[#c5ff48] font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
                        >
                          Registrar aprendizaje (+20 XP)
                        </button>
                      </form>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-[#c5ff48] font-bold">
                          <CheckCircle2 className="w-5 h-5" />
                          <span>
                            {state.phase === "finished"
                              ? "Misión completada"
                              : state.me.hasVotedCurrentRound
                                ? `Decisión registrada (${state.me.currentChoice})`
                                : "Listo en la sala"}
                          </span>
                        </div>
                        <p className="text-sm text-[#a9bcb1]">
                          Jugador:{" "}
                          <strong className="text-white">
                            {state.me.alias}
                          </strong>{" "}
                          · Acumulado:{" "}
                          <strong className="text-[#c5ff48]">
                            {state.me.xp} XP
                          </strong>
                          .{" "}
                          {state.phase === "lobby" &&
                            "Esperando que el anfitrión abra la ronda."}
                          {state.phase === "open" &&
                            state.me.hasVotedCurrentRound &&
                            "Esperando el cierre de votación."}
                          {state.phase === "closed" &&
                            "Votación cerrada. El anfitrión revelará el mercado en breve."}
                          {state.phase === "reveal" &&
                            state.me.hasReviewedCurrentRound &&
                            "Aprendizaje guardado. Esperando la siguiente ronda."}
                          {state.phase === "finished" &&
                            "Honrar el proceso también se entrena."}
                        </p>
                      </div>
                    )}
                  </section>
                )}

                {isScreen && (
                  <section className="geny-card p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-extrabold tracking-widest text-[#c5ff48] uppercase">
                        PANTALLA DE TRANSMISIÓN
                      </div>
                      <p className="text-sm text-[#b9cbc1] mt-1">
                        Participantes sin Zoom Apps pueden entrar desde el
                        navegador con el código{" "}
                        <strong className="text-[#c5ff48] font-mono">
                          {roomCode}
                        </strong>
                        .
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-xl border border-[#3a5448] bg-[#0e171d] px-4 py-2.5 font-mono text-sm text-[#c5ff48]">
                      <Users className="w-4 h-4" />
                      /room/{roomCode}
                    </div>
                  </section>
                )}
              </div>

              {/* Right / Sidebar column: Votes + Ranking */}
              <aside className="space-y-4">
                <section className="geny-card p-4 @md:p-5">
                  <h2 className="text-lg font-bold mb-3">Votación colectiva</h2>
                  {state.counts ? (
                    <div className="space-y-3">
                      {CHOICES.map((c) => {
                        const count = state.counts?.[c] ?? 0;
                        const pct = Math.round(
                          (100 * count) / Math.max(1, state.submittedCount)
                        );
                        return (
                          <div key={c} className="space-y-1">
                            <div className="flex justify-between text-sm">
                              <span>{c}</span>
                              <strong className="text-[#c5ff48]">
                                {count} ({pct}%)
                              </strong>
                            </div>
                            <div className="h-2.5 rounded-full bg-[#24352f] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#c5ff48] transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-[#9aafa7]">
                      Resultados ocultos hasta la revelación del mercado.
                    </p>
                  )}
                </section>

                <section className="geny-card p-4 @md:p-5">
                  <h2 className="text-lg font-bold mb-3">GENY LEAGUE</h2>
                  {state.ranking.length === 0 ? (
                    <p className="text-sm text-[#9aafa7]">
                      Aún no hay jugadores conectados.
                    </p>
                  ) : (
                    <ol className="divide-y divide-[#2b403c]">
                      {state.ranking.map((player, idx) => (
                        <li
                          key={`${player.alias}-${idx}`}
                          className="flex items-center justify-between py-2 text-sm"
                        >
                          <span>
                            <span className="text-[#9aafa7] mr-2">
                              {idx + 1}.
                            </span>
                            {player.alias}
                          </span>
                          <strong className="text-[#c5ff48]">
                            {player.xp} XP
                          </strong>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </aside>
            </div>
          </>
        ) : null}
      </main>

      <footer className="mt-8 pt-4 border-t border-[#253730] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aafa7]">
        <span>
          INGRESARIOS · Simulación educativa con datos sintéticos. XP mide
          documentación del proceso, no rentabilidad.
        </span>
        <nav aria-label="Legal y soporte" className="flex gap-4">
          <Link href="/privacy" className="hover:text-[#c5ff48]">
            Privacidad
          </Link>
          <Link href="/terms" className="hover:text-[#c5ff48]">
            Términos
          </Link>
          <Link href="/support" className="hover:text-[#c5ff48]">
            Soporte
          </Link>
        </nav>
      </footer>
    </div>
  );
}

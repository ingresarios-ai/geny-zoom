"use client";

import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import {
  Copy,
  Download,
  ExternalLink,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { PHASE_LABELS } from "@/lib/game-rules";
import { copyTextToClipboard } from "@/lib/clipboard";
import type { ScenarioRow, SessionSummary } from "@/lib/types";

interface AdminConsoleClientProps {
  initiallyAuthorized: boolean;
}

export function AdminConsoleClient({
  initiallyAuthorized,
}: AdminConsoleClientProps) {
  const [authorized, setAuthorized] = useState(initiallyAuthorized);
  const [pin, setPin] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioRow[]>([]);

  const [newTitle, setNewTitle] = useState("GENY GAME NIGHT · CLIENTE");
  const [newCode, setNewCode] = useState("");
  const [selectedScenarioIds, setSelectedScenarioIds] = useState<string[]>([]);

  // New scenario form
  const [scTitle, setScTitle] = useState("");
  const [scDesc, setScDesc] = useState("");
  const [scPast, setScPast] = useState(
    "100, 101.2, 100.6, 102.4, 101.8, 103.5, 104.2, 103.9, 105.1, 104.7"
  );
  const [scFuture, setScFuture] = useState("105.8, 106.4, 104.9, 106.1, 107");
  const [scLesson, setScLesson] = useState("");

  const pinId = useId();
  const titleId = useId();
  const codeId = useId();

  const loadData = useCallback(async () => {
    try {
      const [sesRes, scRes] = await Promise.all([
        fetch("/api/sessions", { cache: "no-store" }),
        fetch("/api/scenarios", { cache: "no-store" }),
      ]);
      if (sesRes.status === 401 || scRes.status === 401) {
        setAuthorized(false);
        return;
      }
      const sesData = await sesRes.json();
      const scData = await scRes.json();
      if (!sesRes.ok) throw new Error(sesData.error || "Error cargando salas.");
      if (!scRes.ok)
        throw new Error(scData.error || "Error cargando escenarios.");

      const loadedScenarios = (scData.scenarios ?? []) as ScenarioRow[];
      setError(null);
      setSessions((sesData.sessions ?? []) as SessionSummary[]);
      setScenarios(loadedScenarios);
      setSelectedScenarioIds((prev) =>
        prev.length > 0
          ? prev
          : loadedScenarios.filter((s) => s.is_active).slice(0, 3).map((s) => s.id)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudieron cargar los datos."
      );
    }
  }, []);

  useEffect(() => {
    if (!authorized) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [authorized, loadData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/host/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "PIN incorrecto.");
      setAuthorized(true);
      setPin("");
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Error de autenticación."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/host/auth", { method: "DELETE" });
    setAuthorized(false);
  }

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          roomCode: newCode.trim() || undefined,
          scenarioIds:
            selectedScenarioIds.length > 0 ? selectedScenarioIds : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear la sala.");
      setNewCode("");
      setNotice(
        `Sala ${data.session.room_code} creada. Ya puedes compartirla o abrirla.`
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando sala.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateScenario(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const parseNums = (raw: string) =>
      raw
        .split(",")
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);

    const pastPrices = parseNums(scPast);
    const futurePrices = parseNums(scFuture);

    if (pastPrices.length < 5 || futurePrices.length < 2) {
      setError(
        "Ingresa al menos 5 precios previos y 2 futuros separados por comas."
      );
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: scTitle,
          description: scDesc,
          pastPrices,
          futurePrices,
          lesson: scLesson,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error creando escenario.");
      setScTitle("");
      setScDesc("");
      setScLesson("");
      setNotice(`Escenario "${data.scenario.title}" agregado.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando escenario.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSession(roomCode: string) {
    if (
      !window.confirm(
        `¿Eliminar la sala ${roomCode} y todas sus respuestas? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch(
        `/api/sessions/${encodeURIComponent(roomCode)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo eliminar la sala.");
      setNotice(`Sala ${roomCode} eliminada.`);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error eliminando sala."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleScenario(sc: ScenarioRow) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(sc.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !sc.is_active }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error actualizando escenario.");
      setNotice(
        `Escenario "${sc.title}" ${!sc.is_active ? "activado" : "desactivado"}.`
      );
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error actualizando escenario."
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyParticipantUrl(roomCode: string) {
    const base = (
      process.env.NEXT_PUBLIC_APP_URL?.trim() || window.location.origin
    ).replace(/\/$/, "");
    const url = `${base}/room/${roomCode}`;
    const ok = await copyTextToClipboard(url);
    setNotice(ok ? `Enlace copiado: ${url}` : `Comparte este enlace: ${url}`);
  }

  function toggleScenarioSelection(id: string) {
    setSelectedScenarioIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-dvh flex items-center justify-center p-4">
        <div className="geny-card max-w-md w-full p-6 space-y-5">
          <div>
            <p className="text-xs font-extrabold tracking-[0.22em] text-[#c5ff48] uppercase">
              INGRESARIOS · ADMIN
            </p>
            <h1 className="text-2xl font-black mt-1">Consola de Anfitrión</h1>
            <p className="text-sm text-[#a9bcb1] mt-1">
              Crea salas para tus sesiones con clientes, controla rondas en vivo
              y exporta hipótesis y aprendizajes.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-[#ff6685]/60 bg-[#ff6685]/10 px-3.5 py-2.5 text-sm text-[#ffb3c1]"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} method="POST" className="space-y-4">
            <div>
              <label
                htmlFor={pinId}
                className="block text-sm font-semibold mb-1"
              >
                PIN de anfitrión (HOST_PIN)
              </label>
              <input
                id={pinId}
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="Ingresa tu PIN"
                className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base text-white"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-12 rounded-xl bg-[#c5ff48] font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
            >
              Entrar al panel →
            </button>
          </form>

          <div className="pt-2 border-t border-[#2b403c] flex justify-between text-xs text-[#9aafa7]">
            <Link href="/" className="hover:text-[#c5ff48]">
              ← Volver al inicio
            </Link>
            <Link href="/zoom" className="hover:text-[#c5ff48]">
              Vista Zoom
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh max-w-6xl mx-auto w-full px-4 py-6 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#31453c]">
        <div>
          <p className="text-xs font-extrabold tracking-[0.22em] text-[#c5ff48] uppercase">
            INGRESARIOS · COMMAND CENTER
          </p>
          <h1 className="text-2xl sm:text-3xl font-black mt-1">
            Panel de Anfitrión
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/api/zoom/auth"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#c5ff48]/50 bg-[#182c1f] px-3.5 py-2 text-xs font-bold text-[#c5ff48] hover:bg-[#223d2b]"
          >
            <ShieldCheck className="w-4 h-4" />
            Conectar Zoom OAuth
          </Link>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-2 text-xs font-semibold hover:border-[#c5ff48]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualizar
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-2 text-xs font-semibold hover:border-[#ff6685]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Salir
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#ff6685]/60 bg-[#ff6685]/10 px-4 py-3 text-sm text-[#ffb3c1]"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#c5ff48]/50 bg-[#c5ff48]/10 px-4 py-3 text-sm text-[#e3ffad]"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-6">
        {/* Create Session */}
        <section className="geny-card p-5 space-y-4">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Plus className="w-5 h-5 text-[#c5ff48]" />
            Nueva sesión para clientes
          </h2>
          <form onSubmit={handleCreateSession} method="POST" className="space-y-3">
            <div>
              <label
                htmlFor={titleId}
                className="block text-sm font-semibold mb-1"
              >
                Nombre de la sesión / cliente
              </label>
              <input
                id={titleId}
                type="text"
                maxLength={80}
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base text-white"
              />
            </div>

            <div>
              <label
                htmlFor={codeId}
                className="block text-sm font-semibold mb-1"
              >
                Código de sala personalizado (opcional)
              </label>
              <input
                id={codeId}
                type="text"
                maxLength={12}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="Ej. GENY01 (o vacío para aleatorio)"
                className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base font-mono uppercase text-white"
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold mb-1">
                Escenarios incluidos ({selectedScenarioIds.length} seleccionados)
              </legend>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {scenarios.map((sc) => (
                  <label
                    key={sc.id}
                    className="flex items-center gap-2.5 rounded-lg border border-[#30453c] bg-[#0e171d] px-3 py-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedScenarioIds.includes(sc.id)}
                      onChange={() => toggleScenarioSelection(sc.id)}
                      className="accent-[#c5ff48] w-4 h-4"
                    />
                    <span className="font-medium">{sc.title}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-12 rounded-xl bg-[#c5ff48] font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
            >
              Crear sala en vivo
            </button>
          </form>
        </section>

        {/* Active / Recent Sessions */}
        <section className="geny-card p-5 space-y-4">
          <h2 className="text-xl font-bold">Salas recientes</h2>
          {sessions.length === 0 ? (
            <p className="text-sm text-[#9aafa7]">
              Aún no hay salas creadas. Crea la primera a la izquierda o abre la
              app dentro de una reunión de Zoom.
            </p>
          ) : (
            <div className="space-y-3">
              {sessions.map((s) => (
                <article
                  key={s.id}
                  className="rounded-xl border border-[#30453c] bg-[#0e171d] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-[#c5ff48] bg-[#172820] border border-[#3a5448] px-2 py-0.5 rounded">
                          {s.room_code}
                        </span>
                        <h3 className="font-bold">{s.title}</h3>
                      </div>
                      <p className="text-xs text-[#9aafa7] mt-1">
                        Fase: <strong className="text-white">{PHASE_LABELS[s.phase]}</strong>{" "}
                        · Ronda {s.current_round + 1}/{s.scenario_ids.length || 3} ·{" "}
                        {s.participantCount ?? 0} jugadores ·{" "}
                        {s.submissionCount ?? 0} respuestas
                        {s.zoom_meeting_uuid ? " · Vinculada a Zoom" : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/room/${s.room_code}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#c5ff48] px-3 py-1.5 text-xs font-bold text-[#10180a]"
                    >
                      Operar sala →
                    </Link>
                    <Link
                      href={`/screen/${s.room_code}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-1.5 text-xs font-semibold hover:border-[#c5ff48]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Pantalla
                    </Link>
                    <button
                      type="button"
                      onClick={() => copyParticipantUrl(s.room_code)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-1.5 text-xs font-semibold hover:border-[#c5ff48]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Link clientes
                    </button>
                    <a
                      href={`/api/sessions/${s.room_code}/export?format=csv`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#40574b] bg-[#172820] px-3 py-1.5 text-xs font-semibold hover:border-[#c5ff48]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      CSV
                    </a>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDeleteSession(s.room_code)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#ff6685]/40 bg-[#2a151d] px-3 py-1.5 text-xs font-semibold text-[#ff9bb0] hover:border-[#ff6685] disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Custom Scenario */}
      <section className="geny-card p-5 space-y-4">
        <h2 className="text-xl font-bold">Agregar nuevo escenario de velas</h2>
        <form
          onSubmit={handleCreateScenario}
          method="POST"
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div>
            <label
              htmlFor="sc-title"
              className="block text-sm font-semibold mb-1"
            >
              Título del desafío
            </label>
            <input
              id="sc-title"
              type="text"
              required
              value={scTitle}
              onChange={(e) => setScTitle(e.target.value)}
              placeholder="Ej. Falso quiebre en soporte"
              className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base text-white"
            />
          </div>
          <div>
            <label
              htmlFor="sc-desc"
              className="block text-sm font-semibold mb-1"
            >
              Pregunta guía
            </label>
            <input
              id="sc-desc"
              type="text"
              required
              value={scDesc}
              onChange={(e) => setScDesc(e.target.value)}
              placeholder="¿Qué evidencia necesitas antes de entrar?"
              className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base text-white"
            />
          </div>
          <div>
            <label
              htmlFor="sc-past"
              className="block text-sm font-semibold mb-1"
            >
              Precios visibles (separados por coma)
            </label>
            <input
              id="sc-past"
              type="text"
              required
              value={scPast}
              onChange={(e) => setScPast(e.target.value)}
              className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base font-mono text-white"
            />
          </div>
          <div>
            <label
              htmlFor="sc-future"
              className="block text-sm font-semibold mb-1"
            >
              Precios futuros ocultos (separados por coma)
            </label>
            <input
              id="sc-future"
              type="text"
              required
              value={scFuture}
              onChange={(e) => setScFuture(e.target.value)}
              className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base font-mono text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="sc-lesson"
              className="block text-sm font-semibold mb-1"
            >
              Lección al revelar
            </label>
            <input
              id="sc-lesson"
              type="text"
              required
              value={scLesson}
              onChange={(e) => setScLesson(e.target.value)}
              placeholder="Ej. Define invalidación antes de ejecutar."
              className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base text-white"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-12 rounded-xl bg-[#c5ff48] px-6 font-bold text-[#10180a] hover:brightness-105 disabled:opacity-50"
            >
              Guardar escenario
            </button>
          </div>
        </form>
      </section>

      {/* Scenario Library */}
      <section className="geny-card p-5 space-y-4">
        <h2 className="text-xl font-bold">Biblioteca de escenarios</h2>
        <div className="space-y-2.5">
          {scenarios.map((sc) => (
            <div
              key={sc.id}
              className="rounded-xl border border-[#30453c] bg-[#0e171d] p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      sc.is_active
                        ? "bg-[#c5ff48]/15 text-[#c5ff48]"
                        : "bg-[#30453c]/50 text-[#9aafa7]"
                    }`}
                  >
                    {sc.is_active ? "Activo" : "Inactivo"}
                  </span>
                  <h3 className="font-bold">{sc.title}</h3>
                </div>
                <p className="text-xs text-[#9aafa7]">{sc.description}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleToggleScenario(sc)}
                className="min-h-10 rounded-lg border border-[#40574b] bg-[#172820] px-3.5 text-xs font-semibold hover:border-[#c5ff48] disabled:opacity-50"
              >
                {sc.is_active ? "Desactivar" : "Activar"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

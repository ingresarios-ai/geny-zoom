"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { PauseCircle, TrendingDown, TrendingUp } from "lucide-react";
import { CandlestickChart } from "@/components/CandlestickChart";
import {
  calculateReviewXp,
  calculateVoteXp,
  DEFAULT_SOLO_SCENARIOS,
} from "@/lib/game-rules";
import { CHOICES, type Choice } from "@/lib/types";

interface SoloLog {
  title: string;
  choice: Choice;
  hypothesis: string;
  invalidation: string;
  review: string;
  xp: number;
}

const CHOICE_ICONS = {
  Comprar: TrendingUp,
  Vender: TrendingDown,
  Esperar: PauseCircle,
};

export default function SoloPlayPage() {
  const [alias, setAlias] = useState("");
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<"start" | "play" | "review" | "end">(
    "start"
  );
  const [choice, setChoice] = useState<Choice | "">("");
  const [hypothesis, setHypothesis] = useState("");
  const [invalidation, setInvalidation] = useState("");
  const [review, setReview] = useState("");
  const [logs, setLogs] = useState<SoloLog[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const aliasId = useId();
  const hypId = useId();
  const invId = useId();
  const revId = useId();

  const totalXp = logs.reduce((acc, item) => acc + item.xp, 0);
  const scenario = DEFAULT_SOLO_SCENARIOS[round];

  function startArena(e: React.FormEvent) {
    e.preventDefault();
    setAlias((prev) => prev.trim() || "Explorador");
    setPhase("play");
  }

  function revealScenario(e: React.FormEvent) {
    e.preventDefault();
    if (!choice) {
      setFormError("Selecciona Comprar, Vender o Esperar antes de revelar.");
      return;
    }
    setFormError(null);
    setPhase("review");
  }

  function finishRound(e: React.FormEvent) {
    e.preventDefault();
    const voteXp = calculateVoteXp(hypothesis, invalidation);
    const reviewXp = calculateReviewXp(review);
    const nextLogs = [
      ...logs,
      {
        title: scenario.title,
        choice: choice as Choice,
        hypothesis,
        invalidation,
        review,
        xp: voteXp + reviewXp,
      },
    ];
    setLogs(nextLogs);

    if (round + 1 >= DEFAULT_SOLO_SCENARIOS.length) {
      setPhase("end");
    } else {
      setRound((r) => r + 1);
      setChoice("");
      setHypothesis("");
      setInvalidation("");
      setReview("");
      setPhase("play");
    }
  }

  function exportJson() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            player: alias || "Explorador",
            mode: "synthetic-solo",
            rounds: logs,
            totalXp,
          },
          null,
          2
        ),
      ],
      { type: "application/json" }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "geny-expediente.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function restart() {
    setRound(0);
    setChoice("");
    setHypothesis("");
    setInvalidation("");
    setReview("");
    setLogs([]);
    setPhase("start");
  }

  return (
    <div className="min-h-dvh flex flex-col max-w-6xl mx-auto w-full px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between gap-4 pb-4 border-b border-[#2b403c]">
        <Link href="/" className="font-black tracking-[0.18em] text-sm">
          <span className="text-[#c5ff48]">◈</span> INGRESARIOS
        </Link>
        <span className="text-xs text-[#9aafa7]">ARENA INDIVIDUAL / PEDEM</span>
      </header>

      <main className="flex-1 py-6 space-y-5">
        <div>
          <p className="text-xs font-extrabold tracking-[0.22em] text-[#c5ff48] uppercase">
            ENTRENAMIENTO FINANCIERO · SIMULACIÓN
          </p>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight mt-1">
            GENY <span className="text-[#c5ff48]">GAME NIGHT</span>
          </h1>
          <p className="text-sm text-[#9aafa7] mt-1">
            Piensa. Experimenta. Evoluciona. El resultado no define la calidad de
            tu decisión.
          </p>
        </div>

        {phase === "start" && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5">
            <section className="geny-card p-6 space-y-4">
              <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48]">
                EPISODIO 01 · ENTRENAMIENTO SOLO
              </p>
              <h2 className="text-2xl font-bold">
                ¿Cómo decides bajo incertidumbre?
              </h2>
              <p className="text-sm text-[#b9cbc1]">
                Tres desafíos de mercado con datos sintéticos. Registra tu
                hipótesis antes de revelar el futuro y acumula experiencia PEDEM
                documentando tu criterio.
              </p>
              <form onSubmit={startArena} className="space-y-4">
                <div>
                  <label
                    htmlFor={aliasId}
                    className="block text-sm font-semibold mb-1"
                  >
                    Alias de jugador
                  </label>
                  <input
                    id={aliasId}
                    type="text"
                    maxLength={40}
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="Tu nombre en la arena"
                    className="w-full min-h-12 rounded-xl border border-[#3b5149] bg-[#0b1419] px-3.5 text-base text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-12 rounded-xl bg-[#c5ff48] px-6 font-bold text-[#10180a]"
                >
                  Entrar a la arena →
                </button>
              </form>
            </section>

            <aside className="geny-card p-6 space-y-3">
              <h2 className="text-xl font-bold text-[#c5ff48]">◈ GENY</h2>
              <p className="text-sm text-[#b9cbc1]">Tu guía de entrenamiento.</p>
              <p className="border-l-4 border-[#c5ff48] bg-[#17251e] p-3 rounded-r-xl text-sm">
                No competimos por dinero. Entrenamos decisiones con series
                sintéticas y sin capital real.
              </p>
            </aside>
          </div>
        )}

        {(phase === "play" || phase === "review") && scenario && (
          <>
            <section className="geny-card p-4 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-[#0e171d] p-3">
                <div className="text-[11px] uppercase text-[#9aafa7]">
                  Jugador
                </div>
                <div className="font-bold truncate">{alias || "Explorador"}</div>
              </div>
              <div className="rounded-xl bg-[#0e171d] p-3">
                <div className="text-[11px] uppercase text-[#9aafa7]">Ronda</div>
                <div className="text-2xl font-black text-[#c5ff48]">
                  0{round + 1}/0{DEFAULT_SOLO_SCENARIOS.length}
                </div>
              </div>
              <div className="rounded-xl bg-[#0e171d] p-3">
                <div className="text-[11px] uppercase text-[#9aafa7]">
                  PEDEM XP
                </div>
                <div className="text-2xl font-black text-[#c5ff48]">
                  {totalXp}
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-5">
              <section className="geny-card p-5">
                <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48]">
                  DESAFÍO 0{round + 1} ·{" "}
                  {phase === "review" ? "RESULTADO REVELADO" : "FUTURO OCULTO"}
                </p>
                <h2 className="text-2xl font-bold mt-1">{scenario.title}</h2>
                <p className="text-sm text-[#b9cbc1] mt-1">
                  {scenario.description}
                </p>
                <CandlestickChart
                  title={scenario.title}
                  pastPrices={scenario.pastPrices}
                  futurePrices={
                    phase === "review" ? scenario.futurePrices : null
                  }
                />
              </section>

              <aside className="geny-card p-5">
                {phase === "play" ? (
                  <form onSubmit={revealScenario} className="space-y-4">
                    <h2 className="text-xl font-bold">Tu decisión</h2>
                    {formError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-[#ff6685]/60 bg-[#ff6685]/10 px-3 py-2 text-xs text-[#ffb3c1]"
                      >
                        {formError}
                      </div>
                    )}
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-semibold mb-1">
                        Elige una postura
                      </legend>
                      <div className="grid grid-cols-3 gap-2">
                        {CHOICES.map((opt) => {
                          const Icon = CHOICE_ICONS[opt];
                          const selected = choice === opt;
                          return (
                            <label
                              key={opt}
                              className={`min-h-12 flex flex-col items-center justify-center gap-1 rounded-xl border p-2 cursor-pointer text-xs font-bold ${
                                selected
                                  ? "border-[#c5ff48] bg-[#2a3f24] text-[#c5ff48]"
                                  : "border-[#41564c] bg-[#16241f] text-white"
                              }`}
                            >
                              <input
                                type="radio"
                                name="soloChoice"
                                value={opt}
                                checked={selected}
                                onChange={() => setChoice(opt)}
                                className="sr-only"
                              />
                              <Icon className="w-4 h-4" />
                              {opt}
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
                        Hipótesis
                      </label>
                      <textarea
                        id={hypId}
                        rows={3}
                        value={hypothesis}
                        onChange={(e) => setHypothesis(e.target.value)}
                        placeholder="¿Qué observas y por qué?"
                        className="w-full rounded-xl border border-[#3b5149] bg-[#0b1419] p-3 text-base text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={invId}
                        className="block text-sm font-semibold mb-1"
                      >
                        Invalidación
                      </label>
                      <textarea
                        id={invId}
                        rows={2}
                        value={invalidation}
                        onChange={(e) => setInvalidation(e.target.value)}
                        placeholder="¿Qué evidencia cambiaría tu decisión?"
                        className="w-full rounded-xl border border-[#3b5149] bg-[#0b1419] p-3 text-base text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-12 rounded-xl bg-[#c5ff48] font-bold text-[#10180a]"
                    >
                      Confirmar y revelar →
                    </button>
                  </form>
                ) : (
                  <form onSubmit={finishRound} className="space-y-4">
                    <h2 className="text-xl font-bold">Debrief</h2>
                    <p className="text-sm">
                      Elegiste <strong className="text-[#c5ff48]">{choice}</strong>.
                    </p>
                    <p className="border-l-4 border-[#c5ff48] bg-[#17251e] p-3 rounded-r-xl text-sm">
                      {scenario.lesson}
                    </p>
                    <div>
                      <label
                        htmlFor={revId}
                        className="block text-sm font-semibold mb-1"
                      >
                        ¿Qué mejorarías en la próxima ronda?
                      </label>
                      <textarea
                        id={revId}
                        rows={4}
                        value={review}
                        onChange={(e) => setReview(e.target.value)}
                        placeholder="Mi próxima mejora será…"
                        className="w-full rounded-xl border border-[#3b5149] bg-[#0b1419] p-3 text-base text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-12 rounded-xl bg-[#c5ff48] font-bold text-[#10180a]"
                    >
                      {round + 1 >= DEFAULT_SOLO_SCENARIOS.length
                        ? "Ver expediente →"
                        : "Siguiente ronda →"}
                    </button>
                  </form>
                )}
              </aside>
            </div>
          </>
        )}

        {phase === "end" && (
          <section className="geny-card p-6 space-y-4">
            <p className="text-xs font-extrabold tracking-[0.2em] text-[#c5ff48]">
              MISIÓN COMPLETADA
            </p>
            <h2 className="text-2xl font-bold">
              {alias || "Explorador"}, tu expediente PEDEM
            </h2>
            <p className="text-4xl font-black text-[#c5ff48]">
              {totalXp} / {DEFAULT_SOLO_SCENARIOS.length * 100} XP
            </p>
            <p className="text-xs text-[#9aafa7]">
              Los puntos miden registros completados, no habilidad financiera
              validada.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <caption className="sr-only">Resumen de rondas</caption>
                <thead>
                  <tr className="border-b border-[#2b403c] text-[#9aafa7]">
                    <th scope="col" className="py-2.5 pr-4">
                      Desafío
                    </th>
                    <th scope="col" className="py-2.5 pr-4">
                      Decisión
                    </th>
                    <th scope="col" className="py-2.5">
                      XP
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((item, i) => (
                    <tr key={i} className="border-b border-[#2b403c]/60">
                      <td className="py-2.5 pr-4">{item.title}</td>
                      <td className="py-2.5 pr-4 font-semibold">
                        {item.choice}
                      </td>
                      <td className="py-2.5 text-[#c5ff48] font-bold">
                        {item.xp}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={exportJson}
                className="min-h-12 rounded-xl bg-[#c5ff48] px-5 font-bold text-[#10180a]"
              >
                Descargar expediente
              </button>
              <button
                type="button"
                onClick={restart}
                className="min-h-12 rounded-xl border border-[#40574b] bg-[#172820] px-5 font-bold"
              >
                Jugar otra vez
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

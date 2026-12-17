import { randomInt } from "node:crypto";
import type { Choice, HostAction, Phase } from "./types";

export const PHASE_LABELS: Record<Phase, string> = {
  lobby: "Espera",
  open: "En juego",
  closed: "Votación cerrada",
  reveal: "Revelación",
  finished: "Finalizada",
};

export const PHASE_TRANSITIONS: Record<
  Exclude<Phase, "finished">,
  { action: Exclude<HostAction, "reset">; nextPhase: Phase; label: string }
> = {
  lobby: { action: "open", nextPhase: "open", label: "Abrir ronda" },
  open: { action: "close", nextPhase: "closed", label: "Cerrar votación" },
  closed: { action: "reveal", nextPhase: "reveal", label: "Revelar mercado" },
  reveal: { action: "next", nextPhase: "lobby", label: "Siguiente ronda" },
};

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ROOM_ALPHABET[randomInt(0, ROOM_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function calculateVoteXp(hypothesis: string, invalidation: string): number {
  let xp = 40;
  if (hypothesis.trim().length >= 10) xp += 20;
  if (invalidation.trim().length >= 10) xp += 20;
  return xp;
}

export function calculateReviewXp(lesson: string): number {
  return lesson.trim().length >= 3 ? 20 : 0;
}

export function computeNextRoundState(
  currentPhase: Phase,
  currentRound: number,
  totalRounds: number,
  action: HostAction
): { phase: Phase; currentRound: number; rotateNonce: boolean } | null {
  if (action === "reset") {
    return { phase: "lobby", currentRound: 0, rotateNonce: true };
  }
  if (currentPhase === "finished") {
    return null;
  }
  const transition = PHASE_TRANSITIONS[currentPhase];
  if (!transition || transition.action !== action) {
    return null;
  }
  if (action === "next") {
    if (currentRound + 1 >= totalRounds) {
      return { phase: "finished", currentRound, rotateNonce: false };
    }
    return { phase: "lobby", currentRound: currentRound + 1, rotateNonce: false };
  }
  return { phase: transition.nextPhase, currentRound, rotateNonce: false };
}

export function emptyChoiceCounts(): Record<Choice, number> {
  return { Comprar: 0, Vender: 0, Esperar: 0 };
}

export interface SoloScenario {
  slug: string;
  title: string;
  description: string;
  pastPrices: number[];
  futurePrices: number[];
  lesson: string;
}

export const DEFAULT_SOLO_SCENARIOS: SoloScenario[] = [
  {
    slug: "la-ruptura",
    title: "La ruptura",
    description: "El precio se aproxima a una resistencia. ¿Qué evidencia exigirías?",
    pastPrices: [100, 101, 100.4, 102, 101.3, 103, 102.6, 104, 103.4, 104.1, 103.7, 104.4],
    futurePrices: [105, 106, 104.5, 107, 106.2],
    lesson: "Una ruptura puede continuar o fallar. Define confirmación e invalidación antes de actuar.",
  },
  {
    slug: "la-trampa",
    title: "La trampa del impulso",
    description: "El precio acelera tras una subida. ¿Qué podría invalidar tu hipótesis?",
    pastPrices: [100, 101, 102, 103, 102.5, 104, 105, 106, 105.5, 107, 108, 109],
    futurePrices: [109.5, 107, 105, 103, 102],
    lesson: "El impulso no garantiza continuidad. Una decisión razonada puede terminar en pérdida.",
  },
  {
    slug: "la-incertidumbre",
    title: "El arte de esperar",
    description: "El mercado oscila dentro de un rango. ¿Hay una hipótesis clara?",
    pastPrices: [100, 102, 101, 103, 100, 99, 101, 103, 102, 100, 101, 102],
    futurePrices: [100, 102, 99, 101, 100],
    lesson: "Esperar es una decisión válida. No todos los escenarios ofrecen una ventaja identificable.",
  },
];

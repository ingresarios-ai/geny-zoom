export type Phase = "lobby" | "open" | "closed" | "reveal" | "finished";

export type Choice = "Comprar" | "Vender" | "Esperar";

export const CHOICES: readonly Choice[] = ["Comprar", "Vender", "Esperar"] as const;

export type HostAction = "open" | "close" | "reveal" | "next" | "reset";

export interface ScenarioRow {
  id: string;
  slug: string;
  title: string;
  description: string;
  past_prices: number[];
  future_prices: number[];
  lesson: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface ScenarioPublic {
  id: string;
  slug: string;
  title: string;
  description: string;
  pastPrices: number[];
  futurePrices: number[] | null;
  lesson: string | null;
}

export interface RankingEntry {
  alias: string;
  xp: number;
}

export interface ParticipantSelfState {
  participantId: string;
  alias: string;
  xp: number;
  hasVotedCurrentRound: boolean;
  hasReviewedCurrentRound: boolean;
  currentChoice: Choice | null;
}

export interface SessionPublicState {
  sessionId: string;
  roomCode: string;
  title: string;
  phase: Phase;
  currentRound: number;
  totalRounds: number;
  sessionNonce: string;
  participantCount: number;
  submittedCount: number;
  reviewedCount: number;
  scenario: ScenarioPublic | null;
  counts: Record<Choice, number> | null;
  ranking: RankingEntry[];
  me: ParticipantSelfState | null;
}

export interface SessionSummary {
  id: string;
  room_code: string;
  title: string;
  zoom_meeting_uuid: string | null;
  phase: Phase;
  current_round: number;
  scenario_ids: string[];
  created_at: string;
  updated_at: string;
  participantCount?: number;
  submissionCount?: number;
}

export interface ZoomContextPayload {
  uid?: string;
  aud?: string;
  iss?: string;
  ts?: number;
  exp?: number;
  entitlements?: unknown[];
  mid?: string;
  typ?: "meeting" | "webinar" | "panelist" | string;
  role?: "host" | "coHost" | "attendee" | "panelist" | string;
  attendee?: boolean;
  [key: string]: unknown;
}

import type { ScaleId } from "./data";
import type { CardLogEntry } from "./deck";

const RANKS = [
  { minScore: 700, title: "Production Guardian", icon: "🏆" },
  { minScore: 450, title: "On-call Engineer", icon: "⭐" },
  { minScore: 250, title: "Survivor", icon: "🍀" },
  { minScore: 0, title: "Postmortem Author of the Year", icon: "📝" },
] as const;

export type RankInfo = (typeof RANKS)[number];

export function getRank(score: number): RankInfo {
  for (const rank of RANKS) {
    if (score >= rank.minScore) return rank;
  }
  return RANKS[RANKS.length - 1];
}

export function computeDangerTurnCount(log: CardLogEntry[]): number {
  return log.filter((entry) =>
    Object.values(entry.scales).some((v) => v <= 15 || v >= 85)
  ).length;
}

export function calculateFinalScore(
  metrics: Record<ScaleId, number>,
  decisions: number,
  won: boolean,
  dangerTurnCount: number
): number {
  const metricScore = Object.values(metrics).reduce(
    (acc, v) => acc + (50 - Math.abs(v - 50)),
    0
  );
  const decisionBonus = Math.min(decisions, 25) * 10;
  const survivalBonus = won ? 300 : 0;
  const dangerPenalty = dangerTurnCount * 25;
  const score = metricScore + decisionBonus + survivalBonus - dangerPenalty;
  return Math.max(0, Math.min(1000, Math.round(score)));
}

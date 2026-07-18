import type { EventCardData } from "./data";
import cardsModule from "./cards.json";
import { isCardAllowedInChapter } from "./chapters";

const CARDS: EventCardData[] = (cardsModule as { cards: EventCardData[] })
  .cards;

const INITIAL_SCALES = { risk: 60, cost: 50, noise: 50, burnout: 50 };

const TOTAL_WIN_MINUTES = 3860;

const TUTORIAL_IDS = ["c001", "c002", "c003"];

export interface CardLogEntry {
  cardId: string;
  chosen: "left" | "right";
  scales: Record<string, number>;
  elapsed: number;
  timedOut?: boolean;
}

export interface DeckState {
  run: string[];
  runIndex: number;
  lastCard: EventCardData | null;
}

export function mulberry32(seed: number): () => number {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFromString(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash << 5) - hash + s.charCodeAt(i);
    hash |= 0;
  }
  return hash >>> 0;
}

function shuffle<T>(array: T[], random: () => number): T[] {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickWeighted(
  cards: EventCardData[],
  random: () => number
): EventCardData {
  const total = cards.reduce((sum, c) => sum + (c.weight ?? 1), 0);
  let r = random() * total;
  for (const card of cards) {
    r -= card.weight ?? 1;
    if (r <= 0) return card;
  }
  return cards[cards.length - 1];
}

export function hasSafePath(run: EventCardData[]): boolean {
  function dfs(
    idx: number,
    scales: Record<string, number>,
    elapsed: number,
    visited: Set<string>
  ): boolean {
    if (elapsed >= TOTAL_WIN_MINUTES) return true;
    if (idx >= run.length) return false;
    const key = `${idx}:${scales.risk}:${scales.cost}:${scales.noise}:${scales.burnout}`;
    if (visited.has(key)) return false;
    visited.add(key);

    const card = run[idx];
    for (const choice of [card.left, card.right]) {
      const next: Record<string, number> = {};
      for (const k of ["risk", "cost", "noise", "burnout"] as const) {
        next[k] = scales[k] + choice.effects[k];
      }
      if (Object.values(next).every((v) => v >= 16 && v <= 84)) {
        if (dfs(idx + 1, next, elapsed + card.timeMinutes, visited))
          return true;
      }
    }
    return false;
  }
  return dfs(0, { ...INITIAL_SCALES }, 0, new Set());
}

export function simulateMonotone(
  run: EventCardData[],
  direction: "left" | "right"
): boolean {
  let scales = { ...INITIAL_SCALES };
  let elapsed = 0;
  for (const card of run) {
    const choice = card[direction];
    for (const k of ["risk", "cost", "noise", "burnout"] as const) {
      scales[k] += choice.effects[k];
    }
    elapsed += card.timeMinutes;
    if (Object.values(scales).some((v) => v <= 0 || v >= 100)) return true;
    if (elapsed >= TOTAL_WIN_MINUTES) return false;
  }
  return false;
}

export function buildSolvableRun(seed: number): {
  run: string[];
  retries: number;
} {
  let currentSeed = seed;
  const getId = (c: EventCardData) => c.id;

  while (true) {
    const random = mulberry32(currentSeed);

    const c001 = CARDS.find((c) => c.id === "c001")!;
    const c002 = CARDS.find((c) => c.id === "c002")!;
    const c003 = CARDS.find((c) => c.id === "c003")!;
    const run: EventCardData[] = [c001, c002, c003];
    let pool = shuffle(
      CARDS.filter((c) => !TUTORIAL_IDS.includes(c.id)),
      random
    );

    let elapsed = c001.timeMinutes + c002.timeMinutes + c003.timeMinutes;

    while (elapsed < TOTAL_WIN_MINUTES && pool.length > 0) {
      const eligible = pool.filter((c) =>
        isCardAllowedInChapter(c.tags, elapsed)
      );
      if (eligible.length === 0) break;

      const chosen = pickWeighted(eligible, random);
      pool = pool.filter((c) => c.id !== chosen.id);
      run.push(chosen);
      elapsed += chosen.timeMinutes;
    }

    if (elapsed < TOTAL_WIN_MINUTES) {
      currentSeed += 1;
      continue;
    }

    if (!hasSafePath(run)) {
      currentSeed += 1;
      continue;
    }

    if (!simulateMonotone(run, "left")) {
      currentSeed += 1;
      continue;
    }

    if (!simulateMonotone(run, "right")) {
      currentSeed += 1;
      continue;
    }

    return { run: run.map(getId), retries: currentSeed - seed };
  }
}

export function createDeck(seed?: string): DeckState {
  const numericSeed = seed
    ? seedFromString(seed)
    : seedFromString(Date.now().toString());
  const { run } = buildSolvableRun(numericSeed);
  return { run, runIndex: 0, lastCard: null };
}

export function pickNext(deck: DeckState): EventCardData | null {
  if (deck.runIndex >= deck.run.length) {
    deck.lastCard = null;
    return null;
  }
  const card = CARDS.find((c) => c.id === deck.run[deck.runIndex]) ?? null;
  if (card) deck.runIndex += 1;
  deck.lastCard = card;
  return card;
}

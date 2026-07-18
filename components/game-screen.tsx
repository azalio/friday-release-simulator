"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EventCard } from "@/components/event-card";
import { ScalesBar } from "@/components/scales-bar";
import { TimeIndicator } from "@/components/time-indicator";
import { GAME_INFO, SCALES, GAME_TIME, getFeedbackText } from "@/lib/data";
import type { ScaleId, EventCardData } from "@/lib/data";
import { createDeck, pickNext } from "@/lib/deck";
import type { CardLogEntry, DeckState } from "@/lib/deck";
import { getChapter } from "@/lib/chapters";
import {
  Clock,
  Swords,
  Skull,
  Share2,
  Undo2,
  CalendarDays,
  Play,
  Ghost,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { PostmortemScreen } from "@/components/postmortem-screen";
import { TimerBar } from "@/components/timer-bar";
import { Ticker } from "@/components/ticker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  calculateFinalScore,
  getRank,
  computeDangerTurnCount,
} from "@/lib/score";
import type { RankInfo } from "@/lib/score";
import { SoundToggle } from "@/components/sound-toggle";
import {
  playTick,
  playWarning,
  playLose,
  playVictory,
  playTimeout as playTimeoutSound,
  doVibrate,
} from "@/lib/audio";
import cardsModule from "@/lib/cards.json";

const CARDS_DATA: EventCardData[] = (cardsModule as { cards: EventCardData[] })
  .cards;

const ACTIVE_SESSION_KEY = "friday-release-active-session";

interface SavedGameSession {
  gameMode: GameMode;
  seed: string;
  incidentId: string;
  values: Record<ScaleId, number>;
  elapsedMinutes: number;
  decisionLog: CardLogEntry[];
  cardsPlayed: number;
  warningMinutes: number;
  chainsCompleted: number;
  nextChainCardId: string | null;
  prevChapter: string;
  blindMode: boolean;
  onTimeCount: number;
  timeoutCount: number;
  currentCardTimedOut: boolean;
  currentCardId: string | null;
  deck: {
    run: string[];
    runIndex: number;
    lastCardId: string | null;
  };
  undoSnapshot: UndoSnapshot | null;
  undoAvailable: boolean;
  showHint: boolean;
  pendingChapter: string | null;
}

type Screen = "start" | "game" | "gameover" | "victory" | "postmortem";
type GameMode = "daily" | "freeplay" | "demo";
const DEMO_SEED = "DEMO-RELEASE-2024";

function generateIncidentId(mode: GameMode): string {
  const today = new Date().toISOString().split("T")[0];
  const suffix = Math.random().toString(36).substring(2, 6);
  if (mode === "demo") return `INC-${today}-DEMO-${suffix}`;
  return `INC-${today}-${suffix}`;
}

interface UndoSnapshot {
  values: Record<ScaleId, number>;
  elapsed: number;
  swipedCard: EventCardData;
  log: CardLogEntry[];
  warningMinutes: number;
  chainsCompleted: number;
  nextChainCardId: string | null;
  cardsPlayed: number;
  onTimeCount: number;
  timeoutCount: number;
  currentCardTimedOut: boolean;
  prevChapter: string;
  runIndex: number;
}

const { startDay, startHour, startMinute, winDay, winHour, winMinute } =
  GAME_TIME;
const START_TOTAL = startDay * 1440 + startHour * 60 + startMinute;
const WIN_TOTAL = (winDay + 7) * 1440 + winHour * 60 + winMinute;
const TOTAL_WIN_MINUTES = WIN_TOTAL - START_TOTAL;

const CHAPTER_TIME_LIMITS: Record<string, number> = {
  fri: 20,
  sat_night: 16,
  sat: 14,
  sun: 12,
  mon: 10,
};

interface GameOverEnding {
  title: string;
  text: string;
}

const GAME_OVER_ENDINGS: Record<
  ScaleId,
  { zero: GameOverEnding; hundred: GameOverEnding }
> = {
  risk: {
    zero: {
      title: "Everything Is Frozen",
      text: "Production is frozen so thoroughly that even monitoring fell asleep. No deployments, no bugs, and not a living soul on the servers. The graphs are flat and the pulse is zero. Good news: nothing can break. Bad news: nothing works either.",
    },
    hundred: {
      title: "Everything Is on Fire",
      text: "Production is burning so brightly that the data center is visible from space. Engineers race around with laptops, the product manager counts losses, and customers know your service through memes. After a release like this, all you can do is update your resume and pretend it was intentional.",
    },
  },
  cost: {
    zero: {
      title: "Strangled by Savings",
      text: "The cloud budget was cut until the servers ran on promises and an intern's enthusiasm. You switched to the Carrier Pigeons and Hope plan. The site opens once a day, but at least it is free. Finance is delighted, and users have forgotten what your service looks like.",
    },
    hundred: {
      title: "The Bill Reached Orbit",
      text: "The cloud bill reached astronomical heights. AWS sent a thank-you card for your contribution, presumably to their new headquarters. The CTO is searching for taxi-driver side gigs, while Finance wonders how to explain this to the board.",
    },
  },
  noise: {
    zero: {
      title: "Silence Means They Left",
      text: "The customers went quiet. Completely quiet. No tickets, calls, or angry comments. Silence like this means only one thing: they left for competitors without saying goodbye. Support has nothing to do, and the product manager keeps checking job listings.",
    },
    hundred: {
      title: "Support Revolt",
      text: "Support is no longer answering; it is revolting. Customers buried the queue in tickets, social media is on fire, and the support bot resigned. PR is drafting statements, and the community manager has moved on from coffee to something stronger. At least it is not boring.",
    },
  },
  burnout: {
    zero: {
      title: "Nobody Cares",
      text: "The team stopped caring so completely that Monday stand-up was canceled because nobody came. Developers write code without looking, code review is just LGTM, and the team lead silently reconsiders their career. Only the office cactus remains, and even it seems indifferent.",
    },
    hundred: {
      title: "Burned Out and Quit",
      text: 'The team burned out so badly that even the coffee machine took sick leave. Developers scattered to startups, freelancing, and the sunset. The last team lead left a note: "I am tired. I am leaving." Only the monitoring bot remains in the office, sulking in silence.',
    },
  },
};

function saveSession(session: SavedGameSession) {
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
  } catch {
    // localStorage may be unavailable
  }
}

function clearSession() {
  try {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // localStorage may be unavailable
  }
}

function buildInitialValues(): Record<ScaleId, number> {
  const values = {} as Record<ScaleId, number>;
  for (const s of SCALES) values[s.id as ScaleId] = s.startValue;
  return values;
}

function clamp(v: number): number {
  return Math.max(0, Math.min(100, v));
}

function getDeadScale(values: Record<ScaleId, number>): ScaleId | null {
  for (const id of Object.keys(values) as ScaleId[]) {
    if (values[id] <= 0 || values[id] >= 100) return id;
  }
  return null;
}

function isInWarningZone(value: number): boolean {
  return value <= 15 || value >= 85;
}

function getGameOverEnding(deadId: ScaleId, isZero: boolean): GameOverEnding {
  const endings = GAME_OVER_ENDINGS[deadId];
  return isZero ? endings.zero : endings.hundred;
}

function getDailyDate(): string {
  return new Date().toISOString().split("T")[0];
}

function saveToLocalStorage(
  log: CardLogEntry[],
  isVictory: boolean,
  score: number,
  endingTitle: string,
  totalCards: number,
  mode: GameMode,
  blind?: boolean
) {
  try {
    const isDaily = mode === "daily";
    const logKey = isDaily
      ? `friday-release-daily-${getDailyDate()}-log`
      : blind
        ? "friday-release-blind-log"
        : "friday-release-decision-log";
    const bestKey = blind
      ? "friday-release-blind-best"
      : isDaily
        ? "friday-release-daily-best"
        : "friday-release-best-score";

    localStorage.setItem(
      logKey,
      JSON.stringify({
        decisions: log,
        result: isVictory ? "victory" : "gameover",
        score,
        endingTitle,
        cardsPlayed: totalCards,
        timestamp: new Date().toISOString(),
      })
    );

    const prev = localStorage.getItem(bestKey);
    const prevBest = prev ? Number(prev) : 0;
    if (score > prevBest) {
      localStorage.setItem(bestKey, String(score));
    }
  } catch {
    // localStorage may be unavailable
  }
}

export function GameScreen() {
  const [screen, setScreen] = useState<Screen>("start");
  const [currentCard, setCurrentCard] = useState<EventCardData | null>(null);
  const [values, setValues] =
    useState<Record<ScaleId, number>>(buildInitialValues);
  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const [gameOverEnding, setGameOverEnding] = useState<GameOverEnding | null>(
    null
  );
  const [hintDirection, setHintDirection] = useState<"left" | "right" | null>(
    null
  );
  const [cardsPlayed, setCardsPlayed] = useState(0);
  const [chapterTitle, setChapterTitle] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [finalRank, setFinalRank] = useState<RankInfo | null>(null);
  const [seed, setSeed] = useState("");
  const [incidentId, setIncidentId] = useState("");
  const [postmortemLog, setPostmortemLog] = useState<CardLogEntry[]>([]);
  const [gameMode, setGameMode] = useState<GameMode>("freeplay");
  const [feedbackText, setFeedbackText] = useState<string | null>(null);
  const [timerActive, setTimerActive] = useState(false);
  const [timerKey, setTimerKey] = useState(0);
  const [onTimeCount, setOnTimeCount] = useState(0);
  const [timeoutCount, setTimeoutCount] = useState(0);
  const currentCardTimedOutRef = useRef(false);
  const [blindMode, setBlindMode] = useState(false);
  const [vignetteVisible, setVignetteVisible] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const blindModeRef = useRef(blindMode);
  useEffect(() => {
    blindModeRef.current = blindMode;
  }, [blindMode]);

  const screenRef = useRef(screen);
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  const valuesRef = useRef(values);
  const elapsedRef = useRef(elapsedMinutes);
  const deckRef = useRef<DeckState>(createDeck());
  const decisionLogRef = useRef<CardLogEntry[]>([]);
  const cardsPlayedRef = useRef(0);
  const prevChapterRef = useRef<string>("fri");
  const pendingChapterRef = useRef<string | null>(null);
  const warningMinutesRef = useRef(0);
  const chainsCompletedRef = useRef(0);
  const nextChainCardIdRef = useRef<string | null>(null);
  const undoSnapshotRef = useRef<UndoSnapshot | null>(null);
  const [undoAvailable, setUndoAvailable] = useState(false);
  const gameModeRef = useRef(gameMode);
  useEffect(() => {
    gameModeRef.current = gameMode;
  }, [gameMode]);

  const seedRef = useRef(seed);
  useEffect(() => {
    seedRef.current = seed;
  }, [seed]);
  const incidentIdRef = useRef(incidentId);
  useEffect(() => {
    incidentIdRef.current = incidentId;
  }, [incidentId]);
  const onTimeCountRef = useRef(0);
  useEffect(() => {
    onTimeCountRef.current = onTimeCount;
  }, [onTimeCount]);
  const timeoutCountRef = useRef(0);
  useEffect(() => {
    timeoutCountRef.current = timeoutCount;
  }, [timeoutCount]);

  const currentChapter = useMemo(
    () => getChapter(elapsedMinutes),
    [elapsedMinutes]
  );

  const handleShare = useCallback(async () => {
    const isVictory = screen === "victory" || screen === "postmortem";

    const scaleBars = SCALES.map((s) => {
      const v = values[s.id as ScaleId];
      const full = Math.round(v / 10);
      const bar = "█".repeat(full) + "░".repeat(10 - full);
      return `${s.icon} ${bar} ${v}  ${s.label}`;
    }).join("\n");

    const resultLine =
      isVictory && finalRank
        ? `${finalRank.icon} ${finalRank.title} · Score: ${finalScore}`
        : `💀 ${gameOverEnding?.title ?? "Game Over"}`;

    let rootCauseText = "";
    if (postmortemLog.length > 0) {
      const analyzed = postmortemLog
        .map((entry) => {
          const card = CARDS_DATA.find((c) => c.id === entry.cardId);
          if (!card) return null;
          const option = entry.chosen === "left" ? card.left : card.right;
          const totalAbsDelta = Object.values(option.effects).reduce(
            (sum, v) => sum + Math.abs(v),
            0
          );
          return {
            decisionText: option.text,
            totalAbsDelta,
          };
        })
        .filter((d): d is NonNullable<typeof d> => d !== null);
      if (analyzed.length > 0) {
        const top = analyzed.reduce((best, d) =>
          d.totalAbsDelta > best.totalAbsDelta ? d : best
        );
        rootCauseText = top.decisionText;
      }
    }

    const gameUrl = typeof window !== "undefined" ? window.location.origin : "";

    const text = [
      "🎮 Friday Release Simulator",
      "",
      resultLine,
      `Decisions: ${cardsPlayed}`,
      onTimeCount > 0 || timeoutCount > 0
        ? `On time: ${onTimeCount} · Timed out: ${timeoutCount}`
        : "",
      blindMode ? "👁️ Blind On-call" : "",
      "",
      scaleBars,
      rootCauseText ? `\n🔥 Root cause: «${rootCauseText}»` : "",
      gameUrl ? `\n🔗 ${gameUrl}` : "",
    ].join("\n");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "Friday Release Simulator", text });
        return;
      } catch {
        // user cancelled or share failed
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      toast.success("Result copied to the clipboard");
    } catch {
      toast.error("Could not share the result");
    }
  }, [
    screen,
    finalRank,
    finalScore,
    gameOverEnding,
    values,
    postmortemLog,
    cardsPlayed,
    onTimeCount,
    timeoutCount,
    blindMode,
  ]);

  const handleSwipeHint = useCallback((direction: "left" | "right" | null) => {
    setHintDirection(direction);
  }, []);

  const hints = useMemo((): Record<ScaleId, "up" | "down" | null> => {
    const h: Record<ScaleId, "up" | "down" | null> = {
      risk: null,
      cost: null,
      noise: null,
      burnout: null,
    };
    if (!hintDirection || !currentCard) return h;
    const option =
      hintDirection === "left" ? currentCard.left : currentCard.right;
    for (const [id, delta] of Object.entries(option.effects)) {
      if (delta !== 0) {
        h[id as ScaleId] = (delta as number) > 0 ? "up" : "down";
      }
    }
    return h;
  }, [hintDirection, currentCard]);

  const startGame = useCallback(
    (forcedMode?: GameMode) => {
      clearSession();
      const mode = forcedMode ?? gameMode;
      const init = buildInitialValues();
      valuesRef.current = init;
      elapsedRef.current = 0;
      decisionLogRef.current = [];
      cardsPlayedRef.current = 0;
      prevChapterRef.current = "fri";
      warningMinutesRef.current = 0;
      chainsCompletedRef.current = 0;
      nextChainCardIdRef.current = null;

      const gameSeed =
        mode === "demo"
          ? DEMO_SEED
          : mode === "daily"
            ? new Date().toISOString().split("T")[0].replace(/-/g, "")
            : Date.now().toString(36) +
              Math.random().toString(36).substring(2, 8);
      const deck = createDeck(gameSeed);
      const first = pickNext(deck);
      deckRef.current = deck;

      const id = generateIncidentId(mode);

      if (forcedMode) {
        setGameMode(forcedMode);
        gameModeRef.current = forcedMode;
      }

      setValues(init);
      setElapsedMinutes(0);
      setCurrentCard(first);
      setGameOverEnding(null);
      setCardsPlayed(0);
      setChapterTitle(null);
      pendingChapterRef.current = null;
      setShowHint(true);
      setHintDirection(null);
      setFinalScore(0);
      setFinalRank(null);
      setFeedbackText(null);
      setOnTimeCount(0);
      setTimeoutCount(0);
      setTimerKey((k) => k + 1);
      setTimerActive(mode === "daily");
      currentCardTimedOutRef.current = false;
      undoSnapshotRef.current = null;
      setUndoAvailable(false);
      setScreen("game");
      setSeed(gameSeed);
      setIncidentId(id);
      window.scrollTo(0, 0);
    },
    [gameMode]
  );

  const resetToStart = useCallback(() => {
    clearSession();
    const init = buildInitialValues();
    valuesRef.current = init;
    elapsedRef.current = 0;
    decisionLogRef.current = [];
    cardsPlayedRef.current = 0;
    prevChapterRef.current = "fri";
    warningMinutesRef.current = 0;
    chainsCompletedRef.current = 0;
    nextChainCardIdRef.current = null;
    currentCardTimedOutRef.current = false;
    undoSnapshotRef.current = null;

    setValues(init);
    setElapsedMinutes(0);
    setCurrentCard(null);
    setGameOverEnding(null);
    setCardsPlayed(0);
    setChapterTitle(null);
    setShowHint(false);
    setHintDirection(null);
    setFinalScore(0);
    setFinalRank(null);
    setFeedbackText(null);
    setOnTimeCount(0);
    setTimeoutCount(0);
    setTimerActive(false);
    setTimerKey((k) => k + 1);
    setUndoAvailable(false);
    setScreen("start");
    window.scrollTo(0, 0);
  }, []);

  const handleSwipe = useCallback((direction: "left" | "right") => {
    playTick();
    doVibrate(20);
    const deck = deckRef.current;
    if (!deck.lastCard) return;
    const card = deck.lastCard;

    undoSnapshotRef.current = {
      values: { ...valuesRef.current },
      elapsed: elapsedRef.current,
      swipedCard: card,
      log: [...decisionLogRef.current],
      warningMinutes: warningMinutesRef.current,
      chainsCompleted: chainsCompletedRef.current,
      nextChainCardId: nextChainCardIdRef.current,
      cardsPlayed: cardsPlayedRef.current,
      onTimeCount: onTimeCountRef.current,
      timeoutCount: timeoutCountRef.current,
      currentCardTimedOut: currentCardTimedOutRef.current,
      prevChapter: prevChapterRef.current,
      runIndex: deck.runIndex,
    };
    setUndoAvailable(true);
    const chosen = direction === "left" ? card.left : card.right;

    cardsPlayedRef.current += 1;

    if (nextChainCardIdRef.current === card.id) {
      chainsCompletedRef.current += 1;
    }
    nextChainCardIdRef.current = null;

    const newValues = { ...valuesRef.current };
    for (const [id, delta] of Object.entries(chosen.effects)) {
      newValues[id as ScaleId] = clamp(
        newValues[id as ScaleId] + (delta as number)
      );
    }
    const newElapsed = elapsedRef.current + card.timeMinutes;

    const entry: CardLogEntry = {
      cardId: card.id,
      chosen: direction,
      scales: Object.fromEntries(
        Object.entries(newValues).map(([k, v]) => [k, v])
      ),
      elapsed: newElapsed,
      timedOut: currentCardTimedOutRef.current,
    };
    if (currentCardTimedOutRef.current) {
      timeoutCountRef.current += 1;
      setTimeoutCount(timeoutCountRef.current);
    } else {
      onTimeCountRef.current += 1;
      setOnTimeCount(onTimeCountRef.current);
    }
    const newLog = [...decisionLogRef.current, entry];
    decisionLogRef.current = newLog;

    const enteredWarning = (Object.keys(newValues) as ScaleId[]).some(
      (id) =>
        isInWarningZone(newValues[id]) &&
        !isInWarningZone(valuesRef.current[id])
    );

    for (const id of Object.keys(newValues) as ScaleId[]) {
      if (isInWarningZone(newValues[id])) {
        warningMinutesRef.current += card.timeMinutes;
        break;
      }
    }

    if (enteredWarning) {
      playWarning();
      if (blindModeRef.current) {
        doVibrate([50, 50, 50]);
        setVignetteVisible(true);
      }
    }

    valuesRef.current = newValues;
    elapsedRef.current = newElapsed;

    setValues(newValues);
    setElapsedMinutes(newElapsed);
    setCardsPlayed((c) => c + 1);
    setShowHint(false);
    setFeedbackText(getFeedbackText(chosen.effects));

    const deadId = getDeadScale(newValues);
    if (deadId) {
      playLose();
      doVibrate([100, 50, 100]);
      const isZero = newValues[deadId] <= 0;
      const ending = getGameOverEnding(deadId, isZero);
      const dangerTurnCount = computeDangerTurnCount(newLog);
      const score = calculateFinalScore(
        newValues,
        cardsPlayedRef.current,
        false,
        dangerTurnCount
      );
      setGameOverEnding(ending);
      setFinalScore(score);
      setPostmortemLog(newLog);
      setScreen("postmortem");
      saveToLocalStorage(
        newLog,
        false,
        score,
        ending.title,
        cardsPlayedRef.current,
        gameModeRef.current,
        blindModeRef.current
      );
      return;
    }

    if (newElapsed >= TOTAL_WIN_MINUTES) {
      playVictory();
      const dangerTurnCount = computeDangerTurnCount(newLog);
      const score = calculateFinalScore(
        newValues,
        cardsPlayedRef.current,
        true,
        dangerTurnCount
      );
      const rank = getRank(score);
      setFinalScore(score);
      setFinalRank(rank);
      setPostmortemLog(newLog);
      setScreen("postmortem");
      saveToLocalStorage(
        newLog,
        true,
        score,
        rank.title,
        cardsPlayedRef.current,
        gameModeRef.current,
        blindModeRef.current
      );
      return;
    }

    if (chosen.next) {
      nextChainCardIdRef.current = chosen.next;
    }

    const next = pickNext(deck);
    deckRef.current = deck;
    setHintDirection(null);
    setCurrentCard(next);
    window.scrollTo(0, 0);
    currentCardTimedOutRef.current = false;
    setTimerActive(gameModeRef.current === "daily");
    setTimerKey((k) => k + 1);

    const newChapter = getChapter(newElapsed);
    if (newChapter.id !== prevChapterRef.current) {
      prevChapterRef.current = newChapter.id;
      pendingChapterRef.current = newChapter.name;
    }

    const deckState = deckRef.current;
    saveSession({
      gameMode: gameModeRef.current,
      seed: seedRef.current,
      incidentId: incidentIdRef.current,
      values: newValues,
      elapsedMinutes: newElapsed,
      decisionLog: decisionLogRef.current,
      cardsPlayed: cardsPlayedRef.current,
      warningMinutes: warningMinutesRef.current,
      chainsCompleted: chainsCompletedRef.current,
      nextChainCardId: nextChainCardIdRef.current,
      prevChapter: prevChapterRef.current,
      blindMode: blindModeRef.current,
      onTimeCount: onTimeCountRef.current,
      timeoutCount: timeoutCountRef.current,
      currentCardTimedOut: currentCardTimedOutRef.current,
      currentCardId: next?.id ?? null,
      deck: {
        run: deckState.run,
        runIndex: deckState.runIndex,
        lastCardId: next?.id ?? null,
      },
      undoSnapshot: undoSnapshotRef.current,
      undoAvailable: true,
      showHint: false,
      pendingChapter: pendingChapterRef.current,
    });
  }, []);

  const handleTimerWarning = useCallback(() => {
    playWarning();
  }, []);

  const handleTimerTimeout = useCallback(() => {
    currentCardTimedOutRef.current = true;
    const direction: "left" | "right" = Math.random() < 0.5 ? "left" : "right";
    playTimeoutSound();
    setTimeout(() => handleSwipe(direction), 200);
  }, [handleSwipe]);

  const handleUndo = useCallback(() => {
    const snapshot = undoSnapshotRef.current;
    if (!snapshot) return;

    window.scrollTo(0, 0);

    valuesRef.current = snapshot.values;
    elapsedRef.current = snapshot.elapsed;
    decisionLogRef.current = snapshot.log;
    warningMinutesRef.current = snapshot.warningMinutes;
    chainsCompletedRef.current = snapshot.chainsCompleted;
    nextChainCardIdRef.current = snapshot.nextChainCardId;
    cardsPlayedRef.current = snapshot.cardsPlayed;
    onTimeCountRef.current = snapshot.onTimeCount;
    timeoutCountRef.current = snapshot.timeoutCount;
    currentCardTimedOutRef.current = snapshot.currentCardTimedOut;
    prevChapterRef.current = snapshot.prevChapter;

    deckRef.current.runIndex = snapshot.runIndex;
    deckRef.current.lastCard = snapshot.swipedCard;

    setCurrentCard(snapshot.swipedCard);
    setValues(snapshot.values);
    setElapsedMinutes(snapshot.elapsed);
    setCardsPlayed(snapshot.cardsPlayed);
    setOnTimeCount(snapshot.onTimeCount);
    setTimeoutCount(snapshot.timeoutCount);
    setShowHint(snapshot.cardsPlayed === 0);
    setHintDirection(null);
    setUndoAvailable(false);
    setScreen("game");
    setGameOverEnding(null);
    setFinalScore(0);
    setFinalRank(null);
    setChapterTitle(null);
    setFeedbackText(null);
    pendingChapterRef.current = null;

    undoSnapshotRef.current = null;
  }, []);

  const handlePlayAgain = useCallback(() => {
    if (gameMode === "demo") {
      setGameMode("freeplay");
      gameModeRef.current = "freeplay";
      window.scrollTo(0, 0);
      setScreen("start");
    } else {
      startGame();
    }
  }, [gameMode, startGame]);

  useEffect(() => {
    if (!chapterTitle) return;
    const timer = setTimeout(() => setChapterTitle(null), 2500);
    return () => clearTimeout(timer);
  }, [chapterTitle]);

  useEffect(() => {
    if (!feedbackText) return;
    const timer = setTimeout(() => {
      setFeedbackText(null);
      if (pendingChapterRef.current) {
        setChapterTitle(pendingChapterRef.current);
        pendingChapterRef.current = null;
      }
    }, 1800);
    return () => clearTimeout(timer);
  }, [feedbackText]);

  useEffect(() => {
    if (!vignetteVisible) return;
    const timer = setTimeout(() => setVignetteVisible(false), 1500);
    return () => clearTimeout(timer);
  }, [vignetteVisible]);

  useEffect(() => {
    const handler = () => {
      if (screenRef.current === "game" && gameModeRef.current !== "demo") {
        setShowResetConfirm(true);
      } else {
        resetToStart();
      }
    };
    window.addEventListener("confirm-reset-game", handler);
    return () => window.removeEventListener("confirm-reset-game", handler);
  }, [resetToStart]);

  useEffect(() => {
    if (gameMode !== "demo" || screen !== "game" || !currentCard) return;

    const interval = setInterval(() => {
      const card = deckRef.current.lastCard;
      if (!card) return;

      const played = cardsPlayedRef.current;

      const leftDelta = Object.values(card.left.effects).reduce(
        (sum, v) => sum + Math.abs(v),
        0
      );
      const rightDelta = Object.values(card.right.effects).reduce(
        (sum, v) => sum + Math.abs(v),
        0
      );

      const extremeBias = played < 8 ? 0.3 : played < 16 ? 0.5 : 0.8;

      const extremeChoice: "left" | "right" =
        leftDelta >= rightDelta ? "left" : "right";
      const safeChoice: "left" | "right" =
        leftDelta < rightDelta ? "left" : "right";

      const direction: "left" | "right" =
        Math.random() < extremeBias ? extremeChoice : safeChoice;

      handleSwipe(direction);
    }, 2800);

    return () => clearInterval(interval);
  }, [gameMode, screen, currentCard, handleSwipe]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
      if (!raw) return;
      const session: SavedGameSession = JSON.parse(raw);
      if (!session || !session.seed || !session.deck) {
        localStorage.removeItem(ACTIVE_SESSION_KEY);
        return;
      }

      setTimeout(() => {
        const savedCard = session.currentCardId
          ? (CARDS_DATA.find((c) => c.id === session.currentCardId) ?? null)
          : null;

        const deck: DeckState = {
          run: session.deck.run,
          runIndex: session.deck.runIndex,
          lastCard: session.deck.lastCardId
            ? (CARDS_DATA.find((c) => c.id === session.deck.lastCardId) ?? null)
            : null,
        };

        deckRef.current = deck;
        valuesRef.current = session.values;
        elapsedRef.current = session.elapsedMinutes;
        decisionLogRef.current = session.decisionLog;
        cardsPlayedRef.current = session.cardsPlayed;
        warningMinutesRef.current = session.warningMinutes;
        chainsCompletedRef.current = session.chainsCompleted;
        nextChainCardIdRef.current = session.nextChainCardId;
        prevChapterRef.current = session.prevChapter;
        pendingChapterRef.current = session.pendingChapter ?? null;

        seedRef.current = session.seed;
        incidentIdRef.current = session.incidentId;
        onTimeCountRef.current = session.onTimeCount;
        timeoutCountRef.current = session.timeoutCount;
        currentCardTimedOutRef.current = session.currentCardTimedOut;

        if (session.undoSnapshot) {
          undoSnapshotRef.current = session.undoSnapshot as UndoSnapshot;
        }

        setValues(session.values);
        setElapsedMinutes(session.elapsedMinutes);
        setCurrentCard(savedCard);
        setCardsPlayed(session.cardsPlayed);
        setSeed(session.seed);
        setIncidentId(session.incidentId);
        setGameMode(session.gameMode);
        gameModeRef.current = session.gameMode;
        setOnTimeCount(session.onTimeCount);
        setTimeoutCount(session.timeoutCount);
        setBlindMode(session.blindMode);
        blindModeRef.current = session.blindMode;
        setUndoAvailable(session.undoAvailable);
        setShowHint(session.showHint);
        setTimerActive(session.gameMode === "daily");
        setTimerKey((k) => k + 1);
        setScreen("game");
      }, 0);
    } catch {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  }, []);

  const card = currentCard;

  if (screen === "gameover") {
    return (
      <div
        className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-4 py-8 transition-colors duration-700"
        style={{ background: currentChapter.bgGradient }}
      >
        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10">
            <Skull className="h-6 w-6 text-destructive" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-white/90">
              Game Over
            </h1>
            <p className="text-xl font-semibold text-destructive">
              {gameOverEnding?.title}
            </p>
            <p className="text-sm leading-relaxed text-white/70 max-w-sm">
              {gameOverEnding?.text}
            </p>
            <p className="text-sm text-white/70">
              Cards completed: {cardsPlayed}
            </p>
          </div>
          <div className="flex w-full flex-col gap-3">
            <Button
              size="lg"
              className="w-full text-base font-semibold"
              onClick={() => startGame()}
            >
              Play Again
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="w-full text-base"
              onClick={handleShare}
            >
              <Share2 className="mr-2 h-4 w-4" />
              Share
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (screen === "game") {
    if (!card) {
      return (
        <div
          className="flex min-h-[calc(100vh-9rem)] flex-col items-center justify-center px-4 py-8 transition-colors duration-700"
          style={{ background: currentChapter.bgGradient }}
        >
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center">
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
              <Ghost className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-white/70">The deck is empty</p>
            <Button
              size="lg"
              className="w-full text-base font-semibold"
              onClick={() => startGame()}
            >
              Start Over
            </Button>
          </div>
        </div>
      );
    }
    return (
      <>
        <AlertDialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>End your shift?</AlertDialogTitle>
              <AlertDialogDescription>
                All progress will be lost
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Continue Shift</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  setShowResetConfirm(false);
                  resetToStart();
                }}
              >
                Return to Menu
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <div
          className="flex min-h-[calc(100vh-9rem)] flex-col items-center px-4 py-6 transition-colors duration-700"
          style={{ background: currentChapter.bgGradient }}
        >
          {chapterTitle && (
            <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none animate-in fade-in zoom-in-95 duration-500">
              <div className="rounded-xl bg-black/60 px-8 py-4 backdrop-blur-sm">
                <h2
                  className={`text-2xl font-bold tracking-tight ${currentChapter.textClass}`}
                >
                  {chapterTitle}
                </h2>
              </div>
            </div>
          )}
          {feedbackText && (
            <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
              <div className="rounded-xl bg-black/60 px-6 py-3 backdrop-blur-sm animate-in fade-in zoom-in-95 duration-300">
                <p className="text-sm font-medium text-white">{feedbackText}</p>
              </div>
            </div>
          )}
          {vignetteVisible && blindMode && (
            <div className="fixed inset-0 z-30 pointer-events-none animate-in fade-in duration-300">
              <div className="absolute inset-0 bg-red-500/10" />
              <div className="absolute inset-0 shadow-[inset_0_0_100px_40px_rgba(220,38,38,0.25)]" />
            </div>
          )}
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4">
            <div className="flex w-full items-center justify-between gap-2">
              <TimeIndicator elapsedMinutes={elapsedMinutes} />
              <SoundToggle />
            </div>
            <ScalesBar
              values={values}
              hints={hints}
              showPreview={!blindMode && hintDirection !== null}
              blind={blindMode}
            />
            <Ticker seed={seed} elapsedMinutes={elapsedMinutes} />
            {gameMode === "daily" && (
              <div className="w-full">
                <TimerBar
                  key={timerKey}
                  timeLimit={CHAPTER_TIME_LIMITS[currentChapter.id] ?? 20}
                  isActive={timerActive}
                  onTimeout={handleTimerTimeout}
                  onWarning={handleTimerWarning}
                />
              </div>
            )}
            {gameMode === "demo" && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 animate-in fade-in duration-500">
                <Play className="h-3 w-3 text-primary" />
                <span className="text-xs font-medium text-white/85">
                  Demo Mode
                </span>
              </div>
            )}
            {blindMode && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/5 px-3 py-1 animate-in fade-in duration-500">
                <EyeOff className="h-3 w-3 text-amber-500" />
                <span className="text-xs font-medium text-amber-500">
                  Blind On-call
                </span>
              </div>
            )}
            <div className="mt-2 w-full flex-1 flex flex-col items-center justify-center">
              {showHint && (
                <div className="mb-3 w-full rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-center animate-in fade-in slide-in-from-top-2 duration-500">
                  <p className="text-sm font-medium text-white/90">
                    Swipes change the scales. Do not let any reach an edge
                  </p>
                </div>
              )}
              <EventCard
                key={card.id}
                card={card}
                onSwipe={handleSwipe}
                onSwipeHint={handleSwipeHint}
              />
            </div>
            {undoAvailable && gameMode === "freeplay" && !blindMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleUndo}
                className="gap-1.5"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Back
              </Button>
            )}
            {gameMode !== "demo" && (
              <p className="text-xs text-white/60">
                Swipe left or right · or use ←/→
              </p>
            )}
          </div>
        </div>
      </>
    );
  }

  if (screen === "postmortem") {
    return (
      <div
        className="flex min-h-[calc(100vh-9rem)] flex-col items-center px-4 py-6 transition-colors duration-700"
        style={{ background: currentChapter.bgGradient }}
      >
        <PostmortemScreen
          decisionLog={postmortemLog}
          isVictory={finalRank !== null}
          gameOverEnding={gameOverEnding}
          finalRank={finalRank}
          finalScore={finalScore}
          cardsPlayed={cardsPlayed}
          finalValues={values}
          incidentId={incidentId}
          elapsedMinutes={elapsedMinutes}
          onPlayAgain={handlePlayAgain}
          onShare={handleShare}
          onTimeCount={onTimeCount}
          timeoutCount={timeoutCount}
          blind={blindMode}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-4 py-8">
      <div className="absolute top-4 right-4 z-[60]">
        <SoundToggle />
      </div>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-8 text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="space-y-3">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Swords className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {GAME_INFO.title}
          </h1>
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span className="font-mono">{GAME_INFO.subtitle}</span>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {GAME_INFO.description}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={gameMode === "daily" ? "default" : "outline"}
            size="lg"
            className="min-w-0 text-sm font-semibold whitespace-normal"
            aria-pressed={gameMode === "daily"}
            onClick={() => setGameMode("daily")}
          >
            <CalendarDays className="mr-2 h-4 w-4 shrink-0" />
            Challenge
          </Button>
          <Button
            variant={gameMode === "freeplay" ? "default" : "outline"}
            size="lg"
            className="min-w-0 text-sm font-semibold whitespace-normal"
            aria-pressed={gameMode === "freeplay"}
            onClick={() => setGameMode("freeplay")}
          >
            <Swords className="mr-2 h-4 w-4 shrink-0" />
            Free Play
          </Button>
        </div>

        {(() => {
          const isUnlocked = (() => {
            if (typeof window === "undefined") return false;
            const keys = [
              "friday-release-best-score",
              "friday-release-daily-best",
            ];
            for (const key of keys) {
              const val = localStorage.getItem(key);
              if (val !== null) {
                const score = Number(val);
                if (!isNaN(score) && score >= 700) return true;
              }
            }
            return false;
          })();

          return (
            <div className="w-full">
              <Button
                id="blind-duty-btn"
                variant={blindMode ? "default" : "outline"}
                size="lg"
                className={`w-full text-base font-semibold ${!isUnlocked ? "opacity-30 cursor-not-allowed" : ""}`}
                onClick={() => {
                  if (isUnlocked) setBlindMode(!blindMode);
                }}
                disabled={!isUnlocked}
                aria-describedby={
                  !isUnlocked ? "blind-duty-lock-reason" : undefined
                }
              >
                <EyeOff className="mr-2 h-4 w-4" />
                Blind On-call
              </Button>
              {!isUnlocked && (
                <p
                  id="blind-duty-lock-reason"
                  className="mt-1 text-center text-xs text-muted-foreground"
                >
                  Unlocks at Production Guardian rank - 700 points
                </p>
              )}
            </div>
          );
        })()}

        <Button
          size="lg"
          className="w-full text-base font-semibold"
          onClick={() => startGame()}
        >
          Start Shift
        </Button>

        <div className="relative w-full">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">or</span>
          </div>
        </div>

        <Button
          variant="secondary"
          size="lg"
          className="w-full text-base font-semibold"
          onClick={() => startGame("demo")}
        >
          <Play className="mr-2 h-4 w-4" />
          90-Second Demo
        </Button>
      </div>
    </div>
  );
}

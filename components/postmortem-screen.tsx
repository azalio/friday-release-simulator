"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  ScrollText,
  Share2,
  RotateCcw,
  Swords,
  PartyPopper,
  Skull,
  Trophy,
  AlertTriangle,
  ThumbsUp,
  ListChecks,
  FileWarning,
  Ghost,
  BarChart3,
} from "lucide-react";
import { GAME_TIME, SCALES } from "@/lib/data";
import type { ScaleId, EventCardData } from "@/lib/data";
import type { CardLogEntry } from "@/lib/deck";
import cardsModule from "@/lib/cards.json";

const CARDS: EventCardData[] = (cardsModule as { cards: EventCardData[] })
  .cards;

interface GameOverEnding {
  title: string;
  text: string;
}

interface RankInfo {
  minScore: number;
  title: string;
  icon: string;
}

interface PostmortemScreenProps {
  decisionLog: CardLogEntry[];
  isVictory: boolean;
  gameOverEnding: GameOverEnding | null;
  finalRank: RankInfo | null;
  finalScore: number;
  cardsPlayed: number;
  finalValues: Record<ScaleId, number>;
  incidentId: string;
  elapsedMinutes: number;
  onPlayAgain: () => void;
  onShare: () => void;
  onTimeCount?: number;
  timeoutCount?: number;
  blind?: boolean;
}

interface AnalyzedDecision {
  cardId: string;
  chosen: "left" | "right";
  character: string;
  decisionText: string;
  totalAbsDelta: number;
  riskDelta: number;
}

const SCALE_LABELS: Record<ScaleId, string> = {
  risk: "Production",
  cost: "Money",
  noise: "Customers",
  burnout: "Team",
};

const SHORT_LABELS: Record<string, string> = {
  risk: "Production",
  cost: "Money",
  noise: "Customers",
  burnout: "Team",
};

function getCardById(id: string): EventCardData | undefined {
  return CARDS.find((c) => c.id === id);
}

const DAY_LABELS: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
  7: "Sun",
};

const DAY_NAMES_GENITIVE: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};

function computeGameTime(elapsedMinutes: number): {
  dayLabel: string;
  hour: number;
  minute: number;
} {
  const { startDay, startHour, startMinute } = GAME_TIME;
  const startTotal = startDay * 1440 + startHour * 60 + startMinute;
  const currentTotal = startTotal + elapsedMinutes;
  const dayIndex = ((currentTotal / 1440) | 0) % 7;
  const dayOfWeek = dayIndex === 0 ? 7 : dayIndex;
  const minutesInDay = currentTotal % 1440;
  const hour = (minutesInDay / 60) | 0;
  const minute = minutesInDay % 60;
  return { dayLabel: DAY_LABELS[dayOfWeek] ?? "??", hour, minute };
}

function analyzeDecisions(log: CardLogEntry[]): AnalyzedDecision[] {
  return log
    .map((entry) => {
      const card = getCardById(entry.cardId);
      if (!card) return null;
      const option = entry.chosen === "left" ? card.left : card.right;
      const totalAbsDelta = Object.values(option.effects).reduce(
        (sum, v) => sum + Math.abs(v),
        0
      );
      const riskDelta = option.effects.risk;
      return {
        cardId: card.id,
        chosen: entry.chosen,
        character: card.character,
        decisionText: option.text,
        totalAbsDelta,
        riskDelta,
      };
    })
    .filter((d): d is AnalyzedDecision => d !== null);
}

function pickActionItems(
  analyzed: AnalyzedDecision[],
  isVictory: boolean,
  finalValues: Record<ScaleId, number>,
  cardsPlayed: number
): string[] {
  const items: string[] = [];

  const mostImpactful = analyzed.reduce((best, d) =>
    d.totalAbsDelta > best.totalAbsDelta ? d : best
  );

  const zeroOrHundred = Object.entries(finalValues).filter(
    ([, v]) => v <= 0 || v >= 100
  );

  items.push(
    `Review the decision-making process after "${mostImpactful.decisionText}" - ${
      mostImpactful.character
    } still flinches at the phrase "${mostImpactful.decisionText.toLowerCase()}".`
  );

  if (zeroOrHundred.length > 0) {
    const [scaleId] = zeroOrHundred[zeroOrHundred.length - 1];
    const label = SCALE_LABELS[scaleId as ScaleId] ?? scaleId;
    items.push(
      `Add an early-warning system for the ${label} scale, preferably before it becomes a team meme.`
    );
  } else {
    items.push(
      `Audit the tension scales. You got lucky this time, but luck is not a strategy.`
    );
  }

  if (isVictory) {
    items.push(
      `Reward the team for surviving; pizza counts as a strategic asset.`
    );
  } else if (cardsPlayed < 5) {
    items.push(
      `Configure monitoring to do more than scream: it should also suggest which button to press.`
    );
  } else {
    const worstScale = Object.entries(finalValues)
      .filter(([, v]) => v <= 15 || v >= 85)
      .map(([id]) => id);
    if (worstScale.length > 0) {
      const label = SCALE_LABELS[worstScale[0] as ScaleId] ?? worstScale[0];
      items.push(
        `Review the ${label} scale and learn who waited until the last moment and why.`
      );
    } else {
      items.push(
        `Write yourself a thank-you note for not burning production to the ground.`
      );
    }
  }

  return items.slice(0, 3);
}

export function PostmortemScreen({
  decisionLog,
  isVictory,
  gameOverEnding,
  finalRank,
  finalScore,
  cardsPlayed,
  finalValues,
  incidentId,
  elapsedMinutes,
  onPlayAgain,
  onShare,
  onTimeCount = 0,
  timeoutCount = 0,
  blind = false,
}: PostmortemScreenProps) {
  const gameTime = useMemo(
    () => computeGameTime(elapsedMinutes),
    [elapsedMinutes]
  );

  const displayTime = useMemo(() => {
    if (isVictory) {
      const { startDay, startHour, startMinute, winDay, winHour, winMinute } =
        GAME_TIME;
      const startTotal = startDay * 1440 + startHour * 60 + startMinute;
      const winTotal = (winDay + 7) * 1440 + winHour * 60 + winMinute;
      return computeGameTime(winTotal - startTotal);
    }
    return gameTime;
  }, [isVictory, gameTime]);

  const timeStr = `${displayTime.dayLabel} ${String(displayTime.hour).padStart(2, "0")}:${String(displayTime.minute).padStart(2, "0")}`;

  const timeStrFull = `${DAY_NAMES_GENITIVE[GAME_TIME.winDay]} ${String(displayTime.hour).padStart(2, "0")}:${String(displayTime.minute).padStart(2, "0")}`;

  const analyzed = useMemo(() => analyzeDecisions(decisionLog), [decisionLog]);

  const rootCause = useMemo(() => {
    if (analyzed.length === 0) return null;
    return analyzed.reduce((best, d) =>
      d.totalAbsDelta > best.totalAbsDelta ? d : d
    );
  }, [analyzed]);

  const bestDecision = useMemo(() => {
    if (analyzed.length === 0) return null;
    return analyzed.reduce((best, d) =>
      d.riskDelta < best.riskDelta ? d : best
    );
  }, [analyzed]);

  const actionItems = useMemo(
    () => pickActionItems(analyzed, isVictory, finalValues, cardsPlayed),
    [analyzed, isVictory, finalValues, cardsPlayed]
  );

  if (decisionLog.length === 0) {
    return (
      <div className="flex min-h-[calc(100vh-9rem)] items-center justify-center px-4 py-8">
        <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
            <Ghost className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm text-white/70">No postmortem data available</p>
          <Button
            size="lg"
            className="w-full text-base font-semibold"
            onClick={onPlayAgain}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Play Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-9rem)] items-start justify-center px-4 py-8 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <ScrollText className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white/90">
            Postmortem
          </h1>
          <div className="inline-flex items-center gap-2 rounded-full bg-muted px-4 py-1.5">
            <FileWarning className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-mono text-xs text-muted-foreground">
              {incidentId}
            </span>
          </div>
        </div>

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold">Summary</h2>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            <div>
              <span className="text-muted-foreground">Decisions:</span>{" "}
              <span className="font-medium">{cardsPlayed}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Time:</span>{" "}
              <span className="font-medium">{timeStr}</span>
            </div>
            {(onTimeCount > 0 || timeoutCount > 0) && (
              <>
                <div>
                  <span className="text-muted-foreground">On time:</span>{" "}
                  <span className="font-medium text-green-500">
                    {onTimeCount}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Timed out:</span>{" "}
                  <span className="font-medium text-destructive">
                    {timeoutCount}
                  </span>
                </div>
              </>
            )}
            {bestDecision && (
              <div className="col-span-2">
                <span className="text-muted-foreground">Best decision:</span>{" "}
                <span className="font-medium">
                  «{bestDecision.decisionText}»
                </span>
              </div>
            )}
            {rootCause && (
              <div className="col-span-2">
                <span className="text-muted-foreground">Worst decision:</span>{" "}
                <span className="font-medium">«{rootCause.decisionText}»</span>
              </div>
            )}
          </div>
        </section>

        {blind &&
          decisionLog.length > 0 &&
          (() => {
            const scaleIds = SCALES.map((s) => s.id as ScaleId);
            const initialValues = Object.fromEntries(
              SCALES.map((s) => [s.id, s.startValue])
            ) as Record<ScaleId, number>;

            const trajectories = scaleIds.map((sid) => {
              const scale = SCALES.find((s) => s.id === sid)!;
              const values: number[] = [initialValues[sid]];
              for (const entry of decisionLog) {
                values.push((entry.scales as Record<string, number>)[sid]);
              }
              return { scale, values };
            });

            return (
              <section className="rounded-xl border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  <h2 className="text-base font-semibold">
                    Scale Trajectories
                  </h2>
                </div>
                <div className="space-y-3 text-sm">
                  {trajectories.map(({ scale, values }) => (
                    <div key={scale.id} className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <span>{scale.icon}</span>
                        <span>
                          {SHORT_LABELS[
                            scale.id as keyof typeof SHORT_LABELS
                          ] ?? scale.label}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-0.5">
                        {values.map((v, i) => (
                          <span
                            key={i}
                            className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums ${
                              i === values.length - 1
                                ? v <= 15 || v >= 85
                                  ? "bg-red-500/20 text-red-500 font-bold"
                                  : "bg-primary/10 text-primary font-bold"
                                : "text-muted-foreground"
                            }`}
                          >
                            {v}
                            {i < values.length - 1 && (
                              <span className="ml-0.5 text-muted-foreground/40">
                                →
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })()}

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            <h2 className="text-base font-semibold">What Happened</h2>
          </div>
          {isVictory ? (
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-green-500/10 px-3 py-1">
                <PartyPopper className="h-4 w-4 text-green-500" />
                <span className="text-sm font-medium text-green-600 dark:text-green-400">
                  Victory
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                You survived until {timeStrFull}. The release held!
              </p>
              {finalRank && (
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-primary/5 px-3 py-1.5">
                  <Trophy className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">
                    {finalRank.icon} {finalRank.title}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">
                    Score: {finalScore}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full bg-destructive/10 px-3 py-1">
                <Skull className="h-4 w-4 text-destructive" />
                <span className="text-sm font-medium text-destructive">
                  {gameOverEnding?.title ?? "Game Over"}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {gameOverEnding?.text}
              </p>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Total decisions: {cardsPlayed}
          </p>
        </section>

        {rootCause && (
          <section className="rounded-xl border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Swords className="h-4 w-4 text-orange-500" />
              <h2 className="text-base font-semibold">Root cause</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              The decision with the greatest impact on the outcome:
            </p>
            <div className="rounded-lg bg-orange-500/5 border border-orange-200/20 p-3 space-y-1">
              <p className="text-sm font-medium">{rootCause.character}</p>
              <p className="text-sm">«{rootCause.decisionText}»</p>
            </div>
          </section>
        )}

        {bestDecision && bestDecision.cardId !== rootCause?.cardId && (
          <section className="rounded-xl border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ThumbsUp className="h-4 w-4 text-green-500" />
              <h2 className="text-base font-semibold">What Worked</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              The decision that reduced risk the most:
            </p>
            <div className="rounded-lg bg-green-500/5 border border-green-200/20 p-3 space-y-1">
              <p className="text-sm font-medium">{bestDecision.character}</p>
              <p className="text-sm">«{bestDecision.decisionText}»</p>
            </div>
          </section>
        )}

        {bestDecision && bestDecision.cardId === rootCause?.cardId && (
          <section className="rounded-xl border bg-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ThumbsUp className="h-4 w-4 text-green-500" />
              <h2 className="text-base font-semibold">What Worked</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              No other decision had a meaningful effect. Try more options next
              time.
            </p>
          </section>
        )}

        <section className="rounded-xl border bg-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-blue-500" />
            <h2 className="text-base font-semibold">Action items</h2>
          </div>
          <ol className="space-y-2">
            {actionItems.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-xs font-medium text-blue-600 dark:text-blue-400">
                  {i + 1}
                </span>
                <span className="text-muted-foreground">{item}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="flex w-full flex-col gap-3 pt-2">
          <Button
            size="lg"
            className="w-full text-base font-semibold"
            onClick={onPlayAgain}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Play Again
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="w-full text-base"
            onClick={onShare}
          >
            <Share2 className="mr-2 h-4 w-4" />
            Share
          </Button>
        </div>
      </div>
    </div>
  );
}

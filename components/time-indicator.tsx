"use client";

import { useMemo } from "react";
import { GAME_TIME } from "@/lib/data";
import { Clock } from "lucide-react";

const DAY_LABELS: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
  7: "Sun",
};

function computeGameTime(elapsedMinutes: number): {
  dayLabel: string;
  hour: number;
  minute: number;
  remainingH: number;
  remainingM: number;
} {
  const { startDay, startHour, startMinute, winDay, winHour, winMinute } =
    GAME_TIME;

  const startTotal = startDay * 1440 + startHour * 60 + startMinute;
  const winTotal = (winDay + 7) * 1440 + winHour * 60 + winMinute;

  const currentTotal = startTotal + elapsedMinutes;
  const dayIndex = ((currentTotal / 1440) | 0) % 7;
  const dayOfWeek = dayIndex === 0 ? 7 : dayIndex;
  const minutesInDay = currentTotal % 1440;
  const hour = (minutesInDay / 60) | 0;
  const minute = minutesInDay % 60;

  const remaining = Math.max(0, winTotal - currentTotal);
  const remainingH = Math.floor(remaining / 60);
  const remainingM = remaining % 60;

  return {
    dayLabel: DAY_LABELS[dayOfWeek] ?? "??",
    hour,
    minute,
    remainingH,
    remainingM,
  };
}

interface TimeIndicatorProps {
  elapsedMinutes: number;
}

export function TimeIndicator({ elapsedMinutes }: TimeIndicatorProps) {
  const time = useMemo(() => computeGameTime(elapsedMinutes), [elapsedMinutes]);

  const hourStr = String(time.hour).padStart(2, "0");
  const minStr = String(time.minute).padStart(2, "0");

  return (
    <div className="flex items-center justify-center gap-2 text-sm text-white/80">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span className="font-mono">
        {time.dayLabel} {hourStr}:{minStr}
      </span>
      <span className="text-xs text-white/40">·</span>
      <span className="text-xs">
        until Monday: {time.remainingH}h{" "}
        {String(time.remainingM).padStart(2, "0")}m
      </span>
    </div>
  );
}

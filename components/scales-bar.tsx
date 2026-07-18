"use client";

import { cn } from "@/lib/utils";
import { SCALES } from "@/lib/data";
import type { ScaleId } from "@/lib/data";
import {
  Flame,
  Coins,
  Megaphone,
  BatteryLow,
  TriangleAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const QUESTION_MARK = "❓";

const SCALE_ICONS: Record<string, LucideIcon> = {
  risk: Flame,
  cost: Coins,
  noise: Megaphone,
  burnout: BatteryLow,
};

const SHORT_LABELS: Record<string, string> = {
  risk: "Prod",
  cost: "Money",
  noise: "Customers",
  burnout: "Team",
};

const ARIA_LABELS: Record<string, string> = {
  risk: "Service reliability",
  cost: "Money",
  noise: "Customers",
  burnout: "Team",
};

type HintDirection = "up" | "down";

interface ScalesBarProps {
  values: Record<ScaleId, number>;
  hints?: Record<ScaleId, HintDirection | null>;
  showPreview?: boolean;
  blind?: boolean;
}

function isInWarningZone(value: number): boolean {
  return value <= 15 || value >= 85;
}

function getBarColor(value: number): string {
  if (value <= 15 || value >= 85) return "bg-red-500";
  if (value <= 30 || value >= 70) return "bg-yellow-500";
  return "bg-green-500";
}

export function ScalesBar({
  values,
  hints,
  showPreview,
  blind,
}: ScalesBarProps) {
  const scaleIds = SCALES.map((s) => s.id as ScaleId);
  const anyWarning = scaleIds.some((id) => isInWarningZone(values[id]));

  if (blind) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="h-6" />
        <div className="space-y-2">
          {SCALES.map((scale) => {
            const LucideIcon = SCALE_ICONS[scale.id];
            const val = values[scale.id as ScaleId];
            return (
              <div
                key={scale.id}
                className="flex items-center gap-2"
                role="progressbar"
                aria-valuenow={val}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={ARIA_LABELS[scale.id]}
              >
                <div className="w-10 shrink-0 flex flex-col items-center">
                  <span className="text-xs leading-none h-3">&nbsp;</span>
                  <span
                    className="flex items-center gap-0.5 text-base opacity-50"
                    aria-hidden="true"
                  >
                    {LucideIcon && <LucideIcon className="h-3.5 w-3.5" />}
                    <span>{QUESTION_MARK}</span>
                  </span>
                  <span className="text-[10px] leading-none text-white/60 mt-0.5">
                    ???
                  </span>
                </div>
                <div className="flex-1 h-3 rounded-full bg-muted overflow-hidden">
                  <div className="h-full w-0 rounded-full bg-muted" />
                </div>
                <span className="w-7 text-right text-xs font-mono tabular-nums shrink-0 text-white/70">
                  ?
                </span>
              </div>
            );
          })}
          {anyWarning && (
            <div className="pt-1 animate-in fade-in slide-in-from-bottom-1 duration-500">
              <p className="text-center text-[11px] text-red-500 font-medium leading-tight">
                Something went wrong...
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="relative h-6">
        <div
          className={cn(
            "absolute inset-x-0 flex items-center justify-center gap-3 transition-opacity duration-200 pointer-events-none",
            showPreview ? "opacity-100 visible" : "opacity-0 invisible"
          )}
        >
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-muted-foreground/20 to-transparent" />
          <span className="text-[10px] font-semibold text-white/70 uppercase tracking-widest">
            Effect preview
          </span>
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-muted-foreground/20 to-transparent" />
        </div>
      </div>
      <div className="space-y-2">
        {SCALES.map((scale) => {
          const val = values[scale.id as ScaleId];
          const warning = isInWarningZone(val);
          const hint = hints?.[scale.id as ScaleId] ?? null;
          const LucideIcon = SCALE_ICONS[scale.id];
          return (
            <div
              key={scale.id}
              className="flex items-center gap-2"
              role="progressbar"
              aria-valuenow={val}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={ARIA_LABELS[scale.id]}
            >
              <div
                className="w-10 shrink-0 flex flex-col items-center"
                aria-hidden="true"
              >
                <span
                  className={cn(
                    "text-xs leading-none h-3",
                    hint === "up" && "text-red-500",
                    hint === "down" && "text-green-500"
                  )}
                  title={
                    hint === "up"
                      ? "Tension is rising - bad"
                      : hint === "down"
                        ? "Tension is falling - good"
                        : undefined
                  }
                >
                  {hint === "up" ? "↑" : hint === "down" ? "↓" : "\u00A0"}
                </span>
                <span
                  className={cn(
                    "flex items-center gap-0.5 text-base",
                    warning && "animate-pulse text-red-500"
                  )}
                >
                  {LucideIcon && <LucideIcon className="h-3.5 w-3.5" />}
                  <span>{scale.icon}</span>
                </span>
                <span
                  className="text-[10px] leading-none text-white/70 mt-0.5"
                  title={
                    scale.id === "risk" ? "service reliability" : undefined
                  }
                >
                  {SHORT_LABELS[scale.id]}
                </span>
              </div>
              <div className="flex-1 h-3 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    getBarColor(val)
                  )}
                  style={{ width: `${val}%` }}
                />
              </div>
              <span
                className={cn(
                  "w-7 text-right text-xs font-mono tabular-nums shrink-0",
                  warning ? "text-red-500 font-bold" : "text-white/70"
                )}
              >
                {val}
              </span>
              {warning && (
                <div
                  className="flex items-center gap-1 shrink-0 min-w-0"
                  aria-hidden="true"
                >
                  <TriangleAlert className="h-3.5 w-3.5 text-red-500 animate-pulse shrink-0" />
                  <span className="text-[10px] text-red-500 font-medium leading-none whitespace-nowrap">
                    Danger zone
                  </span>
                </div>
              )}
            </div>
          );
        })}
        {anyWarning && (
          <div className="pt-1 animate-in fade-in slide-in-from-bottom-1 duration-500">
            <p className="text-center text-[11px] text-red-500 font-medium leading-tight">
              Danger zone: one more bad decision could end your shift
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

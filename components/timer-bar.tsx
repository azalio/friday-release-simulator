"use client";

import { useEffect, useRef, useState } from "react";

interface TimerBarProps {
  timeLimit: number;
  isActive: boolean;
  onTimeout: () => void;
  onWarning: () => void;
}

export function TimerBar({
  timeLimit,
  isActive,
  onTimeout,
  onWarning,
}: TimerBarProps) {
  const [progress, setProgress] = useState(1);
  const warnedRef = useRef(false);
  const startRef = useRef<number>(0);
  const frameRef = useRef<number>(0);
  const timedOutRef = useRef(false);
  const activeRef = useRef(false);
  const [timedOut, setTimedOut] = useState(false);

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    activeRef.current = isActive;
    if (!isActive) {
      warnedRef.current = false;
      timedOutRef.current = false;
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      return;
    }

    warnedRef.current = false;
    timedOutRef.current = false;
    startRef.current = performance.now();

    function tick(now: number) {
      if (!activeRef.current) return;
      const elapsed = (now - startRef.current) / 1000;
      const remaining = Math.max(0, 1 - elapsed / timeLimit);

      if (remaining <= 0 && !timedOutRef.current) {
        timedOutRef.current = true;
        setTimedOut(true);
        setProgress(0);
        onTimeout();
        return;
      }

      if (remaining > 0 && remaining <= 3 / timeLimit && !warnedRef.current) {
        warnedRef.current = true;
        onWarning();
      }

      setProgress(remaining);
      frameRef.current = requestAnimationFrame(tick);
    }

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [isActive, timeLimit, onTimeout, onWarning]);

  const barStyle = prefersReducedMotion
    ? {}
    : {
        transition: "width 0.05s linear",
      };

  const widthPercent = Math.max(0, Math.min(100, progress * 100));
  const isLow = progress < 0.3;
  const remainingSeconds = Math.round(progress * timeLimit);

  return (
    <>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={remainingSeconds}
        aria-valuemin={0}
        aria-valuemax={timeLimit}
        aria-label="Time to decide"
      >
        <div
          className={`h-full rounded-full ${
            isLow ? "bg-destructive" : "bg-primary"
          }`}
          style={{
            ...barStyle,
            width: `${widthPercent}%`,
          }}
        />
      </div>
      {timedOut && (
        <div role="status" aria-live="polite" className="sr-only">
          Time is up!
        </div>
      )}
    </>
  );
}

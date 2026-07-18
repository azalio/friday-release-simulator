"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EventCardData } from "@/lib/data";

interface EventCardProps {
  card: EventCardData;
  onSwipe: (direction: "left" | "right") => void;
  onSwipeHint?: (direction: "left" | "right" | null) => void;
}

const SWIPE_THRESHOLD = 0.3;
const MAX_ROTATE = 15;

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return reduced;
}

export function EventCard({ card, onSwipe, onSwipeHint }: EventCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const leftBtnRef = useRef<HTMLButtonElement>(null);
  const rightBtnRef = useRef<HTMLButtonElement>(null);
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [cardWidth, setCardWidth] = useState(0);
  const startX = useRef(0);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    if (cardRef.current) {
      setCardWidth(cardRef.current.offsetWidth);
    }
  }, [card]);

  const handleStart = useCallback((clientX: number) => {
    startX.current = clientX;
    setIsDragging(true);
  }, []);

  const handleMove = useCallback(
    (clientX: number) => {
      const delta = clientX - startX.current;
      setOffsetX(delta);

      const direction = delta > 10 ? "right" : delta < -10 ? "left" : null;
      onSwipeHint?.(direction);
    },
    [onSwipeHint]
  );

  const swipeAway = useCallback(
    (direction: "left" | "right") => {
      onSwipeHint?.(direction);
      const el = cardRef.current;
      if (el) {
        setOffsetX(
          direction === "right" ? el.offsetWidth + 100 : -el.offsetWidth - 100
        );
      } else {
        setOffsetX(direction === "right" ? 9999 : -9999);
      }
      setTimeout(() => onSwipe(direction), 300);
    },
    [onSwipe, onSwipeHint]
  );

  const confirmChoice = useCallback(
    (direction: "left" | "right") => {
      onSwipeHint?.(null);
      onSwipe(direction);
    },
    [onSwipe, onSwipeHint]
  );

  const handleEnd = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);

    const w = cardRef.current?.offsetWidth ?? cardWidth;
    const threshold = w * SWIPE_THRESHOLD;

    if (offsetX > threshold) {
      swipeAway("right");
    } else if (offsetX < -threshold) {
      swipeAway("left");
    } else {
      setOffsetX(0);
      onSwipeHint?.(null);
    }
  }, [isDragging, offsetX, cardWidth, swipeAway, onSwipeHint]);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      handleStart(e.touches[0].clientX);
    },
    [handleStart]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      handleMove(e.touches[0].clientX);
    },
    [handleMove]
  );

  const onTouchEnd = useCallback(() => {
    handleEnd();
  }, [handleEnd]);

  const onMouseStart = useCallback(
    (e: React.MouseEvent) => {
      handleStart(e.clientX);
    },
    [handleStart]
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      handleMove(e.clientX);
    },
    [handleMove]
  );

  const onMouseEnd = useCallback(() => {
    handleEnd();
  }, [handleEnd]);

  const handleLeftEnter = useCallback(() => {
    onSwipeHint?.("left");
  }, [onSwipeHint]);

  const handleRightEnter = useCallback(() => {
    onSwipeHint?.("right");
  }, [onSwipeHint]);

  const handleButtonsLeave = useCallback(() => {
    onSwipeHint?.(null);
  }, [onSwipeHint]);

  const handleLeftFocus = useCallback(() => {
    onSwipeHint?.("left");
  }, [onSwipeHint]);

  const handleRightFocus = useCallback(() => {
    onSwipeHint?.("right");
  }, [onSwipeHint]);

  const handleLeftBlur = useCallback(
    (e: React.FocusEvent<HTMLButtonElement>) => {
      if (
        rightBtnRef.current &&
        !rightBtnRef.current.contains(e.relatedTarget as Node)
      ) {
        onSwipeHint?.(null);
      }
    },
    [onSwipeHint]
  );

  const handleRightBlur = useCallback(
    (e: React.FocusEvent<HTMLButtonElement>) => {
      if (
        leftBtnRef.current &&
        !leftBtnRef.current.contains(e.relatedTarget as Node)
      ) {
        onSwipeHint?.(null);
      }
    },
    [onSwipeHint]
  );

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") confirmChoice("left");
      else if (e.key === "ArrowRight") confirmChoice("right");
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [confirmChoice]);

  const w = cardWidth || 300;
  const rotate = reduced ? 0 : (offsetX / w) * MAX_ROTATE;
  const clampedRotate = Math.max(-MAX_ROTATE, Math.min(MAX_ROTATE, rotate));

  const transform = `translateX(${offsetX}px) rotate(${clampedRotate}deg)`;

  const isPastThreshold = w > 0 && Math.abs(offsetX) > w * SWIPE_THRESHOLD;

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-md mx-auto">
      <div
        ref={cardRef}
        className={cn(
          "w-full select-none rounded-xl border bg-card p-6 shadow-lg touch-none",
          reduced ? "" : "transition-transform duration-300 ease-out",
          isDragging ? "cursor-grabbing" : "cursor-grab"
        )}
        style={{ transform, touchAction: "none" }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onMouseDown={onMouseStart}
        onMouseMove={isDragging ? onMouseMove : undefined}
        onMouseUp={isDragging ? onMouseEnd : undefined}
        onMouseLeave={isDragging ? onMouseEnd : undefined}
      >
        <div className="flex items-center gap-3 mb-4">
          <span className="font-semibold text-sm">{card.character}</span>
        </div>

        <p className="text-sm leading-relaxed text-card-foreground mb-6">
          {card.text}
        </p>

        <div className="flex items-center justify-between gap-2 mt-2">
          <div
            className={cn(
              "text-xs transition-colors",
              isPastThreshold && offsetX > 0
                ? "text-primary font-medium"
                : "text-muted-foreground"
            )}
          >
            ← {card.left.text}
          </div>
          <div
            className={cn(
              "text-xs transition-colors",
              isPastThreshold && offsetX < 0
                ? "text-primary font-medium"
                : "text-muted-foreground"
            )}
          >
            {card.right.text} →
          </div>
        </div>
      </div>

      <div
        className="grid grid-cols-2 gap-2 sm:gap-4 w-full"
        onMouseLeave={handleButtonsLeave}
      >
        <Button
          ref={leftBtnRef}
          variant="outline"
          className="w-full min-w-0 text-xs sm:text-base py-2 sm:py-3 h-auto whitespace-normal"
          onClick={() => confirmChoice("left")}
          onMouseEnter={handleLeftEnter}
          onFocus={handleLeftFocus}
          onBlur={handleLeftBlur}
        >
          ← {card.left.text}
        </Button>
        <Button
          ref={rightBtnRef}
          variant="outline"
          className="w-full min-w-0 text-xs sm:text-base py-2 sm:py-3 h-auto whitespace-normal"
          onClick={() => confirmChoice("right")}
          onMouseEnter={handleRightEnter}
          onFocus={handleRightFocus}
          onBlur={handleRightBlur}
        >
          {card.right.text} →
        </Button>
      </div>
    </div>
  );
}

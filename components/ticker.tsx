"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mulberry32 } from "@/lib/deck";
import { getChapter } from "@/lib/chapters";
import messagesData from "@/lib/chat-messages.json";

interface ChatMessage {
  author: string;
  emoji: string;
  text: string;
  tags: string[];
}

const ALL_MESSAGES: ChatMessage[] = messagesData as ChatMessage[];

function seedFromString(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash << 5) - hash + s.charCodeAt(i);
    hash |= 0;
  }
  return hash >>> 0;
}

interface TickerProps {
  seed: string;
  elapsedMinutes: number;
}

export function Ticker({ seed, elapsedMinutes }: TickerProps) {
  const chapter = useMemo(() => getChapter(elapsedMinutes), [elapsedMinutes]);

  const chapterMessages = useMemo(
    () => ALL_MESSAGES.filter((m) => m.tags.includes(chapter.id)),
    [chapter.id]
  );

  const numericSeed = useMemo(() => seedFromString(seed) ^ 0x5eed, [seed]);

  const rngRef = useRef<() => number>(mulberry32(numericSeed));
  const usedIndicesRef = useRef<Set<number>>(new Set());
  const innerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [message, setMessage] = useState<ChatMessage | null>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    rngRef.current = mulberry32(numericSeed);
    usedIndicesRef.current = new Set();
    if (chapterMessages.length > 0) {
      const idx = Math.floor(rngRef.current() * chapterMessages.length);
      setMessage(chapterMessages[idx]);
      usedIndicesRef.current.add(idx);
    } else {
      setMessage(null);
    }
    setVisible(true);
  }, [numericSeed, chapter.id, chapterMessages]);

  const pickNext = useCallback(() => {
    if (chapterMessages.length === 0) return null;

    const used = usedIndicesRef.current;
    const available = chapterMessages
      .map((_, i) => i)
      .filter((i) => !used.has(i));

    const rng = rngRef.current;
    let idx: number;
    if (available.length === 0) {
      usedIndicesRef.current = new Set();
      idx = Math.floor(rng() * chapterMessages.length);
    } else {
      idx = available[Math.floor(rng() * available.length)];
    }
    usedIndicesRef.current.add(idx);
    return chapterMessages[idx];
  }, [chapterMessages]);

  const pickNextRef = useRef(pickNext);
  useEffect(() => {
    pickNextRef.current = pickNext;
  }, [pickNext]);

  useEffect(() => {
    if (!message) return;

    const rng = rngRef.current;
    const delay = Math.floor(5000 + rng() * 4000);

    const outerId = setTimeout(() => {
      setVisible(false);

      innerTimerRef.current = setTimeout(() => {
        setMessage(pickNextRef.current());
        setVisible(true);
        innerTimerRef.current = null;
      }, 400);
    }, delay);

    return () => {
      clearTimeout(outerId);
      if (innerTimerRef.current !== null) {
        clearTimeout(innerTimerRef.current);
        innerTimerRef.current = null;
      }
    };
  }, [message]);

  if (!message || chapterMessages.length === 0) {
    return <div className="h-8 w-full" />;
  }

  return (
    <div className="flex h-8 w-full max-w-md items-center justify-center overflow-hidden">
      <p
        className={`truncate text-xs text-white/80 transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      >
        {message.emoji} <span className="font-medium">{message.author}</span>:{" "}
        {message.text}
      </p>
    </div>
  );
}

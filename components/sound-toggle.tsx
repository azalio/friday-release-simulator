"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isSoundEnabled, toggleSound } from "@/lib/audio";

function subscribeToSoundToggle(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("sound-toggle", callback);
  return () => window.removeEventListener("sound-toggle", callback);
}

function getSnapshot() {
  return isSoundEnabled();
}

function getServerSnapshot() {
  return false;
}

export function SoundToggle() {
  const enabled = useSyncExternalStore(
    subscribeToSoundToggle,
    getSnapshot,
    getServerSnapshot
  );

  const handleToggle = useCallback(() => {
    toggleSound();
  }, []);

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      className="h-8 w-8"
      title={enabled ? "Turn sound off" : "Turn sound on"}
    >
      {enabled ? (
        <Volume2 className="h-4 w-4" />
      ) : (
        <VolumeX className="h-4 w-4" />
      )}
    </Button>
  );
}

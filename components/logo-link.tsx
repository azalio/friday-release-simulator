"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

export function LogoLink({ appName }: { appName: string }) {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent("confirm-reset-game"));
  };

  return (
    <Link
      href="/"
      onClick={handleClick}
      className="flex items-center gap-2 text-lg font-semibold tracking-tight"
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Sparkles className="h-4 w-4" />
      </div>
      {appName}
    </Link>
  );
}

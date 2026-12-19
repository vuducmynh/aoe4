"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/shared/utils/cn";

interface AoeIconProps {
  src?: string | null;
  alt: string;
  size?: number;
  className?: string;
  rounded?: "sm" | "md" | "lg" | "full";
}

const ROUNDED_CLASS = {
  sm: "rounded-md",
  md: "rounded-lg",
  lg: "rounded-xl",
  full: "rounded-full",
};

export function AoeIcon({
  src,
  alt,
  size = 40,
  className,
  rounded = "lg",
}: AoeIconProps) {
  const [errored, setErrored] = useState(false);

  if (!src || errored) {
    const initials = alt
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");
    return (
      <div
        style={{ width: size, height: size }}
        className={cn(
          "flex shrink-0 items-center justify-center border border-amber-500/30 bg-gradient-to-br from-amber-500/20 to-slate-800/80 font-display text-xs font-bold text-amber-300",
          ROUNDED_CLASS[rounded],
          className
        )}
        aria-label={alt}
      >
        {initials || "IV"}
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={cn(
        "relative shrink-0 overflow-hidden border border-amber-400/25 bg-slate-900/80 shadow-sm",
        ROUNDED_CLASS[rounded],
        className
      )}
    >
      <Image
        src={src}
        alt={alt}
        width={size}
        height={size}
        unoptimized
        onError={() => setErrored(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

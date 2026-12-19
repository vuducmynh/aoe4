"use client";

import Image from "next/image";
import { memo, useState } from "react";
import { cn } from "@/shared/utils/cn";

export interface AoeIconProps {
  src?: string | null;
  alt: string;
  size?: number;
  /** Optional responsive Tailwind size classes (e.g. "size-7 sm:size-10"). Overrides inline pixel size when provided. */
  sizeClassName?: string;
  className?: string;
  rounded?: "sm" | "md" | "lg" | "full";
}

const ROUNDED_CLASS = {
  sm: "rounded-md",
  md: "rounded-lg",
  lg: "rounded-xl",
  full: "rounded-full",
} as const;

/**
 * Renders an official AOE4 PNG icon ONLY when a verified exact image exists.
 * Tracks `erroredSrc` rather than a boolean so switching targets recovers cleanly.
 */
export const AoeIcon = memo(function AoeIcon({
  src,
  alt,
  size = 40,
  sizeClassName,
  className,
  rounded = "lg",
}: AoeIconProps) {
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);

  if (!src || erroredSrc === src) {
    return null;
  }

  return (
    <div
      style={sizeClassName ? undefined : { width: size, height: size }}
      className={cn(
        "relative shrink-0 overflow-hidden border border-amber-400/25 bg-slate-900/80 shadow-sm",
        ROUNDED_CLASS[rounded],
        sizeClassName,
        className
      )}
    >
      <Image
        src={src}
        alt={alt}
        width={size}
        height={size}
        unoptimized
        onError={() => setErroredSrc(src)}
        className="h-full w-full object-cover"
      />
    </div>
  );
});

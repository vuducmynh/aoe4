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

/**
 * Renders an official AOE4 PNG icon ONLY when a verified exact image exists.
 * If no matching image is assigned (or loading fails), returns null rather than
 * showing a misleading placeholder box.
 */
export function AoeIcon({
  src,
  alt,
  size = 40,
  className,
  rounded = "lg",
}: AoeIconProps) {
  const [errored, setErrored] = useState(false);

  if (!src || errored) {
    return null;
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

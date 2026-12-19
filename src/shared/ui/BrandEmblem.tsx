"use client";

import { useId } from "react";
import { cn } from "@/shared/utils/cn";

export interface BrandEmblemProps {
  /** Pixel width & height (defaults to 32 for the top HUD bar). */
  size?: number;
  className?: string;
  /** True when paired with visible brand text ("AOE IV Dojo") so screen readers don't double-announce. */
  decorative?: boolean;
  label?: string;
}

/**
 * Pure-vector SSOT Age of Empires IV Dojo brand emblem (obsidian-navy shield +
 * gold keycap bezel + imperial Roman numeral "IV"). Matches `public/icons/icon.svg`
 * and the PWA PNG icons with zero external font dependencies and high contrast in
 * both Dark and Light themes.
 */
export function BrandEmblem({
  size = 32,
  className,
  decorative = true,
  label = "AOE IV Dojo",
}: BrandEmblemProps) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const glowId = `${uid}-glow`;
  const goldId = `${uid}-gold`;
  const glyphId = `${uid}-glyph`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      width={size}
      height={size}
      aria-hidden={decorative ? "true" : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      className={cn("shrink-0 select-none", className)}
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0b1120" />
          <stop offset="55%" stopColor="#131d36" />
          <stop offset="100%" stopColor="#1d2b4d" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="38%" r="48%">
          <stop offset="0%" stopColor="#324c85" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#0b1120" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbe49c" />
          <stop offset="50%" stopColor="#dba940" />
          <stop offset="100%" stopColor="#9f7219" />
        </linearGradient>
        <linearGradient id={glyphId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff2c2" />
          <stop offset="55%" stopColor="#e8ba4e" />
          <stop offset="100%" stopColor="#c59226" />
        </linearGradient>
      </defs>

      {/* Deep royal obsidian-navy shield base */}
      <rect width="128" height="128" rx="28" fill={`url(#${bgId})`} />
      <rect width="128" height="128" rx="28" fill={`url(#${glowId})`} />

      {/* Outer metallic gold crest border */}
      <rect
        x="9"
        y="9"
        width="110"
        height="110"
        rx="22"
        fill="none"
        stroke={`url(#${goldId})`}
        strokeWidth="5.5"
      />

      {/* Inner tactical keycap bezel */}
      <rect
        x="25"
        y="27"
        width="78"
        height="74"
        rx="14"
        fill="#10192e"
        stroke={`url(#${goldId})`}
        strokeWidth="4"
      />

      {/* Pure-vector imperial Roman numeral "IV" (zero system font fallback) */}
      <path
        d="M35.5 43H51.5V48H47V80H51.5V85H35.5V80H40V48H35.5Z"
        fill={`url(#${glyphId})`}
      />
      <path
        d="M57 43H70.5V48H67.5L74.5 71.5L81.5 48H78.5V43H92V48H89L77.5 85H71.5L60 48H57Z"
        fill={`url(#${glyphId})`}
      />
    </svg>
  );
}

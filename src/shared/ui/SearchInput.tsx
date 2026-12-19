"use client";

import type { InputHTMLAttributes, Ref } from "react";
import { cn } from "@/shared/utils/cn";

export interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> {
  ref?: Ref<HTMLInputElement>;
  value: string;
  onValueChange: (value: string) => void;
  surface?: "surface" | "background";
}

/**
 * Shared compact search input styled with Tailwind v4 semantic tokens and
 * accessible `focus-visible` ring. Uses React 19 direct `ref` prop.
 */
export function SearchInput({
  ref,
  value,
  onValueChange,
  surface = "surface",
  className,
  ...rest
}: SearchInputProps) {
  return (
    <input
      ref={ref}
      type="text"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      className={cn(
        "h-8 w-full rounded-lg border border-border px-3 text-xs text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
        surface === "background" ? "bg-background" : "bg-surface",
        className
      )}
      {...rest}
    />
  );
}

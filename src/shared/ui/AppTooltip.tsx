"use client";

import type { ReactNode } from "react";
import { Tooltip } from "@heroui/react";
import { useHasHover } from "@/features/device/useDeviceProfile";
import { cn } from "@/shared/utils/cn";

export interface AppTooltipProps {
  content: ReactNode;
  children: ReactNode;
  placement?: "top" | "bottom" | "left" | "right";
  delay?: number;
  closeDelay?: number;
  shouldSkipAnimation?: boolean;
  triggerClassName?: string;
  contentClassName?: string;
  disabled?: boolean;
}

export function AppTooltip({
  content,
  children,
  placement = "bottom",
  delay = 140,
  closeDelay = 50,
  shouldSkipAnimation = true,
  triggerClassName = "inline-flex",
  contentClassName,
  disabled = false,
}: AppTooltipProps) {
  const hasHover = useHasHover();

  // Skip mounting tooltip portals entirely on touch-only devices (zero mobile overhead & zero sticky hover).
  if (!hasHover) {
    return <>{children}</>;
  }

  return (
    <Tooltip
      delay={delay}
      closeDelay={closeDelay}
      shouldSkipAnimation={shouldSkipAnimation}
      isDisabled={disabled || !content}
    >
      <Tooltip.Trigger
        className={triggerClassName}
        render={(domProps) => {
          const { role: _role, tabIndex: _tabIndex, ...spanProps } = domProps;
          void _role;
          void _tabIndex;
          return <span {...spanProps} />;
        }}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Content
        placement={placement}
        showArrow
        offset={8}
        className={cn(
          "z-70 max-w-[290px] rounded-xl border border-border bg-overlay px-2.5 py-2 text-left text-xs font-medium text-overlay-foreground shadow-xl sm:max-w-xs",
          contentClassName
        )}
      >
        <Tooltip.Arrow />
        {content}
      </Tooltip.Content>
    </Tooltip>
  );
}

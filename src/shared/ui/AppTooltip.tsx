"use client";

import type { ReactNode } from "react";
import { Tooltip } from "@heroui/react";
import { useHasHover } from "@/features/device/useDeviceProfile";

interface AppTooltipProps {
  content: ReactNode;
  children: ReactNode;
  placement?: "top" | "bottom" | "left" | "right";
}

export function AppTooltip({
  content,
  children,
  placement = "bottom",
}: AppTooltipProps) {
  const hasHover = useHasHover();

  if (!hasHover) {
    return <>{children}</>;
  }

  return (
    <Tooltip delay={220} closeDelay={60}>
      <Tooltip.Trigger
        className="inline-flex"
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
        className="z-70 max-w-xs rounded-lg border border-border bg-overlay px-2.5 py-1.5 text-xs font-medium text-overlay-foreground shadow-xl"
      >
        <Tooltip.Arrow />
        {content}
      </Tooltip.Content>
    </Tooltip>
  );
}

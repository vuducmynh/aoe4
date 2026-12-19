"use client";

import type { ReactNode } from "react";
import { Tooltip } from "@heroui/react";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";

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
  const device = useDeviceProfile();

  if (!device.hasHover) {
    return <>{children}</>;
  }

  return (
    <Tooltip delay={220} closeDelay={60}>
      <Tooltip.Trigger className="inline-flex">{children}</Tooltip.Trigger>
      <Tooltip.Content
        placement={placement}
        showArrow
        offset={8}
        className="z-50 max-w-xs rounded-lg border border-[var(--border)] bg-[var(--overlay)] px-2.5 py-1.5 text-xs font-medium text-[var(--overlay-foreground)] shadow-xl"
      >
        <Tooltip.Arrow />
        {content}
      </Tooltip.Content>
    </Tooltip>
  );
}

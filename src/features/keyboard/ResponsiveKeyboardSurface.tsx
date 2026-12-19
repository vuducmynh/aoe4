"use client";

import type { StickyModifierState } from "@/domains/practice";
import { useDeviceProfile } from "@/features/device/useDeviceProfile";
import {
  InteractiveKeyboard,
  type KeyboardHighlightConfig,
} from "./InteractiveKeyboard";
import { TacticalTouchPad } from "./TacticalTouchPad";

export type ResponsiveKeyboardSurfaceProps = KeyboardHighlightConfig & {
  latchedModifiers?: StickyModifierState;
};

export function ResponsiveKeyboardSurface(
  props: ResponsiveKeyboardSurfaceProps
) {
  const device = useDeviceProfile();

  if (device.keyboardSurface === "tactical-pad") {
    return <TacticalTouchPad {...props} />;
  }

  return (
    <InteractiveKeyboard
      {...props}
      surfaceMode={device.keyboardSurface}
    />
  );
}

"use client";

import { Alert, Button } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowReloadHorizontalIcon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import type { PwaController } from "./usePwaUpdater";

export function PwaUpdateBanner({ pwa }: { pwa: PwaController }) {
  if (!pwa.status.updateAvailable) return null;

  return (
    <div className="mb-4">
      <Alert status="accent" className="border border-amber-400/50 bg-amber-500/10 py-2.5">
        <Alert.Indicator>
          <HugeiconsIcon icon={SparklesIcon} size={18} strokeWidth={1.8} />
        </Alert.Indicator>
        <Alert.Content className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Alert.Title className="text-sm font-semibold text-[var(--foreground)]">
            Có phiên bản mới — cập nhật để nhận thay đổi mới nhất.
          </Alert.Title>
          <Button
            variant="primary"
            size="sm"
            onPress={() => void pwa.applyUpdateNow()}
            className="shrink-0 font-semibold"
          >
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={15} strokeWidth={2} />
            Cập nhật ngay
          </Button>
        </Alert.Content>
      </Alert>
    </div>
  );
}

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
      <Alert status="accent" className="border border-amber-400/50 bg-amber-500/10">
        <Alert.Indicator>
          <HugeiconsIcon icon={SparklesIcon} size={20} strokeWidth={1.8} />
        </Alert.Indicator>
        <Alert.Content className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Alert.Title className="font-semibold text-[var(--foreground)]">
              Đã có phiên bản build mới sẵn sàng!
            </Alert.Title>
            <Alert.Description className="text-xs text-[var(--muted)]">
              Bản hiện tại <code className="font-mono">{pwa.status.currentBuildId}</code>
              {pwa.status.remoteBuildId && (
                <>
                  {" "}→ bản mới <code className="font-mono text-amber-500">{pwa.status.remoteBuildId}</code>
                </>
              )}
              . Cập nhật ngay để nhận phím tắt, dữ liệu và cache mới nhất (dữ liệu luyện tập của bạn vẫn được giữ nguyên trong IndexedDB).
            </Alert.Description>
          </div>
          <Button
            variant="primary"
            size="sm"
            onPress={() => void pwa.applyUpdateNow()}
            className="shrink-0 font-semibold"
          >
            <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={16} strokeWidth={2} />
            Cập nhật ngay
          </Button>
        </Alert.Content>
      </Alert>
    </div>
  );
}

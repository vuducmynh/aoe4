"use client";

import { useMemo, useRef, useState, type DragEvent } from "react";
import { Alert, Button, Card, Chip, Switch } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  ArrowReloadHorizontalIcon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Download01Icon,
  FileUploadIcon,
  RefreshIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  WifiConnected01Icon,
  WifiOff01Icon,
} from "@hugeicons/core-free-icons";
import { COMMANDS_CATALOG, getCommandMeta } from "@/domains/aoe4";
import { diffRkpProfiles } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { BUILD_INFO } from "@/shared/generated/build-info";
import { cn } from "@/shared/utils/cn";

export function ProfileManagerView() {
  const {
    defaultProfile,
    activeProfile,
    isCustomProfile,
    customUploadedAt,
    excludedSet,
    pwa,
    importCustomRkp,
    resetToDefaultValdy,
    toggleExcludeCommand,
    resetExclusionsToDefault,
    clearMastery,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "included" | "excluded">(
    "all"
  );
  const [checkMsg, setCheckMsg] = useState<string | null>(null);

  const profileDiff = useMemo(() => {
    if (!isCustomProfile) return null;
    return diffRkpProfiles(defaultProfile, activeProfile);
  }, [activeProfile, defaultProfile, isCustomProfile]);

  const handleFile = async (file: File) => {
    setUploadMsg(null);
    if (!file.name.toLowerCase().endsWith(".rkp")) {
      setUploadMsg({
        type: "error",
        text: "Vui lòng chọn đúng file cấu hình phím tắt đuôi .rkp từ Age of Empires IV.",
      });
      return;
    }
    try {
      const text = await file.text();
      const parsed = await importCustomRkp(file.name, text);
      setUploadMsg({
        type: "success",
        text: `Đã nạp thành công hồ sơ "${parsed.name}" (${file.name})! Toàn bộ chế độ Học, Luyện Đơn Lẻ và 14 Combo đã tự động đồng bộ theo phím mới và lưu offline.`,
      });
    } catch (err) {
      setUploadMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Không thể đọc file .rkp này. Hãy kiểm tra lại nội dung file.",
      });
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  // List all bound commands from active profile (known catalog + any future-patch commands!)
  const allCommands = useMemo(() => {
    const seen = new Set<string>();
    const rows: Array<{
      command: string;
      group: string;
      meta: ReturnType<typeof getCommandMeta>;
      primary: (typeof activeProfile.commandMap)[string]["primary"];
      included: boolean;
      isKnown: boolean;
    }> = [];

    for (const [cmdId, binding] of Object.entries(activeProfile.commandMap)) {
      if (!binding.primary) continue;
      if (binding.group === "hud_replay" || binding.group === "hud_menu") continue;
      seen.add(cmdId);
      const meta = getCommandMeta(cmdId, binding.group);
      rows.push({
        command: cmdId,
        group: binding.group,
        meta,
        primary: binding.primary,
        included: !excludedSet.has(cmdId),
        isKnown: Boolean(COMMANDS_CATALOG[cmdId]),
      });
    }

    // Sort: included first, then priority, then Vietnamese name
    return rows.sort((a, b) => {
      if (a.included !== b.included) return a.included ? -1 : 1;
      if (a.meta.priority !== b.meta.priority) return a.meta.priority - b.meta.priority;
      return a.meta.nameVi.localeCompare(b.meta.nameVi, "vi");
    });
  }, [activeProfile, excludedSet]);

  const filteredCommands = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCommands.filter((row) => {
      if (filterMode === "included" && !row.included) return false;
      if (filterMode === "excluded" && row.included) return false;
      if (!q) return true;
      return (
        row.meta.nameVi.toLowerCase().includes(q) ||
        row.meta.nameEn.toLowerCase().includes(q) ||
        row.command.toLowerCase().includes(q) ||
        (row.primary?.displayLabel.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allCommands, filterMode, searchQuery]);

  const includedCount = allCommands.filter((r) => r.included).length;

  const handleManualUpdateCheck = async () => {
    setCheckMsg(null);
    const hasNew = await pwa.checkForUpdates();
    setCheckMsg(
      hasNew
        ? "Phát hiện bản build mới! Hãy bấm nút Cập nhật ngay bên dưới."
        : "Bạn đang ở phiên bản mới nhất hiện có."
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <Chip size="sm" color="accent" variant="soft">
            <Chip.Label>Kiến trúc thích nghi · Offline-first</Chip.Label>
          </Chip>
        </div>
        <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
          Quản lý Hồ sơ <code className="font-mono text-amber-500">.rkp</code>, Loại trừ Phím & Phiên bản PWA
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Kéo thả file <code className="font-mono">.rkp</code> mới bất cứ khi nào bạn chỉnh phím trong game — mọi bài học và Combo tự động cập nhật theo mã lệnh gốc mà không làm vỡ hệ thống.
        </p>
      </div>

      {/* Top Row: RKP Uploader + PWA Version Control */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* RKP Profile Import Card */}
        <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
          <Card.Header className="flex flex-row items-center justify-between gap-2 pb-2">
            <div>
              <Card.Title className="flex items-center gap-2 text-base font-bold">
                <HugeiconsIcon icon={FileUploadIcon} size={18} className="text-amber-500" />
                Hồ sơ Phím tắt AOE4 (.rkp)
              </Card.Title>
              <Card.Description className="text-xs text-[var(--muted)]">
                Thư mục game trên Windows thường nằm ở{" "}
                <code className="font-mono text-[11px]">
                  Documents\My Games\Age of Empires IV\keyBindingProfiles\
                </code>
              </Card.Description>
            </div>
            <Chip size="sm" color={isCustomProfile ? "accent" : "success"} variant="soft">
              <Chip.Label>
                {isCustomProfile ? "Hồ sơ tùy chỉnh" : "Mặc định Valdy.rkp"}
              </Chip.Label>
            </Chip>
          </Card.Header>

          <Card.Content className="space-y-4">
            {/* Active Profile Summary */}
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)]/65 p-3 text-xs sm:grid-cols-4">
              <div>
                <div className="text-[var(--muted)]">Tên hồ sơ</div>
                <div className="mt-0.5 font-bold">{activeProfile.name}</div>
              </div>
              <div>
                <div className="text-[var(--muted)]">Tệp nguồn</div>
                <div className="mt-0.5 truncate font-mono font-semibold">
                  {activeProfile.fileName}
                </div>
              </div>
              <div>
                <div className="text-[var(--muted)]">Chế độ phím</div>
                <div className="mt-0.5 font-semibold">
                  {activeProfile.fullyRemappable ? "Tùy chỉnh toàn phần" : "Grid Keys"}
                </div>
              </div>
              <div>
                <div className="text-[var(--muted)]">Lệnh đang luyện</div>
                <div className="mt-0.5 font-mono font-bold text-amber-500">
                  {includedCount} / {allCommands.length}
                </div>
              </div>
            </div>

            {/* Drag and Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer",
                isDragging
                  ? "border-amber-400 bg-amber-500/15"
                  : "border-[var(--border)] bg-[var(--background)]/50 hover:border-amber-400/60 hover:bg-amber-500/[0.04]"
              )}
            >
              <HugeiconsIcon
                icon={FileUploadIcon}
                size={30}
                strokeWidth={1.7}
                className="text-amber-500"
              />
              <div className="text-sm font-semibold">
                Kéo thả file <code className="font-mono text-amber-500">.rkp</code> vào đây hoặc bấm để chọn file
              </div>
              <div className="text-xs text-[var(--muted)]">
                Xử lý 100% offline trên trình duyệt, lưu bền vững trong IndexedDB
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".rkp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                  e.target.value = "";
                }}
              />
            </div>

            {uploadMsg && (
              <Alert status={uploadMsg.type === "success" ? "success" : "danger"}>
                <Alert.Indicator>
                  <HugeiconsIcon
                    icon={
                      uploadMsg.type === "success"
                        ? CheckmarkCircle02Icon
                        : Alert02Icon
                    }
                    size={18}
                  />
                </Alert.Indicator>
                <Alert.Content>
                  <Alert.Description className="text-xs">
                    {uploadMsg.text}
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {isCustomProfile && (
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    void resetToDefaultValdy();
                    setUploadMsg({
                      type: "success",
                      text: "Đã khôi phục về hồ sơ mặc định Valdy.rkp.",
                    });
                  }}
                >
                  <HugeiconsIcon icon={RefreshIcon} size={14} />
                  Khôi phục Valdy.rkp mặc định
                </Button>
              )}
              <a href="/profiles/Valdy.rkp" download="Valdy.rkp">
                <Button size="sm" variant="outline">
                  <HugeiconsIcon icon={Download01Icon} size={14} />
                  Tải Valdy.rkp gốc
                </Button>
              </a>
              <Button
                size="sm"
                variant="danger-soft"
                onPress={() => void clearMastery()}
              >
                <HugeiconsIcon icon={Delete02Icon} size={14} />
                Xóa thống kê luyện tập
              </Button>
            </div>

            {customUploadedAt && (
              <div className="text-[11px] text-[var(--muted)]">
                Đã nạp lúc: {new Date(customUploadedAt).toLocaleString("vi-VN")}
              </div>
            )}

            {/* Diff Table vs Valdy.rkp when custom profile is active */}
            {profileDiff && profileDiff.totalDifferences > 0 && (
              <div className="space-y-2 rounded-xl border border-amber-400/35 bg-amber-500/[0.05] p-3.5">
                <div className="text-xs font-bold text-amber-500">
                  So sánh khác biệt so với Valdy.rkp ({profileDiff.totalDifferences} thay đổi)
                </div>
                <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {[
                    ...profileDiff.changed,
                    ...profileDiff.added,
                    ...profileDiff.removed,
                  ]
                    .slice(0, 30)
                    .map((d) => {
                      const meta = getCommandMeta(d.command, d.group);
                      return (
                        <div
                          key={d.command}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-2.5 py-1.5"
                        >
                          <span className="font-medium">{meta.shortVi}</span>
                          <span className="font-mono text-[11px]">
                            <span className="text-[var(--muted)] line-through">
                              {d.baseCombo}
                            </span>{" "}
                            →{" "}
                            <span className="font-bold text-amber-500">
                              {d.targetCombo}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </Card.Content>
        </Card>

        {/* PWA Offline & Zero-Stale Versioning Control Card */}
        <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)] lg:col-span-5">
          <Card.Header className="pb-2">
            <Card.Title className="flex items-center gap-2 text-base font-bold">
              <HugeiconsIcon icon={SparklesIcon} size={18} className="text-amber-500" />
              Quản lý PWA Offline & Phiên bản Build
            </Card.Title>
            <Card.Description className="text-xs text-[var(--muted)]">
              Mỗi lần build/push bản mới đều tạo mã <code className="font-mono">buildHash</code> riêng biệt, tự động xóa cache cũ và cập nhật sạch sẽ.
            </Card.Description>
          </Card.Header>

          <Card.Content className="space-y-4">
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/65 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Trạng thái mạng</span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-semibold",
                    pwa.isOnline ? "text-emerald-500" : "text-amber-500"
                  )}
                >
                  <HugeiconsIcon
                    icon={pwa.isOnline ? WifiConnected01Icon : WifiOff01Icon}
                    size={14}
                  />
                  {pwa.isOnline ? "Trực tuyến" : "Đang chạy Offline"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Chế độ cài đặt PWA</span>
                <span className="font-semibold">
                  {pwa.status.isStandalone
                    ? "Đã cài đặt (Ứng dụng độc lập)"
                    : "Đang mở trên trình duyệt"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Build ID hiện tại</span>
                <code className="font-mono text-[11px] font-bold text-amber-500">
                  {BUILD_INFO.buildId}
                </code>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Thời điểm build</span>
                <span className="font-mono text-[11px]">
                  {new Date(BUILD_INFO.builtAt).toLocaleString("vi-VN")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Bộ đệm Offline SW</span>
                <span className="font-semibold text-emerald-500">
                  {pwa.status.offlineReady ? "Sẵn sàng 100% Offline" : "Chế độ Dev / Đang đồng bộ"}
                </span>
              </div>
            </div>

            {checkMsg && (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-200">
                {checkMsg}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {pwa.canInstall && (
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  onPress={() => void pwa.installPwa()}
                  className="font-semibold"
                >
                  <HugeiconsIcon icon={Download01Icon} size={15} />
                  Cài ứng dụng PWA chạy Offline lên máy
                </Button>
              )}

              {pwa.status.updateAvailable && (
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  onPress={() => void pwa.applyUpdateNow()}
                  className="font-semibold"
                >
                  <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={15} />
                  Cập nhật lên bản mới ngay ({pwa.status.remoteBuildId})
                </Button>
              )}

              <Button
                variant="secondary"
                size="sm"
                fullWidth
                isDisabled={pwa.isChecking || !pwa.isOnline}
                onPress={() => void handleManualUpdateCheck()}
              >
                <HugeiconsIcon icon={RefreshIcon} size={15} />
                {pwa.isChecking
                  ? "Đang kiểm tra bản mới..."
                  : "Kiểm tra phiên bản build mới"}
              </Button>

              <Button
                variant="outline"
                size="sm"
                fullWidth
                onPress={() => void pwa.forceRebuildCache()}
              >
                <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={15} />
                Xóa sạch Cache cũ & Tải lại bản mới nhất
              </Button>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Command Exclusion Manager */}
      <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)]">
        <Card.Header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Card.Title className="flex items-center gap-2 text-base font-bold">
              <HugeiconsIcon icon={SlidersHorizontalIcon} size={18} className="text-amber-500" />
              Bộ lọc Bật / Loại trừ Phím Tắt ({includedCount} đang bật ·{" "}
              {allCommands.length - includedCount} đang loại trừ)
            </Card.Title>
            <Card.Description className="text-xs text-[var(--muted)]">
              Các phím vô ích như đàm thoại, phát lại, chọn toàn bộ (End), xoay quân nhàn rỗi (,) mặc định đã được loại trừ. Bạn có thể bật/tắt bất kỳ phím nào theo thói quen cá nhân.
            </Card.Description>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => void resetExclusionsToDefault()}
            className="shrink-0"
          >
            <HugeiconsIcon icon={RefreshIcon} size={14} />
            Khôi phục bộ lọc Valdemar
          </Button>
        </Card.Header>

        <Card.Content className="space-y-4">
          {/* Search + Status Filter */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên Tiếng Việt, Tiếng Anh, mã lệnh hoặc phím (vd: Nhà lính, Ctrl+F, Mouse)..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:max-w-md"
            />

            <div className="flex gap-1.5">
              {(
                [
                  { id: "all", label: `Tất cả (${allCommands.length})` },
                  { id: "included", label: `Đang luyện (${includedCount})` },
                  {
                    id: "excluded",
                    label: `Đã loại trừ (${allCommands.length - includedCount})`,
                  },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  size="sm"
                  variant={filterMode === tab.id ? "primary" : "secondary"}
                  onPress={() => setFilterMode(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Commands List */}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {filteredCommands.map((row) => (
              <div
                key={row.command}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors",
                  row.included
                    ? "border-[var(--border)] bg-[var(--background)]/60"
                    : "border-dashed border-[var(--border)]/60 bg-[var(--background)]/25 opacity-65"
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <AoeIcon src={row.meta.icon} alt={row.meta.nameVi} size={34} rounded="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold">
                        {row.meta.shortVi}
                      </span>
                      {!row.isKnown && (
                        <Chip size="sm" color="warning" variant="soft">
                          <Chip.Label className="text-[10px]">Mới từ .rkp</Chip.Label>
                        </Chip>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-[var(--muted)]">
                      {row.meta.nameVi} · <code className="font-mono text-[10px]">{row.command}</code>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <KeycapBadge
                    combo={row.primary}
                    size="sm"
                    tone={row.included ? "accent" : "muted"}
                  />
                  <Switch
                    size="sm"
                    isSelected={row.included}
                    onChange={() => void toggleExcludeCommand(row.command)}
                    aria-label={`Bật hoặc loại trừ ${row.meta.nameVi}`}
                  >
                    <Switch.Content>
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                    </Switch.Content>
                  </Switch>
                </div>
              </div>
            ))}
          </div>
        </Card.Content>
      </Card>
    </div>
  );
}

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
} from "@hugeicons/core-free-icons";
import {
  COMMANDS_CATALOG,
  getCommandMeta,
  getCommandSearchFields,
  isSystemNoiseCommand,
} from "@/domains/aoe4";
import { diffRkpProfiles } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { BUILD_INFO } from "@/shared/generated/build-info";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

const AOE4_PROFILES_WIN_PATH =
  "%USERPROFILE%\\Documents\\My Games\\Age of Empires IV\\keyBindingProfiles";

export function ProfileManagerView() {
  const {
    defaultProfile,
    activeProfile,
    isCustomProfile,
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
  const [copiedPath, setCopiedPath] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "included" | "excluded">("all");
  const [showAdvancedSystem, setShowAdvancedSystem] = useState(false);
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
        text: "Chỉ hỗ trợ tệp cấu hình phím tắt .rkp của Age of Empires IV.",
      });
      return;
    }
    try {
      const text = await file.text();
      const parsed = await importCustomRkp(file.name, text);
      setUploadMsg({
        type: "success",
        text: `Đã áp dụng hồ sơ "${parsed.name}" (${file.name}). Toàn bộ bài học và Combo đã đồng bộ theo phím mới.`,
      });
    } catch (err) {
      setUploadMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Không thể đọc tệp .rkp này.",
      });
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const copyGamePath = async () => {
    try {
      await navigator.clipboard.writeText(AOE4_PROFILES_WIN_PATH);
      setCopiedPath(true);
      window.setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // ignore
    }
  };

  // Automatically filter out engine/camera/replay/system noise unless user explicitly enables Advanced
  const allCommands = useMemo(() => {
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
      const isNoise = isSystemNoiseCommand(cmdId, binding.group);
      if (isNoise && !showAdvancedSystem) continue;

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

    return rows.sort((a, b) => {
      if (a.included !== b.included) return a.included ? -1 : 1;
      if (a.meta.priority !== b.meta.priority) return a.meta.priority - b.meta.priority;
      return a.meta.nameVi.localeCompare(b.meta.nameVi, "vi");
    });
  }, [activeProfile, excludedSet, showAdvancedSystem]);

  const filteredCommands = useMemo(() => {
    const byTab = allCommands.filter((row) => {
      if (filterMode === "included" && !row.included) return false;
      if (filterMode === "excluded" && row.included) return false;
      return true;
    });
    return filterAndSortFuzzy(byTab, searchQuery, (row) =>
      getCommandSearchFields(row.meta, row.primary?.displayLabel)
    );
  }, [allCommands, filterMode, searchQuery]);

  const includedCount = allCommands.filter((r) => r.included).length;

  const handleManualUpdateCheck = async () => {
    setCheckMsg(null);
    const hasNew = await pwa.checkForUpdates();
    setCheckMsg(
      hasNew
        ? "Đã có bản mới — bấm Cập nhật ngay."
        : "Đang ở phiên bản mới nhất."
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* RKP Profile Card */}
        <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
          <Card.Header className="flex flex-row items-center justify-between gap-2 pb-2">
            <Card.Title className="flex items-center gap-2 text-base font-bold">
              <HugeiconsIcon icon={FileUploadIcon} size={18} className="text-amber-500" />
              Hồ sơ phím tắt (.rkp)
            </Card.Title>
            <Chip size="sm" color={isCustomProfile ? "accent" : "success"} variant="soft">
              <Chip.Label>
                {activeProfile.name} ({activeProfile.fileName})
              </Chip.Label>
            </Chip>
          </Card.Header>

          <Card.Content className="space-y-3.5">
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
                "flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-5 text-center transition-all cursor-pointer",
                isDragging
                  ? "border-amber-400 bg-amber-500/15"
                  : "border-[var(--border)] bg-[var(--background)]/50 hover:border-amber-400/60"
              )}
            >
              <HugeiconsIcon icon={FileUploadIcon} size={26} className="text-amber-500" />
              <div className="text-sm font-semibold">
                Kéo thả hoặc chọn tệp <code className="font-mono text-amber-500">.rkp</code> mới từ game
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
                    size={16}
                  />
                </Alert.Indicator>
                <Alert.Content>
                  <Alert.Description className="text-xs">
                    {uploadMsg.text}
                  </Alert.Description>
                </Alert.Content>
              </Alert>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onPress={() => void copyGamePath()}>
                {copiedPath ? "Đã chép đường dẫn!" : "Chép đường dẫn thư mục .rkp"}
              </Button>
              {isCustomProfile && (
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    void resetToDefaultValdy();
                    setUploadMsg({
                      type: "success",
                      text: "Đã khôi phục về Valdy.rkp mặc định.",
                    });
                  }}
                >
                  <HugeiconsIcon icon={RefreshIcon} size={14} />
                  Khôi phục Valdy.rkp
                </Button>
              )}
              <a href="/profiles/Valdy.rkp" download="Valdy.rkp">
                <Button size="sm" variant="outline">
                  <HugeiconsIcon icon={Download01Icon} size={14} />
                  Tải Valdy.rkp
                </Button>
              </a>
              <Button
                size="sm"
                variant="danger-soft"
                onPress={() => void clearMastery()}
              >
                <HugeiconsIcon icon={Delete02Icon} size={14} />
                Xóa thống kê
              </Button>
            </div>

            {profileDiff && profileDiff.totalDifferences > 0 && (
              <div className="space-y-1.5 rounded-xl border border-amber-400/35 bg-amber-500/[0.05] p-3">
                <div className="text-xs font-bold text-amber-500">
                  Khác biệt so với Valdy.rkp ({profileDiff.totalDifferences})
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1 text-xs">
                  {[...profileDiff.changed, ...profileDiff.added, ...profileDiff.removed]
                    .filter((d) => !isSystemNoiseCommand(d.command, d.group))
                    .slice(0, 25)
                    .map((d) => {
                      const meta = getCommandMeta(d.command, d.group);
                      return (
                        <div
                          key={d.command}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-2.5 py-1"
                        >
                          <span className="font-medium">{meta.shortVi}</span>
                          <span className="font-mono text-[11px]">
                            <span className="text-[var(--muted)] line-through">
                              {d.baseCombo}
                            </span>{" "}
                            → <span className="font-bold text-amber-500">{d.targetCombo}</span>
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </Card.Content>
        </Card>

        {/* Streamlined Offline & Version Card */}
        <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)] lg:col-span-5">
          <Card.Header className="pb-2">
            <Card.Title className="flex items-center gap-2 text-base font-bold">
              <HugeiconsIcon icon={SparklesIcon} size={18} className="text-amber-500" />
              Ứng dụng Offline & Cập nhật
            </Card.Title>
          </Card.Header>

          <Card.Content className="space-y-3.5">
            <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/65 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Chạy Offline</span>
                <span className="font-semibold text-emerald-500">
                  {pwa.status.offlineReady ? "Sẵn sàng" : "Đang đồng bộ"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Phiên bản</span>
                <span className="font-mono font-semibold text-amber-500">
                  v{BUILD_INFO.version} ({BUILD_INFO.buildHash})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--muted)]">Cài trên máy</span>
                <span className="font-semibold">
                  {pwa.status.isStandalone ? "Đã cài đặt" : "Đang mở trình duyệt"}
                </span>
              </div>
            </div>

            {checkMsg && (
              <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-600 dark:text-amber-200">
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
                  Cài ứng dụng chạy Offline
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
                  Cập nhật bản mới ngay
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
                {pwa.isChecking ? "Đang kiểm tra..." : "Kiểm tra bản mới"}
              </Button>

              <Button
                variant="ghost"
                size="sm"
                fullWidth
                onPress={() => void pwa.forceRebuildCache()}
              >
                Làm mới toàn bộ bộ nhớ đệm
              </Button>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Clean Gameplay Hotkey Filter (System noise auto-hidden!) */}
      <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)]">
        <Card.Header className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <Card.Title className="flex items-center gap-2 text-base font-bold">
            <HugeiconsIcon icon={SlidersHorizontalIcon} size={18} className="text-amber-500" />
            Chọn phím đưa vào bài luyện ({includedCount}/{allCommands.length})
          </Card.Title>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => void resetExclusionsToDefault()}
          >
            <HugeiconsIcon icon={RefreshIcon} size={14} />
            Khôi phục mặc định Valdemar
          </Button>
        </Card.Header>

        <Card.Content className="space-y-3.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm phím (VN không dấu / EN: nha linh, tc, delhi, mouse, ctrl+f...)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3.5 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:max-w-md"
            />

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: `Tất cả (${allCommands.length})` },
                  { id: "included", label: `Đang luyện (${includedCount})` },
                  {
                    id: "excluded",
                    label: `Đang tắt (${allCommands.length - includedCount})`,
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

          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {filteredCommands.map((row) => (
              <div
                key={row.command}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition-colors",
                  row.included
                    ? "border-[var(--border)] bg-[var(--background)]/65"
                    : "border-dashed border-[var(--border)]/60 bg-[var(--background)]/25 opacity-60"
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <AoeIcon src={row.meta.icon} alt={row.meta.nameVi} size={32} rounded="md" />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">
                      {row.meta.shortVi}
                    </div>
                    <div className="truncate text-[11px] text-[var(--muted)]">
                      {row.meta.nameVi}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <KeycapBadge
                    combo={row.primary}
                    size="sm"
                    tone={row.included ? "accent" : "muted"}
                  />
                  <Switch
                    size="sm"
                    isSelected={row.included}
                    onChange={() => void toggleExcludeCommand(row.command)}
                    aria-label={row.meta.nameVi}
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

          {/* Quiet Advanced Toggle for Power Users */}
          <div className="flex justify-end border-t border-[var(--border)]/60 pt-3">
            <Switch
              size="sm"
              isSelected={showAdvancedSystem}
              onChange={(val) => setShowAdvancedSystem(val)}
            >
              <Switch.Content className="flex items-center gap-2 text-xs text-[var(--muted)]">
                <Switch.Control>
                  <Switch.Thumb />
                </Switch.Control>
                <span>Hiện thêm lệnh hệ thống / camera / nhóm phụ từ file .rkp</span>
              </Switch.Content>
            </Switch>
          </div>
        </Card.Content>
      </Card>
    </div>
  );
}

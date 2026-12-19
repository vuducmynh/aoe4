"use client";

import { useMemo, useRef, useState, type DragEvent } from "react";
import { Alert, Button, Switch } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Download01Icon,
  FileUploadIcon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";
import {
  getCommandMeta,
  getCommandSearchFields,
  isSystemNoiseCommand,
} from "@/domains/aoe4";
import { diffRkpProfiles } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

const AOE4_PROFILES_WIN_PATH =
  "%USERPROFILE%\\Documents\\My Games\\Age of Empires IV\\keyBindingProfiles";

export function ProfileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    defaultProfile,
    activeProfile,
    isCustomProfile,
    excludedSet,
    importCustomRkp,
    resetToDefaultValdy,
    toggleExcludeCommand,
    resetExclusionsToDefault,
    clearMastery,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<"keys" | "rkp">("keys");
  const [isDragging, setIsDragging] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "included" | "excluded">("all");
  const [showSystem, setShowSystem] = useState(false);

  const profileDiff = useMemo(() => {
    if (!isCustomProfile) return null;
    return diffRkpProfiles(defaultProfile, activeProfile);
  }, [activeProfile, defaultProfile, isCustomProfile]);

  const allCommands = useMemo(() => {
    const rows: Array<{
      command: string;
      group: string;
      meta: ReturnType<typeof getCommandMeta>;
      primary: (typeof activeProfile.commandMap)[string]["primary"];
      included: boolean;
    }> = [];

    for (const [cmdId, binding] of Object.entries(activeProfile.commandMap)) {
      if (!binding.primary) continue;
      if (isSystemNoiseCommand(cmdId, binding.group) && !showSystem) continue;
      rows.push({
        command: cmdId,
        group: binding.group,
        meta: getCommandMeta(cmdId, binding.group),
        primary: binding.primary,
        included: !excludedSet.has(cmdId),
      });
    }

    return rows.sort((a, b) => {
      if (a.included !== b.included) return a.included ? -1 : 1;
      if (a.meta.priority !== b.meta.priority) return a.meta.priority - b.meta.priority;
      return a.meta.nameVi.localeCompare(b.meta.nameVi, "vi");
    });
  }, [activeProfile, excludedSet, showSystem]);

  const filteredCommands = useMemo(() => {
    const byTab = allCommands.filter((r) => {
      if (filterMode === "included" && !r.included) return false;
      if (filterMode === "excluded" && r.included) return false;
      return true;
    });
    return filterAndSortFuzzy(byTab, searchQuery, (r) =>
      getCommandSearchFields(r.meta, r.primary?.displayLabel)
    );
  }, [allCommands, filterMode, searchQuery]);

  const includedCount = allCommands.filter((r) => r.included).length;

  const handleFile = async (file: File) => {
    setUploadMsg(null);
    if (!file.name.toLowerCase().endsWith(".rkp")) {
      setUploadMsg({ type: "error", text: "Chỉ hỗ trợ tệp đuôi .rkp của AOE4." });
      return;
    }
    try {
      const text = await file.text();
      const parsed = await importCustomRkp(file.name, text);
      setUploadMsg({
        type: "success",
        text: `Đã nạp "${parsed.name}" — mọi phím và combo đã tự đồng bộ.`,
      });
    } catch (err) {
      setUploadMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Không thể đọc tệp .rkp.",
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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label="Hồ sơ phím tắt"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold">{activeProfile.name}</span>
            <span className="rounded-md bg-[var(--surface-secondary)] px-2 py-0.5 font-mono text-[11px] text-[var(--muted)]">
              {activeProfile.fileName}
            </span>
          </div>
          <Button size="sm" variant="ghost" isIconOnly onPress={onClose} aria-label="Đóng">
            <HugeiconsIcon icon={CancelCircleIcon} size={18} />
          </Button>
        </div>

        {/* Clean 2-Tab Switcher */}
        <div className="flex items-center gap-1 border-b border-[var(--border)] px-4 py-2">
          <button
            type="button"
            onClick={() => setTab("keys")}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              tab === "keys"
                ? "bg-amber-500 text-slate-950"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)]"
            )}
          >
            Phím luyện ({includedCount}/{allCommands.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("rkp")}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              tab === "rkp"
                ? "bg-amber-500 text-slate-950"
                : "text-[var(--muted)] hover:bg-[var(--surface-secondary)]"
            )}
          >
            Đổi file .rkp
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === "keys" ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm phím (nha linh, tc, delhi, mouse...)"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none"
                />
                <AppTooltip content="Khôi phục bộ phím mặc định của Valdemar">
                  <Button
                    size="sm"
                    variant="secondary"
                    isIconOnly
                    onPress={() => void resetExclusionsToDefault()}
                    aria-label="Khôi phục mặc định"
                  >
                    <HugeiconsIcon icon={RefreshIcon} size={15} />
                  </Button>
                </AppTooltip>
              </div>

              <div className="flex gap-1.5">
                {(
                  [
                    { id: "all", label: `Tất cả (${allCommands.length})` },
                    { id: "included", label: `Đang bật (${includedCount})` },
                    { id: "excluded", label: `Đang tắt (${allCommands.length - includedCount})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilterMode(t.id)}
                    className={cn(
                      "shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer",
                      filterMode === t.id
                        ? "bg-[var(--surface-tertiary)] text-[var(--foreground)]"
                        : "text-[var(--muted)] hover:text-[var(--foreground)]"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                {filteredCommands.map((row) => (
                  <div
                    key={row.command}
                    className={cn(
                      "flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-colors",
                      row.included
                        ? "border-[var(--border)] bg-[var(--background)]/65"
                        : "border-dashed border-[var(--border)]/60 bg-[var(--background)]/25 opacity-60"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AoeIcon src={row.meta.icon} alt={row.meta.nameVi} size={28} rounded="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{row.meta.shortVi}</div>
                        <div className="truncate text-[10px] text-[var(--muted)]">
                          {row.meta.nameVi}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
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

              <div className="pt-2">
                <Switch size="sm" isSelected={showSystem} onChange={setShowSystem}>
                  <Switch.Content className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    <span>Hiện thêm phím hệ thống từ .rkp</span>
                  </Switch.Content>
                </Switch>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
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
                  "flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer",
                  isDragging
                    ? "border-amber-400 bg-amber-500/15"
                    : "border-[var(--border)] bg-[var(--background)]/50 hover:border-amber-400/60"
                )}
              >
                <HugeiconsIcon icon={FileUploadIcon} size={28} className="text-amber-500" />
                <div className="text-sm font-semibold">
                  Kéo thả hoặc chọn file <code className="font-mono text-amber-500">.rkp</code>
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

              <div className="flex flex-wrap gap-2">
                <AppTooltip content="Dán vào thanh địa chỉ Windows Explorer để mở thư mục chứa file .rkp của AOE4">
                  <Button size="sm" variant="secondary" onPress={() => void copyGamePath()}>
                    {copiedPath ? "Đã chép!" : "Chép đường dẫn thư mục game"}
                  </Button>
                </AppTooltip>

                <a href="/profiles/Valdy.rkp" download="Valdy.rkp">
                  <Button size="sm" variant="outline">
                    <HugeiconsIcon icon={Download01Icon} size={14} />
                    Tải Valdy.rkp
                  </Button>
                </a>

                {isCustomProfile && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => {
                      void resetToDefaultValdy();
                      setUploadMsg({ type: "success", text: "Đã về Valdy.rkp mặc định." });
                    }}
                  >
                    <HugeiconsIcon icon={RefreshIcon} size={14} />
                    Về mặc định
                  </Button>
                )}

                <AppTooltip content="Đặt lại toàn bộ lịch sử đúng/sai và kỷ lục phản xạ">
                  <Button
                    size="sm"
                    variant="danger-soft"
                    onPress={() => void clearMastery()}
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                    Xóa thống kê
                  </Button>
                </AppTooltip>
              </div>

              {profileDiff && profileDiff.totalDifferences > 0 && (
                <div className="space-y-1.5 rounded-xl border border-amber-400/35 bg-amber-500/[0.05] p-3">
                  <div className="text-xs font-bold text-amber-500">
                    Khác với Valdy.rkp ({profileDiff.totalDifferences})
                  </div>
                  <div className="max-h-52 space-y-1 overflow-y-auto text-xs">
                    {[...profileDiff.changed, ...profileDiff.added, ...profileDiff.removed]
                      .filter((d) => !isSystemNoiseCommand(d.command, d.group))
                      .slice(0, 30)
                      .map((d) => (
                        <div
                          key={d.command}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-2.5 py-1.5"
                        >
                          <span className="truncate font-medium">
                            {getCommandMeta(d.command, d.group).shortVi}
                          </span>
                          <span className="shrink-0 font-mono text-[11px]">
                            <span className="text-[var(--muted)] line-through">
                              {d.baseCombo}
                            </span>{" "}
                            → <span className="font-bold text-amber-500">{d.targetCombo}</span>
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

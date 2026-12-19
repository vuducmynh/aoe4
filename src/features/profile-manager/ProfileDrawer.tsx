"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Alert, Button, Switch } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Alert02Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  Delete02Icon,
  Download01Icon,
  FileUploadIcon,
  KeyboardIcon,
  RefreshIcon,
} from "@hugeicons/core-free-icons";
import {
  getCommandMeta,
  getCommandSearchFields,
  isSystemNoiseCommand,
} from "@/domains/aoe4";
import { diffRkpProfiles, type ProfileCompatibilityMode } from "@/domains/rkp";
import {
  useMasteryActions,
  usePreferences,
  useProfile,
  type SavedProfileSummary,
} from "@/features/app-shell/AppProvider";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { AppTooltip } from "@/shared/ui/AppTooltip";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { SearchInput } from "@/shared/ui/SearchInput";
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

const AOE4_PROFILES_WIN_PATH =
  "%USERPROFILE%\\Documents\\My Games\\Age of Empires IV\\keyBindingProfiles";
const MAX_RKP_FILE_BYTES = 5 * 1024 * 1024;

const MODE_SHORT_LABEL: Record<ProfileCompatibilityMode, string> = {
  "grid-modern": "Grid",
  "grid-classic": "Classic",
  "fully-remappable": "Remappable",
};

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
    activeProfileId,
    isCustomProfile,
    customProfiles,
    savedProfiles,
    compatibilityReport,
    excludedSet,
    importCustomRkp,
    switchProfile,
    deleteCustomProfile,
    getProfileDownloadInfo,
    toggleExcludeCommand,
    resetExclusionsToDefault,
  } = useProfile();
  const { clearMastery } = useMasteryActions();
  const { preferences, updatePreferences } = usePreferences();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const [tab, setTab] = useState<"keys" | "rkp">("keys");
  const [isDragging, setIsDragging] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [confirmClearMastery, setConfirmClearMastery] = useState(false);
  const [showDiffList, setShowDiffList] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "included" | "excluded">("all");
  const [showSystem, setShowSystem] = useState(false);

  // Body scroll lock while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
      if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
    };
  }, []);

  const profileDiff = useMemo(() => {
    if (!isCustomProfile) return null;
    return diffRkpProfiles(defaultProfile, activeProfile);
  }, [activeProfile, defaultProfile, isCustomProfile]);

  const visibleDiffItems = useMemo(() => {
    if (!profileDiff) return [];
    return [...profileDiff.changed, ...profileDiff.added, ...profileDiff.removed].filter(
      (d) => !isSystemNoiseCommand(d.command, d.group)
    );
  }, [profileDiff]);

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

  const includedCount = useMemo(
    () => allCommands.filter((r) => r.included).length,
    [allCommands]
  );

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

  const handleClose = () => {
    if (confirmTimerRef.current) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    setConfirmClearMastery(false);
    onClose();
  };

  const handleFile = async (file: File) => {
    setUploadMsg(null);
    if (!file.name.toLowerCase().endsWith(".rkp")) {
      setUploadMsg({ type: "error", text: "Chỉ hỗ trợ tệp đuôi .rkp của AOE4." });
      return;
    }
    if (file.size > MAX_RKP_FILE_BYTES) {
      setUploadMsg({
        type: "error",
        text: "Tệp .rkp vượt quá giới hạn 5 MB.",
      });
      return;
    }
    const replacingExisting = customProfiles.some(
      (p) => p.fileName.toLowerCase() === file.name.trim().toLowerCase()
    );
    try {
      const text = await file.text();
      const parsed = await importCustomRkp(file.name, text);
      setShowDiffList(false);
      setUploadMsg({
        type: "success",
        text: replacingExisting
          ? `Đã cập nhật "${parsed.name}" (${file.name}).`
          : `Đã thêm "${parsed.name}" (${file.name}).`,
      });
    } catch (err) {
      setUploadMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Không thể đọc tệp .rkp.",
      });
    }
  };

  const handleSwitchProfile = async (item: SavedProfileSummary) => {
    if (item.id === activeProfileId) return;
    setUploadMsg(null);
    setShowDiffList(false);
    const ok = await switchProfile(item.id);
    if (!ok) {
      setUploadMsg({
        type: "error",
        text: `Hồ sơ "${item.name}" bị lỗi — đã chuyển về Valdy.rkp.`,
      });
    }
  };

  const handleExportProfile = (profileId: string) => {
    const info = getProfileDownloadInfo(profileId);
    if (!info) return;
    if (info.href) {
      const a = document.createElement("a");
      a.href = info.href;
      a.download = info.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    if (info.rawContent !== undefined) {
      const blob = new Blob([info.rawContent], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = info.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const handleDeleteProfile = async (item: SavedProfileSummary) => {
    if (item.isDefault) return;
    setUploadMsg(null);
    const wasActive = item.id === activeProfileId;
    await deleteCustomProfile(item.id);
    setUploadMsg({
      type: "success",
      text: wasActive
        ? `Đã xóa "${item.name}" và chuyển về Valdy.`
        : `Đã xóa hồ sơ "${item.name}".`,
    });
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
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedPath(false);
      }, 1800);
    } catch {
      // ignore clipboard permission errors
    }
  };

  const handleClearMasteryPress = () => {
    if (!confirmClearMastery) {
      setConfirmClearMastery(true);
      if (confirmTimerRef.current) window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = window.setTimeout(() => {
        confirmTimerRef.current = null;
        setConfirmClearMastery(false);
      }, 4000);
      return;
    }
    if (confirmTimerRef.current) {
      window.clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = null;
    }
    setConfirmClearMastery(false);
    void clearMastery().then(() => {
      setUploadMsg({
        type: "success",
        text: "Đã đặt lại thống kê luyện tập và kỷ lục phản xạ.",
      });
    });
  };

  if (!open) return null;

  const hasCompatibilityWarnings =
    compatibilityReport.missingCoreCommands.length > 0 ||
    compatibilityReport.unknownKeyTokens.length > 0 ||
    compatibilityReport.conflictGroups.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm"
      onClick={handleClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Hồ sơ phím tắt"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col border-l border-border bg-surface shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-bold">{activeProfile.name}</span>
            <span className="hidden max-w-[140px] shrink-0 truncate rounded-md bg-surface-secondary px-2 py-0.5 font-mono text-[11px] text-muted sm:inline-block">
              {activeProfile.fileName}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <AppTooltip content="Xem các phím còn trống trong hồ sơ hiện tại">
              <Link
                href="/inspect?mode=free"
                onClick={handleClose}
                className="touch-key inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-background/75 px-2 text-[11px] font-semibold text-muted transition-colors hover:border-emerald-400/60 hover:bg-emerald-500/10 hover:text-emerald-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:hover:text-emerald-300"
              >
                <HugeiconsIcon icon={KeyboardIcon} size={13} strokeWidth={2} />
                <span>Phím trống</span>
              </Link>
            </AppTooltip>
            <Button size="sm" variant="ghost" isIconOnly onPress={handleClose} aria-label="Đóng">
              <HugeiconsIcon icon={CancelCircleIcon} size={18} />
            </Button>
          </div>
        </div>

        {/* Clean 2-Tab Switcher */}
        <div className="flex items-center gap-1 border-b border-border px-4 py-2">
          <button
            type="button"
            onClick={() => {
              setTab("keys");
              setConfirmClearMastery(false);
            }}
            className={cn(
              "touch-key shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              tab === "keys"
                ? "bg-amber-500 text-slate-950"
                : "text-muted hover:bg-surface-secondary"
            )}
          >
            Phím luyện ({includedCount}/{allCommands.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("rkp")}
            className={cn(
              "touch-key shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              tab === "rkp"
                ? "bg-amber-500 text-slate-950"
                : "text-muted hover:bg-surface-secondary"
            )}
          >
            Hồ sơ (.rkp)
          </button>
        </div>

        {/* Body */}
        {tab === "keys" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Pinned Non-Scrolling Top Controls */}
            <div className="shrink-0 space-y-2.5 border-b border-border bg-surface px-4 py-3">
              <div className="flex items-center gap-2">
                <SearchInput
                  surface="background"
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                  placeholder="Tìm phím (nha linh, tc, delhi, mouse...)"
                  aria-label="Tìm phím luyện"
                />
                <AppTooltip
                  content={
                    isCustomProfile
                      ? "Khôi phục danh sách phím mặc định cho hồ sơ này"
                      : "Khôi phục bộ phím mặc định của Valdemar"
                  }
                >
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

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(
                    [
                      { id: "all", label: `Tất cả (${allCommands.length})` },
                      { id: "included", label: `Đang bật (${includedCount})` },
                      {
                        id: "excluded",
                        label: `Đang tắt (${allCommands.length - includedCount})`,
                      },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFilterMode(t.id)}
                      className={cn(
                        "touch-key shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                        filterMode === t.id
                          ? "bg-surface-tertiary text-foreground"
                          : "text-muted hover:text-foreground"
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {showSystem && (
                  <span className="inline-flex shrink-0 items-center rounded-md border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    Hệ thống: Bật
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border/75 bg-background/60 px-2.5 py-1.5">
                <Switch size="sm" isSelected={showSystem} onChange={setShowSystem}>
                  <Switch.Content className="flex items-center gap-2 text-[11px] font-medium text-foreground">
                    <Switch.Control>
                      <Switch.Thumb />
                    </Switch.Control>
                    <span>Hiện thêm phím hệ thống (.rkp)</span>
                  </Switch.Content>
                </Switch>
              </div>
            </div>

            {/* Scrolling Command List */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {filteredCommands.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted">
                  Không tìm thấy phím phù hợp.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredCommands.map((row) => (
                    <div
                      key={row.command}
                      className={cn(
                        "flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-colors",
                        row.included
                          ? "border-border bg-background/65"
                          : "border-dashed border-border/60 bg-background/25 opacity-60"
                      )}
                    >
                      <AppTooltip
                        placement="left"
                        delay={160}
                        shouldSkipAnimation
                        triggerClassName="flex min-w-0 flex-1"
                        content={
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold leading-snug text-overlay-foreground">
                                {row.meta.nameVi}
                              </span>
                              <KeycapBadge
                                combo={row.primary}
                                size="sm"
                                tone="accent"
                                className="shrink-0"
                              />
                            </div>
                            <div className="text-[11px] font-normal text-muted">
                              {row.meta.nameEn}
                            </div>
                            {row.meta.valdemarNoteVi && (
                              <p className="border-t border-border/60 pt-1 text-[11px] font-normal leading-snug text-muted">
                                {row.meta.valdemarNoteVi}
                              </p>
                            )}
                          </div>
                        }
                      >
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <AoeIcon
                            src={row.meta.icon}
                            alt={row.meta.nameVi}
                            size={28}
                            rounded="sm"
                            className="mt-0.5"
                          />
                          <div className="min-w-0">
                            <div className="line-clamp-2 text-xs font-bold leading-snug">
                              {row.meta.shortVi}
                            </div>
                            <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted">
                              {row.meta.nameVi}
                            </div>
                          </div>
                        </div>
                      </AppTooltip>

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
              )}
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <div className="space-y-3.5">
              {/* Saved Profiles List (Valdy pinned first, never deletable) */}
              <div className="space-y-1.5">
                {savedProfiles.map((item) => {
                  const isActive = item.id === activeProfileId;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors",
                        isActive
                          ? "border-amber-400/75 bg-amber-500/10"
                          : "border-border bg-background/60 hover:border-amber-400/45"
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => void handleSwitchProfile(item)}
                        aria-current={isActive ? "true" : undefined}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                            isActive
                              ? "text-amber-500"
                              : "border border-border bg-surface text-transparent"
                          )}
                        >
                          {isActive && (
                            <HugeiconsIcon
                              icon={CheckmarkCircle02Icon}
                              size={18}
                              strokeWidth={2.2}
                            />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-foreground">
                              {item.name}
                            </span>
                            {item.isDefault ? (
                              <span className="shrink-0 rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted">
                                Mặc định
                              </span>
                            ) : item.mode !== "grid-modern" ? (
                              <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                                {MODE_SHORT_LABEL[item.mode]}
                              </span>
                            ) : null}
                          </div>
                          <div className="truncate font-mono text-[10px] text-muted">
                            {item.fileName}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {item.isDefault ? (
                          <AppTooltip content="Tải Valdy.rkp gốc">
                            <a
                              href="/profiles/Valdy.rkp"
                              download="Valdy.rkp"
                              aria-label="Tải Valdy.rkp"
                              className="touch-key inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:border-amber-400/60 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                            >
                              <HugeiconsIcon icon={Download01Icon} size={14} />
                            </a>
                          </AppTooltip>
                        ) : (
                          <>
                            <AppTooltip content={`Xuất ${item.fileName}`}>
                              <button
                                type="button"
                                onClick={() => handleExportProfile(item.id)}
                                aria-label={`Xuất ${item.fileName}`}
                                className="touch-key inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:border-amber-400/60 hover:text-foreground cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                <HugeiconsIcon icon={Download01Icon} size={14} />
                              </button>
                            </AppTooltip>
                            <AppTooltip content={`Xóa ${item.name}`}>
                              <button
                                type="button"
                                onClick={() => void handleDeleteProfile(item)}
                                aria-label={`Xóa hồ sơ ${item.name}`}
                                className="touch-key inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:border-rose-400/60 hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                <HugeiconsIcon icon={Delete02Icon} size={14} />
                              </button>
                            </AppTooltip>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add .rkp Dropzone */}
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
                  "flex items-center justify-center gap-2.5 rounded-xl border-2 border-dashed px-4 py-3.5 text-center transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  isDragging
                    ? "border-amber-400 bg-amber-500/15"
                    : "border-border bg-background/50 hover:border-amber-400/60"
                )}
              >
                <HugeiconsIcon
                  icon={FileUploadIcon}
                  size={20}
                  className="shrink-0 text-amber-500"
                />
                <div className="text-xs font-semibold">
                  Thêm file <code className="font-mono text-amber-500">.rkp</code>
                  <span className="ml-1.5 font-normal text-muted">
                    (kéo thả hoặc chọn)
                  </span>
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

              {/* Compact Compatibility & Diff Card (custom profile only) */}
              {isCustomProfile && (
                <div className="space-y-2 rounded-xl border border-border bg-background/60 p-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-foreground">
                      {MODE_SHORT_LABEL[compatibilityReport.mode]}
                    </span>
                    <span className="rounded-md bg-surface-secondary px-2 py-0.5 font-mono text-foreground">
                      {compatibilityReport.totalBoundCommands} phím đã gán
                    </span>
                    <span
                      className={cn(
                        "rounded-md px-2 py-0.5 font-mono",
                        compatibilityReport.unboundComboCount === 0
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      )}
                    >
                      {compatibilityReport.playableComboCount}/
                      {compatibilityReport.totalComboCount} combo
                    </span>
                  </div>

                  {hasCompatibilityWarnings && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                      {compatibilityReport.missingCoreCommands.length > 0 && (
                        <AppTooltip
                          content={compatibilityReport.missingCoreCommands
                            .slice(0, 8)
                            .map((cmd) => getCommandMeta(cmd).shortVi)
                            .join(" · ")}
                        >
                          <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/10 px-2 py-0.5 text-rose-600 dark:text-rose-300">
                            <HugeiconsIcon icon={Alert02Icon} size={12} />
                            {compatibilityReport.missingCoreCommands.length} phím cốt lõi chưa gán
                          </span>
                        </AppTooltip>
                      )}
                      {compatibilityReport.unknownKeyTokens.length > 0 && (
                        <AppTooltip
                          content={compatibilityReport.unknownKeyTokens.join(", ")}
                        >
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/12 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                            {compatibilityReport.unknownKeyTokens.length} ký tự phím lạ
                          </span>
                        </AppTooltip>
                      )}
                      {compatibilityReport.conflictGroups.length > 0 && (
                        <AppTooltip
                          content={compatibilityReport.conflictGroups
                            .slice(0, 5)
                            .map(
                              (g) =>
                                `${g.label}: ${g.commands
                                  .map((c) => getCommandMeta(c).shortVi)
                                  .join(" / ")}`
                            )
                            .join(" | ")}
                        >
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/12 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                            {compatibilityReport.conflictGroups.length} xung đột phím
                          </span>
                        </AppTooltip>
                      )}
                    </div>
                  )}

                  {visibleDiffItems.length > 0 && (
                    <div className="border-t border-border/70 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowDiffList((v) => !v)}
                        aria-expanded={showDiffList}
                        className="flex w-full items-center justify-between text-xs font-semibold text-amber-600 transition-colors hover:text-amber-500 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent dark:text-amber-400"
                      >
                        <span>
                          Khác với Valdy.rkp ({visibleDiffItems.length})
                        </span>
                        <span className="text-[11px] font-medium text-muted">
                          {showDiffList ? "Thu gọn" : "Xem chi tiết"}
                        </span>
                      </button>

                      {showDiffList && (
                        <div className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs">
                          {visibleDiffItems.slice(0, 40).map((d) => {
                            const diffMeta = getCommandMeta(d.command, d.group);
                            return (
                              <AppTooltip
                                key={d.command}
                                placement="left"
                                delay={140}
                                shouldSkipAnimation
                                triggerClassName="block w-full min-w-0"
                                content={
                                  <div className="space-y-0.5">
                                    <div className="font-bold leading-snug">
                                      {diffMeta.nameVi}
                                    </div>
                                    <div className="text-[11px] font-normal text-muted">
                                      {diffMeta.nameEn}
                                    </div>
                                    <div className="font-mono text-[11px]">
                                      <span className="text-muted line-through">
                                        {d.baseCombo}
                                      </span>{" "}
                                      →{" "}
                                      <span className="font-bold text-amber-500">
                                        {d.targetCombo}
                                      </span>
                                    </div>
                                  </div>
                                }
                              >
                                <div className="flex w-full items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5">
                                  <span className="line-clamp-1 font-medium leading-snug">
                                    {diffMeta.shortVi}
                                  </span>
                                  <span className="shrink-0 font-mono text-[11px]">
                                    <span className="text-muted line-through">
                                      {d.baseCombo}
                                    </span>{" "}
                                    →{" "}
                                    <span className="font-bold text-amber-500">
                                      {d.targetCombo}
                                    </span>
                                  </span>
                                </div>
                              </AppTooltip>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Compact Utility Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <AppTooltip content={AOE4_PROFILES_WIN_PATH}>
                  <Button size="sm" variant="secondary" onPress={() => void copyGamePath()}>
                    {copiedPath ? "Đã chép!" : "Chép đường dẫn game"}
                  </Button>
                </AppTooltip>

                <a
                  href="/profiles/Valdy.rkp"
                  download="Valdy.rkp"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <HugeiconsIcon icon={Download01Icon} size={14} />
                  <span>Tải Valdy.rkp</span>
                </a>

                <AppTooltip
                  content={
                    confirmClearMastery
                      ? "Bấm lần nữa để xóa lịch sử đúng/sai và kỷ lục phản xạ"
                      : "Đặt lại lịch sử đúng/sai và kỷ lục phản xạ"
                  }
                >
                  <Button
                    size="sm"
                    variant={confirmClearMastery ? "danger" : "danger-soft"}
                    onPress={handleClearMasteryPress}
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                    {confirmClearMastery ? "Xác nhận xóa?" : "Xóa thống kê"}
                  </Button>
                </AppTooltip>
              </div>

              {/* Opt-in Auto-Fullscreen Switch (Concise, 1-line) */}
              <AppTooltip content="Tự bật Toàn màn hình & khóa phím trình duyệt khi bắt đầu tập trên Desktop (tránh xung đột Ctrl+W, F1–F12)">
                <div className="rounded-xl border border-border bg-background/50 px-3 py-2.5">
                  <Switch
                    size="sm"
                    isSelected={Boolean(preferences.autoFullscreenOnPractice)}
                    onChange={(val) =>
                      void updatePreferences({ autoFullscreenOnPractice: val })
                    }
                  >
                    <Switch.Content className="flex items-center gap-2.5 text-xs font-semibold text-foreground">
                      <Switch.Control className="shrink-0">
                        <Switch.Thumb />
                      </Switch.Control>
                      <span>Tự phóng to khi vào luyện (Desktop)</span>
                    </Switch.Content>
                  </Switch>
                </div>
              </AppTooltip>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

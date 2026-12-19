"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Card, Checkbox, Chip, ProgressBar, Tabs } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  FlashIcon,
  KeyboardIcon,
  PlayIcon,
  Settings02Icon,
  SparklesIcon,
  Target01Icon,
} from "@hugeicons/core-free-icons";
import {
  COMMANDS_CATALOG,
  getCommandMeta,
  type HotkeyCommandMeta,
  type TacticalCategoryId,
} from "@/domains/aoe4";
import {
  HOTKEY_CATEGORY_GROUPS,
  VALDEMAR_SETTINGS_GUIDE,
  type ResolvedComboLesson,
} from "@/domains/curriculum";
import { resolveCommandCombos, type NormalizedKeyCombo } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { InteractiveKeyboard } from "@/features/keyboard";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";
import { cn } from "@/shared/utils/cn";

export function LearnHubView() {
  const {
    activeProfile,
    resolvedCombos,
    excludedSet,
    preferences,
    toggleSettingChecked,
  } = useApp();

  const [activeTab, setActiveTab] = useState<string>("atlas");
  const [selectedCategory, setSelectedCategory] = useState<TacticalCategoryId | "all">("all");
  const [selectedCommandId, setSelectedCommandId] = useState<string>("select_all_town_centers");
  const [selectedComboId, setSelectedComboId] = useState<string>(
    resolvedCombos[0]?.id ?? "macro-no-look-villager"
  );
  const [playingStepIdx, setPlayingStepIdx] = useState<number | null>(null);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());

  // Build list of active (included & bound) commands for Learn Atlas
  const learnItems = useMemo(() => {
    const items: Array<{ meta: HotkeyCommandMeta; combos: NormalizedKeyCombo[]; primary: NormalizedKeyCombo | null }> = [];
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      if (excludedSet.has(meta.command)) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      items.push({ meta, combos, primary: combos[0] ?? null });
    }
    return items.sort((a, b) => a.meta.priority - b.meta.priority);
  }, [activeProfile, excludedSet]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === "all") return learnItems;
    return learnItems.filter((item) => item.meta.category === selectedCategory);
  }, [learnItems, selectedCategory]);

  const inspectedItem = useMemo(() => {
    const found = learnItems.find((i) => i.meta.command === selectedCommandId);
    if (found) return found;
    const fallbackMeta = getCommandMeta(selectedCommandId);
    const combos = resolveCommandCombos(activeProfile, selectedCommandId);
    return { meta: fallbackMeta, combos, primary: combos[0] ?? null };
  }, [learnItems, selectedCommandId, activeProfile]);

  const selectedCombo: ResolvedComboLesson | undefined = useMemo(
    () => resolvedCombos.find((c) => c.id === selectedComboId) ?? resolvedCombos[0],
    [resolvedCombos, selectedComboId]
  );

  // Live physical key listener in Atlas tab: pressing any key immediately highlights & inspects matching command!
  useEffect(() => {
    if (activeTab !== "atlas") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      setPressedCodes((prev) => new Set(prev).add(e.code));

      // Match against bound commands in Atlas
      const match = learnItems.find((item) =>
        item.combos.some(
          (c) =>
            !c.isMouse &&
            c.code === e.code &&
            c.ctrl === e.ctrlKey &&
            c.shift === e.shiftKey &&
            c.alt === e.altKey
        )
      );
      if (match) {
        if (e.ctrlKey || /^F[1-6]$/.test(e.code) || e.code === "Tab" || e.code === "Space") {
          e.preventDefault();
        }
        setSelectedCommandId(match.meta.command);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [activeTab, learnItems]);

  // Animated step playback for Combo Playbook
  useEffect(() => {
    if (playingStepIdx === null || !selectedCombo) return;
    if (playingStepIdx >= selectedCombo.steps.length) {
      const resetTimer = window.setTimeout(() => setPlayingStepIdx(null), 700);
      return () => window.clearTimeout(resetTimer);
    }
    const timer = window.setTimeout(() => {
      setPlayingStepIdx((prev) => (prev === null ? null : prev + 1));
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [playingStepIdx, selectedCombo]);

  // Compute keyboard highlight for Combo tab
  const comboStepBadges = useMemo(() => {
    if (!selectedCombo) return {};
    const badges: Record<string, number[]> = {};
    selectedCombo.steps.forEach((step, idx) => {
      const code = step.primary?.code;
      if (!code) return;
      if (!badges[code]) badges[code] = [];
      badges[code].push(idx + 1);
    });
    return badges;
  }, [selectedCombo]);

  const comboHighlightTargets = useMemo(() => {
    if (!selectedCombo) return [];
    if (playingStepIdx !== null && selectedCombo.steps[playingStepIdx]?.primary) {
      return [selectedCombo.steps[playingStepIdx].primary!];
    }
    return selectedCombo.steps
      .map((s) => s.primary)
      .filter((c): c is NormalizedKeyCombo => Boolean(c));
  }, [selectedCombo, playingStepIdx]);

  // Settings checklist progress
  const checkedCount = preferences.checkedSettingsIds.length;
  const totalSettings = VALDEMAR_SETTINGS_GUIDE.length;
  const settingsProgress = Math.round((checkedCount / totalSettings) * 100);

  const handleAtlasKeyClick = (code: string, isMouse?: boolean) => {
    const match = learnItems.find((item) =>
      item.combos.some((c) => c.code === code && Boolean(c.isMouse) === Boolean(isMouse))
    );
    if (match) {
      setSelectedCommandId(match.meta.command);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-gradient-to-br from-[var(--surface)] via-[var(--surface)] to-amber-500/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Chip size="sm" color="accent" variant="soft">
              <Chip.Label>Chế độ Học trước khi Luyện</Chip.Label>
            </Chip>
            <Chip size="sm" variant="soft">
              <Chip.Label>Chuẩn Tiếng Việt trong game AOE4</Chip.Label>
            </Chip>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Học hệ thống phím tắt & Tư duy Valdemar
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
            Hiểu bản chất cách chia đôi bàn phím quanh phím <strong className="text-amber-500">5</strong>, xem trực quan vị trí từng ngón tay trên bàn phím và học chuỗi Combo trước khi vào đấu trường phản xạ.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/solo">
            <Button variant="secondary" size="sm" className="font-semibold">
              <HugeiconsIcon icon={Target01Icon} size={16} strokeWidth={2} />
              Vào Luyện Đơn Lẻ
            </Button>
          </Link>
          <Link href="/combo">
            <Button variant="primary" size="sm" className="font-semibold">
              <HugeiconsIcon icon={FlashIcon} size={16} strokeWidth={2} />
              Vào Luyện Combo
            </Button>
          </Link>
        </div>
      </div>

      {/* Main Learn Tabs */}
      <Tabs
        selectedKey={activeTab}
        onSelectionChange={(k) => {
          setActiveTab(String(k));
          setPlayingStepIdx(null);
        }}
        variant="primary"
      >
        <Tabs.ListContainer>
          <Tabs.List aria-label="Các phần học phím tắt" className="w-full sm:w-auto">
            <Tabs.Tab id="atlas" className="gap-1.5 font-semibold">
              <HugeiconsIcon icon={KeyboardIcon} size={16} strokeWidth={2} />
              <span>Bản đồ Phím Tương tác ({learnItems.length})</span>
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="combos" className="gap-1.5 font-semibold">
              <HugeiconsIcon icon={FlashIcon} size={16} strokeWidth={2} />
              <span>Giáo trình Combo ({resolvedCombos.length})</span>
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="settings" className="gap-1.5 font-semibold">
              <HugeiconsIcon icon={Settings02Icon} size={16} strokeWidth={2} />
              <span>Cài đặt Game Valdemar ({checkedCount}/{totalSettings})</span>
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        {/* === TAB 1: INTERACTIVE HOTKEY ATLAS === */}
        <Tabs.Panel id="atlas" className="mt-5 space-y-5">
          {/* Inspector Card + Visual Keyboard */}
          <Card variant="default" className="border border-amber-400/35 bg-[var(--surface)] shadow-md">
            <Card.Content className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <AoeIcon
                  src={inspectedItem.meta.icon}
                  alt={inspectedItem.meta.nameVi}
                  size={56}
                  rounded="lg"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[var(--foreground)]">
                      {inspectedItem.meta.nameVi}
                    </h2>
                    <span className="rounded-md bg-[var(--surface-secondary)] px-2 py-0.5 text-xs text-[var(--muted)]">
                      {inspectedItem.meta.nameEn}
                    </span>
                  </div>
                  <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
                    {inspectedItem.meta.valdemarNoteVi}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted)]">
                  Phím trong {activeProfile.name}
                </span>
                <KeycapBadge combo={inspectedItem.primary} size="lg" tone="accent" />
                <span className="font-mono text-[10px] text-[var(--muted)]">
                  ID: {inspectedItem.meta.command}
                </span>
              </div>
            </Card.Content>
          </Card>

          <InteractiveKeyboard
            targetCombos={inspectedItem.primary ? [inspectedItem.primary] : []}
            pressedCodes={pressedCodes}
            showZoneColors
            showValdemarHints
            onKeyClick={handleAtlasKeyClick}
          />

          <p className="text-center text-xs text-[var(--muted)]">
            Mẹo: Nhấn trực tiếp phím bất kỳ trên bàn phím thật hoặc bấm vào phím ảo ở trên để soi ý nghĩa thực chiến ngay lập tức!
          </p>

          {/* Tactical Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={selectedCategory === "all" ? "primary" : "secondary"}
              onPress={() => setSelectedCategory("all")}
            >
              Tất cả nhóm ({learnItems.length})
            </Button>
            {HOTKEY_CATEGORY_GROUPS.map((group) => {
              const count = learnItems.filter((i) => i.meta.category === group.id).length;
              return (
                <Button
                  key={group.id}
                  size="sm"
                  variant={selectedCategory === group.id ? "primary" : "secondary"}
                  onPress={() => setSelectedCategory(group.id)}
                >
                  {group.titleVi} ({count})
                </Button>
              );
            })}
          </div>

          {/* Group Principle Explanation when specific category selected */}
          {selectedCategory !== "all" && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/[0.06] p-3.5 text-sm">
              <div className="font-semibold text-amber-600 dark:text-amber-300">
                Tư duy Valdemar —{" "}
                {HOTKEY_CATEGORY_GROUPS.find((g) => g.id === selectedCategory)?.titleVi}
              </div>
              <p className="mt-1 text-[var(--muted)]">
                {
                  HOTKEY_CATEGORY_GROUPS.find((g) => g.id === selectedCategory)
                    ?.valdemarPrincipleVi
                }
              </p>
            </div>
          )}

          {/* Command Cards Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredItems.map(({ meta, primary }) => {
              const active = meta.command === inspectedItem.meta.command;
              return (
                <button
                  key={meta.command}
                  type="button"
                  onClick={() => setSelectedCommandId(meta.command)}
                  className={cn(
                    "group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    active
                      ? "border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/50 shadow-md"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40 hover:bg-[var(--surface-secondary)]"
                  )}
                >
                  <AoeIcon src={meta.icon} alt={meta.nameVi} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm leading-snug text-[var(--foreground)]">
                        {meta.shortVi}
                      </div>
                      <KeycapBadge
                        combo={primary}
                        size="sm"
                        tone={active ? "accent" : "default"}
                        className="shrink-0"
                      />
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--muted)]">
                      Trong game: <span className="text-[var(--foreground)]/80">{meta.nameVi}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                      {meta.valdemarNoteVi}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </Tabs.Panel>

        {/* === TAB 2: VALDEMAR COMBO PLAYBOOK === */}
        <Tabs.Panel id="combos" className="mt-5 space-y-5">
          {selectedCombo && (
            <>
              <Card variant="default" className="border border-amber-400/35 bg-[var(--surface)]">
                <Card.Content className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3.5">
                      <AoeIcon src={selectedCombo.heroIcon} alt={selectedCombo.titleVi} size={54} />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-bold">{selectedCombo.titleVi}</h2>
                          <Chip
                            size="sm"
                            variant="soft"
                            color={
                              selectedCombo.difficulty === "pro"
                                ? "danger"
                                : selectedCombo.difficulty === "intermediate"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            <Chip.Label>
                              {selectedCombo.difficulty === "pro"
                                ? "Nâng cao (Pro)"
                                : selectedCombo.difficulty === "intermediate"
                                  ? "Trung cấp"
                                  : "Cơ bản"}
                            </Chip.Label>
                          </Chip>
                          <span className="font-mono text-[11px] text-[var(--muted)]">
                            Video {selectedCombo.timestampRef}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[var(--muted)]">
                          {selectedCombo.scenarioVi}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => setPlayingStepIdx(0)}
                        className="font-semibold"
                      >
                        <HugeiconsIcon icon={PlayIcon} size={15} strokeWidth={2} />
                        Minh họa từng bước
                      </Button>
                      <Link href={`/combo?id=${selectedCombo.id}`}>
                        <Button size="sm" variant="primary" className="font-semibold">
                          Luyện Combo này
                          <HugeiconsIcon icon={ArrowRight01Icon} size={15} strokeWidth={2} />
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {/* Step-by-step Chain Strip */}
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 p-3">
                    {selectedCombo.steps.map((step, idx) => {
                      const isPlaying = playingStepIdx === idx;
                      return (
                        <div key={step.id} className="flex items-center gap-2">
                          {idx > 0 && (
                            <HugeiconsIcon
                              icon={ArrowRight01Icon}
                              size={16}
                              className="text-[var(--muted)]"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => setPlayingStepIdx(idx)}
                            className={cn(
                              "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer",
                              isPlaying
                                ? "border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/50 scale-[1.03]"
                                : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/50"
                            )}
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 font-mono text-[11px] font-bold text-amber-500">
                              {idx + 1}
                            </span>
                            <AoeIcon src={step.icon} alt={step.labelVi} size={28} rounded="md" />
                            <div>
                              <div className="text-xs font-semibold leading-tight">
                                {step.labelVi}
                              </div>
                              <div className="mt-1">
                                <KeycapBadge
                                  combo={step.primary}
                                  size="sm"
                                  tone={isPlaying ? "accent" : "default"}
                                />
                              </div>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
                    <HugeiconsIcon icon={SparklesIcon} size={16} className="mt-0.5 shrink-0" />
                    <span>
                      <strong>Mẹo Valdemar:</strong> {selectedCombo.proTipVi}
                    </span>
                  </div>
                </Card.Content>
              </Card>

              <InteractiveKeyboard
                targetCombos={comboHighlightTargets}
                stepBadges={comboStepBadges}
                showZoneColors
                showValdemarHints
              />
            </>
          )}

          {/* All 14 Combos Selector Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {resolvedCombos.map((combo) => {
              const selected = combo.id === selectedCombo?.id;
              return (
                <button
                  key={combo.id}
                  type="button"
                  onClick={() => {
                    setSelectedComboId(combo.id);
                    setPlayingStepIdx(null);
                  }}
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer",
                    selected
                      ? "border-amber-400 bg-amber-500/10 ring-1 ring-amber-400/50"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={42} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm">{combo.titleVi}</div>
                      <div className="mt-0.5 text-xs text-[var(--muted)]">
                        {combo.subtitleVi}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {combo.steps.map((s, idx) => (
                      <span key={s.id} className="inline-flex items-center gap-1">
                        {idx > 0 && <span className="text-[10px] text-[var(--muted)]">→</span>}
                        <KeycapBadge combo={s.primary} size="sm" />
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </Tabs.Panel>

        {/* === TAB 3: VALDEMAR IN-GAME SETTINGS CHECKLIST === */}
        <Tabs.Panel id="settings" className="mt-5 space-y-5">
          <Card variant="default" className="border border-[var(--border)] bg-[var(--surface)]">
            <Card.Content className="space-y-3 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold">
                    Checklist Cài đặt Game Chuẩn Valdemar (Bắt buộc trước khi luyện)
                  </h2>
                  <p className="text-sm text-[var(--muted)]">
                    Tên mục và giá trị đã được đối chiếu <strong>100% đúng giao diện Tiếng Việt chính thức của AOE4</strong>. Đánh dấu từng mục bạn đã chỉnh xong trong game (tự lưu offline).
                  </p>
                </div>
                <Chip color={settingsProgress === 100 ? "success" : "accent"} variant="soft">
                  <Chip.Label className="font-mono font-bold">
                    {checkedCount}/{totalSettings} ({settingsProgress}%)
                  </Chip.Label>
                </Chip>
              </div>
              <ProgressBar
                aria-label="Tiến độ cài đặt game Valdemar"
                value={settingsProgress}
                color={settingsProgress === 100 ? "success" : "accent"}
                size="sm"
              >
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
            </Card.Content>
          </Card>

          {(["controls", "camera", "game", "ui"] as const).map((section) => {
            const list = VALDEMAR_SETTINGS_GUIDE.filter((s) => s.section === section);
            const title = list[0]?.sectionTitleVi ?? section;
            return (
              <div key={section} className="space-y-2.5">
                <h3 className="flex items-center gap-2 font-display text-base font-bold text-amber-500">
                  <HugeiconsIcon icon={BookOpen01Icon} size={18} strokeWidth={2} />
                  {title}
                </h3>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {list.map((item) => {
                    const checked = preferences.checkedSettingsIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        onClick={() => void toggleSettingChecked(item.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void toggleSettingChecked(item.id);
                          }
                        }}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-4 transition-all cursor-pointer",
                          checked
                            ? "border-emerald-500/45 bg-emerald-500/[0.06]"
                            : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                        )}
                      >
                        <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            isSelected={checked}
                            onChange={() => void toggleSettingChecked(item.id)}
                            aria-label={item.settingNameVi}
                          >
                            <Checkbox.Content>
                              <Checkbox.Control>
                                <Checkbox.Indicator />
                              </Checkbox.Control>
                            </Checkbox.Content>
                          </Checkbox>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "font-semibold text-sm",
                                checked && "line-through opacity-75"
                              )}
                            >
                              {item.settingNameVi}
                            </span>
                            {item.critical && (
                              <Chip size="sm" color="danger" variant="soft">
                                <Chip.Label>Quan trọng nhất</Chip.Label>
                              </Chip>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-[var(--muted)]">Chọn giá trị:</span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-600 dark:text-amber-300">
                              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} />
                              {item.recommendedValueVi}
                            </span>
                            <span className="text-[11px] text-[var(--muted)]">
                              ({item.recommendedValueEn})
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-[var(--muted)]">
                            {item.whyVi}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </Tabs.Panel>
      </Tabs>
    </div>
  );
}

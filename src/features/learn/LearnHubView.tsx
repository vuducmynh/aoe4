"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Button, Card, Checkbox, Chip, ProgressBar, Tabs } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  FlashIcon,
  KeyboardIcon,
  PlayIcon,
  Settings02Icon,
  Target01Icon,
} from "@hugeicons/core-free-icons";
import {
  COMMANDS_CATALOG,
  getCommandMeta,
  getCommandSearchFields,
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
import { filterAndSortFuzzy } from "@/shared/utils/fuzzy-search";
import { cn } from "@/shared/utils/cn";

function LearnHubInner() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const cmdParam = searchParams.get("cmd");

  const {
    activeProfile,
    resolvedCombos,
    excludedSet,
    preferences,
    toggleSettingChecked,
  } = useApp();

  const [activeTab, setActiveTab] = useState<string>(
    tabParam === "combos" || tabParam === "settings" ? tabParam : "atlas"
  );
  const [selectedCategory, setSelectedCategory] = useState<
    TacticalCategoryId | "all"
  >("all");
  const [atlasQuery, setAtlasQuery] = useState("");
  const [comboQuery, setComboQuery] = useState("");
  const [selectedCommandId, setSelectedCommandId] = useState<string>(
    cmdParam || "select_all_town_centers"
  );
  const [selectedComboId, setSelectedComboId] = useState<string>(
    resolvedCombos[0]?.id ?? "macro-no-look-villager"
  );
  const [playingStepIdx, setPlayingStepIdx] = useState<number | null>(null);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());

  // Sync URL query params when coming from Ctrl+K quick search
  useEffect(() => {
    if (cmdParam) {
      setActiveTab("atlas");
      setSelectedCommandId(cmdParam);
    } else if (tabParam === "atlas" || tabParam === "combos" || tabParam === "settings") {
      setActiveTab(tabParam);
    }
  }, [cmdParam, tabParam]);

  const learnItems = useMemo(() => {
    const items: Array<{
      meta: HotkeyCommandMeta;
      combos: NormalizedKeyCombo[];
      primary: NormalizedKeyCombo | null;
    }> = [];
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      if (excludedSet.has(meta.command)) continue;
      const combos = resolveCommandCombos(activeProfile, meta.command);
      if (combos.length === 0) continue;
      items.push({ meta, combos, primary: combos[0] ?? null });
    }
    return items.sort((a, b) => a.meta.priority - b.meta.priority);
  }, [activeProfile, excludedSet]);

  const filteredItems = useMemo(() => {
    const byCat =
      selectedCategory === "all"
        ? learnItems
        : learnItems.filter((item) => item.meta.category === selectedCategory);
    return filterAndSortFuzzy(byCat, atlasQuery, (item) =>
      getCommandSearchFields(item.meta, item.primary?.displayLabel)
    );
  }, [learnItems, selectedCategory, atlasQuery]);

  const filteredCombos = useMemo(
    () =>
      filterAndSortFuzzy(resolvedCombos, comboQuery, (c) => [
        c.titleVi,
        c.subtitleVi,
        c.category,
        ...c.steps.map((s) => s.labelVi),
        ...c.steps.map((s) => s.primary?.shortLabel ?? ""),
      ]),
    [resolvedCombos, comboQuery]
  );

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

  // Live physical keyboard inspector in Atlas tab
  useEffect(() => {
    if (activeTab !== "atlas") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") return;
      setPressedCodes((prev) => new Set(prev).add(e.code));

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
        if (
          e.ctrlKey ||
          /^F[1-6]$/.test(e.code) ||
          e.code === "Tab" ||
          e.code === "Space"
        ) {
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

  // Step-by-step animated playback for Combo Playbook
  useEffect(() => {
    if (playingStepIdx === null || !selectedCombo) return;
    if (playingStepIdx >= selectedCombo.steps.length) {
      const resetTimer = window.setTimeout(() => setPlayingStepIdx(null), 650);
      return () => window.clearTimeout(resetTimer);
    }
    const timer = window.setTimeout(() => {
      setPlayingStepIdx((prev) => (prev === null ? null : prev + 1));
    }, 950);
    return () => window.clearTimeout(timer);
  }, [playingStepIdx, selectedCombo]);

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

  const checkedCount = preferences.checkedSettingsIds.length;
  const totalSettings = VALDEMAR_SETTINGS_GUIDE.length;
  const settingsProgress = Math.round((checkedCount / totalSettings) * 100);

  const handleAtlasKeyClick = (code: string, isMouse?: boolean) => {
    const match = learnItems.find((item) =>
      item.combos.some(
        (c) => c.code === code && Boolean(c.isMouse) === Boolean(isMouse)
      )
    );
    if (match) setSelectedCommandId(match.meta.command);
  };

  return (
    <div className="space-y-4">
      {/* Compact Top Bar: Tabs + Direct Practice Shortcuts */}
      <Tabs
        selectedKey={activeTab}
        onSelectionChange={(k) => {
          setActiveTab(String(k));
          setPlayingStepIdx(null);
        }}
        variant="primary"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs.ListContainer>
            <Tabs.List aria-label="Các phần học" className="w-full sm:w-auto">
              <Tabs.Tab id="atlas" className="gap-1.5 font-semibold">
                <HugeiconsIcon icon={KeyboardIcon} size={15} strokeWidth={2} />
                <span>Bản đồ phím ({learnItems.length})</span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="combos" className="gap-1.5 font-semibold">
                <HugeiconsIcon icon={FlashIcon} size={15} strokeWidth={2} />
                <span>Combo ({resolvedCombos.length})</span>
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="settings" className="gap-1.5 font-semibold">
                <HugeiconsIcon icon={Settings02Icon} size={15} strokeWidth={2} />
                <span>
                  Cài đặt game ({checkedCount}/{totalSettings})
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>

          <div className="flex shrink-0 gap-2">
            <Link href="/solo">
              <Button variant="secondary" size="sm" className="font-semibold">
                <HugeiconsIcon icon={Target01Icon} size={15} strokeWidth={2} />
                Luyện phím đơn
              </Button>
            </Link>
            <Link href="/combo">
              <Button variant="primary" size="sm" className="font-semibold">
                <HugeiconsIcon icon={FlashIcon} size={15} strokeWidth={2} />
                Luyện Combo
              </Button>
            </Link>
          </div>
        </div>

        {/* === TAB 1: INTERACTIVE HOTKEY ATLAS === */}
        <Tabs.Panel id="atlas" className="mt-4 space-y-4">
          {/* Clean Inspector Strip */}
          <Card variant="default" className="border border-amber-400/35 bg-[var(--surface)]">
            <Card.Content className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AoeIcon
                  src={inspectedItem.meta.icon}
                  alt={inspectedItem.meta.nameVi}
                  size={48}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="text-base font-bold sm:text-lg">
                      {inspectedItem.meta.nameVi}
                    </h2>
                    <span className="text-xs text-[var(--muted)]">
                      {inspectedItem.meta.nameEn}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
                    {inspectedItem.meta.valdemarNoteVi}
                  </p>
                </div>
              </div>
              <div className="shrink-0">
                <KeycapBadge combo={inspectedItem.primary} size="lg" tone="accent" />
              </div>
            </Card.Content>
          </Card>

          <InteractiveKeyboard
            targetCombos={inspectedItem.primary ? [inspectedItem.primary] : []}
            pressedCodes={pressedCodes}
            showZoneColors
            showValdemarHints
            onKeyClick={handleAtlasKeyClick}
            compact
          />

          {/* Search + Category Pills */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <input
              type="text"
              value={atlasQuery}
              onChange={(e) => setAtlasQuery(e.target.value)}
              placeholder="Tìm phím (VN không dấu / EN: nha linh, tc, idle, monk, ctrl+f...)"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:max-w-sm"
            />
            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={selectedCategory === "all" ? "primary" : "secondary"}
                onPress={() => setSelectedCategory("all")}
              >
                Tất cả
              </Button>
              {HOTKEY_CATEGORY_GROUPS.map((group) => (
                <Button
                  key={group.id}
                  size="sm"
                  variant={selectedCategory === group.id ? "primary" : "secondary"}
                  onPress={() => setSelectedCategory(group.id)}
                >
                  {group.titleVi.split(":")[0]}
                </Button>
              ))}
            </div>
          </div>

          {/* Compact Command Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map(({ meta, primary }) => {
              const active = meta.command === inspectedItem.meta.command;
              return (
                <button
                  key={meta.command}
                  type="button"
                  onClick={() => setSelectedCommandId(meta.command)}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer",
                    active
                      ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AoeIcon src={meta.icon} alt={meta.nameVi} size={36} rounded="md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{meta.shortVi}</div>
                      <div className="truncate text-[11px] text-[var(--muted)]">
                        {meta.nameVi}
                      </div>
                    </div>
                  </div>
                  <KeycapBadge
                    combo={primary}
                    size="sm"
                    tone={active ? "accent" : "default"}
                    className="shrink-0"
                  />
                </button>
              );
            })}
          </div>
        </Tabs.Panel>

        {/* === TAB 2: COMBO PLAYBOOK === */}
        <Tabs.Panel id="combos" className="mt-4 space-y-4">
          {selectedCombo && (
            <>
              <Card variant="default" className="border border-amber-400/35 bg-[var(--surface)]">
                <Card.Content className="space-y-3.5 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <AoeIcon
                        src={selectedCombo.heroIcon}
                        alt={selectedCombo.titleVi}
                        size={46}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold sm:text-lg">
                            {selectedCombo.titleVi}
                          </h2>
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
                                ? "Pro"
                                : selectedCombo.difficulty === "intermediate"
                                  ? "Trung cấp"
                                  : "Cơ bản"}
                            </Chip.Label>
                          </Chip>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">
                          {selectedCombo.proTipVi}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => setPlayingStepIdx(0)}
                        className="font-semibold"
                      >
                        <HugeiconsIcon icon={PlayIcon} size={14} strokeWidth={2} />
                        Minh họa từng bước
                      </Button>
                      <Link href={`/combo?id=${selectedCombo.id}`}>
                        <Button size="sm" variant="primary" className="font-semibold">
                          Luyện ngay
                          <HugeiconsIcon icon={ArrowRight01Icon} size={14} strokeWidth={2} />
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {/* Visual Sequence Strip */}
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/60 p-2.5">
                    {selectedCombo.steps.map((step, idx) => {
                      const isPlaying = playingStepIdx === idx;
                      return (
                        <div key={step.id} className="flex items-center gap-1.5">
                          {idx > 0 && (
                            <HugeiconsIcon
                              icon={ArrowRight01Icon}
                              size={14}
                              className="text-[var(--muted)]"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => setPlayingStepIdx(idx)}
                            className={cn(
                              "flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition-all cursor-pointer",
                              isPlaying
                                ? "border-amber-400 bg-amber-500/20 ring-1 ring-amber-400"
                                : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/50"
                            )}
                          >
                            <span className="font-mono text-[11px] font-bold text-amber-500">
                              {idx + 1}.
                            </span>
                            <AoeIcon src={step.icon} alt={step.labelVi} size={24} rounded="sm" />
                            <span className="text-xs font-semibold">{step.labelVi}</span>
                            <KeycapBadge
                              combo={step.primary}
                              size="sm"
                              tone={isPlaying ? "accent" : "default"}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </Card.Content>
              </Card>

              <InteractiveKeyboard
                targetCombos={comboHighlightTargets}
                stepBadges={comboStepBadges}
                showZoneColors
                showValdemarHints
                compact
              />
            </>
          )}

          <input
            type="text"
            value={comboQuery}
            onChange={(e) => setComboQuery(e.target.value)}
            placeholder="Tìm combo (proxy, delhi, tc, relic, 2tc, nha linh, kỵ binh...)"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none sm:max-w-sm"
          />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCombos.map((combo) => {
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
                    "flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 text-left transition-all cursor-pointer",
                    selected
                      ? "border-amber-400 bg-amber-500/12 ring-1 ring-amber-400/50"
                      : "border-[var(--border)] bg-[var(--surface)] hover:border-amber-400/40"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={36} rounded="md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{combo.titleVi}</div>
                      <div className="truncate text-[11px] text-[var(--muted)]">
                        {combo.steps.length} bước · Video {combo.timestampRef}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {combo.steps.map((s, idx) => (
                      <span key={s.id} className="inline-flex items-center gap-0.5">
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
        <Tabs.Panel id="settings" className="mt-4 space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <div className="flex-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Tiến độ chỉnh cài đặt trong game AOE4</span>
                <span className="font-mono text-amber-500">
                  {checkedCount}/{totalSettings} ({settingsProgress}%)
                </span>
              </div>
              <ProgressBar
                aria-label="Tiến độ cài đặt game"
                value={settingsProgress}
                color={settingsProgress === 100 ? "success" : "accent"}
                size="sm"
                className="mt-1.5"
              >
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
            </div>
          </div>

          {(["controls", "camera", "game", "ui"] as const).map((section) => {
            const list = VALDEMAR_SETTINGS_GUIDE.filter((s) => s.section === section);
            const title = list[0]?.sectionTitleVi ?? section;
            return (
              <div key={section} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  {title}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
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
                          "flex items-start gap-3 rounded-xl border p-3.5 transition-all cursor-pointer",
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
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={cn(
                                "text-sm font-bold",
                                checked && "line-through opacity-70"
                              )}
                            >
                              {item.settingNameVi}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-300">
                              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} />
                              {item.recommendedValueVi}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted)]">{item.whyVi}</p>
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

export function LearnHubView() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-[var(--muted)]">
          Đang tải...
        </div>
      }
    >
      <LearnHubInner />
    </Suspense>
  );
}

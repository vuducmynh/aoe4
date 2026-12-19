"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Button, Card, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  BookOpen01Icon,
  CheckmarkCircle02Icon,
  FlashIcon,
  Grid02Icon,
  Target01Icon,
} from "@hugeicons/core-free-icons";
import { CIVILIZATIONS, COMMANDS_CATALOG } from "@/domains/aoe4";
import { VALDEMAR_SETTINGS_GUIDE } from "@/domains/curriculum";
import { resolveCommandCombos } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";

const QUICK_CIV_CODES = ["standard", "en", "de", "hr", "fr", "ru", "mo", "by", "ja", "ch"];

export default function DashboardPage() {
  const { activeProfile, resolvedCombos, excludedSet, masteryMap, preferences } =
    useApp();

  const summary = useMemo(() => {
    const activeCommands = Object.values(COMMANDS_CATALOG).filter(
      (c) =>
        !excludedSet.has(c.command) &&
        resolveCommandCombos(activeProfile, c.command).length > 0
    );

    const mastered = activeCommands.filter((c) => {
      const m = masteryMap[c.command];
      return m && m.correct >= 3 && m.correct / Math.max(1, m.attempts) >= 0.85;
    });

    const weak = activeCommands.filter((c) => {
      const m = masteryMap[c.command];
      return m && m.attempts >= 1 && (m.wrong > 0 || m.avgReactionMs > 1400);
    });

    const records = Object.values(masteryMap);
    const totalAttempts = records.reduce((s, r) => s + r.attempts, 0);
    const totalCorrect = records.reduce((s, r) => s + r.correct, 0);
    const accuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;
    const avgMs =
      records.length > 0
        ? Math.round(
            records.reduce((s, r) => s + r.avgReactionMs, 0) / records.length
          )
        : null;

    const combosPracticed = resolvedCombos.filter(
      (c) => (masteryMap[`combo:${c.id}`]?.correct ?? 0) > 0
    ).length;

    return {
      totalCommands: activeCommands.length,
      masteredCount: mastered.length,
      weakCount: weak.length,
      masteryPct: Math.round(
        (mastered.length / Math.max(1, activeCommands.length)) * 100
      ),
      accuracy,
      avgMs,
      combosPracticed,
    };
  }, [activeProfile, excludedSet, masteryMap, resolvedCombos]);

  const settingsDone = preferences.checkedSettingsIds.length;
  const settingsTotal = VALDEMAR_SETTINGS_GUIDE.length;
  const quickCivs = CIVILIZATIONS.filter((c) => QUICK_CIV_CODES.includes(c.code));

  return (
    <div className="space-y-6">
      {/* Compact Header + Live Stats */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Lộ trình làm chủ phím tắt AOE IV
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Học vị trí tay → Phản xạ phím đơn → Đánh mượt {resolvedCombos.length} combo thực chiến.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <span className="text-[var(--muted)]">Đã thuộc </span>
            <strong className="font-mono text-amber-500">
              {summary.masteredCount}/{summary.totalCommands}
            </strong>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <span className="text-[var(--muted)]">Chính xác </span>
            <strong className="font-mono text-emerald-500">
              {summary.accuracy !== null ? `${summary.accuracy}%` : "—"}
            </strong>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
            <span className="text-[var(--muted)]">Phản xạ </span>
            <strong className="font-mono text-sky-400">
              {summary.avgMs !== null ? `${summary.avgMs}ms` : "—"}
            </strong>
          </div>
        </div>
      </div>

      {/* Primary 3-Stage Flow */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Stage 0: Learn First */}
        <Card
          variant="default"
          className="flex flex-col justify-between border border-[var(--border)] bg-[var(--surface)]"
        >
          <Card.Content className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-500">
                <HugeiconsIcon icon={BookOpen01Icon} size={15} strokeWidth={2} />
                Bước 1 · Học trước
              </span>
              <span className="font-mono text-xs text-[var(--muted)]">
                Cài đặt {settingsDone}/{settingsTotal}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <AoeIcon
                src="/assets/aoe4/buildings/town-center.png"
                alt="Học phím tắt"
                size={48}
              />
              <div>
                <h2 className="text-lg font-bold">Bản đồ phím & Cài đặt</h2>
                <p className="text-xs text-[var(--muted)]">
                  Chia đôi bàn phím quanh phím 5 · Xem minh họa từng bước.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Link href="/learn?tab=atlas">
                <Button size="sm" variant="primary" className="font-semibold">
                  Bản đồ phím
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </Button>
              </Link>
              <Link href="/learn?tab=settings">
                <Button size="sm" variant="secondary">
                  Cài đặt game ({settingsDone}/{settingsTotal})
                </Button>
              </Link>
            </div>
          </Card.Content>
        </Card>

        {/* Stage 1: Solo Muscle Memory */}
        <Card
          variant="default"
          className="flex flex-col justify-between border border-amber-400/40 bg-[var(--surface)]"
        >
          <Card.Content className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-500">
                <HugeiconsIcon icon={Target01Icon} size={15} strokeWidth={2} />
                Bước 2 · Nhớ phím đơn
              </span>
              <span className="font-mono text-xs text-emerald-500">
                {summary.masteryPct}% thuộc
              </span>
            </div>

            <div className="flex items-center gap-3">
              <AoeIcon
                src="/assets/aoe4/units/knight.png"
                alt="Luyện phím đơn"
                size={48}
              />
              <div>
                <h2 className="text-lg font-bold">Luyện Phím Đơn Lẻ</h2>
                <p className="text-xs text-[var(--muted)]">
                  Lượt 20 câu hoặc vô tận · Đo tốc độ phản xạ từng phím.
                </p>
              </div>
            </div>

            <ProgressBar
              aria-label="Tiến độ thuộc phím đơn"
              value={summary.masteryPct}
              size="sm"
              color="accent"
            >
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>

            <div className="flex flex-wrap gap-1.5">
              <Link href="/solo">
                <Button size="sm" variant="primary" className="font-semibold">
                  Luyện ngay
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </Button>
              </Link>
              {summary.weakCount > 0 && (
                <Link href="/solo?focus=weak">
                  <Button size="sm" variant="secondary">
                    Ôn {summary.weakCount} phím yếu
                  </Button>
                </Link>
              )}
            </div>
          </Card.Content>
        </Card>

        {/* Stage 2: Combat Combos */}
        <Card
          variant="default"
          className="flex flex-col justify-between border border-[var(--border)] bg-[var(--surface)]"
        >
          <Card.Content className="space-y-4 p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-500">
                <HugeiconsIcon icon={FlashIcon} size={15} strokeWidth={2} />
                Bước 3 · Mục tiêu cuối
              </span>
              <span className="font-mono text-xs text-[var(--muted)]">
                {summary.combosPracticed}/{resolvedCombos.length} đã tập
              </span>
            </div>

            <div className="flex items-center gap-3">
              <AoeIcon
                src="/assets/aoe4/buildings/barracks.png"
                alt="Luyện Combo"
                size={48}
              />
              <div>
                <h2 className="text-lg font-bold">Luyện Combo Thực Chiến</h2>
                <p className="text-xs text-[var(--muted)]">
                  {resolvedCombos.length} chuỗi từ video Valdemar: Xin dân, Proxy, Đảo camera...
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Link href="/combo">
                <Button size="sm" variant="primary" className="font-semibold">
                  Vào luyện Combo
                  <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
                </Button>
              </Link>
              <Link href="/combo?mode=mix">
                <Button size="sm" variant="secondary">
                  Trộn ngẫu nhiên
                </Button>
              </Link>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Quick Launch Signature Combos */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--muted)]">
            Combo trọng tâm nên tập mỗi ngày
          </h2>
          <Link href="/combo" className="text-xs font-semibold text-amber-500 hover:underline">
            Tất cả {resolvedCombos.length} combo →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {resolvedCombos.slice(0, 6).map((combo) => {
            const bestMs = masteryMap[`combo:${combo.id}`]?.bestMs;
            return (
              <Link
                key={combo.id}
                href={`/combo?id=${combo.id}`}
                className="group flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition-all hover:border-amber-400/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={34} rounded="md" />
                    <span className="truncate text-sm font-bold group-hover:text-amber-500 transition-colors">
                      {combo.titleVi}
                    </span>
                  </div>
                  {bestMs && (
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold text-emerald-500">
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={13} />
                      {(bestMs / 1000).toFixed(2)}s
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {combo.steps.map((s, idx) => (
                    <span key={s.id} className="inline-flex items-center gap-1">
                      {idx > 0 && <span className="text-[10px] text-[var(--muted)]">→</span>}
                      <KeycapBadge combo={s.primary} size="sm" />
                    </span>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quick Grid Launch by Civilization */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HugeiconsIcon icon={Grid02Icon} size={17} className="text-amber-500" />
            <h2 className="text-sm font-bold">Luyện lưới xây nhà & xin quân theo nền văn minh</h2>
          </div>
          <Link href="/grid" className="text-xs font-semibold text-amber-500 hover:underline">
            Mở toàn bộ {CIVILIZATIONS.length} nền văn minh →
          </Link>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {quickCivs.map((civ) => (
            <Link
              key={civ.code}
              href={`/grid?civ=${civ.code}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)]/65 px-2.5 py-1.5 text-xs font-semibold transition-all hover:border-amber-400/60 hover:bg-amber-500/10"
            >
              <AoeIcon src={civ.flag} alt={civ.nameVi} size={18} rounded="sm" />
              <span>{civ.nameVi}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

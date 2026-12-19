"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Button, Card, Chip, ProgressBar } from "@heroui/react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  ArrowRight01Icon,
  BookOpen01Icon,
  Crown02Icon,
  Download01Icon,
  FlashIcon,
  Grid02Icon,
  SlidersHorizontalIcon,
  SparklesIcon,
  Target01Icon,
} from "@hugeicons/core-free-icons";
import { COMMANDS_CATALOG } from "@/domains/aoe4";
import { VALDEMAR_SETTINGS_GUIDE } from "@/domains/curriculum";
import { resolveCommandCombos } from "@/domains/rkp";
import { useApp } from "@/features/app-shell/AppProvider";
import { InteractiveKeyboard } from "@/features/keyboard";
import { AoeIcon } from "@/shared/ui/AoeIcon";
import { KeycapBadge } from "@/shared/ui/KeycapBadge";

export default function DashboardPage() {
  const { activeProfile, resolvedCombos, excludedSet, masteryMap, preferences, pwa } =
    useApp();

  const stats = useMemo(() => {
    const activeCommands = Object.values(COMMANDS_CATALOG).filter(
      (c) => !excludedSet.has(c.command) && resolveCommandCombos(activeProfile, c.command).length > 0
    );
    const records = Object.values(masteryMap);
    const totalAttempts = records.reduce((s, r) => s + r.attempts, 0);
    const totalCorrect = records.reduce((s, r) => s + r.correct, 0);
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    const avgReaction =
      records.length > 0
        ? Math.round(
            records.reduce((s, r) => s + r.avgReactionMs, 0) / records.length
          )
        : 0;
    const masteredCount = activeCommands.filter((c) => {
      const m = masteryMap[c.command];
      return m && m.correct >= 3 && m.correct / Math.max(1, m.attempts) >= 0.85;
    }).length;

    return {
      activeCommandCount: activeCommands.length,
      totalAttempts,
      accuracy,
      avgReaction,
      masteredCount,
    };
  }, [activeProfile, excludedSet, masteryMap]);

  const settingsPercent = Math.round(
    (preferences.checkedSettingsIds.length / VALDEMAR_SETTINGS_GUIDE.length) * 100
  );

  return (
    <div className="space-y-6">
      {/* Hero Tactical Command Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[var(--surface)] via-[var(--surface)] to-amber-500/[0.09] p-6 shadow-xl sm:p-8">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Chip size="sm" color="accent" variant="soft">
                <Chip.Label className="font-semibold">
                  Profile: {activeProfile.name} ({activeProfile.fileName})
                </Chip.Label>
              </Chip>
              <Chip size="sm" color="success" variant="soft">
                <Chip.Label>100% Offline PWA · Tiếng Việt AOE4 chính thức</Chip.Label>
              </Chip>
            </div>

            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              Làm chủ bộ phím tắt <span className="text-amber-500">Valdemar</span> & Trí nhớ cơ bắp AOE IV
            </h1>

            <p className="text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              Lộ trình mở tự do 4 chế độ: <strong>Học tư duy chia đôi bàn phím</strong> →{" "}
              <strong>Luyện phản xạ phím đơn lẻ</strong> →{" "}
              <strong>Luyện 14 Combo thực chiến từ video</strong> →{" "}
              <strong>Luyện lưới Grid xây dựng & xin quân theo từng nền văn minh</strong>.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link href="/learn">
                <Button variant="primary" size="md" className="font-semibold">
                  <HugeiconsIcon icon={BookOpen01Icon} size={18} strokeWidth={2} />
                  Bắt đầu Học phím tắt
                </Button>
              </Link>
              <Link href="/solo">
                <Button variant="secondary" size="md" className="font-semibold">
                  <HugeiconsIcon icon={Target01Icon} size={18} strokeWidth={2} />
                  Luyện Đơn Lẻ ngay
                </Button>
              </Link>
              <Link href="/combo">
                <Button variant="outline" size="md" className="font-semibold">
                  <HugeiconsIcon icon={FlashIcon} size={18} strokeWidth={2} />
                  Luyện Combo
                </Button>
              </Link>
              {pwa.canInstall && (
                <Button
                  variant="tertiary"
                  size="md"
                  onPress={() => void pwa.installPwa()}
                  className="font-semibold"
                >
                  <HugeiconsIcon icon={Download01Icon} size={18} strokeWidth={2} />
                  Cài PWA Offline
                </Button>
              )}
            </div>
          </div>

          {/* Live Compact Telemetry Block */}
          <div className="grid grid-cols-2 gap-3 sm:w-80 lg:w-[340px]">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
              <div className="text-[11px] text-[var(--muted)]">Phím đang luyện</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-500">
                {stats.activeCommandCount}
              </div>
              <div className="text-[11px] text-[var(--muted)]">
                Đã thuộc: {stats.masteredCount}/{stats.activeCommandCount}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
              <div className="text-[11px] text-[var(--muted)]">Độ chính xác</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-500">
                {stats.totalAttempts > 0 ? `${stats.accuracy}%` : "—"}
              </div>
              <div className="text-[11px] text-[var(--muted)]">
                {stats.totalAttempts} lượt bấm
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
              <div className="text-[11px] text-[var(--muted)]">Phản xạ trung bình</div>
              <div className="mt-1 font-mono text-2xl font-bold text-sky-400">
                {stats.avgReaction > 0 ? `${stats.avgReaction}ms` : "—"}
              </div>
              <div className="text-[11px] text-[var(--muted)]">Mục tiêu &lt; 900ms</div>
            </div>
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-3.5">
              <div className="text-[11px] text-[var(--muted)]">Cài đặt Valdemar</div>
              <div className="mt-1 font-mono text-2xl font-bold text-violet-400">
                {settingsPercent}%
              </div>
              <ProgressBar
                aria-label="Tiến độ checklist cài đặt game"
                value={settingsPercent}
                size="sm"
                color="accent"
                className="mt-1"
              >
                <ProgressBar.Track>
                  <ProgressBar.Fill />
                </ProgressBar.Track>
              </ProgressBar>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Core Mode Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          {
            href: "/learn",
            badge: "Bước 0 · Nền tảng",
            title: "Học Phím Tắt & Cài Đặt",
            desc: "Checklist cài đặt game chuẩn Tiếng Việt AOE4, bản đồ phím tương tác trực quan & giáo trình minh họa từng bước 14 Combo.",
            icon: BookOpen01Icon,
            aoeIcon: "/assets/aoe4/buildings/town-center.png",
            color: "accent" as const,
            cta: "Mở bài học",
          },
          {
            href: "/solo",
            badge: "Cấp độ 1 · Đơn lẻ",
            title: "Luyện Phím Đơn Lẻ",
            desc: "Rèn phản xạ từng phím tắt thực chiến: chọn quân 1–4, TC phím 5, nhà quân 6–0, Ctrl+F/W/G/S, F1–F6, Caps Lock, Space, B/N, Mouse 5.",
            icon: Target01Icon,
            aoeIcon: "/assets/aoe4/units/knight.png",
            color: "warning" as const,
            cta: "Bắt đầu luyện đơn",
          },
          {
            href: "/combo",
            badge: "Cấp độ 2 · Thực chiến",
            title: "Luyện Combo Valdemar",
            desc: `Luyện trọn bộ ${resolvedCombos.length} chuỗi combo thực chiến: Xin dân không giật camera, Đảo góc máy, Proxy Base Ctrl+6, Kéo dân xây Tiền đồn, Delhi Thành lũy...`,
            icon: FlashIcon,
            aoeIcon: "/assets/aoe4/buildings/barracks.png",
            color: "success" as const,
            cta: "Vào đấu trường Combo",
          },
          {
            href: "/grid",
            badge: "Luyện Aegis · Civ & Đời I–IV",
            title: "Lưới Grid Xây Nhà & Quân",
            desc: "Luyện phản xạ thẻ lệnh 3×5 (Q-W-E-R-T / A-S-D-F-G / Z-X-C-V) theo Đời I–IV & 17 nền văn minh (Anh, Delhi, HRE, Rus, Mông Cổ, Đông La Mã, Nhật...).",
            icon: Grid02Icon,
            aoeIcon: "/assets/aoe4/buildings/keep.png",
            color: "default" as const,
            cta: "Luyện lưới Grid",
          },
        ].map((card) => (
          <Link key={card.href} href={card.href} className="group block h-full">
            <Card
              variant="default"
              className="flex h-full flex-col justify-between border border-[var(--border)] bg-[var(--surface)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-amber-400/60 group-hover:shadow-lg"
            >
              <Card.Header className="flex flex-row items-start justify-between gap-3 pb-2">
                <AoeIcon src={card.aoeIcon} alt={card.title} size={46} />
                <Chip size="sm" variant="soft" color={card.color}>
                  <Chip.Label>{card.badge}</Chip.Label>
                </Chip>
              </Card.Header>
              <Card.Content className="flex-1 space-y-1.5">
                <Card.Title className="text-base font-bold group-hover:text-amber-500 transition-colors">
                  {card.title}
                </Card.Title>
                <Card.Description className="text-xs leading-relaxed text-[var(--muted)]">
                  {card.desc}
                </Card.Description>
              </Card.Content>
              <Card.Footer className="pt-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-500">
                  <HugeiconsIcon icon={card.icon} size={15} strokeWidth={2} />
                  {card.cta}
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={14}
                    className="transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Card.Footer>
            </Card>
          </Link>
        ))}
      </section>

      {/* Interactive Overview Keyboard Preview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <HugeiconsIcon icon={Crown02Icon} size={20} className="text-amber-500" />
              Sơ đồ chia đôi bàn phím Valdemar (Live từ {activeProfile.fileName})
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Trái phím 5 là nhóm quân (1–4) & gọi quân cột trái (Ctrl+Q/A/Z) · Phím 5 khóa cứng cho Nhà chính · Phải phím 5 là nhà sản xuất (6–0) có ghi đè Proxy Base.
            </p>
          </div>
          <Link href="/profiles">
            <Button size="sm" variant="secondary">
              <HugeiconsIcon icon={SlidersHorizontalIcon} size={15} strokeWidth={2} />
              Đổi file .rkp / Loại trừ phím
            </Button>
          </Link>
        </div>

        <InteractiveKeyboard showZoneColors showValdemarHints compact />
      </section>

      {/* Highlight Signature Valdemar Combos */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold">
            <HugeiconsIcon icon={SparklesIcon} size={19} className="text-amber-500" />
            Combo thực chiến nổi bật trong video Valdemar
          </h2>
          <Link href="/combo" className="text-xs font-semibold text-amber-500 hover:underline">
            Xem tất cả {resolvedCombos.length} combo →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {resolvedCombos.slice(0, 6).map((combo) => (
            <Link
              key={combo.id}
              href={`/combo?id=${combo.id}`}
              className="group flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 transition-all hover:border-amber-400/50 hover:shadow-md"
            >
              <div className="flex items-start gap-3">
                <AoeIcon src={combo.heroIcon} alt={combo.titleVi} size={40} />
                <div>
                  <div className="font-semibold text-sm group-hover:text-amber-500 transition-colors">
                    {combo.titleVi}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-xs text-[var(--muted)]">
                    {combo.subtitleVi}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {combo.steps.map((step, i) => (
                  <span key={step.id} className="inline-flex items-center gap-1">
                    {i > 0 && <span className="text-[10px] text-[var(--muted)]">→</span>}
                    <KeycapBadge combo={step.primary} size="sm" />
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

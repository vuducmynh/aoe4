import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  parseRkpFile,
  diffRkpProfiles,
  resolveCommandCombos,
  getMainKeyToken,
  normalizeAoe4Combo,
  formatCodeForFeedback,
  isRecognizedAoe4KeyToken,
  analyzeProfileKeyOccupancy,
  filterFreeKeyEntries,
  INSPECTABLE_KEYS,
  analyzeProfileCompatibility,
  deriveProfileKeyboardOverlay,
  getRelatedBindingsForPhysicalKey,
} from "../index";
import { VALDY_DEFAULT_RKP_CONTENT } from "../data/valdy-default";
import {
  resolveComboLessons,
  VALDEMAR_COMBO_LESSONS,
  getComboSearchFields,
} from "../../curriculum/combos";
import { evaluatePracticeInput } from "../../practice/matcher";
import {
  shouldIgnorePracticeKeyEvent,
  preventBrowserDefaultForPractice,
} from "../../practice/input-guard";
import {
  DOUBLE_TAP_WINDOW_MS,
  EMPTY_STICKY_MODIFIERS,
  advanceRequeueTurn,
  clearRequeueItem,
  consumeStickyModifiers,
  createEmptyRequeueState,
  detectCombosFromSequence,
  evaluateLiveInspectorKey,
  getModifierFromCode,
  getPendingRequeueIds,
  hasAnyStickyModifier,
  pickNextAdaptiveItem,
  resolveInputAgainstProfile,
  scheduleRequeueMiss,
  selectDueRequeueItem,
  shouldTriggerRequeue,
  toggleStickyModifier,
  type InputSnapshot,
  type LiveDoubleTapTracker,
  type LiveSequenceStep,
} from "../../practice";
import {
  DEFAULT_PREFERENCES,
  VALDY_DEFAULT_PROFILE_ID,
  buildExcludedCommandsPatch,
  getExcludedCommandsForProfile,
  mergePreferencesWithDefaults,
} from "../../storage";
import { DEFAULT_DESKTOP_SIGNALS, resolveDeviceLayout } from "../../device";
import type { NormalizedKeyCombo } from "../types";
import {
  COMMANDS_CATALOG,
  getCommandSearchFields,
  getDefaultExcludedCommands,
  isSystemNoiseCommand,
} from "../../aoe4/commands-catalog";
import {
  CIVILIZATIONS,
  GRID_CONTEXTS,
  STANDARD_GRIDS,
  resolveContextTitleForCiv,
  resolveGridForCiv,
} from "../../aoe4/civ-grids";
import type { GridContextType } from "../../aoe4/types";
import { filterAndSortFuzzy } from "../../../shared/utils/fuzzy-search";
import {
  COMPACT_ANSI_MAIN_ROWS,
  COMPACT_ANSI_RIGHT_ROWS,
  COMPACT_MAIN_KEY_CODES,
  COMPACT_SECONDARY_KEY_CODES,
  COMPACT_ZONE_LEGEND,
  isKeyOnSecondaryLayer,
  MAIN_KEYBOARD_ROWS,
  NAV_CLUSTER_KEY_CODES,
  NAV_CLUSTER_ROWS,
  TABLET_MAIN_KEY_CODES,
  ZONE_LEGEND,
} from "../../../features/keyboard/keyboard-layout";

describe("RKP Parser & Curriculum Integration", () => {
  it("parses bundled Valdy.rkp accurately", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    assert.equal(profile.name, "Valdy");
    assert.equal(profile.fullyRemappable, false);

    // Core Valdemar bindings verified against Valdy.rkp
    assert.equal(profile.commandMap["select_all_town_centers"]?.primary?.signature, "Digit5");
    assert.equal(profile.commandMap["select_focus_capital"]?.primary?.signature, "Digit5:x2");
    assert.equal(profile.commandMap["select_focus_capital"]?.primary?.doubleTap, true);
    assert.equal(profile.commandMap["pick_all_keep"]?.primary?.signature, "ctrl+Digit5");
    assert.equal(profile.commandMap["pick_all_barracks"]?.primary?.signature, "Digit6");
    assert.equal(profile.commandMap["pick_next_idle_worker"]?.primary?.signature, "Backquote");
    assert.equal(
      profile.commandMap["pick_all_idle_villagers_in_radius"]?.primary?.signature,
      "ctrl+KeyD"
    );
    assert.equal(
      profile.commandMap["pick_all_idle_villagers_in_radius"]?.primary?.browserConflict,
      "browser-shortcut"
    );

    // Embedded Valdy default must stay byte-for-byte identical to downloadable public/profiles/Valdy.rkp
    const publicValdyRaw = fs.readFileSync(
      path.join(process.cwd(), "public", "profiles", "Valdy.rkp"),
      "utf8"
    );
    assert.equal(VALDY_DEFAULT_RKP_CONTENT, publicValdyRaw);
    assert.equal(profile.commandMap["pick_next_food_gatherer"]?.primary?.signature, "ctrl+KeyF");
    assert.equal(profile.commandMap["pick_next_wood_gatherer"]?.primary?.signature, "ctrl+KeyW");
    assert.equal(profile.commandMap["pick_next_monk"]?.primary?.signature, "CapsLock");
    assert.equal(profile.commandMap["pick_next_scout"]?.primary?.signature, "MouseX2");
    assert.equal(profile.commandMap["pick_next_scout"]?.primary?.mouseButton, 4);
    assert.equal(profile.commandMap["focus_event_cue"]?.primary?.signature, "Space");
    assert.equal(profile.commandMap["cancel_last_production_item"]?.primary?.signature, "KeyB");
    assert.equal(profile.commandMap["cancel_all_production_items"]?.primary?.signature, "KeyN");

    // Control group 5 must remain unbound in Valdy.rkp!
    assert.equal(profile.commandMap["hkgroup_select5"]?.primary, null);
    assert.equal(profile.commandMap["hkgroup_set5"]?.primary, null);
  });

  it("dynamically re-resolves combos when a custom .rkp modifies hotkeys", () => {
    const customText = VALDY_DEFAULT_RKP_CONTENT.replace(
      'command = "select_all_town_centers",\r\n\t\t\t\tkeycombos =  \r\n\t\t\t\t{\r\n\t\t\t\t\t \r\n\t\t\t\t\t{\r\n\t\t\t\t\t\tcombo = "5",',
      'command = "select_all_town_centers",\r\n\t\t\t\tkeycombos =  \r\n\t\t\t\t{\r\n\t\t\t\t\t \r\n\t\t\t\t\t{\r\n\t\t\t\t\t\tcombo = "H",'
    );
    const base = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const custom = parseRkpFile(customText, "Custom.rkp");

    assert.equal(resolveCommandCombos(custom, "select_all_town_centers")[0]?.signature, "KeyH");

    const diff = diffRkpProfiles(base, custom);
    assert.equal(diff.changed.some((d) => d.command === "select_all_town_centers"), true);

    const combos = resolveComboLessons(custom);
    const tcMacro = combos.find((c) => c.id === "macro-no-look-villager");
    assert.equal(tcMacro?.steps[0]?.primary?.signature, "KeyH");
  });

  it("evaluates single, modifier, double-tap, and mouse inputs cleanly", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");

    // 1. Standalone Ctrl hold should be ignored, not penalized
    const ctrlHold = evaluatePracticeInput({
      input: { code: "ControlLeft", isMouse: false, ctrl: true, shift: false, alt: false, timestamp: 1000 },
      acceptedCombos: resolveCommandCombos(profile, "pick_next_food_gatherer"),
      pendingDoubleTap: null,
    });
    assert.equal(ctrlHold.result.status, "ignore");

    // 2. Ctrl+F matches food gatherer
    const ctrlF = evaluatePracticeInput({
      input: { code: "KeyF", isMouse: false, ctrl: true, shift: false, alt: false, timestamp: 1050 },
      acceptedCombos: resolveCommandCombos(profile, "pick_next_food_gatherer"),
      pendingDoubleTap: null,
    });
    assert.equal(ctrlF.result.status, "correct");

    // 3. Double tap 5x2 for Capital TC
    const tap1 = evaluatePracticeInput({
      input: { code: "Digit5", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 2000 },
      acceptedCombos: resolveCommandCombos(profile, "select_focus_capital"),
      pendingDoubleTap: null,
    });
    assert.equal(tap1.result.status, "awaiting-double-tap");

    const tap2 = evaluatePracticeInput({
      input: { code: "Digit5", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 2250 },
      acceptedCombos: resolveCommandCombos(profile, "select_focus_capital"),
      pendingDoubleTap: tap1.nextDoubleTap,
    });
    assert.equal(tap2.result.status, "correct");

    // 4. Mouse 5 (button 4) matches Scout
    const mouse5 = evaluatePracticeInput({
      input: { code: "MouseX2", isMouse: true, mouseButton: 4, ctrl: false, shift: false, alt: false, timestamp: 3000 },
      acceptedCombos: resolveCommandCombos(profile, "pick_next_scout"),
      pendingDoubleTap: null,
    });
    assert.equal(mouse5.result.status, "correct");
  });

  it("supports unaccented Vietnamese, English, slang, and typo-tolerant fuzzy search + hides system noise", () => {
    const items = Object.values(COMMANDS_CATALOG);
    const byViNoAccent = filterAndSortFuzzy(items, "nha linh", (m) => getCommandSearchFields(m));
    assert.equal(byViNoAccent[0]?.command, "pick_all_barracks");

    const bySlang = filterAndSortFuzzy(items, "tc", (m) => getCommandSearchFields(m));
    assert.equal(bySlang.some((m) => m.command === "select_all_town_centers"), true);

    const byTypoEn = filterAndSortFuzzy(items, "barak", (m) => getCommandSearchFields(m));
    assert.equal(byTypoEn.some((m) => m.command === "pick_all_barracks"), true);

    const byProxy = filterAndSortFuzzy(items, "proxy", (m) => getCommandSearchFields(m));
    assert.equal(byProxy[0]?.command, "hkgroup_set6");

    // System noise detection
    assert.equal(isSystemNoiseCommand("apply_camera_location_1", "camera"), true);
    assert.equal(isSystemNoiseCommand("global_ability_1", "hud_game"), true);
    assert.equal(isSystemNoiseCommand("pick_all_barracks", "hud_unit_control"), false);
  });

  it("resolves all 21 Valdemar combos cleanly and enforces strict 1-to-1 icon integrity", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const resolved = resolveComboLessons(profile);
    assert.equal(resolved.length, 21);

    for (const combo of resolved) {
      assert.equal(
        combo.hasUnboundStep,
        false,
        `Combo "${combo.id}" has an unbound step on Valdy.rkp`
      );
      assert.ok(combo.steps.length >= 2, `Combo "${combo.id}" should have >= 2 steps`);
    }

    // Verify resource gatherer exact PNG icons
    assert.equal(
      COMMANDS_CATALOG["pick_next_food_gatherer"]?.icon,
      "/assets/aoe4/resources/food.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_next_wood_gatherer"]?.icon,
      "/assets/aoe4/resources/wood.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_next_gold_gatherer"]?.icon,
      "/assets/aoe4/resources/gold.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_next_stone_gatherer"]?.icon,
      "/assets/aoe4/resources/stone.png"
    );

    // Verify verified official UIArt.sga HUD & find-command icons
    assert.equal(
      COMMANDS_CATALOG["pick_next_idle_worker"]?.icon,
      "/assets/aoe4/hud/idle-villager.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_all_naval_military"]?.icon,
      "/assets/aoe4/hud/all-naval-military.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_all_military"]?.icon,
      "/assets/aoe4/hud/all-military.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_all_military_buildings"]?.icon,
      "/assets/aoe4/hud/military-buildings.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_all_economy_buildings"]?.icon,
      "/assets/aoe4/hud/economy-buildings.png"
    );
    assert.equal(
      COMMANDS_CATALOG["pick_all_research_buildings"]?.icon,
      "/assets/aoe4/buildings/university.png"
    );
    assert.equal(
      COMMANDS_CATALOG["focus_event_cue"]?.icon,
      "/assets/aoe4/hud/event-alert.png"
    );
    assert.equal(
      COMMANDS_CATALOG["cancel_last_production_item"]?.icon,
      "/assets/aoe4/abilities/cancel.png"
    );
    assert.equal(
      COMMANDS_CATALOG["cancel_all_production_items"]?.icon,
      "/assets/aoe4/abilities/cancel.png"
    );
    assert.equal(
      COMMANDS_CATALOG["minimap_cycle_zoom_level"]?.icon,
      "/assets/aoe4/hud/minimap-zoom.png"
    );
    assert.equal(
      COMMANDS_CATALOG["toggle_team_colours"]?.icon,
      "/assets/aoe4/hud/team-colors.png"
    );
    assert.equal(
      COMMANDS_CATALOG["return_villagers_to_work"]?.icon,
      "/assets/aoe4/abilities/return-all-to-work.png"
    );

    // Commands with genuinely NO official 1-to-1 icon in AOE4 UIArt.sga must remain icon-less
    const abstractCommands = [
      "pick_all_idle_military",
      "pick_next_idle_military",
      "select_all",
      "focus_selected",
      "subselect_next",
      "subselect_previous",
      "access_secondary_ui_panel",
      "hkgroup_set1",
      "hkgroup_set3",
      "hkgroup_set6",
      "hkgroup_focus1",
      "hkgroup_focus3",
      "hkgroup_add1",
      "hkgroup_add4",
      "hkgroup_remove_all",
    ];
    for (const cmd of abstractCommands) {
      assert.ok(COMMANDS_CATALOG[cmd], `Expected command "${cmd}" to exist in COMMANDS_CATALOG`);
      assert.equal(
        COMMANDS_CATALOG[cmd]?.icon,
        undefined,
        `Abstract command "${cmd}" must have no fake icon`
      );
    }

    // Every declared icon path must exist on disk under public/
    const publicDir = path.join(process.cwd(), "public");
    for (const meta of Object.values(COMMANDS_CATALOG)) {
      if (meta.icon) {
        const filePath = path.join(publicDir, meta.icon.replace(/^\//, ""));
        assert.equal(
          fs.existsSync(filePath),
          true,
          `Missing icon file for command ${meta.command}: ${meta.icon}`
        );
      }
    }
    for (const lesson of VALDEMAR_COMBO_LESSONS) {
      if (lesson.heroIcon) {
        const heroPath = path.join(publicDir, lesson.heroIcon.replace(/^\//, ""));
        assert.equal(
          fs.existsSync(heroPath),
          true,
          `Missing heroIcon for combo ${lesson.id}: ${lesson.heroIcon}`
        );
      }
      for (const step of lesson.steps) {
        if (step.icon) {
          const stepPath = path.join(publicDir, step.icon.replace(/^\//, ""));
          assert.equal(
            fs.existsSync(stepPath),
            true,
            `Missing step icon for ${lesson.id}/${step.id}: ${step.icon}`
          );
        }
      }
    }

    // System non-game key (Escape) is ignored cleanly when not expected
    const escRes = evaluatePracticeInput({
      input: { code: "Escape", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 4000 },
      acceptedCombos: resolveCommandCombos(profile, "select_all_town_centers"),
      pendingDoubleTap: null,
    });
    assert.equal(escRes.result.status, "ignore");
  });
});

describe("Device Layout Detector", () => {
  it("resolves Desktop 1280x800 cleanly from DEFAULT_DESKTOP_SIGNALS", () => {
    const profile = resolveDeviceLayout(DEFAULT_DESKTOP_SIGNALS);
    assert.deepEqual(profile, {
      viewportClass: "desktop",
      orientation: "landscape",
      isCoarsePointer: false,
      hasHover: true,
      inputModality: "keyboard",
      keyboardSurface: "tkl-desktop",
      navPlacement: "top-full",
      showDesktopShortcuts: true,
      canUseKeyboardLock: true,
      hideGridKeyboard: false,
    });
  });

  it("resolves iPad Portrait 768x1024 for both touch and keyboard modalities", () => {
    const touchProfile = resolveDeviceLayout({
      width: 768,
      height: 1024,
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardLockSupported: false,
    });
    assert.deepEqual(touchProfile, {
      viewportClass: "tablet",
      orientation: "portrait",
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardSurface: "ansi-tablet",
      navPlacement: "top-compact",
      showDesktopShortcuts: false,
      canUseKeyboardLock: false,
      hideGridKeyboard: false,
    });

    const keyboardProfile = resolveDeviceLayout({
      width: 768,
      height: 1024,
      isCoarsePointer: true,
      hasHover: true,
      inputModality: "keyboard",
      keyboardLockSupported: true,
    });
    assert.deepEqual(keyboardProfile, {
      viewportClass: "tablet",
      orientation: "portrait",
      isCoarsePointer: true,
      hasHover: true,
      inputModality: "keyboard",
      keyboardSurface: "ansi-tablet",
      navPlacement: "top-compact",
      showDesktopShortcuts: true,
      canUseKeyboardLock: true,
      hideGridKeyboard: false,
    });
  });

  it("resolves iPad Landscape 1024x768", () => {
    const touchProfile = resolveDeviceLayout({
      width: 1024,
      height: 768,
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardLockSupported: false,
    });
    assert.deepEqual(touchProfile, {
      viewportClass: "desktop",
      orientation: "landscape",
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardSurface: "tkl-desktop",
      navPlacement: "top-full",
      showDesktopShortcuts: false,
      canUseKeyboardLock: false,
      hideGridKeyboard: false,
    });

    const keyboardProfile = resolveDeviceLayout({
      width: 1024,
      height: 768,
      isCoarsePointer: false,
      hasHover: true,
      inputModality: "keyboard",
      keyboardLockSupported: true,
    });
    assert.equal(keyboardProfile.viewportClass, "desktop");
    assert.equal(keyboardProfile.orientation, "landscape");
    assert.equal(keyboardProfile.keyboardSurface, "tkl-desktop");
    assert.equal(keyboardProfile.navPlacement, "top-full");
    assert.equal(keyboardProfile.showDesktopShortcuts, true);
    assert.equal(keyboardProfile.canUseKeyboardLock, true);
    assert.equal(keyboardProfile.hideGridKeyboard, false);
  });

  it("resolves Phone Portrait 390x844 to ansi-compact with touch-only hideGridKeyboard", () => {
    const touchProfile = resolveDeviceLayout({
      width: 390,
      height: 844,
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardLockSupported: false,
    });
    assert.deepEqual(touchProfile, {
      viewportClass: "phone",
      orientation: "portrait",
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardSurface: "ansi-compact",
      navPlacement: "bottom",
      showDesktopShortcuts: false,
      canUseKeyboardLock: false,
      hideGridKeyboard: true,
    });

    const keyboardProfile = resolveDeviceLayout({
      width: 390,
      height: 844,
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "keyboard",
      keyboardLockSupported: false,
    });
    assert.deepEqual(keyboardProfile, {
      viewportClass: "phone",
      orientation: "portrait",
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "keyboard",
      keyboardSurface: "ansi-compact",
      navPlacement: "bottom",
      showDesktopShortcuts: true,
      canUseKeyboardLock: false,
      hideGridKeyboard: false,
    });
  });

  it("resolves Phone Landscape 844x390 and tablet-sm breakpoint boundaries to ansi-tablet", () => {
    const phoneLandscape = resolveDeviceLayout({
      width: 844,
      height: 390,
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardLockSupported: false,
    });
    assert.deepEqual(phoneLandscape, {
      viewportClass: "tablet",
      orientation: "landscape",
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardSurface: "ansi-tablet",
      navPlacement: "top-compact",
      showDesktopShortcuts: false,
      canUseKeyboardLock: false,
      hideGridKeyboard: false,
    });

    const tabletSm = resolveDeviceLayout({
      width: 640,
      height: 900,
      isCoarsePointer: true,
      hasHover: false,
      inputModality: "touch",
      keyboardLockSupported: false,
    });
    assert.equal(tabletSm.viewportClass, "tablet-sm");
    assert.equal(tabletSm.orientation, "portrait");
    assert.equal(tabletSm.keyboardSurface, "ansi-tablet");
    assert.equal(tabletSm.navPlacement, "bottom");
    assert.equal(tabletSm.hideGridKeyboard, false);
  });
});

describe("ANSI Keyboard Layout Integrity", () => {
  it("sums every COMPACT_ANSI_MAIN_ROWS row to 11.0 ± 0.01 and every COMPACT_ANSI_RIGHT_ROWS row to 4.0 ± 0.01", () => {
    assert.equal(COMPACT_ANSI_MAIN_ROWS.length, 6);
    for (const [idx, row] of COMPACT_ANSI_MAIN_ROWS.entries()) {
      const sum = row.reduce((acc, spec) => acc + (spec.width ?? 1), 0);
      assert.ok(
        Math.abs(sum - 11.0) <= 0.01,
        `COMPACT_ANSI_MAIN_ROWS[${idx}] width sum expected 11.0 ± 0.01, got ${sum}`
      );
    }

    assert.equal(COMPACT_ANSI_RIGHT_ROWS.length, 6);
    for (const [idx, row] of COMPACT_ANSI_RIGHT_ROWS.entries()) {
      const sum = row.reduce((acc, spec) => acc + (spec.width ?? 1), 0);
      assert.ok(
        Math.abs(sum - 4.0) <= 0.01,
        `COMPACT_ANSI_RIGHT_ROWS[${idx}] width sum expected 4.0 ± 0.01, got ${sum}`
      );
    }
  });

  it("covers 100% of real TKL keys across compact main + secondary layers with SSOT metadata", () => {
    const baseSpecMap = new Map(
      [...MAIN_KEYBOARD_ROWS, ...NAV_CLUSTER_ROWS]
        .flat()
        .filter((spec) => !spec.isSpacer && spec.code !== "__fn")
        .map((spec) => [spec.code, spec])
    );

    assert.equal(COMPACT_MAIN_KEY_CODES.has("__layer_toggle"), false);

    // Compact main & secondary sets must be disjoint
    for (const code of COMPACT_MAIN_KEY_CODES) {
      assert.equal(
        COMPACT_SECONDARY_KEY_CODES.has(code),
        false,
        `Key "${code}" duplicated between compact main and secondary layers`
      );
    }

    const compactUnion = new Set([
      ...COMPACT_MAIN_KEY_CODES,
      ...COMPACT_SECONDARY_KEY_CODES,
    ]);

    for (const code of baseSpecMap.keys()) {
      assert.equal(
        compactUnion.has(code),
        true,
        `Real TKL key "${code}" missing from compact main + secondary union`
      );
    }
    assert.equal(compactUnion.size, baseSpecMap.size);

    // Metadata SSOT check (label, subLabel, zone, valdemarHint match MAIN_KEYBOARD_ROWS)
    for (const spec of [...COMPACT_ANSI_MAIN_ROWS, ...COMPACT_ANSI_RIGHT_ROWS].flat()) {
      if (spec.isSpacer || spec.code === "__layer_toggle") continue;
      const base = baseSpecMap.get(spec.code);
      assert.ok(base, `Unexpected compact key code "${spec.code}"`);
      assert.equal(spec.label, base.label);
      assert.equal(spec.subLabel, base.subLabel);
      assert.equal(spec.zone, base.zone);
      assert.equal(spec.valdemarHint, base.valdemarHint);
    }

    // Tablet & Nav key code sets
    assert.equal(TABLET_MAIN_KEY_CODES.has("Digit5"), true);
    assert.equal(TABLET_MAIN_KEY_CODES.has("F12"), true);
    assert.equal(TABLET_MAIN_KEY_CODES.has("PageDown"), false);
    assert.equal(NAV_CLUSTER_KEY_CODES.has("PageDown"), true);
    assert.equal(NAV_CLUSTER_KEY_CODES.has("ArrowUp"), true);
    assert.equal(NAV_CLUSTER_KEY_CODES.has("Digit5"), false);

    // Compact zone legend preserves all zones/dotClasses with concise labels
    assert.equal(COMPACT_ZONE_LEGEND.length, ZONE_LEGEND.length);
    assert.deepEqual(
      COMPACT_ZONE_LEGEND.map((z) => z.labelVi),
      ["1–4 Quân", "5 TC", "6–0 Nhà", "F1–F6", "Ctrl", "Ngón cái"]
    );
  });

  it("classifies secondary-layer keys accurately for each surfaceMode", () => {
    assert.equal(isKeyOnSecondaryLayer("ansi-compact", "PageDown"), true);
    assert.equal(isKeyOnSecondaryLayer("ansi-compact", "F9"), true);
    assert.equal(isKeyOnSecondaryLayer("ansi-compact", "Enter"), true);
    assert.equal(isKeyOnSecondaryLayer("ansi-compact", "Numpad1"), true);
    assert.equal(isKeyOnSecondaryLayer("ansi-compact", "Digit5"), false);
    assert.equal(isKeyOnSecondaryLayer("ansi-compact", "MouseX2"), false);

    assert.equal(isKeyOnSecondaryLayer("ansi-tablet", "PageDown"), true);
    assert.equal(isKeyOnSecondaryLayer("ansi-tablet", "F12"), false);
    assert.equal(isKeyOnSecondaryLayer("ansi-tablet", "Digit5"), false);

    assert.equal(isKeyOnSecondaryLayer("tkl-desktop", "PageDown"), false);
    assert.equal(isKeyOnSecondaryLayer("tkl-desktop", "F9"), false);
  });
});

describe("Sticky Modifiers & Missing Modifier Feedback", () => {
  it("maps modifier key codes and toggles sticky modifier state immutably", () => {
    assert.equal(getModifierFromCode("ControlLeft"), "ctrl");
    assert.equal(getModifierFromCode("ControlRight"), "ctrl");
    assert.equal(getModifierFromCode("ShiftLeft"), "shift");
    assert.equal(getModifierFromCode("ShiftRight"), "shift");
    assert.equal(getModifierFromCode("AltLeft"), "alt");
    assert.equal(getModifierFromCode("AltRight"), "alt");
    assert.equal(getModifierFromCode("KeyF"), null);
    assert.equal(getModifierFromCode("MetaLeft"), null);

    assert.equal(hasAnyStickyModifier(EMPTY_STICKY_MODIFIERS), false);

    const withCtrl = toggleStickyModifier(EMPTY_STICKY_MODIFIERS, "ctrl");
    assert.deepEqual(withCtrl, { ctrl: true, shift: false, alt: false });
    assert.deepEqual(EMPTY_STICKY_MODIFIERS, { ctrl: false, shift: false, alt: false });
    assert.equal(hasAnyStickyModifier(withCtrl), true);

    const withCtrlShift = toggleStickyModifier(withCtrl, "shift");
    assert.deepEqual(withCtrlShift, { ctrl: true, shift: true, alt: false });

    const withShiftOnly = toggleStickyModifier(withCtrlShift, "ctrl");
    assert.deepEqual(withShiftOnly, { ctrl: false, shift: true, alt: false });

    const cleared = toggleStickyModifier(withShiftOnly, "shift");
    assert.deepEqual(cleared, EMPTY_STICKY_MODIFIERS);
    assert.equal(hasAnyStickyModifier(cleared), false);
  });

  it("consumes sticky modifiers into InputSnapshot and auto-resets state", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const latched = toggleStickyModifier(EMPTY_STICKY_MODIFIERS, "ctrl");

    const consumed = consumeStickyModifiers(latched, {
      code: "KeyF",
      timestamp: 5000,
    });
    assert.deepEqual(consumed.snapshot, {
      code: "KeyF",
      isMouse: false,
      ctrl: true,
      shift: false,
      alt: false,
      timestamp: 5000,
    });
    assert.deepEqual(consumed.nextState, EMPTY_STICKY_MODIFIERS);
    assert.equal(hasAnyStickyModifier(consumed.nextState), false);

    // Consumed snapshot matches Ctrl+F in matcher
    const firstTap = evaluatePracticeInput({
      input: consumed.snapshot,
      acceptedCombos: resolveCommandCombos(profile, "pick_next_food_gatherer"),
      pendingDoubleTap: null,
    });
    assert.equal(firstTap.result.status, "correct");

    // Next tap using auto-reset state no longer carries Ctrl
    const secondConsumed = consumeStickyModifiers(consumed.nextState, {
      code: "KeyF",
      timestamp: 5500,
    });
    assert.equal(secondConsumed.snapshot.ctrl, false);
    const secondTap = evaluatePracticeInput({
      input: secondConsumed.snapshot,
      acceptedCombos: resolveCommandCombos(profile, "pick_next_food_gatherer"),
      pendingDoubleTap: null,
    });
    assert.equal(secondTap.result.status, "wrong");
    if (secondTap.result.status === "wrong") {
      assert.deepEqual(secondTap.result.missingModifiers, ["Ctrl"]);
    }

    // Mouse input consumption with sticky Shift+Alt also auto-resets
    const shiftAlt = toggleStickyModifier(
      toggleStickyModifier(EMPTY_STICKY_MODIFIERS, "shift"),
      "alt"
    );
    const mouseConsumed = consumeStickyModifiers(shiftAlt, {
      code: "MouseX2",
      isMouse: true,
      mouseButton: 4,
      timestamp: 6000,
    });
    assert.deepEqual(mouseConsumed.snapshot, {
      code: "MouseX2",
      isMouse: true,
      mouseButton: 4,
      ctrl: false,
      shift: true,
      alt: true,
      timestamp: 6000,
    });
    assert.deepEqual(mouseConsumed.nextState, EMPTY_STICKY_MODIFIERS);
  });

  it("reports missingModifiers on wrong input only when main key/mouse matches and modifiers are missing", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");

    // Pressing KeyF for Ctrl+F -> wrong with missingModifiers: ["Ctrl"]
    const missingCtrl = evaluatePracticeInput({
      input: { code: "KeyF", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 1000 },
      acceptedCombos: resolveCommandCombos(profile, "pick_next_food_gatherer"),
      pendingDoubleTap: null,
    });
    assert.equal(missingCtrl.result.status, "wrong");
    if (missingCtrl.result.status === "wrong") {
      assert.deepEqual(missingCtrl.result.missingModifiers, ["Ctrl"]);
    }

    // Pressing wrong main key KeyG for Ctrl+F -> wrong without missingModifiers
    const wrongMainKey = evaluatePracticeInput({
      input: { code: "KeyG", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 1100 },
      acceptedCombos: resolveCommandCombos(profile, "pick_next_food_gatherer"),
      pendingDoubleTap: null,
    });
    assert.equal(wrongMainKey.result.status, "wrong");
    if (wrongMainKey.result.status === "wrong") {
      assert.equal(wrongMainKey.result.missingModifiers, undefined);
      assert.equal("missingModifiers" in wrongMainKey.result, false);
    }

    // Pressing extra modifier Ctrl+5 for plain Digit5 -> wrong without missingModifiers
    const extraModifier = evaluatePracticeInput({
      input: { code: "Digit5", isMouse: false, ctrl: true, shift: false, alt: false, timestamp: 1200 },
      acceptedCombos: resolveCommandCombos(profile, "select_all_town_centers"),
      pendingDoubleTap: null,
    });
    assert.equal(extraModifier.result.status, "wrong");
    if (extraModifier.result.status === "wrong") {
      assert.equal(extraModifier.result.missingModifiers, undefined);
      assert.equal("missingModifiers" in extraModifier.result, false);
    }

    // Multi-modifier combo (Ctrl+Shift+Alt+KeyA)
    const multiModCombo: NormalizedKeyCombo = {
      raw: "Control+Shift+Alt+A",
      code: "KeyA",
      tokens: ["Ctrl", "Shift", "Alt", "A"],
      displayLabel: "Ctrl + Shift + Alt + A",
      shortLabel: "Ctrl+Shift+Alt+A",
      ctrl: true,
      shift: true,
      alt: true,
      doubleTap: false,
      isMouse: false,
      signature: "ctrl+shift+alt+KeyA",
    };

    const missingAllThree = evaluatePracticeInput({
      input: { code: "KeyA", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 1300 },
      acceptedCombos: [multiModCombo],
      pendingDoubleTap: null,
    });
    assert.equal(missingAllThree.result.status, "wrong");
    if (missingAllThree.result.status === "wrong") {
      assert.deepEqual(missingAllThree.result.missingModifiers, ["Ctrl", "Shift", "Alt"]);
    }

    const missingShiftAlt = evaluatePracticeInput({
      input: { code: "KeyA", isMouse: false, ctrl: true, shift: false, alt: false, timestamp: 1400 },
      acceptedCombos: [multiModCombo],
      pendingDoubleTap: null,
    });
    assert.equal(missingShiftAlt.result.status, "wrong");
    if (missingShiftAlt.result.status === "wrong") {
      assert.deepEqual(missingShiftAlt.result.missingModifiers, ["Shift", "Alt"]);
    }

    // Mouse button combo missing Ctrl
    const ctrlMouseCombo: NormalizedKeyCombo = {
      raw: "Control+MouseX2",
      code: "MouseX2",
      tokens: ["Ctrl", "Mouse 5"],
      displayLabel: "Ctrl + Mouse 5",
      shortLabel: "Ctrl+M5",
      ctrl: true,
      shift: false,
      alt: false,
      doubleTap: false,
      isMouse: true,
      mouseButton: 4,
      signature: "ctrl+MouseX2",
    };

    const missingMouseCtrl = evaluatePracticeInput({
      input: { code: "MouseX2", isMouse: true, mouseButton: 4, ctrl: false, shift: false, alt: false, timestamp: 1500 },
      acceptedCombos: [ctrlMouseCombo],
      pendingDoubleTap: null,
    });
    assert.equal(missingMouseCtrl.result.status, "wrong");
    if (missingMouseCtrl.result.status === "wrong") {
      assert.deepEqual(missingMouseCtrl.result.missingModifiers, ["Ctrl"]);
    }
  });
});

describe("Phase 2 Bug-Hunter Regression Suite", () => {
  it("respects explicit unbinds in resolveCommandCombos without leaking gridCommandMap", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");

    // Valdemar explicitly unbound control group 5 in bindingGroups; must NOT resurrect from fullyRemappableBindingGroups
    assert.deepEqual(resolveCommandCombos(profile, "hkgroup_select5"), []);
    assert.deepEqual(resolveCommandCombos(profile, "hkgroup_set5"), []);
    assert.deepEqual(resolveCommandCombos(profile, "hkgroup_focus5"), []);
    assert.deepEqual(resolveCommandCombos(profile, "hkgroup_add5"), []);
    assert.deepEqual(resolveCommandCombos(profile, "pick_next_town"), []);

    // Grid-only commands absent from commandMap still resolve via gridCommandMap
    assert.equal(resolveCommandCombos(profile, "build_house")[0]?.signature, "KeyQ");
    assert.equal(resolveCommandCombos(profile, "train_villager")[0]?.signature, "KeyQ");

    // Custom .rkp explicitly unbinding pick_all_keep marks Delhi combo as hasUnboundStep
    const unboundKeepText = VALDY_DEFAULT_RKP_CONTENT.replace(
      'command = "pick_all_keep",\r\n\t\t\t\tkeycombos =  \r\n\t\t\t\t{\r\n\t\t\t\t\t \r\n\t\t\t\t\t{\r\n\t\t\t\t\t\tcombo = "Control+5",',
      'command = "pick_all_keep",\r\n\t\t\t\tkeycombos =  \r\n\t\t\t\t{\r\n\t\t\t\t\t \r\n\t\t\t\t\t{\r\n\t\t\t\t\t\tcombo = "",'
    );
    const custom = parseRkpFile(unboundKeepText, "NoKeep.rkp");
    assert.deepEqual(resolveCommandCombos(custom, "pick_all_keep"), []);
    const combos = resolveComboLessons(custom);
    const delhi = combos.find((c) => c.id === "delhi-village-fortress");
    assert.equal(delhi?.hasUnboundStep, true);
  });

  it("parses spaces-formatted, same-line brace, commented, and reordered .rkp files accurately", () => {
    const spacesReorderedRkp = `
      -- Custom exported profile with spaces and reordered fields
      profile = {
        name = "SpacesPro",
        classicKeys = false,
        fullyRemappable = false,
        bindingGroups = {
          hud_unit_control = {
            {
              keycombos = {
                {
                  repeatCount = 1,
                  event = "Press",
                  combo = "5",
                },
              },
              command = "select_focus_capital",
            },
            {
              command = "select_all_town_centers",
              keycombos = {
                { combo = "H", repeatCount = -1, event = "Press" },
              },
            },
          },
        },
      }
    `;
    const parsed = parseRkpFile(spacesReorderedRkp, "spaces.rkp");
    assert.equal(parsed.name, "SpacesPro");
    const cap = resolveCommandCombos(parsed, "select_focus_capital");
    assert.equal(cap.length, 1);
    assert.equal(cap[0]?.doubleTap, true);
    assert.equal(cap[0]?.signature, "Digit5:x2");
    assert.equal(resolveCommandCombos(parsed, "select_all_town_centers")[0]?.signature, "KeyH");
  });

  it("rejects malformed or empty-binding .rkp files", () => {
    const emptyBindingsRkp = `
      profile = {
        name = "Empty",
        bindingGroups = {
          hud_unit_control = {
            {
              command = "select_all_town_centers",
              keycombos = {
                { combo = "", event = "Press", repeatCount = -1 },
              },
            },
          },
        },
      }
    `;
    assert.throws(
      () => parseRkpFile(emptyBindingsRkp, "empty.rkp"),
      /Tệp \.rkp không chứa phím tắt hợp lệ\./
    );
  });

  it("keeps fullyRemappable=true commandMap and diffRkpProfiles cleanly scoped without grid explosion", () => {
    const base = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const fullText = VALDY_DEFAULT_RKP_CONTENT.replace(
      "\tfullyRemappable = false,",
      "\tfullyRemappable = true,"
    );
    const full = parseRkpFile(fullText, "ValdyFull.rkp");

    assert.equal(full.fullyRemappable, true);
    // commandMap stays scoped to global groups (~293) instead of exploding to 1,296 grid commands
    assert.ok(
      Object.keys(full.commandMap).length < 400,
      `Expected scoped commandMap, got ${Object.keys(full.commandMap).length}`
    );
    // Grid commands still live in gridCommandMap and resolve cleanly
    assert.ok(Object.keys(full.gridCommandMap).length > 1000);
    assert.equal(resolveCommandCombos(full, "build_house")[0]?.signature, "KeyQ");

    // Diff against Valdy.rkp must not flood with 1,000+ bogus grid diffs
    const diff = diffRkpProfiles(base, full);
    assert.ok(
      diff.totalDifferences < 60,
      `Expected clean global diff, got ${diff.totalDifferences}`
    );
  });

  it("normalizes Numpad operators and exposes SSOT getMainKeyToken & getComboSearchFields", () => {
    const numAdd = normalizeAoe4Combo("NumpadAdd");
    assert.equal(numAdd?.code, "NumpadAdd");
    assert.equal(numAdd?.shortLabel, "Num+");
    assert.equal(formatCodeForFeedback({ code: "NumpadAdd" }), "Num +");

    const numEnter = normalizeAoe4Combo("NumpadEnter");
    assert.equal(numEnter?.code, "NumpadEnter");
    assert.equal(numEnter?.shortLabel, "Num↵");
    assert.equal(formatCodeForFeedback({ code: "NumpadEnter" }), "Num Enter");

    assert.equal(normalizeAoe4Combo("NumpadSubtract")?.shortLabel, "Num-");
    assert.equal(normalizeAoe4Combo("NumpadMultiply")?.shortLabel, "Num*");
    assert.equal(normalizeAoe4Combo("NumpadDivide")?.shortLabel, "Num/");
    assert.equal(normalizeAoe4Combo("NumpadDecimal")?.shortLabel, "Num.");

    assert.equal(getMainKeyToken(normalizeAoe4Combo("Control+F")), "F");
    assert.equal(getMainKeyToken(normalizeAoe4Combo("5", 1)), "5");
    assert.equal(getMainKeyToken(normalizeAoe4Combo("Alt")), "Alt");
    assert.equal(getMainKeyToken(null), "");

    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const tcCombo = resolveComboLessons(profile).find(
      (c) => c.id === "macro-no-look-villager"
    )!;
    const fields = getComboSearchFields(tcCombo);
    assert.equal(fields[0], tcCombo.titleVi);
    assert.equal(fields.includes("5"), true);
    assert.equal(fields.includes("Q"), true);
  });

  it("handles standalone modifiers, MouseWheel distinction, empty codes, and singleton EMPTY_STICKY_MODIFIERS", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const orbitCombos = resolveCommandCombos(profile, "orbit");
    assert.equal(orbitCombos[0]?.code, "AltLeft");

    // Physical AltLeft keydown (alt: true) matches standalone Alt target
    const altPhys = evaluatePracticeInput({
      input: { code: "AltLeft", isMouse: false, ctrl: false, shift: false, alt: true, timestamp: 1000 },
      acceptedCombos: orbitCombos,
      pendingDoubleTap: null,
    });
    assert.equal(altPhys.result.status, "correct");

    // Physical AltRight keydown also matches standalone Alt
    const altRight = evaluatePracticeInput({
      input: { code: "AltRight", isMouse: false, ctrl: false, shift: false, alt: true, timestamp: 1100 },
      acceptedCombos: orbitCombos,
      pendingDoubleTap: null,
    });
    assert.equal(altRight.result.status, "correct");

    // Virtual Alt click (alt: false) matches standalone Alt
    const altVirtual = evaluatePracticeInput({
      input: { code: "AltLeft", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 1200 },
      acceptedCombos: orbitCombos,
      pendingDoubleTap: null,
    });
    assert.equal(altVirtual.result.status, "correct");

    // Holding extra Ctrl+Alt does NOT match standalone Alt (ignored as non-matching modifier)
    const ctrlAlt = evaluatePracticeInput({
      input: { code: "AltLeft", isMouse: false, ctrl: true, shift: false, alt: true, timestamp: 1300 },
      acceptedCombos: orbitCombos,
      pendingDoubleTap: null,
    });
    assert.equal(ctrlAlt.result.status, "ignore");

    // MouseWheelDown must NOT match MouseWheelUp
    const wheelUp = normalizeAoe4Combo("MouseWheelUp")!;
    const wheelMismatch = evaluatePracticeInput({
      input: { code: "MouseWheelDown", isMouse: true, ctrl: false, shift: false, alt: false, timestamp: 1400 },
      acceptedCombos: [wheelUp],
      pendingDoubleTap: null,
    });
    assert.equal(wheelMismatch.result.status, "wrong");

    // Empty / Unidentified codes are ignored cleanly
    const emptyCode = evaluatePracticeInput({
      input: { code: "", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 1500 },
      acceptedCombos: orbitCombos,
      pendingDoubleTap: null,
    });
    assert.equal(emptyCode.result.status, "ignore");

    const unidCode = evaluatePracticeInput({
      input: { code: "Unidentified", isMouse: false, ctrl: false, shift: false, alt: false, timestamp: 1600 },
      acceptedCombos: orbitCombos,
      pendingDoubleTap: null,
    });
    assert.equal(unidCode.result.status, "ignore");

    // consumeStickyModifiers & toggling back to off return exact singleton EMPTY_STICKY_MODIFIERS
    const latched = toggleStickyModifier(EMPTY_STICKY_MODIFIERS, "ctrl");
    const consumed = consumeStickyModifiers(latched, { code: "KeyF", timestamp: 2000 });
    assert.strictEqual(consumed.nextState, EMPTY_STICKY_MODIFIERS);
    const untoggled = toggleStickyModifier(latched, "ctrl");
    assert.strictEqual(untoggled, EMPTY_STICKY_MODIFIERS);
  });

  it("guards Ctrl+K with !alt, blocks Enter/Slash/Quote/Arrows, and handles pure punctuation fuzzy queries", () => {
    const ctrlAltK = normalizeAoe4Combo("Control+Alt+K")!;
    const makeKeyEvent = (overrides: Partial<KeyboardEvent>) => {
      let prevented = false;
      const evt = {
        code: "KeyK",
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        metaKey: false,
        target: null,
        preventDefault: () => {
          prevented = true;
        },
        ...overrides,
      } as unknown as KeyboardEvent;
      return { evt, isPrevented: () => prevented };
    };

    // Plain Ctrl+K should still be ignored (open QuickSearch) when target is Ctrl+Alt+K
    const plainCtrlK = makeKeyEvent({ code: "KeyK", ctrlKey: true });
    assert.equal(shouldIgnorePracticeKeyEvent(plainCtrlK.evt, [ctrlAltK]), true);

    // Unidentified code is ignored by input guard
    const unid = makeKeyEvent({ code: "Unidentified" });
    assert.equal(shouldIgnorePracticeKeyEvent(unid.evt, [ctrlAltK]), true);

    // Enter, Slash, Quote, ArrowUp, ArrowDown prevent default during practice (with skipIgnoreCheck)
    for (const code of ["Enter", "Slash", "Quote", "ArrowUp", "ArrowDown"]) {
      const k = makeKeyEvent({ code });
      preventBrowserDefaultForPractice(k.evt, [], true);
      assert.equal(k.isPrevented(), true, `Expected ${code} to call preventDefault`);
    }

    // Pure punctuation fuzzy search must NOT match every item
    const items = [
      { id: "tc", fields: ["Chọn tất cả Nhà chính", "5"] },
      { id: "idle-mil", fields: ["Xoay vòng quân nhàn rỗi", ","] },
    ];
    const commaResults = filterAndSortFuzzy(items, ",", (i) => i.fields);
    assert.deepEqual(
      commaResults.map((r) => r.id),
      ["idle-mil"]
    );
    const bangResults = filterAndSortFuzzy(items, "!!!", (i) => i.fields);
    assert.deepEqual(bangResults, []);
  });
});

describe("AOE4 Ground-Truth Grid & 25-Civ Integrity Suite", () => {
  const publicDir = path.join(process.cwd(), "public");

  it("includes Standard + all 25 playable civs with existing flag PNGs and all 22 real contexts", () => {
    const expectedCivCodes = [
      "standard",
      "en",
      "fr",
      "hr",
      "ru",
      "ch",
      "mo",
      "ab",
      "de",
      "ot",
      "ma",
      "by",
      "ja",
      "ay",
      "je",
      "zx",
      "od",
      "hl",
      "kt",
      "goldenhorde",
      "macedonian",
      "sengoku",
      "tughlaq",
      "jindynasty",
      "sco",
      "vik",
    ];
    assert.equal(CIVILIZATIONS.length, 26);
    const actualCodes = new Set(CIVILIZATIONS.map((c) => c.code));
    for (const code of expectedCivCodes) {
      assert.equal(actualCodes.has(code), true, `Missing civ "${code}"`);
    }

    for (const civ of CIVILIZATIONS) {
      const flagPath = path.join(publicDir, civ.flag.replace(/^\//, ""));
      assert.equal(
        fs.existsSync(flagPath),
        true,
        `Missing flag PNG for civ "${civ.code}": ${civ.flag}`
      );
    }

    const expectedContexts: GridContextType[] = [
      "villager-card",
      "build-age-1",
      "build-age-2",
      "build-age-3",
      "build-age-4",
      "infantry-field-build",
      "town-center",
      "barracks",
      "archery-range",
      "stable",
      "siege-workshop",
      "siege-upgrades",
      "blacksmith",
      "mill",
      "lumber-camp",
      "mining-camp",
      "monastery",
      "market",
      "university",
      "keep",
      "dock",
      "dock-upgrades",
    ];
    assert.equal(GRID_CONTEXTS.length, 22);
    for (const ctxId of expectedContexts) {
      assert.ok(
        GRID_CONTEXTS.some((c) => c.id === ctxId),
        `Missing GRID_CONTEXTS entry for "${ctxId}"`
      );
      assert.ok(
        Array.isArray(STANDARD_GRIDS[ctxId]) && STANDARD_GRIDS[ctxId].length > 0,
        `Missing or empty STANDARD_GRIDS["${ctxId}"]`
      );
    }
  });

  it("verifies EVERY icon in GRID_CONTEXTS, STANDARD_GRIDS, and all civ overrides exists on disk", () => {
    for (const ctx of GRID_CONTEXTS) {
      if (ctx.icon) {
        const iconPath = path.join(publicDir, ctx.icon.replace(/^\//, ""));
        assert.equal(
          fs.existsSync(iconPath),
          true,
          `Missing context icon for "${ctx.id}": ${ctx.icon}`
        );
      }
    }

    for (const [ctxId, slots] of Object.entries(STANDARD_GRIDS)) {
      for (const slot of slots) {
        if (slot.icon) {
          const iconPath = path.join(publicDir, slot.icon.replace(/^\//, ""));
          assert.equal(
            fs.existsSync(iconPath),
            true,
            `Missing standard slot icon for ${ctxId}/${slot.id}: ${slot.icon}`
          );
        }
      }
    }

    for (const civ of CIVILIZATIONS) {
      for (const [ctxId, slots] of Object.entries(civ.overrides ?? {})) {
        for (const slot of slots ?? []) {
          if (slot.icon) {
            const iconPath = path.join(publicDir, slot.icon.replace(/^\//, ""));
            assert.equal(
              fs.existsSync(iconPath),
              true,
              `Missing override icon for ${civ.code}/${ctxId}/${slot.id}: ${slot.icon}`
            );
          }
        }
      }
      for (const [ctxId, slots] of Object.entries(civ.replaceContext ?? {})) {
        for (const slot of slots ?? []) {
          if (slot.icon) {
            const iconPath = path.join(publicDir, slot.icon.replace(/^\//, ""));
            assert.equal(
              fs.existsSync(iconPath),
              true,
              `Missing replaceContext icon for ${civ.code}/${ctxId}/${slot.id}: ${slot.icon}`
            );
          }
        }
      }
    }
  });

  it("has ZERO duplicate (row, col) collisions or duplicate slot IDs across ALL 26 civs × ALL 22 contexts", () => {
    for (const civ of CIVILIZATIONS) {
      for (const ctx of GRID_CONTEXTS) {
        const slots = resolveGridForCiv(civ.code, ctx.id);
        const seenPos = new Set<string>();
        const seenIds = new Set<string>();
        for (const slot of slots) {
          assert.ok(
            slot.row >= 0 && slot.row <= 2 && slot.col >= 0 && slot.col <= 4,
            `Out-of-bounds slot position in ${civ.code}/${ctx.id}/${slot.id}: (${slot.row},${slot.col})`
          );
          const posKey = `${slot.row}:${slot.col}`;
          assert.equal(
            seenPos.has(posKey),
            false,
            `Duplicate (row,col) ${posKey} in ${civ.code}/${ctx.id} (${slot.id})`
          );
          seenPos.add(posKey);

          assert.equal(
            seenIds.has(slot.id),
            false,
            `Duplicate slot id "${slot.id}" in ${civ.code}/${ctx.id}`
          );
          seenIds.add(slot.id);
        }
      }
    }
  });

  it("matches verified AOE4 ground-truth slots, civ overrides, secondary Y panels, and official VI names", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const byKey = (civ: string, ctx: GridContextType, key: string) =>
      resolveGridForCiv(civ, ctx).find((s) => s.defaultKey === key);

    // 1. Blacksmith ground truth: E = Siege Engineering, D = Military Academy, clean official nameVi
    const bsE = byKey("standard", "blacksmith", "E");
    const bsD = byKey("standard", "blacksmith", "D");
    assert.equal(bsE?.nameEn, "Siege Engineering");
    assert.equal(bsE?.rkpCommand, "tech_upgrade_siege_engineering");
    assert.equal(bsE?.row, 0);
    assert.equal(bsE?.col, 2);
    assert.equal(bsD?.nameEn, "Military Academy");
    assert.equal(bsD?.rkpCommand, "tech_upgrade_military_academy");
    assert.equal(bsD?.row, 1);
    assert.equal(bsD?.col, 2);
    assert.equal(byKey("standard", "blacksmith", "Q")?.nameVi, "Lò tinh luyện");
    assert.equal(byKey("standard", "blacksmith", "Z"), undefined);

    // 2. Real Mill / Lumber Camp / Mining Camp (retired fake eco-upgrades)
    assert.equal(byKey("standard", "mill", "Q")?.nameEn, "Horticulture");
    assert.equal(byKey("standard", "mill", "W")?.nameEn, "Wheelbarrow");
    assert.equal(byKey("standard", "mill", "E")?.nameEn, "Survival Techniques");
    assert.equal(byKey("standard", "mill", "R")?.nameEn, "Professional Scouts");
    assert.equal(byKey("standard", "lumber-camp", "Q")?.nameEn, "Forestry");
    assert.equal(byKey("standard", "lumber-camp", "W")?.nameEn, "Double Broadax");
    assert.equal(byKey("standard", "mining-camp", "Q")?.nameEn, "Specialized Pick");

    // 3. Official Vietnamese localization fixes
    assert.equal(byKey("standard", "build-age-1", "X")?.nameVi, "Hàng rào");
    assert.equal(byKey("by", "stable", "W")?.nameVi, "Thiết kỵ");
    assert.equal(byKey("ma", "barracks", "W")?.nameVi, "Musofadi chiến binh");
    assert.equal(byKey("ja", "stable", "W")?.nameVi, "Samurai cưỡi ngựa");
    assert.equal(byKey("od", "barracks", "Q")?.nameVi, "Lính giáo dát vàng");

    // 4. Japanese: Farmhouse Age I Q (no Mill W), Forge Age I R (no Blacksmith Age II), no Age III Keep
    assert.equal(byKey("ja", "build-age-1", "Q")?.nameEn, "Farmhouse");
    assert.equal(byKey("ja", "build-age-1", "W"), undefined);
    assert.equal(byKey("ja", "build-age-1", "R")?.nameEn, "Forge");
    assert.equal(byKey("ja", "build-age-2", "Q"), undefined);
    assert.equal(byKey("ja", "build-age-3", "Z"), undefined);
    assert.equal(byKey("ja", "build-age-4", "A")?.nameEn, "Castle");
    assert.equal(byKey("ja", "blacksmith", "Z")?.nameEn, "Specialized Pick");

    // 5. Malians: Sofa at Stable Q (no Knight W), Age III Mosque at F (not Q)
    assert.equal(byKey("ma", "stable", "Q")?.nameEn, "Sofa");
    assert.equal(byKey("ma", "stable", "W"), undefined);
    assert.equal(byKey("ma", "build-age-3", "Q"), undefined);
    assert.equal(byKey("ma", "build-age-3", "F")?.nameEn, "Mosque");

    // 6. Delhi: NO phantom Age III Mosque, Mosque in Age I F, Stable Scout shifted to R
    assert.equal(byKey("de", "build-age-1", "F")?.nameEn, "Mosque");
    assert.equal(byKey("de", "build-age-3", "Q"), undefined);
    assert.equal(byKey("de", "stable", "Q")?.nameEn, "Ghazi Raider");
    assert.equal(byKey("de", "stable", "E")?.nameEn, "War Elephant");
    assert.equal(byKey("de", "stable", "R")?.nameEn, "Scout");
    assert.equal(byKey("de", "stable", "F")?.nameEn, "Spyglass");

    // 7. Mongols: NO Age II Stable, NO Age IV University, Mongol Ger eco card on mill
    assert.equal(byKey("mo", "build-age-1", "F")?.nameEn, "Stable");
    assert.equal(byKey("mo", "build-age-2", "S"), undefined);
    assert.equal(byKey("mo", "build-age-4", "Q"), undefined);
    assert.equal(resolveGridForCiv("mo", "university").length, 0);
    assert.equal(byKey("mo", "mill", "S")?.nameEn, "Wheelbarrow");
    assert.equal(byKey("mo", "mill", "A")?.nameEn, "Forestry");
    assert.equal(byKey("mo", "mill", "T")?.nameEn, "Pack Up");
    assert.ok(resolveContextTitleForCiv("mo", "mill").includes("Lều tròn"));

    // 8. Chinese / Abbasid / Zhu Xi / Ottomans / Knights Templar checks
    assert.equal(byKey("ch", "stable", "R")?.nameEn, "Scout");
    assert.equal(byKey("ab", "stable", "R")?.nameEn, "Scout");
    assert.equal(byKey("ab", "blacksmith", "E"), undefined);
    assert.equal(byKey("ot", "build-age-3", "F")?.nameEn, "Mosque");
    assert.equal(byKey("ot", "blacksmith", "D"), undefined);
    assert.equal(byKey("zx", "archery-range", "Q"), undefined);
    assert.equal(byKey("zx", "archery-range", "E")?.nameEn, "Early Grenadier");
    assert.equal(byKey("kt", "build-age-1", "E"), undefined);
    assert.equal(byKey("kt", "build-age-3", "Z"), undefined);
    assert.equal(byKey("kt", "siege-workshop", "A"), undefined);

    // 9. Infantry Field Construction (Y) + all 7 variants
    const ifbMeta = GRID_CONTEXTS.find((c) => c.id === "infantry-field-build");
    assert.equal(ifbMeta?.secondaryPanelCommand, "access_secondary_ui_panel");
    assert.equal(resolveCommandCombos(profile, "access_secondary_ui_panel")[0]?.signature, "KeyY");

    assert.equal(byKey("standard", "infantry-field-build", "W")?.nameEn, "Siege Tower");
    assert.equal(byKey("fr", "infantry-field-build", "A")?.nameEn, "Siege Tower");
    assert.equal(byKey("fr", "infantry-field-build", "W"), undefined);
    assert.equal(byKey("mo", "infantry-field-build", "A")?.nameEn, "Siege Tower");
    assert.equal(byKey("mo", "infantry-field-build", "S")?.nameEn, "Traction Trebuchet");
    assert.equal(byKey("mo", "infantry-field-build", "Z")?.nameEn, "Mangonel");
    assert.equal(byKey("ab", "infantry-field-build", "A")?.nameEn, "Siege Tower");
    assert.equal(byKey("ab", "infantry-field-build", "S")?.nameEn, "Mangonel");
    assert.equal(byKey("ay", "infantry-field-build", "Z")?.nameEn, "Tower of the Sultan");
    assert.equal(byKey("de", "infantry-field-build", "E")?.nameEn, "Stone Wall");
    assert.equal(byKey("de", "infantry-field-build", "C")?.nameEn, "Stone Wall Tower");
    assert.equal(byKey("tughlaq", "infantry-field-build", "W")?.nameEn, "Palisade");
    assert.equal(byKey("tughlaq", "infantry-field-build", "E"), undefined);
    assert.equal(byKey("by", "infantry-field-build", "Z")?.nameEn, "Transport Ship");

    // 10. Siege Upgrades (9 -> Y) & Dock Upgrades (Y) & hud_dynamic_modern Delete at (3,5)
    const suMeta = GRID_CONTEXTS.find((c) => c.id === "siege-upgrades");
    assert.equal(suMeta?.triggerCommand, "pick_all_siege_workshop");
    assert.equal(suMeta?.secondaryPanelCommand, "access_secondary_ui_panel");
    assert.equal(resolveCommandCombos(profile, "command_card_row03_column05")[0]?.signature, "Delete");
    assert.equal(byKey("standard", "villager-card", "Delete")?.nameEn, "Delete Unit");
  });
});

describe("Live Hotkey Inspector & Storage Preference Defaults", () => {
  const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
  const resolvedCombos = resolveComboLessons(profile);
  const defaultExcluded = new Set<string>(
    Object.values(COMMANDS_CATALOG)
      .filter((c) => !c.defaultIncluded)
      .map((c) => c.command)
  );

  const makeKey = (
    code: string,
    timestamp: number,
    mods?: { ctrl?: boolean; shift?: boolean; alt?: boolean }
  ): InputSnapshot => ({
    code,
    isMouse: false,
    ctrl: Boolean(mods?.ctrl),
    shift: Boolean(mods?.shift),
    alt: Boolean(mods?.alt),
    timestamp,
  });

  const makeMouse = (
    code: string,
    mouseButton: number,
    timestamp: number
  ): InputSnapshot => ({
    code,
    isMouse: true,
    mouseButton,
    ctrl: false,
    shift: false,
    alt: false,
    timestamp,
  });

  const runLiveSequence = (inputs: InputSnapshot[]) => {
    let doubleTap: LiveDoubleTapTracker | null = null;
    let sequence: LiveSequenceStep[] = [];
    let seq = 1;
    const evaluations = [];
    for (const snapshot of inputs) {
      const res = evaluateLiveInspectorKey({
        snapshot,
        profile,
        excludedSet: defaultExcluded,
        resolvedCombos,
        prevDoubleTap: doubleTap,
        prevSequence: sequence,
        nextSeq: seq,
      });
      if (res) {
        evaluations.push(res);
        doubleTap = res.nextDoubleTap;
        sequence = res.nextSequence;
        seq++;
      }
    }
    return { evaluations, doubleTap, sequence };
  };

  it("resolves single keys, modifiers, mouse buttons, secondary matches, 3x5 Grid slots, and unbound keys", () => {
    // 5 -> Select all Town Centers
    const tc = resolveInputAgainstProfile({
      snapshot: makeKey("Digit5", 1000),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(tc.primaryMatch?.commandId, "select_all_town_centers");
    assert.equal(tc.primaryMatch?.isDoubleTapMatch, false);
    assert.equal(tc.primaryMatch?.isSystem, false);
    assert.equal(tc.primaryMatch?.isExcluded, false);

    // Ctrl+F -> Food gatherer (primary) + replay toggle_fow (secondary system)
    const food = resolveInputAgainstProfile({
      snapshot: makeKey("KeyF", 1100, { ctrl: true }),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(food.primaryMatch?.commandId, "pick_next_food_gatherer");
    assert.equal(food.primaryMatch?.icon, "/assets/aoe4/resources/food.png");
    assert.equal(
      food.secondaryMatches.some((m) => m.commandId === "toggle_fow" && m.isSystem),
      true
    );

    // MouseX2 -> Scout
    const scout = resolveInputAgainstProfile({
      snapshot: makeMouse("MouseX2", 4, 1200),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(scout.primaryMatch?.commandId, "pick_next_scout");
    assert.equal(scout.primaryMatch?.icon, "/assets/aoe4/units/scout.png");

    // 1 -> Infantry (primary) + Control Group 1 (secondary excluded catalog)
    const group1 = resolveInputAgainstProfile({
      snapshot: makeKey("Digit1", 1250),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(group1.primaryMatch?.commandId, "pick_all_infantry");
    assert.equal(group1.secondaryMatches[0]?.commandId, "hkgroup_select1");
    assert.equal(group1.secondaryMatches[0]?.isExcluded, true);

    // Y -> Secondary UI panel (no redundant modal_card_row01_column06 noise)
    const secPanel = resolveInputAgainstProfile({
      snapshot: makeKey("KeyY", 1300),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(secPanel.primaryMatch?.commandId, "access_secondary_ui_panel");
    assert.equal(
      secPanel.secondaryMatches.some((m) => m.commandId.startsWith("modal_card_")),
      false
    );

    // Q -> 3x5 Grid slot context (Row 1, Col 1)
    const gridQ = resolveInputAgainstProfile({
      snapshot: makeKey("KeyQ", 1400),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(gridQ.primaryMatch?.commandId, "grid_slot:Q");
    assert.equal(gridQ.primaryMatch?.isSystem, false);
    assert.equal(gridQ.primaryMatch?.isExcluded, false);
    assert.ok(gridQ.primaryMatch?.nameVi.includes("Hàng 1, Cột 1"));

    // Delete -> 3x5 Grid slot context (Row 3, Col 5)
    const gridDel = resolveInputAgainstProfile({
      snapshot: makeKey("Delete", 1450),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(gridDel.primaryMatch?.commandId, "grid_slot:Del");
    assert.ok(gridDel.primaryMatch?.nameVi.includes("Hàng 3, Cột 5"));

    // Minimal custom .rkp without hud_dynamic_modern still provides standard Grid slot context for plain Q (not Shift+Q)
    const minimalRkp = parseRkpFile(
      `profile = {
        name = "Minimal",
        bindingGroups = {
          hud_unit_control = {
            { command = "select_all_town_centers", keycombos = { { combo = "5", event = "Press", repeatCount = -1 } } },
          },
        },
      }`,
      "Minimal.rkp"
    );
    const minimalQ = resolveInputAgainstProfile({
      snapshot: makeKey("KeyQ", 1500),
      isDoubleTap: false,
      profile: minimalRkp,
      excludedSet: defaultExcluded,
    });
    assert.equal(minimalQ.primaryMatch?.commandId, "grid_slot:Q");

    const shiftQ = resolveInputAgainstProfile({
      snapshot: makeKey("KeyQ", 1550, { shift: true }),
      isDoubleTap: false,
      profile: minimalRkp,
      excludedSet: defaultExcluded,
    });
    assert.equal(shiftQ.primaryMatch, null);

    // Unbound KeyP -> primaryMatch: null
    const unboundP = resolveInputAgainstProfile({
      snapshot: makeKey("KeyP", 1600),
      isDoubleTap: false,
      profile,
      excludedSet: defaultExcluded,
    });
    assert.equal(unboundP.primaryMatch, null);
    assert.deepEqual(unboundP.secondaryMatches, []);
  });

  it("coalesces double-taps within DOUBLE_TAP_WINDOW_MS only for keys with double-tap bindings", () => {
    const first = evaluateLiveInspectorKey({
      snapshot: makeKey("Digit5", 1000),
      profile,
      excludedSet: defaultExcluded,
      resolvedCombos,
      prevDoubleTap: null,
      prevSequence: [],
      nextSeq: 1,
    });
    assert.ok(first);
    assert.equal(first.entry.isDoubleTap, false);
    assert.equal(first.entry.primaryMatch?.commandId, "select_all_town_centers");
    assert.equal(first.coalescedPrevSeq, null);
    assert.equal(first.nextDoubleTap?.lastEntrySeq, 1);

    // Second tap within 300ms <= 650ms -> coalesces into 5 x2 (select_focus_capital)
    const second = evaluateLiveInspectorKey({
      snapshot: makeKey("Digit5", 1300),
      profile,
      excludedSet: defaultExcluded,
      resolvedCombos,
      prevDoubleTap: first.nextDoubleTap,
      prevSequence: first.nextSequence,
      nextSeq: 2,
    });
    assert.ok(second);
    assert.equal(second.entry.isDoubleTap, true);
    assert.equal(second.entry.deltaMs, 300);
    assert.equal(second.entry.primaryMatch?.commandId, "select_focus_capital");
    assert.equal(second.entry.primaryMatch?.isDoubleTapMatch, true);
    assert.deepEqual(second.entry.keyTokens, ["5", "×2"]);
    assert.equal(second.entry.keyLabel, "5 ×2");
    assert.equal(second.coalescedPrevSeq, 1);
    assert.equal(second.nextDoubleTap, null);
    // Sequence replaced trailing single-tap 5 with double-tap 5 x2
    assert.equal(second.nextSequence.length, 1);
    assert.equal(second.nextSequence[0]?.isDoubleTap, true);

    // Second tap AFTER DOUBLE_TAP_WINDOW_MS stays a fresh single tap
    const lateTap = evaluateLiveInspectorKey({
      snapshot: makeKey("Digit5", 1000 + DOUBLE_TAP_WINDOW_MS + 100),
      profile,
      excludedSet: defaultExcluded,
      resolvedCombos,
      prevDoubleTap: first.nextDoubleTap,
      prevSequence: first.nextSequence,
      nextSeq: 2,
    });
    assert.ok(lateTap);
    assert.equal(lateTap.entry.isDoubleTap, false);
    assert.equal(lateTap.coalescedPrevSeq, null);
    assert.equal(lateTap.entry.primaryMatch?.commandId, "select_all_town_centers");

    // Non-double-tap key (Q) tapped twice quickly does NOT coalesce (essential for Ctrl+W -> Q -> Q)
    const qRun = runLiveSequence([
      makeKey("KeyQ", 2000),
      makeKey("KeyQ", 2150),
    ]);
    assert.equal(qRun.evaluations[1]?.entry.isDoubleTap, false);
    assert.equal(qRun.evaluations[1]?.coalescedPrevSeq, null);
    assert.equal(qRun.sequence.length, 2);
  });

  it("detects live Valdemar combo completions and prefix hints across single and double-tap sequences", () => {
    // 5 -> Q completes macro-no-look-villager
    const tcVillager = runLiveSequence([
      makeKey("Digit5", 1000),
      makeKey("KeyQ", 1250),
    ]);
    assert.equal(
      tcVillager.evaluations[1]?.entry.completedCombos.some(
        (m) => m.combo.id === "macro-no-look-villager" && m.matchedStepCount === 2
      ),
      true
    );

    // 1 -> Y -> Q completes infantry-field-ram
    const fieldRam = runLiveSequence([
      makeKey("Digit1", 2000),
      makeKey("KeyY", 2200),
      makeKey("KeyQ", 2400),
    ]);
    assert.equal(
      fieldRam.evaluations[2]?.entry.completedCombos.some(
        (m) => m.combo.id === "infantry-field-ram" && m.matchedStepCount === 3
      ),
      true
    );

    // 1 -> 5 -> Q -> 1 x2 completes micro-macro-snapback via double-tap coalescing!
    const snapback = runLiveSequence([
      makeKey("Digit1", 3000),
      makeKey("Digit5", 3250),
      makeKey("KeyQ", 3500),
      makeKey("Digit1", 3800),
      makeKey("Digit1", 4000),
    ]);
    const finalEval = snapback.evaluations[4];
    assert.ok(finalEval);
    assert.equal(finalEval.entry.isDoubleTap, true);
    assert.equal(finalEval.coalescedPrevSeq, 4);
    assert.equal(
      finalEval.entry.completedCombos.some(
        (m) => m.combo.id === "micro-macro-snapback" && m.matchedStepCount === 4
      ),
      true
    );

    // Ctrl+W alone suggests pull-wood-build-house next step Q, then Q -> Q completes it
    const woodHouse = runLiveSequence([
      makeKey("KeyW", 5000, { ctrl: true }),
      makeKey("KeyQ", 5300),
      makeKey("KeyQ", 5500),
    ]);
    const firstHint = woodHouse.evaluations[0]?.entry.nextComboHints[0];
    assert.equal(firstHint?.combo.id, "pull-wood-build-house");
    assert.equal(firstHint?.completedSteps, 1);
    assert.equal(firstHint?.nextStep.primary?.code, "KeyQ");
    assert.equal(
      woodHouse.evaluations[2]?.entry.completedCombos.some(
        (m) => m.combo.id === "pull-wood-build-house" && m.matchedStepCount === 3
      ),
      true
    );

    // Gap > 2500ms breaks combo continuity cleanly
    const staleGap = detectCombosFromSequence({
      sequence: [
        { snapshot: makeKey("Digit5", 1000), isDoubleTap: false, timestamp: 1000 },
        { snapshot: makeKey("KeyQ", 4000), isDoubleTap: false, timestamp: 4000 },
      ],
      resolvedCombos,
      now: 4000,
    });
    assert.equal(staleGap.completedCombos.length, 0);
  });

  it("ignores standalone modifiers & empty/Unidentified codes, caps sequence length to 8, and merges preference defaults cleanly", () => {
    for (const modCode of [
      "ControlLeft",
      "ControlRight",
      "ShiftLeft",
      "AltLeft",
      "MetaLeft",
      "",
      "Unidentified",
    ]) {
      const ignored = evaluateLiveInspectorKey({
        snapshot: makeKey(modCode, 1000, { ctrl: modCode.startsWith("Control") }),
        profile,
        excludedSet: defaultExcluded,
        resolvedCombos,
        prevDoubleTap: null,
        prevSequence: [],
        nextSeq: 1,
      });
      assert.equal(ignored, null, `Expected "${modCode}" to return null`);
    }

    // Sequence buffer caps at 8 entries even after 12 rapid keypresses
    const twelveKeys = Array.from({ length: 12 }, (_, idx) =>
      makeKey("KeyP", 1000 + idx * 100)
    );
    const { sequence } = runLiveSequence(twelveKeys);
    assert.equal(sequence.length, 8);
    assert.equal(sequence[0]?.timestamp, 1400);
    assert.equal(sequence[7]?.timestamp, 2100);

    // Storage preference defaults and legacy IndexedDB upgrade safety
    assert.equal(DEFAULT_PREFERENCES.fullscreenTipDismissed, false);
    assert.equal(DEFAULT_PREFERENCES.autoFullscreenOnPractice, false);

    const legacyMerged = mergePreferencesWithDefaults({
      id: "prefs",
      hintLevel: "fade",
      soundEnabled: false,
      fullscreenTipDismissed: undefined,
      autoFullscreenOnPractice: undefined,
    });
    assert.equal(legacyMerged.hintLevel, "fade");
    assert.equal(legacyMerged.soundEnabled, false);
    assert.equal(legacyMerged.fullscreenTipDismissed, false);
    assert.equal(legacyMerged.autoFullscreenOnPractice, false);
    assert.equal(legacyMerged.activeProfileId, VALDY_DEFAULT_PROFILE_ID);
    assert.deepEqual(legacyMerged.excludedCommandsByProfile, {});
  });
});

describe("Free / Unbound Keys Analyzer (Valdy.rkp & Multi-Mode)", () => {
  const valdy = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");

  it("covers 100% of bindable TKL keys + Mouse buttons and excludes modifiers/hardware keys", () => {
    const excludedCodes = new Set([
      "ControlLeft",
      "ControlRight",
      "ShiftLeft",
      "ShiftRight",
      "AltLeft",
      "AltRight",
      "MetaLeft",
      "MetaRight",
      "__fn",
      "ContextMenu",
    ]);
    const tklBindable = [...MAIN_KEYBOARD_ROWS, ...NAV_CLUSTER_ROWS]
      .flat()
      .filter((s) => !s.isSpacer && !excludedCodes.has(s.code))
      .map((s) => s.code);

    const expected = new Set([...tklBindable, "MouseX2", "MouseX1", "MouseMiddle"]);
    const actual = new Set(INSPECTABLE_KEYS.map((k) => k.code));

    assert.equal(actual.size, expected.size);
    for (const code of expected) {
      assert.equal(actual.has(code), true, `Missing inspectable key: ${code}`);
    }
    for (const modCode of excludedCodes) {
      assert.equal(actual.has(modCode), false, `Modifier/hardware key must be excluded: ${modCode}`);
    }
  });

  it("analyzes Valdy.rkp bare keys, 3x5 grid, mouse buttons, double-taps, and replay separation with 100% precision", () => {
    const bare = analyzeProfileKeyOccupancy(valdy, { ctrl: false, shift: false, alt: false });
    assert.equal(bare.totalKeys, INSPECTABLE_KEYS.length);
    assert.equal(bare.freeCount + bare.boundCount, bare.totalKeys);

    // Verified FREE bare keys on Valdy.rkp (classicKeys = false, includeReplay = false)
    for (const freeCode of [
      "KeyU",
      "KeyJ",
      "KeyH",
      "KeyI",
      "KeyO",
      "KeyP",
      "KeyK",
      "KeyL",
      "Semicolon",
      "Quote",
      "Period",
      "Slash",
      "F7",
      "F12",
      "Insert",
      "Home",
      "PrintScreen",
      "ScrollLock",
      "Minus",
      "Equal",
      "Backslash",
      "Enter",
    ]) {
      assert.equal(
        bare.byCode[freeCode]?.status,
        "free",
        `Expected ${freeCode} to be FREE on bare Valdy.rkp`
      );
    }

    // 3x5 Grid keys MUST be BOUND on bare press (never falsely marked free)
    for (const gridCode of [
      "KeyQ",
      "KeyW",
      "KeyE",
      "KeyR",
      "KeyT",
      "KeyA",
      "KeyS",
      "KeyD",
      "KeyF",
      "KeyG",
      "KeyZ",
      "KeyX",
      "KeyC",
      "KeyV",
      "Delete",
    ]) {
      assert.equal(bare.byCode[gridCode]?.status, "bound", `Expected grid key ${gridCode} to be BOUND`);
      assert.equal(
        bare.byCode[gridCode]?.occupants.some((o) => o.isGrid),
        true,
        `Expected ${gridCode} to report isGrid occupant`
      );
      // Must NOT include redundant modal_card_row* mirrors
      assert.equal(
        bare.byCode[gridCode]?.occupants.some((o) => o.commandId.startsWith("modal_card_")),
        false
      );
    }

    // KeyY = access_secondary_ui_panel without modal_card_row01_column06 duplicate
    assert.equal(bare.byCode["KeyY"]?.status, "bound");
    assert.equal(bare.byCode["KeyY"]?.occupants[0]?.commandId, "access_secondary_ui_panel");
    assert.equal(bare.byCode["KeyY"]?.occupants.length, 1);

    // Mouse buttons accurately bound on bare Valdy.rkp
    assert.equal(bare.byCode["MouseX2"]?.status, "bound");
    assert.equal(bare.byCode["MouseX2"]?.occupants[0]?.commandId, "pick_next_scout");
    assert.equal(bare.byCode["MouseX1"]?.status, "bound");
    assert.equal(bare.byCode["MouseX1"]?.occupants[0]?.commandId, "focus_selected");
    assert.equal(bare.byCode["MouseMiddle"]?.status, "bound");
    assert.equal(bare.byCode["MouseMiddle"]?.occupants[0]?.commandId, "pan");

    // Digit5 includes both single-tap TC and double-tap Capital TC
    const d5Cmds = bare.byCode["Digit5"]?.occupants.map((o) => o.commandId) ?? [];
    assert.equal(d5Cmds.includes("select_all_town_centers"), true);
    assert.equal(d5Cmds.includes("select_focus_capital"), true);

    // Minus & Equal are FREE in live gameplay but carry hud_replay metadata (`slower`/`faster`)
    assert.equal(bare.byCode["Minus"]?.status, "free");
    assert.equal(bare.byCode["Minus"]?.replayOccupants[0]?.commandId, "slower");
    assert.equal(bare.byCode["Equal"]?.status, "free");
    assert.equal(bare.byCode["Equal"]?.replayOccupants[0]?.commandId, "faster");

    const bareWithReplay = analyzeProfileKeyOccupancy(
      valdy,
      { ctrl: false, shift: false, alt: false },
      { includeReplay: true }
    );
    assert.equal(bareWithReplay.byCode["Minus"]?.status, "bound");
    assert.equal(bareWithReplay.byCode["Equal"]?.status, "bound");
    assert.equal(bareWithReplay.byCode["KeyU"]?.status, "free");
  });

  it("analyzes Ctrl, Shift, Alt, and Shift+Alt modifier layers on Valdy.rkp accurately", () => {
    const ctrl = analyzeProfileKeyOccupancy(valdy, { ctrl: true, shift: false, alt: false });
    for (const boundCtrl of [
      "KeyQ",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "KeyF",
      "KeyG",
      "KeyZ",
      "Tab",
      "Digit5",
      "Backspace",
      "F1",
      "F8",
    ]) {
      assert.equal(ctrl.byCode[boundCtrl]?.status, "bound", `Expected Ctrl+${boundCtrl} BOUND`);
    }
    assert.equal(
      ctrl.byCode["KeyD"]?.occupants.some(
        (o) => o.commandId === "pick_all_idle_villagers_in_radius"
      ),
      true
    );
    assert.equal(ctrl.byCode["KeyU"]?.status, "free");
    assert.equal(ctrl.byCode["KeyU"]?.comboLabel, "Ctrl + U");
    assert.equal(ctrl.byCode["KeyU"]?.replayOccupants[0]?.commandId, "toggle_ui");
    assert.equal(ctrl.byCode["KeyJ"]?.status, "free");
    assert.equal(ctrl.byCode["KeyE"]?.status, "free");
    assert.equal(ctrl.byCode["MouseX2"]?.status, "free");

    // Turning on includeReplay marks Ctrl+U as BOUND (toggle_ui)
    const ctrlReplay = analyzeProfileKeyOccupancy(
      valdy,
      { ctrl: true, shift: false, alt: false },
      { includeReplay: true }
    );
    assert.equal(ctrlReplay.byCode["KeyU"]?.status, "bound");
    assert.equal(ctrlReplay.byCode["KeyU"]?.occupants[0]?.isReplay, true);

    // Shift layer: F1..F8 camera recall & Shift+Backquote capture_tool bound; Shift+5 unbound in Valdy!
    const shift = analyzeProfileKeyOccupancy(valdy, { ctrl: false, shift: true, alt: false });
    assert.equal(shift.byCode["F1"]?.status, "bound");
    assert.equal(shift.byCode["F8"]?.status, "bound");
    assert.equal(shift.byCode["Backquote"]?.status, "bound");
    assert.equal(shift.byCode["Digit1"]?.status, "bound");
    assert.equal(shift.byCode["Digit5"]?.status, "free");
    assert.equal(shift.byCode["KeyU"]?.status, "free");

    // Alt layer: Alt+W/A/S/D secondary camera pan slots & Alt+0..9 global abilities bound
    const alt = analyzeProfileKeyOccupancy(valdy, { ctrl: false, shift: false, alt: true });
    for (const panKey of ["KeyW", "KeyA", "KeyS", "KeyD", "Digit1", "Digit0"]) {
      assert.equal(alt.byCode[panKey]?.status, "bound", `Expected Alt+${panKey} BOUND`);
    }
    assert.equal(alt.byCode["KeyU"]?.status, "free");
    assert.equal(alt.byCode["KeyQ"]?.status, "free");

    // Shift+Alt layer: replay-only bindings stay free by default and bind when includeReplay=true
    const shiftAlt = analyzeProfileKeyOccupancy(valdy, { ctrl: false, shift: true, alt: true });
    assert.equal(shiftAlt.byCode["KeyS"]?.status, "free");
    assert.equal(shiftAlt.byCode["KeyS"]?.comboLabel, "Shift + Alt + S");
    assert.equal(shiftAlt.byCode["KeyS"]?.replayOccupants[0]?.commandId, "toggle_focus_statistics");
    const shiftAltReplay = analyzeProfileKeyOccupancy(
      valdy,
      { ctrl: false, shift: true, alt: true },
      { includeReplay: true }
    );
    assert.equal(shiftAltReplay.byCode["KeyS"]?.status, "bound");
  });

  it("respects classicKeys=true and fullyRemappable=true modes and filters free/bound entries accurately", () => {
    const classicText = VALDY_DEFAULT_RKP_CONTENT.replace(
      "\tclassicKeys = false,",
      "\tclassicKeys = true,"
    );
    const classicProfile = parseRkpFile(classicText, "Classic.rkp");
    const classicBare = analyzeProfileKeyOccupancy(classicProfile, {
      ctrl: false,
      shift: false,
      alt: false,
    });
    // Modern 3x5 grid excluded in classicKeys mode; classic chat keys included
    assert.equal(classicBare.byCode["KeyQ"]?.status, "free");
    assert.equal(classicBare.byCode["Enter"]?.status, "bound");
    assert.equal(classicBare.byCode["Backslash"]?.status, "bound");

    const classicCtrl = analyzeProfileKeyOccupancy(classicProfile, {
      ctrl: true,
      shift: false,
      alt: false,
    });
    assert.equal(classicCtrl.byCode["KeyE"]?.status, "bound");
    assert.equal(classicCtrl.byCode["KeyE"]?.occupants[0]?.commandId, "ping_question");

    // fullyRemappable = true with a custom building-card binding on KeyU
    const remappableRkp = parseRkpFile(
      `profile = {
        name = "RemapPro",
        classicKeys = false,
        fullyRemappable = true,
        bindingGroups = {},
        fullyRemappableBindingGroups = {
          hud_unit_control = {
            { command = "select_all_town_centers", keycombos = { { combo = "5", event = "Press", repeatCount = -1 } } },
          },
          town_center = {
            { command = "train_villager", keycombos = { { combo = "U", event = "Press", repeatCount = -1 } } },
          },
        },
      }`,
      "RemapPro.rkp"
    );
    const remapBare = analyzeProfileKeyOccupancy(remappableRkp, {
      ctrl: false,
      shift: false,
      alt: false,
    });
    assert.equal(remapBare.byCode["Digit5"]?.status, "bound");
    assert.equal(remapBare.byCode["Digit5"]?.occupants[0]?.isGrid, false);
    assert.equal(remapBare.byCode["KeyU"]?.status, "bound");
    assert.equal(remapBare.byCode["KeyU"]?.occupants[0]?.commandId, "train_villager");
    assert.equal(remapBare.byCode["KeyU"]?.occupants[0]?.isGrid, true);
    assert.equal(remapBare.byCode["KeyJ"]?.status, "free");

    // Search filtering
    const bare = analyzeProfileKeyOccupancy(valdy, { ctrl: false, shift: false, alt: false });
    const allEntries = Object.values(bare.byCode);
    assert.deepEqual(
      filterFreeKeyEntries(bare.freeKeys, "u").map((e) => e.code),
      ["KeyU"]
    );
    assert.deepEqual(
      filterFreeKeyEntries(bare.freeKeys, "f7").map((e) => e.code),
      ["F7"]
    );
    assert.equal(filterFreeKeyEntries(allEntries, "pgup")[0]?.code, "PageUp");
    assert.equal(filterFreeKeyEntries(allEntries, "m4")[0]?.code, "MouseX1");
    assert.equal(filterFreeKeyEntries(allEntries, "nha linh")[0]?.code, "Digit6");

    const ctrlEntries = analyzeProfileKeyOccupancy(valdy, {
      ctrl: true,
      shift: false,
      alt: false,
    }).freeKeys;
    assert.equal(filterFreeKeyEntries(ctrlEntries, "ctrl+u")[0]?.code, "KeyU");
  });
});

describe("Hardened RKP Parser, Key Normalizer, Compatibility & Multi-Profile Storage", () => {
  const valdy = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");

  it("handles UTF-8 BOM, Lua --[[ ]] block comments, future nested fields, bracketed keys, and Relic/VK tokens", () => {
    const futureRkp = `\uFEFF--[[
      Block comment with braces { { { and fake profile = { name = "Ignored" }
    ]]
    --[=[ Nested-level Lua block comment with ]] inside ]=]
    profile = {
      version = "12.4.0",
      name = "FuturePro",
      classicKeys = false,
      fullyRemappable = false,
      futureMetadata = {
        nested = { deep = { flags = true } },
      },
      bindingGroups = {
        ["hud_unit_control"] = {
          {
            command = "select_all_town_centers",
            extraMeta = { source = "cloud", tags = { "ranked" } },
            keycombos = {
              {
                combo = "LControl+Return",
                event = "Press",
                repeatCount = -1,
                futureSubTable = { combo = "SHOULD_NOT_OVERRIDE" },
              },
            },
          },
          {
            command = "pick_all_barracks",
            keycombos = {
              { combo = "MouseButton5", event = "Press", repeatCount = -1 },
            },
          },
          {
            command = "pick_all_stables",
            keycombos = {
              { combo = "RShift+Prior", event = "Press", repeatCount = -1 },
            },
          },
          {
            command = "pick_all_docks",
            keycombos = {
              { combo = "FuturePatchKey99", event = "Press", repeatCount = -1 },
            },
          },
        },
      },
    }`;

    const parsed = parseRkpFile(futureRkp, "FuturePro.rkp");
    assert.equal(parsed.name, "FuturePro");
    assert.equal(parsed.profileVersion, "12.4.0");
    assert.equal(parsed.commandMap["select_all_town_centers"]?.primary?.signature, "ctrl+Enter");
    assert.equal(parsed.commandMap["pick_all_barracks"]?.primary?.code, "MouseX2");
    assert.equal(parsed.commandMap["pick_all_stables"]?.primary?.signature, "shift+PageUp");
    assert.deepEqual(parsed.unknownKeyTokens, ["FuturePatchKey99"]);
    assert.equal(parsed.parseWarnings.length, 1);

    // Additional Relic/VK key normalizer aliases
    assert.equal(normalizeAoe4Combo("LAlt+Next")?.signature, "alt+PageDown");
    assert.equal(normalizeAoe4Combo("Capital")?.code, "CapsLock");
    assert.equal(normalizeAoe4Combo("Back")?.code, "Backspace");
    assert.equal(normalizeAoe4Combo("Oem3")?.code, "Backquote");
    assert.equal(normalizeAoe4Combo("Tilde")?.code, "Backquote");
    assert.equal(normalizeAoe4Combo("Snapshot")?.code, "PrintScreen");
    assert.equal(normalizeAoe4Combo("Scroll")?.code, "ScrollLock");
    assert.equal(normalizeAoe4Combo("Add")?.code, "NumpadAdd");
    assert.equal(normalizeAoe4Combo("Subtract")?.code, "NumpadSubtract");
    assert.equal(normalizeAoe4Combo("Multiply")?.code, "NumpadMultiply");
    assert.equal(normalizeAoe4Combo("Divide")?.code, "NumpadDivide");
    assert.equal(normalizeAoe4Combo("Decimal")?.code, "NumpadDecimal");
    assert.equal(normalizeAoe4Combo("F13")?.code, "F13");
    assert.equal(normalizeAoe4Combo("F24")?.code, "F24");
    assert.equal(normalizeAoe4Combo("MouseButton4")?.code, "MouseX1");
    assert.equal(isRecognizedAoe4KeyToken("Prior"), true);
    assert.equal(isRecognizedAoe4KeyToken("FuturePatchKey99"), false);
  });

  it("rejects empty, binary/UTF-16, truncated, and unclosed-string .rkp files with clear Vietnamese errors", () => {
    assert.throws(() => parseRkpFile("", "empty.rkp"), /trống/);
    assert.throws(() => parseRkpFile("   \r\n\t ", "blank.rkp"), /trống/);
    assert.throws(
      () => parseRkpFile("p\u0000r\u0000o\u0000f\u0000i\u0000l\u0000e\u0000", "utf16.rkp"),
      /nhị phân|UTF-16/
    );
    assert.throws(
      () =>
        parseRkpFile(
          `profile = { name = "Truncated", bindingGroups = { hud_unit_control = { { command = "select_all_town_centers", keycombos = { { combo = "5" } } }`,
          "trunc.rkp"
        ),
      /cắt cụt|ngoặc đóng/
    );
    assert.throws(
      () =>
        parseRkpFile(
          `profile = { name = "Unclosed, bindingGroups = {} }`,
          "unclosed.rkp"
        ),
      /chuỗi ký tự/
    );
    assert.throws(
      () =>
        parseRkpFile(
          `--[[ unclosed comment\nprofile = { name = "X" }`,
          "badcomment.rkp"
        ),
      /chú thích khối/
    );
  });

  it("computes accurate compatibility reports and dynamic keyboard overlays for custom profiles", () => {
    const valdyCombos = resolveComboLessons(valdy);
    const valdyCompat = analyzeProfileCompatibility(valdy, valdy, valdyCombos);
    assert.equal(valdyCompat.mode, "grid-modern");
    assert.equal(valdyCompat.catalogBoundCount, valdyCompat.catalogTotalCount);
    assert.equal(valdyCompat.missingCoreCommands.length, 0);
    assert.equal(valdyCompat.playableComboCount, 21);
    assert.equal(valdyCompat.unboundComboCount, 0);
    assert.equal(valdyCompat.conflictGroups.length, 0);
    assert.equal(valdyCompat.unknownKeyTokens.length, 0);
    assert.equal(valdyCompat.warnings.length, 0);
    assert.equal(deriveProfileKeyboardOverlay(valdy, false), null);

    // Custom profile: TC -> H, Barracks -> U, conflict Stables -> H, unbound Archery Range, extra Docks -> O, unknown token
    const customRkp = parseRkpFile(
      `profile = {
        name = "CustomTest",
        classicKeys = false,
        fullyRemappable = false,
        bindingGroups = {
          hud_unit_control = {
            { command = "select_all_town_centers", keycombos = { { combo = "H", event = "Press", repeatCount = -1 } } },
            { command = "pick_all_barracks", keycombos = { { combo = "U", event = "Press", repeatCount = -1 } } },
            { command = "pick_all_stables", keycombos = { { combo = "H", event = "Press", repeatCount = -1 } } },
            { command = "pick_all_archery_range", keycombos = { { combo = "", event = "Press", repeatCount = -1 } } },
            { command = "pick_all_docks", keycombos = { { combo = "O", event = "Press", repeatCount = -1 } } },
            { command = "pick_all_siege_workshop", keycombos = { { combo = "WeirdNewKey", event = "Press", repeatCount = -1 } } },
          },
          hud_selection_orders = {
            { command = "pick_next_wood_gatherer", keycombos = { { combo = "Control+W", event = "Press", repeatCount = -1 } } },
            { command = "pick_next_scout", keycombos = { { combo = "MouseX1", event = "Press", repeatCount = -1 } } },
          },
          hud_dynamic_modern = {
            { command = "command_card_row01_column02", keycombos = { { combo = "W", event = "Press", repeatCount = -1 } } },
            { command = "command_card_row01_column03", keycombos = { { combo = "E", event = "Press", repeatCount = -1 } } },
          },
        },
      }`,
      "CustomTest.rkp"
    );

    const customCombos = resolveComboLessons(customRkp);
    const customCompat = analyzeProfileCompatibility(customRkp, valdy, customCombos);
    assert.equal(customCompat.mode, "grid-modern");
    assert.equal(customCompat.missingCoreCommands.includes("pick_all_archery_range"), true);
    assert.ok(customCompat.extraCommandCount >= 1);
    assert.ok(customCompat.unboundComboCount > 0);
    assert.deepEqual(customCompat.unknownKeyTokens, ["WeirdNewKey"]);
    assert.equal(
      customCompat.conflictGroups.some(
        (g) =>
          g.signature === "KeyH" &&
          g.commands.includes("select_all_town_centers") &&
          g.commands.includes("pick_all_stables")
      ),
      true
    );
    assert.ok(customCompat.warnings.length >= 3);

    const overlay = deriveProfileKeyboardOverlay(customRkp, true);
    assert.ok(overlay);
    assert.ok(
      overlay["KeyH"]?.shortHint === "Nhà chính" ||
        overlay["KeyH"]?.shortHint === "Chuồng ngựa"
    );
    assert.ok(
      overlay["KeyH"]?.commandId === "select_all_town_centers" ||
        overlay["KeyH"]?.commandId === "pick_all_stables"
    );
    assert.equal(overlay["KeyU"]?.commandId, "pick_all_barracks");
    assert.equal(overlay["KeyU"]?.shortHint, "Nhà lính");
    assert.equal(overlay["KeyU"]?.requiresCtrl, false);
    assert.equal(overlay["KeyO"]?.commandId, "pick_all_docks");
    assert.equal(overlay["KeyO"]?.shortHint, "Bến tàu");
    assert.equal(overlay["KeyW"]?.commandId, "pick_next_wood_gatherer");
    assert.equal(overlay["KeyW"]?.requiresCtrl, true);
    assert.equal(overlay["KeyW"]?.zone, "grid-core");
    assert.equal(overlay["KeyE"]?.zone, "grid-core");
    assert.equal(overlay["KeyE"]?.shortHint, "");
    assert.equal(overlay["MouseX1"]?.commandId, "pick_next_scout");
    assert.equal(overlay["MouseX1"]?.shortHint, "Do thám");
    // Digit5 is NOT hardcoded to Valdy on this custom profile
    assert.equal(overlay["Digit5"], undefined);
  });

  it("enables 48/49 Valdy commands by default (excluding only Shift+4) and migrates v1/v2 prefs cleanly", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const visible = Object.entries(profile.commandMap)
      .filter(([cmdId, b]) => b.primary && !isSystemNoiseCommand(cmdId, b.group))
      .map(([cmdId]) => COMMANDS_CATALOG[cmdId]);

    assert.equal(visible.length, 49);
    const defaultOff = visible.filter((m) => !m || !m.defaultIncluded);
    assert.equal(defaultOff.length, 1);
    assert.equal(defaultOff[0]?.command, "hkgroup_add4");

    // Verify all promoted keys (v2 + v3 Ctrl+D) are defaultIncluded=true and belong to active categories
    for (const cmd of [
      "select_all",
      "pick_next_idle_military",
      "toggle_team_colours",
      "hkgroup_remove_all",
      "focus_selected",
      "pick_all_idle_villagers_in_radius",
    ]) {
      const meta = COMMANDS_CATALOG[cmd];
      assert.ok(meta, `Expected catalog entry for ${cmd}`);
      assert.equal(meta.defaultIncluded, true, `Expected ${cmd} enabled by default`);
      assert.notEqual(meta.category, "utility-excluded");
    }

    // Verify KeyD Related Keys report surfaces Ctrl+D alongside Grid D and system Alt+D
    const keyDRelated = getRelatedBindingsForPhysicalKey({
      profile,
      code: "KeyD",
      excludedSet: new Set(getDefaultExcludedCommands()),
    });
    assert.equal(
      keyDRelated.primaryBindings.some(
        (b) =>
          b.commandId === "pick_all_idle_villagers_in_radius" &&
          b.combo.signature === "ctrl+KeyD" &&
          b.inLearnPool
      ),
      true
    );

    // One-time v1 -> v3 migration removes v2 + v3 promoted commands while preserving other manual exclusions
    const migratedFromV1 = mergePreferencesWithDefaults({
      id: "prefs",
      excludedCommands: [
        "select_all",
        "focus_selected",
        "pick_all_idle_villagers_in_radius",
        "hkgroup_add4",
        "ping_attack",
      ],
    });
    assert.equal(migratedFromV1.valdyDefaultsVersion, 3);
    assert.deepEqual(migratedFromV1.excludedCommands, ["hkgroup_add4", "ping_attack"]);
    assert.equal(migratedFromV1.comboFlowMode, "sequential");
    assert.equal(migratedFromV1.comboAutoAdvance, true);

    // One-time v2 -> v3 migration removes ONLY pick_all_idle_villagers_in_radius while preserving user's v2 choices
    const migratedFromV2 = mergePreferencesWithDefaults({
      id: "prefs",
      valdyDefaultsVersion: 2,
      excludedCommands: ["select_all", "pick_all_idle_villagers_in_radius", "hkgroup_add4"],
    });
    assert.equal(migratedFromV2.valdyDefaultsVersion, 3);
    assert.deepEqual(migratedFromV2.excludedCommands, ["select_all", "hkgroup_add4"]);
  });

  it("merges multi-profile preference defaults and isolates per-profile exclusions safely", () => {
    const merged = mergePreferencesWithDefaults({
      id: "prefs",
      valdyDefaultsVersion: 3,
      excludedCommands: ["select_all", "ping_attack"],
      comboFlowMode: "repeat",
      comboAutoAdvance: false,
      activeProfileId: "custom-abc",
      excludedCommandsByProfile: {
        "custom-abc": ["pick_next_keep"],
        [VALDY_DEFAULT_PROFILE_ID]: ["should_be_stripped"],
      },
    });

    assert.equal(merged.activeProfileId, "custom-abc");
    assert.equal(merged.comboFlowMode, "repeat");
    assert.equal(merged.comboAutoAdvance, false);
    assert.deepEqual(merged.excludedCommands, ["select_all", "ping_attack"]);
    assert.deepEqual(merged.excludedCommandsByProfile, {
      "custom-abc": ["pick_next_keep"],
    });

    // Valdy reads/writes legacy excludedCommands; custom profile reads/writes excludedCommandsByProfile
    assert.deepEqual(
      getExcludedCommandsForProfile(merged, VALDY_DEFAULT_PROFILE_ID),
      ["select_all", "ping_attack"]
    );
    assert.deepEqual(
      getExcludedCommandsForProfile(merged, "custom-abc"),
      ["pick_next_keep"]
    );
    assert.equal(getExcludedCommandsForProfile(merged, "custom-new"), null);

    const valdyPatch = buildExcludedCommandsPatch(merged, VALDY_DEFAULT_PROFILE_ID, ["foo"]);
    assert.deepEqual(valdyPatch, { excludedCommands: ["foo"] });

    const customPatch = buildExcludedCommandsPatch(merged, "custom-new", ["bar"]);
    assert.deepEqual(customPatch, {
      excludedCommandsByProfile: {
        "custom-abc": ["pick_next_keep"],
        "custom-new": ["bar"],
      },
    });
  });
});

describe("Short-Term Spaced Re-queue (Fade/Hide Wrong-Answer Review)", () => {
  const pool10 = Array.from({ length: 10 }, (_, i) => ({ id: `k${i + 1}` }));

  it("activates strictly on fade/hide hint levels and never on show", () => {
    assert.equal(shouldTriggerRequeue("show"), false);
    assert.equal(shouldTriggerRequeue("fade"), true);
    assert.equal(shouldTriggerRequeue("hide"), true);
  });

  it("returns a missed item after exactly 3–4 intervening items, clears on clean recall, and tightens to 2–3 on repeat miss", () => {
    // rng = 0 -> picks min gap (3 on initial miss, 2 on repeat miss)
    let state = createEmptyRequeueState();
    // Turn 0 (k1): missed -> dueAtTurn = 0 + 3 + 1 = 4 (3 intervening items: turns 1, 2, 3)
    state = scheduleRequeueMiss(state, "k1", pool10.length, () => 0);
    assert.equal(state.entries[0]?.dueAtTurn, 4);
    assert.equal(state.entries[0]?.missStreak, 1);

    for (let t = 1; t <= 3; t++) {
      state = advanceRequeueTurn(state);
      const due = selectDueRequeueItem({ state, pool: pool10, lastId: `k${t + 1}` });
      assert.equal(due.item, null, `k1 must NOT appear early at turn ${t}`);
    }

    // Turn 4: k1 is now due after exactly 3 intervening items!
    state = advanceRequeueTurn(state);
    const due4 = selectDueRequeueItem({ state, pool: pool10, lastId: "k4" });
    assert.equal(due4.item?.id, "k1");

    // Suppose user misses k1 AGAIN at turn 4 -> tightens to 2 intervening items (dueAtTurn = 4 + 2 + 1 = 7)
    state = scheduleRequeueMiss(state, "k1", pool10.length, () => 0);
    assert.equal(state.entries.length, 1);
    assert.equal(state.entries[0]?.missStreak, 2);
    assert.equal(state.entries[0]?.dueAtTurn, 7);

    // Turns 5 & 6: 2 intervening items
    for (let t = 5; t <= 6; t++) {
      state = advanceRequeueTurn(state);
      assert.equal(selectDueRequeueItem({ state, pool: pool10, lastId: "k5" }).item, null);
    }
    // Turn 7: k1 returns again
    state = advanceRequeueTurn(state);
    assert.equal(selectDueRequeueItem({ state, pool: pool10, lastId: "k6" }).item?.id, "k1");

    // User answers k1 CLEANLY -> cleared immediately
    state = clearRequeueItem(state, "k1");
    assert.equal(state.entries.length, 0);

    // Verify rng = 0.99 -> max gap (4 on initial miss, 3 on repeat miss)
    let stateMax = createEmptyRequeueState();
    stateMax = scheduleRequeueMiss(stateMax, "k2", pool10.length, () => 0.99);
    assert.equal(stateMax.entries[0]?.dueAtTurn, 5); // 4 intervening items
    stateMax = { ...stateMax, turn: 5 };
    stateMax = scheduleRequeueMiss(stateMax, "k2", pool10.length, () => 0.99);
    assert.equal(stateMax.entries[0]?.dueAtTurn, 9); // 3 intervening items
  });

  it("handles FIFO tie-breaking, small-pool clamping, stale ID pruning, and adaptive excludeIds cleanly", () => {
    // FIFO tie-breaking when two items become due on the same turn
    let state = createEmptyRequeueState();
    state = scheduleRequeueMiss(state, "k1", pool10.length, () => 0.99); // turn 0 + 4 + 1 = 5
    state = advanceRequeueTurn(state); // turn 1
    state = scheduleRequeueMiss(state, "k2", pool10.length, () => 0); // turn 1 + 3 + 1 = 5
    state = { ...state, turn: 5 };

    const firstDue = selectDueRequeueItem({ state, pool: pool10, lastId: "k9" });
    assert.equal(firstDue.item?.id, "k1"); // earlier enqueuedOrder wins
    state = clearRequeueItem(firstDue.nextState, "k1");
    state = advanceRequeueTurn(state); // turn 6
    const secondDue = selectDueRequeueItem({ state, pool: pool10, lastId: "k1" });
    assert.equal(secondDue.item?.id, "k2");

    // Small-pool clamping (poolSize = 2 -> max intervening = 1; never repeats back-to-back)
    const pool2 = [{ id: "a" }, { id: "b" }];
    let small = createEmptyRequeueState();
    small = scheduleRequeueMiss(small, "a", pool2.length, () => 0.99);
    assert.equal(small.entries[0]?.dueAtTurn, 2); // turn 1 = b, turn 2 = a
    small = advanceRequeueTurn(small); // turn 1
    assert.equal(selectDueRequeueItem({ state: small, pool: pool2, lastId: "a" }).item, null);
    small = advanceRequeueTurn(small); // turn 2
    assert.equal(selectDueRequeueItem({ state: small, pool: pool2, lastId: "b" }).item?.id, "a");

    // Stale/excluded ID pruning when user disables a command mid-session
    const pruned = selectDueRequeueItem({
      state: {
        turn: 10,
        nextOrder: 3,
        entries: [
          { id: "removed_cmd", dueAtTurn: 4, missStreak: 1, enqueuedOrder: 1 },
          { id: "k3", dueAtTurn: 6, missStreak: 1, enqueuedOrder: 2 },
        ],
      },
      pool: pool10,
      lastId: "k1",
    });
    assert.equal(pruned.item?.id, "k3");
    assert.equal(pruned.nextState.entries.length, 1);

    // pickNextAdaptiveItem respects excludeIds so pending items aren't drawn prematurely,
    // and falls back safely when every non-last item is pending
    const pendingSet = getPendingRequeueIds(
      scheduleRequeueMiss(createEmptyRequeueState(), "k1", pool10.length, () => 0)
    );
    assert.equal(pendingSet.has("k1"), true);
    for (let i = 0; i < 30; i++) {
      const picked = pickNextAdaptiveItem({
        pool: pool10,
        masteryMap: {
          k1: { id: "k1", attempts: 5, correct: 0, wrong: 5, streak: 0, avgReactionMs: 4000, lastPracticedAt: "" },
        },
        lastId: "k2",
        adaptiveEnabled: true,
        excludeIds: pendingSet,
      });
      assert.notEqual(picked?.id, "k1");
      assert.notEqual(picked?.id, "k2");
    }

    // Fallback when all non-last items are in excludeIds
    const fallbackPick = pickNextAdaptiveItem({
      pool: pool2,
      masteryMap: {},
      lastId: "a",
      adaptiveEnabled: true,
      excludeIds: new Set(["b"]),
    });
    assert.equal(fallbackPick?.id, "b");
  });
});

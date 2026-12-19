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
  EMPTY_STICKY_MODIFIERS,
  consumeStickyModifiers,
  getModifierFromCode,
  hasAnyStickyModifier,
  toggleStickyModifier,
} from "../../practice";
import { DEFAULT_DESKTOP_SIGNALS, resolveDeviceLayout } from "../../device";
import type { NormalizedKeyCombo } from "../types";
import { COMMANDS_CATALOG, getCommandSearchFields, isSystemNoiseCommand } from "../../aoe4/commands-catalog";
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

  it("resolves all 19 Valdemar combos cleanly and enforces strict 1-to-1 icon integrity", () => {
    const profile = parseRkpFile(VALDY_DEFAULT_RKP_CONTENT, "Valdy.rkp");
    const resolved = resolveComboLessons(profile);
    assert.equal(resolved.length, 19);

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

    // Abstract actions must NOT have fake/misleading icons
    const abstractCommands = [
      "select_all_military_production_buildings",
      "select_all_economy_buildings",
      "select_all_technology_buildings",
      "select_all_military",
      "pick_next_idle_military",
      "focus_event_cue",
      "cancel_last_production_item",
      "cancel_all_production_items",
      "subselect_next",
      "subselect_previous",
      "minimap_zoom_toggle",
      "return_all_villagers_to_work",
      "focus_selected",
    ];
    for (const cmd of abstractCommands) {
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

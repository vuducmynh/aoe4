import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseRkpFile, diffRkpProfiles, resolveCommandCombos } from "../index";
import { VALDY_DEFAULT_RKP_CONTENT } from "../data/valdy-default";
import { resolveComboLessons } from "../../curriculum/combos";
import { evaluatePracticeInput } from "../../practice/matcher";
import { COMMANDS_CATALOG, getCommandSearchFields, isSystemNoiseCommand } from "../../aoe4/commands-catalog";
import { filterAndSortFuzzy } from "../../../shared/utils/fuzzy-search";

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
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  BAR_STYLE_OPTIONS,
  BALL_STYLE_OPTIONS,
  TRAIL_STYLE_OPTIONS,
  IMPACT_STYLE_OPTIONS,
  HARDWARE_STYLE_OPTIONS,
  STYLE_COLLECTIONS,
  BAR_STYLE_SPECS,
  HARDWARE_STYLE_SPECS,
  DEFAULT_INSTRUMENT_STYLE,
  InstrumentStyleManager,
  getStyledBarTone,
  parseStyleSelectionFromHash,
  findMatchingCollectionId,
} from "../src/theme/instrumentStyles.ts";

test("all 6 bar styles, 6 ball styles, 5 trails, 4 impacts, 4 hardware themes & 6 collections are valid", () => {
  assert.equal(BAR_STYLE_OPTIONS.length, 6);
  assert.equal(BALL_STYLE_OPTIONS.length, 6);
  assert.equal(TRAIL_STYLE_OPTIONS.length, 5);
  assert.equal(IMPACT_STYLE_OPTIONS.length, 4);
  assert.equal(HARDWARE_STYLE_OPTIONS.length, 4);
  assert.equal(STYLE_COLLECTIONS.length, 6);

  for (const barOpt of BAR_STYLE_OPTIONS) {
    const spec = BAR_STYLE_SPECS[barOpt.id];
    assert.ok(spec, `Missing BAR_STYLE_SPECS for ${barOpt.id}`);
    assert.equal(spec.tones.length, 6, `${barOpt.id} must define 6 distinct tones`);
    const uniqueBase = new Set(spec.tones.map((t) => t.baseHex));
    assert.equal(uniqueBase.size, 6, `${barOpt.id} tones must all have distinct base colors`);
  }

  for (const hwOpt of HARDWARE_STYLE_OPTIONS) {
    assert.ok(HARDWARE_STYLE_SPECS[hwOpt.id], `Missing HARDWARE_STYLE_SPECS for ${hwOpt.id}`);
  }

  for (const col of STYLE_COLLECTIONS) {
    assert.equal(findMatchingCollectionId(col.selection), col.id);
  }
});

test("sequential bar IDs receive distinct harmonious tones in every bar style", () => {
  for (const opt of BAR_STYLE_OPTIONS) {
    const seen = new Set<string>();
    for (let i = 1; i <= 6; i++) {
      const tone = getStyledBarTone(`b${i}`, "marimba", opt.id);
      seen.add(tone.id);
    }
    assert.equal(seen.size, 6, `Style ${opt.id} should cycle all 6 distinct tones across b1..b6`);
  }
});

test("InstrumentStyleManager preview, cancelPreview, and applySelection work deterministically", () => {
  const mgr = new InstrumentStyleManager();
  assert.deepEqual(mgr.getActiveSelection(), DEFAULT_INSTRUMENT_STYLE);

  mgr.previewSelection({ barStyle: "artisan_marimba", ballStyle: "brushed_gold" });
  assert.equal(mgr.getActiveSelection().barStyle, "artisan_marimba");
  assert.equal(mgr.getActiveSelection().ballStyle, "brushed_gold");
  assert.equal(mgr.getApplied().barStyle, DEFAULT_INSTRUMENT_STYLE.barStyle);

  mgr.cancelPreview();
  assert.equal(mgr.getActiveSelection().barStyle, DEFAULT_INSTRUMENT_STYLE.barStyle);
  assert.equal(mgr.getPreview(), null);

  mgr.previewSelection({ barStyle: "kintsugi_stone", hardwareStyle: "obsidian_gold" });
  mgr.applySelection();
  assert.equal(mgr.getApplied().barStyle, "kintsugi_stone");
  assert.equal(mgr.getApplied().hardwareStyle, "obsidian_gold");
  assert.equal(mgr.getPreview(), null);
});

test("parseStyleSelectionFromHash parses collection presets and individual style overrides", () => {
  const fromCol = parseStyleSelectionFromHash("#preset=prism-duet&style=kintsugi_gold");
  assert.equal(fromCol.barStyle, "kintsugi_stone");
  assert.equal(fromCol.ballStyle, "kintsugi_pearl");
  assert.equal(fromCol.hardwareStyle, "obsidian_gold");

  const overridden = parseStyleSelectionFromHash(
    "#style=luthier_wood&ballStyle=celestial_opal&trailStyle=prism_wake"
  );
  assert.equal(overridden.barStyle, "artisan_marimba");
  assert.equal(overridden.ballStyle, "celestial_opal");
  assert.equal(overridden.trailStyle, "prism_wake");
  assert.equal(overridden.impactStyle, "kintsugi_bloom");
});

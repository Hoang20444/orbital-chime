import test from "node:test";
import assert from "node:assert/strict";
import {
  BAR_SHAPE_OPTIONS,
  BAR_STYLE_SPECS,
  DEFAULT_INSTRUMENT_STYLE,
  isValidBarShape,
  parseStyleSelectionFromHash,
  type BarShapeId,
  type BarStyleId,
} from "../theme/instrumentStyles.ts";
import {
  buildSmoothBarGeometry,
  computeSmoothBarArchAmp,
  computeSmoothBarArchSlope,
  computeSmoothBarArchY,
} from "./smoothInstrumentGeometry.ts";
import {
  buildBarShapeGeometry,
  createBarRecoilSpring,
  getBarShapeDimensions,
  impulseBarRecoil,
  stepBarRecoilSpring,
} from "./barShapeGeometry.ts";
import { BACKGROUND_THEMES } from "../theme/backgroundThemes.ts";
import { getWorldAtmosphereSpec } from "../theme/worlds/worldAtmosphereConfig.ts";

const ALL_BAR_STYLES = Object.keys(BAR_STYLE_SPECS) as BarStyleId[];
const ALL_BAR_SHAPES = BAR_SHAPE_OPTIONS.map((o) => o.id) as BarShapeId[];

test("all bar styles enforce strictly zero archRatio", () => {
  assert.equal(ALL_BAR_STYLES.length, 6);
  for (const style of ALL_BAR_STYLES) {
    assert.equal(
      BAR_STYLE_SPECS[style].archRatio,
      0,
      `Expected archRatio === 0 for ${style}`
    );
    assert.equal(computeSmoothBarArchAmp(120, style), 0);
    for (const u of [-1, -0.5, 0, 0.5, 1]) {
      assert.equal(computeSmoothBarArchY(u, 120, style), 0);
      assert.equal(computeSmoothBarArchSlope(u, 120, style), 0);
    }
  }
});

test("buildSmoothBarGeometry creates strictly straight and slender bar meshes", () => {
  for (const style of ALL_BAR_STYLES) {
    const hl = 80;
    const geo = buildSmoothBarGeometry(hl, 6, 17, style);
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    assert.ok(bb, `Missing boundingBox for ${style}`);

    const pos = geo.getAttribute("position");
    let centerTopY = -Infinity;
    let outerTopY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(pos.getX(i));
      const y = pos.getY(i);
      if (ax < 12) centerTopY = Math.max(centerTopY, y);
      if (ax > 40 && ax < 68) outerTopY = Math.max(outerTopY, y);
    }
    assert.ok(
      Math.abs(centerTopY - outerTopY) < 0.01,
      `Expected zero arch/bow for ${style}, got centerTopY=${centerTopY}, outerTopY=${outerTopY}`
    );
    assert.ok(
      bb.max.y <= 5.0,
      `Expected slender bar height (<= 5.0) for ${style}, got ${bb.max.y}`
    );
    geo.dispose();
  }
});

test("all 6 architectural bar shapes have strictly straight flat tops and distinct depth profiles", () => {
  assert.equal(ALL_BAR_SHAPES.length, 6);
  assert.equal(DEFAULT_INSTRUMENT_STYLE.barShape, "wall_shelf");
  assert.equal(isValidBarShape("wall_shelf"), true);
  assert.equal(isValidBarShape("not_a_shape"), false);

  const parsed = parseStyleSelectionFromHash("#barShape=piano_key&barStyle=artisan_marimba");
  assert.equal(parsed.barShape, "piano_key");
  assert.equal(parsed.barStyle, "artisan_marimba");

  for (const shape of ALL_BAR_SHAPES) {
    const hl = 80;
    const geo = buildBarShapeGeometry(hl, 6, 17, shape, "murano_crystal");
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    assert.ok(bb, `Missing boundingBox for shape ${shape}`);

    // Strictly straight top across X span
    const pos = geo.getAttribute("position");
    let centerTopY = -Infinity;
    let outerTopY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(pos.getX(i));
      const y = pos.getY(i);
      if (ax < 14) centerTopY = Math.max(centerTopY, y);
      if (ax > 42 && ax < 68) outerTopY = Math.max(outerTopY, y);
    }
    assert.ok(
      Math.abs(centerTopY - outerTopY) < 0.02,
      `Expected strictly straight top for ${shape}, got centerTopY=${centerTopY}, outerTopY=${outerTopY}`
    );
    geo.dispose();
  }

  // Architectural wall shelf & piano key project deeper forward than classic slender bar
  const shelfDim = getBarShapeDimensions(6, 17, "wall_shelf");
  const pianoDim = getBarShapeDimensions(6, 17, "piano_key");
  const slenderDim = getBarShapeDimensions(6, 17, "slender_bar");
  assert.ok(shelfDim.frontZ > slenderDim.frontZ * 1.5);
  assert.ok(pianoDim.frontZ > shelfDim.frontZ);
});

test("per-bar damped recoil spring dips elastically on hit and settles back to rest", () => {
  const full = createBarRecoilSpring();
  const reduced = createBarRecoilSpring();

  impulseBarRecoil(full, 1.0, 0.75, "piano_key", false);
  impulseBarRecoil(reduced, 1.0, 0.75, "piano_key", true);

  // Step 1 frame -> dips downward (negative Y) and tilts cleanly
  stepBarRecoilSpring(full, 1 / 60);
  stepBarRecoilSpring(reduced, 1 / 60);
  assert.ok(full.dispY < -0.5, `Expected downward dip, got ${full.dispY}`);
  assert.ok(full.pitchX > 0.01, `Expected forward cantilever pitch, got ${full.pitchX}`);
  assert.ok(Math.abs(reduced.dispY) < Math.abs(full.dispY) * 0.5);

  // Simulate 2 seconds -> must damp smoothly back to exact rest
  for (let i = 0; i < 120; i++) {
    stepBarRecoilSpring(full, 1 / 60);
  }
  assert.equal(full.dispY, 0);
  assert.equal(full.tiltZ, 0);
  assert.equal(full.pitchX, 0);
});

test("sculpted_brass uses physical conductor parameters (metalness = 1, clearcoat = 0)", () => {
  const brass = BAR_STYLE_SPECS.sculpted_brass;
  assert.equal(brass.metalness, 1.0);
  assert.equal(brass.clearcoat, 0.0);
});

test("every world theme has a valid atmosphere specification", () => {
  assert.ok(BACKGROUND_THEMES.length >= 22);
  for (const theme of BACKGROUND_THEMES) {
    const spec = getWorldAtmosphereSpec(theme.id);
    const [sx, sy, sz] = spec.sunDirection;
    const len = Math.hypot(sx, sy, sz);
    assert.ok(len > 0.5, `Invalid sunDirection for ${theme.id}`);
    assert.ok(spec.fogDensity >= 0 && spec.fogDensity < 0.01);
    assert.ok(spec.agxExposureScale > 0.7 && spec.agxExposureScale < 1.3);
  }
});

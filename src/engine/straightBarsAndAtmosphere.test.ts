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
import {
  BACKGROUND_THEMES,
  DEFAULT_BACKGROUND_THEME_ID,
} from "../theme/backgroundThemes.ts";
import { getWorldAtmosphereSpec } from "../theme/worlds/worldAtmosphereConfig.ts";
import { computeFocusStageParams } from "../theme/worlds/worldComposition.ts";

const ALL_BAR_STYLES = Object.keys(BAR_STYLE_SPECS) as BarStyleId[];
const ALL_BAR_SHAPES = BAR_SHAPE_OPTIONS.map((o) => o.id) as BarShapeId[];

test("all bar styles enforce strictly zero archRatio", () => {
  assert.equal(ALL_BAR_STYLES.length, 7);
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

test("all 6 architectural bar shapes protrude long along +Z and stay narrow along X with flat straight tops", () => {
  assert.equal(ALL_BAR_SHAPES.length, 6);
  assert.equal(DEFAULT_INSTRUMENT_STYLE.barShape, "wall_shelf");
  assert.equal(isValidBarShape("wall_shelf"), true);
  assert.equal(isValidBarShape("not_a_shape"), false);

  const parsed = parseStyleSelectionFromHash("#barShape=piano_key&barStyle=artisan_marimba");
  assert.equal(parsed.barShape, "piano_key");
  assert.equal(parsed.barStyle, "artisan_marimba");

  for (const shape of ALL_BAR_SHAPES) {
    const hl = 65;
    const geo = buildBarShapeGeometry(hl, 6, 17, shape, "murano_crystal");
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    assert.ok(bb, `Missing boundingBox for shape ${shape}`);

    // Strictly flat top across front, middle, and rear Z bands
    const pos = geo.getAttribute("position");
    let frontTopY = -Infinity;
    let rearTopY = -Infinity;
    let leftTopY = -Infinity;
    let rightTopY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (z > bb.max.z - 8) frontTopY = Math.max(frontTopY, y);
      if (z < bb.min.z + 8) rearTopY = Math.max(rearTopY, y);
      if (x < bb.min.x + 8) leftTopY = Math.max(leftTopY, y);
      if (x > bb.max.x - 8) rightTopY = Math.max(rightTopY, y);
    }
    assert.ok(
      Math.abs(frontTopY - rearTopY) < 0.02 &&
        Math.abs(leftTopY - rightTopY) < 0.02 &&
        Math.abs(frontTopY - bb.max.y) < 0.02,
      `Expected strictly flat top for ${shape}, got front=${frontTopY}, rear=${rearTopY}, left=${leftTopY}, right=${rightTopY}, max=${bb.max.y}`
    );

    const xSpan = bb.max.x - bb.min.x;
    const ySpan = bb.max.y - bb.min.y;
    const zSpan = bb.max.z - bb.min.z;
    assert.ok(
      xSpan >= 20 && xSpan <= 36,
      `Expected compact swapped X width (20..36) for ${shape}, got ${xSpan}`
    );
    assert.ok(
      zSpan >= 98 && zSpan <= 152,
      `Expected long protruding Z shelf length (98..152) for ${shape}, got ${zSpan}`
    );
    assert.ok(
      zSpan > xSpan * 3.0,
      `Expected protruding Z length (${zSpan}) to exceed 3x X width (${xSpan}) for ${shape}`
    );
    assert.ok(
      ySpan >= 2.4 && ySpan <= 5.2,
      `Expected thin sleek shelf profile (2.4..5.2) for ${shape}, got ${ySpan}`
    );
    assert.ok(
      bb.max.z > 65 && bb.min.z < -30,
      `Expected shelf to cantilever boldly forward past z=0 for ${shape}, got [${bb.min.z}, ${bb.max.z}]`
    );
    geo.dispose();
  }

  // Longer musical bars extend farther outward toward the screen along +Z
  const shortDim = getBarShapeDimensions(6, 17, "wall_shelf", 25);
  const longDim = getBarShapeDimensions(6, 17, "wall_shelf", 75);
  assert.ok(longDim.lengthZ > shortDim.lengthZ + 20);
  assert.ok(longDim.frontZ > shortDim.frontZ + 12);

  // Piano key projects farther forward than classic slender chime tongue
  const shelfDim = getBarShapeDimensions(6, 17, "wall_shelf", 60);
  const pianoDim = getBarShapeDimensions(6, 17, "piano_key", 60);
  const slenderDim = getBarShapeDimensions(6, 17, "slender_bar", 60);
  assert.ok(shelfDim.lengthZ > slenderDim.lengthZ);
  assert.ok(pianoDim.lengthZ > shelfDim.lengthZ);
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

test("Focus Stage architecture keeps all 23 worlds recessed, uncluttered, and calm by default", () => {
  assert.equal(DEFAULT_BACKGROUND_THEME_ID, "studio_slate_wall");
  assert.equal(BACKGROUND_THEMES.length, 23);

  for (const theme of BACKGROUND_THEMES) {
    const focus = computeFocusStageParams(theme.id, "focus");
    const scenic = computeFocusStageParams(theme.id, "scenic");
    const atmo = getWorldAtmosphereSpec(theme.id);

    assert.equal(focus.veilHex, atmo.fogHex, `Veil must match horizon fog for ${theme.id}`);
    assert.ok(
      focus.veilOpacity > scenic.veilOpacity + 0.15,
      `Focus veil (${focus.veilOpacity}) should significantly exceed Scenic (${scenic.veilOpacity}) for ${theme.id}`
    );
    assert.ok(
      focus.dioramaPushZ <= -140 && scenic.dioramaPushZ === 0,
      `Focus dioramaPushZ should recede deeply for ${theme.id}`
    );
    assert.ok(
      focus.dioramaExpandXY >= 1.12 && scenic.dioramaExpandXY === 1.0,
      `Focus dioramaExpandXY should open center sightline for ${theme.id}`
    );
    assert.ok(
      focus.detailScale <= 0.45 && focus.detailScale < scenic.detailScale,
      `Focus detailScale (${focus.detailScale}) should thin dense particles for ${theme.id}`
    );
    assert.ok(
      focus.motionScale < scenic.motionScale,
      `Focus motionScale should be calmer than Scenic for ${theme.id}`
    );
    assert.ok(
      focus.skyRayScale < scenic.skyRayScale * 0.4,
      `Focus skyRayScale should strongly tame bright sunburst glare for ${theme.id}`
    );
    assert.ok(
      focus.desaturation > scenic.desaturation,
      `Focus desaturation should soften backdrop chroma for ${theme.id}`
    );
  }
});

function hexToHsl(hex: number): { h: number; s: number; l: number } {
  const r = ((hex >> 16) & 0xff) / 255;
  const g = ((hex >> 8) & 0xff) / 255;
  const b = (hex & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h: 0, s, l };
}

test("all 6 bar styles use vibrant, high-chroma emissive colors (never washed-out grey)", () => {
  for (const style of ALL_BAR_STYLES) {
    const spec = BAR_STYLE_SPECS[style];
    assert.ok(spec.tones.length >= 6, `${style} should provide 6 distinct tones`);
    for (const tone of spec.tones) {
      const em = hexToHsl(tone.emissiveHex);
      assert.ok(
        em.s >= 0.72,
        `${style}.${tone.id} emissiveHex #${tone.emissiveHex.toString(16)} saturation ${em.s.toFixed(2)} should be >= 0.72`
      );
      assert.ok(
        em.l >= 0.45 && em.l <= 0.85,
        `${style}.${tone.id} emissiveHex lightness ${em.l.toFixed(2)} should be crisp and luminous (0.45..0.85)`
      );
    }
  }
});

test("default style uses Studio Obsidian graphic bars, swirl glass marble, twin chrome pins & clean Murano preset", () => {
  assert.equal(DEFAULT_INSTRUMENT_STYLE.ballStyle, "glass_swirl");
  assert.equal(DEFAULT_INSTRUMENT_STYLE.barStyle, "studio_obsidian");
  assert.equal(DEFAULT_INSTRUMENT_STYLE.hardwareStyle, "twin_chrome");
  assert.equal(DEFAULT_INSTRUMENT_STYLE.trailStyle, "none");
  const crystal = BAR_STYLE_SPECS.murano_crystal;
  assert.equal(crystal.clearcoat, 1.0);
  assert.ok(crystal.roughness <= 0.06, `Expected glossy crystal roughness <= 0.06, got ${crystal.roughness}`);
  for (const tone of crystal.tones) {
    const base = hexToHsl(tone.baseHex);
    assert.ok(
      base.s >= 0.88 && base.l >= 0.42 && base.l <= 0.60,
      `Expected pure deeply saturated jewel tone for ${tone.id}, got s=${base.s.toFixed(2)}, l=${base.l.toFixed(2)}`
    );
  }
});



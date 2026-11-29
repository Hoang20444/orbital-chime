import test from "node:test";
import assert from "node:assert/strict";
import {
  BAR_IMPACT_DURATION,
  MUSIC_BAR_VARIANTS,
  computeLocalHitX,
  evaluateCollisionPulse,
  getMusicBarVariant,
} from "../src/engine/crystalBarPalette.ts";

test("all 6 sculptural music bar variants have unique solid colors and geometry styles", () => {
  assert.equal(MUSIC_BAR_VARIANTS.length, 6);
  const ids = new Set(MUSIC_BAR_VARIANTS.map((v) => v.id));
  const hexes = new Set(MUSIC_BAR_VARIANTS.map((v) => v.baseHex));
  const styles = new Set(MUSIC_BAR_VARIANTS.map((v) => v.geometryStyle));
  assert.equal(ids.size, 6);
  assert.equal(hexes.size, 6);
  assert.equal(styles.size, 6);
});

test("sequential preset/level bar IDs cycle across all 6 distinct variants with zero adjacent duplicates", () => {
  const assigned = ["b1", "b2", "b3", "b4", "b5", "b6"].map(
    (id) => getMusicBarVariant(id, "marimba").id
  );
  assert.equal(new Set(assigned).size, 6);
  // Deterministic across repeated lookups
  assert.equal(getMusicBarVariant("b3", "marimba").id, assigned[2]);
});

test("computeLocalHitX accurately projects and clamps contact points along angled bars", () => {
  // Horizontal bar from (100, 200) to (300, 200), center=(200,200), len=200, clamp=±88
  assert.equal(Math.round(computeLocalHitX(100, 200, 300, 200, 200, 200)), 0);
  assert.equal(Math.round(computeLocalHitX(100, 200, 300, 200, 250, 200)), 50);
  assert.equal(Math.round(computeLocalHitX(100, 200, 300, 200, 500, 200)), 88);
  assert.equal(Math.round(computeLocalHitX(100, 200, 300, 200, -50, 200)), -88);
});

test("evaluateCollisionPulse is strictly unlit at idle, peaks on contact, and decays cleanly", () => {
  const idle = evaluateCollisionPulse(-1);
  assert.equal(idle.active, false);
  assert.equal(idle.coreGlow, 0);
  assert.equal(idle.contactPeak, 0);

  const onHit = evaluateCollisionPulse(0.01, 1.0);
  assert.equal(onHit.active, true);
  assert.ok(onHit.contactPeak > 0.8);
  assert.ok(onHit.coreGlow > 0.9);

  const mid = evaluateCollisionPulse(BAR_IMPACT_DURATION * 0.5, 1.0);
  assert.equal(mid.active, true);
  assert.ok(mid.coreGlow < onHit.coreGlow);
  assert.ok(mid.rippleAlpha > 0.15);
  assert.ok(mid.sparkleAlpha > 0.15);

  const done = evaluateCollisionPulse(BAR_IMPACT_DURATION + 0.05, 1.0);
  assert.equal(done.active, false);
  assert.equal(done.coreGlow, 0);
  assert.equal(done.rippleAlpha, 0);
});

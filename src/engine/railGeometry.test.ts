import test from "node:test";
import assert from "node:assert/strict";
import { buildRailGeometry } from "./railGeometry";
import { sculptMarbleSong } from "../music/MarbleSongSculptor";
import { MARBLE_SONGS } from "../data/marbleSongs";
import type { TransferRailPiece } from "./types";

function makeTestRail(overrides: Partial<TransferRailPiece>): TransferRailPiece {
  return {
    id: "test_rail",
    variant: "u",
    x: 400,
    y: 400,
    rotation: 0,
    armLength: 90,
    openingAngle: 80,
    curvature: 0.82,
    slopeBias: 0,
    railSpacing: 12.8,
    bridgeSpacing: 18,
    boost: 0.38,
    ...overrides,
  };
}

function tangentAngleDeg(tx: number, ty: number): number {
  return (Math.atan2(ty, tx) * 180) / Math.PI;
}

test("U-curve Dual Rail curves deeply downward (+Y) and strongly redirects trajectory", () => {
  const geom = buildRailGeometry(makeTestRail({ variant: "u", armLength: 90, curvature: 0.82 }));
  const chordMidY = (geom.entryPoint.y + geom.exitPoint.y) * 0.5;
  const maxY = Math.max(...geom.centerPoints.map((p) => p.y));
  const downwardSag = maxY - chordMidY;

  // Must curve deeply downward in +Y-down screen coordinates (∪ trough, never inverted ∩ arch)
  assert.ok(
    downwardSag >= 58,
    `Expected deep downward sag >= 58px for U-rail, got ${downwardSag.toFixed(1)}px`
  );

  // Entry plunges downward (+Y), exit sweeps upward (-Y) while staying lower than entry for smooth gravity flow
  const entryDeg = tangentAngleDeg(geom.entryTangent.x, geom.entryTangent.y);
  const exitDeg = tangentAngleDeg(geom.exitTangent.x, geom.exitTangent.y);
  const deflection = Math.abs(entryDeg - exitDeg);
  assert.ok(entryDeg > 40, `Expected steep downward entry angle > 40°, got ${entryDeg.toFixed(1)}°`);
  assert.ok(exitDeg < -25, `Expected upward exit sweep < -25°, got ${exitDeg.toFixed(1)}°`);
  assert.ok(
    deflection >= 85,
    `Expected trajectory redirection >= 85°, got ${deflection.toFixed(1)}°`
  );
  assert.ok(
    geom.exitPoint.y > geom.entryPoint.y,
    `Expected gravity-assisted net drop (exitY > entryY), got ${geom.entryPoint.y} -> ${geom.exitPoint.y}`
  );

  // Flipped rail must mirror horizontally and preserve high-entry -> low-exit gravity flow
  const flippedGeom = buildRailGeometry(
    makeTestRail({ variant: "u", armLength: 90, curvature: 0.82, flipped: true })
  );
  assert.ok(
    flippedGeom.entryPoint.x > flippedGeom.exitPoint.x,
    "Expected flipped U-rail to enter on right and exit on left"
  );
  assert.ok(
    flippedGeom.exitPoint.y > flippedGeom.entryPoint.y,
    "Expected flipped U-rail to preserve downhill gravity flow"
  );

  // Dense rollercoaster cross-ties
  assert.ok(
    geom.bridges.length >= 10,
    `Expected dense cross-ties (>= 10), got ${geom.bridges.length}`
  );
});

test("S-wave Dual Rail plunges deeply into a downward valley before sweeping over a crest", () => {
  const geom = buildRailGeometry(makeTestRail({ variant: "s", armLength: 90, curvature: 0.84 }));
  const chordMidY = (geom.entryPoint.y + geom.exitPoint.y) * 0.5;
  const maxY = Math.max(...geom.centerPoints.map((p) => p.y));
  const downwardSag = maxY - chordMidY;

  assert.ok(
    downwardSag >= 48,
    `Expected deep downward trough >= 48px for S-wave rail, got ${downwardSag.toFixed(1)}px`
  );
  // Valley nadir should occur in the first half (u < 0.5) before rising toward the crest
  let nadirIdx = 0;
  for (let i = 1; i < geom.centerPoints.length; i++) {
    if (geom.centerPoints[i].y > geom.centerPoints[nadirIdx].y) nadirIdx = i;
  }
  const nadirU = nadirIdx / (geom.centerPoints.length - 1);
  assert.ok(
    nadirU > 0.2 && nadirU < 0.55,
    `Expected S-wave downward valley nadir in first half (0.2..0.55), got u=${nadirU.toFixed(2)}`
  );
});

test("V-curve Dual Rail forms a deep sweeping valley with strong trajectory deflection", () => {
  const geom = buildRailGeometry(
    makeTestRail({ variant: "v", armLength: 88, openingAngle: 78, curvature: 0.84 })
  );
  const chordMidY = (geom.entryPoint.y + geom.exitPoint.y) * 0.5;
  const maxY = Math.max(...geom.centerPoints.map((p) => p.y));
  const downwardSag = maxY - chordMidY;
  const entryDeg = tangentAngleDeg(geom.entryTangent.x, geom.entryTangent.y);
  const exitDeg = tangentAngleDeg(geom.exitTangent.x, geom.exitTangent.y);
  const deflection = Math.abs(entryDeg - exitDeg);

  assert.ok(downwardSag >= 36, `Expected V-curve downward sag >= 36px, got ${downwardSag.toFixed(1)}px`);
  assert.ok(
    deflection >= 85,
    `Expected V-curve trajectory redirection >= 85°, got ${deflection.toFixed(1)}°`
  );
});

test("Sculpted built-in songs contain frequent deeply curved Dual Rails, zero straight sticks, and zero stacked/overlapping bars", () => {
  const sampleIds = [
    "fur_elise",
    "havana_groove",
    "broken_world",
    "river_flows_in_you",
    "faded_alan_walker",
    "shape_of_you",
  ];
  const sampleSongs = sampleIds
    .map((id) => MARBLE_SONGS.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  let totalRails100 = 0;
  let totalRails70 = 0;
  let totalStraight = 0;

  for (const song of sampleSongs) {
    for (const fallSpeedScale of [0.7, 1.0]) {
      const world = sculptMarbleSong(song, { fallSpeedScale });
      if (fallSpeedScale === 1.0) totalRails100 += world.rails.length;
      else totalRails70 += world.rails.length;

      for (const r of world.rails) {
        if (r.variant === "straight") totalStraight++;
        assert.ok(
          r.curvature >= 0.72,
          `Song ${song.id} (${fallSpeedScale}x) rail ${r.id} curvature too shallow: ${r.curvature}`
        );
        assert.ok(
          (r.bridgeSpacing ?? 99) <= 26,
          `Song ${song.id} (${fallSpeedScale}x) rail ${r.id} cross-ties too sparse: ${r.bridgeSpacing}`
        );
      }

      // Strictly zero stacked/overlapping bars across all chains!
      let minBarDist = Infinity;
      for (let i = 0; i < world.bars.length; i++) {
        const a = world.bars[i];
        const ax = (a.ax + a.bx) * 0.5;
        const ay = (a.ay + a.by) * 0.5;
        for (let j = i + 1; j < world.bars.length; j++) {
          const b = world.bars[j];
          const bx = (b.ax + b.bx) * 0.5;
          const by = (b.ay + b.by) * 0.5;
          const d = Math.hypot(ax - bx, ay - by);
          if (d < minBarDist) minBarDist = d;
        }
      }
      assert.ok(
        minBarDist >= 30,
        `Song ${song.id} at ${fallSpeedScale}x fall speed has overlapping bars (minDist=${minBarDist.toFixed(1)}px)`
      );
    }
  }

  assert.equal(totalStraight, 0, "Expected zero straight stick rails in sculpted songs");
  assert.ok(
    totalRails100 >= sampleSongs.length * 4,
    `Expected frequent curved rails at 1.0x (>= ${sampleSongs.length * 4}), got ${totalRails100}`
  );
  assert.ok(
    totalRails70 >= sampleSongs.length * 3,
    `Expected frequent curved rails at 0.7x (>= ${sampleSongs.length * 3}), got ${totalRails70}`
  );
});

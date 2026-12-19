import test from "node:test";
import assert from "node:assert/strict";
import { buildRailGeometry } from "./railGeometry";
import { stepFixed } from "./physics";
import { computeSongOneLoopTicks, sculptMarbleSong } from "../music/MarbleSongSculptor";
import { MARBLE_SONGS } from "../data/marbleSongs";
import type { TransferRailPiece, WorldState } from "./types";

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

test("Glide Chute, Double Wave, and Brake Cradle Dual Rails have smooth downhill geometry, mirror symmetry, and dense cross-ties", () => {
  const chute = buildRailGeometry(makeTestRail({ variant: "chute", armLength: 96, curvature: 0.86 }));
  const chuteSpanX = Math.abs(chute.exitPoint.x - chute.entryPoint.x);
  assert.ok(chuteSpanX >= 210, `Expected wide chute span >= 210px, got ${chuteSpanX.toFixed(1)}px`);
  assert.ok(chute.exitPoint.y > chute.entryPoint.y + 45, "Expected chute net downhill drop > 45px");
  assert.ok(chute.bridges.length >= 10, `Expected dense chute bridges >= 10, got ${chute.bridges.length}`);

  const doubleS = buildRailGeometry(makeTestRail({ variant: "double_s", armLength: 96, curvature: 0.88 }));
  const doubleSpanX = Math.abs(doubleS.exitPoint.x - doubleS.entryPoint.x);
  assert.ok(doubleSpanX >= 200, `Expected wide double_s span >= 200px, got ${doubleSpanX.toFixed(1)}px`);
  assert.ok(doubleS.exitPoint.y > doubleS.entryPoint.y + 45, "Expected double_s net downhill drop > 45px");
  // Verify twin harmonic undulations in local y slope
  let slopeSignFlips = 0;
  let prevDelta = 0;
  for (let i = 2; i < doubleS.centerPoints.length - 1; i++) {
    const dy1 = doubleS.centerPoints[i].y - doubleS.centerPoints[i - 1].y;
    const dy0 = doubleS.centerPoints[i - 1].y - doubleS.centerPoints[i - 2].y;
    const dd = dy1 - dy0;
    if (prevDelta !== 0 && Math.sign(dd) !== Math.sign(prevDelta) && Math.abs(dd) > 0.05) {
      slopeSignFlips++;
      prevDelta = dd;
    } else if (prevDelta === 0 && Math.abs(dd) > 0.05) {
      prevDelta = dd;
    }
  }
  assert.ok(slopeSignFlips >= 2, `Expected multiple wave inflections on double_s, got ${slopeSignFlips}`);

  const cradle = buildRailGeometry(makeTestRail({ variant: "cradle", armLength: 90, curvature: 0.88 }));
  const cradleChordMidY = (cradle.entryPoint.y + cradle.exitPoint.y) * 0.5;
  const cradleMaxY = Math.max(...cradle.centerPoints.map((p) => p.y));
  const cradleSag = cradleMaxY - cradleChordMidY;
  assert.ok(cradleSag >= 62, `Expected deep decelerating cradle basin >= 62px, got ${cradleSag.toFixed(1)}px`);
  assert.ok(cradle.exitPoint.y > cradle.entryPoint.y, "Expected cradle net downhill drop");

  for (const variant of ["chute", "double_s", "cradle"] as const) {
    const flipped = buildRailGeometry(makeTestRail({ variant, armLength: 92, curvature: 0.85, flipped: true }));
    assert.ok(
      flipped.entryPoint.x > flipped.exitPoint.x,
      `Expected flipped ${variant} to enter on right and exit on left`
    );
    assert.ok(
      flipped.exitPoint.y > flipped.entryPoint.y,
      `Expected flipped ${variant} to preserve downhill gravity flow`
    );
    assert.ok(
      flipped.bridges.length >= 10,
      `Expected flipped ${variant} dense cross-ties >= 10, got ${flipped.bridges.length}`
    );
  }
});

test("Negative-boost Dual Rail smoothly brakes fast marbles without stalling", () => {
  const simulateRailExit = (variant: "chute" | "cradle", boost: number) => {
    const rail = makeTestRail({
      id: "brake_rail",
      variant,
      x: 420,
      y: 360,
      armLength: 96,
      curvature: 0.86,
      boost,
    });
    const geom = buildRailGeometry(rail);
    const world: WorldState = {
      bpm: 120,
      gravity: 690,
      scaleId: "pentatonic",
      bars: [],
      bumpers: [],
      splitters: [],
      rails: [rail],
      emitters: [],
      rings: [],
      marbles: [
        {
          id: 1,
          x: geom.entryPoint.x + geom.entryTangent.x * 8 + geom.entryUpNormal.x * (geom.supportHeight + 2),
          y: geom.entryPoint.y + geom.entryTangent.y * 8 + geom.entryUpNormal.y * (geom.supportHeight + 2),
          prevX: geom.entryPoint.x + geom.entryTangent.x * 8 + geom.entryUpNormal.x * (geom.supportHeight + 2),
          prevY: geom.entryPoint.y + geom.entryTangent.y * 8 + geom.entryUpNormal.y * (geom.supportHeight + 2),
          vx: geom.entryTangent.x * 420,
          vy: geom.entryTangent.y * 420,
          radius: 9.5,
          age: 0,
          trail: [],
          cooldowns: {},
          splitHistory: {},
          squash: 0,
          squashAngle: 0,
        },
      ],
      ripples: [],
      popups: [],
      beatClock: 0,
      nextMarbleId: 2,
      allChargedTimer: 0,
      levelSolved: false,
    };

    let exited = false;
    let exitSpeed = 0;
    let peakOnRail = 0;
    for (let tick = 0; tick < 280; tick++) {
      stepFixed(world, true);
      const m = world.marbles[0];
      if (!m) break;
      const spd = Math.hypot(m.vx, m.vy);
      if (m.x >= geom.entryPoint.x && m.x <= geom.exitPoint.x) {
        if (spd > peakOnRail) peakOnRail = spd;
      }
      if (m.x > geom.exitPoint.x + 8) {
        exited = true;
        exitSpeed = spd;
        break;
      }
    }
    return { exited, exitSpeed, peakOnRail };
  };

  for (const variant of ["chute", "cradle"] as const) {
    const braked = simulateRailExit(variant, -0.36);
    const boosted = simulateRailExit(variant, 0.25);
    assert.ok(braked.exited, `Expected braked marble on ${variant} rail to exit cleanly without stalling`);
    assert.ok(boosted.exited, `Expected boosted marble on ${variant} rail to exit cleanly`);
    assert.ok(
      braked.exitSpeed < boosted.exitSpeed - 25,
      `Expected negative-boost ${variant} exit speed (${braked.exitSpeed.toFixed(1)}) to be noticeably calmer than boosted (${boosted.exitSpeed.toFixed(1)})`
    );
    assert.ok(
      braked.exitSpeed >= 95,
      `Expected braked ${variant} exit speed (${braked.exitSpeed.toFixed(1)}) to stay lively (>= 95 px/s)`
    );
  }
});

test("All sculpted built-in songs have zero bumpers, diverse curved Dual Rails, calmer gravity, and zero stacked/overlapping bars", () => {
  let totalRails100 = 0;
  let totalRails70 = 0;
  let totalStraight = 0;
  const variantsSeen = new Set<string>();
  const variantCounts: Record<string, number> = {};
  let maxSculptMs = 0;

  for (const song of MARBLE_SONGS) {
    for (const fallSpeedScale of [0.7, 1.0]) {
      const t0 = performance.now();
      const world = sculptMarbleSong(song, { fallSpeedScale });
      const elapsed = performance.now() - t0;
      if (elapsed > maxSculptMs) maxSculptMs = elapsed;

      // 1. Strictly ZERO bumpers and ZERO silent dummy bars across every song!
      assert.equal(
        world.bumpers.length,
        0,
        `Song ${song.id} (${fallSpeedScale}x) must have zero bumpers, found ${world.bumpers.length}`
      );
      const silentBars = world.bars.filter((b) => b.silent).length;
      assert.equal(
        silentBars,
        0,
        `Song ${song.id} (${fallSpeedScale}x) must have zero silent bars, found ${silentBars}`
      );

      // 2. Calmer fall gravity (~25-30% slower than legacy 940)
      if (fallSpeedScale === 1.0) {
        assert.ok(
          world.gravity <= 700,
          `Song ${song.id} at 1.0x gravity should be <= 700, got ${world.gravity}`
        );
        totalRails100 += world.rails.length;
      } else {
        assert.ok(
          world.gravity <= 500,
          `Song ${song.id} at 0.7x gravity should be <= 500, got ${world.gravity}`
        );
        totalRails70 += world.rails.length;
      }

      // 3. Curved Dual Rail quality, mid-song presence & full-song vertical distribution
      const midRails = world.rails.filter((r) => r.id.includes("_midrail_"));
      assert.ok(
        midRails.length >= 3,
        `Song ${song.id} (${fallSpeedScale}x) must place mid-song Dual Rails throughout the track (>= 3), got ${midRails.length}`
      );
      const barYs = world.bars.map((b) => (b.ay + b.by) * 0.5);
      const minBarY = Math.min(...barYs);
      const maxBarY = Math.max(...barYs);
      const barSpanY = Math.max(1, maxBarY - minBarY);
      const deepestMidRailPct =
        ((Math.max(...midRails.map((r) => r.y)) - minBarY) / barSpanY) * 100;
      assert.ok(
        deepestMidRailPct >= 60,
        `Song ${song.id} (${fallSpeedScale}x) mid-song Dual Rails must extend past 60% of song height (not only near emitter), got ${deepestMidRailPct.toFixed(1)}%`
      );

      for (const r of world.rails) {
        if (r.variant === "straight") totalStraight++;
        variantsSeen.add(r.variant);
        variantCounts[r.variant] = (variantCounts[r.variant] ?? 0) + 1;
        assert.ok(
          r.curvature >= 0.72,
          `Song ${song.id} (${fallSpeedScale}x) rail ${r.id} curvature too shallow: ${r.curvature}`
        );
        assert.ok(
          (r.bridgeSpacing ?? 99) <= 26,
          `Song ${song.id} (${fallSpeedScale}x) rail ${r.id} cross-ties too sparse: ${r.bridgeSpacing}`
        );
      }

      // 4. Strictly zero stacked/overlapping bars across all chains!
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

  assert.ok(totalStraight >= 1, "Expected straight horizontal dual rails in sculpted songs");
  assert.ok(
    totalRails100 >= MARBLE_SONGS.length * 7,
    `Expected rich Dual Rail density at 1.0x (>= ${MARBLE_SONGS.length * 7}), got ${totalRails100}`
  );
  assert.ok(
    totalRails70 >= MARBLE_SONGS.length * 10,
    `Expected rich Dual Rail density at 0.7x (>= ${MARBLE_SONGS.length * 10}), got ${totalRails70}`
  );
  assert.ok(
    variantsSeen.size >= 4,
    `Expected at least 4 distinct Dual Rail variants (including straight horizontal) across built-in songs, got ${[...variantsSeen].join(", ")}`
  );
});

test("Multi-chain built-in songs keep parallel marbles descending side-by-side vertically", () => {
  for (const song of MARBLE_SONGS) {
    const chainCount = song.chains.filter((c) => c.notes.length > 0).length;
    if (chainCount < 2) continue;

    for (const fallSpeedScale of [0.7, 1.0]) {
      const world = sculptMarbleSong(song, { fallSpeedScale });
      const totalTicks = computeSongOneLoopTicks(song.loopBeats, song.bpm);
      const maxBarY = Math.max(...world.bars.map((b) => Math.max(b.ay, b.by)));
      let sumSpread = 0;
      let sampleCount = 0;
      let maxSpread = 0;

      for (let t = 0; t < totalTicks; t++) {
        stepFixed(world, true);
        const wave1 = world.marbles.filter(
          (m) => m.id <= chainCount && m.y <= maxBarY + 20
        );
        if (wave1.length >= 2) {
          let minY = Infinity;
          let maxY = -Infinity;
          for (const m of wave1) {
            if (m.y < minY) minY = m.y;
            if (m.y > maxY) maxY = m.y;
          }
          const spread = maxY - minY;
          sumSpread += spread;
          sampleCount++;
          if (spread > maxSpread) maxSpread = spread;
        }
      }

      const avgSpread = sumSpread / Math.max(1, sampleCount);
      assert.ok(
        avgSpread <= 155,
        `Song ${song.id} (${fallSpeedScale}x) parallel marbles avg vertical spread too large: ${avgSpread.toFixed(1)}px`
      );
      assert.ok(
        maxSpread <= 370,
        `Song ${song.id} (${fallSpeedScale}x) parallel marbles max vertical spread too large: ${maxSpread.toFixed(1)}px`
      );
    }
  }
});

test("Real-world Dual Rail physics launches marbles upward off ski-jump curves and rebounds steep vertical drops without sticking", () => {
  // 1. Upward-curving U and Cradle rails (pure gravity, boost = 0) must launch marbles UPWARD (vy < -50) into a real parabolic arc above exitPoint.y
  for (const variant of ["u", "cradle"] as const) {
    const rail = makeTestRail({
      id: `launch_${variant}`,
      variant,
      x: 420,
      y: 360,
      rotation: 0.14,
      armLength: 72,
      curvature: 0.85,
      slopeBias: 0.16,
      boost: 0,
    });
    const geom = buildRailGeometry(rail);
    const entrySpeed = 240;
    const world: WorldState = {
      bpm: 120,
      gravity: 345,
      scaleId: "pentatonic",
      bars: [],
      bumpers: [],
      splitters: [],
      rails: [rail],
      emitters: [],
      rings: [],
      marbles: [
        {
          id: 1,
          x: geom.entryPoint.x + geom.entryTangent.x * 4 + geom.entryUpNormal.x * (geom.supportHeight + 0.3),
          y: geom.entryPoint.y + geom.entryTangent.y * 4 + geom.entryUpNormal.y * (geom.supportHeight + 0.3),
          vx: geom.entryTangent.x * entrySpeed,
          vy: geom.entryTangent.y * entrySpeed,
          radius: 11,
          hue: 200,
          color: "#fff",
          trail: [],
          age: 0,
          maxAge: 99,
          zPlane: 0,
          cooldowns: {},
        },
      ],
      ripples: [],
      popups: [],
      beatClock: 0,
      nextMarbleId: 2,
      allChargedTimer: 0,
      levelSolved: false,
    };

    let exited = false;
    let exitVy = 0;
    let minYAfterExit = Infinity;
    for (let t = 0; t < 240; t++) {
      const evs = stepFixed(world, true);
      const m = world.marbles[0];
      if (!m) break;
      for (const ev of evs) {
        if (ev.type === "rail_exit" && ev.railId === rail.id) {
          exited = true;
          exitVy = m.vy;
        }
      }
      if (exited && m.y < minYAfterExit) {
        minYAfterExit = m.y;
      }
    }
    const riseAboveExitLip = geom.exitPoint.y - minYAfterExit;
    assert.ok(exited, `Expected marble to cleanly exit ${variant} rail under pure gravity`);
    assert.ok(
      exitVy < -50,
      `Expected ${variant} rail to launch marble upward (exitVy < -50), got ${exitVy.toFixed(1)} px/s`
    );
    assert.ok(
      riseAboveExitLip > 10,
      `Expected marble to soar > 10px above ${variant} exit lip, got ${riseAboveExitLip.toFixed(1)}px`
    );
  }

  // 2. Steep vertical drop onto a horizontal Dual Rail must rebound elastically upward instead of gluing dead onto the rods
  const flatRail = makeTestRail({
    id: "drop_rail",
    variant: "straight",
    x: 420,
    y: 420,
    rotation: 0.02,
    armLength: 90,
    slopeBias: 0,
    boost: 0,
  });
  const dropWorld: WorldState = {
    bpm: 120,
    gravity: 460,
    scaleId: "pentatonic",
    bars: [],
    bumpers: [],
    splitters: [],
    rails: [flatRail],
    emitters: [],
    rings: [],
    marbles: [
      {
        id: 1,
        x: 420,
        y: 260,
        vx: 10,
        vy: 160,
        radius: 11,
        hue: 200,
        color: "#fff",
        trail: [],
        age: 0,
        maxAge: 99,
        zPlane: 0,
        cooldowns: {},
      },
    ],
    ripples: [],
    popups: [],
    beatClock: 0,
    nextMarbleId: 2,
    allChargedTimer: 0,
    levelSolved: false,
  };
  let peakUpwardVy = 0;
  for (let t = 0; t < 120; t++) {
    stepFixed(dropWorld, true);
    const m = dropWorld.marbles[0];
    if (m && m.vy < peakUpwardVy) {
      peakUpwardVy = m.vy;
    }
  }
  assert.ok(
    peakUpwardVy < -45,
    `Expected steep vertical drop onto Dual Rail to rebound upward (vy < -45), got ${peakUpwardVy.toFixed(1)} px/s`
  );
});




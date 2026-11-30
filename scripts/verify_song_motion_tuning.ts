import assert from "node:assert/strict";
import { MARBLE_SONGS, type MarbleSongDef } from "../src/data/marbleSongs.ts";
import { FIXED_DT, stepFixed } from "../src/engine/physics.ts";
import {
  computeSongOneLoopTicks,
  sculptMarbleSong,
  SONG_GRAVITY,
} from "../src/music/MarbleSongSculptor.ts";
import { createBlankDraft, draftToMarbleSongDef } from "../src/music/customSongsStore.ts";

console.log("=== Verifying Song Fall Speed & Bar Spacing Tuning Matrix ===");

const FALL_SCALES = [0.48, 0.7, 0.85, 1.05];
const SPACING_SCALES = [0.82, 1.0, 1.35, 1.55];

const customStarter = draftToMarbleSongDef(createBlankDraft());
const SONGS_TO_TEST: MarbleSongDef[] = [...MARBLE_SONGS, customStarter];

function measureAverageAdjacentDist(song: MarbleSongDef, barSpacingScale: number): number {
  const world = sculptMarbleSong(song, { fallSpeedScale: 0.7, barSpacingScale });
  let sum = 0;
  let count = 0;
  for (const chain of song.chains) {
    const chainBars = world.bars.filter((b) => b.trackChannel === chain.trackChannel);
    for (let i = 0; i + 1 < chainBars.length; i++) {
      const a = chainBars[i];
      const b = chainBars[i + 1];
      const acx = (a.ax + a.bx) * 0.5;
      const acy = (a.ay + a.by) * 0.5;
      const bcx = (b.ax + b.bx) * 0.5;
      const bcy = (b.ay + b.by) * 0.5;
      sum += Math.hypot(bcx - acx, bcy - acy);
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}

for (const song of SONGS_TO_TEST) {
  for (const fallSpeedScale of FALL_SCALES) {
    for (const barSpacingScale of SPACING_SCALES) {
      const world = sculptMarbleSong(song, { fallSpeedScale, barSpacingScale });
      const expectedGravity = Math.round(SONG_GRAVITY * fallSpeedScale * 100) / 100;
      assert.equal(
        world.gravity,
        expectedGravity,
        `${song.id} (${fallSpeedScale}x, ${barSpacingScale}x) gravity mismatch: ${world.gravity} vs ${expectedGravity}`
      );

      const totalTicks = computeSongOneLoopTicks(song.loopBeats, song.bpm);
      const hitsByBar = new Map<string, number[]>();
      const strayBars: string[] = [];

      for (let tick = 0; tick < totalTicks; tick++) {
        const events = stepFixed(world, true);
        for (const ev of events) {
          if (ev.type === "bar_hit") {
            const arr = hitsByBar.get(ev.barId) ?? [];
            arr.push(tick);
            hitsByBar.set(ev.barId, arr);
            if (arr.length > 1) {
              strayBars.push(`${ev.barId}@${tick}`);
            }
          }
        }
      }

      let missed = 0;
      let maxErrMs = 0;
      let leadInSecRef: number | null = null;

      for (const chain of song.chains) {
        for (let i = 0; i < chain.notes.length; i++) {
          const note = chain.notes[i];
          const barId = `song_${song.id}_${chain.id}_${i}`;
          const hits = hitsByBar.get(barId);
          if (!hits || hits.length === 0) {
            missed++;
            continue;
          }
          const actualSec = hits[0] * FIXED_DT;
          const expectedScoreSec = (note.beat * 60) / song.bpm;
          if (leadInSecRef === null && chain === song.chains[0] && i === 0) {
            leadInSecRef = actualSec - expectedScoreSec;
          }
          if (leadInSecRef !== null) {
            maxErrMs = Math.max(
              maxErrMs,
              Math.abs(actualSec - (expectedScoreSec + leadInSecRef)) * 1000
            );
          }
        }
      }

      assert.equal(
        missed,
        0,
        `${song.id} fall=${fallSpeedScale} spacing=${barSpacingScale} missed=${missed}`
      );
      assert.equal(
        strayBars.length,
        0,
        `${song.id} fall=${fallSpeedScale} spacing=${barSpacingScale} stray=${strayBars.join(",")}`
      );
      assert.ok(
        maxErrMs < 8,
        `${song.id} fall=${fallSpeedScale} spacing=${barSpacingScale} timing drift too high: ${maxErrMs.toFixed(2)}ms`
      );
    }
  }

  const compactAvg = measureAverageAdjacentDist(song, 0.82);
  const wideAvg = measureAverageAdjacentDist(song, 1.45);
  assert.ok(
    wideAvg > compactAvg * 1.1,
    `${song.id} expected wide spacing (${wideAvg.toFixed(1)}px) > compact*1.1 (${(compactAvg * 1.1).toFixed(1)}px)`
  );
  console.log(
    `[PASS] ${song.id}: 16x matrix passed (missed=0, stray=0, avgDist ${compactAvg.toFixed(1)}px -> ${wideAvg.toFixed(1)}px)`
  );
}

console.log("ALL 80 SONG MOTION MATRIX COMBINATIONS PASSED 100%!");

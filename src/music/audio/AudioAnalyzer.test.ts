import assert from "node:assert/strict";
import test from "node:test";
import { midiToFreq } from "../../audio/scales.ts";
import { sculptMarbleSong } from "../MarbleSongSculptor.ts";
import { convertDraftToMarbleSong } from "../midi/MidiToMarbleSong.ts";
import {
  analyzeAudioClipToDraft,
  findAudioClimaxRegions,
} from "./AudioAnalyzer.ts";

const SR = 44100;

function addPianoNote(
  buf: Float32Array,
  startSec: number,
  durSec: number,
  midi: number,
  amp: number
) {
  const f0 = midiToFreq(midi);
  const startIdx = Math.max(0, Math.floor(startSec * SR));
  const len = Math.min(buf.length - startIdx, Math.floor(durSec * SR));
  if (len <= 0) return;

  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const attack = 1 - Math.exp(-t * 170);
    const decay = Math.exp(-t * 4.8);
    const env = attack * decay * amp;
    const sample =
      Math.sin(2 * Math.PI * f0 * t) * 1.0 +
      Math.sin(2 * Math.PI * f0 * 2 * t) * 0.42 * Math.exp(-t * 2.0) +
      Math.sin(2 * Math.PI * f0 * 3 * t) * 0.22 * Math.exp(-t * 3.5) +
      Math.sin(2 * Math.PI * f0 * 4 * t) * 0.1 * Math.exp(-t * 5.0);
    buf[startIdx + i] += sample * env;
  }
}

function addKick(buf: Float32Array, startSec: number, amp = 0.85) {
  const startIdx = Math.max(0, Math.floor(startSec * SR));
  const len = Math.min(buf.length - startIdx, Math.floor(0.16 * SR));
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const freq = 46 + 115 * Math.exp(-t * 38);
    phase += (2 * Math.PI * freq) / SR;
    const env = Math.exp(-t * 18) * amp;
    buf[startIdx + i] += Math.sin(phase) * env;
  }
}

function addSnare(buf: Float32Array, startSec: number, amp = 0.65) {
  const startIdx = Math.max(0, Math.floor(startSec * SR));
  const len = Math.min(buf.length - startIdx, Math.floor(0.14 * SR));
  let seed = 1337 + startIdx;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const noise = (seed / 0xffffffff) * 2 - 1;
    const body = Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t * 24) * 0.45;
    const snap = noise * Math.exp(-t * 22) * 0.85;
    buf[startIdx + i] += (body + snap) * amp;
  }
}

function addHiHat(buf: Float32Array, startSec: number, amp = 0.35) {
  const startIdx = Math.max(0, Math.floor(startSec * SR));
  const len = Math.min(buf.length - startIdx, Math.floor(0.05 * SR));
  let seed = 9001 + startIdx;
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const raw = (seed / 0xffffffff) * 2 - 1;
    // Simple 1-pole high-pass so energy sits in 4kHz..10kHz hat band
    const hp = raw - prev * 0.88;
    prev = raw;
    buf[startIdx + i] += hp * Math.exp(-t * 65) * amp;
  }
}

test("polyphonic solo piano arpeggio: detects 1/16 grid, key, multi-voice harmony & suppresses fake drums", () => {
  const bpm = 120;
  const beatSec = 60 / bpm;
  const totalBeats = 16;
  const buf = new Float32Array(Math.ceil((totalBeats + 2) * beatSec * SR));

  const progression = [
    { bass: 45, chord: [64, 69, 72, 76] }, // Am
    { bass: 41, chord: [65, 69, 72, 77] }, // F
    { bass: 48, chord: [64, 67, 72, 79] }, // C
    { bass: 43, chord: [62, 67, 71, 74] }, // G
  ];

  for (let bar = 0; bar < 4; bar++) {
    const { bass, chord } = progression[bar];
    const barBeat = bar * 4;
    // Left-hand bass on beats 0 and 2 of each bar
    addPianoNote(buf, barBeat * beatSec, 0.9, bass, 0.42);
    addPianoNote(buf, (barBeat + 2) * beatSec, 0.9, bass, 0.38);

    // Simultaneous 2-note chord strikes on downbeats + fast 1/16th arpeggios
    for (let step = 0; step < 16; step++) {
      const t = (barBeat + step * 0.25) * beatSec;
      const topNote = chord[step % chord.length];
      addPianoNote(buf, t, 0.28, topNote, 0.32);
      if (step % 4 === 0) {
        // Simultaneous inner harmony tone for polyphonic richness
        addPianoNote(buf, t, 0.45, chord[0], 0.24);
      }
    }
  }

  const res = analyzeAudioClipToDraft(buf, SR, {
    title: "Solo Piano Arpeggio",
    startSec: 0,
    loopBeats: 16,
    density: "balanced",
    snapToKey: true,
    includeMelody: true,
    includeHarmony: true,
    includeBass: true,
    includeDrums: "auto",
  });

  // Tempo accuracy (allow exact 120 or half/double octave tolerance within 3 BPM)
  const bpmErr = Math.min(
    Math.abs(res.detectedBpm - 120),
    Math.abs(res.detectedBpm - 60)
  );
  assert.ok(bpmErr <= 3, `Expected detected BPM near 120, got ${res.detectedBpm}`);

  // Key detection: A minor (root 9) or relative C major (root 0)
  assert.ok(
    res.keyInfo.rootPc === 9 || res.keyInfo.rootPc === 0,
    `Expected A minor / C major key, got ${res.keyInfo.label}`
  );

  // Fast 1/16th arpeggios auto-detected
  assert.equal(res.detectedGridStep, 0.25, "Should detect 1/16th grid on fast piano arpeggios");

  // Solo piano must NOT trigger fake drums in auto mode
  assert.equal(res.hasPercussion, false, `Expected solo piano hasPercussion=false, score=${res.percussionScore}`);
  assert.equal(res.draft.drumNotes.length, 0, "Solo piano in auto mode should emit 0 fake drums");

  // Multi-voice polyphonic extraction
  assert.ok(res.draft.melodyNotes.length >= 16, `Expected >=16 melody notes, got ${res.draft.melodyNotes.length}`);
  assert.ok((res.draft.harmonyNotes?.length ?? 0) >= 4, `Expected >=4 harmony notes, got ${res.draft.harmonyNotes?.length ?? 0}`);
  assert.ok(res.draft.bassNotes.length >= 4, `Expected >=4 bass notes, got ${res.draft.bassNotes.length}`);

  // Full compilation into multi-ball 3D marble machine
  const songDef = convertDraftToMarbleSong(res.draft);
  assert.ok(songDef.chains.length >= 3, `Expected >=3 parallel marble lanes, got ${songDef.chains.length}`);
  assert.ok(
    songDef.chains.some((c) => c.id.startsWith("harmony")),
    "Compiled MarbleSongDef should include a dedicated parallel harmony lane"
  );

  const world = sculptMarbleSong(songDef, "piano");
  assert.ok(world.bars.length >= 15, `Expected sculpted 3D bars >=15, got ${world.bars.length}`);
  assert.ok(world.emitters.length >= 3, `Expected >=3 synchronized marble emitters, got ${world.emitters.length}`);
  for (const bar of world.bars) {
    assert.ok(
      Number.isFinite(bar.ax) &&
        Number.isFinite(bar.ay) &&
        Number.isFinite(bar.bx) &&
        Number.isFinite(bar.by),
      "All bar endpoint coordinates must be finite"
    );
  }
});

test("percussive drum-kit + synth track: detects hasPercussion=true and extracts drum hits", () => {
  const bpm = 120;
  const beatSec = 60 / bpm;
  const totalBeats = 16;
  const buf = new Float32Array(Math.ceil((totalBeats + 1) * beatSec * SR));

  for (let b = 0; b < totalBeats; b++) {
    const t = b * beatSec;
    if (b % 2 === 0) addKick(buf, t, 0.9);
    else addSnare(buf, t, 0.72);
    addHiHat(buf, t, 0.35);
    addHiHat(buf, t + beatSec * 0.5, 0.32);
    addPianoNote(buf, t, 0.35, b % 4 === 0 ? 72 : 67, 0.22);
  }

  const res = analyzeAudioClipToDraft(buf, SR, {
    title: "Beat Track",
    startSec: 0,
    loopBeats: 16,
    bpmOverride: 120,
    density: "balanced",
    includeDrums: "auto",
  });

  assert.equal(res.hasPercussion, true, `Expected drum track hasPercussion=true, score=${res.percussionScore}`);
  assert.ok(res.draft.drumNotes.length >= 6, `Expected >=6 extracted drum hits, got ${res.draft.drumNotes.length}`);
});

test("findAudioClimaxRegions: locates bright energetic chorus inside quiet intro/outro track", () => {
  const totalSec = 48;
  const buf = new Float32Array(totalSec * SR);

  // Quiet intro (0..14s)
  for (let s = 0; s < 14; s += 1) {
    addPianoNote(buf, s, 0.7, 60, 0.08);
  }
  // Energetic polyphonic chorus/climax (16..32s)
  for (let s = 16; s < 32; s += 0.25) {
    addPianoNote(buf, s, 0.32, 72 + (Math.round(s * 4) % 7), 0.42);
    if (Math.abs(s - Math.round(s)) < 0.05) {
      addPianoNote(buf, s, 0.5, 48, 0.38);
      addPianoNote(buf, s, 0.4, 67, 0.34);
    }
  }
  // Quiet outro (34..48s)
  for (let s = 34; s < 48; s += 1) {
    addPianoNote(buf, s, 0.7, 60, 0.09);
  }

  const regions = findAudioClimaxRegions(buf, SR, 12, 3);
  assert.ok(regions.length >= 1, "Should find at least 1 climax region");
  const top = regions[0];
  assert.ok(
    top.startSec >= 11 && top.startSec <= 22,
    `Expected top climax startSec within chorus [11..22s], got ${top.startSec}s`
  );
});

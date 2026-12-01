import test from "node:test";
import assert from "node:assert/strict";
import { getSoundfontNames } from "smplr";
import type { MelodicInstrumentId } from "./instruments/types.ts";
import {
  freqToMidiAndDetune,
  STUDIO_VOICE_SPECS,
  STUDIO_ZONE_MIDIS,
  StudioSampleBank,
} from "./StudioSampleBank.ts";

const ALL_15_LEAD_VOICES: MelodicInstrumentId[] = [
  "piano",
  "feltPiano",
  "harp",
  "kalimba",
  "guitar",
  "celesta",
  "electricPiano",
  "vibraphone",
  "strings",
  "koto",
  "marimba",
  "ceramic",
  "brass",
  "musicBox",
  "synthLead",
];

test("All 15 Lead Voices + bass voices map to verified smplr studio sources or analog DSP", () => {
  const validSoundfonts = new Set(getSoundfontNames());
  const allVoices: MelodicInstrumentId[] = [...ALL_15_LEAD_VOICES, "bass", "subBass"];

  for (const id of allVoices) {
    const spec = STUDIO_VOICE_SPECS[id];
    assert.ok(spec, `Missing STUDIO_VOICE_SPECS entry for ${id}`);
    assert.ok(
      spec.volume >= 85 && spec.volume <= 124,
      `Volume for ${id} (${spec.volume}) should be calibrated cleanly in 85..124`
    );
    assert.ok(
      spec.defaultDurationSec >= 0.45 && spec.defaultDurationSec <= spec.maxDurationSec,
      `Duration range for ${id} must be valid`
    );

    if (spec.kind === "soundfont") {
      assert.ok(
        spec.soundfont && validSoundfonts.has(spec.soundfont),
        `SoundFont "${spec.soundfont}" for ${id} must exist in smplr catalog`
      );
      assert.equal(spec.kit, "MusyngKite", `${id} should use high-fidelity MusyngKite kit`);
    }
  }

  // Concert Grand Piano & Felt Piano both use Steinway SplendidGrandPiano, differentiated by felt damper filter
  assert.equal(STUDIO_VOICE_SPECS.piano.kind, "splendidGrandPiano");
  assert.equal(STUDIO_VOICE_SPECS.piano.toneFilter, undefined);
  assert.equal(STUDIO_VOICE_SPECS.feltPiano.kind, "splendidGrandPiano");
  assert.ok(
    STUDIO_VOICE_SPECS.feltPiano.toneFilter &&
      STUDIO_VOICE_SPECS.feltPiano.toneFilter.lowpassHz <= 1600,
    "Felt Piano should apply warm felt-damper lowpass filtering"
  );

  // Brass Bell uses tubular_bells; Ceramic uses glockenspiel shaped with stoneware EQ distinct from Celesta
  assert.equal(STUDIO_VOICE_SPECS.brass.soundfont, "tubular_bells");
  assert.equal(STUDIO_VOICE_SPECS.ceramic.soundfont, "glockenspiel");
  assert.ok(STUDIO_VOICE_SPECS.ceramic.toneFilter, "Ceramic should shape glockenspiel with stoneware EQ");
  assert.equal(STUDIO_VOICE_SPECS.strings.soundfont, "string_ensemble_1");
});

test("STUDIO_ZONE_MIDIS spans D2..C7 with <= 4 semitone spacing (max +/-2 semitone shift)", () => {
  assert.ok(STUDIO_ZONE_MIDIS.length >= 16);
  assert.ok(STUDIO_ZONE_MIDIS[0] <= 38 && STUDIO_ZONE_MIDIS[STUDIO_ZONE_MIDIS.length - 1] >= 96);
  for (let i = 1; i < STUDIO_ZONE_MIDIS.length; i++) {
    const gap = STUDIO_ZONE_MIDIS[i] - STUDIO_ZONE_MIDIS[i - 1];
    assert.ok(gap > 0 && gap <= 4, `Gap between zone ${STUDIO_ZONE_MIDIS[i - 1]} and ${STUDIO_ZONE_MIDIS[i]} should be 1..4 semitones`);
  }
});

test("freqToMidiAndDetune maps concert pitches and microtonal offsets accurately", () => {
  assert.deepEqual(freqToMidiAndDetune(440), { midi: 69, detuneCents: 0 });
  assert.deepEqual(freqToMidiAndDetune(261.625565), { midi: 60, detuneCents: 0 });
  assert.deepEqual(freqToMidiAndDetune(523.25113), { midi: 72, detuneCents: 0 });

  const sharp = freqToMidiAndDetune(440 * Math.pow(2, 25 / 1200));
  assert.equal(sharp.midi, 69);
  assert.equal(sharp.detuneCents, 25);
});

test("StudioSampleBank reports accurate initial statuses and fails safely to DSP fallback", () => {
  const bank = new StudioSampleBank();
  assert.equal(bank.getStatus("piano"), "idle");
  assert.equal(bank.getStatus("guitar"), "idle");
  assert.equal(bank.getStatus("synthLead"), "dsp");
  assert.equal(bank.getStatus("subBass"), "dsp");
  assert.equal(bank.getReadyCount(), 0);
});

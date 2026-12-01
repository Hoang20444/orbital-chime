import test from "node:test";
import assert from "node:assert/strict";
import {
  PIANO_ZONES,
  PLUCKED_ZONES,
  pickNearestZone,
  synthesizeGrandPianoPcm,
  synthesizePluckedStringPcm,
} from "./physicalModels";

function computeRms(buf: Float32Array, startSec: number, endSec: number, sr: number): number {
  const s0 = Math.max(0, Math.floor(startSec * sr));
  const s1 = Math.min(buf.length, Math.floor(endSec * sr));
  let sum = 0;
  for (let i = s0; i < s1; i++) {
    sum += buf[i] * buf[i];
  }
  return Math.sqrt(sum / Math.max(1, s1 - s0));
}

function goertzelMag(
  buf: Float32Array,
  startIdx: number,
  len: number,
  freq: number,
  sr: number
): number {
  const end = Math.min(buf.length, startIdx + len);
  const n = Math.max(1, end - startIdx);
  const w = (2 * Math.PI * freq) / sr;
  let re = 0;
  let im = 0;
  for (let i = 0; i < n; i++) {
    // Hann window reduces spectral leakage for accurate peak localization
    const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    const x = buf[startIdx + i] * win;
    const angle = w * i;
    re += x * Math.cos(angle);
    im -= x * Math.sin(angle);
  }
  return Math.hypot(re, im) / n;
}

function spectralCentroid(buf: Float32Array, startSec: number, durSec: number, sr: number): number {
  const startIdx = Math.floor(startSec * sr);
  const len = Math.min(buf.length - startIdx, Math.floor(durSec * sr));
  let weightedSum = 0;
  let magSum = 0;
  for (let freq = 100; freq <= 5000; freq += 60) {
    const mag = goertzelMag(buf, startIdx, len, freq, sr);
    weightedSum += freq * mag;
    magSum += mag;
  }
  return magSum > 1e-9 ? weightedSum / magSum : 0;
}

test("Concert Grand Piano renders finite normalized PCM with rich harmonics, stiff-string inharmonicity & two-stage decay", () => {
  const sr = 44100;
  const f0 = 261.626; // C4
  const pcm = synthesizeGrandPianoPcm(f0, sr, "grand");

  assert.ok(pcm.length > sr * 1.5, "piano buffer should sustain > 1.5s at C4");

  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    assert.ok(Number.isFinite(pcm[i]), "all PCM samples must be finite");
    const a = Math.abs(pcm[i]);
    if (a > peak) peak = a;
  }
  assert.ok(peak >= 0.84 && peak <= 0.92, `peak headroom should be ~0.88, got ${peak.toFixed(3)}`);

  // Fundamental and harmonics H2..H5 are clearly present in the body of the note
  const winStart = Math.floor(0.03 * sr);
  const winLen = Math.floor(0.28 * sr);
  const magF0 = goertzelMag(pcm, winStart, winLen, f0, sr);
  const magH2 = goertzelMag(pcm, winStart, winLen, f0 * 2, sr);
  const magH3 = goertzelMag(pcm, winStart, winLen, f0 * 3, sr);
  const magBetween = goertzelMag(pcm, winStart, winLen, f0 * 1.5, sr);
  assert.ok(magF0 > magBetween * 5, "fundamental C4 should strongly dominate inter-harmonic noise");
  assert.ok(magH2 > magF0 * 0.15, "2nd harmonic should be clearly audible");
  assert.ok(magH3 > magF0 * 0.08, "3rd harmonic should be clearly audible");

  // Stiff-string inharmonicity shifts 6th partial sharp relative to ideal 6*f0
  const idealH6 = f0 * 6;
  const stiffH6 = f0 * 6 * Math.sqrt(1 + 0.00018 * 36);
  const magIdeal6 = goertzelMag(pcm, winStart, winLen, idealH6, sr);
  const magStiff6 = goertzelMag(pcm, winStart, winLen, stiffH6, sr);
  assert.ok(
    magStiff6 > magIdeal6,
    `6th partial should peak at stiff-string frequency ${stiffH6.toFixed(1)}Hz (${magStiff6.toFixed(5)}) > ideal ${idealH6.toFixed(1)}Hz (${magIdeal6.toFixed(5)})`
  );

  // Two-stage decay: prompt bloom -> singing mid-sustain -> warm tail
  const earlyRms = computeRms(pcm, 0.02, 0.12, sr);
  const midRms = computeRms(pcm, 0.35, 0.65, sr);
  const lateRms = computeRms(pcm, 1.25, 1.65, sr);
  assert.ok(earlyRms > midRms, `early RMS (${earlyRms.toFixed(4)}) should exceed mid RMS (${midRms.toFixed(4)})`);
  assert.ok(midRms > lateRms, `mid RMS (${midRms.toFixed(4)}) should exceed late RMS (${lateRms.toFixed(4)})`);
  assert.ok(lateRms > 0.01, `piano should retain singing sustain past 1.25s, got ${lateRms.toFixed(4)}`);
});

test("Felt Piano has a distinctly darker, warmer timbre than Concert Grand Piano", () => {
  const sr = 44100;
  const f0 = 261.626;
  const grand = synthesizeGrandPianoPcm(f0, sr, "grand");
  const felt = synthesizeGrandPianoPcm(f0, sr, "felt");

  const grandCentroid = spectralCentroid(grand, 0.02, 0.35, sr);
  const feltCentroid = spectralCentroid(felt, 0.02, 0.35, sr);

  assert.ok(
    grandCentroid > feltCentroid * 1.25,
    `Grand Piano centroid (${grandCentroid.toFixed(0)}Hz) should be noticeably brighter than Felt Piano (${feltCentroid.toFixed(0)}Hz)`
  );
});

test("Karplus-Strong Plucked Strings (Guitar, Harp, Koto) are pitch-accurate and timbrally distinct", () => {
  const sr = 44100;
  const f0 = 329.628; // E4
  const guitar = synthesizePluckedStringPcm(f0, sr, "guitar");
  const harp = synthesizePluckedStringPcm(f0, sr, "harp");
  const koto = synthesizePluckedStringPcm(f0, sr, "koto");

  for (const [name, buf] of [
    ["guitar", guitar],
    ["harp", harp],
    ["koto", koto],
  ] as const) {
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      assert.ok(Number.isFinite(buf[i]), `${name} samples must be finite`);
      const a = Math.abs(buf[i]);
      if (a > peak) peak = a;
    }
    assert.ok(peak >= 0.84 && peak <= 0.92, `${name} peak headroom should be ~0.88, got ${peak.toFixed(3)}`);

    // Verify fundamental E4 peaks above detuned neighbors (+/- 2 semitones)
    const start = Math.floor(0.06 * sr);
    const len = Math.floor(0.25 * sr);
    const onPitch = goertzelMag(buf, start, len, f0, sr);
    const offLow = goertzelMag(buf, start, len, f0 * 0.89, sr);
    const offHigh = goertzelMag(buf, start, len, f0 * 1.12, sr);
    assert.ok(
      onPitch > offLow * 3 && onPitch > offHigh * 3,
      `${name} should lock onto fundamental ${f0}Hz (on=${onPitch.toFixed(4)}, low=${offLow.toFixed(4)}, high=${offHigh.toFixed(4)})`
    );
  }

  // Koto (plucked near bridge at 0.11 + 1280Hz wood formant) should be brighter than center-plucked Harp (0.41)
  const kotoCentroid = spectralCentroid(koto, 0.02, 0.25, sr);
  const harpCentroid = spectralCentroid(harp, 0.02, 0.25, sr);
  assert.ok(
    kotoCentroid > harpCentroid * 1.15,
    `Koto (${kotoCentroid.toFixed(0)}Hz) should be brighter than Harp (${harpCentroid.toFixed(0)}Hz)`
  );

  // Concert Harp should sustain longer at 1.1s..1.4s than crisp Koto
  const harpLate = computeRms(harp, 1.05, 1.35, sr);
  const kotoLate = computeRms(koto, 1.05, 1.35, sr);
  assert.ok(
    harpLate > kotoLate * 1.5,
    `Harp late sustain (${harpLate.toFixed(4)}) should clearly exceed Koto (${kotoLate.toFixed(4)})`
  );
});

test("Pitch-zone selection keeps transposition within +/- 3.1 semitones across C2..C6 (no chipmunk stretching)", () => {
  for (let midi = 36; midi <= 84; midi++) {
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const pZone = pickNearestZone(freq, PIANO_ZONES);
    const semiShift = Math.abs(12 * Math.log2(freq / pZone.freq));
    assert.ok(
      semiShift <= 3.1,
      `MIDI ${midi} (${freq.toFixed(1)}Hz) shifted ${semiShift.toFixed(2)} semitones from piano zone ${pZone.id}`
    );
  }
  for (let midi = 40; midi <= 81; midi++) {
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const gZone = pickNearestZone(freq, PLUCKED_ZONES);
    const semiShift = Math.abs(12 * Math.log2(freq / gZone.freq));
    assert.ok(
      semiShift <= 3.1,
      `MIDI ${midi} (${freq.toFixed(1)}Hz) shifted ${semiShift.toFixed(2)} semitones from plucked zone ${gZone.id}`
    );
  }
});

test("Lazy zone buffer synthesis meets interactive real-time performance budget (< 80ms per zone pair)", () => {
  const t0 = performance.now();
  synthesizeGrandPianoPcm(261.626, 44100, "grand");
  synthesizePluckedStringPcm(329.628, 44100, "guitar");
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < 80, `Zone pair synthesis took ${elapsed.toFixed(1)}ms (should be < 80ms)`);
});

test("Drum bus and individual percussion gains sit cleanly underneath melodic lead voices", async () => {
  const { DEFAULT_TRACKS } = await import("../TrackMixer.ts");
  const { DRUM_BASE_AMP, DRUM_SYNTH_AMP } = await import("./drums.ts");

  const leadTracks = ["piano", "feltPiano", "marimba", "guitar", "harp", "strings", "synthLead"] as const;
  for (const track of leadTracks) {
    assert.ok(
      DEFAULT_TRACKS.drums.volume <= DEFAULT_TRACKS[track].volume - 0.2,
      `Drums bus (${DEFAULT_TRACKS.drums.volume}) should sit at least 0.20 below ${track} (${DEFAULT_TRACKS[track].volume})`
    );
  }
  assert.ok(
    DEFAULT_TRACKS.drums.volume >= 0.45 && DEFAULT_TRACKS.drums.volume <= 0.65,
    `Drums bus volume (${DEFAULT_TRACKS.drums.volume}) should remain clearly audible yet tucked beneath leads`
  );

  // Sample and synth drum amplitudes should stay ordered (kick > snare > clap > hats/shaker) and capped
  assert.ok(DRUM_BASE_AMP.kick <= 0.60 && DRUM_BASE_AMP.kick > DRUM_BASE_AMP.snare);
  assert.ok(DRUM_BASE_AMP.snare <= 0.45 && DRUM_BASE_AMP.snare > DRUM_BASE_AMP.clap);
  assert.ok(DRUM_BASE_AMP.clap <= 0.36 && DRUM_BASE_AMP.clap > DRUM_BASE_AMP.hihat_closed);
  assert.ok(DRUM_BASE_AMP.hihat_closed <= 0.28 && DRUM_BASE_AMP.shaker <= 0.28);

  assert.ok(DRUM_SYNTH_AMP.kick <= 0.55 && DRUM_SYNTH_AMP.kick > DRUM_SYNTH_AMP.snare);
  assert.ok(DRUM_SYNTH_AMP.snare <= 0.34 && DRUM_SYNTH_AMP.hihat_closed <= 0.22);
});

import type { MelodicInstrumentId } from "../../audio/instruments/types.ts";
import { midiToFreq } from "../../audio/scales.ts";
import type {
  CustomSongDraft,
  DrumNoteInput,
  SongNoteInput,
} from "../midi/MidiToMarbleSong.ts";

/* ------------------------------------------------------------------ */
/*  Public Types                                                      */
/* ------------------------------------------------------------------ */

export interface DetectedKeyInfo {
  rootPc: number;
  mode: "major" | "minor";
  label: string;
  scalePcs: Set<number>;
}

export type ExtractionDensity = "clean" | "balanced" | "rich";
export type ExtractionGridMode = "auto" | 0.25 | 0.5;

export interface ClimaxRegion {
  startSec: number;
  endSec: number;
  score: number;
  label: string;
}

export interface AudioAnalysisOptions {
  title?: string;
  startSec: number;
  loopBeats: number;
  bpmOverride?: number;
  gridMode?: ExtractionGridMode;
  leadVoice?: MelodicInstrumentId;
  bassVoice?: MelodicInstrumentId;
  density?: ExtractionDensity;
  snapToKey?: boolean;
  includeMelody?: boolean;
  includeHarmony?: boolean;
  includeBass?: boolean;
  includeDrums?: boolean | "auto";
  /** Extract a dedicated 5th Vocal / Lyric lane via Stereo Mid-Side (280–3400 Hz) */
  includeVocal?: boolean;
  /** Emphasize center-panned stereo vocal/lyric frequencies (280–3400 Hz) */
  vocalFocus?: boolean;
  /** Optional stereo [left, right] PCM arrays matching `mono` for Mid-Side vocal isolation */
  stereoChannels?: [Float32Array, Float32Array];
}

export interface AudioAnalysisResult {
  draft: CustomSongDraft;
  detectedBpm: number;
  alignedOffsetSec: number;
  keyInfo: DetectedKeyInfo;
  analyzedDurationSec: number;
  detectedGridStep: 0.25 | 0.5;
  usedGridStep: 0.25 | 0.5;
  hasPercussion: boolean;
  percussionScore: number;
  climaxRegions: ClimaxRegion[];
  polyphonyStats: {
    vocalCount: number;
    melodyCount: number;
    harmonyCount: number;
    bassCount: number;
    drumCount: number;
  };
}

/* ------------------------------------------------------------------ */
/*  Constants & Musical Theory Tables                                 */
/* ------------------------------------------------------------------ */

const NOTE_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10];

// Krumhansl-Schmuckler tonal hierarchy weights
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

const FFT_SIZE = 4096;
const HALF_FFT = FFT_SIZE >> 1;
const HOP_SIZE = 512;

// 6 full octaves: A1 (MIDI 33, 55Hz) .. C7 (MIDI 96, 2093Hz)
const MIN_MIDI = 33;
const MAX_MIDI = 96;
const MIDI_COUNT = MAX_MIDI - MIN_MIDI + 1;

// Harmonic comb weights (Klapuri-inspired gentle roll-off for acoustic instruments)
const HARMONIC_RATIOS = [1, 2, 3, 4, 5];
const HARMONIC_WEIGHTS = [1.0, 0.56, 0.34, 0.2, 0.12];
// Semitone offsets for iterative harmonic subtraction (1f, 2f, 3f, 4f, 5f, 6f)
const SUBTRACT_OFFSETS = [0, 12, 19, 24, 28, 31];
const SUBTRACT_STRENGTHS = [1.0, 0.68, 0.42, 0.28, 0.16, 0.12];

/* ------------------------------------------------------------------ */
/*  Precomputed Fast Radix-2 FFT Tables                               */
/* ------------------------------------------------------------------ */

const fftBitRev = new Uint32Array(FFT_SIZE);
const fftCos = new Float32Array(HALF_FFT);
const fftSin = new Float32Array(HALF_FFT);
const fftHann = new Float32Array(FFT_SIZE);

(function initFftTables() {
  const bits = Math.round(Math.log2(FFT_SIZE));
  for (let i = 0; i < FFT_SIZE; i++) {
    let x = i;
    let rev = 0;
    for (let b = 0; b < bits; b++) {
      rev = (rev << 1) | (x & 1);
      x >>= 1;
    }
    fftBitRev[i] = rev;
    fftHann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
  }
  for (let i = 0; i < HALF_FFT; i++) {
    const angle = (-2 * Math.PI * i) / FFT_SIZE;
    fftCos[i] = Math.cos(angle);
    fftSin[i] = Math.sin(angle);
  }
})();

const workRe = new Float32Array(FFT_SIZE);
const workIm = new Float32Array(FFT_SIZE);

function computeFftMagnitude(
  samples: Float32Array,
  start: number,
  outMag: Float32Array
): void {
  const len = samples.length;
  for (let i = 0; i < FFT_SIZE; i++) {
    const idx = start + i;
    const rev = fftBitRev[i];
    workRe[rev] = idx >= 0 && idx < len ? samples[idx] * fftHann[i] : 0;
    workIm[rev] = 0;
  }

  for (let size = 2; size <= FFT_SIZE; size <<= 1) {
    const half = size >> 1;
    const step = FFT_SIZE / size;
    for (let i = 0; i < FFT_SIZE; i += size) {
      let tw = 0;
      for (let j = 0; j < half; j++) {
        const wr = fftCos[tw];
        const wi = fftSin[tw];
        const even = i + j;
        const odd = even + half;
        const tr = wr * workRe[odd] - wi * workIm[odd];
        const ti = wr * workIm[odd] + wi * workRe[odd];
        workRe[odd] = workRe[even] - tr;
        workIm[odd] = workIm[even] - ti;
        workRe[even] += tr;
        workIm[even] += ti;
        tw += step;
      }
    }
  }

  const invNorm = 2 / FFT_SIZE;
  for (let k = 0; k < HALF_FFT; k++) {
    const r = workRe[k];
    const im = workIm[k];
    outMag[k] = Math.sqrt(r * r + im * im) * invNorm;
  }
}

/* ------------------------------------------------------------------ */
/*  Basic Waveform & Signal Utilities                                 */
/* ------------------------------------------------------------------ */

export function mixToMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  if (channels.length === 1) return channels[0];
  const len = channels[0].length;
  const out = new Float32Array(len);
  const inv = 1 / channels.length;
  for (let i = 0; i < len; i++) {
    let sum = 0;
    for (let c = 0; c < channels.length; c++) {
      sum += channels[c][i] ?? 0;
    }
    out[i] = sum * inv;
  }
  return out;
}

export function extractWaveformPeaks(mono: Float32Array, numBars = 140): number[] {
  if (mono.length === 0 || numBars <= 0) return Array(Math.max(1, numBars)).fill(0);
  const peaks: number[] = new Array(numBars).fill(0);
  const blockSize = Math.max(1, Math.floor(mono.length / numBars));
  const stride = Math.max(1, Math.floor(blockSize / 64));
  let globalMax = 1e-6;

  for (let b = 0; b < numBars; b++) {
    const start = b * blockSize;
    const end = b === numBars - 1 ? mono.length : Math.min(mono.length, start + blockSize);
    let maxAbs = 0;
    for (let i = start; i < end; i += stride) {
      const a = Math.abs(mono[i]);
      if (a > maxAbs) maxAbs = a;
    }
    peaks[b] = maxAbs;
    if (maxAbs > globalMax) globalMax = maxAbs;
  }

  for (let b = 0; b < numBars; b++) {
    peaks[b] = Math.min(1, peaks[b] / globalMax);
  }
  return peaks;
}

function downsampleToAnalysisRate(
  samples: Float32Array,
  sampleRate: number
): { data: Float32Array; sr: number } {
  if (sampleRate < 36000) return { data: samples, sr: sampleRate };
  // Simple 3-tap anti-alias lowpass + 2x decimation (~22050Hz or 24000Hz)
  const len = Math.floor(samples.length / 2);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const idx = i * 2;
    const prev = idx > 0 ? samples[idx - 1] : samples[idx];
    const curr = samples[idx];
    const next = idx + 1 < samples.length ? samples[idx + 1] : curr;
    out[i] = 0.25 * prev + 0.5 * curr + 0.25 * next;
  }
  return { data: out, sr: sampleRate * 0.5 };
}

/* ------------------------------------------------------------------ */
/*  Whole-Track Climax / Highlight Scanner                            */
/* ------------------------------------------------------------------ */

/**
 * Scans the entire audio track to locate the richest musical climax / chorus windows
 * based on sustained RMS loudness, dynamic contrast, and onset activity.
 */
export function findAudioClimaxRegions(
  mono: Float32Array,
  sampleRate: number,
  windowSec = 16,
  maxRegions = 3
): ClimaxRegion[] {
  const totalSec = mono.length / Math.max(1, sampleRate);
  if (totalSec <= 4) {
    return [{ startSec: 0, endSec: totalSec, score: 1, label: "Full Clip" }];
  }

  const blockSec = 0.5;
  const blockSamples = Math.max(256, Math.floor(blockSec * sampleRate));
  const numBlocks = Math.max(1, Math.floor(mono.length / blockSamples));
  const rms = new Float32Array(numBlocks);
  const activity = new Float32Array(numBlocks);

  let maxRms = 1e-6;
  let maxAct = 1e-6;
  const stride = Math.max(1, Math.floor(blockSamples / 512));

  for (let b = 0; b < numBlocks; b++) {
    const s0 = b * blockSamples;
    const s1 = Math.min(mono.length, s0 + blockSamples);
    let sumSq = 0;
    let diffSum = 0;
    let prev = mono[s0] ?? 0;
    let count = 0;
    for (let i = s0; i < s1; i += stride) {
      const v = mono[i];
      sumSq += v * v;
      diffSum += Math.abs(v - prev);
      prev = v;
      count++;
    }
    const r = Math.sqrt(sumSq / Math.max(1, count));
    const act = diffSum / Math.max(1, count);
    rms[b] = r;
    activity[b] = act;
    if (r > maxRms) maxRms = r;
    if (act > maxAct) maxAct = act;
  }

  const winBlocks = Math.max(2, Math.min(numBlocks, Math.round(windowSec / blockSec)));
  const maxStartBlock = Math.max(0, numBlocks - winBlocks);
  const candidates: Array<{ startBlock: number; score: number }> = [];

  for (let sb = 0; sb <= maxStartBlock; sb++) {
    let rmsSum = 0;
    let actSum = 0;
    let fluxSum = 0;
    for (let k = 0; k < winBlocks; k++) {
      const idx = sb + k;
      const nr = rms[idx] / maxRms;
      const na = activity[idx] / maxAct;
      rmsSum += nr;
      actSum += na;
      if (k > 0) {
        fluxSum += Math.abs(nr - rms[idx - 1] / maxRms);
      }
    }
    const meanR = rmsSum / winBlocks;
    const meanA = actSum / winBlocks;
    const meanFlux = fluxSum / Math.max(1, winBlocks - 1);
    // Favor loud, harmonically active sections over quiet intros or fading outros
    const posFrac = sb / Math.max(1, maxStartBlock);
    const edgeGuard = posFrac < 0.05 || posFrac > 0.92 ? 0.88 : 1.0;
    const score = (meanR * 0.56 + meanA * 0.3 + meanFlux * 0.28) * edgeGuard;
    candidates.push({ startBlock: sb, score });
  }

  candidates.sort((a, b) => b.score - a.score);
  const minGapBlocks = Math.max(4, Math.round(Math.max(8, windowSec * 0.65) / blockSec));
  const picked: ClimaxRegion[] = [];
  const topScore = Math.max(1e-6, candidates[0]?.score ?? 1);

  for (const c of candidates) {
    if (picked.length >= maxRegions) break;
    const tooClose = picked.some(
      (p) => Math.abs(p.startSec / blockSec - c.startBlock) < minGapBlocks
    );
    if (tooClose) continue;
    const startSec = Number((c.startBlock * blockSec).toFixed(2));
    const endSec = Number(Math.min(totalSec, startSec + windowSec).toFixed(2));
    picked.push({
      startSec,
      endSec,
      score: Math.min(1, c.score / topScore),
      label: picked.length === 0 ? "Climax #1" : `Highlight #${picked.length + 1}`,
    });
  }

  return picked.length > 0
    ? picked
    : [{ startSec: 0, endSec: Math.min(totalSec, windowSec), score: 1, label: "Start" }];
}

/* ------------------------------------------------------------------ */
/*  STFT + Fast Median HPSS + Pitch Salience Spectrogram              */
/* ------------------------------------------------------------------ */

interface SpectrogramData {
  sr: number;
  hop: number;
  frameRate: number;
  numFrames: number;
  /** Per-frame raw magnitude up to maxUsefulBin */
  mag: Float32Array[];
  /** Per-frame harmonic magnitude (HPSS) */
  harmMag: Float32Array[];
  /** Per-frame percussive magnitude (HPSS) */
  percMag: Float32Array[];
  /** Log-compressed harmonic + broadband onset flux */
  onsetFlux: Float32Array;
  /** Percussive drum band fluxes */
  kickFlux: Float32Array;
  snareFlux: Float32Array;
  hatFlux: Float32Array;
  /** 0..1 confidence that the clip contains real percussion / drum kit */
  percussionScore: number;
  hasPercussion: boolean;
}

function median5(a: number, b: number, c: number, d: number, e: number): number {
  const arr = [a, b, c, d, e];
  // Inline insertion sort on 5 numbers
  for (let i = 1; i < 5; i++) {
    const v = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j] > v) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = v;
  }
  return arr[2];
}

function buildSpectrogramAndHpss(clip: Float32Array, sr: number): SpectrogramData {
  const frameRate = sr / HOP_SIZE;
  const numFrames = Math.max(1, Math.floor(Math.max(0, clip.length - FFT_SIZE) / HOP_SIZE) + 1);
  // Keep bins up to ~7500 Hz (covers C7 5th harmonic + crisp hi-hat transients)
  const maxBin = Math.min(HALF_FFT, Math.ceil((7500 * FFT_SIZE) / sr) + 4);

  const mag: Float32Array[] = new Array(numFrames);
  const fullBuf = new Float32Array(HALF_FFT);

  for (let t = 0; t < numFrames; t++) {
    computeFftMagnitude(clip, t * HOP_SIZE, fullBuf);
    const slice = new Float32Array(maxBin);
    slice.set(fullBuf.subarray(0, maxBin));
    mag[t] = slice;
  }

  // Fast 5-point Time & Frequency Median HPSS
  const harmMag: Float32Array[] = new Array(numFrames);
  const percMag: Float32Array[] = new Array(numFrames);
  const onsetFlux = new Float32Array(numFrames);
  const kickFlux = new Float32Array(numFrames);
  const snareFlux = new Float32Array(numFrames);
  const hatFlux = new Float32Array(numFrames);

  const hzPerBin = sr / FFT_SIZE;
  const bin45 = Math.max(1, Math.floor(45 / hzPerBin));
  const bin135 = Math.min(maxBin - 1, Math.ceil(135 / hzPerBin));
  const bin220 = Math.min(maxBin - 1, Math.ceil(220 / hzPerBin));
  const bin1200 = Math.min(maxBin - 1, Math.ceil(1200 / hzPerBin));
  const bin3200 = Math.min(maxBin - 1, Math.ceil(3200 / hzPerBin));
  const bin7000 = Math.min(maxBin - 1, Math.ceil(7000 / hzPerBin));

  let totalHarmEnergy = 1e-9;
  let totalPercEnergy = 0;
  let highPercEnergy = 0;
  let highHarmEnergy = 1e-9;
  let sharpTransientFrames = 0;

  for (let t = 0; t < numFrames; t++) {
    const hFrame = new Float32Array(maxBin);
    const pFrame = new Float32Array(maxBin);
    const tm2 = mag[Math.max(0, t - 2)];
    const tm1 = mag[Math.max(0, t - 1)];
    const t0 = mag[t];
    const tp1 = mag[Math.min(numFrames - 1, t + 1)];
    const tp2 = mag[Math.min(numFrames - 1, t + 2)];

    let frameBroadPerc = 0;
    let frameBroadHarm = 1e-9;

    for (let f = 1; f < maxBin; f++) {
      const m = t0[f];
      const hMed = median5(tm2[f], tm1[f], m, tp1[f], tp2[f]);
      const fM4 = t0[Math.max(0, f - 4)];
      const fM2 = t0[Math.max(0, f - 2)];
      const fP2 = t0[Math.min(maxBin - 1, f + 2)];
      const fP4 = t0[Math.min(maxBin - 1, f + 4)];
      const pMed = median5(fM4, fM2, m, fP2, fP4);

      const h2 = hMed * hMed;
      const p2 = pMed * pMed;
      const denom = h2 + p2 + 1e-12;
      const hm = m * (h2 / denom);
      const pm = m * (p2 / denom);
      hFrame[f] = hm;
      pFrame[f] = pm;

      totalHarmEnergy += hm * hm;
      totalPercEnergy += pm * pm;
      if (f >= bin3200 && f <= bin7000) {
        highPercEnergy += pm * pm;
        highHarmEnergy += hm * hm;
      }
      if (f >= bin1200 && f <= bin7000) {
        frameBroadPerc += pm * pm;
        frameBroadHarm += hm * hm;
      }
    }

    if (frameBroadPerc > frameBroadHarm * 1.15 && frameBroadPerc > 1e-5) {
      sharpTransientFrames++;
    }

    harmMag[t] = hFrame;
    percMag[t] = pFrame;

    if (t > 0) {
      const prevM = mag[t - 1];
      const prevP = percMag[t - 1];
      let flux = 0;
      let kFlux = 0;
      let sFlux = 0;
      let hiFlux = 0;

      for (let f = bin45; f < bin7000; f++) {
        const curLog = Math.log1p(18 * t0[f]);
        const prevLog = Math.log1p(18 * prevM[f]);
        const diff = curLog - prevLog;
        if (diff > 0) {
          flux += diff;
        }
        const pDiff = Math.log1p(22 * pFrame[f]) - Math.log1p(22 * prevP[f]);
        if (pDiff > 0) {
          if (f <= bin135) kFlux += pDiff;
          else if (f >= bin220 && f <= bin1200) sFlux += pDiff;
          else if (f >= bin3200) hiFlux += pDiff;
        }
      }

      onsetFlux[t] = flux;
      kickFlux[t] = kFlux;
      snareFlux[t] = sFlux;
      hatFlux[t] = hiFlux;
    }
  }

  // Solo piano has rich tonal harmonics & very low sustained broadband cymbal/snare noise;
  // full drum kits have prominent broadband high-frequency percussive spikes + overall percussive ratio.
  const globalPercRatio = totalPercEnergy / (totalHarmEnergy + totalPercEnergy + 1e-9);
  const highPercRatio = highPercEnergy / (highHarmEnergy + highPercEnergy + 1e-9);
  const transientFrac = sharpTransientFrames / Math.max(1, numFrames);
  const percussionScore = Math.min(
    1,
    globalPercRatio * 1.45 + highPercRatio * 0.42 + transientFrac * 1.1
  );
  const hasPercussion = percussionScore >= 0.34 && transientFrac >= 0.055;

  return {
    sr,
    hop: HOP_SIZE,
    frameRate,
    numFrames,
    mag,
    harmMag,
    percMag,
    onsetFlux,
    kickFlux,
    snareFlux,
    hatFlux,
    percussionScore,
    hasPercussion,
  };
}

/**
 * Queries parabolic-interpolated magnitude around an exact target frequency in Hz.
 */
function sampleFreqMag(spectrum: Float32Array, sr: number, freqHz: number): number {
  const exactBin = (freqHz * FFT_SIZE) / sr;
  const k = Math.round(exactBin);
  if (k <= 1 || k >= spectrum.length - 2) return 0;

  // Local peak search within ±1 bin to handle minor piano tuning stretch / FFT discretization
  let bestK = k;
  let bestV = spectrum[k];
  if (spectrum[k - 1] > bestV) {
    bestK = k - 1;
    bestV = spectrum[k - 1];
  }
  if (spectrum[k + 1] > bestV) {
    bestK = k + 1;
    bestV = spectrum[k + 1];
  }

  // Parabolic peak interpolation for sub-bin accuracy
  const yL = spectrum[bestK - 1];
  const yC = spectrum[bestK];
  const yR = spectrum[bestK + 1];
  const denom = yL - 2 * yC + yR;
  let peakVal = yC;
  if (Math.abs(denom) > 1e-9) {
    const delta = 0.5 * ((yL - yR) / denom);
    if (Math.abs(delta) <= 0.6) {
      peakVal = Math.max(yC, yC - 0.25 * (yL - yR) * delta);
    }
  }

  // Gentle distance weighting so an adjacent semitone peak doesn't leak too strongly
  const binDist = Math.abs(bestK - exactBin);
  const weight = binDist <= 0.55 ? 1.0 : Math.max(0.45, 1.0 - (binDist - 0.55) * 0.45);
  return peakVal * weight;
}

/**
 * Computes raw log-frequency semitone magnitude vector (MIDI 33..96) for a given FFT frame.
 */
function computeSemitoneSpectrum(
  spectrum: Float32Array,
  sr: number,
  out: Float32Array
): void {
  for (let i = 0; i < MIDI_COUNT; i++) {
    const freq = midiToFreq(MIN_MIDI + i);
    out[i] = sampleFreqMag(spectrum, sr, freq);
  }
}

/* ------------------------------------------------------------------ */
/*  Tempo, Downbeat & Key Estimation                                  */
/* ------------------------------------------------------------------ */

function detectTempoFromFlux(
  flux: Float32Array,
  frameRate: number
): { bpm: number; offsetSec: number } {
  const numFrames = flux.length;
  if (numFrames < Math.floor(frameRate * 1.2)) {
    return { bpm: 108, offsetSec: 0 };
  }

  // Adaptive local mean subtraction to highlight crisp rhythmic accents
  const env = new Float32Array(numFrames);
  let meanFlux = 0;
  for (let i = 0; i < numFrames; i++) meanFlux += flux[i];
  meanFlux /= numFrames;

  for (let i = 0; i < numFrames; i++) {
    let localSum = 0;
    let cnt = 0;
    const lo = Math.max(0, i - 6);
    const hi = Math.min(numFrames - 1, i + 6);
    for (let j = lo; j <= hi; j++) {
      localSum += flux[j];
      cnt++;
    }
    const localAvg = localSum / cnt;
    env[i] = Math.max(0, flux[i] - localAvg * 0.72 - meanFlux * 0.15);
  }

  let bestBpm = 108;
  let bestScore = -1;

  for (let bpm = 66; bpm <= 164; bpm++) {
    const beatFrames = (60 / bpm) * frameRate;
    const lag1 = Math.round(beatFrames);
    const lag2 = Math.round(beatFrames * 2);
    const lagHalf = Math.round(beatFrames * 0.5);
    const lagQuarter = Math.max(1, Math.round(beatFrames * 0.25));

    let s1 = 0;
    let s2 = 0;
    let sHalf = 0;
    let sQuarter = 0;
    let count = 0;

    for (let i = 0; i + lag2 < numFrames; i++) {
      const a = env[i];
      if (a <= 1e-6) continue;
      s1 += a * (env[i + lag1] ?? 0);
      s2 += a * (env[i + lag2] ?? 0);
      sHalf += a * (env[i + lagHalf] ?? 0);
      sQuarter += a * (env[i + lagQuarter] ?? 0);
      count++;
    }
    if (count === 0) continue;

    // Human-natural tempo preference centered around 114 BPM (resolves 2x / 0.5x octave errors)
    const tempoPrior = Math.exp(-Math.pow((bpm - 114) / 40, 2));
    const score =
      (s1 * 1.35 + s2 * 0.95 + sHalf * 0.42 + sQuarter * 0.18) *
      (0.76 + 0.24 * tempoPrior);
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }

  // Align beat grid phase offset (0 .. beatDuration) on 1/4-beat grid support
  const beatFrames = (60 / bestBpm) * frameRate;
  const searchFrames = Math.max(1, Math.round(beatFrames));
  let bestPhase = 0;
  let bestPhaseSum = -1;

  for (let ph = 0; ph < searchFrames; ph++) {
    let sum = 0;
    for (let k = 0; ph + k * beatFrames < numFrames; k++) {
      const center = Math.round(ph + k * beatFrames);
      for (let d = -1; d <= 1; d++) {
        const idx = center + d;
        if (idx >= 0 && idx < numFrames) {
          sum += env[idx] * (d === 0 ? 1.0 : 0.45);
        }
      }
      // Also credit off-beat 8th-note grid alignment
      const halfCenter = Math.round(ph + (k + 0.5) * beatFrames);
      if (halfCenter >= 0 && halfCenter < numFrames) {
        sum += env[halfCenter] * 0.35;
      }
    }
    if (sum > bestPhaseSum) {
      bestPhaseSum = sum;
      bestPhase = ph;
    }
  }

  return {
    bpm: bestBpm,
    offsetSec: Math.min(0.48, bestPhase / frameRate),
  };
}

export function detectTempoAndOffset(
  clip: Float32Array,
  sampleRate: number
): { bpm: number; offsetSec: number } {
  const { data, sr } = downsampleToAnalysisRate(clip, sampleRate);
  if (data.length < sr * 1.2) {
    return { bpm: 108, offsetSec: 0 };
  }
  const spec = buildSpectrogramAndHpss(data, sr);
  return detectTempoFromFlux(spec.onsetFlux, spec.frameRate);
}

function detectKeyFromSpectrogram(spec: SpectrogramData): DetectedKeyInfo {
  const chroma = new Float64Array(12);
  const stride = Math.max(1, Math.floor(spec.numFrames / 48));

  for (let t = 0; t < spec.numFrames; t += stride) {
    const hFrame = spec.harmMag[t];
    for (let midi = 36; midi <= 88; midi++) {
      const m = sampleFreqMag(hFrame, spec.sr, midiToFreq(midi));
      // Weight low/mid roots slightly higher and compress magnitude so overtones don't overpower roots
      const regWeight = midi < 56 ? 1.35 : midi <= 76 ? 1.0 : 0.72;
      chroma[midi % 12] += Math.pow(Math.max(0, m), 1.15) * regWeight;
    }
  }

  let chromaMean = 0;
  for (let i = 0; i < 12; i++) chromaMean += chroma[i];
  chromaMean /= 12;

  const profileStats = (prof: number[]) => {
    let mean = 0;
    for (let i = 0; i < 12; i++) mean += prof[i];
    mean /= 12;
    let norm = 0;
    for (let i = 0; i < 12; i++) norm += (prof[i] - mean) * (prof[i] - mean);
    return { mean, denom: Math.sqrt(norm) || 1 };
  };
  const majStats = profileStats(KS_MAJOR);
  const minStats = profileStats(KS_MINOR);

  let bestRoot = 0;
  let bestMode: "major" | "minor" = "major";
  let bestCorr = -Infinity;

  for (let root = 0; root < 12; root++) {
    let majNum = 0;
    let minNum = 0;
    for (let pc = 0; pc < 12; pc++) {
      const val = chroma[(root + pc) % 12] - chromaMean;
      majNum += val * (KS_MAJOR[pc] - majStats.mean);
      minNum += val * (KS_MINOR[pc] - minStats.mean);
    }
    const majCorr = majNum / majStats.denom;
    const minCorr = minNum / minStats.denom;
    if (majCorr > bestCorr) {
      bestCorr = majCorr;
      bestRoot = root;
      bestMode = "major";
    }
    if (minCorr > bestCorr) {
      bestCorr = minCorr;
      bestRoot = root;
      bestMode = "minor";
    }
  }

  const intervals = bestMode === "major" ? MAJOR_INTERVALS : MINOR_INTERVALS;
  const scalePcs = new Set(intervals.map((iv) => (bestRoot + iv) % 12));
  return {
    rootPc: bestRoot,
    mode: bestMode,
    label: `${NOTE_NAMES[bestRoot]} ${bestMode === "major" ? "Major" : "Minor"}`,
    scalePcs,
  };
}

export function detectMusicalKey(
  clip: Float32Array,
  sampleRate: number
): DetectedKeyInfo {
  const { data, sr } = downsampleToAnalysisRate(clip, sampleRate);
  if (data.length < FFT_SIZE) {
    return {
      rootPc: 0,
      mode: "major",
      label: "C Major",
      scalePcs: new Set(MAJOR_INTERVALS),
    };
  }
  const spec = buildSpectrogramAndHpss(data, sr);
  return detectKeyFromSpectrogram(spec);
}

function snapMidiToKey(midi: number, scalePcs: Set<number>): number {
  const pc = ((midi % 12) + 12) % 12;
  if (scalePcs.has(pc)) return midi;
  const upPc = (midi + 1) % 12;
  const downPc = (midi + 11) % 12;
  if (scalePcs.has(upPc)) return midi + 1;
  if (scalePcs.has(downPc)) return midi - 1;
  return midi;
}

/* ------------------------------------------------------------------ */
/*  Iterative Harmonic Subtraction Polyphonic Multi-F0 Extractor      */
/* ------------------------------------------------------------------ */

interface ExtractedPitch {
  midi: number;
  strength: number;
}

/**
 * Extracts up to `maxVoices` simultaneous pitches from a residual semitone spectrum
 * using harmonic comb matching, octave-error suppression, and iterative spectral subtraction.
 */
function extractPolyphonicPitches(
  onsetSemi: Float32Array,
  harmFrame: Float32Array,
  sr: number,
  keyInfo: DetectedKeyInfo,
  snapToKey: boolean,
  maxVoices: number,
  minStrength: number
): ExtractedPitch[] {
  // Work on a mutable residual semitone magnitude vector
  const residual = new Float32Array(onsetSemi);
  const picked: ExtractedPitch[] = [];

  for (let voice = 0; voice < maxVoices; voice++) {
    let bestMidi = -1;
    let bestScore = 0;

    for (let idx = 0; idx < MIDI_COUNT; idx++) {
      const midi = MIN_MIDI + idx;
      const f0 = midiToFreq(midi);
      const fund = residual[idx];
      // Require genuine fundamental presence (or strong low-bass harmonics for A1..E2)
      const isDeepBass = midi < 45;
      if (!isDeepBass && fund <= minStrength * 0.24) continue;

      let comb = 0;
      let oddHarmSum = fund;
      let evenHarmSum = 0;

      for (let h = 0; h < HARMONIC_RATIOS.length; h++) {
        const ratio = HARMONIC_RATIOS[h];
        const w = HARMONIC_WEIGHTS[h];
        let val = 0;
        if (h === 0) {
          val = fund;
        } else {
          const harmMidi = Math.round(midi + 12 * Math.log2(ratio));
          if (harmMidi >= MIN_MIDI && harmMidi <= MAX_MIDI) {
            val = residual[harmMidi - MIN_MIDI];
          } else {
            val = sampleFreqMag(harmFrame, sr, f0 * ratio) * 0.55;
          }
        }
        comb += w * val;
        if (ratio % 2 === 1 && h > 0) oddHarmSum += val;
        if (ratio % 2 === 0) evenHarmSum += val;
      }

      // Octave-error suppression:
      // If a sub-octave candidate (f0) has almost no fundamental or odd harmonics
      // compared to its 2nd harmonic (2*f0), penalize so we pick the true octave!
      const octUpIdx = idx + 12;
      if (octUpIdx < MIDI_COUNT && residual[octUpIdx] > fund * 1.75 && oddHarmSum < evenHarmSum * 0.85) {
        comb *= 0.42;
      }

      // Mild key-scale coherence prior (keeps genuine accidentals if strongly present)
      if (keyInfo.scalePcs.has(midi % 12)) {
        comb *= snapToKey ? 1.12 : 1.04;
      }

      // Mild perceptual curve so mid/upper piano melody (C4..E6) isn't drowned out by booming bass
      if (midi >= 57 && midi <= 88) {
        comb *= 1.08;
      }

      // Prevent picking an immediate semitone-neighbor ghost of an already picked pitch
      const tooCloseToPicked = picked.some(
        (p) => Math.abs(p.midi - midi) <= 1 || Math.abs(p.midi - midi) === 12
      );
      if (tooCloseToPicked) {
        comb *= Math.abs((picked[0]?.midi ?? 0) - midi) === 12 ? 0.52 : 0.25;
      }

      if (comb > bestScore) {
        bestScore = comb;
        bestMidi = midi;
      }
    }

    const voiceMin = voice === 0 ? minStrength : minStrength * (voice === 1 ? 1.25 : 1.55);
    if (bestMidi < 0 || bestScore < voiceMin) break;

    picked.push({ midi: bestMidi, strength: bestScore });

    // Iterative Harmonic Subtraction: peel away fundamental + upper partials from residual
    const baseIdx = bestMidi - MIN_MIDI;
    const baseEnergy = Math.max(residual[baseIdx], bestScore * 0.42);
    for (let s = 0; s < SUBTRACT_OFFSETS.length; s++) {
      const targetIdx = baseIdx + SUBTRACT_OFFSETS[s];
      if (targetIdx >= 0 && targetIdx < MIDI_COUNT) {
        const sub = baseEnergy * SUBTRACT_STRENGTHS[s];
        residual[targetIdx] = Math.max(0, residual[targetIdx] - sub);
        // Also damp immediate +/-1 semitone FFT sidelobe skirt slightly
        if (s === 0) {
          if (targetIdx > 0) residual[targetIdx - 1] *= 0.48;
          if (targetIdx + 1 < MIDI_COUNT) residual[targetIdx + 1] *= 0.48;
        }
      }
    }
  }

  return picked;
}

/* ------------------------------------------------------------------ */
/*  Stereo Mid-Side Vocal / Lyric Focus Extractor                     */
/* ------------------------------------------------------------------ */

interface VocalFocusData {
  vocalMag: Float32Array[];
  vocalSemiFrames: Float32Array[];
  vocalTotals: Float32Array;
  meanVocalTotal: number;
  vocalFlux: Float32Array;
  vocalFluxMean: number;
}

function vocalBandWeight(freqHz: number): number {
  if (freqHz < 180) return 0;
  if (freqHz < 280) return (freqHz - 180) / 100;
  if (freqHz <= 3400) return 1.0;
  if (freqHz <= 4800) return (4800 - freqHz) / 1400;
  return 0;
}

function buildVocalFocusData(
  rawLeft: Float32Array | null,
  rawRight: Float32Array | null,
  fallbackSpec: SpectrogramData,
  sampleRate: number
): VocalFocusData {
  const maxBin = fallbackSpec.harmMag[0]?.length ?? Math.min(HALF_FFT, Math.ceil((7500 * FFT_SIZE) / fallbackSpec.sr) + 4);
  const hzPerBin = fallbackSpec.sr / FFT_SIZE;
  const bandWeights = new Float32Array(maxBin);
  for (let k = 0; k < maxBin; k++) {
    bandWeights[k] = vocalBandWeight(k * hzPerBin);
  }

  let numFrames = fallbackSpec.numFrames;
  let vocalMag: Float32Array[];

  if (rawLeft && rawRight && rawLeft.length > 0 && rawRight.length > 0) {
    const leftDs = downsampleToAnalysisRate(rawLeft, sampleRate);
    const rightDs = downsampleToAnalysisRate(rawRight, sampleRate);
    const dsLen = Math.min(leftDs.data.length, rightDs.data.length);
    const midClip = new Float32Array(dsLen);
    const sideClip = new Float32Array(dsLen);
    for (let i = 0; i < dsLen; i++) {
      const l = leftDs.data[i];
      const r = rightDs.data[i];
      midClip[i] = 0.5 * (l + r);
      sideClip[i] = 0.5 * (l - r);
    }

    const computedFrames = Math.max(
      1,
      Math.floor(Math.max(0, dsLen - FFT_SIZE) / HOP_SIZE) + 1
    );
    numFrames = Math.min(fallbackSpec.numFrames, computedFrames);
    vocalMag = new Array(numFrames);

    const midBuf = new Float32Array(HALF_FFT);
    const sideBuf = new Float32Array(HALF_FFT);

    for (let t = 0; t < numFrames; t++) {
      const start = t * HOP_SIZE;
      computeFftMagnitude(midClip, start, midBuf);
      computeFftMagnitude(sideClip, start, sideBuf);
      const frame = new Float32Array(maxBin);
      for (let k = 0; k < maxBin; k++) {
        const w = bandWeights[k];
        if (w <= 0) continue;
        const v = Math.max(0, midBuf[k] - 0.85 * sideBuf[k]);
        frame[k] = v * w;
      }
      vocalMag[t] = frame;
    }
  } else {
    vocalMag = new Array(numFrames);
    for (let t = 0; t < numFrames; t++) {
      const h = fallbackSpec.harmMag[t];
      const frame = new Float32Array(maxBin);
      for (let k = 0; k < maxBin; k++) {
        const w = bandWeights[k];
        if (w <= 0) continue;
        frame[k] = (h[k] ?? 0) * w;
      }
      vocalMag[t] = frame;
    }
  }

  const vocalSemiFrames: Float32Array[] = new Array(numFrames);
  const vocalTotals = new Float32Array(numFrames);
  const vocalFlux = new Float32Array(numFrames);
  let meanVocalTotal = 0;
  let fluxSum = 0;

  for (let t = 0; t < numFrames; t++) {
    const vec = new Float32Array(MIDI_COUNT);
    computeSemitoneSpectrum(vocalMag[t], fallbackSpec.sr, vec);
    vocalSemiFrames[t] = vec;
    let sum = 0;
    for (let i = 0; i < MIDI_COUNT; i++) sum += vec[i];
    vocalTotals[t] = sum;
    meanVocalTotal += sum;

    if (t > 0) {
      const curr = vocalMag[t];
      const prev = vocalMag[t - 1];
      let f = 0;
      for (let k = 0; k < maxBin; k++) {
        if (bandWeights[k] <= 0) continue;
        const diff = curr[k] - prev[k];
        if (diff > 0) f += diff;
      }
      vocalFlux[t] = f;
      fluxSum += f;
    }
  }

  return {
    vocalMag,
    vocalSemiFrames,
    vocalTotals,
    meanVocalTotal: meanVocalTotal / Math.max(1, numFrames),
    vocalFlux,
    vocalFluxMean: fluxSum / Math.max(1, numFrames),
  };
}

/* ------------------------------------------------------------------ */
/*  Main High-Precision Polyphonic Offline Audio Analyzer             */
/* ------------------------------------------------------------------ */

export function analyzeAudioClipToDraft(
  mono: Float32Array,
  sampleRate: number,
  opts: AudioAnalysisOptions
): AudioAnalysisResult {
  const loopBeats = Math.max(8, Math.min(64, Math.round(opts.loopBeats || 32)));
  const startSample = Math.max(0, Math.floor(opts.startSec * sampleRate));
  // Use conservative tempo floor (64 BPM) when slicing rawClip so slower detected tempos (e.g. 70-95 BPM)
  // never truncate the final beats of a 32-64 beat loop!
  const sliceBpmFloor = opts.bpmOverride ? Math.max(58, opts.bpmOverride) : 64;
  const approxClipSec = Math.max(
    4,
    Math.min(72, (loopBeats * 60) / sliceBpmFloor + 2.0)
  );
  const maxSliceLen = Math.min(
    Math.max(0, mono.length - startSample),
    Math.floor(approxClipSec * sampleRate)
  );
  const rawClip = mono.subarray(startSample, startSample + maxSliceLen);

  const { data: clip, sr } = downsampleToAnalysisRate(rawClip, sampleRate);
  const spec = buildSpectrogramAndHpss(clip, sr);
  const tempoInfo = detectTempoFromFlux(spec.onsetFlux, spec.frameRate);
  const bpm = Math.max(60, Math.min(168, Math.round(opts.bpmOverride ?? tempoInfo.bpm)));
  const beatOffsetSec = opts.bpmOverride ? 0 : tempoInfo.offsetSec;
  const keyInfo = detectKeyFromSpectrogram(spec);

  // Detect climax regions across full track for waveform navigation
  const estWindowSec = Math.min(mono.length / Math.max(1, sampleRate), (loopBeats * 60) / bpm);
  const climaxRegions = findAudioClimaxRegions(mono, sampleRate, estWindowSec, 3);

  // Auto-detect whether 1/16th or 1/8th grid fits the track's onset density best
  const beatSec = 60 / bpm;
  let fluxMean = 0;
  for (let t = 0; t < spec.numFrames; t++) fluxMean += spec.onsetFlux[t];
  fluxMean /= Math.max(1, spec.numFrames);

  let fastOnsetCount = 0;
  let totalOnsetCount = 0;
  let lastPeakFrame = -10;
  const minPeakFrames = Math.max(2, Math.floor(0.065 * spec.frameRate));
  const sixteenthGapMaxFrames = Math.ceil(beatSec * 0.36 * spec.frameRate);

  for (let t = 2; t < spec.numFrames - 2; t++) {
    const v = spec.onsetFlux[t];
    if (
      v > fluxMean * 1.45 &&
      v >= spec.onsetFlux[t - 1] &&
      v > spec.onsetFlux[t + 1] &&
      t - lastPeakFrame >= minPeakFrames
    ) {
      if (lastPeakFrame >= 0 && t - lastPeakFrame <= sixteenthGapMaxFrames) {
        fastOnsetCount++;
      }
      totalOnsetCount++;
      lastPeakFrame = t;
    }
  }
  const detectedGridStep: 0.25 | 0.5 =
    totalOnsetCount >= 6 && fastOnsetCount / totalOnsetCount >= 0.22 ? 0.25 : 0.5;
  const usedGridStep: 0.25 | 0.5 =
    opts.gridMode === 0.25 || opts.gridMode === 0.5 ? opts.gridMode : detectedGridStep;

  const density: ExtractionDensity = opts.density ?? "balanced";
  const snapToKey = opts.snapToKey ?? true;
  const includeMelody = opts.includeMelody ?? true;
  const includeHarmony = opts.includeHarmony ?? true;
  const includeBass = opts.includeBass ?? true;
  const includeDrums =
    opts.includeDrums === "auto" || opts.includeDrums === undefined
      ? spec.hasPercussion
      : opts.includeDrums;

  const totalSlots = Math.round(loopBeats / usedGridStep);
  const slotSec = beatSec * usedGridStep;

  // Precompute semitone spectra across all frames once (fast: 64 pitches * ~600..1200 frames)
  const semiFrames: Float32Array[] = new Array(spec.numFrames);
  const frameTotals = new Float32Array(spec.numFrames);
  let meanFrameTotal = 0;

  for (let t = 0; t < spec.numFrames; t++) {
    const vec = new Float32Array(MIDI_COUNT);
    computeSemitoneSpectrum(spec.harmMag[t], spec.sr, vec);
    semiFrames[t] = vec;
    let sum = 0;
    for (let i = 0; i < MIDI_COUNT; i++) sum += vec[i];
    frameTotals[t] = sum;
    meanFrameTotal += sum;
  }
  meanFrameTotal /= Math.max(1, spec.numFrames);

  // Drum flux adaptive thresholds (evaluated strictly on HPSS percussive spectrogram)
  const meanArr = (arr: Float32Array) => {
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += arr[i];
    return arr.length ? s / arr.length : 0;
  };
  const kickMean = meanArr(spec.kickFlux);
  const snareMean = meanArr(spec.snareFlux);
  const hatMean = meanArr(spec.hatFlux);

  const densityThreshMul = density === "clean" ? 1.38 : density === "rich" ? 0.68 : 1.0;
  const maxVoicesPerOnset = density === "clean" ? 2 : 3;
  const drumThreshMul = density === "clean" ? 1.55 : density === "rich" ? 1.0 : 1.25;

  const melodyNotes: SongNoteInput[] = [];
  const fallbackMelodyNotes: SongNoteInput[] = [];
  const vocalMelodyNotes: SongNoteInput[] = [];
  const harmonyNotes: SongNoteInput[] = [];
  const bassNotes: SongNoteInput[] = [];
  const drumNotes: DrumNoteInput[] = [];

  const includeVocal = opts.includeVocal ?? Boolean(opts.vocalFocus);
  const useVocalFocus = Boolean(opts.vocalFocus && includeVocal);
  let vocalData: VocalFocusData | null = null;
  if (useVocalFocus) {
    const hasStereo =
      opts.stereoChannels &&
      opts.stereoChannels[0].length > startSample &&
      opts.stereoChannels[1].length > startSample;
    const rawLeft = hasStereo
      ? opts.stereoChannels![0].subarray(startSample, startSample + maxSliceLen)
      : null;
    const rawRight = hasStereo
      ? opts.stereoChannels![1].subarray(startSample, startSample + maxSliceLen)
      : null;
    vocalData = buildVocalFocusData(rawLeft, rawRight, spec, sampleRate);
  }

  let prevMelodyMidi = 69;
  let prevVocalMelodyMidi = 69;
  let prevBassMidi = 45;
  let prevSlotSemi: Float32Array = new Float32Array(MIDI_COUNT);
  let prevVocalSlotSemi: Float32Array = new Float32Array(MIDI_COUNT);
  const attackVec = new Float32Array(MIDI_COUNT);
  const blendVec = new Float32Array(MIDI_COUNT);
  const vocalAttackVec = new Float32Array(MIDI_COUNT);
  const vocalBlendVec = new Float32Array(MIDI_COUNT);

  for (let s = 0; s < totalSlots; s++) {
    const beat = Number((s * usedGridStep).toFixed(2));
    const tCenterSec = beatOffsetSec + s * slotSec;
    const fStart = Math.max(0, Math.floor((tCenterSec - slotSec * 0.18) * spec.frameRate));
    const fEnd = Math.min(
      spec.numFrames - 1,
      Math.max(fStart, Math.ceil((tCenterSec + slotSec * 0.55) * spec.frameRate))
    );
    if (fStart >= spec.numFrames) break;

    // Locate the crispest attack frame inside this quantized grid window
    let bestFrame = fStart;
    let peakFlux = -1;
    let peakKick = 0;
    let peakSnare = 0;
    let peakHat = 0;
    for (let f = fStart; f <= fEnd; f++) {
      if (spec.onsetFlux[f] > peakFlux) {
        peakFlux = spec.onsetFlux[f];
        bestFrame = f;
      }
      if (spec.kickFlux[f] > peakKick) peakKick = spec.kickFlux[f];
      if (spec.snareFlux[f] > peakSnare) peakSnare = spec.snareFlux[f];
      if (spec.hatFlux[f] > peakHat) peakHat = spec.hatFlux[f];
    }

    // Look 1 frame after the flux peak so piano hammer bloom has settled into clear pitch
    const pitchFrame = Math.min(spec.numFrames - 1, bestFrame + 1);
    const currSemi = semiFrames[pitchFrame];
    const prevRefFrame = Math.max(0, bestFrame - 2);
    const prevRefSemi = semiFrames[prevRefFrame];

    // Attack-jump spectrum suppresses sustained pedal tails while letting new chord/arpeggio strikes shine!
    let maxAttackJump = 0;
    for (let i = 0; i < MIDI_COUNT; i++) {
      const c = currSemi[i];
      const p = Math.max(prevRefSemi[i], prevSlotSemi[i] * 0.72);
      const jump = Math.max(0, c - p * 0.78);
      attackVec[i] = jump;
      // Blend 68% fresh attack novelty + 32% instantaneous harmonic magnitude
      blendVec[i] = jump * 0.68 + c * 0.32;
      if (jump > maxAttackJump) maxAttackJump = jump;
    }

    const isGlobalOnset = peakFlux > fluxMean * (0.78 * densityThreshMul);
    const isFreshPitchAttack =
      maxAttackJump > (meanFrameTotal / MIDI_COUNT) * (1.25 * densityThreshMul);
    const isSlotLoudEnough =
      frameTotals[pitchFrame] > Math.max(0.004, meanFrameTotal * (0.28 * densityThreshMul));

    if (isSlotLoudEnough && (isGlobalOnset || isFreshPitchAttack || (s === 0 && frameTotals[pitchFrame] > 0.01))) {
      const minPitchStrength =
        Math.max(0.0022, (meanFrameTotal / MIDI_COUNT) * 1.45) * densityThreshMul;
      const voices = extractPolyphonicPitches(
        blendVec,
        spec.harmMag[pitchFrame],
        spec.sr,
        keyInfo,
        snapToKey,
        maxVoicesPerOnset,
        minPitchStrength
      );

      if (voices.length > 0) {
        // Apply optional key snapping and deduplicate identical snapped pitches
        const normalized: ExtractedPitch[] = [];
        for (const v of voices) {
          const snapped = snapToKey ? snapMidiToKey(v.midi, keyInfo.scalePcs) : v.midi;
          if (!normalized.some((x) => x.midi === snapped)) {
            normalized.push({ midi: snapped, strength: v.strength });
          }
        }

        // Partition extracted simultaneous pitches into Bass / Lead Melody / Harmony-Arpeggio
        const bassCandidates = normalized
          .filter((v) => v.midi <= 56)
          .sort((a, b) => a.midi - b.midi);
        const upperCandidates = normalized
          .filter((v) => v.midi >= 55)
          .sort((a, b) => b.midi - a.midi);

        // 1. Left-Hand Bass (prefer strong bass onset or harmonic root changes)
        if (includeBass && bassCandidates.length > 0) {
          const chosenBass = bassCandidates[0];
          const bassChanged = chosenBass.midi !== prevBassMidi;
          const bassStrong =
            chosenBass.strength > minPitchStrength * 1.15 ||
            attackVec[chosenBass.midi - MIN_MIDI] > minPitchStrength * 0.45;
          const onBeatBoundary = Math.abs(beat - Math.round(beat)) < 0.05 || Math.abs((beat * 2) - Math.round(beat * 2)) < 0.05;
          if (bassChanged || bassStrong || (density === "rich" && onBeatBoundary)) {
            bassNotes.push({ beat, midi: chosenBass.midi });
            prevBassMidi = chosenBass.midi;
          }
        }

        // 2. Lead Melody + Harmony/Arpeggio
        if (upperCandidates.length > 0) {
          // Pick Lead with smooth melodic continuity among top 2 upper candidates
          let leadIdx = 0;
          if (upperCandidates.length >= 2) {
            const top0 = upperCandidates[0];
            const top1 = upperCandidates[1];
            const dist0 = Math.abs(top0.midi - prevMelodyMidi);
            const dist1 = Math.abs(top1.midi - prevMelodyMidi);
            // If 2nd highest is noticeably stronger & much closer to melodic contour, prefer it as lead
            if (top1.strength > top0.strength * 1.22 && dist1 + 5 < dist0) {
              leadIdx = 1;
            }
          }

          const lead = upperCandidates[leadIdx];
          const isNewLead =
            lead.midi !== prevMelodyMidi ||
            isGlobalOnset ||
            attackVec[lead.midi - MIN_MIDI] > minPitchStrength * 0.48;

          if (includeMelody && isNewLead) {
            melodyNotes.push({ beat, midi: lead.midi });
            prevMelodyMidi = lead.midi;
          }

          // Assign secondary simultaneous upper note (or inner arpeggio tone) to Harmony lane!
          if (includeHarmony) {
            const harmonyCandidate = upperCandidates.find((_, idx) => idx !== leadIdx);
            if (
              harmonyCandidate &&
              Math.abs(harmonyCandidate.midi - lead.midi) >= 2 &&
              harmonyCandidate.strength >= minPitchStrength * (density === "clean" ? 1.35 : 1.05)
            ) {
              harmonyNotes.push({ beat, midi: harmonyCandidate.midi });
            } else if (
              !harmonyCandidate &&
              bassCandidates.length >= 2 &&
              bassCandidates[1].midi >= 48
            ) {
              // Mid-register inner chord tone between bass and lead
              harmonyNotes.push({ beat, midi: bassCandidates[1].midi });
            }
          }
        } else if (includeMelody && bassCandidates.length > 0 && !includeBass) {
          // If bass lane is disabled, promote strongest pitch to melody
          const fallback = bassCandidates[bassCandidates.length - 1];
          melodyNotes.push({ beat, midi: fallback.midi });
          prevMelodyMidi = fallback.midi;
        }
      }
    }

    // 2b. Stereo Mid-Side Vocal / Lyric Focus Melody Pass
    if (vocalData && fStart < vocalData.vocalSemiFrames.length) {
      const vEnd = Math.min(vocalData.vocalSemiFrames.length - 1, fEnd);
      let vBestFrame = fStart;
      let vPeakFlux = -1;
      for (let f = fStart; f <= vEnd; f++) {
        if (vocalData.vocalFlux[f] > vPeakFlux) {
          vPeakFlux = vocalData.vocalFlux[f];
          vBestFrame = f;
        }
      }
      const vPitchFrame = Math.min(vocalData.vocalSemiFrames.length - 1, vBestFrame + 1);
      const currVocalSemi = vocalData.vocalSemiFrames[vPitchFrame];
      const prevVocalRefSemi = vocalData.vocalSemiFrames[Math.max(0, vBestFrame - 2)];

      let maxVocalAttackJump = 0;
      for (let i = 0; i < MIDI_COUNT; i++) {
        const c = currVocalSemi[i];
        const p = Math.max(prevVocalRefSemi[i], prevVocalSlotSemi[i] * 0.72);
        const jump = Math.max(0, c - p * 0.78);
        vocalAttackVec[i] = jump;
        vocalBlendVec[i] = jump * 0.68 + c * 0.32;
        if (jump > maxVocalAttackJump) maxVocalAttackJump = jump;
      }

      const isVocalLoudEnough =
        vocalData.vocalTotals[vPitchFrame] >
        Math.max(0.003, vocalData.meanVocalTotal * (0.42 * densityThreshMul));
      const isVocalOnset =
        vPeakFlux > vocalData.vocalFluxMean * (0.82 * densityThreshMul) ||
        maxVocalAttackJump >
          (vocalData.meanVocalTotal / MIDI_COUNT) * (1.2 * densityThreshMul) ||
        (s === 0 && vocalData.vocalTotals[vPitchFrame] > 0.008);

      if (isVocalLoudEnough && isVocalOnset) {
        const minVocalPitchStrength =
          Math.max(0.002, (vocalData.meanVocalTotal / MIDI_COUNT) * 1.35) *
          densityThreshMul;
        const vocalVoices = extractPolyphonicPitches(
          vocalBlendVec,
          vocalData.vocalMag[vPitchFrame],
          spec.sr,
          keyInfo,
          snapToKey,
          2,
          minVocalPitchStrength
        );

        const vocalCandidates: ExtractedPitch[] = [];
        for (const v of vocalVoices) {
          const snapped = snapToKey ? snapMidiToKey(v.midi, keyInfo.scalePcs) : v.midi;
          if (snapped < 55 || snapped > 88) continue;
          if (!vocalCandidates.some((x) => x.midi === snapped)) {
            vocalCandidates.push({ midi: snapped, strength: v.strength });
          }
        }
        vocalCandidates.sort((a, b) => b.strength - a.strength);

        if (vocalCandidates.length > 0) {
          let leadIdx = 0;
          if (vocalCandidates.length >= 2) {
            const top0 = vocalCandidates[0];
            const top1 = vocalCandidates[1];
            const dist0 = Math.abs(top0.midi - prevVocalMelodyMidi);
            const dist1 = Math.abs(top1.midi - prevVocalMelodyMidi);
            if (top1.strength > top0.strength * 0.78 && dist1 + 5 < dist0) {
              leadIdx = 1;
            }
          }
          const vLead = vocalCandidates[leadIdx];
          const isNewVocalLead =
            vLead.midi !== prevVocalMelodyMidi ||
            vPeakFlux > vocalData.vocalFluxMean * (0.82 * densityThreshMul) ||
            vocalAttackVec[vLead.midi - MIN_MIDI] > minVocalPitchStrength * 0.45;
          if (isNewVocalLead) {
            vocalMelodyNotes.push({ beat, midi: vLead.midi });
            prevVocalMelodyMidi = vLead.midi;
          }
        }
      }

      prevVocalSlotSemi = currVocalSemi;
    }

    // 3. HPSS Percussive Drum Extraction (only active when real drums detected or manually enabled)
    if (includeDrums) {
      const kickHit =
        peakKick > Math.max(0.08, kickMean * drumThreshMul * 1.35) &&
        (s === 0 || peakKick > (spec.kickFlux[Math.max(0, bestFrame - 2)] ?? 0) * 1.15);
      const snareHit =
        peakSnare > Math.max(0.08, snareMean * drumThreshMul * 1.45) &&
        (s === 0 || peakSnare > (spec.snareFlux[Math.max(0, bestFrame - 2)] ?? 0) * 1.18);
      const hatHit =
        peakHat > Math.max(0.06, hatMean * drumThreshMul * 1.35) &&
        (s === 0 || peakHat > (spec.hatFlux[Math.max(0, bestFrame - 2)] ?? 0) * 1.15);

      if (kickHit) {
        drumNotes.push({ beat, drum: "kick" });
      } else if (snareHit) {
        const isBackbeat = Math.abs((beat % 2) - 1) < 0.15;
        drumNotes.push({ beat, drum: isBackbeat ? "snare" : "clap" });
      } else if (hatHit) {
        drumNotes.push({ beat, drum: "hihat_closed" });
      }
    }

    prevSlotSemi = currSemi;
  }

  // Keep Vocal / Lyric as a dedicated 5th lane (empty if < 2 center vocal notes detected)
  const vocalNotes: SongNoteInput[] =
    vocalData && vocalMelodyNotes.length >= 2 ? vocalMelodyNotes : [];
  void fallbackMelodyNotes;

  return {
    draft: {
      id: `audio_${Date.now()}`,
      title: opts.title?.trim() || "Imported MP3 Song",
      bpm,
      loopBeats,
      gridStep: usedGridStep,
      leadVoice: opts.leadVoice ?? "piano",
      bassVoice: opts.bassVoice ?? (spec.hasPercussion ? "bass" : "piano"),
      vocalNotes,
      melodyNotes,
      harmonyNotes,
      bassNotes,
      drumNotes,
      createdAt: Date.now(),
    },
    detectedBpm: bpm,
    alignedOffsetSec: beatOffsetSec,
    keyInfo,
    analyzedDurationSec: rawClip.length / Math.max(1, sampleRate),
    detectedGridStep,
    usedGridStep,
    hasPercussion: spec.hasPercussion,
    percussionScore: spec.percussionScore,
    climaxRegions,
    polyphonyStats: {
      vocalCount: vocalNotes.length,
      melodyCount: melodyNotes.length,
      harmonyCount: harmonyNotes.length,
      bassCount: bassNotes.length,
      drumCount: drumNotes.length,
    },
  };
}

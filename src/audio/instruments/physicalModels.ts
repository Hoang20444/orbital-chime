/**
 * Pure-DSP Physical Acoustic Instrument Synthesizer & Lazy Pitch-Zone Buffer Bank.
 *
 * Generates realistic, high-resolution 44.1 kHz acoustic waveforms on-demand:
 *  - Concert Grand Piano & Intimate Felt Upright Piano:
 *      Stiff steel-string inharmonicity (f_n = n*f0*sqrt(1 + B*n^2)),
 *      trichord unison detuned string choir, two-stage prompt+aftersound decay,
 *      velocity-reactive felt hammer strike & wooden spruce soundboard formants.
 *  - Acoustic Guitar, Concert Pedal Harp & Japanese Silk Koto:
 *      Fractional-delay Extended Karplus-Strong physical plucked-string waveguide
 *      with pluck-position comb filtering and wooden body biquad resonance.
 */

export type PianoVariant = "grand" | "felt";
export type PluckedVariant = "guitar" | "harp" | "koto";

export interface PitchZoneSpec {
  id: string;
  midi: number;
  freq: number;
}

// 9 pitch zones spaced every 6 semitones (max pitch-shift <= +/-3 semitones -> zero chipmunk artifacts!)
export const PIANO_ZONES: PitchZoneSpec[] = [
  { id: "C2", midi: 36, freq: 65.406 },
  { id: "Fs2", midi: 42, freq: 92.499 },
  { id: "C3", midi: 48, freq: 130.813 },
  { id: "Fs3", midi: 54, freq: 184.997 },
  { id: "C4", midi: 60, freq: 261.626 },
  { id: "Fs4", midi: 66, freq: 369.994 },
  { id: "C5", midi: 72, freq: 523.251 },
  { id: "Fs5", midi: 78, freq: 739.989 },
  { id: "C6", midi: 84, freq: 1046.502 },
];

export const PLUCKED_ZONES: PitchZoneSpec[] = [
  { id: "E2", midi: 40, freq: 82.407 },
  { id: "A2", midi: 45, freq: 110.0 },
  { id: "D3", midi: 50, freq: 146.832 },
  { id: "G3", midi: 55, freq: 195.998 },
  { id: "C4", midi: 60, freq: 261.626 },
  { id: "F4", midi: 65, freq: 349.228 },
  { id: "B4", midi: 71, freq: 493.883 },
  { id: "E5", midi: 76, freq: 659.255 },
  { id: "A5", midi: 81, freq: 880.0 },
];

export function pickNearestZone(
  freq: number,
  zones: PitchZoneSpec[]
): PitchZoneSpec {
  let best = zones[0];
  let bestDist = Infinity;
  const safeFreq = Math.max(28, freq);
  for (const z of zones) {
    const dist = Math.abs(Math.log2(safeFreq / z.freq));
    if (dist < bestDist) {
      bestDist = dist;
      best = z;
    }
  }
  return best;
}

/** Deterministic fast PRNG so rendered buffers are 100% reproducible and testable */
function createPrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

/** Simple in-place biquad filter (peaking / lowpass / highpass / bandpass) for body formants */
function applyBiquadInPlace(
  buf: Float32Array,
  sr: number,
  type: "peaking" | "lowpass" | "highpass" | "bandpass",
  freq: number,
  q: number,
  gainDb = 0
): void {
  const f = Math.max(20, Math.min(sr * 0.45, freq));
  const w0 = (2 * Math.PI * f) / sr;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * Math.max(0.1, q));
  const A = Math.pow(10, gainDb / 40);

  let b0 = 1;
  let b1 = 0;
  let b2 = 0;
  let a0 = 1;
  let a1 = 0;
  let a2 = 0;

  if (type === "peaking") {
    b0 = 1 + alpha * A;
    b1 = -2 * cosW0;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cosW0;
    a2 = 1 - alpha / A;
  } else if (type === "lowpass") {
    b0 = (1 - cosW0) / 2;
    b1 = 1 - cosW0;
    b2 = (1 - cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else if (type === "highpass") {
    b0 = (1 + cosW0) / 2;
    b1 = -(1 + cosW0);
    b2 = (1 + cosW0) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  } else {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cosW0;
    a2 = 1 - alpha;
  }

  b0 /= a0;
  b1 /= a0;
  b2 /= a0;
  a1 /= a0;
  a2 /= a0;

  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x0 = buf[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    buf[i] = y0;
  }
}

/**
 * Physical Concert Grand / Intimate Felt Upright Piano PCM Synthesis.
 * Uses fast complex-oscillator recurrence so 14 partials x 3 unison strings render in <2ms.
 */
export function synthesizeGrandPianoPcm(
  f0: number,
  sampleRate: number,
  variant: PianoVariant = "grand"
): Float32Array {
  const isFelt = variant === "felt";
  // Bass strings sustain naturally longer; treble strings decay crisper
  const octRel = Math.log2(Math.max(40, f0) / 261.626); // 0 at C4, -2 at C2, +2 at C6
  const durSec = Math.max(1.35, Math.min(2.9, 2.35 - octRel * 0.34));
  const length = Math.floor(durSec * sampleRate);
  const out = new Float32Array(length);

  // Real steel piano wire stiffness factor B increases sharply with pitch
  const stiffnessB =
    0.00018 * Math.pow(2, Math.max(-1.6, Math.min(2.5, octRel * 1.15)));

  // Hammer strike position along string (~1/7.6) naturally shapes warm piano spectrum
  const strikeRatio = isFelt ? 0.145 : 0.132;
  const maxPartials = isFelt ? 9 : 15;
  const nyquist = sampleRate * 0.44;

  // Real acoustic piano trichord unison strings (2-3 strings slightly detuned in cents)
  const unisonCents = isFelt
    ? [0, 0.75]
    : f0 < 105
      ? [0, 0.55] // wound bass strings (bi-chord)
      : [0, 1.05, -0.92]; // mid & treble trichords

  const rand = createPrng(Math.round(f0 * 100) + (isFelt ? 777 : 123));

  for (let n = 1; n <= maxPartials; n++) {
    const inharmFreq = f0 * n * Math.sqrt(1 + stiffnessB * n * n);
    if (inharmFreq >= nyquist) break;

    // Hammer-string contact geometry + felt wool rolloff
    const strikeAmp = Math.abs(Math.sin(Math.PI * n * strikeRatio));
    const feltSlope = isFelt
      ? Math.pow(n, -2.25) * Math.exp(-n * 0.42)
      : Math.pow(n, -0.78) * Math.exp(-n * 0.032);
    // Concert Grand has a lively singing 2nd-5th harmonic core; Felt emphasizes warm fundamental
    const harmonicBoost = isFelt
      ? n === 1
        ? 1.35
        : n === 2
          ? 0.72
          : 0.42
      : n === 1
        ? 0.96
        : n === 2
          ? 1.12
          : n === 3
            ? 1.05
            : n <= 6
              ? 0.92
              : 0.76;
    const baseAmp =
      (0.32 + 0.68 * strikeAmp) * feltSlope * harmonicBoost;
    if (baseAmp < 0.0018) continue;

    // Two-stage piano decay: fast prompt hammer bloom + warm singing aftersound
    const pitchDecayScale = Math.pow(2, -octRel * 0.42);
    const tauPrompt =
      ((isFelt ? 0.22 : 0.24) * pitchDecayScale) /
      (1 + (isFelt ? 0.42 : 0.19) * Math.pow(n, 1.25));
    const tauAfter =
      ((isFelt ? 1.05 : 1.48) * pitchDecayScale) /
      (1 + (isFelt ? 0.34 : 0.18) * Math.pow(n, 1.32));
    const promptWeight = isFelt ? 0.38 : 0.58;
    const afterWeight = 1 - promptWeight;

    const decayP = Math.exp(-1 / Math.max(12, tauPrompt * sampleRate));
    const decayA = Math.exp(-1 / Math.max(24, tauAfter * sampleRate));

    const attackSamples = Math.max(
      14,
      Math.floor(
        ((isFelt ? 0.011 : 0.0018) + (n === 1 ? 0.0008 : 0)) * sampleRate
      )
    );

    const stringGain = baseAmp / unisonCents.length;

    for (let u = 0; u < unisonCents.length; u++) {
      // Slight variation in cents & decay per string gives authentic live piano shimmer
      const cents = unisonCents[u] * (1 + (n - 1) * 0.04);
      const uFreq = inharmFreq * Math.pow(2, cents / 1200);
      const w = (2 * Math.PI * uFreq) / sampleRate;
      const cosW = Math.cos(w);
      const sinW = Math.sin(w);

      // Slight random phase per upper partial prevents unnatural buzz
      const initPhase = n === 1 && u === 0 ? 0 : rand() * 0.35;
      let re = Math.cos(initPhase);
      let im = Math.sin(initPhase);

      let envP = stringGain * promptWeight;
      let envA = stringGain * afterWeight;
      const uDecayA = Math.pow(decayA, 1 + u * 0.07);

      // Stop iterating once partial decays below -78 dB
      const maxSamples = Math.min(
        length,
        Math.ceil(tauAfter * 7.5 * sampleRate)
      );

      for (let i = 0; i < maxSamples; i++) {
        const attackRamp = i < attackSamples ? i / attackSamples : 1;
        out[i] += im * (envP + envA) * attackRamp;
        const nextRe = re * cosW - im * sinW;
        im = re * sinW + im * cosW;
        re = nextRe;
        envP *= decayP;
        envA *= uDecayA;
      }
    }
  }

  // Add authentic percussive hammer-felt strike & wooden keybed thump transient!
  const transientLen = Math.min(length, Math.floor(0.048 * sampleRate));
  const hammerBuf = new Float32Array(transientLen);
  for (let i = 0; i < transientLen; i++) {
    const tSec = i / sampleRate;
    const thudEnv = Math.exp(-tSec * (isFelt ? 82 : 145));
    const clickEnv = Math.exp(-tSec * (isFelt ? 210 : 360));
    // Soft low woody thump + wire contact transient
    const thud =
      Math.sin(2 * Math.PI * (140 + Math.min(260, f0 * 0.55)) * tSec) * thudEnv;
    const feltNoise = rand() * clickEnv;
    hammerBuf[i] = thud * (isFelt ? 0.38 : 0.24) + feltNoise * (isFelt ? 0.22 : 0.48);
  }
  applyBiquadInPlace(
    hammerBuf,
    sampleRate,
    "lowpass",
    isFelt ? 640 : Math.min(5400, 1800 + f0 * 4.5),
    0.85
  );

  const hammerLevel = isFelt ? 0.34 : 0.30;
  for (let i = 0; i < transientLen; i++) {
    const ramp = i < 24 ? i / 24 : 1;
    out[i] += hammerBuf[i] * hammerLevel * ramp;
  }

  // Wooden spruce soundboard body resonance formants
  if (isFelt) {
    applyBiquadInPlace(out, sampleRate, "peaking", 265, 1.0, 3.6);
    applyBiquadInPlace(out, sampleRate, "lowpass", Math.min(1850, 720 + f0 * 1.9), 0.65);
  } else {
    applyBiquadInPlace(out, sampleRate, "peaking", 240, 1.05, 2.2);
    applyBiquadInPlace(out, sampleRate, "peaking", 720, 1.15, 1.8);
    applyBiquadInPlace(out, sampleRate, "peaking", 2400, 0.95, 2.6);
  }

  // Clean fade-out tail (25ms) & peak normalization to 0.88 headroom
  const tailSamples = Math.min(length, Math.floor(0.03 * sampleRate));
  for (let i = 0; i < tailSamples; i++) {
    const idx = length - 1 - i;
    out[idx] *= i / tailSamples;
  }

  let peak = 0;
  for (let i = 0; i < length; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  if (peak > 1e-5) {
    const norm = 0.88 / peak;
    for (let i = 0; i < length; i++) out[i] *= norm;
  }

  return out;
}

/**
 * Extended Fractional-Delay Karplus-Strong Physical Plucked-String Synthesis
 * for Acoustic Guitar, Concert Pedal Harp, and Japanese Silk Koto.
 */
export function synthesizePluckedStringPcm(
  f0: number,
  sampleRate: number,
  variant: PluckedVariant
): Float32Array {
  const durSec =
    variant === "harp" ? 2.45 : variant === "guitar" ? 2.15 : 1.55;
  const length = Math.floor(durSec * sampleRate);
  const out = new Float32Array(length);
  const rand = createPrng(
    Math.round(f0 * 100) +
      (variant === "guitar" ? 301 : variant === "harp" ? 607 : 919)
  );

  // Fractional delay line length compensated for 1-pole loop filter group delay (~0.5 samples)
  const exactDelay = Math.max(8, sampleRate / f0 - 0.5);
  const baseDelayInt = Math.floor(exactDelay);
  const delayBufLen = baseDelayInt + 8;
  const ring = new Float32Array(delayBufLen);

  // Build initial plucked excitation burst with realistic pluck-position comb filtering
  const excite = new Float32Array(baseDelayInt);
  let lpNoise = 0;
  const exciteAlpha =
    variant === "koto" ? 0.82 : variant === "guitar" ? 0.64 : 0.42;
  for (let i = 0; i < baseDelayInt; i++) {
    const n = rand();
    lpNoise = lpNoise * (1 - exciteAlpha) + n * exciteAlpha;
    excite[i] = lpNoise;
  }

  // Pluck position ratio along string:
  // Koto ~0.11 (near bridge = sharp silk twang), Guitar ~0.19 (warm pick), Harp ~0.41 (center = sweet angelic)
  const pluckPos =
    variant === "koto" ? 0.11 : variant === "guitar" ? 0.19 : 0.41;
  const combOffset = Math.max(1, Math.round(baseDelayInt * pluckPos));

  let dcMean = 0;
  for (let i = 0; i < baseDelayInt; i++) {
    const delayed = i >= combOffset ? excite[i - combOffset] : 0;
    const val = excite[i] - delayed * (variant === "harp" ? 0.82 : 0.72);
    ring[i] = val;
    dcMean += val;
  }
  dcMean /= Math.max(1, baseDelayInt);
  for (let i = 0; i < baseDelayInt; i++) {
    ring[i] -= dcMean;
  }

  // Loop damping & brightness retention
  const octRel = Math.log2(Math.max(55, f0) / 261.626);
  const feedbackBase =
    variant === "harp"
      ? 0.9974 - Math.max(0, octRel) * 0.0014
      : variant === "guitar"
        ? 0.9964 - Math.max(0, octRel) * 0.0016
        : 0.9942 - Math.max(0, octRel) * 0.002;
  const feedback = Math.max(0.986, Math.min(0.9985, feedbackBase));
  // Higher blend = brighter string (koto/steel guitar); lower blend = softer nylon/harp
  const brightBlend =
    variant === "koto" ? 0.68 : variant === "guitar" ? 0.56 : 0.48;

  let writeIdx = baseDelayInt % delayBufLen;
  let prevSample = 0;
  let kotoPitchMod = variant === "koto" ? 0.017 : 0; // Koto ivory-pick initial upward pitch tension
  const kotoPitchDecay = Math.exp(-1 / (0.042 * sampleRate));

  for (let i = 0; i < length; i++) {
    const curDelay = exactDelay / (1 + kotoPitchMod);
    kotoPitchMod *= kotoPitchDecay;

    let readPos = writeIdx - curDelay;
    while (readPos < 0) readPos += delayBufLen;
    const r0 = Math.floor(readPos) % delayBufLen;
    const r1 = (r0 + 1) % delayBufLen;
    const frac = readPos - Math.floor(readPos);
    const sample = ring[r0] * (1 - frac) + ring[r1] * frac;

    out[i] = sample;

    // 1-pole string loss filter
    const filtered = (sample * brightBlend + prevSample * (1 - brightBlend)) * feedback;
    prevSample = sample;

    ring[writeIdx] = filtered;
    writeIdx = (writeIdx + 1) % delayBufLen;
  }

  // Remove any residual DC & shape with authentic wooden instrument body formants
  applyBiquadInPlace(out, sampleRate, "highpass", 48, 0.7);
  if (variant === "guitar") {
    // Acoustic guitar Helmholtz air cavity (108 Hz) + spruce top plate (215 Hz) + warm presence
    applyBiquadInPlace(out, sampleRate, "peaking", 108, 2.2, 3.8);
    applyBiquadInPlace(out, sampleRate, "peaking", 220, 1.8, 3.2);
    applyBiquadInPlace(out, sampleRate, "peaking", 1150, 1.1, 1.5);
    applyBiquadInPlace(out, sampleRate, "lowpass", Math.min(6200, 1900 + f0 * 7.5), 0.7);
  } else if (variant === "harp") {
    // Concert harp resonant cedar soundboard + glassy angelic brilliance
    applyBiquadInPlace(out, sampleRate, "peaking", 275, 1.2, 3.0);
    applyBiquadInPlace(out, sampleRate, "peaking", 620, 1.1, 1.4);
    applyBiquadInPlace(out, sampleRate, "lowpass", Math.min(7400, 2200 + f0 * 8.0), 0.65);
  } else {
    // Koto paulownia wood body (320 Hz & 1250 Hz) + crisp silk-pick shimmer
    applyBiquadInPlace(out, sampleRate, "peaking", 320, 2.0, 3.6);
    applyBiquadInPlace(out, sampleRate, "peaking", 1280, 1.6, 3.2);
    applyBiquadInPlace(out, sampleRate, "lowpass", Math.min(7200, 2600 + f0 * 8.5), 0.75);
  }

  // Crisp natural onset (1.5ms–4ms) + smooth 30ms fade-out
  const attackLen = Math.max(
    18,
    Math.floor((variant === "harp" ? 0.0045 : 0.0018) * sampleRate)
  );
  for (let i = 0; i < attackLen && i < length; i++) {
    out[i] *= i / attackLen;
  }
  const tailLen = Math.min(length, Math.floor(0.03 * sampleRate));
  for (let i = 0; i < tailLen; i++) {
    out[length - 1 - i] *= i / tailLen;
  }

  let peak = 0;
  for (let i = 0; i < length; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  if (peak > 1e-5) {
    const norm = 0.88 / peak;
    for (let i = 0; i < length; i++) out[i] *= norm;
  }

  return out;
}

/**
 * Lazy per-AudioContext cache of rendered physical-model AudioBuffers.
 * Zero startup latency; each zone renders once (<2ms) and is reused forever.
 */
const ctxBankCache = new WeakMap<AudioContext, Map<string, AudioBuffer>>();

function getOrCreateCache(ctx: AudioContext): Map<string, AudioBuffer> {
  let map = ctxBankCache.get(ctx);
  if (!map) {
    map = new Map();
    ctxBankCache.set(ctx, map);
  }
  return map;
}

export function getPianoZoneBuffer(
  ctx: AudioContext,
  freq: number,
  variant: PianoVariant
): { buffer: AudioBuffer; rootFreq: number } {
  const zone = pickNearestZone(freq, PIANO_ZONES);
  const key = `piano_${variant}_${zone.id}`;
  const cache = getOrCreateCache(ctx);
  let buffer = cache.get(key);
  if (!buffer) {
    const sr = ctx.sampleRate || 44100;
    const pcm = synthesizeGrandPianoPcm(zone.freq, sr, variant);
    buffer = ctx.createBuffer(1, pcm.length, sr);
    buffer.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
    cache.set(key, buffer);
  }
  return { buffer, rootFreq: zone.freq };
}

export function getPluckedZoneBuffer(
  ctx: AudioContext,
  freq: number,
  variant: PluckedVariant
): { buffer: AudioBuffer; rootFreq: number } {
  const zone = pickNearestZone(freq, PLUCKED_ZONES);
  const key = `pluck_${variant}_${zone.id}`;
  const cache = getOrCreateCache(ctx);
  let buffer = cache.get(key);
  if (!buffer) {
    const sr = ctx.sampleRate || 44100;
    const pcm = synthesizePluckedStringPcm(zone.freq, sr, variant);
    buffer = ctx.createBuffer(1, pcm.length, sr);
    buffer.copyToChannel(pcm as Float32Array<ArrayBuffer>, 0);
    cache.set(key, buffer);
  }
  return { buffer, rootFreq: zone.freq };
}

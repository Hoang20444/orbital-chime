import type { SampleManager } from "../SampleManager.ts";
import type { VoiceManager } from "../VoiceManager.ts";
import { getPianoZoneBuffer } from "./physicalModels.ts";
import type { NoteTriggerOptions } from "./types.ts";

/**
 * Concert Grand Piano — Physical stiff-string inharmonicity, trichord unison choir,
 * two-stage prompt+aftersound decay, velocity-reactive hammer brightness & wooden soundboard.
 */
export function triggerAcousticPiano(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  _sampleManager: SampleManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.14, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));

  // Natural register-dependent piano sustain (bass rings longer, treble decays crisper)
  const octRel = Math.log2(Math.max(45, opts.freq) / 261.626);
  const naturalDecay = Math.max(1.05, Math.min(2.6, 1.95 - octRel * 0.28));
  const requested = opts.duration ?? naturalDecay;
  // Never clip piano notes artificially short unless explicitly tiny staccato (<0.25s)
  const decay = requested < 0.25 ? Math.max(0.32, requested * 1.5) : Math.max(naturalDecay * 0.72, Math.min(2.75, requested * 1.15));
  const endTime = t + decay + 0.06;

  const panner = ctx.createStereoPanner();
  // Subtle natural keyboard stereo spread blended with stage pan
  const keySpread = Math.max(-0.22, Math.min(0.22, octRel * 0.09));
  panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan * 0.78 + keySpread)), t);

  // Velocity-sensitive hammer brightness filter + natural high-frequency string damping over time
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  const attackCutoff = Math.min(14000, 1450 + Math.pow(vel, 1.35) * 10200);
  const tailCutoff = Math.max(680, Math.min(3400, opts.freq * 4.5 + vel * 950));
  filter.frequency.setValueAtTime(attackCutoff, t);
  filter.frequency.exponentialRampToValueAtTime(tailCutoff, t + Math.min(decay * 0.85, 1.4));
  filter.Q.setValueAtTime(0.65, t);

  const envGain = ctx.createGain();
  envGain.connect(filter).connect(panner).connect(destination);

  const { buffer, rootFreq } = getPianoZoneBuffer(ctx, opts.freq, "grand");
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.setValueAtTime(opts.freq / rootFreq, t);

  const peakGain = 0.56 * Math.pow(vel, 0.92);
  envGain.gain.setValueAtTime(0.0001, t);
  envGain.gain.linearRampToValueAtTime(peakGain, t + 0.003);
  envGain.gain.setValueAtTime(peakGain, Math.max(t + 0.015, t + decay * 0.55));
  envGain.gain.exponentialRampToValueAtTime(0.0001, t + decay);

  src.connect(envGain);
  src.start(t);
  src.stop(endTime);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    envGain,
    [src, envGain, filter, panner],
    [src]
  );
}

/**
 * Swiss Wind-Up Music Box — Crisp mechanical steel-pin pluck tick + delicate steel-comb partials.
 */
export function triggerMusicBox(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = Math.max(0.85, opts.duration ?? 1.35);
  const endTime = t + decay + 0.04;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const masterVoiceGain = ctx.createGain();
  masterVoiceGain.gain.setValueAtTime(1, t);
  masterVoiceGain.connect(panner).connect(destination);

  const nodes: AudioNode[] = [masterVoiceGain, panner];
  const sources: AudioScheduledSourceNode[] = [];

  // Mechanical drum-pin catch tick (short crisp metallic ping at ~4.8kHz)
  const pinOsc = ctx.createOscillator();
  const pinGain = ctx.createGain();
  pinOsc.type = "triangle";
  pinOsc.frequency.setValueAtTime(Math.min(7200, Math.max(3600, opts.freq * 6.27)), t);
  pinOsc.frequency.exponentialRampToValueAtTime(Math.min(5400, opts.freq * 4.18), t + 0.008);
  pinGain.gain.setValueAtTime(0.0001, t);
  pinGain.gain.linearRampToValueAtTime(0.095 * vel, t + 0.0012);
  pinGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
  pinOsc.connect(pinGain).connect(masterVoiceGain);
  pinOsc.start(t);
  pinOsc.stop(t + 0.018);
  nodes.push(pinOsc, pinGain);
  sources.push(pinOsc);

  // Delicate Swiss steel-comb modes (fundamental + octave + sparkling cantilever steel modes)
  const partials = [
    { mult: 1.0, amp: 0.27 * vel, d: decay },
    { mult: 2.0, amp: 0.095 * vel, d: decay * 0.56 },
    { mult: 4.18, amp: 0.048 * Math.pow(vel, 1.25), d: 0.22 },
    { mult: 6.27, amp: 0.022 * Math.pow(vel, 1.4), d: 0.07 },
  ];

  partials.forEach((p) => {
    const f = opts.freq * p.mult;
    if (f > 13500) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, p.amp), t + 0.0018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + p.d);
    osc.connect(g).connect(masterVoiceGain);
    osc.start(t);
    osc.stop(t + p.d + 0.02);
    nodes.push(osc, g);
    sources.push(osc);
  });

  voiceManager.allocateVoice(ctx, t, endTime, masterVoiceGain, nodes, sources);
}

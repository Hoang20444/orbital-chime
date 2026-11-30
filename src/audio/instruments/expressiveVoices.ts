import type { SampleKey, SampleManager } from "../SampleManager.ts";
import type { VoiceManager } from "../VoiceManager.ts";
import type { NoteTriggerOptions } from "./types.ts";

const FELT_PIANO_ROOTS: Array<{ key: SampleKey; freq: number }> = [
  { key: "piano_c3", freq: 130.81 },
  { key: "piano_c4", freq: 261.63 },
  { key: "piano_c5", freq: 523.25 },
];

/**
 * 1. Felt Piano — Mellow damped studio upright with soft hammer-felt transient.
 */
export function triggerFeltPiano(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  sampleManager: SampleManager,
  noiseBuffer: AudioBuffer,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.65;
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(680 + Math.pow(vel, 1.2) * 1750, t);
  filter.Q.setValueAtTime(0.55, t);

  const envGain = ctx.createGain();
  envGain.connect(filter).connect(panner).connect(destination);

  const nodes: AudioNode[] = [envGain, filter, panner];
  const sources: AudioScheduledSourceNode[] = [];

  // Soft felt hammer thud
  const feltNoise = ctx.createBufferSource();
  feltNoise.buffer = noiseBuffer;
  const feltBp = ctx.createBiquadFilter();
  feltBp.type = "bandpass";
  feltBp.frequency.setValueAtTime(580, t);
  feltBp.Q.setValueAtTime(1.4, t);
  const feltGain = ctx.createGain();
  feltGain.gain.setValueAtTime(0.045 * vel, t);
  feltGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
  feltNoise.connect(feltBp).connect(feltGain).connect(panner);
  feltNoise.start(t);
  feltNoise.stop(t + 0.024);
  nodes.push(feltNoise, feltBp, feltGain);
  sources.push(feltNoise);

  let bestRoot = FELT_PIANO_ROOTS[1];
  let bestDist = Infinity;
  for (const r of FELT_PIANO_ROOTS) {
    const d = Math.abs(Math.log2(opts.freq / r.freq));
    if (d < bestDist) {
      bestDist = d;
      bestRoot = r;
    }
  }

  const buf = sampleManager.getBuffer(bestRoot.key);
  if (buf) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(opts.freq / bestRoot.freq, t);

    envGain.gain.setValueAtTime(0.0001, t);
    envGain.gain.linearRampToValueAtTime(0.54 * vel, t + 0.011);
    envGain.gain.setValueAtTime(0.5 * vel, Math.max(t + 0.018, t + decay * 0.42));
    envGain.gain.exponentialRampToValueAtTime(0.0001, t + decay);

    src.connect(envGain);
    src.start(t);
    src.stop(endTime);
    nodes.push(src);
    sources.push(src);
  } else {
    const partials = [
      { mult: 1, amp: 0.34 * vel, d: decay },
      { mult: 2, amp: 0.11 * vel, d: decay * 0.52 },
      { mult: 3, amp: 0.03 * vel * vel, d: decay * 0.3 },
    ];
    envGain.gain.setValueAtTime(1, t);
    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(opts.freq * p.mult, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, p.amp), t + 0.011);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.d);
      osc.connect(g).connect(envGain);
      osc.start(t);
      osc.stop(t + p.d + 0.03);
      nodes.push(osc, g);
      sources.push(osc);
    });
  }

  voiceManager.allocateVoice(ctx, t, endTime, envGain, nodes, sources);
}

/**
 * 2. Concert Harp — Airy plucked string bloom with shimmering 2x/3x partials.
 */
export function triggerConcertHarp(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  noiseBuffer: AudioBuffer,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.7;
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(7200, Math.max(1200, opts.freq * 6)), t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(520, opts.freq * 2.2), t + decay * 0.72);
  filter.Q.setValueAtTime(0.9, t);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.gain.linearRampToValueAtTime(0.92, t + 0.006);
  master.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  filter.connect(master).connect(panner).connect(destination);

  const nodes: AudioNode[] = [filter, master, panner];
  const sources: AudioScheduledSourceNode[] = [];

  const pluck = ctx.createBufferSource();
  pluck.buffer = noiseBuffer;
  const pluckBp = ctx.createBiquadFilter();
  pluckBp.type = "bandpass";
  pluckBp.frequency.setValueAtTime(1600, t);
  pluckBp.Q.setValueAtTime(2.2, t);
  const pluckG = ctx.createGain();
  pluckG.gain.setValueAtTime(0.08 * vel, t);
  pluckG.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);
  pluck.connect(pluckBp).connect(pluckG).connect(filter);
  pluck.start(t);
  pluck.stop(t + 0.024);
  nodes.push(pluck, pluckBp, pluckG);
  sources.push(pluck);

  const specs: Array<{ type: OscillatorType; mult: number; amp: number; d: number }> = [
    { type: "triangle", mult: 1, amp: 0.34 * vel, d: decay },
    { type: "sine", mult: 2, amp: 0.14 * vel, d: decay * 0.65 },
    { type: "sine", mult: 3, amp: 0.05 * vel, d: decay * 0.36 },
  ];
  for (const s of specs) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = s.type;
    osc.frequency.setValueAtTime(opts.freq * s.mult, t);
    g.gain.setValueAtTime(Math.max(0.0002, s.amp), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + s.d);
    osc.connect(g).connect(filter);
    osc.start(t);
    osc.stop(t + s.d + 0.03);
    nodes.push(osc, g);
    sources.push(osc);
  }

  voiceManager.allocateVoice(ctx, t, endTime, master, nodes, sources);
}

/**
 * 3. Kalimba — Warm thumb-piano tines mounted on a wooden resonator.
 */
export function triggerKalimba(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.15;
  const endTime = t + decay + 0.04;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, t);
  master.connect(panner).connect(destination);

  const nodes: AudioNode[] = [master, panner];
  const sources: AudioScheduledSourceNode[] = [];

  const partials = [
    { mult: 1, amp: 0.36 * vel, d: decay },
    { mult: 2, amp: 0.09 * vel, d: decay * 0.48 },
    { mult: 2.92, amp: 0.11 * vel, d: 0.095 },
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(Math.min(7500, opts.freq * p.mult), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, p.amp), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + p.d);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + p.d + 0.02);
    nodes.push(osc, g);
    sources.push(osc);
  }

  voiceManager.allocateVoice(ctx, t, endTime, master, nodes, sources);
}

/**
 * 4. Celesta — Glassy bell-keyboard chime with pure upper harmonic sparkle.
 */
export function triggerCelesta(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.35;
  const endTime = t + decay + 0.04;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, t);
  master.connect(panner).connect(destination);

  const nodes: AudioNode[] = [master, panner];
  const sources: AudioScheduledSourceNode[] = [];

  const partials: Array<{ type: OscillatorType; mult: number; amp: number; d: number }> = [
    { type: "sine", mult: 1, amp: 0.28 * vel, d: decay },
    { type: "triangle", mult: 2, amp: 0.11 * vel, d: decay * 0.62 },
    { type: "sine", mult: 5.04, amp: 0.045 * vel, d: 0.16 },
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = p.type;
    osc.frequency.setValueAtTime(Math.min(8800, opts.freq * p.mult), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, p.amp), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + p.d);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + p.d + 0.02);
    nodes.push(osc, g);
    sources.push(osc);
  }

  voiceManager.allocateVoice(ctx, t, endTime, master, nodes, sources);
}

/**
 * 5. Acoustic Guitar — Warm steel/nylon body pluck with lowpass pluck decay.
 */
export function triggerAcousticGuitar(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  noiseBuffer: AudioBuffer,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.25;
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const bodyEq = ctx.createBiquadFilter();
  bodyEq.type = "peaking";
  bodyEq.frequency.setValueAtTime(230, t);
  bodyEq.Q.setValueAtTime(1.1, t);
  bodyEq.gain.setValueAtTime(3.5, t);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(Math.min(5600, Math.max(1100, opts.freq * 7)), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(480, opts.freq * 2.1), t + decay * 0.72);
  lp.Q.setValueAtTime(1.1, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.32 * vel, t + 0.004);
  env.gain.exponentialRampToValueAtTime(0.11 * vel, t + 0.2);
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay);

  const sawOsc = ctx.createOscillator();
  sawOsc.type = "sawtooth";
  sawOsc.frequency.setValueAtTime(opts.freq, t);
  const sawG = ctx.createGain();
  sawG.gain.setValueAtTime(0.35, t);

  const triOsc = ctx.createOscillator();
  triOsc.type = "triangle";
  triOsc.frequency.setValueAtTime(opts.freq, t);
  const triG = ctx.createGain();
  triG.gain.setValueAtTime(0.65, t);

  const pickSrc = ctx.createBufferSource();
  pickSrc.buffer = noiseBuffer;
  const pickBp = ctx.createBiquadFilter();
  pickBp.type = "bandpass";
  pickBp.frequency.setValueAtTime(2400, t);
  pickBp.Q.setValueAtTime(2.6, t);
  const pickG = ctx.createGain();
  pickG.gain.setValueAtTime(0.14 * vel, t);
  pickG.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);

  sawOsc.connect(sawG).connect(lp);
  triOsc.connect(triG).connect(lp);
  pickSrc.connect(pickBp).connect(pickG).connect(env);
  lp.connect(bodyEq).connect(env).connect(panner).connect(destination);

  sawOsc.start(t);
  sawOsc.stop(endTime);
  triOsc.start(t);
  triOsc.stop(endTime);
  pickSrc.start(t);
  pickSrc.stop(t + 0.022);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [sawOsc, sawG, triOsc, triG, pickSrc, pickBp, pickG, lp, bodyEq, env, panner],
    [sawOsc, triOsc, pickSrc]
  );
}

/**
 * 6. Vibraphone — Velvet mallet bars with subtle 5.6 Hz fan tremolo.
 */
export function triggerVibraphone(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.6;
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const tremGain = ctx.createGain();
  tremGain.gain.setValueAtTime(0.94, t);

  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(5.6, t);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.setValueAtTime(0.06 * vel, t);
  lfo.connect(lfoDepth).connect(tremGain.gain);

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, t);
  master.connect(tremGain).connect(panner).connect(destination);

  const osc1 = ctx.createOscillator();
  const g1 = ctx.createGain();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(opts.freq, t);
  g1.gain.setValueAtTime(0.0001, t);
  g1.gain.linearRampToValueAtTime(0.32 * vel, t + 0.006);
  g1.gain.exponentialRampToValueAtTime(0.0001, t + decay);

  const osc4 = ctx.createOscillator();
  const g4 = ctx.createGain();
  osc4.type = "sine";
  osc4.frequency.setValueAtTime(Math.min(8200, opts.freq * 4), t);
  g4.gain.setValueAtTime(0.0001, t);
  g4.gain.linearRampToValueAtTime(0.08 * vel, t + 0.003);
  g4.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

  osc1.connect(g1).connect(master);
  osc4.connect(g4).connect(master);

  lfo.start(t);
  lfo.stop(endTime);
  osc1.start(t);
  osc1.stop(endTime);
  osc4.start(t);
  osc4.stop(t + 0.25);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    master,
    [lfo, lfoDepth, tremGain, master, osc1, g1, osc4, g4, panner],
    [lfo, osc1, osc4]
  );
}

/**
 * 7. Electric Piano (Rhodes) — Warm 2-op FM bell tine + mellow sine fundamental.
 */
export function triggerElectricPiano(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.4;
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.32 * vel, t + 0.005);
  env.gain.exponentialRampToValueAtTime(0.14 * vel, t + 0.25);
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  env.connect(panner).connect(destination);

  const carrier = ctx.createOscillator();
  carrier.type = "sine";
  carrier.frequency.setValueAtTime(opts.freq, t);

  const bodyMod = ctx.createOscillator();
  bodyMod.type = "sine";
  bodyMod.frequency.setValueAtTime(opts.freq, t);
  const bodyIdx = ctx.createGain();
  bodyIdx.gain.setValueAtTime(opts.freq * (0.45 + vel * 0.45), t);
  bodyIdx.gain.exponentialRampToValueAtTime(Math.max(1, opts.freq * 0.08), t + decay * 0.65);

  const tineMod = ctx.createOscillator();
  tineMod.type = "sine";
  tineMod.frequency.setValueAtTime(Math.min(7200, opts.freq * 7), t);
  const tineIdx = ctx.createGain();
  tineIdx.gain.setValueAtTime(opts.freq * (0.38 * vel), t);
  tineIdx.gain.exponentialRampToValueAtTime(0.5, t + 0.14);

  bodyMod.connect(bodyIdx).connect(carrier.frequency);
  tineMod.connect(tineIdx).connect(carrier.frequency);
  carrier.connect(env);

  carrier.start(t);
  carrier.stop(endTime);
  bodyMod.start(t);
  bodyMod.stop(endTime);
  tineMod.start(t);
  tineMod.stop(t + 0.17);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [carrier, bodyMod, bodyIdx, tineMod, tineIdx, env, panner],
    [carrier, bodyMod, tineMod]
  );
}

/**
 * 8. Chamber Strings — Ensemble detuned bowed sawtooth + warm triangle core.
 */
export function triggerChamberStrings(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const decay = opts.duration ?? 1.1;
  const endTime = t + decay + 0.08;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(1500 + vel * 2100, t);
  lp.Q.setValueAtTime(0.7, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.24 * vel, t + 0.026);
  env.gain.setValueAtTime(0.21 * vel, Math.max(t + 0.04, t + decay * 0.55));
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  lp.connect(env).connect(panner).connect(destination);

  const oscSpecs: Array<{ type: OscillatorType; detune: number; amp: number }> = [
    { type: "sawtooth", detune: -7, amp: 0.42 },
    { type: "sawtooth", detune: 7, amp: 0.42 },
    { type: "triangle", detune: 0, amp: 0.55 },
  ];
  const nodes: AudioNode[] = [lp, env, panner];
  const sources: AudioScheduledSourceNode[] = [];

  for (const s of oscSpecs) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = s.type;
    osc.frequency.setValueAtTime(opts.freq, t);
    osc.detune.setValueAtTime(s.detune, t);
    g.gain.setValueAtTime(s.amp, t);
    osc.connect(g).connect(lp);
    osc.start(t);
    osc.stop(endTime);
    nodes.push(osc, g);
    sources.push(osc);
  }

  voiceManager.allocateVoice(ctx, t, endTime, env, nodes, sources);
}

import type { SampleManager } from "../SampleManager.ts";
import type { VoiceManager } from "../VoiceManager.ts";
import { getPianoZoneBuffer, getPluckedZoneBuffer } from "./physicalModels.ts";
import type { NoteTriggerOptions } from "./types.ts";

/**
 * 1. Felt Piano — Intimate close-mic damped upright with soft wool-felt hammer thud.
 */
export function triggerFeltPiano(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  _sampleManager: SampleManager,
  noiseBuffer: AudioBuffer,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.14, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const octRel = Math.log2(Math.max(45, opts.freq) / 261.626);
  const naturalDecay = Math.max(1.25, Math.min(2.55, 2.05 - octRel * 0.25));
  const decay = Math.max(naturalDecay * 0.72, Math.min(2.6, (opts.duration ?? naturalDecay) * 1.1));
  const endTime = t + decay + 0.06;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  // Heavy felt wool lowpass — warm, silky, intimate
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(760 + Math.pow(vel, 1.2) * 1850, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(460, opts.freq * 2.4), t + Math.min(decay * 0.8, 1.2));
  filter.Q.setValueAtTime(0.55, t);

  const envGain = ctx.createGain();
  envGain.connect(filter).connect(panner).connect(destination);

  const nodes: AudioNode[] = [envGain, filter, panner];
  const sources: AudioScheduledSourceNode[] = [];

  // Close-mic felt hammer & wooden action mechanical thud
  const feltNoise = ctx.createBufferSource();
  feltNoise.buffer = noiseBuffer;
  const feltBp = ctx.createBiquadFilter();
  feltBp.type = "bandpass";
  feltBp.frequency.setValueAtTime(480, t);
  feltBp.Q.setValueAtTime(1.5, t);
  const feltGain = ctx.createGain();
  feltGain.gain.setValueAtTime(0.065 * vel, t);
  feltGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
  feltNoise.connect(feltBp).connect(feltGain).connect(panner);
  feltNoise.start(t);
  feltNoise.stop(t + 0.028);
  nodes.push(feltNoise, feltBp, feltGain);
  sources.push(feltNoise);

  const { buffer, rootFreq } = getPianoZoneBuffer(ctx, opts.freq, "felt");
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.setValueAtTime(opts.freq / rootFreq, t);

  const peakGain = 0.58 * Math.pow(vel, 0.92);
  envGain.gain.setValueAtTime(0.0001, t);
  envGain.gain.linearRampToValueAtTime(peakGain, t + 0.009);
  envGain.gain.setValueAtTime(peakGain * 0.92, Math.max(t + 0.02, t + decay * 0.48));
  envGain.gain.exponentialRampToValueAtTime(0.0001, t + decay);

  src.connect(envGain);
  src.start(t);
  src.stop(endTime);
  nodes.push(src);
  sources.push(src);

  voiceManager.allocateVoice(ctx, t, endTime, envGain, nodes, sources);
}

/**
 * 2. Concert Harp — Extended Karplus-Strong center-plucked concert pedal harp with angelic shimmer.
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
  const decay = Math.max(1.35, Math.min(2.4, (opts.duration ?? 1.9) * 1.1));
  const endTime = t + decay + 0.06;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(8200, 1800 + vel * 5800), t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(850, opts.freq * 3.0), t + decay * 0.78);
  filter.Q.setValueAtTime(0.7, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.56 * vel, t + 0.005);
  env.gain.setValueAtTime(0.50 * vel, Math.max(t + 0.02, t + decay * 0.5));
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  env.connect(filter).connect(panner).connect(destination);

  const { buffer, rootFreq } = getPluckedZoneBuffer(ctx, opts.freq, "harp");
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.setValueAtTime(opts.freq / rootFreq, t);
  src.connect(env);
  src.start(t);
  src.stop(endTime);

  // Soft finger-pad pluck whisper
  const pluck = ctx.createBufferSource();
  pluck.buffer = noiseBuffer;
  const pluckBp = ctx.createBiquadFilter();
  pluckBp.type = "bandpass";
  pluckBp.frequency.setValueAtTime(1450, t);
  pluckBp.Q.setValueAtTime(1.8, t);
  const pluckG = ctx.createGain();
  pluckG.gain.setValueAtTime(0.055 * vel, t);
  pluckG.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);
  pluck.connect(pluckBp).connect(pluckG).connect(panner);
  pluck.start(t);
  pluck.stop(t + 0.022);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [src, pluck, pluckBp, pluckG, env, filter, panner],
    [src, pluck]
  );
}

/**
 * 3. Kalimba — Thumb-piano clamped steel tine modes + hollow cedar resonator box + thumbnail pluck.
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
  const decay = Math.max(0.85, opts.duration ?? 1.25);
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  // Hollow cedar thumb-piano resonator box warmth around 370 Hz
  const boxEq = ctx.createBiquadFilter();
  boxEq.type = "peaking";
  boxEq.frequency.setValueAtTime(370, t);
  boxEq.Q.setValueAtTime(1.5, t);
  boxEq.gain.setValueAtTime(4.2, t);

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, t);
  master.connect(boxEq).connect(panner).connect(destination);

  const nodes: AudioNode[] = [master, boxEq, panner];
  const sources: AudioScheduledSourceNode[] = [];

  // Crisp thumbnail pluck click
  const thumb = ctx.createOscillator();
  const thumbG = ctx.createGain();
  thumb.type = "triangle";
  thumb.frequency.setValueAtTime(Math.min(4200, Math.max(1900, opts.freq * 4.5)), t);
  thumb.frequency.exponentialRampToValueAtTime(850, t + 0.008);
  thumbG.gain.setValueAtTime(0.0001, t);
  thumbG.gain.linearRampToValueAtTime(0.11 * vel, t + 0.0015);
  thumbG.gain.exponentialRampToValueAtTime(0.0001, t + 0.011);
  thumb.connect(thumbG).connect(master);
  thumb.start(t);
  thumb.stop(t + 0.015);
  nodes.push(thumb, thumbG);
  sources.push(thumb);

  // Authentic clamped-free cantilever metal tine partials (1.0, 2.86, 6.24)
  const partials = [
    { mult: 1.0, amp: 0.36 * vel, d: decay },
    { mult: 2.0, amp: 0.06 * vel, d: decay * 0.42 },
    { mult: 2.86, amp: 0.125 * vel, d: 0.13 },
    { mult: 6.24, amp: 0.048 * Math.pow(vel, 1.3), d: 0.045 },
  ];
  for (const p of partials) {
    const f = opts.freq * p.mult;
    if (f > 11000) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, p.amp), t + 0.0025);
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
 * 4. Celesta — Orchestral felt-hammer steel-bar keyboard chime with ethereal bell shimmer.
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
  const decay = Math.max(1.0, opts.duration ?? 1.5);
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, t);
  master.connect(panner).connect(destination);

  const nodes: AudioNode[] = [master, panner];
  const sources: AudioScheduledSourceNode[] = [];

  // Subtle soft-felt mallet strike on steel plate
  const tap = ctx.createOscillator();
  const tapG = ctx.createGain();
  tap.type = "sine";
  tap.frequency.setValueAtTime(Math.min(6000, opts.freq * 3.98), t);
  tapG.gain.setValueAtTime(0.0001, t);
  tapG.gain.linearRampToValueAtTime(0.065 * vel, t + 0.0025);
  tapG.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
  tap.connect(tapG).connect(master);
  tap.start(t);
  tap.stop(t + 0.032);
  nodes.push(tap, tapG);
  sources.push(tap);

  const partials: Array<{ type: OscillatorType; mult: number; detune: number; amp: number; d: number }> = [
    { type: "sine", mult: 1.0, detune: 0, amp: 0.28 * vel, d: decay },
    { type: "sine", mult: 1.0, detune: 1.4, amp: 0.09 * vel, d: decay * 0.92 },
    { type: "sine", mult: 2.0, detune: 0, amp: 0.11 * vel, d: decay * 0.58 },
    { type: "sine", mult: 3.98, detune: 0, amp: 0.055 * vel, d: 0.28 },
    { type: "sine", mult: 6.08, detune: 0, amp: 0.025 * Math.pow(vel, 1.3), d: 0.11 },
  ];
  for (const p of partials) {
    const f = opts.freq * p.mult;
    if (f > 13000) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = p.type;
    osc.frequency.setValueAtTime(f, t);
    if (p.detune) osc.detune.setValueAtTime(p.detune, t);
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
 * 5. Acoustic Guitar — Extended Karplus-Strong plucked acoustic string + spruce body + pick snap.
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
  const decay = Math.max(1.15, Math.min(2.1, (opts.duration ?? 1.55) * 1.1));
  const endTime = t + decay + 0.06;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(Math.min(7600, 1600 + vel * 5600), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(680, opts.freq * 2.8), t + decay * 0.72);
  lp.Q.setValueAtTime(0.85, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.58 * vel, t + 0.0025);
  env.gain.setValueAtTime(0.52 * vel, Math.max(t + 0.02, t + decay * 0.45));
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  env.connect(lp).connect(panner).connect(destination);

  const { buffer, rootFreq } = getPluckedZoneBuffer(ctx, opts.freq, "guitar");
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.setValueAtTime(opts.freq / rootFreq, t);
  src.connect(env);
  src.start(t);
  src.stop(endTime);

  // Subtle finger/pick string contact transient
  const pickSrc = ctx.createBufferSource();
  pickSrc.buffer = noiseBuffer;
  const pickBp = ctx.createBiquadFilter();
  pickBp.type = "bandpass";
  pickBp.frequency.setValueAtTime(2600, t);
  pickBp.Q.setValueAtTime(2.4, t);
  const pickG = ctx.createGain();
  pickG.gain.setValueAtTime(0.075 * vel, t);
  pickG.gain.exponentialRampToValueAtTime(0.0001, t + 0.011);
  pickSrc.connect(pickBp).connect(pickG).connect(panner);
  pickSrc.start(t);
  pickSrc.stop(t + 0.016);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [src, pickSrc, pickBp, pickG, env, lp, panner],
    [src, pickSrc]
  );
}

/**
 * 6. Vibraphone — Velvet yarn-mallet aluminum bars with delayed 5.2 Hz motor-fan tremolo.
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
  const decay = Math.max(1.25, opts.duration ?? 1.85);
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const tremGain = ctx.createGain();
  tremGain.gain.setValueAtTime(0.92, t);

  // Real vibraphone butterfly fans gently swell tremolo depth after initial mallet strike
  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(5.2, t);
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.setValueAtTime(0.01, t);
  lfoDepth.gain.linearRampToValueAtTime(0.095 * vel, t + 0.24);
  lfo.connect(lfoDepth).connect(tremGain.gain);

  const master = ctx.createGain();
  master.gain.setValueAtTime(1, t);
  master.connect(tremGain).connect(panner).connect(destination);

  const nodes: AudioNode[] = [lfo, lfoDepth, tremGain, master, panner];
  const sources: AudioScheduledSourceNode[] = [lfo];

  // Tuned aluminum bar partials (1.0, 3.99, 9.8) + soft yarn mallet attack
  const modes = [
    { mult: 1.0, amp: 0.33 * vel, attack: 0.007, d: decay },
    { mult: 3.99, amp: 0.085 * vel, attack: 0.003, d: 0.24 },
    { mult: 9.8, amp: 0.028 * Math.pow(vel, 1.4), attack: 0.002, d: 0.04 },
  ];
  for (const m of modes) {
    const f = opts.freq * m.mult;
    if (f > 11000) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, m.amp), t + m.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + m.d);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + m.d + 0.025);
    nodes.push(osc, g);
    sources.push(osc);
  }

  lfo.start(t);
  lfo.stop(endTime);

  voiceManager.allocateVoice(ctx, t, endTime, master, nodes, sources);
}

/**
 * 7. Electric Piano (Vintage Fender Rhodes) — Warm FM bark body + glass tine bell + suitcase tremolo.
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
  const decay = Math.max(1.15, opts.duration ?? 1.65);
  const endTime = t + decay + 0.05;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  // Subtle Rhodes suitcase amp tremolo
  const tremGain = ctx.createGain();
  tremGain.gain.setValueAtTime(0.95, t);
  const lfo = ctx.createOscillator();
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(4.2, t);
  const lfoG = ctx.createGain();
  lfoG.gain.setValueAtTime(0.055, t);
  lfo.connect(lfoG).connect(tremGain.gain);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.35 * vel, t + 0.004);
  env.gain.exponentialRampToValueAtTime(0.17 * vel, t + 0.24);
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  env.connect(tremGain).connect(panner).connect(destination);

  const carrier = ctx.createOscillator();
  carrier.type = "sine";
  carrier.frequency.setValueAtTime(opts.freq, t);

  // Velocity-sensitive warm Rhodes "bark" (1x + 2x harmonic modulation)
  const bodyMod = ctx.createOscillator();
  bodyMod.type = "sine";
  bodyMod.frequency.setValueAtTime(opts.freq, t);
  const bodyIdx = ctx.createGain();
  bodyIdx.gain.setValueAtTime(opts.freq * (0.35 + Math.pow(vel, 1.5) * 0.95), t);
  bodyIdx.gain.exponentialRampToValueAtTime(Math.max(1, opts.freq * 0.06), t + decay * 0.55);

  // Iconic sparkling Rhodes metal tine bell (7x / 14x harmonic ping)
  const tineMod = ctx.createOscillator();
  tineMod.type = "sine";
  tineMod.frequency.setValueAtTime(Math.min(7600, opts.freq * 7), t);
  const tineIdx = ctx.createGain();
  tineIdx.gain.setValueAtTime(opts.freq * (0.48 * Math.pow(vel, 1.25)), t);
  tineIdx.gain.exponentialRampToValueAtTime(0.4, t + 0.13);

  bodyMod.connect(bodyIdx).connect(carrier.frequency);
  tineMod.connect(tineIdx).connect(carrier.frequency);
  carrier.connect(env);

  lfo.start(t);
  lfo.stop(endTime);
  carrier.start(t);
  carrier.stop(endTime);
  bodyMod.start(t);
  bodyMod.stop(endTime);
  tineMod.start(t);
  tineMod.stop(t + 0.16);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [lfo, lfoG, tremGain, carrier, bodyMod, bodyIdx, tineMod, tineIdx, env, panner],
    [lfo, carrier, bodyMod, tineMod]
  );
}

/**
 * 8. Chamber Strings — Bowed violin/cello ensemble with wooden body formants & natural vibrato.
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
  const decay = Math.max(0.95, opts.duration ?? 1.35);
  const endTime = t + decay + 0.12;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  // Authentic bowed-string wooden body formants (Helmholtz air ~280Hz, wood body ~530Hz, warm rolloff)
  const bodyWarm = ctx.createBiquadFilter();
  bodyWarm.type = "peaking";
  bodyWarm.frequency.setValueAtTime(280, t);
  bodyWarm.Q.setValueAtTime(1.4, t);
  bodyWarm.gain.setValueAtTime(3.6, t);

  const bridgeBody = ctx.createBiquadFilter();
  bridgeBody.type = "peaking";
  bridgeBody.frequency.setValueAtTime(1250, t);
  bridgeBody.Q.setValueAtTime(1.8, t);
  bridgeBody.gain.setValueAtTime(2.2, t);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(1150 + vel * 1850, t);
  lp.frequency.linearRampToValueAtTime(1650 + vel * 2150, t + 0.09);
  lp.frequency.exponentialRampToValueAtTime(980 + vel * 950, t + decay);
  lp.Q.setValueAtTime(0.65, t);

  // Soft rosin bow swell (58ms rise avoids synth-buzz click while staying tight for marble rhythms)
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.25 * vel, t + 0.058);
  env.gain.setValueAtTime(0.23 * vel, Math.max(t + 0.09, t + decay * 0.6));
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay + 0.06);

  lp.connect(bodyWarm).connect(bridgeBody).connect(env).connect(panner).connect(destination);

  // Delayed expressive violin/cello vibrato (~5.3 Hz, ±9 cents swelling gently after bow onset)
  const vibLfo = ctx.createOscillator();
  vibLfo.type = "sine";
  vibLfo.frequency.setValueAtTime(5.3, t);
  const vibDepth = ctx.createGain();
  vibDepth.gain.setValueAtTime(0.0, t);
  vibDepth.gain.linearRampToValueAtTime(9.5, t + 0.22);
  vibLfo.connect(vibDepth);
  vibLfo.start(t);
  vibLfo.stop(endTime);

  const oscSpecs: Array<{ type: OscillatorType; detune: number; amp: number }> = [
    { type: "sawtooth", detune: -9, amp: 0.32 },
    { type: "sawtooth", detune: 8, amp: 0.32 },
    { type: "sawtooth", detune: 1.5, amp: 0.26 },
    { type: "triangle", detune: -2, amp: 0.42 },
  ];
  const nodes: AudioNode[] = [vibLfo, vibDepth, lp, bodyWarm, bridgeBody, env, panner];
  const sources: AudioScheduledSourceNode[] = [vibLfo];

  for (const s of oscSpecs) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = s.type;
    osc.frequency.setValueAtTime(opts.freq, t);
    osc.detune.setValueAtTime(s.detune, t);
    vibDepth.connect(osc.detune);
    g.gain.setValueAtTime(s.amp, t);
    osc.connect(g).connect(lp);
    osc.start(t);
    osc.stop(endTime);
    nodes.push(osc, g);
    sources.push(osc);
  }

  voiceManager.allocateVoice(ctx, t, endTime, env, nodes, sources);
}

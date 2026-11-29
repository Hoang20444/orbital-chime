import type { VoiceManager } from "../VoiceManager.ts";
import type { NoteTriggerOptions } from "./types.ts";

/**
 * 1. Floating Kyoto — Koto-inspired silk string pluck.
 * Fast bright pick transient + gentle downward pitch settle + resonant woody bandpass.
 */
export function triggerKotoPluck(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  noiseBuffer: AudioBuffer,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const dur = opts.duration ?? 0.58;
  const endTime = t + dur + 0.14;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(5200, opts.freq * 7.5), t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(420, opts.freq * 1.9), t + dur * 0.8);
  filter.Q.setValueAtTime(2.6, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.24 * vel, t + 0.004);
  env.gain.exponentialRampToValueAtTime(0.08 * vel, t + 0.14);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);

  const bodyOsc = ctx.createOscillator();
  bodyOsc.type = "triangle";
  bodyOsc.frequency.setValueAtTime(opts.freq * 1.018, t);
  bodyOsc.frequency.exponentialRampToValueAtTime(opts.freq, t + 0.045);

  const harmonicOsc = ctx.createOscillator();
  harmonicOsc.type = "sawtooth";
  harmonicOsc.frequency.setValueAtTime(opts.freq * 2, t);
  const harmGain = ctx.createGain();
  harmGain.gain.setValueAtTime(0.26, t);
  harmGain.gain.exponentialRampToValueAtTime(0.015, t + 0.16);

  // Brief silk-pick transient
  const pick = ctx.createBufferSource();
  pick.buffer = noiseBuffer;
  const pickFilter = ctx.createBiquadFilter();
  pickFilter.type = "bandpass";
  pickFilter.frequency.setValueAtTime(Math.min(4800, opts.freq * 4.2), t);
  pickFilter.Q.setValueAtTime(3.2, t);
  const pickGain = ctx.createGain();
  pickGain.gain.setValueAtTime(0.16 * vel, t);
  pickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

  bodyOsc.connect(filter);
  harmonicOsc.connect(harmGain).connect(filter);
  pick.connect(pickFilter).connect(pickGain).connect(env);
  filter.connect(env).connect(panner).connect(destination);

  bodyOsc.start(t);
  bodyOsc.stop(endTime);
  harmonicOsc.start(t);
  harmonicOsc.stop(t + 0.24);
  pick.start(t);
  pick.stop(t + 0.03);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [bodyOsc, harmonicOsc, harmGain, pick, pickFilter, pickGain, filter, env, panner],
    [bodyOsc, harmonicOsc, pick]
  );
}

/**
 * 2. Floating Kyoto — Glass Fūrin wind-chime shimmer.
 * Pure crystalline partials with glassy inharmonic overtone.
 */
export function triggerWindChime(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.12, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const dur = opts.duration ?? 0.68;
  const endTime = t + dur + 0.08;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.14 * vel, t + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  const p1 = ctx.createOscillator();
  const p2 = ctx.createOscillator();
  const g2 = ctx.createGain();

  p1.type = "sine";
  p1.frequency.setValueAtTime(Math.min(3800, opts.freq), t);
  p2.type = "sine";
  p2.frequency.setValueAtTime(Math.min(5400, opts.freq * 2.71), t);
  g2.gain.setValueAtTime(0.32, t);
  g2.gain.exponentialRampToValueAtTime(0.01, t + dur * 0.45);

  p1.connect(env);
  p2.connect(g2).connect(env);
  env.connect(panner).connect(destination);

  p1.start(t);
  p1.stop(endTime);
  p2.start(t);
  p2.stop(t + dur * 0.55);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [p1, p2, g2, env, panner],
    [p1, p2]
  );
}

/**
 * 3. Clockwork Garden — Mechanical escapement click + tubular brass bell.
 */
export function triggerClockworkBell(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  noiseBuffer: AudioBuffer,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const dur = opts.duration ?? 0.48;
  const endTime = t + dur + 0.1;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, t);
  master.gain.linearRampToValueAtTime(0.22 * vel, t + 0.003);
  master.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);

  // Sharp metallic escapement tick
  const tickSrc = ctx.createBufferSource();
  tickSrc.buffer = noiseBuffer;
  const tickBp = ctx.createBiquadFilter();
  tickBp.type = "bandpass";
  tickBp.frequency.setValueAtTime(3400, t);
  tickBp.Q.setValueAtTime(7.5, t);
  const tickGain = ctx.createGain();
  tickGain.gain.setValueAtTime(0.34 * vel, t);
  tickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);

  // Bell partials (1.0, 2.756)
  const bell1 = ctx.createOscillator();
  const bell2 = ctx.createOscillator();
  const bell2G = ctx.createGain();
  bell1.type = "sine";
  bell1.frequency.setValueAtTime(opts.freq, t);
  bell2.type = "triangle";
  bell2.frequency.setValueAtTime(Math.min(4800, opts.freq * 2.756), t);
  bell2G.gain.setValueAtTime(0.28, t);
  bell2G.gain.exponentialRampToValueAtTime(0.008, t + dur * 0.4);

  tickSrc.connect(tickBp).connect(tickGain).connect(panner);
  bell1.connect(master);
  bell2.connect(bell2G).connect(master);
  master.connect(panner).connect(destination);

  tickSrc.start(t);
  tickSrc.stop(t + 0.022);
  bell1.start(t);
  bell1.stop(endTime);
  bell2.start(t);
  bell2.stop(t + dur * 0.48);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    master,
    [tickSrc, tickBp, tickGain, bell1, bell2, bell2G, master, panner],
    [tickSrc, bell1, bell2]
  );
}

/**
 * 4. Kaleidoscope — Experimental 2-op FM prismatic glass shimmer.
 */
export function triggerKaleidoFM(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.12, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const dur = opts.duration ?? 0.42;
  const endTime = t + dur + 0.1;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const env = ctx.createGain();

  carrier.type = "sine";
  carrier.frequency.setValueAtTime(opts.freq, t);

  // Metallic-prismatic 1.414 FM ratio with decaying index
  mod.type = "sine";
  mod.frequency.setValueAtTime(Math.min(4500, opts.freq * 1.414), t);
  modGain.gain.setValueAtTime(opts.freq * (0.85 + vel * 0.65), t);
  modGain.gain.exponentialRampToValueAtTime(Math.max(6, opts.freq * 0.06), t + dur * 0.72);

  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.18 * vel, t + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);

  mod.connect(modGain).connect(carrier.frequency);
  carrier.connect(env).connect(panner).connect(destination);

  mod.start(t);
  mod.stop(endTime);
  carrier.start(t);
  carrier.stop(endTime);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [carrier, mod, modGain, env, panner],
    [carrier, mod]
  );
}

/**
 * 5. Last Orbit — Atmospheric space-station ambient swell + soft telemetry harmonic.
 */
export function triggerOrbitalPad(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.12, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const dur = opts.duration ?? 0.95;
  const endTime = t + dur + 0.25;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(520, t);
  filter.frequency.linearRampToValueAtTime(1450 + vel * 900, t + 0.22);
  filter.frequency.exponentialRampToValueAtTime(420, t + dur + 0.16);
  filter.Q.setValueAtTime(1.4, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.16 * vel, t + 0.11);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.18);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = "triangle";
  osc2.type = "sine";
  osc1.frequency.setValueAtTime(opts.freq, t);
  osc2.frequency.setValueAtTime(opts.freq * 1.5, t);
  osc1.detune.setValueAtTime(-7, t);
  osc2.detune.setValueAtTime(6, t);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.42, t);

  osc1.connect(filter);
  osc2.connect(g2).connect(filter);
  filter.connect(env).connect(panner).connect(destination);

  osc1.start(t);
  osc1.stop(endTime);
  osc2.start(t);
  osc2.stop(endTime);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [osc1, osc2, g2, filter, env, panner],
    [osc1, osc2]
  );
}

/**
 * 6. Candy Dimension — Playful glockenspiel / toy-mallet pop.
 */
export function triggerToyMallet(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.15, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const dur = opts.duration ?? 0.26;
  const endTime = t + dur + 0.06;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(0.2 * vel, t + 0.0025);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  const fund = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const overG = ctx.createGain();

  fund.type = "sine";
  // Playful micro pitch-bounce at attack
  fund.frequency.setValueAtTime(opts.freq * 1.04, t);
  fund.frequency.exponentialRampToValueAtTime(opts.freq, t + 0.018);

  overtone.type = "triangle";
  overtone.frequency.setValueAtTime(Math.min(5400, opts.freq * 3.0), t);
  overG.gain.setValueAtTime(0.24, t);
  overG.gain.exponentialRampToValueAtTime(0.004, t + 0.045);

  fund.connect(env);
  overtone.connect(overG).connect(env);
  env.connect(panner).connect(destination);

  fund.start(t);
  fund.stop(endTime);
  overtone.start(t);
  overtone.stop(t + 0.065);

  voiceManager.allocateVoice(
    ctx,
    t,
    endTime,
    env,
    [fund, overtone, overG, env, panner],
    [fund, overtone]
  );
}

import type { MaterialType } from "../../engine/types.ts";
import type { VoiceManager } from "../VoiceManager.ts";
import type { NoteTriggerOptions } from "./types.ts";

export function triggerAcousticBar(
  ctx: AudioContext,
  destination: AudioNode,
  voiceManager: VoiceManager,
  noiseBuffer: AudioBuffer,
  material: MaterialType,
  opts: NoteTriggerOptions
): void {
  const t = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
  const vel = Math.max(0.18, Math.min(1, opts.velocity));
  const pan = Math.max(-0.85, Math.min(0.85, opts.pan ?? 0));
  const microDetune = (Math.random() - 0.5) * 6; // ±3 cents
  const durScale = 0.95 + Math.random() * 0.1;

  const panner = ctx.createStereoPanner();
  panner.pan.setValueAtTime(pan, t);

  const masterVoiceGain = ctx.createGain();
  masterVoiceGain.gain.setValueAtTime(1, t);
  masterVoiceGain.connect(panner).connect(destination);

  const nodes: AudioNode[] = [masterVoiceGain, panner];
  const sources: AudioScheduledSourceNode[] = [];
  let endTime = t + 0.7;

  if (material === "marimba") {
    const decay = Math.max(0.55, (opts.duration ?? 0.78)) * durScale;
    endTime = t + decay + 0.04;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(opts.freq, t);
    osc1.detune.setValueAtTime(microDetune, t);
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.linearRampToValueAtTime(0.36 * vel, t + 0.0045);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc1.connect(g1).connect(masterVoiceGain);

    // Classic rosewood/maple marimba 4th harmonic bar overtone (double octave)
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(Math.min(11000, opts.freq * 3.99), t);
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(0.115 * vel * vel, t + 0.002);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc2.connect(g2).connect(masterVoiceGain);

    // Soft yarn-mallet wooden knock
    const mallet = ctx.createBufferSource();
    mallet.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1150 + vel * 550, t);
    bp.Q.setValueAtTime(2.6, t);
    const gm = ctx.createGain();
    gm.gain.setValueAtTime(0.0001, t);
    gm.gain.linearRampToValueAtTime(0.11 * vel, t + 0.0018);
    gm.gain.exponentialRampToValueAtTime(0.0001, t + 0.017);
    mallet.connect(bp).connect(gm).connect(masterVoiceGain);

    osc1.start(t);
    osc1.stop(endTime);
    osc2.start(t);
    osc2.stop(t + 0.068);
    mallet.start(t);
    mallet.stop(t + 0.025);

    nodes.push(osc1, g1, osc2, g2, mallet, bp, gm);
    sources.push(osc1, osc2, mallet);
  } else if (material === "brass") {
    const baseDecay = Math.max(1.25, (opts.duration ?? 2.05)) * durScale;
    endTime = t + baseDecay + 0.04;

    // Sculpted bronze/brass singing bell modes (subtle hum + prime + nominal + golden tierce)
    const partials = [
      { ratio: 0.5, amp: 0.065 * vel, decay: baseDecay * 0.85 },
      { ratio: 1.0, amp: 0.25 * vel, decay: baseDecay },
      { ratio: 2.0, amp: 0.095 * vel, decay: baseDecay * 0.62 },
      { ratio: 2.756, amp: 0.115 * Math.pow(vel, 1.3), decay: baseDecay * 0.48 },
      { ratio: 5.404, amp: 0.045 * Math.pow(vel, 1.6), decay: baseDecay * 0.22 },
    ];

    partials.forEach((p, idx) => {
      const f = opts.freq * p.ratio;
      if (f > 12500) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      osc.detune.setValueAtTime(microDetune + idx * 1.4, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, p.amp), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
      osc.connect(g).connect(masterVoiceGain);
      osc.start(t);
      osc.stop(t + p.decay + 0.025);
      nodes.push(osc, g);
      sources.push(osc);
    });

    // Crisp metal striker ping
    const strike = ctx.createBufferSource();
    strike.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(3200, t);
    bp.Q.setValueAtTime(4.2, t);
    const gs = ctx.createGain();
    gs.gain.setValueAtTime(0.08 * vel, t);
    gs.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
    strike.connect(bp).connect(gs).connect(masterVoiceGain);
    strike.start(t);
    strike.stop(t + 0.018);
    nodes.push(strike, bp, gs);
    sources.push(strike);
  } else if (material === "ceramic") {
    const baseDecay = Math.max(1.0, (opts.duration ?? 1.55)) * durScale;
    endTime = t + baseDecay + 0.04;

    // Glazed porcelain / stoneware singing chime modes + delicate beating pair
    const partials = [
      { freq: opts.freq, amp: 0.25 * vel, decay: baseDecay },
      { freq: opts.freq + 1.15, amp: 0.08 * vel, decay: baseDecay * 0.92 },
      { freq: opts.freq * 2.34, amp: 0.09 * vel, decay: baseDecay * 0.44 },
      { freq: opts.freq * 3.88, amp: 0.045 * Math.pow(vel, 1.3), decay: baseDecay * 0.24 },
    ];

    partials.forEach((p) => {
      if (p.freq > 13000) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(p.freq, t);
      osc.detune.setValueAtTime(microDetune, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, p.amp), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
      osc.connect(g).connect(masterVoiceGain);
      osc.start(t);
      osc.stop(t + p.decay + 0.025);
      nodes.push(osc, g);
      sources.push(osc);
    });

    // Porcelain rim contact ping
    const ping = ctx.createBufferSource();
    ping.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(3800, t);
    bp.Q.setValueAtTime(5.5, t);
    const gp = ctx.createGain();
    gp.gain.setValueAtTime(0.085 * vel, t);
    gp.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);
    ping.connect(bp).connect(gp).connect(masterVoiceGain);
    ping.start(t);
    ping.stop(t + 0.015);
    nodes.push(ping, bp, gp);
    sources.push(ping);
  } else {
    // Felt Bass: warm triangle + subtle 2nd harmonic warmth for laptop speaker translation
    const decay = (opts.duration ?? 0.88) * durScale;
    endTime = t + decay + 0.03;

    const osc = ctx.createOscillator();
    const oscHarm = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const gHarm = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(opts.freq * 1.15, t);
    osc.frequency.exponentialRampToValueAtTime(opts.freq, t + 0.026);
    osc.detune.setValueAtTime(microDetune, t);

    oscHarm.type = "sine";
    oscHarm.frequency.setValueAtTime(opts.freq * 2, t);
    gHarm.gain.setValueAtTime(0.14 * vel, t);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(440 + vel * 460, t);
    filter.Q.setValueAtTime(1.1, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.40 * vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);

    osc.connect(filter);
    oscHarm.connect(gHarm).connect(filter);
    filter.connect(g).connect(masterVoiceGain);

    osc.start(t);
    osc.stop(endTime);
    oscHarm.start(t);
    oscHarm.stop(endTime);

    nodes.push(osc, oscHarm, gHarm, filter, g);
    sources.push(osc, oscHarm);
  }

  voiceManager.allocateVoice(ctx, t, endTime, masterVoiceGain, nodes, sources);
}

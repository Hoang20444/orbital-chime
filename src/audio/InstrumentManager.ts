import type { ScaleId } from "../engine/types.ts";
import { STAGE_W } from "../theme/tokens.ts";
import { AudioContextManager } from "./AudioContextManager.ts";
import { StereoDelayBus } from "./effects/delay.ts";
import { MasterProcessor } from "./effects/dynamics.ts";
import { StudioReverbBus } from "./effects/reverb.ts";
import { triggerAcousticBar } from "./instruments/acousticBars.ts";
import { triggerDrumHit } from "./instruments/drums.ts";
import {
  triggerAcousticGuitar,
  triggerCelesta,
  triggerChamberStrings,
  triggerConcertHarp,
  triggerElectricPiano,
  triggerFeltPiano,
  triggerKalimba,
  triggerVibraphone,
} from "./instruments/expressiveVoices.ts";
import { triggerAcousticPiano, triggerMusicBox } from "./instruments/piano.ts";
import { triggerSubBass, triggerSynthLead } from "./instruments/synthVoices.ts";
import {
  triggerClockworkBell,
  triggerKaleidoFM,
  triggerKotoPluck,
  triggerOrbitalPad,
  triggerToyMallet,
  triggerWindChime,
} from "./instruments/worldVoices.ts";
import type {
  DrumId,
  DrumTriggerOptions,
  MelodicInstrumentId,
  NoteTriggerOptions,
} from "./instruments/types.ts";
import type { WorldVoiceId } from "../theme/worldMechanics.ts";
import type {
  LoadedOriginalAudio,
  OriginalAudioMode,
} from "../music/originalAudioStore.ts";
import { SampleManager } from "./SampleManager.ts";
import { midiToFreq, SCALES } from "./scales.ts";
import { StudioSampleBank, type VoiceLoadStatus } from "./StudioSampleBank.ts";
import { TrackMixer, type TrackId } from "./TrackMixer.ts";
import { VoiceManager } from "./VoiceManager.ts";

export interface AudioStats {
  activeVoices: number;
  maxVoices: number;
  stolenVoices: number;
  loadedSamples: number;
  totalSamples: number;
  reverbEnabled: boolean;
  delayEnabled: boolean;
  reverbAmount: number;
  delayAmount: number;
  lowCpuMode: boolean;
}

export class InstrumentManager {
  public readonly contextManager = new AudioContextManager();
  public readonly voiceManager = new VoiceManager();
  public readonly sampleManager = new SampleManager();
  public readonly studioBank = new StudioSampleBank();

  private initializedForCtx: AudioContext | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: StudioReverbBus | null = null;
  private delayBus: StereoDelayBus | null = null;
  private masterProcessor: MasterProcessor | null = null;
  private recordingDest: MediaStreamAudioDestinationNode | null = null;
  private analyser: AnalyserNode | null = null;
  private mixer: TrackMixer | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private bpm = 104;
  private reverbEnabled = true;
  private delayEnabled = true;
  private reverbAmount = 1.0;
  private delayAmount = 0.9;
  private lowCpuMode = false;
  private samplesPreloaded = false;

  // Original audio backing track state (routed directly into masterProcessor.input)
  private backingTrack: LoadedOriginalAudio | null = null;
  private backingSource: AudioBufferSourceNode | null = null;
  private backingGain: GainNode | null = null;
  private backingAnchorCtxTime = 0;
  private backingAnchorTrackSec = 0;
  private backingPlaybackRate = 1;

  public unlock(): AudioContext | null {
    const ctx = this.contextManager.unlock();
    if (!ctx) return null;
    this.ensureGraph(ctx);

    if (!this.samplesPreloaded && typeof fetch !== "undefined") {
      this.samplesPreloaded = true;
      void this.sampleManager.preloadGroup(ctx, "percussion");
      void this.preloadVoice("piano");
    }
    return ctx;
  }

  public initWithContext(ctx: AudioContext): void {
    this.contextManager.setCustomContext(ctx);
    this.ensureGraph(ctx);
  }

  private ensureGraph(ctx: AudioContext): void {
    if (this.initializedForCtx === ctx) return;
    this.initializedForCtx = ctx;

    const master = new MasterProcessor(ctx, ctx.destination);
    master.setMuted(this.muted, ctx.currentTime);

    const dry = ctx.createGain();
    dry.gain.value = 0.85;
    dry.connect(master.input);

    const reverb = new StudioReverbBus(ctx, master.input);
    reverb.setAmount(this.reverbAmount, ctx.currentTime);
    reverb.setEnabled(this.reverbEnabled, ctx.currentTime);

    const delay = new StereoDelayBus(ctx, master.input);
    delay.setBpm(this.bpm, ctx.currentTime);
    delay.setAmount(this.delayAmount, ctx.currentTime);
    delay.setEnabled(this.delayEnabled, ctx.currentTime);

    const mixer = new TrackMixer(ctx, dry, reverb.input, delay.input);

    const sampleRate = ctx.sampleRate || 44100;
    const noiseLen = Math.max(1, Math.floor(sampleRate * 0.12));
    const nb = ctx.createBuffer(1, noiseLen, sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nd[i] = Math.random() * 2 - 1;
    }

    let analyser: AnalyserNode | null = null;
    if (typeof ctx.createAnalyser === "function") {
      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      analyser.minDecibels = -86;
      analyser.maxDecibels = -16;
      master.outputNode.connect(analyser);
    }

    this.masterProcessor = master;
    this.analyser = analyser;
    this.dryBus = dry;
    this.reverbBus = reverb;
    this.delayBus = delay;
    this.mixer = mixer;
    this.noiseBuffer = nb;
  }

  public getCurrentTime(): number {
    return this.contextManager.getCurrentTime();
  }

  public getRecordingAudioStream(): MediaStream | null {
    const ctx = this.unlock();
    if (!ctx || !this.masterProcessor) return null;
    if (!this.recordingDest && typeof ctx.createMediaStreamDestination === "function") {
      this.recordingDest = ctx.createMediaStreamDestination();
      this.masterProcessor.outputNode.connect(this.recordingDest);
    }
    return this.recordingDest ? this.recordingDest.stream : null;
  }

  public getFrequencyBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 256;
  }

  public getSampleRate(): number {
    return this.contextManager.getContext()?.sampleRate ?? 44100;
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.contextManager.getContext();
    if (ctx && this.masterProcessor) {
      this.masterProcessor.setMuted(muted, ctx.currentTime);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setBpm(bpm: number): void {
    this.bpm = bpm;
    const ctx = this.contextManager.getContext();
    if (ctx && this.delayBus) {
      this.delayBus.setBpm(bpm, ctx.currentTime);
    }
  }

  public setReverbEnabled(enabled: boolean): void {
    this.reverbEnabled = enabled;
    const ctx = this.contextManager.getContext();
    if (ctx && this.reverbBus) {
      this.reverbBus.setEnabled(enabled, ctx.currentTime);
    }
  }

  public setReverbAmount(amount: number): void {
    const clamped = Math.max(0, Math.min(1.5, amount));
    this.reverbAmount = clamped;
    this.reverbEnabled = clamped > 0.01;
    const ctx = this.contextManager.getContext();
    if (ctx && this.reverbBus) {
      this.reverbBus.setAmount(clamped, ctx.currentTime);
    }
  }

  public getReverbAmount(): number {
    return this.reverbEnabled ? this.reverbAmount : 0;
  }

  public setDelayEnabled(enabled: boolean): void {
    this.delayEnabled = enabled;
    const ctx = this.contextManager.getContext();
    if (ctx && this.delayBus) {
      this.delayBus.setEnabled(enabled, ctx.currentTime);
    }
  }

  public setDelayAmount(amount: number): void {
    const clamped = Math.max(0, Math.min(1.5, amount));
    this.delayAmount = clamped;
    this.delayEnabled = clamped > 0.01;
    const ctx = this.contextManager.getContext();
    if (ctx && this.delayBus) {
      this.delayBus.setAmount(clamped, ctx.currentTime);
    }
  }

  public getDelayAmount(): number {
    return this.delayEnabled ? this.delayAmount : 0;
  }

  public setLowCpuMode(enabled: boolean): void {
    this.lowCpuMode = enabled;
    this.voiceManager.setMaxVoices(enabled ? 14 : 28);
    if (enabled) {
      this.setDelayEnabled(false);
    }
  }

  public getMixer(): TrackMixer | null {
    return this.mixer;
  }

  public getStats(): AudioStats {
    const ctx = this.contextManager.getContext();
    if (ctx) {
      this.voiceManager.pruneExpired(ctx.currentTime);
    }
    return {
      activeVoices: this.voiceManager.getActiveCount(),
      maxVoices: this.voiceManager.getMaxVoices(),
      stolenVoices: this.voiceManager.getTotalStolen(),
      loadedSamples: this.sampleManager.getLoadedCount(),
      totalSamples: this.sampleManager.getTotalCount(),
      reverbEnabled: this.reverbEnabled,
      delayEnabled: this.delayEnabled,
      reverbAmount: this.getReverbAmount(),
      delayAmount: this.getDelayAmount(),
      lowCpuMode: this.lowCpuMode,
    };
  }

  public worldXToPan(worldX: number): number {
    return Math.max(-0.75, Math.min(0.75, ((worldX / STAGE_W) * 2 - 1) * 0.75));
  }

  public preloadVoice(instrument: MelodicInstrumentId): Promise<boolean> {
    const ctx = this.contextManager.getContext();
    if (!ctx || !this.mixer) return Promise.resolve(false);
    const dest = this.mixer.getTrackInput(instrument);
    return this.studioBank.ensureLoaded(ctx, instrument, dest);
  }

  public preloadVoices(instruments: Iterable<MelodicInstrumentId>): void {
    for (const inst of instruments) {
      void this.preloadVoice(inst);
    }
  }

  public getVoiceStatus(instrument: MelodicInstrumentId): VoiceLoadStatus {
    return this.studioBank.getStatus(instrument);
  }

  public subscribeVoiceStatus(listener: () => void): () => void {
    return this.studioBank.subscribe(listener);
  }

  public playNote(
    instrument: MelodicInstrumentId,
    opts: NoteTriggerOptions
  ): void {
    const ctx = this.contextManager.getContext();
    if (!ctx || !this.mixer || !this.noiseBuffer || this.muted) return;

    const trackId: TrackId = instrument;
    const dest = this.mixer.getTrackInput(trackId);

    // Prefer studio-recorded acoustic multi-samples when loaded; seamlessly
    // fall back to zero-latency offline DSP while downloading or when offline.
    if (this.studioBank.tryPlayNote(ctx, instrument, dest, opts)) {
      return;
    }

    if (
      instrument === "marimba" ||
      instrument === "brass" ||
      instrument === "ceramic" ||
      instrument === "bass"
    ) {
      triggerAcousticBar(
        ctx,
        dest,
        this.voiceManager,
        this.noiseBuffer,
        instrument,
        opts
      );
    } else if (instrument === "piano") {
      triggerAcousticPiano(
        ctx,
        dest,
        this.voiceManager,
        this.sampleManager,
        opts
      );
    } else if (instrument === "feltPiano") {
      triggerFeltPiano(
        ctx,
        dest,
        this.voiceManager,
        this.sampleManager,
        this.noiseBuffer,
        opts
      );
    } else if (instrument === "harp") {
      triggerConcertHarp(
        ctx,
        dest,
        this.voiceManager,
        this.noiseBuffer,
        opts
      );
    } else if (instrument === "kalimba") {
      triggerKalimba(ctx, dest, this.voiceManager, opts);
    } else if (instrument === "celesta") {
      triggerCelesta(ctx, dest, this.voiceManager, opts);
    } else if (instrument === "guitar") {
      triggerAcousticGuitar(
        ctx,
        dest,
        this.voiceManager,
        this.noiseBuffer,
        opts
      );
    } else if (instrument === "vibraphone") {
      triggerVibraphone(ctx, dest, this.voiceManager, opts);
    } else if (instrument === "electricPiano") {
      triggerElectricPiano(ctx, dest, this.voiceManager, opts);
    } else if (instrument === "strings") {
      triggerChamberStrings(ctx, dest, this.voiceManager, opts);
    } else if (instrument === "koto") {
      triggerKotoPluck(
        ctx,
        dest,
        this.voiceManager,
        this.noiseBuffer,
        opts
      );
    } else if (instrument === "musicBox") {
      triggerMusicBox(ctx, dest, this.voiceManager, opts);
    } else if (instrument === "synthLead") {
      triggerSynthLead(ctx, dest, this.voiceManager, opts);
    } else if (instrument === "subBass") {
      triggerSubBass(ctx, dest, this.voiceManager, opts);
    }
  }

  public playWorldVoice(voice: WorldVoiceId, opts: NoteTriggerOptions): void {
    const ctx = this.contextManager.getContext();
    if (!ctx || !this.mixer || !this.noiseBuffer || this.muted) return;

    switch (voice) {
      case "kotoPluck":
        triggerKotoPluck(
          ctx,
          this.mixer.getTrackInput("marimba"),
          this.voiceManager,
          this.noiseBuffer,
          opts
        );
        return;
      case "windChime":
        triggerWindChime(
          ctx,
          this.mixer.getTrackInput("ceramic"),
          this.voiceManager,
          opts
        );
        return;
      case "clockworkBell":
        triggerClockworkBell(
          ctx,
          this.mixer.getTrackInput("brass"),
          this.voiceManager,
          this.noiseBuffer,
          opts
        );
        return;
      case "kaleidoFM":
        triggerKaleidoFM(
          ctx,
          this.mixer.getTrackInput("synthLead"),
          this.voiceManager,
          opts
        );
        return;
      case "orbitalPad":
        triggerOrbitalPad(
          ctx,
          this.mixer.getTrackInput("synthLead"),
          this.voiceManager,
          opts
        );
        return;
      case "toyMallet":
        triggerToyMallet(
          ctx,
          this.mixer.getTrackInput("musicBox"),
          this.voiceManager,
          opts
        );
        return;
      default:
        this.playNote(voice, opts);
    }
  }

  public playDrum(drum: DrumId, opts: DrumTriggerOptions): void {
    const ctx = this.contextManager.getContext();
    if (!ctx || !this.mixer || !this.noiseBuffer || this.muted) return;

    const dest = this.mixer.getTrackInput("drums");
    triggerDrumHit(
      ctx,
      dest,
      this.voiceManager,
      this.sampleManager,
      this.noiseBuffer,
      drum,
      opts
    );
  }

  public playBumper(worldX: number, speed: number, when?: number): void {
    const ctx = this.contextManager.getContext();
    if (!ctx || !this.mixer || this.muted) return;
    const t = Math.max(ctx.currentTime, when ?? ctx.currentTime);
    const vel = Math.max(0.28, Math.min(1, speed / 550));

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(this.worldXToPan(worldX), t);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(265, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(172, t + 0.16);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.28 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    const endTime = t + 0.2;
    osc.connect(g).connect(panner).connect(this.mixer.getTrackInput("ui"));
    osc.start(t);
    osc.stop(endTime);

    this.voiceManager.allocateVoice(
      ctx,
      t,
      endTime,
      g,
      [osc, g, panner],
      [osc]
    );
  }

  public playSplitter(worldX: number, when?: number): void {
    const ctx = this.contextManager.getContext();
    if (!ctx || !this.mixer || this.muted) return;
    const t = Math.max(ctx.currentTime, when ?? ctx.currentTime);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(this.worldXToPan(worldX), t);

    const masterG = ctx.createGain();
    masterG.gain.setValueAtTime(1, t);
    masterG.connect(panner).connect(this.mixer.getTrackInput("ceramic"));

    const nodes: AudioNode[] = [masterG, panner];
    const sources: AudioScheduledSourceNode[] = [];

    [1046.5, 1567.98].forEach((freq, idx) => {
      const s = t + idx * 0.02;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, s);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.linearRampToValueAtTime(0.075, s + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.35);
      osc.connect(g).connect(masterG);
      osc.start(s);
      osc.stop(s + 0.38);
      nodes.push(osc, g);
      sources.push(osc);
    });

    this.voiceManager.allocateVoice(ctx, t, t + 0.42, masterG, nodes, sources);
  }

  public playRingCharge(
    worldX: number,
    ringIndex: number,
    scaleId: ScaleId,
    when?: number
  ): void {
    const scale = SCALES[scaleId] ?? SCALES.c_pentatonic;
    const midi = scale[(ringIndex * 2 + 4) % scale.length];
    this.playNote("musicBox", {
      freq: midiToFreq(midi),
      velocity: 0.65,
      when,
      duration: 0.85,
      pan: this.worldXToPan(worldX),
    });
  }

  public playWinArpeggio(scaleId: ScaleId): void {
    const ctx = this.contextManager.getContext();
    if (!ctx || this.muted) return;
    const scale = SCALES[scaleId] ?? SCALES.c_pentatonic;
    const indices = [0, 2, 4, 6, 9];
    const t0 = ctx.currentTime;
    indices.forEach((deg, idx) => {
      this.playNote("piano", {
        freq: midiToFreq(scale[deg % scale.length]),
        velocity: 0.55 + idx * 0.05,
        when: t0 + idx * 0.085,
        duration: 1.35,
        pan: (idx - 2) * 0.18,
      });
    });
  }

  public playUiTick(): void {
    const ctx = this.contextManager.getContext();
    if (!ctx || !this.dryBus || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.018);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
    osc.connect(g).connect(this.dryBus);
    osc.start(t);
    osc.stop(t + 0.025);

    this.voiceManager.allocateVoice(ctx, t, t + 0.025, g, [osc, g], [osc]);
  }

  public setBackingTrack(track: LoadedOriginalAudio | null): void {
    const sameTrack =
      track !== null &&
      this.backingTrack !== null &&
      track.songId === this.backingTrack.songId &&
      track.buffer === this.backingTrack.buffer &&
      Math.abs(track.startOffsetSec - this.backingTrack.startOffsetSec) < 0.005 &&
      Math.abs(track.durationSec - this.backingTrack.durationSec) < 0.005;

    if (!sameTrack) {
      this.stopBackingTrack();
    }
    this.backingTrack = track ? { ...track } : null;
    if (!this.backingTrack || this.backingTrack.mode === "synth_only") {
      this.stopBackingTrack();
    } else if (this.backingGain) {
      const ctx = this.contextManager.getContext();
      if (ctx) {
        const target = this.backingTrack.mode === "original_only" ? 0.94 : 0.88;
        this.backingGain.gain.setTargetAtTime(target, ctx.currentTime, 0.02);
      }
    }
  }

  public getBackingTrack(): LoadedOriginalAudio | null {
    return this.backingTrack;
  }

  public setBackingTrackMode(mode: OriginalAudioMode): void {
    if (!this.backingTrack) return;
    this.backingTrack = { ...this.backingTrack, mode };
    if (mode === "synth_only") {
      this.stopBackingTrack();
    } else if (this.backingGain) {
      const ctx = this.contextManager.getContext();
      if (ctx) {
        const target = mode === "original_only" ? 0.94 : 0.88;
        this.backingGain.gain.setTargetAtTime(target, ctx.currentTime, 0.02);
      }
    }
  }

  public stopBackingTrack(): void {
    const src = this.backingSource;
    const gain = this.backingGain;
    this.backingSource = null;
    this.backingGain = null;
    if (src) {
      src.onended = null;
      try {
        src.stop();
      } catch {
        // Ignore already-stopped source
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    if (gain) {
      try {
        gain.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
  }

  /**
   * Synchronizes the original audio backing track with the 120Hz marble physics timeline.
   * Schedules beat-0 entry right after the marble lead-in drop and guards against tab-switch drift.
   */
  public syncBackingTrack(params: {
    isPlaying: boolean;
    songElapsedSec: number;
    leadInSec: number;
    simSpeed: number;
    forceRestart?: boolean;
  }): void {
    const track = this.backingTrack;
    if (!track || track.mode === "synth_only" || !params.isPlaying) {
      if (this.backingSource) {
        this.stopBackingTrack();
      }
      return;
    }

    const ctx = this.contextManager.getContext();
    if (!ctx || ctx.state !== "running" || !this.masterProcessor) {
      return;
    }

    const safeRate = Math.max(0.25, Math.min(2.5, params.simSpeed || 1));
    const maxPlayDur = Math.min(
      Math.max(0.2, track.durationSec),
      Math.max(0, track.buffer.duration - track.startOffsetSec)
    );
    if (maxPlayDur <= 0.05) {
      this.stopBackingTrack();
      return;
    }

    const expectedTrackSec = params.songElapsedSec - params.leadInSec;
    if (expectedTrackSec >= maxPlayDur - 0.02) {
      if (this.backingSource) {
        this.stopBackingTrack();
      }
      return;
    }

    if (this.backingSource && !params.forceRestart) {
      const actualTrackSec =
        this.backingAnchorTrackSec +
        (ctx.currentTime - this.backingAnchorCtxTime) * this.backingPlaybackRate;

      if (Math.abs(this.backingPlaybackRate - safeRate) > 0.008) {
        // Re-anchor smoothly when playback speed changes
        if (actualTrackSec >= 0) {
          this.backingAnchorTrackSec = actualTrackSec;
          this.backingAnchorCtxTime = ctx.currentTime;
          this.backingPlaybackRate = safeRate;
          this.backingSource.playbackRate.setValueAtTime(safeRate, ctx.currentTime);
        } else {
          // Still waiting during lead-in — reschedule with updated speed
          this.stopBackingTrack();
        }
      }

      if (this.backingSource) {
        const drift = Math.abs(actualTrackSec - expectedTrackSec);
        if (drift <= 0.095) {
          return;
        }
      }
    }

    // Start or resync AudioBufferSourceNode through MasterProcessor (also feeds Shorts recording!)
    this.stopBackingTrack();
    const src = ctx.createBufferSource();
    src.buffer = track.buffer;
    src.playbackRate.setValueAtTime(safeRate, ctx.currentTime);

    const gain = ctx.createGain();
    const targetGain = track.mode === "original_only" ? 0.94 : 0.88;
    src.connect(gain);
    gain.connect(this.masterProcessor.input);

    src.onended = () => {
      if (this.backingSource === src) {
        this.backingSource = null;
        this.backingGain = null;
      }
    };

    if (expectedTrackSec < 0) {
      const waitAudioSec = Math.max(0, -expectedTrackSec / safeRate);
      const startWhen = ctx.currentTime + waitAudioSec;
      const playRealDur = maxPlayDur / safeRate;
      const endWhen = startWhen + playRealDur;
      gain.gain.setValueAtTime(0.0001, startWhen);
      gain.gain.linearRampToValueAtTime(targetGain, startWhen + 0.012);
      if (playRealDur > 0.06) {
        gain.gain.setValueAtTime(targetGain, Math.max(startWhen + 0.02, endWhen - 0.03));
        gain.gain.linearRampToValueAtTime(0.0001, endWhen);
      }
      src.start(startWhen, track.startOffsetSec, maxPlayDur);
      this.backingAnchorCtxTime = startWhen;
      this.backingAnchorTrackSec = 0;
    } else {
      const offset = track.startOffsetSec + expectedTrackSec;
      const remaining = Math.max(0.04, maxPlayDur - expectedTrackSec);
      const startWhen = ctx.currentTime;
      const playRealDur = remaining / safeRate;
      const endWhen = startWhen + playRealDur;
      gain.gain.setValueAtTime(0.0001, startWhen);
      gain.gain.linearRampToValueAtTime(targetGain, startWhen + 0.012);
      if (playRealDur > 0.06) {
        gain.gain.setValueAtTime(targetGain, Math.max(startWhen + 0.02, endWhen - 0.03));
        gain.gain.linearRampToValueAtTime(0.0001, endWhen);
      }
      src.start(startWhen, offset, remaining);
      this.backingAnchorCtxTime = startWhen;
      this.backingAnchorTrackSec = expectedTrackSec;
    }

    this.backingPlaybackRate = safeRate;
    this.backingSource = src;
    this.backingGain = gain;
  }
}

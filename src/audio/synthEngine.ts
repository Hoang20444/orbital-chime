import type { MaterialType, ScaleId } from "../engine/types.ts";
import type {
  LoadedOriginalAudio,
  OriginalAudioMode,
} from "../music/originalAudioStore.ts";
import type { BackgroundThemeId } from "../theme/backgroundThemes.ts";
import { planWorldMusicalAccents } from "../theme/worldMechanics.ts";
import { InstrumentManager, type AudioStats } from "./InstrumentManager.ts";
import type { DrumId, MelodicInstrumentId } from "./instruments/types.ts";
import type { VoiceLoadStatus } from "./StudioSampleBank.ts";
import { lengthToNote, midiToFreq, midiToName } from "./scales.ts";

class SynthEngineFacade {
  public readonly manager = new InstrumentManager();

  public unlock(): void {
    this.manager.unlock();
  }

  public getCurrentTime(): number {
    return this.manager.getCurrentTime();
  }

  public getRecordingAudioStream(): MediaStream | null {
    return this.manager.getRecordingAudioStream();
  }

  public getFrequencyBinCount(): number {
    return this.manager.getFrequencyBinCount();
  }

  public getSampleRate(): number {
    return this.manager.getSampleRate();
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    return this.manager.getFrequencyData(target);
  }

  public setMuted(muted: boolean): void {
    this.manager.setMuted(muted);
  }

  public isMuted(): boolean {
    return this.manager.isMuted();
  }

  public setBpm(bpm: number): void {
    this.manager.setBpm(bpm);
  }

  public setReverbEnabled(enabled: boolean): void {
    this.manager.setReverbEnabled(enabled);
  }

  public setReverbAmount(amount: number): void {
    this.manager.setReverbAmount(amount);
  }

  public getReverbAmount(): number {
    return this.manager.getReverbAmount();
  }

  public setDelayEnabled(enabled: boolean): void {
    this.manager.setDelayEnabled(enabled);
  }

  public setDelayAmount(amount: number): void {
    this.manager.setDelayAmount(amount);
  }

  public getDelayAmount(): number {
    return this.manager.getDelayAmount();
  }

  public setLowCpuMode(enabled: boolean): void {
    this.manager.setLowCpuMode(enabled);
  }

  public getStats(): AudioStats {
    return this.manager.getStats();
  }

  public preloadVoice(instrument: MelodicInstrumentId): Promise<boolean> {
    this.unlock();
    return this.manager.preloadVoice(instrument);
  }

  public preloadVoices(instruments: Iterable<MelodicInstrumentId>): void {
    this.unlock();
    this.manager.preloadVoices(instruments);
  }

  public getVoiceStatus(instrument: MelodicInstrumentId): VoiceLoadStatus {
    return this.manager.getVoiceStatus(instrument);
  }

  public subscribeVoiceStatus(listener: () => void): () => void {
    return this.manager.subscribeVoiceStatus(listener);
  }

  public playBarHit(
    material: MaterialType,
    length: number,
    scaleId: ScaleId,
    worldX: number,
    speed: number,
    when?: number,
    override?: {
      fixedMidi?: number;
      instrumentOverride?: MelodicInstrumentId;
      drumOverride?: DrumId;
      noteLabel?: string;
      volumeScale?: number;
    }
  ): string {
    const volScale = override?.volumeScale ?? 1;
    if (volScale <= 0.001) {
      if (override?.drumOverride) return override.noteLabel ?? override.drumOverride.toUpperCase();
      if (override?.fixedMidi !== undefined) return override.noteLabel ?? midiToName(override.fixedMidi);
      return lengthToNote(length, scaleId, material).noteName;
    }
    const velocity = Math.max(0.12, Math.min(1, (speed / 480) * volScale));
    const pan = this.manager.worldXToPan(worldX);

    if (override?.drumOverride) {
      this.manager.playDrum(override.drumOverride, {
        velocity: Math.max(0.16, Math.min(0.92, velocity * 0.84)),
        when,
        pan,
      });
      return override.noteLabel ?? override.drumOverride.toUpperCase();
    }

    if (override?.fixedMidi !== undefined) {
      const freq = midiToFreq(override.fixedMidi);
      const label = override.noteLabel ?? midiToName(override.fixedMidi);
      const inst = override.instrumentOverride ?? material;
      this.manager.playNote(inst, {
        freq,
        velocity: Math.max(0.18, Math.min(1, velocity)),
        duration: 1.05,
        when,
        pan,
      });
      return label;
    }

    const note = lengthToNote(length, scaleId, material);
    this.manager.playNote(material, {
      freq: note.freq,
      velocity,
      when,
      pan,
    });
    return note.noteName;
  }

  public playWorldAccents(
    worldId: BackgroundThemeId,
    material: MaterialType,
    length: number,
    scaleId: ScaleId,
    worldX: number,
    speed: number,
    hitSerial: number,
    when?: number,
    fixedMidi?: number
  ): number {
    const baseFreq =
      fixedMidi !== undefined
        ? midiToFreq(fixedMidi)
        : lengthToNote(length, scaleId, material).freq;
    const velocity = Math.max(0.24, Math.min(1, speed / 480));
    const accents = planWorldMusicalAccents(
      worldId,
      material,
      baseFreq,
      velocity,
      scaleId,
      hitSerial
    );
    if (accents.length === 0) return baseFreq;

    const basePan = this.manager.worldXToPan(worldX);
    const baseWhen = when ?? this.manager.getCurrentTime();
    for (const acc of accents) {
      this.manager.playWorldVoice(acc.voice, {
        freq: acc.freq,
        velocity: acc.velocity,
        duration: acc.duration,
        when: baseWhen + acc.delaySec,
        pan: Math.max(-0.85, Math.min(0.85, basePan + acc.panOffset)),
      });
    }
    return baseFreq;
  }

  public playBumperHit(worldX: number, speed: number, when?: number): void {
    this.manager.playBumper(worldX, speed, when);
  }

  public playSplitterChime(worldX: number, when?: number): void {
    this.manager.playSplitter(worldX, when);
  }

  public playRingCharge(
    worldX: number,
    ringIndex: number,
    scaleId: ScaleId,
    when?: number
  ): void {
    this.manager.playRingCharge(worldX, ringIndex, scaleId, when);
  }

  public playWinArpeggio(scaleId: ScaleId): void {
    this.manager.playWinArpeggio(scaleId);
  }

  public playNotePreviewTick(
    length: number,
    scaleId: ScaleId,
    material: MaterialType,
    worldX: number
  ): void {
    const note = lengthToNote(length, scaleId, material);
    this.manager.playNote(material, {
      freq: note.freq,
      velocity: 0.34,
      duration: 0.18,
      pan: this.manager.worldXToPan(worldX),
    });
  }

  public playUiTick(): void {
    this.manager.playUiTick();
  }

  public auditionInstrument(
    instrument: MelodicInstrumentId,
    velocity: number
  ): void {
    this.unlock();
    const baseFreq =
      instrument === "bass" || instrument === "subBass" ? 110 : 392;
    const status = this.manager.getVoiceStatus(instrument);
    if (status === "ready" || status === "dsp" || status === "error") {
      this.manager.playNote(instrument, { freq: baseFreq, velocity, duration: 1.45 });
      return;
    }
    void this.manager.preloadVoice(instrument).then(() => {
      this.manager.playNote(instrument, { freq: baseFreq, velocity, duration: 1.45 });
    });
  }

  public auditionDrum(drum: DrumId, velocity: number): void {
    this.unlock();
    this.manager.playDrum(drum, { velocity });
  }

  public setBackingTrack(track: LoadedOriginalAudio | null): void {
    this.manager.setBackingTrack(track);
  }

  public getBackingTrack(): LoadedOriginalAudio | null {
    return this.manager.getBackingTrack();
  }

  public setBackingTrackMode(mode: OriginalAudioMode): void {
    this.manager.setBackingTrackMode(mode);
  }

  public stopBackingTrack(): void {
    this.manager.stopBackingTrack();
  }

  public syncBackingTrack(params: {
    isPlaying: boolean;
    songElapsedSec: number;
    leadInSec: number;
    simSpeed: number;
    forceRestart?: boolean;
  }): void {
    this.manager.syncBackingTrack(params);
  }
}

export const synthEngine = new SynthEngineFacade();

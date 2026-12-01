import {
  CacheStorage,
  HttpStorage,
  Soundfont,
  SplendidGrandPiano,
} from "smplr";
import type { MelodicInstrumentId, NoteTriggerOptions } from "./instruments/types.ts";

export type VoiceLoadStatus = "idle" | "loading" | "ready" | "error" | "dsp";

export interface ToneFilterSpec {
  lowpassHz: number;
  lowpassQ: number;
  warmthHz: number;
  warmthDb: number;
}

export interface StudioVoiceSpec {
  kind: "splendidGrandPiano" | "soundfont" | "dsp";
  soundfont?: string;
  kit?: "MusyngKite" | "FluidR3_GM";
  /** MIDI master volume scale (0..127) tuned so all 15 Lead Voices sit evenly above drums */
  volume: number;
  decayTime?: number;
  defaultDurationSec: number;
  maxDurationSec: number;
  toneFilter?: ToneFilterSpec;
}

/**
 * Exact, verified studio sample calibration for all 17 melodic voices
 * (all 15 Lead Voices + Acoustic Bass + Sub Bass).
 *
 * - Piano & Felt Piano use `SplendidGrandPiano` (real 4-velocity-layer Steinway grand)
 * - Acoustic/orchestral voices use `MusyngKite` GM SoundFonts via `smplr`
 * - `brass` represents struck Brass Bell (`tubular_bells`) matching the brass bar material
 * - `synthLead` & `subBass` stay on our zero-latency analog Web Audio synthesizer
 */
export const STUDIO_VOICE_SPECS: Record<MelodicInstrumentId, StudioVoiceSpec> = {
  piano: {
    kind: "splendidGrandPiano",
    volume: 112,
    decayTime: 0.58,
    defaultDurationSec: 1.55,
    maxDurationSec: 2.8,
  },
  feltPiano: {
    kind: "splendidGrandPiano",
    volume: 118,
    decayTime: 0.68,
    defaultDurationSec: 1.65,
    maxDurationSec: 2.9,
    toneFilter: {
      lowpassHz: 1380,
      lowpassQ: 0.65,
      warmthHz: 265,
      warmthDb: 3.8,
    },
  },
  harp: {
    kind: "soundfont",
    soundfont: "orchestral_harp",
    kit: "MusyngKite",
    volume: 112,
    defaultDurationSec: 1.75,
    maxDurationSec: 2.6,
  },
  kalimba: {
    kind: "soundfont",
    soundfont: "kalimba",
    kit: "MusyngKite",
    volume: 114,
    defaultDurationSec: 1.25,
    maxDurationSec: 2.0,
  },
  guitar: {
    kind: "soundfont",
    soundfont: "acoustic_guitar_nylon",
    kit: "MusyngKite",
    volume: 114,
    defaultDurationSec: 1.55,
    maxDurationSec: 2.4,
  },
  celesta: {
    kind: "soundfont",
    soundfont: "celesta",
    kit: "MusyngKite",
    volume: 108,
    defaultDurationSec: 1.35,
    maxDurationSec: 2.2,
  },
  electricPiano: {
    kind: "soundfont",
    soundfont: "electric_piano_1",
    kit: "MusyngKite",
    volume: 106,
    defaultDurationSec: 1.45,
    maxDurationSec: 2.3,
  },
  vibraphone: {
    kind: "soundfont",
    soundfont: "vibraphone",
    kit: "MusyngKite",
    volume: 110,
    defaultDurationSec: 1.65,
    maxDurationSec: 2.5,
  },
  strings: {
    kind: "soundfont",
    soundfont: "string_ensemble_1",
    kit: "MusyngKite",
    volume: 100,
    defaultDurationSec: 1.25,
    maxDurationSec: 2.1,
  },
  koto: {
    kind: "soundfont",
    soundfont: "koto",
    kit: "MusyngKite",
    volume: 110,
    defaultDurationSec: 1.35,
    maxDurationSec: 2.1,
  },
  marimba: {
    kind: "soundfont",
    soundfont: "marimba",
    kit: "MusyngKite",
    volume: 114,
    defaultDurationSec: 0.95,
    maxDurationSec: 1.7,
  },
  ceramic: {
    kind: "soundfont",
    soundfont: "glockenspiel",
    kit: "MusyngKite",
    volume: 94,
    defaultDurationSec: 1.2,
    maxDurationSec: 1.85,
    toneFilter: {
      lowpassHz: 4600,
      lowpassQ: 0.7,
      warmthHz: 1180,
      warmthDb: 3.4,
    },
  },
  brass: {
    kind: "soundfont",
    soundfont: "tubular_bells",
    kit: "MusyngKite",
    volume: 104,
    defaultDurationSec: 1.35,
    maxDurationSec: 2.0,
  },
  musicBox: {
    kind: "soundfont",
    soundfont: "music_box",
    kit: "MusyngKite",
    volume: 106,
    defaultDurationSec: 1.35,
    maxDurationSec: 2.1,
  },
  bass: {
    kind: "soundfont",
    soundfont: "acoustic_bass",
    kit: "MusyngKite",
    volume: 114,
    defaultDurationSec: 0.95,
    maxDurationSec: 1.6,
  },
  synthLead: {
    kind: "dsp",
    volume: 100,
    defaultDurationSec: 0.65,
    maxDurationSec: 1.6,
  },
  subBass: {
    kind: "dsp",
    volume: 100,
    defaultDurationSec: 0.52,
    maxDurationSec: 1.4,
  },
};

/**
 * Sampled root notes spaced every 3-4 semitones across D2..C7 so each voice
 * loads fast (~0.4-1.0s on first visit, instant from CacheStorage thereafter)
 * while keeping pitch shifting within +/-2 semitones (zero chipmunk artifacts).
 */
export const STUDIO_ZONE_MIDIS: number[] = [
  38, 41, 45, 48, 52, 55, 59, 60, 64, 67, 71, 72, 76, 79, 83, 86, 89, 93, 96,
];

export function freqToMidiAndDetune(freq: number): {
  midi: number;
  detuneCents: number;
} {
  const safeFreq = Math.max(27.5, Math.min(4186, freq));
  const exactMidi = 69 + 12 * Math.log2(safeFreq / 440);
  const midi = Math.max(21, Math.min(108, Math.round(exactMidi)));
  const detuneCents = Math.round((exactMidi - midi) * 100) || 0;
  return { midi, detuneCents };
}

type SmplrPlayable = {
  ready: Promise<void>;
  start: (event: {
    note: number;
    velocity?: number;
    time?: number;
    duration?: number;
    detune?: number;
  }) => unknown;
  output?: {
    pan?: number;
  };
};

interface LoadedVoiceEntry {
  instrument: SmplrPlayable;
  status: VoiceLoadStatus;
  readyPromise: Promise<boolean>;
}

function createSafeStorage() {
  try {
    if (typeof caches !== "undefined") {
      return CacheStorage("orbital-chime-studio-samples-v1");
    }
  } catch {
    // Private browsing or non-secure context where CacheStorage is unavailable
  }
  return HttpStorage;
}

function buildVoiceDestination(
  ctx: AudioContext,
  trackInput: AudioNode,
  toneFilter?: ToneFilterSpec
): AudioNode {
  if (!toneFilter) return trackInput;

  const warmth = ctx.createBiquadFilter();
  warmth.type = "peaking";
  warmth.frequency.value = toneFilter.warmthHz;
  warmth.Q.value = 1.1;
  warmth.gain.value = toneFilter.warmthDb;

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = toneFilter.lowpassHz;
  lp.Q.value = toneFilter.lowpassQ;

  warmth.connect(lp).connect(trackInput);
  return warmth;
}

export class StudioSampleBank {
  private ctx: AudioContext | null = null;
  private entries = new Map<MelodicInstrumentId, LoadedVoiceEntry>();
  private listeners = new Set<() => void>();
  private storage = createSafeStorage();

  public bindContext(ctx: AudioContext): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.entries.clear();
    this.emit();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  public getStatus(id: MelodicInstrumentId): VoiceLoadStatus {
    const spec = STUDIO_VOICE_SPECS[id];
    if (!spec || spec.kind === "dsp") return "dsp";
    return this.entries.get(id)?.status ?? "idle";
  }

  public getReadyCount(): number {
    let count = 0;
    for (const entry of this.entries.values()) {
      if (entry.status === "ready") count++;
    }
    return count;
  }

  public ensureLoaded(
    ctx: AudioContext,
    id: MelodicInstrumentId,
    trackInput: AudioNode
  ): Promise<boolean> {
    this.bindContext(ctx);
    const spec = STUDIO_VOICE_SPECS[id];
    if (!spec || spec.kind === "dsp" || typeof fetch === "undefined") {
      return Promise.resolve(false);
    }

    const existing = this.entries.get(id);
    if (existing) {
      return existing.readyPromise;
    }

    const destination = buildVoiceDestination(ctx, trackInput, spec.toneFilter);
    let inst: SmplrPlayable;

    try {
      if (spec.kind === "splendidGrandPiano") {
        inst = SplendidGrandPiano(ctx, {
          destination,
          volume: spec.volume,
          decayTime: spec.decayTime ?? 0.58,
          storage: this.storage,
          notesToLoad: {
            notes: STUDIO_ZONE_MIDIS,
            velocityRange: [1, 127],
            fallback: "nearest",
          },
        });
      } else {
        inst = Soundfont(ctx, {
          instrument: spec.soundfont ?? "acoustic_grand_piano",
          kit: spec.kit ?? "MusyngKite",
          destination,
          volume: spec.volume,
          storage: this.storage,
          notesToLoad: {
            notes: STUDIO_ZONE_MIDIS,
            fallback: "nearest",
          },
        });
      }
    } catch {
      return Promise.resolve(false);
    }

    const entry: LoadedVoiceEntry = {
      instrument: inst,
      status: "loading",
      readyPromise: Promise.resolve(false),
    };

    entry.readyPromise = inst.ready
      .then(() => {
        if (this.entries.get(id) === entry) {
          entry.status = "ready";
          this.emit();
        }
        return true;
      })
      .catch(() => {
        if (this.entries.get(id) === entry) {
          entry.status = "error";
          this.emit();
        }
        return false;
      });

    this.entries.set(id, entry);
    this.emit();
    return entry.readyPromise;
  }

  /**
   * Attempts to trigger a note using the studio-sampled instrument.
   * Returns `true` if handled by the studio sample bank, or `false` if the voice
   * is DSP-only, still loading, or offline (triggering instant DSP fallback).
   */
  public tryPlayNote(
    ctx: AudioContext,
    id: MelodicInstrumentId,
    trackInput: AudioNode,
    opts: NoteTriggerOptions
  ): boolean {
    const spec = STUDIO_VOICE_SPECS[id];
    if (!spec || spec.kind === "dsp") return false;

    this.bindContext(ctx);
    const entry = this.entries.get(id);
    if (!entry) {
      void this.ensureLoaded(ctx, id, trackInput);
      return false;
    }
    if (entry.status !== "ready") {
      return false;
    }

    const { midi, detuneCents } = freqToMidiAndDetune(opts.freq);
    const vel01 = Math.max(0.14, Math.min(1, opts.velocity));
    const midiVel = Math.max(22, Math.min(127, Math.round(vel01 * 118)));
    const time = Math.max(ctx.currentTime, opts.when ?? ctx.currentTime);
    const reqDur = opts.duration ?? spec.defaultDurationSec;
    const duration = Math.max(
      0.24,
      Math.min(
        spec.maxDurationSec,
        reqDur < 0.35 ? Math.max(0.42, reqDur * 1.35) : Math.max(spec.defaultDurationSec * 0.72, reqDur * 1.05)
      )
    );

    try {
      entry.instrument.start({
        note: midi,
        velocity: midiVel,
        time,
        duration,
        detune: detuneCents || undefined,
      });
      return true;
    } catch {
      return false;
    }
  }
}

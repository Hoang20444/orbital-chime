import type { DrumId, MelodicInstrumentId } from "../audio/instruments/types.ts";
import { midiToName } from "../audio/scales.ts";
import type { MaterialType, ScaleId } from "../engine/types.ts";

export interface SongHitNote {
  /** Score beat time relative to beat 0 (before lead-in drop shift) */
  beat: number;
  /** Exact MIDI note number for melodic hits */
  midi?: number;
  /** Exact drum sound for percussion hits */
  drum?: DrumId;
  /** Optional instrument override (otherwise mapped by lane/timbre) */
  instrument?: MelodicInstrumentId;
  /** Visual bar material */
  material: MaterialType;
  /** Override visual label */
  label?: string;
}

export interface SongPhraseChain {
  id: string;
  /** Collision lane so parallel balls only strike their own score rails + user-drawn bars */
  trackChannel: string;
  /** Top Y anchor in world coordinates */
  startY: number;
  /** Starting X coordinate */
  startX: number;
  /** Right X corridor bound for zigzag sweeps */
  maxX: number;
  /** Left X corridor bound for zigzag sweeps */
  minX?: number;
  /** Horizontal travel baseline per hop */
  stepX: number;
  /** Gentle vertical cascade drop bias per beat */
  dropPerHit: number;
  /** Sculpted bar visual length */
  barLen: number;
  /** Default melodic instrument for this lane */
  defaultInstrument: MelodicInstrumentId;
  /** Notes in strict chronological order */
  notes: SongHitNote[];
}

export type MarbleSongCategory = "piano" | "western" | "classical";

export interface MarbleSongDef {
  id: string;
  category: MarbleSongCategory;
  titleEn: string;
  titleVi: string;
  composer: string;
  subtitleEn: string;
  subtitleVi: string;
  bpm: number;
  scaleId: ScaleId;
  loopBeats: number;
  chains: SongPhraseChain[];
}

function m(
  beat: number,
  midi: number,
  material: MaterialType = "ceramic",
  instrument?: MelodicInstrumentId
): SongHitNote {
  return {
    beat,
    midi,
    material,
    instrument,
    label: midiToName(midi),
  };
}

/**
 * Public community-safe built-in library: ONLY 100% Public Domain (copyright-free) compositions.
 * All copyrighted arrangements were moved out of the public library into the creator's
 * private personal collection ("Bản nhạc bản thân tạo").
 */
export const MARBLE_SONGS: MarbleSongDef[] = [
  {
    id: "fur_elise",
    category: "classical",
    titleEn: "Für Elise",
    titleVi: "Für Elise (Beethoven)",
    composer: "L. v. Beethoven · Public Domain",
    subtitleEn: "Continuous right-hand melody + parallel left-hand arpeggio cascade",
    subtitleVi: "Giai điệu piano liên hoàn song song bè trầm rơi từ trên xuống dưới",
    bpm: 96,
    scaleId: "a_minor9",
    loopBeats: 24,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -155,
        startX: -75,
        maxX: 460,
        startY: 132,
        stepX: 136,
        dropPerHit: 48,
        barLen: 64,
        defaultInstrument: "piano",
        notes: [
          m(0.0, 76, "ceramic"), // E5
          m(0.5, 75, "brass"),   // D#5
          m(1.0, 76, "ceramic"), // E5
          m(1.5, 75, "brass"),   // D#5
          m(2.0, 76, "ceramic"), // E5
          m(2.5, 71, "marimba"), // B4
          m(3.0, 74, "ceramic"), // D5
          m(3.5, 72, "marimba"), // C5
          m(4.0, 69, "marimba"), // A4
          m(5.5, 60, "marimba"), // C4
          m(6.0, 64, "marimba"), // E4
          m(6.5, 69, "ceramic"), // A4
          m(7.0, 71, "ceramic"), // B4
          m(8.5, 64, "marimba"), // E4
          m(9.0, 68, "brass"),   // G#4
          m(9.5, 71, "ceramic"), // B4
          m(10.0, 72, "ceramic"), // C5
          m(11.5, 64, "marimba"), // E4
          m(12.0, 76, "ceramic"), // E5
          m(12.5, 75, "brass"),   // D#5
          m(13.0, 76, "ceramic"), // E5
          m(13.5, 75, "brass"),   // D#5
          m(14.0, 76, "ceramic"), // E5
          m(14.5, 71, "marimba"), // B4
          m(15.0, 74, "ceramic"), // D5
          m(15.5, 72, "marimba"), // C5
          m(16.0, 69, "marimba"), // A4
          m(17.5, 60, "marimba"), // C4
          m(18.0, 64, "marimba"), // E4
          m(18.5, 69, "ceramic"), // A4
          m(19.0, 71, "ceramic"), // B4
          m(20.5, 64, "marimba"), // E4
          m(21.0, 72, "ceramic"), // C5
          m(21.5, 71, "marimba"), // B4
          m(22.0, 69, "ceramic"), // A4
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 545,
        startX: 820,
        maxX: 1220,
        startY: 132,
        stepX: 140,
        dropPerHit: 48,
        barLen: 74,
        defaultInstrument: "piano",
        notes: [
          m(4.0, 45, "bass"), // A2
          m(4.5, 52, "bass"), // E3
          m(5.0, 57, "bass"), // A3
          m(7.0, 40, "bass"), // E2
          m(7.5, 52, "bass"), // E3
          m(8.0, 56, "bass"), // G#3
          m(10.0, 45, "bass"), // A2
          m(10.5, 52, "bass"), // E3
          m(11.0, 57, "bass"), // A3
          m(13.0, 52, "bass"), // E3 dominant pickup harmony
          m(14.5, 40, "bass"), // E2 cadence resolution into A2
          m(16.0, 45, "bass"), // A2
          m(16.5, 52, "bass"), // E3
          m(17.0, 57, "bass"), // A3
          m(19.0, 40, "bass"), // E2
          m(19.5, 52, "bass"), // E3
          m(20.0, 56, "bass"), // G#3
          m(22.0, 45, "bass"), // A2
          m(22.5, 52, "bass"), // E3
          m(23.0, 57, "bass"), // A3
        ],
      },
    ],
  },
  {
    id: "canon_in_d",
    category: "classical",
    titleEn: "Canon in D",
    titleVi: "Canon in D (Pachelbel)",
    composer: "J. Pachelbel · Public Domain",
    subtitleEn: "Continuous baroque chime waterfall + descending 8-note bass ground",
    subtitleVi: "Thác nhạc chuông Pachelbel chảy liên tục cùng vòng bass 8 nốt song song",
    bpm: 84,
    scaleId: "f_lydian",
    loopBeats: 16,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -155,
        startX: -75,
        maxX: 460,
        startY: 132,
        stepX: 136,
        dropPerHit: 48,
        barLen: 64,
        defaultInstrument: "musicBox",
        notes: [
          m(0.0, 78, "ceramic"), // F#5
          m(1.0, 76, "ceramic"), // E5
          m(2.0, 74, "ceramic"), // D5
          m(3.0, 73, "brass"),   // C#5
          m(4.0, 71, "marimba"), // B4
          m(5.0, 69, "marimba"), // A4
          m(6.0, 71, "marimba"), // B4
          m(7.0, 73, "brass"),   // C#5
          m(8.0, 74, "ceramic"), // D5  (D major)
          m(8.5, 78, "ceramic"), // F#5
          m(9.0, 76, "ceramic"), // E5  (A major)
          m(9.5, 73, "brass"),   // C#5
          m(10.0, 74, "ceramic"), // D5 (B minor)
          m(10.5, 71, "marimba"), // B4
          m(11.0, 73, "brass"),   // C#5 (F# minor)
          m(11.5, 69, "marimba"), // A4
          m(12.0, 71, "marimba"), // B4  (G major)
          m(12.5, 67, "marimba"), // G4
          m(13.0, 69, "ceramic"), // A4  (D major)
          m(13.5, 66, "brass"),   // F#4
          m(14.0, 67, "marimba"), // G4  (G major)
          m(14.5, 71, "marimba"), // B4
          m(15.0, 69, "ceramic"), // A4  (A major)
          m(15.5, 73, "brass"),   // C#5
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 545,
        startX: 625,
        maxX: 1160,
        startY: 132,
        stepX: 140,
        dropPerHit: 48,
        barLen: 74,
        defaultInstrument: "bass",
        notes: [
          m(0.0, 50, "bass"),  // D3
          m(1.0, 45, "bass"),  // A2
          m(2.0, 47, "bass"),  // B2
          m(3.0, 42, "bass"),  // F#2
          m(4.0, 43, "bass"),  // G2
          m(5.0, 38, "bass"),  // D2
          m(6.0, 43, "bass"),  // G2
          m(7.0, 45, "bass"),  // A2
          m(8.0, 50, "bass"),  // D3
          m(9.0, 45, "bass"),  // A2
          m(10.0, 47, "bass"), // B2
          m(11.0, 42, "bass"), // F#2
          m(12.0, 43, "bass"), // G2
          m(13.0, 38, "bass"), // D2
          m(14.0, 43, "bass"), // G2
          m(15.0, 45, "bass"), // A2
        ],
      },
    ],
  },
  {
    id: "ode_to_joy",
    category: "classical",
    titleEn: "Ode to Joy",
    titleVi: "Ode to Joy (Beethoven)",
    composer: "L. v. Beethoven · Public Domain",
    subtitleEn: "Continuous Beethoven cascade with synchronized bass pillars",
    subtitleVi: "Giai điệu Giao hưởng số 9 nảy zigzag liên tục cùng bè trầm song song",
    bpm: 112,
    scaleId: "c_pentatonic",
    loopBeats: 32,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -155,
        startX: -75,
        maxX: 460,
        startY: 132,
        stepX: 136,
        dropPerHit: 48,
        barLen: 64,
        defaultInstrument: "brass",
        notes: [
          m(0.0, 66, "marimba"), // F#4
          m(1.0, 66, "marimba"), // F#4
          m(2.0, 67, "ceramic"), // G4
          m(3.0, 69, "ceramic"), // A4
          m(4.0, 69, "ceramic"), // A4
          m(5.0, 67, "ceramic"), // G4
          m(6.0, 66, "marimba"), // F#4
          m(7.0, 64, "marimba"), // E4
          m(8.0, 62, "marimba"), // D4
          m(9.0, 62, "marimba"), // D4
          m(10.0, 64, "marimba"), // E4
          m(11.0, 66, "ceramic"), // F#4
          m(12.0, 66, "brass"),   // F#4
          m(13.5, 64, "marimba"), // E4
          m(14.0, 64, "marimba"), // E4
          m(16.0, 66, "marimba"), // F#4
          m(17.0, 66, "marimba"), // F#4
          m(18.0, 67, "ceramic"), // G4
          m(19.0, 69, "ceramic"), // A4
          m(20.0, 69, "ceramic"), // A4
          m(21.0, 67, "ceramic"), // G4
          m(22.0, 66, "marimba"), // F#4
          m(23.0, 64, "marimba"), // E4
          m(24.0, 62, "marimba"), // D4
          m(25.0, 62, "marimba"), // D4
          m(26.0, 64, "marimba"), // E4
          m(27.0, 66, "ceramic"), // F#4
          m(28.0, 64, "brass"),   // E4
          m(29.5, 62, "ceramic"), // D4
          m(30.0, 62, "ceramic"), // D4
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 545,
        startX: 625,
        maxX: 1160,
        startY: 132,
        stepX: 140,
        dropPerHit: 48,
        barLen: 74,
        defaultInstrument: "bass",
        notes: [
          m(0.0, 50, "bass"),  // D3  (D major)
          m(2.0, 57, "bass"),  // A3
          m(4.0, 50, "bass"),  // D3  (D -> A)
          m(6.0, 45, "bass"),  // A2
          m(8.0, 50, "bass"),  // D3  (D major)
          m(10.0, 45, "bass"), // A2  (A major)
          m(12.0, 50, "bass"), // D3  (under F#4 -> pure D major)
          m(14.0, 45, "bass"), // A2  (under E4-E4 -> crisp half cadence V)
          m(16.0, 50, "bass"), // D3  (D major)
          m(18.0, 57, "bass"), // A3
          m(20.0, 50, "bass"), // D3
          m(22.0, 45, "bass"), // A2
          m(24.0, 50, "bass"), // D3  (under D-D)
          m(26.0, 45, "bass"), // A2  (under E-F#)
          m(28.0, 45, "bass"), // A2  (V -> I authentic cadence)
          m(30.0, 38, "bass"), // D2
        ],
      },
    ],
  },
  {
    id: "moonlight_sonata",
    category: "classical",
    titleEn: "Moonlight Sonata",
    titleVi: "Moonlight Sonata (Beethoven)",
    composer: "L. v. Beethoven · Public Domain",
    subtitleEn: "Nocturnal C# minor arpeggios and singing upper voice on deep Felt Piano",
    subtitleVi: "Ánh trăng Beethoven sâu lắng với hợp âm rải đêm khuya bằng Felt Piano",
    bpm: 84,
    scaleId: "a_minor9",
    loopBeats: 24,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -155,
        startX: -75,
        maxX: 460,
        startY: 132,
        stepX: 136,
        dropPerHit: 48,
        barLen: 64,
        defaultInstrument: "feltPiano",
        notes: [
          m(0.0, 56, "marimba"),  // G#3 (C#m triplet 1)
          m(0.5, 61, "marimba"),  // C#4
          m(1.0, 64, "ceramic"),  // E4
          m(1.5, 56, "marimba"),  // G#3 (C#m triplet 2)
          m(2.0, 61, "marimba"),  // C#4
          m(2.5, 64, "ceramic"),  // E4
          m(3.0, 56, "marimba"),  // G#3 (C#m/B triplet 3)
          m(3.5, 61, "marimba"),  // C#4
          m(4.0, 64, "ceramic"),  // E4
          m(4.5, 68, "brass"),    // G#4 (singing upper voice over C#m/B)
          m(5.0, 61, "marimba"),  // C#4
          m(5.5, 64, "ceramic"),  // E4
          m(6.0, 69, "ceramic"),  // A4  (A major)
          m(6.5, 61, "marimba"),  // C#4
          m(7.0, 64, "ceramic"),  // E4
          m(7.5, 69, "ceramic"),  // A4  (A major)
          m(8.0, 61, "marimba"),  // C#4
          m(8.5, 64, "ceramic"),  // E4
          m(9.0, 69, "ceramic"),  // A4  (F#m)
          m(9.5, 61, "marimba"),  // C#4
          m(10.0, 66, "marimba"), // F#4
          m(10.5, 71, "ceramic"), // B4  (B major)
          m(11.0, 63, "marimba"), // D#4
          m(11.5, 66, "marimba"), // F#4
          m(12.0, 68, "brass"),   // G#4 (C#m/G#)
          m(12.5, 61, "marimba"), // C#4
          m(13.0, 64, "ceramic"), // E4
          m(13.5, 68, "brass"),   // G#4 (G#7 dominant)
          m(14.0, 60, "marimba"), // B#3 / C4
          m(14.5, 63, "marimba"), // D#4
          m(15.0, 68, "brass"),   // G#4 (C#m)
          m(15.5, 61, "marimba"), // C#4
          m(16.0, 64, "ceramic"), // E4
          m(16.5, 66, "marimba"), // F#4 (F#m)
          m(17.0, 61, "marimba"), // C#4
          m(17.5, 69, "ceramic"), // A4
          m(18.0, 64, "ceramic"), // E4  (C#m/G#)
          m(18.5, 61, "marimba"), // C#4
          m(19.0, 68, "brass"),   // G#4
          m(19.5, 63, "marimba"), // D#4 (G#7)
          m(20.0, 60, "marimba"), // C4
          m(20.5, 68, "brass"),   // G#4
          m(21.0, 61, "ceramic"), // C#4 (C#m tonic resolve)
          m(21.5, 56, "marimba"), // G#3
          m(22.0, 64, "ceramic"), // E4
          m(22.5, 61, "ceramic"), // C#4
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 545,
        startX: 625,
        maxX: 1160,
        startY: 132,
        stepX: 140,
        dropPerHit: 48,
        barLen: 74,
        defaultInstrument: "feltPiano",
        notes: [
          m(0.0, 37, "bass"),  // C#2 (C#m)
          m(1.5, 49, "bass"),  // C#3
          m(3.0, 35, "bass"),  // B1  (C#m/B)
          m(4.5, 47, "bass"),  // B2
          m(6.0, 33, "bass"),  // A1  (A major)
          m(7.5, 45, "bass"),  // A2
          m(9.0, 42, "bass"),  // F#2 (F#m)
          m(10.5, 47, "bass"), // B2  (B major)
          m(12.0, 44, "bass"), // G#2 (C#m/G#)
          m(13.5, 56, "bass"), // G#3 (G#7)
          m(15.0, 37, "bass"), // C#2 (C#m)
          m(16.5, 42, "bass"), // F#2 (F#m)
          m(18.0, 44, "bass"), // G#2 (C#m/G#)
          m(19.5, 56, "bass"), // G#3 (G#7)
          m(21.0, 37, "bass"), // C#2 (C#m resolve)
          m(22.5, 49, "bass"), // C#3
        ],
      },
    ],
  },
];

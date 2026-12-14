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

function d(
  beat: number,
  drum: DrumId,
  material: MaterialType = "bass",
  label?: string
): SongHitNote {
  return {
    beat,
    drum,
    material,
    label: label ?? drum.toUpperCase(),
  };
}

export const MARBLE_SONGS: MarbleSongDef[] = [
  {
    id: "fur_elise",
    category: "classical",
    titleEn: "Für Elise",
    titleVi: "Für Elise (Beethoven)",
    composer: "L. v. Beethoven",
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
        startX: 625,
        maxX: 1160,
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
    id: "havana_groove",
    category: "western",
    titleEn: "Havana Groove",
    titleVi: "Havana — Latin Groove",
    composer: "Latin Pop (G Minor)",
    subtitleEn: "Parallel Melody, Tresillo Drums & Habanera Bass cascading together",
    subtitleVi: "3 quả bóng Giai điệu + Trống Tresillo + Bass rơi song song theo zigzag",
    bpm: 105,
    scaleId: "g_dorian",
    loopBeats: 16,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -185,
        startX: -115,
        maxX: 250,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "piano",
        notes: [
          m(0.0, 67, "marimba"),  // G4
          m(0.5, 70, "ceramic"),  // Bb4
          m(1.0, 70, "ceramic"),  // Bb4
          m(1.5, 67, "marimba"),  // G4
          m(2.0, 67, "marimba"),  // G4
          m(2.5, 62, "marimba"),  // D4
          m(4.0, 67, "marimba"),  // G4
          m(4.5, 69, "marimba"),  // A4
          m(5.0, 70, "ceramic"),  // Bb4
          m(5.5, 74, "brass"),    // D5
          m(6.0, 72, "ceramic"),  // C5
          m(6.5, 70, "ceramic"),  // Bb4
          m(7.0, 69, "marimba"),  // A4
          m(8.0, 69, "marimba"),  // A4
          m(8.5, 70, "ceramic"),  // Bb4
          m(9.0, 69, "marimba"),  // A4
          m(9.5, 67, "marimba"),  // G4
          m(10.0, 66, "brass"),   // F#4
          m(10.5, 67, "marimba"), // G4
          m(11.0, 69, "brass"),   // A4
          m(12.0, 70, "ceramic"), // Bb4
          m(12.5, 70, "ceramic"), // Bb4
          m(13.0, 69, "marimba"), // A4
          m(13.5, 67, "marimba"), // G4
          m(14.5, 62, "marimba"), // D4
        ],
      },
      {
        id: "perc",
        trackChannel: "perc",
        minX: 315,
        startX: 380,
        maxX: 735,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "bass",
        notes: [
          d(0.0, "kick", "bass", "KICK"),
          d(1.0, "clap", "marimba", "CLAP"),
          d(1.5, "kick", "bass", "KICK"),
          d(2.0, "snare", "brass", "SNARE"),
          d(3.0, "kick", "bass", "KICK"),
          d(3.5, "shaker", "marimba", "SHK"),
          d(4.0, "kick", "bass", "KICK"),
          d(5.0, "clap", "marimba", "CLAP"),
          d(5.5, "kick", "bass", "KICK"),
          d(6.0, "snare", "brass", "SNARE"),
          d(7.0, "kick", "bass", "KICK"),
          d(7.5, "hihat_closed", "ceramic", "HAT"),
          d(8.0, "kick", "bass", "KICK"),
          d(9.0, "clap", "marimba", "CLAP"),
          d(9.5, "kick", "bass", "KICK"),
          d(10.0, "snare", "brass", "SNARE"),
          d(11.0, "kick", "bass", "KICK"),
          d(11.5, "shaker", "marimba", "SHK"),
          d(12.0, "kick", "bass", "KICK"),
          d(13.0, "clap", "marimba", "CLAP"),
          d(13.5, "kick", "bass", "KICK"),
          d(14.0, "snare", "brass", "SNARE"),
          d(15.0, "kick", "bass", "KICK"),
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 800,
        startX: 865,
        maxX: 1220,
        startY: 132,
        stepX: 132,
        dropPerHit: 48,
        barLen: 70,
        defaultInstrument: "bass",
        notes: [
          m(0.0, 43, "bass"),  // G2
          m(1.5, 50, "bass"),  // D3
          m(3.0, 43, "bass"),  // G2
          m(4.0, 39, "bass"),  // Eb2
          m(5.5, 46, "bass"),  // Bb2
          m(7.0, 38, "bass"),  // D2
          m(8.0, 43, "bass"),  // G2
          m(9.5, 50, "bass"),  // D3
          m(11.0, 43, "bass"), // G2
          m(12.0, 39, "bass"), // Eb2
          m(13.5, 46, "bass"), // Bb2
          m(15.0, 38, "bass"), // D2
        ],
      },
    ],
  },
  {
    id: "canon_in_d",
    category: "classical",
    titleEn: "Canon in D",
    titleVi: "Canon in D (Pachelbel)",
    composer: "J. Pachelbel",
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
          m(8.0, 74, "ceramic"), // D5
          m(8.5, 73, "brass"),   // C#5
          m(9.0, 71, "marimba"), // B4
          m(9.5, 69, "marimba"), // A4
          m(10.0, 67, "marimba"), // G4
          m(10.5, 66, "brass"),   // F#4
          m(11.0, 67, "marimba"), // G4
          m(11.5, 64, "marimba"), // E4
          m(12.0, 62, "marimba"), // D4
          m(12.5, 66, "brass"),   // F#4
          m(13.0, 69, "ceramic"), // A4
          m(13.5, 67, "marimba"), // G4
          m(14.0, 66, "brass"),   // F#4
          m(14.5, 62, "marimba"), // D4
          m(15.0, 66, "brass"),   // F#4
          m(15.5, 64, "marimba"), // E4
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
    composer: "L. v. Beethoven",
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
          m(0.0, 50, "bass"),  // D3
          m(2.0, 57, "bass"),  // A3
          m(4.0, 45, "bass"),  // A2
          m(6.0, 52, "bass"),  // E3
          m(8.0, 50, "bass"),  // D3
          m(10.0, 54, "bass"), // F#3
          m(12.0, 45, "bass"), // A2
          m(14.0, 52, "bass"), // E3
          m(16.0, 50, "bass"), // D3
          m(18.0, 57, "bass"), // A3
          m(20.0, 45, "bass"), // A2
          m(22.0, 52, "bass"), // E3
          m(24.0, 43, "bass"), // G2
          m(26.0, 50, "bass"), // D3
          m(28.0, 45, "bass"), // A2
          m(30.0, 38, "bass"), // D2
        ],
      },
    ],
  },
  {
    id: "cause_i_love_you",
    category: "piano",
    titleEn: "Cause I Love You (Viral Piano)",
    titleVi: "Cause I Love You · Noo Phước Thịnh",
    composer: "Đỗ Hiếu · Noo Phước Thịnh",
    subtitleEn: "Viral C-minor piano intro cascading into the iconic ballad chorus with 3 parallel piano voices",
    subtitleVi: "Đoạn intro piano viral nối tiếp điệp khúc kinh điển tông Đô thứ với 3 bè piano song song",
    bpm: 96,
    scaleId: "g_dorian",
    loopBeats: 32,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -185,
        startX: -115,
        maxX: 250,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "piano",
        notes: [
          // Viral Piano Intro — Bar 1 (Ab Maj7)
          m(0.0, 79, "brass"),    // G5
          m(0.5, 75, "ceramic"),  // Eb5
          m(1.0, 72, "ceramic"),  // C5
          m(1.5, 75, "ceramic"),  // Eb5
          m(2.0, 77, "brass"),    // F5
          m(2.5, 75, "ceramic"),  // Eb5
          m(3.0, 74, "marimba"),  // D5
          m(3.5, 72, "marimba"),  // C5
          // Bar 2 (Bb)
          m(4.0, 77, "brass"),    // F5
          m(4.5, 74, "ceramic"),  // D5
          m(5.0, 70, "marimba"),  // Bb4
          m(5.5, 74, "ceramic"),  // D5
          m(6.0, 75, "ceramic"),  // Eb5
          m(6.5, 74, "ceramic"),  // D5
          m(7.0, 72, "marimba"),  // C5
          m(7.5, 70, "marimba"),  // Bb4
          // Bar 3 (Gm)
          m(8.0, 74, "brass"),    // D5
          m(8.5, 70, "marimba"),  // Bb4
          m(9.0, 67, "marimba"),  // G4
          m(9.5, 70, "marimba"),  // Bb4
          m(10.0, 72, "ceramic"), // C5
          m(10.5, 74, "ceramic"), // D5
          m(11.0, 75, "ceramic"), // Eb5
          m(11.5, 77, "brass"),   // F5
          // Bar 4 (Cm -> G7 turnaround)
          m(12.0, 79, "brass"),   // G5
          m(12.5, 75, "ceramic"), // Eb5
          m(13.0, 72, "ceramic"), // C5
          m(13.5, 67, "marimba"), // G4
          m(14.5, 72, "ceramic"), // C5
          m(15.0, 74, "ceramic"), // D5
          m(15.5, 75, "brass"),   // Eb5
          // Iconic Piano Chorus — "Giờ người đang bước bên ai không phải anh..."
          m(16.0, 72, "ceramic"), // C5
          m(16.5, 74, "ceramic"), // D5
          m(17.0, 75, "ceramic"), // Eb5
          m(17.5, 77, "brass"),   // F5
          m(18.0, 75, "ceramic"), // Eb5
          m(18.5, 74, "ceramic"), // D5
          m(19.0, 72, "marimba"), // C5
          m(19.5, 70, "marimba"), // Bb4
          m(20.0, 74, "brass"),   // D5
          // "Giờ người đang say bên ai không phải anh..."
          m(21.0, 72, "ceramic"), // C5
          m(21.5, 74, "ceramic"), // D5
          m(22.0, 75, "ceramic"), // Eb5
          m(22.5, 77, "brass"),   // F5
          m(23.0, 75, "ceramic"), // Eb5
          m(23.5, 74, "ceramic"), // D5
          m(24.0, 72, "ceramic"), // C5
          m(24.5, 70, "marimba"), // Bb4
          m(25.0, 67, "marimba"), // G4
          // "Chắc do anh vô tâm hay tình em đã phai phôi nhạt nhoà..."
          m(26.0, 75, "ceramic"), // Eb5
          m(26.5, 77, "ceramic"), // F5
          m(27.0, 79, "brass"),   // G5
          m(27.5, 77, "ceramic"), // F5
          m(28.0, 75, "ceramic"), // Eb5
          m(28.5, 72, "marimba"), // C5
          m(29.0, 75, "ceramic"), // Eb5
          m(29.5, 77, "ceramic"), // F5
          m(30.0, 79, "brass"),   // G5
          m(30.5, 77, "ceramic"), // F5
          m(31.0, 75, "ceramic"), // Eb5
          m(31.5, 74, "brass"),   // D5
        ],
      },
      {
        id: "harmony",
        trackChannel: "harmony",
        minX: 315,
        startX: 380,
        maxX: 735,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "feltPiano",
        notes: [
          m(0.5, 60, "marimba"),  // C4
          m(1.5, 63, "ceramic"),  // Eb4
          m(2.5, 68, "ceramic"),  // Ab4
          m(3.5, 63, "marimba"),  // Eb4
          m(4.5, 62, "marimba"),  // D4
          m(5.5, 65, "ceramic"),  // F4
          m(6.5, 70, "ceramic"),  // Bb4
          m(7.5, 65, "marimba"),  // F4
          m(8.5, 58, "marimba"),  // Bb3
          m(9.5, 62, "ceramic"),  // D4
          m(10.5, 67, "ceramic"), // G4
          m(11.5, 62, "marimba"), // D4
          m(12.5, 60, "marimba"), // C4
          m(13.5, 63, "ceramic"), // Eb4
          m(14.5, 67, "ceramic"), // G4
          m(15.5, 59, "marimba"), // B3 (G7 leading tone)
          m(16.5, 63, "ceramic"), // Eb4
          m(17.5, 68, "ceramic"), // Ab4
          m(18.5, 63, "marimba"), // Eb4
          m(19.5, 60, "marimba"), // C4
          m(20.5, 65, "ceramic"), // F4
          m(21.5, 70, "ceramic"), // Bb4
          m(22.5, 65, "marimba"), // F4
          m(23.5, 62, "marimba"), // D4
          m(24.5, 62, "ceramic"), // D4
          m(25.5, 67, "ceramic"), // G4
          m(26.5, 62, "marimba"), // D4
          m(27.5, 58, "marimba"), // Bb3
          m(28.5, 63, "ceramic"), // Eb4
          m(29.5, 67, "ceramic"), // G4
          m(30.5, 62, "ceramic"), // D4
          m(31.5, 59, "marimba"), // B3
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 800,
        startX: 865,
        maxX: 1220,
        startY: 132,
        stepX: 132,
        dropPerHit: 48,
        barLen: 70,
        defaultInstrument: "feltPiano",
        notes: [
          m(0.0, 44, "bass"),  // Ab2
          m(1.5, 51, "bass"),  // Eb3
          m(3.0, 56, "bass"),  // Ab3
          m(4.0, 46, "bass"),  // Bb2
          m(5.5, 53, "bass"),  // F3
          m(7.0, 58, "bass"),  // Bb3
          m(8.0, 43, "bass"),  // G2
          m(9.5, 50, "bass"),  // D3
          m(11.0, 55, "bass"), // G3
          m(12.0, 48, "bass"), // C3
          m(13.5, 55, "bass"), // G3
          m(15.0, 43, "bass"), // G2
          m(16.0, 44, "bass"), // Ab2
          m(17.5, 51, "bass"), // Eb3
          m(19.0, 56, "bass"), // Ab3
          m(20.0, 46, "bass"), // Bb2
          m(21.5, 53, "bass"), // F3
          m(23.0, 58, "bass"), // Bb3
          m(24.0, 43, "bass"), // G2
          m(25.5, 50, "bass"), // D3
          m(27.0, 55, "bass"), // G3
          m(28.0, 36, "bass"), // C2
          m(29.0, 48, "bass"), // C3
          m(30.0, 43, "bass"), // G2
          m(31.0, 50, "bass"), // D3
        ],
      },
    ],
  },
  {
    id: "broken_world",
    category: "piano",
    titleEn: "Broken World (破旧世界)",
    titleVi: "破旧世界 · Broken World",
    composer: "Devil Music · Gabriel Piano Arr.",
    subtitleEn: "Haunting modern piano ballad with soaring felt-piano octaves",
    subtitleVi: "Bản piano da diết nổi tiếng với điệp khúc cao trào trên nền Felt Piano",
    bpm: 102,
    scaleId: "a_minor9",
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
        defaultInstrument: "feltPiano",
        notes: [
          m(0.0, 69, "ceramic"),  // A4
          m(0.5, 71, "ceramic"),  // B4
          m(1.0, 72, "ceramic"),  // C5
          m(1.5, 71, "marimba"),  // B4
          m(2.0, 69, "marimba"),  // A4
          m(3.0, 64, "marimba"),  // E4
          m(4.0, 76, "ceramic"),  // E5
          m(4.5, 74, "ceramic"),  // D5
          m(5.0, 72, "ceramic"),  // C5
          m(5.5, 71, "marimba"),  // B4
          m(6.0, 72, "ceramic"),  // C5
          m(7.0, 67, "marimba"),  // G4
          m(8.0, 69, "marimba"),  // A4
          m(8.5, 71, "ceramic"),  // B4
          m(9.0, 72, "ceramic"),  // C5
          m(9.5, 74, "ceramic"),  // D5
          m(10.0, 76, "brass"),   // E5
          m(11.0, 72, "ceramic"), // C5
          m(12.0, 71, "marimba"), // B4
          m(12.5, 69, "marimba"), // A4
          m(13.0, 67, "marimba"), // G4
          m(14.5, 64, "marimba"), // E4
          m(16.0, 79, "brass"),   // G5
          m(16.5, 76, "ceramic"), // E5
          m(17.0, 74, "ceramic"), // D5
          m(17.5, 72, "ceramic"), // C5
          m(18.0, 74, "ceramic"), // D5
          m(18.5, 76, "brass"),   // E5
          m(20.0, 72, "ceramic"), // C5
          m(21.0, 69, "marimba"), // A4
          m(22.0, 71, "ceramic"), // B4
          m(22.5, 72, "ceramic"), // C5
          m(24.0, 74, "ceramic"), // D5
          m(24.5, 76, "brass"),   // E5
          m(25.5, 72, "ceramic"), // C5
          m(26.5, 71, "marimba"), // B4
          m(27.5, 67, "marimba"), // G4
          m(28.5, 69, "ceramic"), // A4
          m(30.0, 69, "marimba"), // A4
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
          m(0.0, 41, "bass"),  // F2
          m(1.5, 48, "bass"),  // C3
          m(3.0, 53, "bass"),  // F3
          m(4.0, 43, "bass"),  // G2
          m(5.5, 50, "bass"),  // D3
          m(7.0, 55, "bass"),  // G3
          m(8.0, 40, "bass"),  // E2
          m(9.5, 47, "bass"),  // B2
          m(11.0, 52, "bass"), // E3
          m(12.0, 45, "bass"), // A2
          m(13.5, 52, "bass"), // E3
          m(15.0, 57, "bass"), // A3
          m(16.0, 41, "bass"), // F2
          m(17.5, 48, "bass"), // C3
          m(19.0, 53, "bass"), // F3
          m(20.0, 43, "bass"), // G2
          m(21.5, 50, "bass"), // D3
          m(23.0, 55, "bass"), // G3
          m(24.0, 40, "bass"), // E2
          m(25.5, 47, "bass"), // B2
          m(27.0, 52, "bass"), // E3
          m(28.0, 45, "bass"), // A2
          m(29.5, 52, "bass"), // E3
        ],
      },
    ],
  },
  {
    id: "river_flows_in_you",
    category: "piano",
    titleEn: "River Flows in You",
    titleVi: "River Flows in You (Yiruma)",
    composer: "Yiruma",
    subtitleEn: "Iconic A-Major piano motif over flowing harp left-hand arpeggios",
    subtitleVi: "Giai điệu piano kinh điển Yiruma kết hợp arpeggio Đàn Hạc uyển chuyển",
    bpm: 92,
    scaleId: "a_minor9",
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
        defaultInstrument: "piano",
        notes: [
          m(0.0, 81, "ceramic"), // A5
          m(0.5, 80, "brass"),   // G#5
          m(1.0, 81, "ceramic"), // A5
          m(1.5, 80, "brass"),   // G#5
          m(2.0, 81, "ceramic"), // A5
          m(2.5, 76, "ceramic"), // E5
          m(3.0, 81, "ceramic"), // A5
          m(3.5, 74, "marimba"), // D5
          m(5.0, 73, "brass"),   // C#5
          m(5.5, 74, "ceramic"), // D5
          m(6.0, 76, "ceramic"), // E5
          m(6.5, 78, "brass"),   // F#5
          m(7.0, 76, "ceramic"), // E5
          m(8.0, 74, "marimba"), // D5
          m(8.5, 73, "marimba"), // C#5
          m(9.5, 71, "marimba"), // B4
          m(11.0, 69, "marimba"), // A4
          m(12.0, 81, "ceramic"), // A5
          m(12.5, 80, "brass"),   // G#5
          m(13.0, 81, "ceramic"), // A5
          m(13.5, 80, "brass"),   // G#5
          m(14.0, 81, "ceramic"), // A5
          m(14.5, 76, "ceramic"), // E5
          m(15.0, 81, "ceramic"), // A5
          m(15.5, 74, "marimba"), // D5
          m(17.0, 69, "marimba"), // A4
          m(17.5, 71, "marimba"), // B4
          m(18.0, 73, "ceramic"), // C#5
          m(18.5, 74, "ceramic"), // D5
          m(19.0, 76, "brass"),   // E5
          m(20.0, 73, "ceramic"), // C#5
          m(21.0, 71, "marimba"), // B4
          m(22.0, 69, "marimba"), // A4
          m(23.5, 76, "ceramic"), // E5
          m(24.5, 74, "ceramic"), // D5
          m(25.5, 73, "marimba"), // C#5
          m(26.5, 71, "marimba"), // B4
          m(27.5, 69, "marimba"), // A4
          m(28.5, 68, "brass"),   // G#4
          m(29.5, 69, "ceramic"), // A4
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
        defaultInstrument: "harp",
        notes: [
          m(0.0, 42, "bass"),  // F#2
          m(1.0, 49, "bass"),  // C#3
          m(2.0, 54, "bass"),  // F#3
          m(4.0, 38, "bass"),  // D2
          m(5.0, 45, "bass"),  // A2
          m(6.0, 50, "bass"),  // D3
          m(8.0, 45, "bass"),  // A2
          m(9.0, 52, "bass"),  // E3
          m(10.0, 57, "bass"), // A3
          m(12.0, 40, "bass"), // E2
          m(13.0, 47, "bass"), // B2
          m(14.0, 52, "bass"), // E3
          m(16.0, 42, "bass"), // F#2
          m(17.0, 49, "bass"), // C#3
          m(18.0, 54, "bass"), // F#3
          m(20.0, 38, "bass"), // D2
          m(21.0, 45, "bass"), // A2
          m(22.0, 50, "bass"), // D3
          m(24.0, 45, "bass"), // A2
          m(25.0, 52, "bass"), // E3
          m(26.0, 40, "bass"), // E2
          m(27.0, 47, "bass"), // B2
          m(28.5, 45, "bass"), // A2
        ],
      },
    ],
  },
  {
    id: "mariage_damour",
    category: "piano",
    titleEn: "Mariage d'Amour",
    titleVi: "Mariage d'Amour (Dream Wedding)",
    composer: "Paul de Senneville",
    subtitleEn: "Sweeping romantic piano cascade paired with warm felt chord foundations",
    subtitleVi: "Giai điệu Tình Khúc Bất Hủ cùng bè hợp âm piano lãng mạn",
    bpm: 90,
    scaleId: "g_dorian",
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
          m(0.0, 67, "marimba"), // G4
          m(0.5, 79, "ceramic"), // G5
          m(1.0, 78, "brass"),   // F#5
          m(1.5, 79, "ceramic"), // G5
          m(2.0, 77, "ceramic"), // F5
          m(2.5, 75, "ceramic"), // Eb5
          m(3.0, 74, "marimba"), // D5
          m(3.5, 72, "marimba"), // C5
          m(4.0, 74, "marimba"), // D5
          m(5.0, 70, "marimba"), // Bb4
          m(6.0, 74, "ceramic"), // D5
          m(6.5, 73, "brass"),   // C#5
          m(7.0, 74, "ceramic"), // D5
          m(7.5, 72, "ceramic"), // C5
          m(8.0, 70, "marimba"), // Bb4
          m(8.5, 69, "marimba"), // A4
          m(9.0, 67, "marimba"), // G4
          m(9.5, 66, "brass"),   // F#4
          m(10.0, 67, "marimba"), // G4
          m(11.0, 69, "ceramic"), // A4
          m(12.0, 70, "marimba"), // Bb4
          m(12.5, 72, "ceramic"), // C5
          m(13.0, 74, "ceramic"), // D5
          m(14.0, 79, "brass"),   // G5
          m(14.5, 77, "ceramic"), // F5
          m(15.0, 75, "ceramic"), // Eb5
          m(16.0, 74, "ceramic"), // D5
          m(17.5, 72, "marimba"), // C5
          m(18.5, 70, "marimba"), // Bb4
          m(19.5, 69, "marimba"), // A4
          m(20.5, 66, "brass"),   // F#4
          m(21.5, 67, "ceramic"), // G4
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
          m(0.0, 43, "bass"),  // G2
          m(1.5, 50, "bass"),  // D3
          m(3.0, 55, "bass"),  // G3
          m(4.0, 36, "bass"),  // C2
          m(5.5, 48, "bass"),  // C3
          m(7.0, 51, "bass"),  // Eb3
          m(8.0, 41, "bass"),  // F2
          m(9.5, 48, "bass"),  // C3
          m(11.0, 53, "bass"), // F3
          m(12.0, 46, "bass"), // Bb2
          m(13.5, 53, "bass"), // F3
          m(15.0, 58, "bass"), // Bb3
          m(16.0, 39, "bass"), // Eb2
          m(17.5, 46, "bass"), // Bb2
          m(19.0, 38, "bass"), // D2
          m(20.5, 45, "bass"), // A2
          m(22.0, 43, "bass"), // G2
        ],
      },
    ],
  },
  {
    id: "interstellar_chase",
    category: "piano",
    titleEn: "Interstellar (Cornfield Chase)",
    titleVi: "Interstellar · Cornfield Chase",
    composer: "Hans Zimmer",
    subtitleEn: "Hypnotic ascending cosmic arpeggios in crystal Celesta over deep felt pedal bass",
    subtitleVi: "Vòng arpeggio vũ trụ Hans Zimmer bằng Chuông Pha Lê & Piano Dạ Trầm",
    bpm: 104,
    scaleId: "a_minor9",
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
        defaultInstrument: "celesta",
        notes: [
          m(0.0, 69, "ceramic"), // A4
          m(0.5, 76, "ceramic"), // E5
          m(1.0, 69, "ceramic"), // A4
          m(1.5, 76, "ceramic"), // E5
          m(2.5, 71, "ceramic"), // B4
          m(3.0, 76, "ceramic"), // E5
          m(3.5, 71, "ceramic"), // B4
          m(4.0, 76, "ceramic"), // E5
          m(5.0, 72, "ceramic"), // C5
          m(5.5, 76, "ceramic"), // E5
          m(6.0, 72, "ceramic"), // C5
          m(6.5, 76, "ceramic"), // E5
          m(7.5, 74, "brass"),   // D5
          m(8.0, 76, "ceramic"), // E5
          m(9.0, 74, "brass"),   // D5
          m(9.5, 72, "ceramic"), // C5
          m(10.5, 71, "marimba"), // B4
          m(12.0, 69, "ceramic"), // A4
          m(12.5, 76, "ceramic"), // E5
          m(13.5, 79, "brass"),   // G5
          m(14.0, 76, "ceramic"), // E5
          m(15.0, 77, "brass"),   // F5
          m(15.5, 76, "ceramic"), // E5
          m(16.5, 74, "ceramic"), // D5
          m(17.5, 72, "ceramic"), // C5
          m(18.5, 71, "marimba"), // B4
          m(19.5, 69, "marimba"), // A4
          m(20.5, 76, "ceramic"), // E5
          m(21.5, 79, "brass"),   // G5
          m(22.5, 81, "brass"),   // A5
          m(24.0, 79, "ceramic"), // G5
          m(25.0, 77, "ceramic"), // F5
          m(26.0, 76, "ceramic"), // E5
          m(27.0, 74, "marimba"), // D5
          m(28.0, 72, "marimba"), // C5
          m(29.5, 71, "marimba"), // B4
          m(30.5, 69, "ceramic"), // A4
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
          m(0.0, 41, "bass"),  // F2
          m(2.0, 48, "bass"),  // C3
          m(4.0, 43, "bass"),  // G2
          m(6.0, 50, "bass"),  // D3
          m(8.0, 45, "bass"),  // A2
          m(10.0, 52, "bass"), // E3
          m(12.0, 40, "bass"), // E2
          m(14.0, 47, "bass"), // B2
          m(16.0, 41, "bass"), // F2
          m(18.0, 48, "bass"), // C3
          m(20.0, 43, "bass"), // G2
          m(22.0, 50, "bass"), // D3
          m(24.0, 45, "bass"), // A2
          m(26.0, 52, "bass"), // E3
          m(28.0, 40, "bass"), // E2
          m(30.0, 45, "bass"), // A2
        ],
      },
    ],
  },
  {
    id: "faded_alan_walker",
    category: "western",
    titleEn: "Faded",
    titleVi: "Faded (Alan Walker)",
    composer: "Alan Walker · EDM / Piano",
    subtitleEn: "Atmospheric piano intro building into an anthemic Synth Lead drop & Sub Bass",
    subtitleVi: "Mở đầu Piano huyền ảo chuyển tiếp Drop Synth Lead cùng Sub Bass & Trống EDM",
    bpm: 92,
    scaleId: "f_lydian",
    loopBeats: 32,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -185,
        startX: -115,
        maxX: 250,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "piano",
        notes: [
          m(0.0, 66, "ceramic", "piano"),      // F#4
          m(1.0, 66, "ceramic", "piano"),      // F#4
          m(2.0, 66, "ceramic", "piano"),      // F#4
          m(3.0, 70, "ceramic", "piano"),      // A#4
          m(4.0, 75, "brass", "piano"),        // D#5
          m(5.0, 75, "brass", "piano"),        // D#5
          m(6.0, 75, "brass", "piano"),        // D#5
          m(7.0, 73, "ceramic", "piano"),      // C#5
          m(8.0, 70, "marimba", "piano"),      // A#4
          m(9.0, 70, "marimba", "piano"),      // A#4
          m(10.0, 70, "marimba", "piano"),     // A#4
          m(11.0, 70, "marimba", "piano"),     // A#4
          m(12.0, 65, "marimba", "piano"),     // F4
          m(13.0, 65, "marimba", "piano"),     // F4
          m(14.0, 65, "marimba", "piano"),     // F4
          m(15.0, 63, "marimba", "piano"),     // D#4
          // EDM Synth Drop section
          m(16.0, 78, "brass", "synthLead"),   // F#5
          m(17.0, 78, "brass", "synthLead"),   // F#5
          m(18.0, 78, "brass", "synthLead"),   // F#5
          m(19.0, 82, "brass", "synthLead"),   // A#5
          m(20.0, 75, "ceramic", "synthLead"), // D#5
          m(21.0, 75, "ceramic", "synthLead"), // D#5
          m(22.0, 75, "ceramic", "synthLead"), // D#5
          m(23.0, 73, "ceramic", "synthLead"), // C#5
          m(24.0, 70, "marimba", "synthLead"), // A#4
          m(25.0, 70, "marimba", "synthLead"), // A#4
          m(26.0, 73, "ceramic", "synthLead"), // C#5
          m(27.0, 70, "marimba", "synthLead"), // A#4
          m(28.0, 68, "marimba", "synthLead"), // G#4
          m(29.0, 66, "ceramic", "synthLead"), // F#4
          m(30.0, 63, "marimba", "synthLead"), // D#4
        ],
      },
      {
        id: "perc",
        trackChannel: "perc",
        minX: 315,
        startX: 380,
        maxX: 735,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "bass",
        notes: [
          d(0.0, "shaker", "marimba", "SHK"),
          d(2.0, "clap", "marimba", "CLAP"),
          d(4.0, "shaker", "marimba", "SHK"),
          d(6.0, "clap", "marimba", "CLAP"),
          d(8.0, "kick", "bass", "KICK"),
          d(10.0, "clap", "marimba", "CLAP"),
          d(12.0, "kick", "bass", "KICK"),
          d(14.0, "snare", "brass", "SNARE"),
          d(16.0, "kick", "bass", "KICK"),
          d(17.0, "hihat_closed", "ceramic", "HAT"),
          d(18.0, "clap", "marimba", "CLAP"),
          d(19.0, "hihat_closed", "ceramic", "HAT"),
          d(20.0, "kick", "bass", "KICK"),
          d(21.0, "hihat_closed", "ceramic", "HAT"),
          d(22.0, "clap", "marimba", "CLAP"),
          d(23.0, "hihat_open", "ceramic", "OHAT"),
          d(24.0, "kick", "bass", "KICK"),
          d(25.0, "hihat_closed", "ceramic", "HAT"),
          d(26.0, "clap", "marimba", "CLAP"),
          d(27.0, "hihat_closed", "ceramic", "HAT"),
          d(28.0, "kick", "bass", "KICK"),
          d(29.0, "hihat_closed", "ceramic", "HAT"),
          d(30.0, "clap", "marimba", "CLAP"),
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 800,
        startX: 865,
        maxX: 1220,
        startY: 132,
        stepX: 132,
        dropPerHit: 48,
        barLen: 70,
        defaultInstrument: "subBass",
        notes: [
          m(0.0, 39, "bass"),  // D#2
          m(4.0, 35, "bass"),  // B1
          m(8.0, 42, "bass"),  // F#2
          m(12.0, 37, "bass"), // C#2
          m(16.0, 39, "bass"), // D#2
          m(18.0, 51, "bass"), // D#3
          m(20.0, 35, "bass"), // B1
          m(22.0, 47, "bass"), // B2
          m(24.0, 42, "bass"), // F#2
          m(26.0, 54, "bass"), // F#3
          m(28.0, 37, "bass"), // C#2
          m(30.0, 49, "bass"), // C#3
        ],
      },
    ],
  },
  {
    id: "shape_of_you",
    category: "western",
    titleEn: "Shape of You",
    titleVi: "Shape of You (Ed Sheeran)",
    composer: "Ed Sheeran · Pop Groove",
    subtitleEn: "Iconic syncopated Kalimba hook layered with tropical percussion & Sub Bass",
    subtitleVi: "Riff Kalimba bắt tai kinh điển kết hợp nhịp trống Dancehall & Sub Bass",
    bpm: 96,
    scaleId: "a_minor9",
    loopBeats: 16,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -185,
        startX: -115,
        maxX: 250,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "kalimba",
        notes: [
          m(0.0, 61, "marimba"),  // C#4
          m(0.75, 64, "ceramic"), // E4
          m(1.5, 61, "marimba"),  // C#4
          m(2.0, 61, "marimba"),  // C#4
          m(2.75, 64, "ceramic"), // E4
          m(3.5, 61, "marimba"),  // C#4
          m(4.0, 61, "marimba"),  // C#4
          m(4.75, 64, "ceramic"), // E4
          m(5.5, 61, "marimba"),  // C#4
          m(6.0, 63, "brass"),    // D#4
          m(6.75, 61, "marimba"), // C#4
          m(7.5, 59, "marimba"),  // B3
          m(8.0, 61, "marimba"),  // C#4
          m(8.75, 64, "ceramic"), // E4
          m(9.5, 61, "marimba"),  // C#4
          m(10.0, 61, "marimba"), // C#4
          m(10.75, 64, "ceramic"), // E4
          m(11.5, 61, "marimba"), // C#4
          m(12.0, 61, "marimba"), // C#4
          m(12.75, 64, "ceramic"), // E4
          m(13.5, 61, "marimba"), // C#4
          m(14.0, 63, "brass"),   // D#4
          m(14.75, 61, "marimba"), // C#4
        ],
      },
      {
        id: "perc",
        trackChannel: "perc",
        minX: 315,
        startX: 380,
        maxX: 735,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "bass",
        notes: [
          d(0.0, "kick", "bass", "KICK"),
          d(1.0, "shaker", "marimba", "SHK"),
          d(1.5, "clap", "marimba", "CLAP"),
          d(2.0, "kick", "bass", "KICK"),
          d(3.0, "shaker", "marimba", "SHK"),
          d(3.5, "clap", "marimba", "CLAP"),
          d(4.0, "kick", "bass", "KICK"),
          d(5.0, "shaker", "marimba", "SHK"),
          d(5.5, "clap", "marimba", "CLAP"),
          d(6.0, "kick", "bass", "KICK"),
          d(7.0, "hihat_closed", "ceramic", "HAT"),
          d(7.5, "snare", "brass", "SNARE"),
          d(8.0, "kick", "bass", "KICK"),
          d(9.0, "shaker", "marimba", "SHK"),
          d(9.5, "clap", "marimba", "CLAP"),
          d(10.0, "kick", "bass", "KICK"),
          d(11.0, "shaker", "marimba", "SHK"),
          d(11.5, "clap", "marimba", "CLAP"),
          d(12.0, "kick", "bass", "KICK"),
          d(13.0, "shaker", "marimba", "SHK"),
          d(13.5, "clap", "marimba", "CLAP"),
          d(14.0, "kick", "bass", "KICK"),
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 800,
        startX: 865,
        maxX: 1220,
        startY: 132,
        stepX: 132,
        dropPerHit: 48,
        barLen: 70,
        defaultInstrument: "subBass",
        notes: [
          m(0.0, 37, "bass"),  // C#2
          m(2.0, 49, "bass"),  // C#3
          m(4.0, 42, "bass"),  // F#2
          m(6.0, 49, "bass"),  // C#3
          m(8.0, 45, "bass"),  // A2
          m(10.0, 52, "bass"), // E3
          m(12.0, 47, "bass"), // B2
          m(14.0, 49, "bass"), // C#3
        ],
      },
    ],
  },
  {
    id: "viva_la_vida",
    category: "western",
    titleEn: "Viva La Vida",
    titleVi: "Viva La Vida (Coldplay)",
    composer: "Coldplay · Symphonic Rock",
    subtitleEn: "Triumphant Chamber Strings anthem propelled by marching orchestral drums",
    subtitleVi: "Dàn dây giao hưởng rộn ràng hòa nhịp trống hành khúc đặc trưng Coldplay",
    bpm: 108,
    scaleId: "f_lydian",
    loopBeats: 32,
    chains: [
      {
        id: "melody",
        trackChannel: "melody",
        minX: -185,
        startX: -115,
        maxX: 250,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "strings",
        notes: [
          m(0.0, 68, "marimba"),  // Ab4
          m(1.0, 68, "marimba"),  // Ab4
          m(2.0, 68, "marimba"),  // Ab4
          m(3.0, 68, "marimba"),  // Ab4
          m(4.0, 70, "ceramic"),  // Bb4
          m(5.0, 67, "marimba"),  // G4
          m(6.0, 67, "marimba"),  // G4
          m(7.0, 67, "marimba"),  // G4
          m(8.0, 68, "marimba"),  // Ab4
          m(9.5, 70, "ceramic"),  // Bb4
          m(11.0, 72, "ceramic"), // C5
          m(12.0, 68, "marimba"), // Ab4
          m(13.5, 67, "marimba"), // G4
          m(15.0, 65, "marimba"), // F4
          m(16.0, 75, "brass"),   // Eb5
          m(17.0, 75, "brass"),   // Eb5
          m(18.0, 73, "ceramic"), // Db5
          m(19.0, 72, "ceramic"), // C5
          m(20.0, 70, "ceramic"), // Bb4
          m(21.0, 68, "marimba"), // Ab4
          m(22.5, 70, "ceramic"), // Bb4
          m(24.0, 72, "ceramic"), // C5
          m(25.0, 73, "ceramic"), // Db5
          m(26.0, 72, "ceramic"), // C5
          m(27.0, 70, "marimba"), // Bb4
          m(28.0, 68, "marimba"), // Ab4
          m(29.5, 68, "brass"),   // Ab4
        ],
      },
      {
        id: "perc",
        trackChannel: "perc",
        minX: 315,
        startX: 380,
        maxX: 735,
        startY: 132,
        stepX: 128,
        dropPerHit: 48,
        barLen: 60,
        defaultInstrument: "bass",
        notes: [
          d(0.0, "kick", "bass", "KICK"),
          d(2.0, "kick", "bass", "KICK"),
          d(3.0, "snare", "brass", "SNARE"),
          d(4.0, "kick", "bass", "KICK"),
          d(6.0, "kick", "bass", "KICK"),
          d(7.0, "clap", "marimba", "CLAP"),
          d(8.0, "kick", "bass", "KICK"),
          d(10.0, "kick", "bass", "KICK"),
          d(11.0, "snare", "brass", "SNARE"),
          d(12.0, "kick", "bass", "KICK"),
          d(14.0, "kick", "bass", "KICK"),
          d(15.0, "clap", "marimba", "CLAP"),
          d(16.0, "kick", "bass", "KICK"),
          d(18.0, "clap", "marimba", "CLAP"),
          d(19.0, "kick", "bass", "KICK"),
          d(20.0, "kick", "bass", "KICK"),
          d(22.0, "clap", "marimba", "CLAP"),
          d(24.0, "kick", "bass", "KICK"),
          d(26.0, "clap", "marimba", "CLAP"),
          d(27.0, "kick", "bass", "KICK"),
          d(28.0, "kick", "bass", "KICK"),
          d(30.0, "snare", "brass", "SNARE"),
        ],
      },
      {
        id: "bass",
        trackChannel: "bass",
        minX: 800,
        startX: 865,
        maxX: 1220,
        startY: 132,
        stepX: 132,
        dropPerHit: 48,
        barLen: 70,
        defaultInstrument: "bass",
        notes: [
          m(0.0, 49, "bass"),  // Db3
          m(2.0, 49, "bass"),  // Db3
          m(4.0, 51, "bass"),  // Eb3
          m(6.0, 51, "bass"),  // Eb3
          m(8.0, 44, "bass"),  // Ab2
          m(10.0, 44, "bass"), // Ab2
          m(12.0, 41, "bass"), // F2
          m(14.0, 41, "bass"), // F2
          m(16.0, 49, "bass"), // Db3
          m(18.0, 49, "bass"), // Db3
          m(20.0, 51, "bass"), // Eb3
          m(22.0, 51, "bass"), // Eb3
          m(24.0, 44, "bass"), // Ab2
          m(26.0, 44, "bass"), // Ab2
          m(28.0, 41, "bass"), // F2
          m(30.0, 44, "bass"), // Ab2
        ],
      },
    ],
  },
  {
    id: "moonlight_sonata",
    category: "classical",
    titleEn: "Moonlight Sonata",
    titleVi: "Moonlight Sonata (Beethoven)",
    composer: "L. v. Beethoven",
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
          m(0.0, 56, "marimba"), // G#3
          m(0.5, 61, "marimba"), // C#4
          m(1.0, 64, "ceramic"), // E4
          m(1.5, 56, "marimba"), // G#3
          m(2.0, 61, "marimba"), // C#4
          m(2.5, 64, "ceramic"), // E4
          m(3.0, 56, "marimba"), // G#3
          m(3.5, 61, "marimba"), // C#4
          m(4.0, 64, "ceramic"), // E4
          m(5.0, 68, "brass"),   // G#4
          m(6.5, 68, "brass"),   // G#4
          m(7.5, 69, "ceramic"), // A4
          m(8.5, 68, "brass"),   // G#4
          m(9.5, 66, "marimba"), // F#4
          m(10.5, 71, "ceramic"), // B4
          m(11.5, 64, "marimba"), // E4
          m(12.5, 57, "marimba"), // A3
          m(13.0, 61, "marimba"), // C#4
          m(13.5, 66, "ceramic"), // F#4
          m(14.5, 68, "brass"),   // G#4
          m(15.5, 66, "marimba"), // F#4
          m(16.5, 64, "marimba"), // E4
          m(17.5, 63, "marimba"), // D#4
          m(18.5, 61, "marimba"), // C#4
          m(20.0, 64, "ceramic"), // E4
          m(21.0, 63, "marimba"), // D#4
          m(22.0, 61, "ceramic"), // C#4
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
          m(0.0, 37, "bass"),  // C#2
          m(1.5, 49, "bass"),  // C#3
          m(3.0, 35, "bass"),  // B1
          m(4.5, 47, "bass"),  // B2
          m(6.0, 33, "bass"),  // A1
          m(7.5, 45, "bass"),  // A2
          m(9.0, 42, "bass"),  // F#2
          m(10.5, 54, "bass"), // F#3
          m(12.0, 44, "bass"), // G#2
          m(13.5, 56, "bass"), // G#3
          m(15.0, 39, "bass"), // D#2
          m(16.5, 51, "bass"), // D#3
          m(18.0, 44, "bass"), // G#2
          m(19.5, 56, "bass"), // G#3
          m(21.0, 37, "bass"), // C#2
          m(22.5, 49, "bass"), // C#3
        ],
      },
    ],
  },
];

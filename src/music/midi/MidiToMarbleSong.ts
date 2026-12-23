import type { DrumId, MelodicInstrumentId } from "../../audio/instruments/types.ts";
import { midiToName } from "../../audio/scales.ts";
import type { MarbleSongDef, SongHitNote, SongPhraseChain } from "../../data/marbleSongs.ts";
import type { MaterialType } from "../../engine/types.ts";
import { gmDrumMidiToDrumId, type ParsedMidiFile } from "./MidiParser.ts";

export interface SongNoteInput {
  beat: number;
  midi: number;
}

export interface DrumNoteInput {
  beat: number;
  drum: DrumId;
}

export interface CustomSongDraft {
  id: string;
  title: string;
  bpm: number;
  loopBeats: number;
  gridStep?: 0.25 | 0.5;
  leadVoice: MelodicInstrumentId;
  bassVoice: MelodicInstrumentId;
  /** Optional dedicated Vocal / Lyric lane (rendered with luminous white ceramic bars & coral marble) */
  vocalNotes?: SongNoteInput[];
  melodyNotes: SongNoteInput[];
  harmonyNotes?: SongNoteInput[];
  bassNotes: SongNoteInput[];
  drumNotes: DrumNoteInput[];
  createdAt: number;
}

const DRUM_PRIORITY: Record<DrumId, number> = {
  kick: 6,
  snare: 5,
  clap: 4,
  hihat_open: 3,
  hihat_closed: 2,
  shaker: 1,
};

function materialForMelodicMidi(midi: number, isBass: boolean): MaterialType {
  if (isBass || midi < 55) return "bass";
  if (midi >= 74) return "ceramic";
  if (midi >= 68 && (midi % 12 === 1 || midi % 12 === 3 || midi % 12 === 6 || midi % 12 === 8 || midi % 12 === 10)) {
    return "brass";
  }
  return "marimba";
}

function materialForDrum(drum: DrumId): MaterialType {
  if (drum === "kick") return "bass";
  if (drum === "snare") return "brass";
  if (drum === "hihat_closed" || drum === "hihat_open") return "ceramic";
  return "marimba";
}

function drumLabel(drum: DrumId): string {
  switch (drum) {
    case "kick":
      return "KICK";
    case "snare":
      return "SNARE";
    case "clap":
      return "CLAP";
    case "hihat_closed":
      return "HAT";
    case "hihat_open":
      return "OHAT";
    case "shaker":
      return "SHK";
  }
}

function quantizeAndReduceMelodic(
  notes: SongNoteInput[],
  loopBeats: number,
  step: number,
  pickMode: "highest" | "lowest"
): SongNoteInput[] {
  const slots = new Map<number, number>();
  for (const n of notes) {
    const q = Math.round(n.beat / step) * step;
    if (q < 0 || q >= loopBeats - 1e-6) continue;
    const key = Math.round(q * 100);
    const prev = slots.get(key);
    if (prev === undefined) {
      slots.set(key, n.midi);
    } else if (pickMode === "highest" ? n.midi > prev : n.midi < prev) {
      slots.set(key, n.midi);
    }
  }
  return Array.from(slots.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([k, midi]) => ({ beat: k / 100, midi }));
}

function quantizeAndReduceDrums(
  notes: DrumNoteInput[],
  loopBeats: number,
  step: number
): DrumNoteInput[] {
  const slots = new Map<number, DrumId>();
  for (const n of notes) {
    const q = Math.round(n.beat / step) * step;
    if (q < 0 || q >= loopBeats - 1e-6) continue;
    const key = Math.round(q * 100);
    const prev = slots.get(key);
    if (prev === undefined || DRUM_PRIORITY[n.drum] > DRUM_PRIORITY[prev]) {
      slots.set(key, n.drum);
    }
  }
  return Array.from(slots.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([k, drum]) => ({ beat: k / 100, drum }));
}

/**
 * Keep ONE continuous marble chain per musical lane whenever possible so balls travel
 * top-to-bottom in parallel without vanishing mid-song. Only if consecutive notes are
 * faster than ~0.27s (1/16th bursts) do we interleave onto a parallel dancer lane.
 */
function partitionContinuousChains(
  notes: SongHitNote[],
  bpm: number
): SongHitNote[][] {
  if (notes.length === 0) return [];
  const minHopBeats = Math.max(0.45, (0.27 * bpm) / 60);
  const chains: SongHitNote[][] = [];

  for (const note of notes) {
    let placed = false;
    for (const ch of chains) {
      const last = ch[ch.length - 1];
      if (note.beat - last.beat >= minHopBeats - 1e-4) {
        ch.push(note);
        placed = true;
        break;
      }
    }
    if (!placed) {
      chains.push([note]);
    }
  }
  return chains;
}

function partitionVocalPhrases(
  notes: SongHitNote[],
  bpm: number
): SongHitNote[][] {
  if (notes.length === 0) return [];
  const minHopBeats = Math.max(0.45, (0.27 * bpm) / 60);
  const phraseBreakBeats = 4.0;
  const phrases: SongHitNote[][] = [];
  let current: SongHitNote[] = [];

  for (const note of notes) {
    if (current.length === 0) {
      current.push(note);
      continue;
    }
    const prev = current[current.length - 1];
    if (note.beat - prev.beat >= phraseBreakBeats - 1e-4) {
      phrases.push(current);
      current = [note];
      continue;
    }
    if (note.beat - prev.beat >= minHopBeats - 1e-4) {
      current.push(note);
    } else if ((note.midi ?? 0) > (prev.midi ?? 0)) {
      // Keep the stronger/higher vocal peak when two hits fall inside sub-0.27s
      current[current.length - 1] = note;
    }
  }
  if (current.length > 0) phrases.push(current);
  return phrases;
}

export function convertDraftToMarbleSong(draft: CustomSongDraft): MarbleSongDef {
  const bpm = Math.max(55, Math.min(168, Math.round(draft.bpm || 104)));
  const loopBeats = Math.max(4, Math.min(64, Math.round(draft.loopBeats || 16)));

  const vocalClean = quantizeAndReduceMelodic(draft.vocalNotes ?? [], loopBeats, 0.25, "highest");
  const hasVocal = vocalClean.length > 0;
  const vocalSlotMap = new Map<number, number>(vocalClean.map((n) => [Math.round(n.beat * 100), n.midi]));

  const melRaw = hasVocal
    ? draft.melodyNotes.filter((n) => {
        const slotKey = Math.round(Math.round(n.beat / 0.25) * 0.25 * 100);
        return vocalSlotMap.get(slotKey) !== n.midi;
      })
    : draft.melodyNotes;
  const melClean = quantizeAndReduceMelodic(melRaw, loopBeats, 0.25, "highest");
  const bassClean = quantizeAndReduceMelodic(draft.bassNotes, loopBeats, 0.25, "lowest");
  const melSlotMap = new Map<number, number>(melClean.map((n) => [Math.round(n.beat * 100), n.midi]));
  const bassSlotMap = new Map<number, number>(bassClean.map((n) => [Math.round(n.beat * 100), n.midi]));
  const harmonyRaw = (draft.harmonyNotes ?? []).filter((n) => {
    const slotKey = Math.round(Math.round(n.beat / 0.25) * 0.25 * 100);
    return (
      vocalSlotMap.get(slotKey) !== n.midi &&
      melSlotMap.get(slotKey) !== n.midi &&
      bassSlotMap.get(slotKey) !== n.midi
    );
  });
  const harmonyClean = quantizeAndReduceMelodic(harmonyRaw, loopBeats, 0.25, "lowest");
  const drumClean = quantizeAndReduceDrums(draft.drumNotes, loopBeats, 0.25);

  const harmonyVoice: MelodicInstrumentId =
    draft.leadVoice === "piano" ? "feltPiano" : draft.leadVoice;

  const vocalHitNotes: SongHitNote[] = vocalClean.map((n) => ({
    beat: n.beat,
    midi: n.midi,
    material: "ceramic",
    instrument: draft.leadVoice,
    label: midiToName(n.midi),
  }));

  // When a Vocal/Lyric lane is active, keep backing bars warm (marimba/brass) so luminous white
  // ceramic bars belong exclusively to the Vocal/Lyric melody.
  const melHitNotes: SongHitNote[] = melClean.map((n) => ({
    beat: n.beat,
    midi: n.midi,
    material: hasVocal
      ? (n.midi >= 70 ? "brass" : "marimba")
      : materialForMelodicMidi(n.midi, false),
    instrument: draft.leadVoice,
    label: midiToName(n.midi),
  }));

  const harmonyHitNotes: SongHitNote[] = harmonyClean.map((n) => ({
    beat: n.beat,
    midi: n.midi,
    material: hasVocal
      ? (n.midi >= 70 ? "brass" : "marimba")
      : materialForMelodicMidi(n.midi, false),
    instrument: harmonyVoice,
    label: midiToName(n.midi),
  }));

  const bassHitNotes: SongHitNote[] = bassClean.map((n) => ({
    beat: n.beat,
    midi: n.midi,
    material: "bass",
    instrument: draft.bassVoice,
    label: midiToName(n.midi),
  }));

  const drumHitNotes: SongHitNote[] = drumClean.map((n) => ({
    beat: n.beat,
    drum: n.drum,
    material: materialForDrum(n.drum),
    label: drumLabel(n.drum),
  }));

  const vocalPhrases = partitionVocalPhrases(vocalHitNotes, bpm);
  const melGroups = partitionContinuousChains(melHitNotes, bpm);
  const harmonyGroups = partitionContinuousChains(harmonyHitNotes, bpm);
  const drumGroups = partitionContinuousChains(drumHitNotes, bpm);
  const bassGroups = partitionContinuousChains(bassHitNotes, bpm);

  interface GroupEntry {
    id: string;
    kind: "vocal" | "mel" | "harmony" | "drum" | "bass";
    notes: SongHitNote[];
    defaultInstrument: MelodicInstrumentId;
    corridorSlot: number;
  }

  const activeGroups: GroupEntry[] = [];
  if (hasVocal) {
    // Lane Slot 0: All vocal phrase chains share one vertical corridor (non-overlapping in time)
    vocalPhrases.slice(0, 4).forEach((phrase, idx) => {
      activeGroups.push({
        id: idx === 0 ? "vocal" : `vocal_${idx + 1}`,
        kind: "vocal",
        notes: phrase,
        defaultInstrument: draft.leadVoice,
        corridorSlot: 0,
      });
    });

    // Auto-compact backing lanes for clean 9:16 framing when Vocal/Lyric is active:
    // Bass + 1 primary accompaniment lane (Melody or Harmony fallback) + optional Drums
    let nextSlot = 1;
    if (bassGroups.length > 0) {
      activeGroups.push({
        id: "bass",
        kind: "bass",
        notes: bassGroups[0],
        defaultInstrument: draft.bassVoice,
        corridorSlot: nextSlot++,
      });
    }
    if (melGroups.length > 0) {
      activeGroups.push({
        id: "melody",
        kind: "mel",
        notes: melGroups[0],
        defaultInstrument: draft.leadVoice,
        corridorSlot: nextSlot++,
      });
    } else if (harmonyGroups.length > 0) {
      activeGroups.push({
        id: "harmony",
        kind: "harmony",
        notes: harmonyGroups[0],
        defaultInstrument: harmonyVoice,
        corridorSlot: nextSlot++,
      });
    }
    if (drumGroups.length > 0) {
      activeGroups.push({
        id: "perc",
        kind: "drum",
        notes: drumGroups[0],
        defaultInstrument: "bass",
        corridorSlot: nextSlot++,
      });
    }
  } else {
    let nextSlot = 0;
    melGroups.slice(0, 2).forEach((g, idx) => {
      activeGroups.push({
        id: idx === 0 ? "melody" : `melody_${idx}`,
        kind: "mel",
        notes: g,
        defaultInstrument: draft.leadVoice,
        corridorSlot: nextSlot++,
      });
    });
    if (bassGroups.length > 0) {
      activeGroups.push({
        id: "bass",
        kind: "bass",
        notes: bassGroups[0],
        defaultInstrument: draft.bassVoice,
        corridorSlot: nextSlot++,
      });
    }
    if (drumGroups.length > 0) {
      activeGroups.push({
        id: "perc",
        kind: "drum",
        notes: drumGroups[0],
        defaultInstrument: "bass",
        corridorSlot: nextSlot++,
      });
    }
    if (harmonyGroups.length > 0) {
      activeGroups.push({
        id: "harmony",
        kind: "harmony",
        notes: harmonyGroups[0],
        defaultInstrument: harmonyVoice,
        corridorSlot: nextSlot++,
      });
    } else if (harmonyGroups.length > 1 && activeGroups.length < 5) {
      // On fast solo-piano tracks with no drums, allow a 2nd harmony dancer ball!
      activeGroups.push({
        id: "harmony_1",
        kind: "harmony",
        notes: harmonyGroups[1],
        defaultInstrument: harmonyVoice,
        corridorSlot: nextSlot++,
      });
    }
  }

  // Fallback if completely empty draft
  if (activeGroups.length === 0) {
    activeGroups.push({
      id: "melody",
      kind: "mel",
      defaultInstrument: draft.leadVoice,
      corridorSlot: 0,
      notes: [
        { beat: 0, midi: 60, material: "marimba", instrument: draft.leadVoice, label: "C4" },
        { beat: 1, midi: 64, material: "marimba", instrument: draft.leadVoice, label: "E4" },
        { beat: 2, midi: 67, material: "ceramic", instrument: draft.leadVoice, label: "G4" },
        { beat: 3, midi: 72, material: "ceramic", instrument: draft.leadVoice, label: "C5" },
      ],
    });
  }

  // Separate non-overlapping vertical gravity-zigzag lanes packed cleanly around x=500
  // so all parallel marbles always stay clearly visible side-by-side on one row in one screen
  const maxSlot = activeGroups.reduce((m, g) => Math.max(m, g.corridorSlot), 0);
  const laneCount = Math.max(1, maxSlot + 1);
  const laneGap = laneCount >= 4 ? 36 : laneCount === 3 ? 44 : 48;
  const totalW =
    laneCount >= 4 ? 1040 : laneCount === 3 ? 860 : laneCount === 2 ? 620 : 420;
  const startOriginX = Math.round(500 - totalW * 0.5);
  const laneW = (totalW - laneGap * (laneCount - 1)) / laneCount;
  const chains: SongPhraseChain[] = activeGroups.map((g) => {
    const minX = Math.round(startOriginX + g.corridorSlot * (laneW + laneGap));
    const maxX = Math.round(minX + laneW);
    const startX = Math.round(minX + Math.min(64, laneW * 0.22));
    return {
      id: g.id,
      trackChannel: `lane_${g.id}`,
      minX,
      startX,
      maxX,
      startY: 132,
      stepX: Math.round(Math.min(118, Math.max(84, laneW * 0.36))),
      dropPerHit: 46,
      barLen: g.kind === "bass" ? 66 : g.kind === "harmony" ? 56 : g.kind === "vocal" ? 64 : 60,
      defaultInstrument: g.defaultInstrument,
      notes: g.notes,
    };
  });

  return {
    id: draft.id,
    titleEn: draft.title || "Custom Song",
    titleVi: draft.title || "Bài nhạc tự tạo",
    composer: "Player Studio",
    category: "piano",
    subtitleEn: `${bpm} BPM · ${loopBeats} beats`,
    subtitleVi: `${bpm} BPM · ${loopBeats} phách`,
    bpm,
    scaleId: "a_minor9",
    loopBeats,
    chains,
  };
}

export interface MidiImportOptions {
  title?: string;
  leadTrackIndex?: number | null;
  bassTrackIndex?: number | null;
  drumTrackIndex?: number | null;
  startBeat?: number;
  loopBeats?: number;
  quantizeStep?: 0.5 | 0.25;
  leadVoice?: MelodicInstrumentId;
  bassVoice?: MelodicInstrumentId;
}

export function autoPickMidiTrackRoles(parsed: ParsedMidiFile): {
  leadTrackIndex: number | null;
  bassTrackIndex: number | null;
  drumTrackIndex: number | null;
} {
  const drumTrack = parsed.tracks.find((t) => t.isPercussion) ?? null;
  const melodicTracks = parsed.tracks.filter((t) => !t.isPercussion);

  let leadTrackIndex: number | null = null;
  let bassTrackIndex: number | null = null;

  if (melodicTracks.length === 1) {
    leadTrackIndex = melodicTracks[0].index;
  } else if (melodicTracks.length >= 2) {
    const byAvgDesc = [...melodicTracks].sort((a, b) => b.avgMidi - a.avgMidi);
    leadTrackIndex = byAvgDesc[0].index;
    const lowCandidate = byAvgDesc[byAvgDesc.length - 1];
    if (lowCandidate.index !== leadTrackIndex && lowCandidate.avgMidi < 60) {
      bassTrackIndex = lowCandidate.index;
    }
  }

  return {
    leadTrackIndex,
    bassTrackIndex,
    drumTrackIndex: drumTrack ? drumTrack.index : null,
  };
}

export function midiToCustomSongDraft(
  parsed: ParsedMidiFile,
  opts: MidiImportOptions = {}
): CustomSongDraft {
  const autoRoles = autoPickMidiTrackRoles(parsed);
  const leadIdx =
    opts.leadTrackIndex !== undefined ? opts.leadTrackIndex : autoRoles.leadTrackIndex;
  const bassIdx =
    opts.bassTrackIndex !== undefined ? opts.bassTrackIndex : autoRoles.bassTrackIndex;
  const drumIdx =
    opts.drumTrackIndex !== undefined ? opts.drumTrackIndex : autoRoles.drumTrackIndex;

  const startBeat = Math.max(0, opts.startBeat ?? 0);
  const loopBeats = Math.max(4, Math.min(64, opts.loopBeats ?? 16));
  const step = opts.quantizeStep ?? 0.5;

  const collectMelodic = (trackIdx: number | null, mode: "highest" | "lowest"): SongNoteInput[] => {
    if (trackIdx === null) return [];
    const track = parsed.tracks.find((t) => t.index === trackIdx);
    if (!track) return [];
    const sliced: SongNoteInput[] = [];
    for (const n of track.notes) {
      const rel = n.startBeat - startBeat;
      if (rel >= -0.05 && rel < loopBeats - 0.05) {
        sliced.push({
          beat: Math.max(0, rel),
          midi: n.midi,
        });
      }
    }
    return quantizeAndReduceMelodic(sliced, loopBeats, step, mode);
  };

  let melodyNotes = collectMelodic(leadIdx, "highest");
  let bassNotes = collectMelodic(bassIdx, "lowest");
  let harmonyNotes: SongNoteInput[] = [];

  // Extract inner chord/harmony voices from the lead track (and split bass on single-track piano MIDIs)
  if (leadIdx !== null) {
    const leadTrack = parsed.tracks.find((t) => t.index === leadIdx);
    if (leadTrack) {
      const highOnly: SongNoteInput[] = [];
      const lowOnly: SongNoteInput[] = [];
      for (const n of leadTrack.notes) {
        const rel = n.startBeat - startBeat;
        if (rel >= -0.05 && rel < loopBeats - 0.05) {
          if (n.midi < 55) lowOnly.push({ beat: Math.max(0, rel), midi: n.midi });
          else highOnly.push({ beat: Math.max(0, rel), midi: n.midi });
        }
      }
      if (bassIdx === null && highOnly.length > 0 && lowOnly.length >= 3) {
        melodyNotes = quantizeAndReduceMelodic(highOnly, loopBeats, step, "highest");
        bassNotes = quantizeAndReduceMelodic(lowOnly, loopBeats, step, "lowest");
      }

      const melBySlot = new Map<number, number>(
        melodyNotes.map((m) => [Math.round(m.beat * 100), m.midi])
      );
      const innerRaw: SongNoteInput[] = [];
      for (const n of highOnly) {
        const q = Math.round(n.beat / step) * step;
        const slotKey = Math.round(q * 100);
        const topMidi = melBySlot.get(slotKey);
        if (topMidi !== undefined && topMidi - n.midi >= 2) {
          innerRaw.push({ beat: q, midi: n.midi });
        }
      }
      harmonyNotes = quantizeAndReduceMelodic(innerRaw, loopBeats, step, "highest");
    }
  }

  const drumNotesRaw: DrumNoteInput[] = [];
  if (drumIdx !== null) {
    const dTrack = parsed.tracks.find((t) => t.index === drumIdx);
    if (dTrack) {
      for (const n of dTrack.notes) {
        const rel = n.startBeat - startBeat;
        if (rel >= -0.05 && rel < loopBeats - 0.05) {
          drumNotesRaw.push({
            beat: Math.max(0, rel),
            drum: gmDrumMidiToDrumId(n.midi),
          });
        }
      }
    }
  }
  const drumNotes = quantizeAndReduceDrums(drumNotesRaw, loopBeats, step);

  return {
    id: `custom_${Date.now()}`,
    title: opts.title?.trim() || "Imported MIDI Song",
    bpm: parsed.bpm,
    loopBeats,
    gridStep: step,
    leadVoice: opts.leadVoice ?? "piano",
    bassVoice: opts.bassVoice ?? "bass",
    melodyNotes,
    harmonyNotes,
    bassNotes,
    drumNotes,
    createdAt: Date.now(),
  };
}

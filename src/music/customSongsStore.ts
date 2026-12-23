import type { MarbleSongDef } from "../data/marbleSongs.ts";
import {
  convertDraftToMarbleSong,
  type CustomSongDraft,
  type DrumNoteInput,
  type SongNoteInput,
} from "./midi/MidiToMarbleSong.ts";

export type { CustomSongDraft, DrumNoteInput, SongNoteInput };

const STORAGE_KEY = "orbital_chime_my_songs_v1";

export function loadCustomSongs(): CustomSongDraft[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CustomSongDraft[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomSong(draft: CustomSongDraft): CustomSongDraft[] {
  const existing = loadCustomSongs();
  const idx = existing.findIndex((s) => s.id === draft.id);
  const updated =
    idx >= 0
      ? existing.map((s) => (s.id === draft.id ? draft : s))
      : [draft, ...existing];
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota errors cleanly
    }
  }
  return updated;
}

export function deleteCustomSong(id: string): CustomSongDraft[] {
  const updated = loadCustomSongs().filter((s) => s.id !== id);
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore cleanly
    }
  }
  return updated;
}

export function exportCustomSongsJson(songs: CustomSongDraft[]): string {
  return JSON.stringify(
    {
      format: "orbital_chime_personal_songs_v1",
      exportedAt: new Date().toISOString(),
      songs,
    },
    null,
    2
  );
}

export function parseImportedSongsJson(rawText: string): CustomSongDraft[] {
  const parsed = JSON.parse(rawText) as unknown;
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { songs?: unknown[] }).songs)
      ? (parsed as { songs: unknown[] }).songs
      : [];
  const valid: CustomSongDraft[] = [];
  for (let i = 0; i < list.length && valid.length < 100; i++) {
    const item = list[i] as Partial<CustomSongDraft> | null;
    if (!item || typeof item !== "object") continue;
    const rawId = typeof item.id === "string" && item.id.trim() ? item.id.trim() : `import_${Date.now()}_${i}`;
    const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120) || `import_${Date.now()}_${i}`;
    const title = typeof item.title === "string" && item.title.trim() ? item.title.trim().slice(0, 120) : "Imported Song";
    const bpm = Math.max(40, Math.min(240, Math.round(Number(item.bpm) || 108)));
    const loopBeats = Math.max(4, Math.min(128, Math.round(Number(item.loopBeats) || 16)));
    valid.push({
      id: safeId,
      title,
      bpm,
      loopBeats,
      gridStep: item.gridStep === 0.25 ? 0.25 : 0.5,
      leadVoice: item.leadVoice ?? "piano",
      bassVoice: item.bassVoice ?? "bass",
      melodyNotes: Array.isArray(item.melodyNotes) ? item.melodyNotes.slice(0, 512) : [],
      vocalNotes: Array.isArray(item.vocalNotes) ? item.vocalNotes.slice(0, 512) : [],
      harmonyNotes: Array.isArray(item.harmonyNotes) ? item.harmonyNotes.slice(0, 512) : [],
      bassNotes: Array.isArray(item.bassNotes) ? item.bassNotes.slice(0, 512) : [],
      drumNotes: Array.isArray(item.drumNotes) ? item.drumNotes.slice(0, 512) : [],
      createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now() - i * 1000,
    });
  }
  return valid;
}

export function draftToMarbleSongDef(draft: CustomSongDraft): MarbleSongDef {
  return convertDraftToMarbleSong(draft);
}

export function marbleSongToDraft(song: MarbleSongDef): CustomSongDraft {
  const vocalNotes: SongNoteInput[] = [];
  const melodyNotes: SongNoteInput[] = [];
  const harmonyNotes: SongNoteInput[] = [];
  const bassNotes: SongNoteInput[] = [];
  const drumNotes: DrumNoteInput[] = [];
  let leadVoice = song.chains[0]?.defaultInstrument ?? "piano";
  let bassVoice: CustomSongDraft["bassVoice"] = "bass";
  let hasSixteenth = false;

  for (const chain of song.chains) {
    const chLower = chain.trackChannel.toLowerCase();
    const isVocal = chain.id === "vocal" || chain.id.startsWith("vocal_") || chLower.includes("vocal");
    const isBass = chLower.includes("bass");
    const isHarmony = chLower.includes("harmony");
    if (isBass && chain.defaultInstrument) {
      bassVoice = chain.defaultInstrument;
    } else if (!chLower.includes("perc") && !isHarmony && chain.defaultInstrument) {
      leadVoice = chain.defaultInstrument;
    }

    for (const n of chain.notes) {
      const frac4 = Math.abs(((n.beat * 4) % 2 + 2) % 2 - 1);
      if (frac4 < 0.08) hasSixteenth = true;
      if (n.drum) {
        drumNotes.push({ beat: n.beat, drum: n.drum });
      } else if (n.midi !== undefined) {
        if (isVocal) {
          vocalNotes.push({ beat: n.beat, midi: n.midi });
        } else if (isBass) {
          bassNotes.push({ beat: n.beat, midi: n.midi });
        } else if (isHarmony) {
          harmonyNotes.push({ beat: n.beat, midi: n.midi });
        } else {
          melodyNotes.push({ beat: n.beat, midi: n.midi });
        }
      }
    }
  }

  return {
    id: `remix_${song.id}_${Date.now()}`,
    title: `${song.titleEn} Remix`,
    bpm: song.bpm,
    loopBeats: Math.min(64, song.loopBeats),
    gridStep: hasSixteenth ? 0.25 : 0.5,
    leadVoice,
    bassVoice,
    vocalNotes,
    melodyNotes,
    harmonyNotes,
    bassNotes,
    drumNotes,
    createdAt: Date.now(),
  };
}

export function createBlankDraft(): CustomSongDraft {
  return {
    id: `custom_${Date.now()}`,
    title: "My Marble Melody",
    bpm: 108,
    loopBeats: 16,
    gridStep: 0.5,
    leadVoice: "piano",
    bassVoice: "bass",
    vocalNotes: [],
    melodyNotes: [
      { beat: 0, midi: 64 },
      { beat: 0.5, midi: 67 },
      { beat: 1, midi: 72 },
      { beat: 1.5, midi: 71 },
      { beat: 2, midi: 69 },
      { beat: 3, midi: 67 },
      { beat: 4, midi: 65 },
      { beat: 5, midi: 64 },
    ],
    harmonyNotes: [],
    bassNotes: [
      { beat: 0, midi: 48 },
      { beat: 2, midi: 43 },
      { beat: 4, midi: 41 },
      { beat: 6, midi: 43 },
    ],
    drumNotes: [
      { beat: 0, drum: "kick" },
      { beat: 1, drum: "clap" },
      { beat: 2, drum: "kick" },
      { beat: 3, drum: "snare" },
      { beat: 4, drum: "kick" },
      { beat: 5, drum: "clap" },
      { beat: 6, drum: "kick" },
      { beat: 7, drum: "hihat_closed" },
    ],
    createdAt: Date.now(),
  };
}

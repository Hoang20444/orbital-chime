import React, { useEffect, useMemo, useRef, useState } from "react";
import type { DrumId, MelodicInstrumentId } from "../audio/instruments/types.ts";
import { midiToFreq, midiToName } from "../audio/scales.ts";
import { synthEngine } from "../audio/synthEngine.ts";
import { MARBLE_SONGS, type MarbleSongDef } from "../data/marbleSongs.ts";
import type { WorldState } from "../engine/types.ts";
import type { Locale } from "../i18n.ts";
import { sculptMarbleSongAsync } from "../music/sculptAsync.ts";
import {
  analyzeAudioClipToDraft,
  extractWaveformPeaks,
  findAudioClimaxRegions,
  mixToMono,
  type AudioAnalysisResult,
  type ClimaxRegion,
  type ExtractionDensity,
  type ExtractionGridMode,
} from "../music/audio/AudioAnalyzer.ts";
import {
  createBlankDraft,
  draftToMarbleSongDef,
  marbleSongToDraft,
  type CustomSongDraft,
} from "../music/customSongsStore.ts";
import { parseMidiBuffer, type ParsedMidiFile } from "../music/midi/MidiParser.ts";
import {
  autoPickMidiTrackRoles,
  midiToCustomSongDraft,
} from "../music/midi/MidiToMarbleSong.ts";
import {
  saveOriginalAudioLocal,
  type LoadedOriginalAudio,
  type OriginalAudioMode,
} from "../music/originalAudioStore.ts";

interface SongStudioModalProps {
  locale: Locale;
  initialDraft?: CustomSongDraft | null;
  initialTab?: "compose" | "import";
  compactDuet?: boolean;
  onClose: () => void;
  onSaveDraft: (draft: CustomSongDraft) => void;
  onBuildSongWorld: (
    world: WorldState,
    song: MarbleSongDef,
    draft: CustomSongDraft,
    originalAudio?: LoadedOriginalAudio | null
  ) => void;
}

const LEAD_VOICES: { id: MelodicInstrumentId; labelEn: string; labelVi: string }[] = [
  { id: "piano", labelEn: "Piano", labelVi: "Piano" },
  { id: "feltPiano", labelEn: "Felt Piano", labelVi: "Piano Dạ" },
  { id: "harp", labelEn: "Harp", labelVi: "Đàn Hạc" },
  { id: "kalimba", labelEn: "Kalimba", labelVi: "Kalimba" },
  { id: "guitar", labelEn: "Acoustic Guitar", labelVi: "Guitar Mộc" },
  { id: "celesta", labelEn: "Celesta", labelVi: "Chuông Pha Lê" },
  { id: "electricPiano", labelEn: "E-Piano", labelVi: "E-Piano" },
  { id: "vibraphone", labelEn: "Vibraphone", labelVi: "Vibraphone" },
  { id: "strings", labelEn: "Strings", labelVi: "Đàn Dây" },
  { id: "koto", labelEn: "Koto", labelVi: "Koto" },
  { id: "marimba", labelEn: "Maple", labelVi: "Gỗ Maple" },
  { id: "ceramic", labelEn: "Ceramic", labelVi: "Men Gốm" },
  { id: "brass", labelEn: "Brass Bell", labelVi: "Chuông Đồng" },
  { id: "musicBox", labelEn: "Music Box", labelVi: "Hộp Nhạc" },
  { id: "synthLead", labelEn: "Synth Lead", labelVi: "Synth Lead" },
];

const BASS_VOICES: { id: MelodicInstrumentId; labelEn: string; labelVi: string }[] = [
  { id: "bass", labelEn: "Acoustic Bass", labelVi: "Bass Trầm" },
  { id: "piano", labelEn: "Piano Bass", labelVi: "Piano Trầm" },
  { id: "feltPiano", labelEn: "Felt Bass", labelVi: "Piano Dạ Trầm" },
  { id: "harp", labelEn: "Harp Arpeggio", labelVi: "Đàn Hạc Trầm" },
  { id: "subBass", labelEn: "Sub Bass", labelVi: "Sub Bass" },
];

const DRUM_ROWS: { id: DrumId; label: string }[] = [
  { id: "hihat_open", label: "OHAT" },
  { id: "hihat_closed", label: "HAT" },
  { id: "shaker", label: "SHK" },
  { id: "clap", label: "CLAP" },
  { id: "snare", label: "SNARE" },
  { id: "kick", label: "KICK" },
];

const KEYBOARD_MAP: Record<string, number> = {
  a: 60, // C4
  w: 61, // Db4
  s: 62, // D4
  e: 63, // Eb4
  d: 64, // E4
  f: 65, // F4
  t: 66, // F#4
  g: 67, // G4
  y: 68, // Ab4
  h: 69, // A4
  u: 70, // Bb4
  j: 71, // B4
  k: 72, // C5
  o: 73, // Db5
  l: 74, // D5
  p: 75, // Eb5
};

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

interface DecodedAudioState {
  buffer: AudioBuffer;
  rawBytes: ArrayBuffer;
  fileName: string;
  mimeType: string;
  mono: Float32Array;
  stereoChannels: [Float32Array, Float32Array] | null;
  peaks: number[];
  durationSec: number;
  title: string;
  climaxRegions: ClimaxRegion[];
}

function formatTimeSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

export const SongStudioModal: React.FC<SongStudioModalProps> = ({
  locale,
  initialDraft,
  initialTab = "compose",
  compactDuet = false,
  onClose,
  onSaveDraft,
  onBuildSongWorld,
}) => {
  const [tab, setTab] = useState<"compose" | "import">(initialTab);
  const [draft, setDraft] = useState<CustomSongDraft>(
    () => initialDraft ?? createBlankDraft()
  );
  const [lane, setLane] = useState<"vocal" | "melody" | "harmony" | "bass" | "drums">("melody");
  const [cursorStep, setCursorStep] = useState(0);
  const [keybdActive, setKeybdActive] = useState(true);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [playStep, setPlayStep] = useState<number | null>(null);

  // MP3 / Audio Import state
  const [decodedAudio, setDecodedAudio] = useState<DecodedAudioState | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioStartSec, setAudioStartSec] = useState(0);
  const [audioLoopBeats, setAudioLoopBeats] = useState(32);
  const [audioBpmOverride, setAudioBpmOverride] = useState<number | null>(null);
  const [audioGridMode, setAudioGridMode] = useState<ExtractionGridMode>("auto");
  const [audioDensity, setAudioDensity] = useState<ExtractionDensity>("balanced");
  const [audioSnapKey, setAudioSnapKey] = useState(true);
  const [vocalFocus, setVocalFocus] = useState(true);
  const [incVocal, setIncVocal] = useState(true);
  const [incMelody, setIncMelody] = useState(true);
  const [incHarmony, setIncHarmony] = useState(true);
  const [incBass, setIncBass] = useState(true);
  const [incDrumsMode, setIncDrumsMode] = useState<"auto" | boolean>("auto");
  const [bassVoiceTouched, setBassVoiceTouched] = useState(false);
  const [climaxIdx, setClimaxIdx] = useState(0);
  const [clipPlaying, setClipPlaying] = useState(false);
  const [extractedPlaying, setExtractedPlaying] = useState(false);
  const [importPlayBeat, setImportPlayBeat] = useState<number | null>(null);
  const [originalAudioMode, setOriginalAudioMode] =
    useState<OriginalAudioMode>("original_only");
  const clipSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const clipRafRef = useRef<number | null>(null);

  // Quiet fallback MIDI state if user drops a .mid file
  const [parsedMidi, setParsedMidi] = useState<ParsedMidiFile | null>(null);
  const [midiFileName, setMidiFileName] = useState<string>("");
  const [importError, setImportError] = useState<string | null>(null);
  const [leadTrackIdx, setLeadTrackIdx] = useState<number | null>(null);
  const [bassTrackIdx, setBassTrackIdx] = useState<number | null>(null);
  const [drumTrackIdx, setDrumTrackIdx] = useState<number | null>(null);
  const [midiStartBeat, setMidiStartBeat] = useState(0);
  const [midiLoopBeats, setMidiLoopBeats] = useState(32);
  const [midiQuantize, setMidiQuantize] = useState<0.5 | 0.25>(0.25);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopClipPlayback = () => {
    if (clipRafRef.current !== null) {
      window.cancelAnimationFrame(clipRafRef.current);
      clipRafRef.current = null;
    }
    if (clipSourceRef.current) {
      try {
        clipSourceRef.current.stop();
      } catch {
        // Ignore already stopped
      }
      clipSourceRef.current.disconnect();
      clipSourceRef.current = null;
    }
    setClipPlaying(false);
  };

  const stopAllImportPlayback = () => {
    stopClipPlayback();
    setExtractedPlaying(false);
    setImportPlayBeat(null);
  };

  useEffect(() => {
    return () => {
      stopClipPlayback();
    };
  }, []);

  const audioAnalysis: AudioAnalysisResult | null = useMemo(() => {
    if (!decodedAudio) return null;
    return analyzeAudioClipToDraft(decodedAudio.mono, decodedAudio.buffer.sampleRate, {
      title: decodedAudio.title,
      startSec: audioStartSec,
      loopBeats: audioLoopBeats,
      bpmOverride: audioBpmOverride ?? undefined,
      gridMode: audioGridMode,
      leadVoice: draft.leadVoice,
      bassVoice: bassVoiceTouched ? draft.bassVoice : undefined,
      density: audioDensity,
      snapToKey: audioSnapKey,
      includeMelody: incMelody,
      includeHarmony: incHarmony,
      includeBass: incBass,
      includeDrums: incDrumsMode,
      includeVocal: incVocal,
      vocalFocus,
      stereoChannels: decodedAudio.stereoChannels ?? undefined,
    });
  }, [
    decodedAudio,
    audioStartSec,
    audioLoopBeats,
    audioBpmOverride,
    audioGridMode,
    audioDensity,
    audioSnapKey,
    vocalFocus,
    incVocal,
    incMelody,
    incHarmony,
    incBass,
    incDrumsMode,
    draft.leadVoice,
    draft.bassVoice,
    bassVoiceTouched,
  ]);

  // Extracted Synth Playback (A/B Comparison in Import tab)
  useEffect(() => {
    if (!extractedPlaying || !audioAnalysis) {
      return;
    }
    synthEngine.unlock();
    const { draft: exDraft, usedGridStep } = audioAnalysis;
    const totalImportSteps = Math.max(1, Math.round(exDraft.loopBeats / usedGridStep));
    const intervalMs = Math.max(45, Math.round(((60 / exDraft.bpm) * usedGridStep) * 1000));
    const harmVoice: MelodicInstrumentId =
      exDraft.leadVoice === "piano" ? "feltPiano" : exDraft.leadVoice;
    let stepIdx = 0;

    const playImportStep = (step: number) => {
      const beat = Number((step * usedGridStep).toFixed(2));
      setImportPlayBeat(beat);
      for (const n of exDraft.vocalNotes ?? []) {
        if (Math.abs(n.beat - beat) < 0.05) {
          synthEngine.manager.playNote(exDraft.leadVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.84,
            duration: usedGridStep === 0.25 ? 0.34 : 0.46,
          });
        }
      }
      for (const n of exDraft.melodyNotes) {
        if (Math.abs(n.beat - beat) < 0.05) {
          synthEngine.manager.playNote(exDraft.leadVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.74,
            duration: usedGridStep === 0.25 ? 0.3 : 0.42,
          });
        }
      }
      for (const n of exDraft.harmonyNotes ?? []) {
        if (Math.abs(n.beat - beat) < 0.05) {
          synthEngine.manager.playNote(harmVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.56,
            duration: usedGridStep === 0.25 ? 0.34 : 0.46,
          });
        }
      }
      for (const n of exDraft.bassNotes) {
        if (Math.abs(n.beat - beat) < 0.05) {
          synthEngine.manager.playNote(exDraft.bassVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.72,
            duration: 0.55,
          });
        }
      }
      for (const d of exDraft.drumNotes) {
        if (Math.abs(d.beat - beat) < 0.05) {
          synthEngine.manager.playDrum(d.drum, { velocity: 0.74 });
        }
      }
    };

    playImportStep(0);
    const id = window.setInterval(() => {
      stepIdx += 1;
      if (stepIdx >= totalImportSteps) {
        stepIdx = 0;
      }
      playImportStep(stepIdx);
    }, intervalMs);

    return () => {
      window.clearInterval(id);
    };
  }, [extractedPlaying, audioAnalysis]);

  const stepGrid: 0.25 | 0.5 = draft.gridStep ?? 0.5;
  const totalCols = Math.max(8, Math.round(draft.loopBeats / stepGrid));

  // Stop preview on unmount
  useEffect(() => {
    if (!previewPlaying) {
      setPlayStep(null);
      return;
    }
    synthEngine.unlock();
    let stepIdx = 0;
    const intervalMs = Math.max(45, Math.round(((60 / draft.bpm) * stepGrid) * 1000));
    const harmVoice: MelodicInstrumentId =
      draft.leadVoice === "piano" ? "feltPiano" : draft.leadVoice;

    const playCol = (col: number) => {
      const beat = col * stepGrid;
      for (const n of draft.vocalNotes ?? []) {
        if (Math.abs(n.beat - beat) < 0.06) {
          synthEngine.manager.playNote(draft.leadVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.84,
            duration: stepGrid === 0.25 ? 0.32 : 0.42,
          });
        }
      }
      for (const n of draft.melodyNotes) {
        if (Math.abs(n.beat - beat) < 0.06) {
          synthEngine.manager.playNote(draft.leadVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.74,
            duration: stepGrid === 0.25 ? 0.28 : 0.36,
          });
        }
      }
      for (const n of draft.harmonyNotes ?? []) {
        if (Math.abs(n.beat - beat) < 0.06) {
          synthEngine.manager.playNote(harmVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.56,
            duration: stepGrid === 0.25 ? 0.34 : 0.42,
          });
        }
      }
      for (const n of draft.bassNotes) {
        if (Math.abs(n.beat - beat) < 0.06) {
          synthEngine.manager.playNote(draft.bassVoice, {
            freq: midiToFreq(n.midi),
            velocity: 0.76,
            duration: 0.48,
          });
        }
      }
      for (const d of draft.drumNotes) {
        if (Math.abs(d.beat - beat) < 0.06) {
          synthEngine.manager.playDrum(d.drum, { velocity: 0.78 });
        }
      }
    };

    setPlayStep(0);
    playCol(0);
    const id = window.setInterval(() => {
      stepIdx = (stepIdx + 1) % totalCols;
      setPlayStep(stepIdx);
      playCol(stepIdx);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [
    previewPlaying,
    draft.bpm,
    draft.leadVoice,
    draft.bassVoice,
    draft.vocalNotes,
    draft.melodyNotes,
    draft.harmonyNotes,
    draft.bassNotes,
    draft.drumNotes,
    stepGrid,
    totalCols,
  ]);

  // Computer keyboard piano entry when Compose tab is active & Keybd enabled
  useEffect(() => {
    if (tab !== "compose" || !keybdActive || lane === "drums") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const midi = KEYBOARD_MAP[e.key.toLowerCase()];
      if (midi === undefined) return;
      e.preventDefault();
      synthEngine.unlock();
      const targetMidi = lane === "bass" ? midi - 24 : midi;
      const voice =
        lane === "bass"
          ? draft.bassVoice
          : lane === "harmony" && draft.leadVoice === "piano"
            ? "feltPiano"
            : draft.leadVoice;
      synthEngine.manager.playNote(voice, {
        freq: midiToFreq(targetMidi),
        velocity: 0.76,
        duration: 0.35,
      });

      const beat = Number(((cursorStep % totalCols) * stepGrid).toFixed(2));
      setDraft((prev) => {
        if (lane === "vocal") {
          const rest = (prev.vocalNotes ?? []).filter((n) => Math.abs(n.beat - beat) > 0.04);
          return {
            ...prev,
            vocalNotes: [...rest, { beat, midi: targetMidi }].sort((a, b) => a.beat - b.beat),
          };
        }
        if (lane === "bass") {
          const rest = prev.bassNotes.filter((n) => Math.abs(n.beat - beat) > 0.04);
          return {
            ...prev,
            bassNotes: [...rest, { beat, midi: targetMidi }].sort((a, b) => a.beat - b.beat),
          };
        }
        if (lane === "harmony") {
          const rest = (prev.harmonyNotes ?? []).filter((n) => Math.abs(n.beat - beat) > 0.04);
          return {
            ...prev,
            harmonyNotes: [...rest, { beat, midi: targetMidi }].sort((a, b) => a.beat - b.beat),
          };
        }
        const rest = prev.melodyNotes.filter((n) => Math.abs(n.beat - beat) > 0.04);
        return {
          ...prev,
          melodyNotes: [...rest, { beat, midi: targetMidi }].sort((a, b) => a.beat - b.beat),
        };
      });
      setCursorStep((c) => (c + 1) % totalCols);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, keybdActive, lane, cursorStep, totalCols, stepGrid, draft.leadVoice, draft.bassVoice]);

  const toggleMelodicCell = (
    midi: number,
    col: number,
    targetLane: "vocal" | "melody" | "harmony" | "bass"
  ) => {
    const beat = Number((col * stepGrid).toFixed(2));
    synthEngine.unlock();
    setCursorStep(col);
    setDraft((prev) => {
      const list =
        targetLane === "vocal"
          ? (prev.vocalNotes ?? [])
          : targetLane === "melody"
            ? prev.melodyNotes
            : targetLane === "harmony"
              ? (prev.harmonyNotes ?? [])
              : prev.bassNotes;
      const hitIdx = list.findIndex(
        (n) => Math.abs(n.beat - beat) < 0.04 && n.midi === midi
      );
      let nextList: typeof list;
      if (hitIdx >= 0) {
        nextList = list.filter((_, i) => i !== hitIdx);
      } else {
        const voice =
          targetLane === "bass"
            ? prev.bassVoice
            : targetLane === "harmony" && prev.leadVoice === "piano"
              ? "feltPiano"
              : prev.leadVoice;
        synthEngine.manager.playNote(voice, {
          freq: midiToFreq(midi),
          velocity: targetLane === "vocal" ? 0.82 : 0.75,
          duration: 0.35,
        });
        nextList = [
          ...list.filter((n) => Math.abs(n.beat - beat) > 0.04),
          { beat, midi },
        ].sort((a, b) => a.beat - b.beat);
      }
      if (targetLane === "vocal") return { ...prev, vocalNotes: nextList };
      if (targetLane === "melody") return { ...prev, melodyNotes: nextList };
      if (targetLane === "harmony") return { ...prev, harmonyNotes: nextList };
      return { ...prev, bassNotes: nextList };
    });
  };

  const toggleDrumCell = (drum: DrumId, col: number) => {
    const beat = Number((col * stepGrid).toFixed(2));
    synthEngine.unlock();
    setCursorStep(col);
    setDraft((prev) => {
      const hitIdx = prev.drumNotes.findIndex(
        (d) => Math.abs(d.beat - beat) < 0.04 && d.drum === drum
      );
      let nextList: typeof prev.drumNotes;
      if (hitIdx >= 0) {
        nextList = prev.drumNotes.filter((_, i) => i !== hitIdx);
      } else {
        synthEngine.manager.playDrum(drum, { velocity: 0.8 });
        nextList = [
          ...prev.drumNotes.filter((d) => Math.abs(d.beat - beat) > 0.04),
          { beat, drum },
        ].sort((a, b) => a.beat - b.beat);
      }
      return { ...prev, drumNotes: nextList };
    });
  };

  const handleLoadStarter = (starterId: string) => {
    setPreviewPlaying(false);
    if (starterId === "blank") {
      setDraft({
        ...createBlankDraft(),
        vocalNotes: [],
        melodyNotes: [],
        harmonyNotes: [],
        bassNotes: [],
        drumNotes: [],
        title: locale === "vi" ? "Bài nhạc mới" : "New Song",
      });
      return;
    }
    const found = MARBLE_SONGS.find((s) => s.id === starterId);
    if (found) {
      setDraft(marbleSongToDraft(found));
    }
  };

  const handleImportFile = async (file: File) => {
    setImportError(null);
    stopAllImportPlayback();
    const isMidi = /\.(mid|midi)$/i.test(file.name);

    if (isMidi) {
      setDecodedAudio(null);
      try {
        const buf = await file.arrayBuffer();
        const parsed = parseMidiBuffer(buf);
        if (parsed.tracks.length === 0) {
          setImportError(
            locale === "vi"
              ? "Không tìm thấy nốt nhạc hợp lệ trong file MIDI này."
              : "No playable MIDI note tracks found in this file."
          );
          return;
        }
        const roles = autoPickMidiTrackRoles(parsed);
        setParsedMidi(parsed);
        setMidiFileName(file.name.replace(/\.(mid|midi)$/i, ""));
        setLeadTrackIdx(roles.leadTrackIndex);
        setBassTrackIdx(roles.bassTrackIndex);
        setDrumTrackIdx(roles.drumTrackIndex);
        setMidiStartBeat(0);
        setMidiLoopBeats(Math.min(64, Math.max(8, parsed.totalBeats >= 32 ? 32 : 16)));
      } catch (err) {
        setImportError(err instanceof Error ? err.message : "Failed to parse MIDI file");
      }
      return;
    }

    // Standard Audio (.mp3 / .wav / .ogg / .m4a) via Web Audio API decodeAudioData
    setParsedMidi(null);
    setAudioLoading(true);
    try {
      const ctx =
        synthEngine.manager.contextManager.unlock() ??
        new (window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const rawBuf = await file.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(rawBuf.slice(0));
      const channels: Float32Array[] = [];
      for (let c = 0; c < audioBuffer.numberOfChannels; c++) {
        channels.push(audioBuffer.getChannelData(c));
      }
      const mono = mixToMono(channels);
      const peaks = extractWaveformPeaks(mono, 140);
      const title = file.name.replace(/\.[^.]+$/, "");
      const defaultBeats = audioBuffer.duration > 22 ? 32 : 16;
      const defaultWinSec = Math.min(audioBuffer.duration, (defaultBeats * 60) / 112);
      const climaxRegions = findAudioClimaxRegions(
        mono,
        audioBuffer.sampleRate,
        defaultWinSec,
        3
      );
      const initStart =
        audioBuffer.duration > 20 && climaxRegions.length > 0
          ? climaxRegions[0].startSec
          : 0;
      setDecodedAudio({
        buffer: audioBuffer,
        rawBytes: rawBuf,
        fileName: file.name,
        mimeType: file.type || "audio/mpeg",
        mono,
        stereoChannels: channels.length >= 2 ? [channels[0], channels[1]] : null,
        peaks,
        durationSec: audioBuffer.duration,
        title,
        climaxRegions,
      });
      setClimaxIdx(0);
      setAudioStartSec(initStart);
      setAudioBpmOverride(null);
      setAudioLoopBeats(defaultBeats);
      setAudioGridMode("auto");
      setIncDrumsMode("auto");
      setIncHarmony(true);
      setBassVoiceTouched(false);
      setOriginalAudioMode("original_only");
    } catch (err) {
      setImportError(
        locale === "vi"
          ? "Không thể giải mã file âm thanh này. Hãy thử MP3 hoặc WAV chuẩn."
          : `Could not decode audio file: ${err instanceof Error ? err.message : "Unsupported format"}`
      );
    } finally {
      setAudioLoading(false);
    }
  };

  const toggleClipPlayback = () => {
    if (!decodedAudio || !audioAnalysis) return;
    if (clipPlaying) {
      stopAllImportPlayback();
      return;
    }
    stopAllImportPlayback();
    synthEngine.unlock();
    const ctx = synthEngine.manager.contextManager.unlock();
    if (!ctx) return;

    const bpm = audioAnalysis.detectedBpm;
    const startOffset = Math.min(
      Math.max(0, decodedAudio.durationSec - 0.5),
      audioStartSec + audioAnalysis.alignedOffsetSec
    );
    const playDur = Math.min(
      Math.max(2, (audioLoopBeats * 60) / bpm),
      Math.max(0.5, decodedAudio.durationSec - startOffset)
    );
    const src = ctx.createBufferSource();
    src.buffer = decodedAudio.buffer;
    src.connect(ctx.destination);
    src.onended = () => {
      if (clipSourceRef.current === src) {
        stopClipPlayback();
        setImportPlayBeat(null);
      }
    };
    clipSourceRef.current = src;
    setClipPlaying(true);
    const startedAt = ctx.currentTime;
    src.start(0, startOffset, playDur);

    const tickPlayhead = () => {
      if (!clipSourceRef.current) return;
      const elapsed = ctx.currentTime - startedAt;
      const curBeat = (elapsed * bpm) / 60;
      if (curBeat <= audioLoopBeats + 0.05) {
        setImportPlayBeat(Math.min(audioLoopBeats, Math.max(0, curBeat)));
        clipRafRef.current = window.requestAnimationFrame(tickPlayhead);
      } else {
        setImportPlayBeat(null);
      }
    };
    clipRafRef.current = window.requestAnimationFrame(tickPlayhead);
  };

  const toggleExtractedPlayback = () => {
    if (!audioAnalysis) return;
    if (extractedPlaying) {
      stopAllImportPlayback();
      return;
    }
    stopClipPlayback();
    setExtractedPlaying(true);
  };

  const jumpToNextClimax = () => {
    if (!decodedAudio) return;
    const regions = audioAnalysis?.climaxRegions ?? decodedAudio.climaxRegions;
    if (regions.length === 0) return;
    stopAllImportPlayback();
    const nextIdx = (climaxIdx + 1) % regions.length;
    setClimaxIdx(nextIdx);
    setAudioStartSec(regions[nextIdx].startSec);
  };

  const buildImportedDraft = (): CustomSongDraft | null => {
    if (audioAnalysis) return audioAnalysis.draft;
    if (!parsedMidi) return null;
    return midiToCustomSongDraft(parsedMidi, {
      title: midiFileName || "Imported MIDI",
      leadTrackIndex: leadTrackIdx,
      bassTrackIndex: bassTrackIdx,
      drumTrackIndex: drumTrackIdx,
      startBeat: midiStartBeat,
      loopBeats: midiLoopBeats,
      quantizeStep: midiQuantize,
      leadVoice: draft.leadVoice,
      bassVoice: draft.bassVoice,
    });
  };

  const handleBuildNow = (targetDraft: CustomSongDraft) => {
    setPreviewPlaying(false);
    stopAllImportPlayback();
    synthEngine.unlock();
    onSaveDraft(targetDraft);

    let attachedOriginal: LoadedOriginalAudio | null = null;
    if (decodedAudio && audioAnalysis) {
      const startOffsetSec = Math.min(
        Math.max(0, decodedAudio.durationSec - 0.5),
        audioStartSec + audioAnalysis.alignedOffsetSec
      );
      const durationSec = Math.min(
        Math.max(1, (targetDraft.loopBeats * 60) / Math.max(40, targetDraft.bpm)),
        Math.max(0.5, decodedAudio.durationSec - startOffsetSec)
      );
      attachedOriginal = {
        songId: targetDraft.id,
        fileName: decodedAudio.fileName,
        buffer: decodedAudio.buffer,
        startOffsetSec,
        durationSec,
        bpm: targetDraft.bpm,
        mode: originalAudioMode,
      };
      void saveOriginalAudioLocal(
        {
          songId: targetDraft.id,
          fileName: decodedAudio.fileName,
          mimeType: decodedAudio.mimeType,
          audioBytes: decodedAudio.rawBytes,
          startOffsetSec,
          durationSec,
          bpm: targetDraft.bpm,
          mode: originalAudioMode,
        },
        decodedAudio.buffer
      );
    }

    const songDef = draftToMarbleSongDef(targetDraft);
    const { immediate, promise } = sculptMarbleSongAsync(songDef, {
      timbreOverride: targetDraft.leadVoice,
      compactDuet,
    });
    if (immediate) {
      onBuildSongWorld(immediate, songDef, targetDraft, attachedOriginal);
      onClose();
      return;
    }
    onClose();
    void promise.then((world) => {
      if (world) {
        onBuildSongWorld(world, songDef, targetDraft, attachedOriginal);
      }
    });
  };

  const pitchRows = useMemo(() => {
    if (lane === "bass") {
      const bassMin = Math.min(36, ...draft.bassNotes.map((n) => n.midi));
      const bassMax = Math.max(55, ...draft.bassNotes.map((n) => n.midi));
      const lo = Math.max(33, bassMin);
      const hi = Math.min(60, bassMax);
      return Array.from({ length: hi - lo + 1 }, (_, i) => hi - i);
    }
    const activeNotes =
      lane === "vocal"
        ? (draft.vocalNotes ?? [])
        : lane === "harmony"
          ? (draft.harmonyNotes ?? [])
          : draft.melodyNotes;
    const hi = Math.min(96, Math.max(84, ...activeNotes.map((n) => n.midi)));
    const lo = Math.max(48, Math.min(60, ...activeNotes.map((n) => n.midi)));
    return Array.from({ length: hi - lo + 1 }, (_, i) => hi - i);
  }, [lane, draft.vocalNotes, draft.melodyNotes, draft.harmonyNotes, draft.bassNotes]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        backgroundColor: "rgba(11, 14, 24, 0.72)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(960px, 100%)",
          maxHeight: "min(86dvh, 720px)",
          backgroundColor: "#151518",
          border: "1px solid var(--border-strong)",
          borderRadius: 10,
          boxShadow: "0 24px 56px rgba(0, 0, 0, 0.68)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: "12px 18px",
            borderBottom: "1px solid var(--border)",
            backgroundColor: "#101013",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)" }}>
              {locale === "vi" ? "Studio Soạn Nhạc & Nhập MP3" : "Song Studio & MP3 Importer"}
            </span>
            <div
              style={{
                display: "flex",
                backgroundColor: "#1B1B1F",
                borderRadius: 6,
                padding: 3,
                gap: 2,
              }}
            >
              <button
                type="button"
                onClick={() => {
                  stopAllImportPlayback();
                  setTab("compose");
                }}
                style={{
                  border: "none",
                  borderRadius: 5,
                  padding: "4px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  backgroundColor: tab === "compose" ? "#2A2824" : "transparent",
                  color: tab === "compose" ? "#FAF6EE" : "var(--slate)",
                }}
              >
                {locale === "vi" ? "Piano Roll (Soạn nhạc)" : "Compose (Piano Roll)"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewPlaying(false);
                  setTab("import");
                }}
                style={{
                  border: "none",
                  borderRadius: 5,
                  padding: "4px 12px",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                  backgroundColor: tab === "import" ? "#2A2824" : "transparent",
                  color: tab === "import" ? "#FAF6EE" : "var(--slate)",
                }}
              >
                {locale === "vi" ? "Nhập nhạc MP3 / WAV" : "Import MP3 / Audio"}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPreviewPlaying(false);
              stopAllImportPlayback();
              onClose();
            }}
            className="hw-btn"
            style={{ padding: "4px 10px", fontSize: 13 }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        {tab === "compose" ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minHeight: 0,
              padding: 14,
              gap: 10,
            }}
          >
            {/* Top Controls Row */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder={locale === "vi" ? "Tên bài nhạc..." : "Song title..."}
                style={{
                  flex: "1 1 160px",
                  minWidth: 140,
                  padding: "5px 10px",
                  fontSize: 12.5,
                  fontWeight: 600,
                  borderRadius: 9,
                  border: "1px solid var(--border-strong)",
                  backgroundColor: "#1B1B1F",
                  color: "var(--ink)",
                }}
              />

              <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--slate)" }}>
                <span>BPM</span>
                <input
                  type="number"
                  min={60}
                  max={168}
                  value={draft.bpm}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      bpm: Math.max(60, Math.min(168, Number(e.target.value) || 104)),
                    })
                  }
                  style={{
                    width: 56,
                    padding: "4px 6px",
                    borderRadius: 8,
                    border: "1px solid var(--border-strong)",
                    backgroundColor: "#1B1B1F",
                    color: "var(--ink)",
                    fontFamily: "var(--font-mono)",
                    fontSize: 12,
                  }}
                />
              </label>

              <select
                value={draft.loopBeats}
                onChange={(e) =>
                  setDraft({ ...draft, loopBeats: Number(e.target.value) })
                }
                className="hw-select"
                style={{ fontSize: 12, padding: "4px 8px" }}
              >
                <option value={8}>8 {locale === "vi" ? "phách" : "beats"}</option>
                <option value={16}>16 {locale === "vi" ? "phách" : "beats"}</option>
                <option value={24}>24 {locale === "vi" ? "phách" : "beats"}</option>
                <option value={32}>32 {locale === "vi" ? "phách" : "beats"}</option>
                <option value={48}>48 {locale === "vi" ? "phách" : "beats"}</option>
                <option value={64}>64 {locale === "vi" ? "phách" : "beats"}</option>
              </select>

              <select
                value={stepGrid}
                onChange={(e) =>
                  setDraft({ ...draft, gridStep: Number(e.target.value) as 0.25 | 0.5 })
                }
                className="hw-select"
                style={{ fontSize: 12, padding: "4px 8px" }}
                title={locale === "vi" ? "Độ mịn lưới nhịp" : "Grid resolution"}
              >
                <option value={0.5}>1/8</option>
                <option value={0.25}>1/16</option>
              </select>

              <select
                value={draft.leadVoice}
                onChange={(e) =>
                  setDraft({ ...draft, leadVoice: e.target.value as MelodicInstrumentId })
                }
                className="hw-select"
                style={{ fontSize: 12, padding: "4px 8px" }}
              >
                {LEAD_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {locale === "vi" ? v.labelVi : v.labelEn}
                  </option>
                ))}
              </select>

              <select
                value={draft.bassVoice}
                onChange={(e) =>
                  setDraft({ ...draft, bassVoice: e.target.value as MelodicInstrumentId })
                }
                className="hw-select"
                style={{ fontSize: 12, padding: "4px 8px" }}
              >
                {BASS_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {locale === "vi" ? v.labelVi : v.labelEn}
                  </option>
                ))}
              </select>

              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) handleLoadStarter(e.target.value);
                }}
                className="hw-select"
                style={{ fontSize: 12, padding: "4px 8px" }}
              >
                <option value="">
                  {locale === "vi" ? "Mẫu khởi đầu..." : "Load template..."}
                </option>
                <option value="blank">{locale === "vi" ? "Trống (Xóa hết)" : "Blank Grid"}</option>
                {MARBLE_SONGS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {locale === "vi" ? s.titleVi : s.titleEn}
                  </option>
                ))}
              </select>
            </div>

            {/* Lane Tabs + Keyboard Piano Switch */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(
                  [
                    {
                      id: "vocal",
                      label: `Vocal / Lyric (${(draft.vocalNotes ?? []).length})`,
                    },
                    {
                      id: "melody",
                      label: `${locale === "vi" ? "Giai điệu" : "Melody"} (${draft.melodyNotes.length})`,
                    },
                    {
                      id: "harmony",
                      label: `${locale === "vi" ? "Hòa âm" : "Harmony"} (${(draft.harmonyNotes ?? []).length})`,
                    },
                    {
                      id: "bass",
                      label: `Bass (${draft.bassNotes.length})`,
                    },
                    {
                      id: "drums",
                      label: `${locale === "vi" ? "Trống" : "Drums"} (${draft.drumNotes.length})`,
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLane(item.id)}
                    className={`hw-btn ${lane === item.id ? "is-selected" : ""}`}
                    style={{
                      padding: "4px 11px",
                      fontSize: 12,
                      fontWeight: 600,
                      backgroundColor: lane === item.id ? "#2A2824" : "#1B1B1F",
                      color: lane === item.id ? "#FAF6EE" : "var(--ink-soft)",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {lane !== "drums" && (
                  <button
                    type="button"
                    onClick={() => setKeybdActive((v) => !v)}
                    className="hw-btn"
                    style={{
                      padding: "4px 10px",
                      fontSize: 11.5,
                      fontWeight: 600,
                      backgroundColor: keybdActive ? "rgba(223, 193, 141, 0.16)" : "#1B1B1F",
                      borderColor: keybdActive ? "#DFC18D" : "var(--border)",
                      color: "var(--ink)",
                    }}
                    title="A W S E D F T G Y H U J K"
                  >
                    {keybdActive
                      ? locale === "vi"
                        ? "🎹 Gõ phím A–K đang bật"
                        : "🎹 Keybd Piano ON (A–K)"
                      : locale === "vi"
                        ? "🎹 Bật gõ phím A–K"
                        : "🎹 Keybd Piano OFF"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPreviewPlaying((v) => !v)}
                  className="hw-btn"
                  style={{
                    padding: "4px 12px",
                    fontSize: 12,
                    fontWeight: 600,
                    backgroundColor: previewPlaying ? "#DFC18D" : "#1B1B1F",
                    color: previewPlaying ? "#111113" : "var(--ink)",
                    borderColor: previewPlaying ? "#EFE0C2" : "var(--border-strong)",
                  }}
                >
                  {previewPlaying
                    ? locale === "vi"
                      ? "■ Dừng nghe thử"
                      : "■ Stop Preview"
                    : locale === "vi"
                      ? "▶ Nghe thử"
                      : "▶ Preview"}
                </button>
              </div>
            </div>

            {/* Piano Roll / Drum Grid */}
            <div
              style={{
                flex: 1,
                minHeight: 240,
                maxHeight: 390,
                overflow: "auto",
                border: "1px solid var(--border-strong)",
                borderRadius: 8,
                backgroundColor: "#0E0E11",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `64px repeat(${totalCols}, minmax(26px, 1fr))`,
                  minWidth: 64 + totalCols * 26,
                }}
              >
                {/* Beat header row */}
                <div
                  style={{
                    position: "sticky",
                    top: 0,
                    left: 0,
                    zIndex: 4,
                    backgroundColor: "#1B1B1F",
                    borderBottom: "1px solid var(--border)",
                    borderRight: "1px solid var(--border)",
                    padding: "4px 6px",
                    fontSize: 10,
                    fontWeight: 700,
                    color: "var(--slate)",
                  }}
                >
                  {lane === "drums" ? "DRUM" : "NOTE"}
                </div>
                {Array.from({ length: totalCols }, (_, col) => {
                  const stepsPerBeat = Math.round(1 / stepGrid);
                  const isDownbeat = col % stepsPerBeat === 0;
                  const isCursor = col === cursorStep;
                  const isPlay = col === playStep;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setCursorStep(col)}
                      style={{
                        position: "sticky",
                        top: 0,
                        zIndex: 3,
                        border: "none",
                        borderBottom: "1px solid var(--border)",
                        borderRight: "1px solid rgba(255, 255, 255, 0.06)",
                        backgroundColor: isPlay
                          ? "#DFC18D"
                          : isCursor
                            ? "#2A2824"
                            : isDownbeat
                              ? "#1E1E22"
                              : "#141417",
                        color: isPlay ? "#111113" : isCursor ? "#FAF6EE" : "var(--slate)",
                        fontSize: 10,
                        fontFamily: "var(--font-mono)",
                        fontWeight: 700,
                        padding: "4px 0",
                        cursor: "pointer",
                      }}
                    >
                      {isDownbeat ? col / stepsPerBeat + 1 : "·"}
                    </button>
                  );
                })}

                {/* Grid rows */}
                {lane === "drums"
                  ? DRUM_ROWS.map((dr) => {
                      const stepsPerBar = Math.round(4 / stepGrid);
                      const stepsPerBeat = Math.round(1 / stepGrid);
                      return (
                        <React.Fragment key={dr.id}>
                          <div
                            style={{
                              position: "sticky",
                              left: 0,
                              zIndex: 2,
                              backgroundColor: "#17171B",
                              borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                              borderRight: "1px solid var(--border)",
                              padding: "7px 8px",
                              fontSize: 11,
                              fontFamily: "var(--font-mono)",
                              fontWeight: 700,
                              color: "var(--ink)",
                            }}
                          >
                            {dr.label}
                          </div>
                          {Array.from({ length: totalCols }, (_, col) => {
                            const beat = col * stepGrid;
                            const active = draft.drumNotes.some(
                              (d) => Math.abs(d.beat - beat) < 0.04 && d.drum === dr.id
                            );
                            const isBarStart = col % stepsPerBar === 0;
                            return (
                              <button
                                key={col}
                                type="button"
                                onClick={() => toggleDrumCell(dr.id, col)}
                                style={{
                                  border: "none",
                                  borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
                                  borderRight: `1px solid ${
                                    isBarStart
                                      ? "rgba(255, 255, 255, 0.15)"
                                      : "rgba(255, 255, 255, 0.05)"
                                  }`,
                                  backgroundColor: active
                                    ? "#E07A7A"
                                    : col === playStep
                                      ? "rgba(223, 193, 141, 0.16)"
                                      : col % stepsPerBeat === 0
                                        ? "#1A1A1E"
                                        : "#141417",
                                  cursor: "pointer",
                                  height: 30,
                                }}
                                aria-label={`${dr.label} step ${col}`}
                              />
                            );
                          })}
                        </React.Fragment>
                      );
                    })
                  : pitchRows.map((midi) => {
                      const isBlack = BLACK_PITCH_CLASSES.has(midi % 12);
                      const label = midiToName(midi);
                      const stepsPerBar = Math.round(4 / stepGrid);
                      const stepsPerBeat = Math.round(1 / stepGrid);
                      const activeList =
                        lane === "vocal"
                          ? (draft.vocalNotes ?? [])
                          : lane === "melody"
                            ? draft.melodyNotes
                            : lane === "harmony"
                              ? (draft.harmonyNotes ?? [])
                              : draft.bassNotes;
                      const activeColor =
                        lane === "vocal"
                          ? "#FF5638"
                          : lane === "melody"
                            ? "#C5A77C"
                            : lane === "harmony"
                              ? "#A68FE8"
                              : "#5DB8B0";
                      return (
                        <React.Fragment key={midi}>
                          <div
                            style={{
                              position: "sticky",
                              left: 0,
                              zIndex: 2,
                              backgroundColor: isBlack ? "#111114" : "#1E1E22",
                              color: isBlack ? "#8B8B94" : "#F5F5F7",
                              borderBottom: "1px solid rgba(255, 255, 255, 0.06)",
                              borderRight: "1px solid var(--border)",
                              padding: "2px 8px",
                              fontSize: 10.5,
                              fontFamily: "var(--font-mono)",
                              fontWeight: midi % 12 === 0 ? 700 : 500,
                              display: "flex",
                              alignItems: "center",
                              height: 22,
                            }}
                          >
                            {label}
                          </div>
                          {Array.from({ length: totalCols }, (_, col) => {
                            const beat = col * stepGrid;
                            const active = activeList.some(
                              (n) => Math.abs(n.beat - beat) < 0.04 && n.midi === midi
                            );
                            const isBarStart = col % stepsPerBar === 0;
                            return (
                              <button
                                key={col}
                                type="button"
                                onClick={() => toggleMelodicCell(midi, col, lane)}
                                style={{
                                  border: "none",
                                  borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
                                  borderRight: `1px solid ${
                                    isBarStart
                                      ? "rgba(255, 255, 255, 0.15)"
                                      : "rgba(255, 255, 255, 0.05)"
                                  }`,
                                  backgroundColor: active
                                    ? activeColor
                                    : col === playStep
                                      ? "rgba(223, 193, 141, 0.14)"
                                      : isBlack
                                        ? "#121215"
                                        : col % stepsPerBeat === 0
                                          ? "#1A1A1E"
                                          : "#141417",
                                  cursor: "pointer",
                                  height: 22,
                                }}
                                aria-label={`${label} step ${col}`}
                              />
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              flex: 1,
              overflowY: "auto",
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/mp4,video/webm,.mp3,.wav,.ogg,.m4a,.mp4,.webm,.mid,.midi"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
              }}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) void handleImportFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: "2px dashed var(--border-strong)",
                borderRadius: 14,
                padding: decodedAudio || parsedMidi ? "12px 16px" : "24px 16px",
                backgroundColor: "#1B1B1F",
                textAlign: "center",
                cursor: "pointer",
              }}
            >
              <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)" }}>
                {audioLoading
                  ? locale === "vi"
                    ? "Đang giải mã sóng âm..."
                    : "Decoding audio waveform..."
                  : decodedAudio
                    ? `✓ ${decodedAudio.title} (${formatTimeSec(decodedAudio.durationSec)})`
                    : parsedMidi
                      ? `✓ ${midiFileName}.mid (${parsedMidi.bpm} BPM · ${parsedMidi.totalBeats} ${
                          locale === "vi" ? "phách" : "beats"
                        })`
                      : locale === "vi"
                        ? "Kéo thả file MP3 / WAV / M4A / MP4 vào đây hoặc bấm để chọn bài"
                        : "Drop any MP3 / WAV / M4A / MP4 song here or click to browse"}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--slate)", marginTop: 4 }}>
                {locale === "vi"
                  ? "Phát trực tiếp nhạc gốc khớp nhịp bi nảy trên thanh bar — tự lưu cục bộ trên trình duyệt (cũng hỗ trợ .mid)"
                  : "Plays your original track synced to bouncing marble bars — stored locally in-browser (also accepts .mid)"}
              </div>
            </div>

            {importError && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  backgroundColor: "rgba(197, 167, 124, 0.12)",
                  border: "1px solid #C5A77C",
                  color: "#E6D2BE",
                  fontSize: 12,
                }}
              >
                {importError}
              </div>
            )}

            {decodedAudio && audioAnalysis && (() => {
              const regions = audioAnalysis.climaxRegions.length > 0
                ? audioAnalysis.climaxRegions
                : decodedAudio.climaxRegions;
              const winDurSec = (audioLoopBeats * 60) / audioAnalysis.detectedBpm;
              const winEndSec = Math.min(decodedAudio.durationSec, audioStartSec + winDurSec);
              const allMelodic = [
                ...(audioAnalysis.draft.vocalNotes ?? []),
                ...audioAnalysis.draft.melodyNotes,
                ...(audioAnalysis.draft.harmonyNotes ?? []),
                ...audioAnalysis.draft.bassNotes,
              ];
              const minMidi = allMelodic.length
                ? Math.max(32, Math.min(...allMelodic.map((n) => n.midi)) - 2)
                : 40;
              const maxMidi = allMelodic.length
                ? Math.min(98, Math.max(...allMelodic.map((n) => n.midi)) + 2)
                : 84;
              const midiSpan = Math.max(12, maxMidi - minMidi);
              const effectiveDrumsOn =
                incDrumsMode === "auto" ? audioAnalysis.hasPercussion : incDrumsMode;
              const playheadWaveFrac =
                importPlayBeat !== null && decodedAudio.durationSec > 0
                  ? Math.min(
                      1,
                      Math.max(
                        0,
                        (audioStartSec +
                          audioAnalysis.alignedOffsetSec +
                          (importPlayBeat * 60) / audioAnalysis.detectedBpm) /
                          decodedAudio.durationSec
                      )
                    )
                  : null;

              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {/* Playback Audio Mode Selector (Default: Original Audio Only) */}
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: 12,
                      backgroundColor: "#1B1B1F",
                      border: "1px solid rgba(223, 193, 141, 0.35)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 7,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#EFE0C2" }}>
                        {locale === "vi"
                          ? "Chế độ phát âm thanh khi chạy bi"
                          : "Playback Audio Mode"}
                      </span>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {(
                          [
                            {
                              id: "original_only" as OriginalAudioMode,
                              vi: "Chỉ nhạc gốc",
                              en: "Original Only",
                            },
                            {
                              id: "original_asmr" as OriginalAudioMode,
                              vi: "Nhạc gốc + gõ nhẹ",
                              en: "Original + Soft Tap",
                            },
                            {
                              id: "synth_only" as OriginalAudioMode,
                              vi: "Chỉ nhạc cụ game",
                              en: "Game Synth Only",
                            },
                          ] as const
                        ).map((opt) => {
                          const active = originalAudioMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              className="hw-btn"
                              onClick={() => setOriginalAudioMode(opt.id)}
                              style={{
                                padding: "4px 10px",
                                fontSize: 11.5,
                                fontWeight: active ? 700 : 500,
                                backgroundColor: active ? "#DFC18D" : "#121216",
                                color: active ? "#111113" : "var(--ink-soft)",
                                borderColor: active
                                  ? "#EFE0C2"
                                  : "rgba(255, 255, 255, 0.14)",
                              }}
                            >
                              {locale === "vi" ? opt.vi : opt.en}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div style={{ fontSize: 11, color: "var(--slate)" }}>
                      {originalAudioMode === "original_only"
                        ? locale === "vi"
                          ? "Phát 100% file nhạc gốc khớp nhịp bi nảy phát sáng trên thanh bar — nút Quay 9:16 tự thu kèm nhạc gốc (chỉ lưu cục bộ trong trình duyệt)."
                          : "Plays 100% original audio locked to bouncing bars & glow — 9:16 Shorts recording captures the original music automatically (stored locally only)."
                        : originalAudioMode === "original_asmr"
                          ? locale === "vi"
                            ? "Phát nhạc gốc kèm tiếng chạm thanh bar nhẹ (~20% ASMR) đúng theo từng nhịp nảy."
                            : "Plays original audio blended with a subtle ~20% acoustic marble tap on each bar hit."
                          : locale === "vi"
                            ? "Chỉ dùng các nhạc cụ trong game để đánh lại các nốt trích xuất (không phát file gốc)."
                            : "Uses in-game instruments only to play the extracted notes (original track muted)."}
                    </div>
                  </div>

                  {/* Waveform Scrubber + Climax Markers + A/B Controls */}
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: 12,
                      backgroundColor: "#1B1B1F",
                      border: "1px solid var(--border-strong)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        flexWrap: "wrap",
                        fontSize: 11.5,
                        color: "var(--slate)",
                      }}
                    >
                      <span style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
                        <strong style={{ color: "var(--ink)" }}>
                          {formatTimeSec(audioStartSec)} → {formatTimeSec(winEndSec)}
                        </strong>
                        {" · "}
                        {audioAnalysis.detectedBpm} BPM
                        {" · "}
                        {audioAnalysis.keyInfo.label}
                        {" · "}
                        {audioAnalysis.usedGridStep === 0.25 ? "1/16" : "1/8"}
                      </span>

                      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        {regions.length > 0 && (
                          <button
                            type="button"
                            className="hw-btn"
                            onClick={jumpToNextClimax}
                            style={{
                              padding: "3px 9px",
                              fontSize: 11.5,
                              fontWeight: 600,
                              backgroundColor: "#222227",
                              color: "#E8CDA1",
                              borderColor: "rgba(223, 193, 141, 0.45)",
                            }}
                          >
                            {locale === "vi"
                              ? `★ Đoạn cao trào (${(climaxIdx % regions.length) + 1}/${regions.length})`
                              : `★ Next Climax (${(climaxIdx % regions.length) + 1}/${regions.length})`}
                          </button>
                        )}
                        <button
                          type="button"
                          className="hw-btn"
                          onClick={toggleClipPlayback}
                          style={{
                            padding: "3px 10px",
                            fontSize: 11.5,
                            fontWeight: 600,
                            backgroundColor: clipPlaying ? "#DFC18D" : "#222227",
                            color: clipPlaying ? "#111113" : "var(--ink)",
                            borderColor: clipPlaying ? "#EFE0C2" : "var(--border)",
                          }}
                        >
                          {clipPlaying
                            ? locale === "vi"
                              ? "■ Dừng bản gốc"
                              : "■ Stop Original"
                            : locale === "vi"
                              ? "▶ Nghe đoạn gốc"
                              : "▶ Play Original"}
                        </button>
                        <button
                          type="button"
                          className="hw-btn"
                          onClick={toggleExtractedPlayback}
                          style={{
                            padding: "3px 10px",
                            fontSize: 11.5,
                            fontWeight: 600,
                            backgroundColor: extractedPlaying ? "#A68FE8" : "#222227",
                            color: extractedPlaying ? "#111113" : "var(--ink)",
                            borderColor: extractedPlaying ? "#C0AEF2" : "var(--border)",
                          }}
                        >
                          {extractedPlaying
                            ? locale === "vi"
                              ? "■ Dừng Bi rơi"
                              : "■ Stop Synth"
                            : locale === "vi"
                              ? "▶ Nghe bản Bi rơi"
                              : "▶ Play Extracted Synth"}
                        </button>
                      </div>
                    </div>

                    {/* Interactive Waveform with Climax Pins & Live Playhead */}
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        const maxStart = Math.max(
                          0,
                          decodedAudio.durationSec - Math.min(4, winDurSec * 0.45)
                        );
                        const nextStart = Math.max(
                          0,
                          Math.min(maxStart, frac * decodedAudio.durationSec - winDurSec * 0.15)
                        );
                        stopAllImportPlayback();
                        setAudioStartSec(Number(nextStart.toFixed(2)));
                      }}
                      style={{
                        position: "relative",
                        height: 60,
                        display: "flex",
                        alignItems: "center",
                        gap: 2,
                        cursor: "pointer",
                        padding: "8px 2px 4px",
                      }}
                    >
                      {decodedAudio.peaks.map((pk, idx) => {
                        const barTime = (idx / decodedAudio.peaks.length) * decodedAudio.durationSec;
                        const inWindow = barTime >= audioStartSec && barTime <= winEndSec;
                        return (
                          <div
                            key={idx}
                            style={{
                              flex: 1,
                              height: `${Math.max(10, Math.round(pk * 100))}%`,
                              borderRadius: 2,
                              backgroundColor: inWindow
                                ? "#DFC18D"
                                : "rgba(255, 255, 255, 0.14)",
                            }}
                          />
                        );
                      })}
                      {/* Climax Markers */}
                      {regions.map((reg, idx) => {
                        const leftPct =
                          decodedAudio.durationSec > 0
                            ? Math.min(98, Math.max(1, (reg.startSec / decodedAudio.durationSec) * 100))
                            : 0;
                        return (
                          <div
                            key={`${reg.startSec}-${idx}`}
                            title={`${locale === "vi" ? "Cao trào" : "Climax"} #${idx + 1} (${formatTimeSec(reg.startSec)})`}
                            style={{
                              position: "absolute",
                              left: `${leftPct}%`,
                              top: 0,
                              bottom: 0,
                              width: 1.5,
                              backgroundColor: idx === 0 ? "#E8CDA1" : "rgba(232, 205, 161, 0.55)",
                              pointerEvents: "none",
                            }}
                          >
                            <span
                              style={{
                                position: "absolute",
                                top: -2,
                                left: 3,
                                fontSize: 9,
                                fontFamily: "var(--font-mono)",
                                fontWeight: 700,
                                color: "#E8CDA1",
                                lineHeight: 1,
                              }}
                            >
                              #{idx + 1}
                            </span>
                          </div>
                        );
                      })}
                      {/* Live Playhead */}
                      {playheadWaveFrac !== null && (
                        <div
                          style={{
                            position: "absolute",
                            left: `${playheadWaveFrac * 100}%`,
                            top: 0,
                            bottom: 0,
                            width: 2,
                            backgroundColor: "#EAE6EC",
                            pointerEvents: "none",
                          }}
                        />
                      )}
                    </div>

                    {/* Live Mini Piano-Roll Preview */}
                    <div
                      style={{
                        borderRadius: 8,
                        backgroundColor: "#0E0E11",
                        border: "1px solid var(--border)",
                        padding: "6px 8px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 8,
                          fontSize: 10.5,
                          color: "var(--slate)",
                        }}
                      >
                        <span style={{ fontWeight: 600, color: "var(--ink-soft)" }}>
                          {locale === "vi"
                            ? "Xem trước nốt đa âm trích xuất"
                            : "Extracted Polyphonic Note Map"}
                        </span>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span style={{ width: 8, height: 4, borderRadius: 2, backgroundColor: "#FF5638" }} />
                            Vocal / Lyric
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span style={{ width: 8, height: 4, borderRadius: 2, backgroundColor: "#D8B478" }} />
                            {locale === "vi" ? "Giai điệu" : "Melody"}
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span style={{ width: 8, height: 4, borderRadius: 2, backgroundColor: "#A68FE8" }} />
                            {locale === "vi" ? "Hòa âm" : "Harmony"}
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span style={{ width: 8, height: 4, borderRadius: 2, backgroundColor: "#5DB8B0" }} />
                            Bass
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <span style={{ width: 8, height: 4, borderRadius: 2, backgroundColor: "#E07A7A" }} />
                            {locale === "vi" ? "Trống" : "Drums"}
                          </span>
                        </div>
                      </div>

                      <svg
                        viewBox="0 0 800 84"
                        preserveAspectRatio="none"
                        style={{ width: "100%", height: 84, display: "block" }}
                      >
                        {/* Beat / Measure gridlines */}
                        {Array.from({ length: Math.ceil(audioLoopBeats / 4) + 1 }, (_, m) => {
                          const x = ((m * 4) / audioLoopBeats) * 800;
                          return (
                            <line
                              key={m}
                              x1={x}
                              y1={0}
                              x2={x}
                              y2={84}
                              stroke="rgba(255, 255, 255, 0.09)"
                              strokeWidth={1}
                            />
                          );
                        })}
                        {/* Bass notes */}
                        {audioAnalysis.draft.bassNotes.map((n, i) => {
                          const x = (n.beat / audioLoopBeats) * 800;
                          const y = 72 - ((n.midi - minMidi) / midiSpan) * 66;
                          const w = Math.max(4, (audioAnalysis.usedGridStep / audioLoopBeats) * 800 * 1.15);
                          return (
                            <rect
                              key={`b-${i}`}
                              x={x}
                              y={y}
                              width={w}
                              height={4}
                              rx={1.5}
                              fill="#5DB8B0"
                              opacity={0.9}
                            />
                          );
                        })}
                        {/* Harmony notes */}
                        {(audioAnalysis.draft.harmonyNotes ?? []).map((n, i) => {
                          const x = (n.beat / audioLoopBeats) * 800;
                          const y = 72 - ((n.midi - minMidi) / midiSpan) * 66;
                          const w = Math.max(4, (audioAnalysis.usedGridStep / audioLoopBeats) * 800 * 0.9);
                          return (
                            <rect
                              key={`h-${i}`}
                              x={x}
                              y={y}
                              width={w}
                              height={3.6}
                              rx={1.5}
                              fill="#A68FE8"
                              opacity={0.92}
                            />
                          );
                        })}
                        {/* Melody notes */}
                        {audioAnalysis.draft.melodyNotes.map((n, i) => {
                          const x = (n.beat / audioLoopBeats) * 800;
                          const y = 72 - ((n.midi - minMidi) / midiSpan) * 66;
                          const w = Math.max(4.5, (audioAnalysis.usedGridStep / audioLoopBeats) * 800 * 0.95);
                          return (
                            <rect
                              key={`m-${i}`}
                              x={x}
                              y={y}
                              width={w}
                              height={4.2}
                              rx={1.5}
                              fill="#D8B478"
                            />
                          );
                        })}
                        {/* Vocal / Lyric notes (Hero 5th lane, bright coral on top) */}
                        {(audioAnalysis.draft.vocalNotes ?? []).map((n, i) => {
                          const x = (n.beat / audioLoopBeats) * 800;
                          const y = 72 - ((n.midi - minMidi) / midiSpan) * 66;
                          const w = Math.max(5.5, (audioAnalysis.usedGridStep / audioLoopBeats) * 800 * 1.05);
                          return (
                            <rect
                              key={`v-${i}`}
                              x={x}
                              y={y - 0.5}
                              width={w}
                              height={4.8}
                              rx={1.6}
                              fill="#FF5638"
                            />
                          );
                        })}
                        {/* Drum hits along bottom rail */}
                        {audioAnalysis.draft.drumNotes.map((d, i) => {
                          const x = (d.beat / audioLoopBeats) * 800;
                          return (
                            <rect
                              key={`d-${i}`}
                              x={x}
                              y={78}
                              width={4}
                              height={4.5}
                              rx={1}
                              fill="#E07A7A"
                            />
                          );
                        })}
                        {/* Moving Playhead */}
                        {importPlayBeat !== null && (
                          <line
                            x1={(importPlayBeat / audioLoopBeats) * 800}
                            y1={0}
                            x2={(importPlayBeat / audioLoopBeats) * 800}
                            y2={84}
                            stroke="#EAE6EC"
                            strokeWidth={2}
                          />
                        )}
                      </svg>
                    </div>
                  </div>

                  {/* Extraction Controls */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(156px, 1fr))",
                      gap: 10,
                      padding: 12,
                      borderRadius: 12,
                      backgroundColor: "#1B1B1F",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        {locale === "vi" ? "Tên bài hát" : "Song Title"}
                      </span>
                      <input
                        type="text"
                        value={decodedAudio.title}
                        onChange={(e) =>
                          setDecodedAudio({ ...decodedAudio, title: e.target.value })
                        }
                        style={{
                          padding: "5px 8px",
                          borderRadius: 8,
                          border: "1px solid var(--border-strong)",
                          backgroundColor: "#101013",
                          color: "var(--ink)",
                          fontSize: 12.5,
                        }}
                      />
                    </label>

                    <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        BPM ({locale === "vi" ? "tự dò" : "auto"}: {audioAnalysis.detectedBpm})
                      </span>
                      <div style={{ display: "flex", gap: 4 }}>
                        <input
                          type="number"
                          min={60}
                          max={168}
                          value={audioBpmOverride ?? audioAnalysis.detectedBpm}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setAudioBpmOverride(v >= 60 && v <= 168 ? v : null);
                          }}
                          style={{
                            width: 60,
                            padding: "4px 6px",
                            borderRadius: 8,
                            border: "1px solid var(--border-strong)",
                            backgroundColor: "#101013",
                            color: "var(--ink)",
                            fontFamily: "var(--font-mono)",
                          }}
                        />
                        <button
                          type="button"
                          className="hw-btn"
                          style={{ padding: "3px 7px", fontSize: 11 }}
                          onClick={() => {
                            const cur = audioBpmOverride ?? audioAnalysis.detectedBpm;
                            setAudioBpmOverride(Math.max(60, Math.round(cur / 2)));
                          }}
                        >
                          ÷2
                        </button>
                        <button
                          type="button"
                          className="hw-btn"
                          style={{ padding: "3px 7px", fontSize: 11 }}
                          onClick={() => {
                            const cur = audioBpmOverride ?? audioAnalysis.detectedBpm;
                            setAudioBpmOverride(Math.min(168, Math.round(cur * 2)));
                          }}
                        >
                          ×2
                        </button>
                      </div>
                    </div>

                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        {locale === "vi" ? "Độ dài đoạn trích" : "Extract Length"}
                      </span>
                      <select
                        className="hw-select"
                        value={audioLoopBeats}
                        onChange={(e) => {
                          stopAllImportPlayback();
                          setAudioLoopBeats(Number(e.target.value));
                        }}
                      >
                        <option value={8}>8 {locale === "vi" ? "phách" : "beats"}</option>
                        <option value={16}>16 {locale === "vi" ? "phách" : "beats"}</option>
                        <option value={24}>24 {locale === "vi" ? "phách" : "beats"}</option>
                        <option value={32}>32 {locale === "vi" ? "phách (Điệp khúc)" : "beats (Chorus)"}</option>
                        <option value={48}>48 {locale === "vi" ? "phách" : "beats"}</option>
                        <option value={64}>64 {locale === "vi" ? "phách (Cao trào dài)" : "beats (Full Climax)"}</option>
                      </select>
                    </label>

                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        {locale === "vi" ? "Độ mịn nhịp" : "Grid Precision"}
                      </span>
                      <select
                        className="hw-select"
                        value={String(audioGridMode)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setAudioGridMode(v === "auto" ? "auto" : (Number(v) as 0.25 | 0.5));
                        }}
                      >
                        <option value="auto">
                          {locale === "vi"
                            ? `Tự động (${audioAnalysis.detectedGridStep === 0.25 ? "1/16" : "1/8"})`
                            : `Auto (${audioAnalysis.detectedGridStep === 0.25 ? "1/16" : "1/8"})`}
                        </option>
                        <option value="0.25">
                          {locale === "vi" ? "1/16 (Rải nốt nhanh)" : "1/16 (Fast Arpeggios)"}
                        </option>
                        <option value="0.5">
                          {locale === "vi" ? "1/8 (Mượt, thưa)" : "1/8 (Smooth)"}
                        </option>
                      </select>
                    </label>

                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        {locale === "vi" ? "Mật độ bắt nốt" : "Note Density"}
                      </span>
                      <select
                        className="hw-select"
                        value={audioDensity}
                        onChange={(e) => setAudioDensity(e.target.value as ExtractionDensity)}
                      >
                        <option value="clean">{locale === "vi" ? "Gọn (Rõ nốt)" : "Clean"}</option>
                        <option value="balanced">{locale === "vi" ? "Cân bằng" : "Balanced"}</option>
                        <option value="rich">{locale === "vi" ? "Chi tiết (Đa âm)" : "Rich (Polyphonic)"}</option>
                      </select>
                    </label>

                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        {locale === "vi" ? "Âm sắc giai điệu" : "Lead Voice"}
                      </span>
                      <select
                        className="hw-select"
                        value={draft.leadVoice}
                        onChange={(e) =>
                          setDraft({ ...draft, leadVoice: e.target.value as MelodicInstrumentId })
                        }
                      >
                        {LEAD_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>
                            {locale === "vi" ? v.labelVi : v.labelEn}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        {locale === "vi" ? "Âm sắc trầm (Bass)" : "Bass Voice"}
                      </span>
                      <select
                        className="hw-select"
                        value={bassVoiceTouched ? draft.bassVoice : audioAnalysis.draft.bassVoice}
                        onChange={(e) => {
                          setBassVoiceTouched(true);
                          setDraft({ ...draft, bassVoice: e.target.value as MelodicInstrumentId });
                        }}
                      >
                        {BASS_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>
                            {locale === "vi" ? v.labelVi : v.labelEn}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                        {locale === "vi" ? "Tông nhạc phát hiện" : "Detected Key"}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, height: 28 }}>
                        <span
                          style={{
                            fontFamily: "var(--font-mono)",
                            fontWeight: 700,
                            fontSize: 12,
                            color: "var(--ink)",
                          }}
                        >
                          {audioAnalysis.keyInfo.label}
                        </span>
                        <label style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11 }}>
                          <input
                            type="checkbox"
                            checked={audioSnapKey}
                            onChange={(e) => setAudioSnapKey(e.target.checked)}
                          />
                          <span>{locale === "vi" ? "Nắn tông" : "Snap Key"}</span>
                        </label>
                        <label
                          style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, cursor: "pointer" }}
                          title={
                            locale === "vi"
                              ? "Tách giọng hát ở giữa (Stereo Mid-Side, 280–3400Hz) để ưu tiên giai điệu Vocal/Lyric"
                              : "Isolate center-panned vocal energy (Stereo Mid-Side, 280–3400Hz) for the melody lane"
                          }
                        >
                          <input
                            type="checkbox"
                            checked={vocalFocus}
                            onChange={(e) => setVocalFocus(e.target.checked)}
                          />
                          <span>{locale === "vi" ? "Tập trung Vocal/Lyric" : "Vocal/Lyric Focus"}</span>
                        </label>
                      </div>
                    </label>
                  </div>

                  {/* Extracted 4-Voice Polyphonic Lanes Summary */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 10,
                      padding: "8px 12px",
                      borderRadius: 10,
                      backgroundColor: "#1B1B1F",
                      border: "1px solid var(--border)",
                      fontSize: 12,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        gap: 14,
                        flexWrap: "wrap",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      <label
                        style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}
                        title={
                          locale === "vi"
                            ? "Làn Vocal/Lyric riêng (bi đỏ san hô + thanh sứ trắng phát sáng, ưu tiên Duet & Follow 9:16)"
                            : "Dedicated Vocal/Lyric lane (coral marble + bright porcelain ceramic bars, prioritized in Duet & 9:16 follow)"
                        }
                      >
                        <input
                          type="checkbox"
                          checked={incVocal}
                          onChange={(e) => setIncVocal(e.target.checked)}
                        />
                        <span>
                          <strong style={{ color: "#FF5638" }}>
                            {(audioAnalysis.draft.vocalNotes ?? []).length}
                          </strong>{" "}
                          Vocal / Lyric
                          {vocalFocus && (
                            <span style={{ marginLeft: 4, fontSize: 10, color: "var(--slate)" }}>
                              ({locale === "vi" ? "Mid-Side" : "Mid-Side"})
                            </span>
                          )}
                        </span>
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={incMelody}
                          onChange={(e) => setIncMelody(e.target.checked)}
                        />
                        <span>
                          <strong style={{ color: "#D8B478" }}>
                            {audioAnalysis.draft.melodyNotes.length}
                          </strong>{" "}
                          {locale === "vi" ? "Giai điệu" : "Melody"}
                        </span>
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={incHarmony}
                          onChange={(e) => setIncHarmony(e.target.checked)}
                        />
                        <span>
                          <strong style={{ color: "#A68FE8" }}>
                            {(audioAnalysis.draft.harmonyNotes ?? []).length}
                          </strong>{" "}
                          {locale === "vi" ? "Hòa âm" : "Harmony"}
                        </span>
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={incBass}
                          onChange={(e) => setIncBass(e.target.checked)}
                        />
                        <span>
                          <strong style={{ color: "#5DB8B0" }}>
                            {audioAnalysis.draft.bassNotes.length}
                          </strong>{" "}
                          Bass
                        </span>
                      </label>
                      <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={effectiveDrumsOn}
                          onChange={(e) => setIncDrumsMode(e.target.checked)}
                        />
                        <span>
                          <strong style={{ color: "#E07A7A" }}>
                            {audioAnalysis.draft.drumNotes.length}
                          </strong>{" "}
                          {locale === "vi" ? "Trống" : "Drums"}
                          {incDrumsMode === "auto" && !audioAnalysis.hasPercussion && (
                            <span style={{ marginLeft: 5, fontSize: 10.5, color: "var(--slate)" }}>
                              ({locale === "vi" ? "tự tắt: độc tấu" : "auto-off: solo"})
                            </span>
                          )}
                        </span>
                      </label>
                    </div>
                    <span style={{ fontSize: 11, color: "var(--slate)" }}>
                      {locale === "vi"
                        ? "Nhiều bi sẽ chạy song song cho Giai điệu, Hòa âm và Bass."
                        : "Multiple synced marbles run in parallel for Melody, Harmony & Bass."}
                    </span>
                  </div>
                </div>
              );
            })()}

            {parsedMidi && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 10,
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: "#1B1B1F",
                  border: "1px solid var(--border)",
                }}
              >
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Tên bài hát" : "Song Title"}
                  </span>
                  <input
                    type="text"
                    value={midiFileName}
                    onChange={(e) => setMidiFileName(e.target.value)}
                    style={{
                      padding: "5px 8px",
                      borderRadius: 8,
                      border: "1px solid var(--border-strong)",
                      backgroundColor: "#101013",
                      color: "var(--ink)",
                      fontSize: 12.5,
                    }}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Track giai điệu chính" : "Lead Melody Track"}
                  </span>
                  <select
                    className="hw-select"
                    value={leadTrackIdx ?? ""}
                    onChange={(e) =>
                      setLeadTrackIdx(e.target.value === "" ? null : Number(e.target.value))
                    }
                  >
                    <option value="">{locale === "vi" ? "(Không chọn)" : "(None)"}</option>
                    {parsedMidi.tracks.map((tr) => (
                      <option key={tr.index} value={tr.index}>
                        {tr.name} ({tr.notes.length} notes)
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Track Bass" : "Bass Track"}
                  </span>
                  <select
                    className="hw-select"
                    value={bassTrackIdx ?? ""}
                    onChange={(e) =>
                      setBassTrackIdx(e.target.value === "" ? null : Number(e.target.value))
                    }
                  >
                    <option value="">{locale === "vi" ? "(Tự tách nếu có)" : "(Auto / None)"}</option>
                    {parsedMidi.tracks.map((tr) => (
                      <option key={tr.index} value={tr.index}>
                        {tr.name} ({tr.notes.length} notes)
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Track Trống (Ch 10)" : "Drum Track (Ch 10)"}
                  </span>
                  <select
                    className="hw-select"
                    value={drumTrackIdx ?? ""}
                    onChange={(e) =>
                      setDrumTrackIdx(e.target.value === "" ? null : Number(e.target.value))
                    }
                  >
                    <option value="">{locale === "vi" ? "(Không)" : "(None)"}</option>
                    {parsedMidi.tracks.map((tr) => (
                      <option key={tr.index} value={tr.index}>
                        {tr.name} ({tr.notes.length} hits)
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Bắt đầu từ phách" : "Start Beat"}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, parsedMidi.totalBeats - 4)}
                    step={4}
                    value={midiStartBeat}
                    onChange={(e) => setMidiStartBeat(Math.max(0, Number(e.target.value) || 0))}
                    style={{
                      padding: "5px 8px",
                      borderRadius: 8,
                      border: "1px solid var(--border-strong)",
                      backgroundColor: "#101013",
                      color: "var(--ink)",
                      fontFamily: "var(--font-mono)",
                    }}
                  />
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Độ dài vòng lặp" : "Loop Length"}
                  </span>
                    <select
                      className="hw-select"
                      value={midiLoopBeats}
                      onChange={(e) => setMidiLoopBeats(Number(e.target.value))}
                    >
                      <option value={8}>8 beats</option>
                      <option value={16}>16 beats</option>
                      <option value={24}>24 beats</option>
                      <option value={32}>32 beats</option>
                      <option value={48}>48 beats</option>
                      <option value={64}>64 beats</option>
                    </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Lưới lượng tử" : "Quantize Grid"}
                  </span>
                  <select
                    className="hw-select"
                    value={midiQuantize}
                    onChange={(e) => setMidiQuantize(Number(e.target.value) as 0.5 | 0.25)}
                  >
                    <option value={0.5}>1/8 beat (Smooth)</option>
                    <option value={0.25}>1/16 beat (Dense)</option>
                  </select>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11.5 }}>
                  <span style={{ fontWeight: 600, color: "var(--slate)" }}>
                    {locale === "vi" ? "Âm sắc giai điệu" : "Lead Voice"}
                  </span>
                  <select
                    className="hw-select"
                    value={draft.leadVoice}
                    onChange={(e) =>
                      setDraft({ ...draft, leadVoice: e.target.value as MelodicInstrumentId })
                    }
                  >
                    {LEAD_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {locale === "vi" ? v.labelVi : v.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div
          style={{
            padding: "11px 18px",
            borderTop: "1px solid var(--border)",
            backgroundColor: "#101013",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 11.5, color: "var(--slate)" }}>
            {locale === "vi"
              ? "Mọi nốt nhạc sẽ tự dựng thành thanh gỗ/đồng/gốm để bi rơi trúng theo vật lý thật."
              : "Every note compiles into real angled acoustic bars synced to 120Hz ball physics."}
          </span>

          <div style={{ display: "flex", gap: 8 }}>
            {tab === "import" ? (
              <>
                <button
                  type="button"
                  disabled={!decodedAudio && !parsedMidi}
                  className="hw-btn"
                  style={{ padding: "6px 12px", fontSize: 12.5, fontWeight: 600 }}
                  onClick={() => {
                    const converted = buildImportedDraft();
                    if (converted) {
                      stopAllImportPlayback();
                      setDraft(converted);
                      setTab("compose");
                    }
                  }}
                >
                  {locale === "vi" ? "Mở trong Piano Roll" : "Edit in Piano Roll"}
                </button>
                <button
                  type="button"
                  disabled={!decodedAudio && !parsedMidi}
                  className={`hw-btn ${decodedAudio || parsedMidi ? "is-accent" : ""}`}
                  style={{
                    padding: "6px 14px",
                    fontSize: 12.5,
                    fontWeight: 700,
                    opacity: decodedAudio || parsedMidi ? 1 : 0.45,
                  }}
                  onClick={() => {
                    const converted = buildImportedDraft();
                    if (converted) {
                      stopAllImportPlayback();
                      handleBuildNow(converted);
                    }
                  }}
                >
                  {locale === "vi" ? "Dựng Máy Bi & Lưu" : "Build Marble Machine & Save"}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="hw-btn"
                  style={{ padding: "6px 12px", fontSize: 12.5, fontWeight: 600 }}
                  onClick={() => {
                    onSaveDraft(draft);
                    synthEngine.unlock();
                    synthEngine.playUiTick();
                  }}
                >
                  {locale === "vi" ? "Lưu vào Bài của tôi" : "Save to My Songs"}
                </button>
                <button
                  type="button"
                  className="hw-btn is-accent"
                  style={{
                    padding: "6px 16px",
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                  onClick={() => handleBuildNow(draft)}
                >
                  {locale === "vi" ? "Dựng Máy Bi trên Sân" : "Build Marble Machine"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

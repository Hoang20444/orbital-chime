import type { PresetDef, WorldState } from "./types.ts";

export function createWorldFromPreset(preset: PresetDef): WorldState {
  return {
    bars: preset.bars.map((b) => ({ ...b, locked: false })),
    bumpers: preset.bumpers.map((b) => ({ ...b, locked: false })),
    splitters: preset.splitters.map((s) => ({ ...s, locked: false })),
    rails: (preset.rails ?? []).map((r) => ({ ...r, locked: false })),
    emitters: preset.emitters.map((e) => ({
      ...e,
      locked: false,
      nextEmitBeat: e.phaseOffset,
    })),
    rings: [],
    marbles: [],
    ripples: [],
    popups: [],
    bpm: preset.bpm,
    scaleId: preset.scaleId,
    beatClock: 0,
    nextMarbleId: 1,
    allChargedTimer: 0,
    levelSolved: false,
  };
}

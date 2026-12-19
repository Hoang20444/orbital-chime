import type {
  DrumId,
  MelodicInstrumentId,
} from "../audio/instruments/types.ts";

export type MaterialType = "marimba" | "brass" | "ceramic" | "bass";

export type ScaleId =
  | "c_pentatonic"
  | "f_lydian"
  | "d_hirajoshi"
  | "a_minor9"
  | "g_dorian";

export type ToolType = MaterialType | "bumper" | "splitter" | "emitter" | "rail";

export type RailVariant =
  | "straight"
  | "v"
  | "u"
  | "s"
  | "chute"
  | "double_s"
  | "cradle"
  | "custom";

export interface TransferRailPiece {
  id: string;
  variant: RailVariant;
  x: number;
  y: number;
  rotation: number; // radians
  armLength: number; // px per arm (65..210)
  openingAngle: number; // degrees (50..140)
  curvature: number; // 0.25..0.94 fraction of armLength used for smooth rounded bottom
  slopeBias: number; // -0.45..0.45 asymmetric tilt/elevation between entry & exit arms
  railSpacing: number; // 3D front-to-back depth separation in px (9..14.5, default 12.8)
  bridgeSpacing: number; // arc-length spacing between support bridges in px (12..96, default 22)
  boost: number; // -0.65..1.0 negative = smooth speed-governing brake, positive = momentum assist
  flipped?: boolean;
  locked?: boolean;
  trackChannel?: string;
  /** Physical 3D Z-plane coordinate (0 = default single plane, +25 = front/outer duet plane, -25 = back/inner wall plane) */
  zPlane?: number;
  // Transient visual state
  activeGlow?: number;
  pulseT?: number;
  exitPulse?: number;
  exitX?: number;
  exitY?: number;
  hitFlash?: number;
  hitX?: number;
  hitY?: number;
}

export interface MaterialSpec {
  id: MaterialType;
  color: string;
  darkEdge: string;
  bevelColor: string;
  borderColor: string;
  highlightColor: string;
  grainColor: string;
  restitution: number;
  thickness: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface BarPiece {
  id: string;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  material: MaterialType;
  locked?: boolean;
  fixedMidi?: number;
  instrumentOverride?: MelodicInstrumentId;
  drumOverride?: DrumId;
  customRestitution?: number;
  noteLabel?: string;
  trackChannel?: string;
  zPlane?: number;
  silent?: boolean;
  // Transient visual oscillation & illumination state
  flexOffset?: number;
  flexVel?: number;
  hitNx?: number;
  hitNy?: number;
  glow?: number;
}

export interface BumperPiece {
  id: string;
  x: number;
  y: number;
  radius: number;
  locked?: boolean;
  customRestitution?: number;
  trackChannel?: string;
  zPlane?: number;
  silent?: boolean;
  pulse?: number;
}

export interface SplitterPiece {
  id: string;
  x: number;
  y: number;
  radius: number;
  locked?: boolean;
  pulse?: number;
}

export interface Emitter {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  beatInterval: number; // 1 = every beat, 2 = every 2 beats, 0.5 = eighth
  phaseOffset: number; // in beats
  locked?: boolean;
  trackChannel?: string;
  zPlane?: number;
  nextEmitBeat: number;
  pulse?: number;
}

export interface ResonanceRing {
  id: string;
  x: number;
  y: number;
  radius: number;
  charge: number; // 0..1
  pulse?: number;
}

export interface Marble {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  age: number;
  trail: Vec2[];
  cooldowns: Record<string, number>;
  splitHistory: Record<string, boolean>;
  squash: number; // 0..1
  squashAngle: number;
  cueTargetId?: string;
  silentCue?: boolean;
  trackChannel?: string;
  zPlane?: number;
  activeRailId?: string;
  activeRailT?: number;
}

export interface Ripple {
  x: number;
  y: number;
  color: string;
  age: number;
  duration: number;
  maxRadius: number;
  doubleRing: boolean;
}

export interface NotePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export interface WorldState {
  bars: BarPiece[];
  bumpers: BumperPiece[];
  splitters: SplitterPiece[];
  emitters: Emitter[];
  rings: ResonanceRing[];
  rails: TransferRailPiece[];
  marbles: Marble[];
  ripples: Ripple[];
  popups: NotePopup[];
  bpm: number;
  gravity?: number;
  scaleId: ScaleId;
  beatClock: number;
  nextMarbleId: number;
  allChargedTimer: number;
  levelSolved: boolean;
}

export type PhysicsEvent =
  | {
      type: "bar_hit";
      barId: string;
      material: MaterialType;
      length: number;
      x: number;
      y: number;
      speed: number;
      silentCue?: boolean;
      fixedMidi?: number;
      instrumentOverride?: MelodicInstrumentId;
      drumOverride?: DrumId;
      noteLabel?: string;
    }
  | {
      type: "bumper_hit";
      bumperId: string;
      x: number;
      y: number;
      speed: number;
      silentCue?: boolean;
    }
  | {
      type: "splitter_hit";
      splitterId: string;
      x: number;
      y: number;
    }
  | {
      type: "rail_enter";
      railId: string;
      x: number;
      y: number;
      t: number;
    }
  | {
      type: "rail_exit";
      railId: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
    }
  | {
      type: "ring_hit";
      ringId: string;
      x: number;
      y: number;
      ringIndex: number;
    }
  | {
      type: "level_win";
    };

export type PieceBudget = Partial<Record<ToolType, number>>;

export interface LevelSolutionHint {
  bars?: Array<Omit<BarPiece, "flexOffset" | "flexVel" | "hitNx" | "hitNy">>;
  bumpers?: Array<Omit<BumperPiece, "pulse">>;
  splitters?: Array<Omit<SplitterPiece, "pulse">>;
}

export interface LevelDef {
  id: string;
  trackNumber: number;
  titleEn: string;
  titleVi: string;
  subtitleEn: string;
  subtitleVi: string;
  bpm: number;
  gravity?: number;
  scaleId: ScaleId;
  budget: PieceBudget;
  emitters: Array<Omit<Emitter, "nextEmitBeat" | "pulse">>;
  rings: Array<Omit<ResonanceRing, "charge" | "pulse">>;
  fixedBars: Array<Omit<BarPiece, "flexOffset" | "flexVel" | "hitNx" | "hitNy">>;
  initialBars: Array<Omit<BarPiece, "flexOffset" | "flexVel" | "hitNx" | "hitNy">>;
  fixedBumpers: Array<Omit<BumperPiece, "pulse">>;
  fixedSplitters: Array<Omit<SplitterPiece, "pulse">>;
  hintSolution: LevelSolutionHint;
}

export interface PresetDef {
  id: string;
  nameEn: string;
  nameVi: string;
  bpm: number;
  gravity?: number;
  scaleId: ScaleId;
  emitters: Array<Omit<Emitter, "nextEmitBeat" | "pulse">>;
  bars: Array<Omit<BarPiece, "flexOffset" | "flexVel" | "hitNx" | "hitNy">>;
  bumpers: Array<Omit<BumperPiece, "pulse">>;
  splitters: Array<Omit<SplitterPiece, "pulse">>;
  rails?: Array<
    Omit<
      TransferRailPiece,
      "activeGlow" | "pulseT" | "exitPulse" | "exitX" | "exitY" | "hitFlash" | "hitX" | "hitY"
    >
  >;
}

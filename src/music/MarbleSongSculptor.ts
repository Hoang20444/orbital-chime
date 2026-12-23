import type { MelodicInstrumentId } from "../audio/instruments/types.ts";
import type {
  MarbleSongDef,
  SongHitNote,
  SongPhraseChain,
} from "../data/marbleSongs.ts";
import {
  closestPointOnSegment,
  FIXED_DT,
  MARBLE_RADIUS,
  MAX_SPEED,
  resolveMarbleOnDualRail,
  stepFixed,
} from "../engine/physics.ts";
import {
  clampBarSpacingScale,
  clampFallSpeedScale,
  getSongMotionSettings,
} from "../engine/physicsTuning.ts";
import {
  buildRailGeometry,
  projectPointOntoRailDist,
  type RailGeometry,
} from "../engine/railGeometry.ts";
import type {
  BarPiece,
  BumperPiece,
  Emitter,
  RailVariant,
  TransferRailPiece,
  WorldState,
} from "../engine/types.ts";
import { MATERIALS } from "../theme/tokens.ts";

const SUB_STEPS = 2;
const SUB_DT = FIXED_DT / SUB_STEPS;
export const SONG_LEAD_IN_TICKS = 90; // 0.75s synchronized lead-in across all parallel chains
export const SONG_GRAVITY = 690; // Calmer ~27% reduced reference gravity for graceful sculpted marble songs

const CURVED_RAIL_VARIANTS: RailVariant[] = [
  "chute",
  "straight",
  "s",
  "cradle",
  "u",
  "double_s",
  "v",
];

function rotatedCurvedVariants(seed: number): RailVariant[] {
  const n = CURVED_RAIL_VARIANTS.length;
  const start = ((seed % n) + n) % n;
  const out: RailVariant[] = [];
  for (let i = 0; i < n; i++) {
    out.push(CURVED_RAIL_VARIANTS[(start + i) % n]);
  }
  return out;
}

export interface SongSculptOptions {
  timbreOverride?: MelodicInstrumentId;
  fallSpeedScale?: number;
  barSpacingScale?: number;
  compactDuet?: boolean;
}

export function computeSongOneLoopTicks(loopBeats: number, bpm: number): number {
  const loopSec = (loopBeats * 60) / bpm;
  return Math.floor(loopSec / FIXED_DT) + SONG_LEAD_IN_TICKS - 7;
}

interface SimState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface WaypointNote extends SongHitNote {
  silent?: boolean;
  pieceKind?: "bar";
}

interface MasterTimeline {
  points: Array<{ beat: number; y: number }>;
  slopeYPerBeat: number;
}

function createMasterTimeline(
  samples: Array<{ beat: number; y: number }>,
  fallbackSlopeYPerBeat: number
): MasterTimeline | undefined {
  if (samples.length === 0) return undefined;
  const sorted = [...samples].sort((a, b) => a.beat - b.beat);
  const deduped: Array<{ beat: number; y: number }> = [];
  for (const pt of sorted) {
    const prev = deduped[deduped.length - 1];
    if (prev && Math.abs(pt.beat - prev.beat) < 1e-4) {
      prev.y = pt.y;
    } else {
      deduped.push({ beat: pt.beat, y: pt.y });
    }
  }
  let slopeYPerBeat = fallbackSlopeYPerBeat;
  if (deduped.length >= 2) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    const db = last.beat - first.beat;
    if (db > 0.5) {
      slopeYPerBeat = Math.max(36, Math.min(135, (last.y - first.y) / db));
    }
  }
  return { points: deduped, slopeYPerBeat };
}

function sampleMasterTimelineY(tl: MasterTimeline, beat: number): number {
  const pts = tl.points;
  if (pts.length === 0) return 225;
  if (beat <= pts[0].beat) {
    return Math.max(185, pts[0].y + (beat - pts[0].beat) * tl.slopeYPerBeat);
  }
  const last = pts[pts.length - 1];
  if (beat >= last.beat) {
    return last.y + (beat - last.beat) * tl.slopeYPerBeat;
  }
  let lo = 0;
  let hi = pts.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].beat <= beat) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const span = Math.max(1e-4, b.beat - a.beat);
  const t = (beat - a.beat) / span;
  return a.y + (b.y - a.y) * t;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function clampVel(s: SimState): void {
  const sp = Math.hypot(s.vx, s.vy);
  if (sp > MAX_SPEED) {
    const k = MAX_SPEED / sp;
    s.vx *= k;
    s.vy *= k;
  }
}

function solveExactBounce(
  inState: SimState,
  targetNextX: number,
  targetNextY: number,
  substepsAfterBounce: number,
  effectiveGravity: number
): {
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  restitution: number;
  penetration: number;
} {
  let nx = 0;
  let ny = -1;
  let restitution = 0.85;
  let penetration = 0.35;

  const N = substepsAfterBounce;
  const totalTime = N * SUB_DT;
  const gravDisp = 0.5 * N * (N + 1) * SUB_DT * SUB_DT * effectiveGravity;

  for (let iter = 0; iter < 6; iter++) {
    const vnEstimate = inState.vx * nx + inState.vy * ny;
    penetration = Math.min(0.85, Math.max(0.06, Math.abs(vnEstimate) * SUB_DT * 0.62));
    const pushedX = inState.x + nx * penetration;
    const pushedY = inState.y + ny * penetration;

    const reqVxPost = (targetNextX - pushedX) / totalTime;
    const reqVyPost = (targetNextY - pushedY - gravDisp) / totalTime;

    const rawVxOut = reqVxPost / 0.996;
    const rawVyOut = reqVyPost / 0.996;

    let ux = rawVxOut - inState.vx;
    let uy = rawVyOut - inState.vy;
    let uLen = Math.hypot(ux, uy);
    if (uLen < 1e-4) {
      ux = 0;
      uy = -100;
      uLen = 100;
    }
    nx = ux / uLen;
    ny = uy / uLen;

    const vn = inState.vx * nx + inState.vy * ny;
    if (vn < -10) {
      restitution = uLen / -vn - 1;
    } else {
      nx = 0;
      ny = -1;
      restitution = 0.85;
    }
    restitution = Math.max(0.05, Math.min(4.8, restitution));
  }

  return {
    tx: -ny,
    ty: nx,
    nx,
    ny,
    restitution,
    penetration,
  };
}

function buildContinuousWaypoints(
  chain: SongPhraseChain,
  _bpm: number,
  _allowSilentGuideBars: boolean,
  _multiChain = false,
  _hasMasterTimeline = false,
  _compactDuet = false
): WaypointNote[] {
  // Never emit silent dummy bars or bumpers in Songs — every single bar must play a real musical note!
  // Musical rests are bridged cleanly by diverse Dual Rails (single & chained cascades) or expressive high-arc bounces.
  return chain.notes.map((curr) => ({ ...curr, pieceKind: "bar" as const }));
}

function computeChainBounds(
  chain: SongPhraseChain,
  pad: number,
  barSpacingScale: number,
  multiChain: boolean
): { minBound: number; maxBound: number } {
  const rawMin = (chain.minX ?? Math.min(chain.startX, 90)) + pad * 0.5;
  const rawMax = Math.max(rawMin + 150, chain.maxX - pad * 0.5);
  // Keep multi-chain lanes strictly separated inside their assigned X corridors
  if (multiChain || Math.abs(barSpacingScale - 1) < 1e-3) {
    return { minBound: rawMin, maxBound: rawMax };
  }
  const center = (rawMin + rawMax) * 0.5;
  const halfSpan = Math.max(
    70,
    (rawMax - rawMin) * 0.5 * (barSpacingScale < 1 ? 0.84 + 0.16 * barSpacingScale : 1)
  );
  const extraExpand = Math.max(0, barSpacingScale - 1) * 90;
  const minBound = Math.max(48, center - halfSpan - extraExpand);
  const maxBound = Math.min(952, Math.max(minBound + 150, center + halfSpan + extraExpand));
  return { minBound, maxBound };
}

function layoutZigzagX(
  chain: SongPhraseChain,
  waypoints: WaypointNote[],
  halfLen: number,
  chainIndex: number,
  bpm: number,
  barSpacingScale: number,
  multiChain: boolean
): number[] {
  const pad = halfLen + 14;
  const { minBound, maxBound } = computeChainBounds(
    chain,
    pad,
    barSpacingScale,
    multiChain
  );
  const corridorW = maxBound - minBound;

  const nominalMinStep = Math.min(
    corridorW * (0.36 * Math.min(1.18, barSpacingScale)),
    Math.max(halfLen + 52 * Math.min(1, barSpacingScale), Math.round(108 * barSpacingScale))
  );
  const baseStep = Math.min(
    corridorW * (0.46 * Math.min(1.18, barSpacingScale)),
    Math.max(nominalMinStep + 16 * Math.min(1, barSpacingScale), chain.stepX * 1.08 * barSpacingScale)
  );
  const stepMod = [0.94, 1.18, 0.86, 1.12, 1.02, 0.9];

  let x = Math.max(minBound, Math.min(maxBound, chain.startX));
  let dir = x > (minBound + maxBound) * 0.5 ? -1 : 1;
  let stepsInLeg = 0;

  const xs: number[] = [x];

  for (let i = 0; i < waypoints.length - 1; i++) {
    const dtBeat = Math.max(0.2, waypoints[i + 1].beat - waypoints[i].beat);
    const dtSec = (dtBeat * 60) / bpm;

    const maxSafeDist = Math.max(
      40,
      Math.min(
        corridorW * Math.min(0.72, 0.58 * (0.85 + 0.15 * barSpacingScale)),
        dtSec * (385 * Math.min(1.16, 0.85 + 0.15 * barSpacingScale))
      )
    );
    const minStep = Math.min(
      maxSafeDist * 0.85,
      dtBeat <= 0.35 ? Math.round(46 * Math.min(1.2, barSpacingScale)) : nominalMinStep
    );
    const mod = stepMod[(i + chainIndex * 2) % stepMod.length];
    const beatScale = Math.min(1.2, Math.max(0.78, Math.sqrt(dtBeat * 1.06)));
    const desiredDist = Math.max(
      minStep,
      Math.min(maxSafeDist, baseStep * beatScale * mod)
    );

    // Sweep in 2-hop staggered diagonal waves across the corridor (turning at walls or after 2 hops)
    // so bars neither line up in flat horizontal rows NOR stack in 2 rigid vertical columns
    const legCap = corridorW >= 340 && (i + chainIndex) % 4 !== 2 ? 2 : 1;
    const roomAhead = dir > 0 ? maxBound - x : x - minBound;
    if (stepsInLeg >= legCap || roomAhead < minStep * 0.92) {
      dir *= -1;
      stepsInLeg = 0;
    }

    const jitterPad = ((i * 23 + chainIndex * 13) % 34) + 6;
    let nextX = x + dir * desiredDist;
    if (nextX > maxBound - jitterPad * 0.4) {
      nextX = maxBound - jitterPad * 0.4;
      stepsInLeg = legCap;
    } else if (nextX < minBound + jitterPad * 0.4) {
      nextX = minBound + jitterPad * 0.4;
      stepsInLeg = legCap;
    }

    if (Math.abs(nextX - x) < minStep * 0.88) {
      dir *= -1;
      stepsInLeg = 0;
      nextX = Math.max(minBound, Math.min(maxBound, x + dir * desiredDist));
    }

    x = nextX;
    stepsInLeg++;
    xs.push(x);
  }
  return xs;
}

function buildLeadInDualRail(
  songId: string,
  chain: SongPhraseChain,
  cIdx: number,
  dir0: number,
  targetX: number,
  targetY: number,
  phaseOffset: number,
  loopBeats: number,
  effectiveGravity: number,
  fallSpeedScale: number
): {
  emitter: Emitter;
  rail: TransferRailPiece;
} | null {
  const variants: RailVariant[] = rotatedCurvedVariants(cIdx).filter(
    (v) => v !== "straight"
  );
  const rotScales = [1.0, 1.35, 0.55];

  for (const variant of variants) {
    for (const rs of rotScales) {
      const baseRot =
        variant === "straight"
          ? 0.04
          : variant === "v"
            ? 0.48
            : variant === "u"
              ? 0.28
              : variant === "cradle"
                ? 0.22
                : variant === "chute"
                  ? 0.14
                  : variant === "double_s"
                    ? 0.14
                    : 0.20;
      const armLen =
        variant === "straight"
          ? 54
          : variant === "chute"
            ? 40
            : variant === "double_s"
              ? 40
              : variant === "cradle"
                ? 40
                : variant === "s"
                  ? 44
                  : variant === "u"
                    ? 44
                    : 48;
      const railBoost =
        variant === "straight"
          ? 0.04
          : variant === "cradle"
            ? 0.04
            : variant === "chute"
              ? -0.04
              : 0.04;
      const localRail: TransferRailPiece = {
        id: `song_${songId}_${chain.id}_leadrail`,
        variant,
        x: 0,
        y: 0,
        rotation: (dir0 > 0 ? baseRot : -baseRot) * (variant === "straight" ? 1.0 : rs),
        armLength: armLen,
        openingAngle: variant === "v" ? 78 : 90,
        curvature: variant === "chute" ? 0.80 : 0.84,
        slopeBias: variant === "straight" ? 0.14 : variant === "v" ? 0.14 : 0.18,
        railSpacing: 12.8,
        bridgeSpacing: 16,
        boost: railBoost,
        flipped: dir0 < 0,
        trackChannel: chain.trackChannel,
      };

      const localGeom = buildRailGeometry(localRail);
      const emLocalX =
        localGeom.entryPoint.x +
        localGeom.entryTangent.x * 8 +
        localGeom.entryUpNormal.x * (localGeom.supportHeight + 4);
      const emLocalY =
        localGeom.entryPoint.y +
        localGeom.entryTangent.y * 8 +
        localGeom.entryUpNormal.y * (localGeom.supportHeight + 4);
      const entrySpeed = Math.round(186 / Math.sqrt(Math.max(0.6, fallSpeedScale)));
      const emVx = round2(localGeom.entryTangent.x * entrySpeed);
      const emVy = round2(localGeom.entryTangent.y * entrySpeed);

      const substepsTotal = SONG_LEAD_IN_TICKS * SUB_STEPS;
      const simBody = {
        x: emLocalX,
        y: emLocalY,
        vx: emVx,
        vy: emVy,
        radius: MARBLE_RADIUS,
      };
      let wasOnRail = false;
      let entered = false;
      let exited = false;
      let enterCount = 0;
      let enterSub = -1;
      let exitSub = -1;
      let minT = 1;
      let maxT = 0;
      let prevOnT = -1;
      let maxTJump = 0;

      for (let s = 0; s < substepsTotal; s++) {
        simBody.vy += effectiveGravity * SUB_DT;
        clampVel(simBody);
        simBody.x += simBody.vx * SUB_DT;
        simBody.y += simBody.vy * SUB_DT;
        const res = resolveMarbleOnDualRail(
          simBody,
          localRail,
          localGeom,
          SUB_DT,
          wasOnRail
        );
        clampVel(simBody);
        if (res.onRail) {
          if (!wasOnRail) {
            enterCount++;
            if (!entered) enterSub = s;
          }
          entered = true;
          wasOnRail = true;
          if (res.t < minT) minT = res.t;
          if (res.t > maxT) maxT = res.t;
          if (prevOnT >= 0 && res.t > prevOnT) {
            const jump = res.t - prevOnT;
            if (jump > maxTJump) maxTJump = jump;
          }
          prevOnT = res.t;
        } else if (wasOnRail) {
          wasOnRail = false;
          exited = true;
          exitSub = s;
        }
      }

      const endDist = projectPointOntoRailDist(localGeom, simBody.x, simBody.y);
      const minEndDist = Math.round(16 + 7 * Math.min(1, fallSpeedScale));
      if (
        !entered ||
        !exited ||
        wasOnRail ||
        enterCount < 1 ||
        enterCount > 2 ||
        minT > 0.28 ||
        maxT < 0.84 ||
        maxTJump > 0.16 ||
        exitSub - enterSub < 12 ||
        exitSub > substepsTotal - 12 ||
        simBody.vy <= Math.max(20, 40 * Math.max(0.55, fallSpeedScale)) ||
        simBody.y < localGeom.exitPoint.y + 2 ||
        endDist < Math.max(minEndDist, 20) ||
        Math.hypot(simBody.vx, simBody.vy) > MAX_SPEED - 38
      ) {
        continue;
      }

      const shiftX = targetX - simBody.x;
      const shiftY = targetY - simBody.y;

      const railMinX = localGeom.bounds.minX + shiftX;
      const railMaxX = localGeom.bounds.maxX + shiftX;
      const emWorldX = emLocalX + shiftX;
      const corridorMin = (chain.minX ?? Math.min(chain.startX, 90)) - 4;
      const corridorMax = chain.maxX + 4;
      if (
        railMinX < corridorMin ||
        railMaxX > corridorMax ||
        emWorldX < corridorMin ||
        emWorldX > corridorMax
      ) {
        continue;
      }

      const rail: TransferRailPiece = {
        ...localRail,
        x: round2(shiftX),
        y: round2(shiftY),
        rotation: round3(localRail.rotation),
      };
      const emitter: Emitter = {
        id: `song_em_${chain.id}`,
        x: round2(emLocalX + shiftX),
        y: round2(emLocalY + shiftY),
        vx: emVx,
        vy: emVy,
        beatInterval: loopBeats,
        phaseOffset,
        locked: false,
        trackChannel: chain.trackChannel,
        nextEmitBeat: phaseOffset,
        pulse: 0,
      };

      return { emitter, rail };
    }
  }
  return null;
}

function makeChainWorld(
  song: MarbleSongDef,
  emitter: Emitter,
  rails: TransferRailPiece[],
  effectiveGravity: number
): WorldState {
  return {
    bpm: song.bpm,
    gravity: effectiveGravity,
    scaleId: song.scaleId,
    bars: [
      {
        id: "__sculpt_floor__",
        ax: -9999,
        ay: 18000,
        bx: -9900,
        by: 18000,
        material: "bass",
        trackChannel: "__sculpt_floor__",
        silent: true,
      },
    ],
    bumpers: [],
    splitters: [],
    rails: rails.map((r) => ({ ...r })),
    emitters: [{ ...emitter }],
    rings: [],
    marbles: [],
    ripples: [],
    popups: [],
    beatClock: 0,
    nextMarbleId: 1,
    allChargedTimer: 0,
    levelSolved: false,
  };
}

function cloneWorldForProbe(w: WorldState): WorldState {
  return {
    ...w,
    bars: w.bars.map((b) => ({ ...b })),
    bumpers: w.bumpers.map((b) => ({ ...b })),
    splitters: [],
    rails: w.rails.map((r) => ({ ...r })),
    emitters: w.emitters.map((e) => ({ ...e })),
    rings: [],
    marbles: w.marbles.map((m) => ({
      ...m,
      trail: [...m.trail],
      cooldowns: { ...m.cooldowns },
      splitHistory: { ...m.splitHistory },
    })),
    ripples: [],
    popups: [],
  };
}

interface MidRailCandidateSpec {
  variant: RailVariant;
  armLength: number;
  rotMag: number;
  openingAngle: number;
  curvature: number;
  slopeBias: number;
  bridgeSpacing: number;
  boost: number;
  catchTicks: number;
  catchDx: number;
  catchDy: number;
}

function variantArmFactor(v: RailVariant): number {
  switch (v) {
    case "straight":
      return 1.12;
    case "chute":
      return 0.90;
    case "double_s":
      return 0.84;
    case "cradle":
      return 0.95;
    case "s":
      return 0.98;
    case "u":
      return 1.02;
    default:
      return 1.08;
  }
}

function variantLengthPerArm(v: RailVariant): number {
  switch (v) {
    case "chute":
      return 2.75;
    case "double_s":
      return 2.7;
    case "cradle":
      return 2.55;
    case "u":
      return 2.3;
    case "s":
      return 2.25;
    case "straight":
      return 2.0;
    default:
      return 1.7; // v
  }
}

function buildMidRailCandidates(
  totalBridgeTicks: number,
  seed: number,
  _effectiveGravity: number,
  _barSpacingScale: number,
  fallSpeedScale: number,
  allowStraight = true
): MidRailCandidateSpec[] {
  // Rotate across all 7 wire Dual Rail silhouettes (chute, straight, s, cradle, u, double_s, v)
  // with generous long-first sweeping lengths, upward ski-jump launches, and varied tilt angles!
  const baseOrder: RailVariant[] = rotatedCurvedVariants(seed);
  const order: RailVariant[] = allowStraight
    ? baseOrder
    : baseOrder.filter((v) => v !== "straight");

  const specs: MidRailCandidateSpec[] = [];
  const gravScale = Math.sqrt(Math.max(0.55, fallSpeedScale));
  const styleSlot = ((seed % 3) + 3) % 3;
  const sweepMul = styleSlot === 1 ? 1.24 : styleSlot === 2 ? 1.12 : 1.0;
  const baseArm = Math.round(
    (totalBridgeTicks < 56
      ? 40
      : totalBridgeTicks < 76
        ? 52
        : totalBridgeTicks < 102
          ? 68
          : totalBridgeTicks < 138
            ? 88
            : totalBridgeTicks < 175
              ? 108
              : 128) *
      gravScale *
      sweepMul
  );
  const bridgeSp =
    totalBridgeTicks < 78 ? 16 : totalBridgeTicks <= 135 ? 18 : 20;
  const catchTicks = Math.max(12, Math.min(22, Math.round(totalBridgeTicks * 0.19)));

  for (let idx = 0; idx < order.length; idx++) {
    const v = order[idx];
    const tiltFlavor = (seed + idx) % 3;
    const baseRot =
      v === "straight"
        ? tiltFlavor === 0
          ? 0.07
          : tiltFlavor === 1
            ? 0.11
            : 0.15
        : v === "v"
          ? tiltFlavor === 1
            ? 0.48
            : 0.56
          : v === "u"
            ? tiltFlavor === 2
              ? 0.28
              : 0.20
            : v === "cradle"
              ? tiltFlavor === 1
                ? 0.22
                : 0.14
              : v === "s"
                ? tiltFlavor === 0
                  ? 0.14
                  : 0.22
                : v === "double_s"
                  ? 0.24
                  : tiltFlavor === 2
                    ? 0.24
                    : 0.16;
    // Pure gravity (boost = 0) on short-medium gaps; smooth downhill-only eddy-brake on longer gaps (>= 86 ticks)
    // (physics.ts only brakes downhill/basin segments, keeping upward launch ramps completely slick!)
    const brakePrimary =
      v === "straight"
        ? totalBridgeTicks < 68
          ? 0.06
          : totalBridgeTicks < 94
            ? -0.02
            : -0.14
        : totalBridgeTicks < 66
          ? 0.10
          : totalBridgeTicks < 86
            ? 0.0
            : v === "cradle"
              ? -0.20
              : v === "chute"
                ? -0.22
                : v === "s"
                  ? -0.16
                  : v === "double_s"
                    ? -0.14
                    : -0.14;
    const scaledArm = Math.max(16, Math.round(baseArm * variantArmFactor(v)));
    const curv =
      v === "double_s"
        ? 0.76
        : v === "chute"
          ? tiltFlavor === 1
            ? 0.84
            : 0.78
          : v === "u" || v === "cradle"
            ? tiltFlavor === 2
              ? 0.90
              : 0.83
            : 0.82;
    const slopeBias =
      v === "straight"
        ? tiltFlavor === 0
          ? 0.10
          : tiltFlavor === 1
            ? 0.16
            : 0.22
        : v === "u" && tiltFlavor === 2
          ? 0.16
          : v === "s"
            ? 0.24
            : 0.28;

    specs.push({
      variant: v,
      armLength: scaledArm,
      rotMag: baseRot,
      openingAngle: v === "v" ? (tiltFlavor === 1 ? 86 : 78) : 84,
      curvature: curv,
      slopeBias,
      bridgeSpacing: bridgeSp,
      boost: brakePrimary,
      catchTicks,
      catchDx: 0,
      catchDy: 0,
    });
  }
  return specs;
}

function isBounceFeasible(
  inState: SimState,
  reqVx: number,
  reqVy: number
): boolean {
  const ux = reqVx / 0.996 - inState.vx;
  const uy = reqVy / 0.996 - inState.vy;
  const uLen = Math.hypot(ux, uy);
  if (uLen < 1e-4) return false;
  const nx = ux / uLen;
  const ny = uy / uLen;
  const vn = inState.vx * nx + inState.vy * ny;
  if (vn >= -10) return false;
  const rest = uLen / -vn - 1;
  return rest >= 0.09 && rest <= 2.6;
}

function railOverlapsScene(
  railGeom: RailGeometry,
  existingRailGeoms: RailGeometry[],
  bars: BarPiece[]
): boolean {
  for (const eg of existingRailGeoms) {
    if (
      !(
        railGeom.bounds.maxX + 16 < eg.bounds.minX ||
        railGeom.bounds.minX - 16 > eg.bounds.maxX ||
        railGeom.bounds.maxY + 16 < eg.bounds.minY ||
        railGeom.bounds.minY - 16 > eg.bounds.maxY
      )
    ) {
      // Refine overlap with sampled centerline clearance so switchback rails can sit closely without touching
      let tooClose = false;
      for (let idx = 0; idx < railGeom.centerPoints.length; idx += 4) {
        const pt = railGeom.centerPoints[idx];
        if (projectPointOntoRailDist(eg, pt.x, pt.y) < 24) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) return true;
    }
  }

  for (const eb of bars) {
    if (eb.id === "__sculpt_floor__") continue;
    const bMinX = Math.min(eb.ax, eb.bx) - 10;
    const bMaxX = Math.max(eb.ax, eb.bx) + 10;
    const bMinY = Math.min(eb.ay, eb.by) - 10;
    const bMaxY = Math.max(eb.ay, eb.by) + 10;
    if (
      !(
        railGeom.bounds.maxX < bMinX ||
        railGeom.bounds.minX > bMaxX ||
        railGeom.bounds.maxY < bMinY ||
        railGeom.bounds.minY > bMaxY
      )
    ) {
      const midBx = (eb.ax + eb.bx) * 0.5;
      const midBy = (eb.ay + eb.by) * 0.5;
      const dMid = projectPointOntoRailDist(railGeom, midBx, midBy);
      const dA = projectPointOntoRailDist(railGeom, eb.ax, eb.ay);
      const dB = projectPointOntoRailDist(railGeom, eb.bx, eb.by);
      if (Math.min(dMid, dA, dB) < 26) {
        return true;
      }
    }
  }
  return false;
}

function tryPlaceMidSongDualRail(
  song: MarbleSongDef,
  chain: SongPhraseChain,
  cIdx: number,
  midRailCount: number,
  barNote: WaypointNote,
  musicIdx: number,
  timbreOverride: MelodicInstrumentId | undefined,
  midSnapshot: WorldState,
  midTick: number,
  curTick: number,
  curState: SimState,
  prevDtTicks: number,
  halfLen: number,
  totalBridgeTicks: number,
  minBound: number,
  maxBound: number,
  existingRailGeoms: RailGeometry[],
  effectiveGravity: number,
  fallSpeedScale: number,
  barSpacingScale: number,
  targetEndY?: number,
  maxSyncYErr?: number,
  allowStraight = true
): {
  bar: BarPiece;
  rails: TransferRailPiece[];
  railGeoms: RailGeometry[];
  endX: number;
} | null {
  if (totalBridgeTicks < 42 || totalBridgeTicks > 340) return null;

  const midCorridor = (minBound + maxBound) * 0.5;
  const primaryDir = curState.x > midCorridor ? -1 : 1;
  const candidates = buildMidRailCandidates(
    totalBridgeTicks,
    cIdx * 3 + midRailCount * 2 + musicIdx,
    effectiveGravity,
    barSpacingScale,
    fallSpeedScale,
    allowStraight
  );

  const spec = MATERIALS[barNote.material];
  const minDist = MARBLE_RADIUS + spec.thickness * 0.5;
  const minDistSq = (minDist - 0.05) * (minDist - 0.05);
  const maxBackSteps = Math.max(32, Math.min(90, prevDtTicks * SUB_STEPS - 6));

  const resolvedInst: MelodicInstrumentId | undefined = barNote.drum
    ? undefined
    : timbreOverride ?? barNote.instrument ?? chain.defaultInstrument;

  const gravScale = Math.sqrt(Math.max(0.55, fallSpeedScale));
  // Prefer bouncing opposite incoming horizontal velocity when corridor room allows
  const bouncePrefDir =
    curState.vx > 30 ? -1 : curState.vx < -30 ? 1 : primaryDir;
  const orderedDirs =
    bouncePrefDir === primaryDir ? [primaryDir, -primaryDir] : [primaryDir, bouncePrefDir];
  let probeBudget = 20;
  let bestResult: {
    bar: BarPiece;
    rails: TransferRailPiece[];
    railGeoms: RailGeometry[];
    endX: number;
    yErr: number;
  } | null = null;

  for (let dIdx = 0; dIdx < orderedDirs.length && probeBudget > 0; dIdx++) {
    const railDir = orderedDirs[dIdx];
    const dirCandidates = dIdx === 0 ? candidates : candidates.slice(0, 4);
    for (const cand of dirCandidates) {
      if (probeBudget <= 0) break;
      // Build adaptive catch-time + entry-mode attempts (lip drop-in AND concave saddle arc-in)
      const isUpLaunch =
        cand.variant === "u" || cand.variant === "cradle" || cand.variant === "v";
      const airReserve = Math.round((isUpLaunch ? 28 : 14) / Math.max(0.75, gravScale));
      const maxCatch = Math.max(14, totalBridgeTicks - (isUpLaunch ? 36 : 24));
      const catchTicksList =
        totalBridgeTicks < 66
          ? [12, 16]
          : totalBridgeTicks < 96
            ? [14, 20, 28]
            : [14, 22, 34, 46];
      const maxCorridorMidArm = Math.min(
        96,
        Math.max(46, Math.round((maxBound - minBound) * 0.36))
      );
      const lenPerArm = variantLengthPerArm(cand.variant);

      type EntryAttempt = {
        catchTicks: number;
        armLength: number;
        boost: number;
        vxTarget: number;
        vyLaunch: number;
        catchLocalX: number;
        catchLocalY: number;
      };
      const attempts: EntryAttempt[] = [];

      // Unified Real-Physics Tangential Entry: align incoming marble velocity along the rail's exact local tangent
      // at either the entry lip (u=0.04) or concave entry shoulder (u=0.16, 0.24) so marbles glide smoothly onto
      // real non-sticky rods without horizontal wall-slam, then ride long sweeping arcs and launch upward!
      const entryUs =
        cand.variant === "straight"
          ? [0.04, 0.12]
          : [0.04, 0.12, 0.20];

      for (const ct of catchTicksList) {
        if (ct > maxCatch || attempts.length >= 6) break;
        const catchSec = ct * FIXED_DT;
        const remTicks = totalBridgeTicks - ct;
        const vAlongBase = Math.round((remTicks < 56 ? 268 : 245) * gravScale);
        const usableTicks = Math.max(18, remTicks - airReserve);
        const maxReachArm = Math.round((usableTicks * FIXED_DT * vAlongBase) / lenPerArm);
        const longArm = Math.max(
          34,
          Math.min(maxCorridorMidArm, cand.armLength, maxReachArm)
        );
        const armChoices =
          longArm > 48
            ? [longArm, Math.max(34, Math.round(longArm * 0.72))]
            : [longArm];
        const dynBoost = remTicks < 48 ? 0.12 : remTicks < 70 ? 0.0 : cand.boost;

        for (const armLen of armChoices) {
          if (attempts.length >= 6) break;
          const protoRail: TransferRailPiece = {
            id: `song_${song.id}_${chain.id}_midrail_${midRailCount}`,
            variant: cand.variant,
            x: 0,
            y: 0,
            rotation: railDir > 0 ? cand.rotMag : -cand.rotMag,
            armLength: armLen,
            openingAngle: cand.variant === "v" ? cand.openingAngle : 90,
            curvature: cand.curvature,
            slopeBias: cand.slopeBias,
            railSpacing: 12.8,
            bridgeSpacing: cand.bridgeSpacing,
            boost: dynBoost,
            flipped: railDir < 0,
            trackChannel: chain.trackChannel,
          };
          const lg = buildRailGeometry(protoRail);
          const vInto = Math.round((cand.variant === "straight" ? 20 : 26) * gravScale);

          let addedForArm = false;
          for (const uEntry of entryUs) {
            if (addedForArm) break;
            const idx = Math.min(
              lg.centerPoints.length - 2,
              Math.max(1, Math.round(uEntry * (lg.centerPoints.length - 1)))
            );
            const pt = lg.centerPoints[idx];
            const ptNext = lg.centerPoints[idx + 1];
            const tLen = Math.hypot(ptNext.x - pt.x, ptNext.y - pt.y) || 1;
            const tx = (ptNext.x - pt.x) / tLen;
            const ty = (ptNext.y - pt.y) / tLen;
            let unx = ty;
            let uny = -tx;
            if (uny > 0) {
              unx = -unx;
              uny = -uny;
            }
            for (const vMul of [1.0, 0.80, 1.15]) {
              const vAlong = Math.round(vAlongBase * vMul);
              const vxTarget = tx * vAlong - unx * vInto;
              const vyArrival = ty * vAlong - uny * vInto;
              const vyLaunch = vyArrival - effectiveGravity * catchSec;
              if (isBounceFeasible(curState, vxTarget, vyLaunch)) {
                attempts.push({
                  catchTicks: ct,
                  armLength: armLen,
                  boost: dynBoost,
                  vxTarget,
                  vyLaunch,
                  catchLocalX: pt.x + unx * (lg.supportHeight + 0.35),
                  catchLocalY: pt.y + uny * (lg.supportHeight + 0.35),
                });
                addedForArm = true;
                break;
              }
            }
          }
        }
      }

      for (const att of attempts) {
        const catchSec = att.catchTicks * FIXED_DT;
        const catchWorldX = round2(curState.x + att.vxTarget * catchSec);
        const catchWorldY = round2(
          curState.y +
          att.vyLaunch * catchSec +
          0.5 * effectiveGravity * catchSec * catchSec
        );

        const rail: TransferRailPiece = {
          id: `song_${song.id}_${chain.id}_midrail_${midRailCount}`,
          variant: cand.variant,
          x: round2(catchWorldX - att.catchLocalX),
          y: round2(catchWorldY - att.catchLocalY),
          rotation: round3(railDir > 0 ? cand.rotMag : -cand.rotMag),
          armLength: att.armLength,
          openingAngle: cand.variant === "v" ? cand.openingAngle : 90,
          curvature: cand.curvature,
          slopeBias: cand.slopeBias,
          railSpacing: 12.8,
          bridgeSpacing: cand.bridgeSpacing,
          boost: att.boost,
          flipped: railDir < 0,
          trackChannel: chain.trackChannel,
        };
        const railGeom = buildRailGeometry(rail);

        if (railGeom.bounds.minX < minBound - 12 || railGeom.bounds.maxX > maxBound + 12) {
          continue;
        }
        if (railOverlapsScene(railGeom, existingRailGeoms, midSnapshot.bars)) {
          continue;
        }

        const catchSubsteps = att.catchTicks * SUB_STEPS;
        const solved = solveExactBounce(
          curState,
          catchWorldX,
          catchWorldY,
          catchSubsteps,
          effectiveGravity
        );
        if (solved.restitution < 0.08 || solved.restitution > 2.8) {
          continue;
        }

        let maxBarHalf = halfLen;
        if (Math.abs(solved.ny) < 0.72) maxBarHalf = Math.min(maxBarHalf, 24);

        const cx = curState.x - solved.nx * (minDist - solved.penetration);
        const cy = curState.y - solved.ny * (minDist - solved.penetration);
        const barId = `song_${song.id}_${chain.id}_${musicIdx}`;

        const makeBarWithHalf = (hl: number): BarPiece => ({
          id: barId,
          ax: round2(cx - solved.tx * hl),
          ay: round2(cy - solved.ty * hl),
          bx: round2(cx + solved.tx * hl),
          by: round2(cy + solved.ty * hl),
          material: barNote.material,
          locked: false,
          fixedMidi: barNote.midi,
          instrumentOverride: resolvedInst,
          drumOverride: barNote.drum,
          customRestitution: round4(solved.restitution),
          noteLabel: barNote.label,
          trackChannel: chain.trackChannel,
        });

        const halfOptions = [maxBarHalf, 24, 20, 16].filter(
          (v, idx, arr) => v <= maxBarHalf + 0.01 && arr.indexOf(v) === idx
        );
        let chosenBar: BarPiece | null = null;
        for (const hl of halfOptions) {
          const testBar = makeBarWithHalf(hl);
          let clipsEarly = false;
          for (let k = 1; k <= maxBackSteps; k++) {
            const dtBack = k * SUB_DT;
            const px = curState.x - curState.vx * dtBack;
            const py =
              curState.y - curState.vy * dtBack + 0.5 * effectiveGravity * dtBack * dtBack;
            const cp = closestPointOnSegment(px, py, testBar.ax, testBar.ay, testBar.bx, testBar.by);
            if ((px - cp.cx) ** 2 + (py - cp.cy) ** 2 < minDistSq) {
              clipsEarly = true;
              break;
            }
          }
          if (!clipsEarly) {
            const midX = (testBar.ax + testBar.bx) * 0.5;
            const midY = (testBar.ay + testBar.by) * 0.5;
            const minBarClear = Math.min(
              projectPointOntoRailDist(railGeom, midX, midY),
              projectPointOntoRailDist(railGeom, testBar.ax, testBar.ay),
              projectPointOntoRailDist(railGeom, testBar.bx, testBar.by)
            );
            if (minBarClear >= 20) {
              chosenBar = testBar;
              break;
            }
          }
        }
        if (!chosenBar) continue;
        if (probeBudget <= 0) break;
        probeBudget--;

        // Simulate from midSnapshot -> nextTargetTick in real stepFixed for 100% bit-exact parity
        const probe = cloneWorldForProbe(midSnapshot);
        probe.bars.push({ ...chosenBar });
        probe.rails.push({ ...rail });

        const nextTargetTick = curTick + totalBridgeTicks;
        let barHitCount = 0;
        let barHitTick = -1;
        let otherBarHits = 0;
        let bumperHits = 0;
        let entered = false;
        let exited = false;
        let enterCount = 0;
        let enterTick = -1;
        let exitTick = -1;
        let onTicks = 0;
        let minT = 1;
        let maxT = 0;
        let prevOnT = -1;
        let maxTJump = 0;
        const isWaveRail = cand.variant === "s" || cand.variant === "double_s";
        const maxAllowedEnters = isWaveRail ? 3 : 2;
        const maxAllowedJump = cand.variant === "straight" ? 0.14 : isWaveRail ? 0.38 : 0.22;

        for (let t = midTick; t < nextTargetTick; t++) {
          const evs = stepFixed(probe, true);
          for (const ev of evs) {
            if (ev.type === "bar_hit") {
              if (ev.barId === chosenBar.id) {
                barHitCount++;
                barHitTick = t;
              } else {
                otherBarHits++;
              }
            } else if (ev.type === "bumper_hit") {
              bumperHits++;
            } else if (ev.type === "rail_enter" && ev.railId === rail.id) {
              if (!entered) enterTick = t;
              entered = true;
              enterCount++;
            } else if (ev.type === "rail_exit" && ev.railId === rail.id) {
              exited = true;
              exitTick = t;
            }
          }
          const pm = probe.marbles[0];
          if (pm && pm.activeRailId === rail.id && pm.activeRailT !== undefined) {
            const rt = pm.activeRailT;
            if (rt < minT) minT = rt;
            if (rt > maxT) maxT = rt;
            if (prevOnT >= 0 && rt > prevOnT) {
              const jump = rt - prevOnT;
              if (jump > maxTJump) maxTJump = jump;
            }
            prevOnT = rt;
            onTicks++;
          }
          // Fast early-abort on already-invalid probes (saves ~70% of wasted simulation ticks)
          if (
            !pm ||
            otherBarHits > 0 ||
            bumperHits > 0 ||
            barHitCount > 1 ||
            (barHitTick >= 0 && Math.abs(barHitTick - curTick) > 1) ||
            (t > curTick + 2 && barHitCount === 0) ||
            enterCount > maxAllowedEnters ||
            maxTJump > maxAllowedJump ||
            (entered && minT > 0.34) ||
            pm.x < minBound - 44 ||
            pm.x > maxBound + 44
          ) {
            break;
          }
        }

        const m = probe.marbles[0];
        const endRailClear = m ? projectPointOntoRailDist(railGeom, m.x, m.y) : 0;
        if (
          !m ||
          barHitCount !== 1 ||
          Math.abs(barHitTick - curTick) > 1 ||
          otherBarHits > 0 ||
          bumperHits > 0 ||
          !entered ||
          !exited ||
          enterCount < 1 ||
          enterCount > (isWaveRail ? 3 : 2) ||
          onTicks < 8 ||
          minT > 0.34 ||
          maxT < (isWaveRail ? 0.72 : 0.84) ||
          maxTJump > (cand.variant === "straight" ? 0.14 : isWaveRail ? 0.38 : 0.22) ||
          exitTick - enterTick < 8 ||
          exitTick > nextTargetTick - 5 ||
          m.vy <= Math.max(20, 32 * Math.max(0.55, fallSpeedScale)) ||
          m.y < curState.y + 6 ||
          Math.hypot(m.vx, m.vy) > MAX_SPEED - 30 ||
          endRailClear < 24 ||
          m.x < minBound - 8 ||
          m.x > maxBound + 8
        ) {
          continue;
        }

        const yErr = targetEndY !== undefined ? Math.abs(m.y - targetEndY) : 0;
        if (targetEndY !== undefined && maxSyncYErr !== undefined && yErr > maxSyncYErr) {
          continue;
        }

        const candResult = {
          bar: chosenBar,
          rails: [rail],
          railGeoms: [railGeom],
          endX: m.x,
          yErr,
        };
        if (targetEndY === undefined || yErr <= 42) {
          return {
            bar: candResult.bar,
            rails: candResult.rails,
            railGeoms: candResult.railGeoms,
            endX: candResult.endX,
          };
        }
        if (!bestResult || yErr < bestResult.yErr) {
          bestResult = candResult;
        }
      }
    }
  }

  if (bestResult) {
    return {
      bar: bestResult.bar,
      rails: bestResult.rails,
      railGeoms: bestResult.railGeoms,
      endX: bestResult.endX,
    };
  }
  return null;
}

/**
 * Bridges extended musical rests (0.8s..3.1s) with a flowing chained 2-rail switchback cascade
 * (Rail A smoothly catches & decelerates -> brief mid-air glide -> Rail B curves back into Bar i+1).
 */
function tryPlaceChainedDualRails(
  song: MarbleSongDef,
  chain: SongPhraseChain,
  cIdx: number,
  midRailCount: number,
  barNote: WaypointNote,
  musicIdx: number,
  timbreOverride: MelodicInstrumentId | undefined,
  midSnapshot: WorldState,
  midTick: number,
  curTick: number,
  curState: SimState,
  prevDtTicks: number,
  halfLen: number,
  totalBridgeTicks: number,
  minBound: number,
  maxBound: number,
  existingRailGeoms: RailGeometry[],
  effectiveGravity: number,
  fallSpeedScale: number,
  _barSpacingScale: number,
  targetEndY?: number,
  maxSyncYErr?: number,
  allowStraight = true
): {
  bar: BarPiece;
  rails: TransferRailPiece[];
  railGeoms: RailGeometry[];
  endX: number;
} | null {
  if (totalBridgeTicks < 90 || totalBridgeTicks > 480) return null;

  const midCorridor = (minBound + maxBound) * 0.5;
  const corridorSpan = Math.max(180, maxBound - minBound);
  const primaryDir = curState.x > midCorridor ? -1 : 1;
  const isVeryLongRest = totalBridgeTicks >= 240;
  const dirs = isVeryLongRest ? [primaryDir, -primaryDir] : [primaryDir];
  const variantsA = rotatedCurvedVariants(cIdx * 3 + midRailCount * 2 + musicIdx)
    .filter((v) => allowStraight || v !== "straight")
    .slice(0, isVeryLongRest ? 4 : 2);
  let bestChainResult: {
    bar: BarPiece;
    rails: TransferRailPiece[];
    railGeoms: RailGeometry[];
    endX: number;
    yErr: number;
  } | null = null;

  const spec = MATERIALS[barNote.material];
  const minDist = MARBLE_RADIUS + spec.thickness * 0.5;
  const minDistSq = (minDist - 0.05) * (minDist - 0.05);
  const maxBackSteps = Math.max(32, Math.min(90, prevDtTicks * SUB_STEPS - 6));
  const resolvedInst: MelodicInstrumentId | undefined = barNote.drum
    ? undefined
    : timbreOverride ?? barNote.instrument ?? chain.defaultInstrument;

  const gravScale = Math.sqrt(Math.max(0.55, fallSpeedScale));
  const maxCorridorArm = Math.min(82, Math.max(44, Math.round(corridorSpan * 0.30)));
  const baseLegArm = Math.min(
    maxCorridorArm,
    Math.round(
      (totalBridgeTicks < 135
        ? 44
        : totalBridgeTicks < 210
          ? 56
          : totalBridgeTicks < 280
            ? 68
            : 80) * gravScale
    )
  );

  for (const dirA of dirs) {
    for (const varA of variantsA) {
      const rotA =
        varA === "straight"
          ? 0.03
          : varA === "v"
            ? 0.56
            : varA === "u"
              ? 0.16
              : varA === "cradle"
                ? 0.14
                : varA === "double_s"
                  ? 0.26
                  : 0.16;
      const boostA =
        varA === "straight"
          ? isVeryLongRest
            ? -0.22
            : -0.06
          : isVeryLongRest
            ? -0.36
            : varA === "cradle"
              ? -0.22
              : varA === "chute"
                ? -0.18
                : varA === "double_s"
                  ? -0.10
                  : -0.14;
      const armA = Math.max(34, Math.min(maxCorridorArm, Math.round(baseLegArm * variantArmFactor(varA))));

      const candA: TransferRailPiece = {
        id: `song_${song.id}_${chain.id}_midrail_${midRailCount}`,
        variant: varA,
        x: 0,
        y: 0,
        rotation: dirA > 0 ? rotA : -rotA,
        armLength: armA,
        openingAngle: varA === "v" ? 80 : 90,
        curvature: varA === "double_s" ? 0.74 : varA === "chute" ? 0.78 : 0.82,
        slopeBias: varA === "straight" ? 0.14 : 0.28,
        railSpacing: 12.8,
        bridgeSpacing: 18,
        boost: boostA,
        flipped: dirA < 0,
        trackChannel: chain.trackChannel,
      };
      const localGeomA = buildRailGeometry(candA);
      const vAlongA = Math.round((isVeryLongRest ? 205 : 235) * gravScale);
      const vIntoA = Math.round((varA === "straight" ? 20 : 26) * gravScale);
      const entryUsA =
        varA === "straight"
          ? [0.04, 0.12]
          : [0.04, 0.12, 0.18];

      // Adaptively choose the first tangential entry point + catchTicks that produces a physically valid bounce off Bar i
      let catchTicks = -1;
      let vyLaunchA = 0;
      let vxTargetA = 0;
      let catchLocalAX = 0;
      let catchLocalAY = 0;
      const maxChainCatch = Math.min(72, totalBridgeTicks - 66);
      const catchCandidates = isVeryLongRest ? [44, 56, 30, 18] : [16, 26, 38, 52];
      for (const uEntry of entryUsA) {
        if (catchTicks >= 0) break;
        const idx = Math.min(
          localGeomA.centerPoints.length - 2,
          Math.max(1, Math.round(uEntry * (localGeomA.centerPoints.length - 1)))
        );
        const pt = localGeomA.centerPoints[idx];
        const ptNext = localGeomA.centerPoints[idx + 1];
        const tLen = Math.hypot(ptNext.x - pt.x, ptNext.y - pt.y) || 1;
        const tx = (ptNext.x - pt.x) / tLen;
        const ty = (ptNext.y - pt.y) / tLen;
        let unx = ty;
        let uny = -tx;
        if (uny > 0) {
          unx = -unx;
          uny = -uny;
        }
        const candVx = tx * vAlongA - unx * vIntoA;
        const candVyArr = ty * vAlongA - uny * vIntoA;
        for (const ct of catchCandidates) {
          if (ct > maxChainCatch) continue;
          const vyL = candVyArr - effectiveGravity * (ct * FIXED_DT);
          if (isBounceFeasible(curState, candVx, vyL)) {
            catchTicks = ct;
            vyLaunchA = vyL;
            vxTargetA = candVx;
            catchLocalAX = pt.x + unx * (localGeomA.supportHeight + 0.35);
            catchLocalAY = pt.y + uny * (localGeomA.supportHeight + 0.35);
            break;
          }
        }
      }
      if (catchTicks < 0) continue;
      const catchSec = catchTicks * FIXED_DT;
      const catchWorldAX = round2(curState.x + vxTargetA * catchSec);
      const catchWorldAY = round2(
        curState.y + vyLaunchA * catchSec + 0.5 * effectiveGravity * catchSec * catchSec
      );

      const railA: TransferRailPiece = {
        ...candA,
        x: round2(catchWorldAX - catchLocalAX),
        y: round2(catchWorldAY - catchLocalAY),
        rotation: round3(candA.rotation),
      };
      const geomA = buildRailGeometry(railA);
      if (geomA.bounds.minX < minBound - 12 || geomA.bounds.maxX > maxBound + 12) continue;
      if (railOverlapsScene(geomA, existingRailGeoms, midSnapshot.bars)) continue;

      const solved = solveExactBounce(
        curState,
        catchWorldAX,
        catchWorldAY,
        catchTicks * SUB_STEPS,
        effectiveGravity
      );
      if (solved.restitution < 0.08 || solved.restitution > 2.8) continue;
      let maxBarHalf = halfLen;
      if (Math.abs(solved.ny) < 0.72) maxBarHalf = Math.min(maxBarHalf, 24);
      const cx = curState.x - solved.nx * (minDist - solved.penetration);
      const cy = curState.y - solved.ny * (minDist - solved.penetration);
      const barId = `song_${song.id}_${chain.id}_${musicIdx}`;
      const makeBarWithHalf = (hl: number): BarPiece => ({
        id: barId,
        ax: round2(cx - solved.tx * hl),
        ay: round2(cy - solved.ty * hl),
        bx: round2(cx + solved.tx * hl),
        by: round2(cy + solved.ty * hl),
        material: barNote.material,
        locked: false,
        fixedMidi: barNote.midi,
        instrumentOverride: resolvedInst,
        drumOverride: barNote.drum,
        customRestitution: round4(solved.restitution),
        noteLabel: barNote.label,
        trackChannel: chain.trackChannel,
      });

      const halfOptions = [maxBarHalf, 24, 20, 16].filter(
        (v, idx, arr) => v <= maxBarHalf + 0.01 && arr.indexOf(v) === idx
      );
      let chosenBar: BarPiece | null = null;
      for (const hl of halfOptions) {
        const testBar = makeBarWithHalf(hl);
        let clipsEarly = false;
        for (let k = 1; k <= maxBackSteps; k++) {
          const dtBack = k * SUB_DT;
          const px = curState.x - curState.vx * dtBack;
          const py = curState.y - curState.vy * dtBack + 0.5 * effectiveGravity * dtBack * dtBack;
          const cp = closestPointOnSegment(px, py, testBar.ax, testBar.ay, testBar.bx, testBar.by);
          if ((px - cp.cx) ** 2 + (py - cp.cy) ** 2 < minDistSq) {
            clipsEarly = true;
            break;
          }
        }
        if (!clipsEarly) {
          const midX = (testBar.ax + testBar.bx) * 0.5;
          const midY = (testBar.ay + testBar.by) * 0.5;
          const minBarClear = Math.min(
            projectPointOntoRailDist(geomA, midX, midY),
            projectPointOntoRailDist(geomA, testBar.ax, testBar.ay),
            projectPointOntoRailDist(geomA, testBar.bx, testBar.by)
          );
          if (minBarClear >= 21) {
            chosenBar = testBar;
            break;
          }
        }
      }
      if (!chosenBar) continue;

      // Simulate Rail A leg to locate its clean exit & mid-air handoff window
      const probeA = cloneWorldForProbe(midSnapshot);
      probeA.bars.push({ ...chosenBar });
      probeA.rails.push({ ...railA });

      const nextTargetTick = curTick + totalBridgeTicks;
      let barHitCountA = 0;
      let barHitTickA = -1;
      let otherBarHitsA = 0;
      let enteredA = false;
      let exitedA = false;
      let enterTickA = -1;
      let exitTickA = -1;
      const handoffStates: Array<{ tick: number; x: number; y: number; vx: number; vy: number }> = [];

      let enterCountA = 0;
      let onTicksA = 0;
      let minTA = 1;
      let maxTA = 0;
      let prevOnTA = -1;
      let maxTJumpA = 0;

      for (let t = midTick; t < nextTargetTick - 24; t++) {
        const evs = stepFixed(probeA, true);
        for (const ev of evs) {
          if (ev.type === "bar_hit") {
            if (ev.barId === chosenBar.id) {
              barHitCountA++;
              barHitTickA = t;
            } else {
              otherBarHitsA++;
            }
          } else if (ev.type === "rail_enter" && ev.railId === railA.id) {
            if (!enteredA) enterTickA = t;
            enteredA = true;
            enterCountA++;
          } else if (ev.type === "rail_exit" && ev.railId === railA.id) {
            exitedA = true;
            exitTickA = t;
          }
        }
        const pmA = probeA.marbles[0];
        if (pmA && pmA.activeRailId === railA.id && pmA.activeRailT !== undefined) {
          const rt = pmA.activeRailT;
          if (rt < minTA) minTA = rt;
          if (rt > maxTA) maxTA = rt;
          if (prevOnTA >= 0 && rt > prevOnTA) {
            const jump = rt - prevOnTA;
            if (jump > maxTJumpA) maxTJumpA = jump;
          }
          prevOnTA = rt;
          onTicksA++;
        }
        if (exitedA && probeA.marbles[0]) {
          const dtAfter = t - exitTickA;
          if (
            (!isVeryLongRest && (dtAfter === 10 || dtAfter === 18)) ||
            (isVeryLongRest && (dtAfter === 16 || dtAfter === 28 || dtAfter === 42))
          ) {
            const pm = probeA.marbles[0];
            handoffStates.push({ tick: t, x: pm.x, y: pm.y, vx: pm.vx, vy: pm.vy });
          }
          if (dtAfter > (isVeryLongRest ? 46 : 20)) break;
        }
      }

      if (
        barHitCountA !== 1 ||
        Math.abs(barHitTickA - curTick) > 1 ||
        otherBarHitsA > 0 ||
        !enteredA ||
        !exitedA ||
        enterCountA < 1 ||
        enterCountA > 2 ||
        onTicksA < 8 ||
        minTA > 0.30 ||
        maxTA < 0.82 ||
        maxTJumpA > 0.22 ||
        exitTickA - enterTickA < 8 ||
        handoffStates.length === 0
      ) {
        continue;
      }

      // Now pair Rail B as a flowing switchback catching the marble gracefully after Rail A exit
      const variantsB = rotatedCurvedVariants(cIdx + midRailCount + 2).filter((v) => v !== varA);
      const geomsWithA = [...existingRailGeoms, geomA];

      for (const ho of handoffStates) {
        const remTicks = nextTargetTick - ho.tick;
        if (remTicks < 30) continue;
        // Prefer sweeping back toward corridor center (switchback visual flow)
        const dirB = ho.x > midCorridor ? -1 : 1;
        const baseArmB = Math.min(
          maxCorridorArm,
          Math.round(
            (remTicks < 62 ? 46 : remTicks < 105 ? 58 : remTicks < 170 ? 72 : 84) * gravScale
          )
        );

        for (const varB of variantsB.slice(0, isVeryLongRest ? 3 : 2)) {
          const rotB =
            varB === "straight"
              ? 0.03
              : varB === "v"
                ? 0.56
                : varB === "u"
                  ? 0.16
                  : varB === "cradle"
                    ? 0.14
                    : varB === "double_s"
                      ? 0.26
                      : 0.16;
          const boostB =
            varB === "straight"
              ? isVeryLongRest
                ? -0.22
                : -0.06
              : isVeryLongRest
                ? -0.36
                : varB === "cradle"
                  ? -0.22
                  : varB === "chute"
                    ? -0.18
                    : varB === "double_s"
                      ? -0.10
                      : -0.14;
          const armB = Math.max(34, Math.min(maxCorridorArm, Math.round(baseArmB * variantArmFactor(varB))));
          const candB: TransferRailPiece = {
            id: `song_${song.id}_${chain.id}_midrail_${midRailCount + 1}`,
            variant: varB,
            x: 0,
            y: 0,
            rotation: dirB > 0 ? rotB : -rotB,
            armLength: armB,
            openingAngle: varB === "v" ? 80 : 90,
            curvature: varB === "double_s" ? 0.74 : varB === "chute" ? 0.78 : 0.82,
            slopeBias: varB === "straight" ? 0.14 : 0.28,
            railSpacing: 12.8,
            bridgeSpacing: 16,
            boost: boostB,
            flipped: dirB < 0,
            trackChannel: chain.trackChannel,
          };
          const localGeomB = buildRailGeometry(candB);
          const catchLocalBX =
            localGeomB.entryPoint.x +
            localGeomB.entryTangent.x * 9 +
            localGeomB.entryUpNormal.x * (localGeomB.supportHeight + 0.3);
          const catchLocalBY =
            localGeomB.entryPoint.y +
            localGeomB.entryTangent.y * 9 +
            localGeomB.entryUpNormal.y * (localGeomB.supportHeight + 0.3);

          const railB: TransferRailPiece = {
            ...candB,
            x: round2(ho.x - catchLocalBX),
            y: round2(ho.y - catchLocalBY),
            rotation: round3(candB.rotation),
          };
          const geomB = buildRailGeometry(railB);
          if (geomB.bounds.minX < minBound - 12 || geomB.bounds.maxX > maxBound + 12) continue;
          if (railOverlapsScene(geomB, geomsWithA, [...midSnapshot.bars, chosenBar])) continue;

          // Bit-exact verification of full Bar i -> Rail A -> Rail B -> nextTargetTick
          const probeFull = cloneWorldForProbe(midSnapshot);
          probeFull.bars.push({ ...chosenBar });
          probeFull.rails.push({ ...railA }, { ...railB });

          let hitCnt = 0;
          let hitTick = -1;
          let otherHits = 0;
          let entA = false;
          let extA = false;
          let entCountA = 0;
          let entB = false;
          let extB = false;
          let entCountB = 0;
          let entTickB = -1;
          let extTickB = -1;
          let onTicksB = 0;
          let minTB = 1;
          let maxTB = 0;
          let prevOnTB = -1;
          let maxTJumpB = 0;

          const hoCs: Array<{ tick: number; x: number; y: number; vx: number; vy: number }> = [];
          for (let t = midTick; t < nextTargetTick; t++) {
            const evs = stepFixed(probeFull, true);
            for (const ev of evs) {
              if (ev.type === "bar_hit") {
                if (ev.barId === chosenBar.id) {
                  hitCnt++;
                  hitTick = t;
                } else {
                  otherHits++;
                }
              } else if (ev.type === "rail_enter") {
                if (ev.railId === railA.id) {
                  entA = true;
                  entCountA++;
                } else if (ev.railId === railB.id) {
                  if (!entB) entTickB = t;
                  entB = true;
                  entCountB++;
                }
              } else if (ev.type === "rail_exit") {
                if (ev.railId === railA.id) extA = true;
                else if (ev.railId === railB.id) {
                  extB = true;
                  extTickB = t;
                }
              }
            }
            const pmF = probeFull.marbles[0];
            if (pmF && pmF.activeRailId === railB.id && pmF.activeRailT !== undefined) {
              const rt = pmF.activeRailT;
              if (rt < minTB) minTB = rt;
              if (rt > maxTB) maxTB = rt;
              if (prevOnTB >= 0 && rt > prevOnTB) {
                const jump = rt - prevOnTB;
                if (jump > maxTJumpB) maxTJumpB = jump;
              }
              prevOnTB = rt;
              onTicksB++;
            }
            if (isVeryLongRest && extB && pmF) {
              const dtB = t - extTickB;
              if (dtB === 14 || dtB === 26 || dtB === 38) {
                hoCs.push({ tick: t, x: pmF.x, y: pmF.y, vx: pmF.vx, vy: pmF.vy });
              }
            }
          }

          const baseBValid =
            hitCnt === 1 &&
            Math.abs(hitTick - curTick) <= 1 &&
            otherHits === 0 &&
            entA &&
            extA &&
            entCountA >= 1 &&
            entCountA <= 2 &&
            entB &&
            extB &&
            entCountB >= 1 &&
            entCountB <= 3 &&
            onTicksB >= 8 &&
            minTB <= 0.32 &&
            maxTB >= 0.74 &&
            maxTJumpB <= 0.36 &&
            extTickB - entTickB >= 8;

          // For ultra-long musical rests (>= 2.0s, e.g. 3.13s in Fur Elise bass), extend into a
          // sweeping 3-Rail Switchback Cascade (Rail A -> Rail B -> Rail C) so ZERO silent bars are ever needed!
          if (isVeryLongRest && baseBValid && hoCs.length > 0) {
            const variantsC = rotatedCurvedVariants(cIdx + midRailCount + 4)
              .filter((v) => v !== varB)
              .slice(0, 3);
            const geomsWithAB = [...geomsWithA, geomB];

            for (const hoC of hoCs) {
              if (nextTargetTick - hoC.tick < 38) continue;
              const dirC = hoC.x > midCorridor ? -1 : 1;
              const remTicksC = nextTargetTick - hoC.tick;
              const baseArmC = Math.min(
                maxCorridorArm,
                Math.round(
                  (remTicksC < 80 ? 38 : remTicksC < 140 ? 50 : 60) * gravScale
                )
              );

              for (const varC of variantsC) {
              const rotC =
                varC === "straight"
                  ? 0.03
                  : varC === "v"
                    ? 0.54
                    : varC === "u"
                      ? 0.18
                      : varC === "cradle"
                        ? 0.16
                        : varC === "double_s"
                          ? 0.24
                          : 0.16;
              const boostC = varC === "straight" ? -0.22 : -0.36;
              const armC = Math.max(20, Math.round(baseArmC * variantArmFactor(varC)));
              const candC: TransferRailPiece = {
                id: `song_${song.id}_${chain.id}_midrail_${midRailCount + 2}`,
                variant: varC,
                x: 0,
                y: 0,
                rotation: dirC > 0 ? rotC : -rotC,
                armLength: armC,
                openingAngle: varC === "v" ? 80 : 90,
                curvature: varC === "double_s" ? 0.74 : varC === "chute" ? 0.78 : 0.84,
                slopeBias: varC === "straight" ? 0.14 : 0.26,
                railSpacing: 12.8,
                bridgeSpacing: 16,
                boost: boostC,
                flipped: dirC < 0,
                trackChannel: chain.trackChannel,
              };
              const localGeomC = buildRailGeometry(candC);
              const catchLocalCX =
                localGeomC.entryPoint.x +
                localGeomC.entryTangent.x * 9 +
                localGeomC.entryUpNormal.x * (localGeomC.supportHeight + 0.3);
              const catchLocalCY =
                localGeomC.entryPoint.y +
                localGeomC.entryTangent.y * 9 +
                localGeomC.entryUpNormal.y * (localGeomC.supportHeight + 0.3);
              const railC: TransferRailPiece = {
                ...candC,
                x: round2(hoC.x - catchLocalCX),
                y: round2(hoC.y - catchLocalCY),
                rotation: round3(candC.rotation),
              };
              const geomC = buildRailGeometry(railC);
              if (geomC.bounds.minX < minBound - 12 || geomC.bounds.maxX > maxBound + 12) continue;
              if (railOverlapsScene(geomC, geomsWithAB, [...midSnapshot.bars, chosenBar])) continue;

              const probe3 = cloneWorldForProbe(midSnapshot);
              probe3.bars.push({ ...chosenBar });
              probe3.rails.push({ ...railA }, { ...railB }, { ...railC });

              let hit3 = 0;
              let hitTick3 = -1;
              let other3 = 0;
              let entC = false;
              let extC = false;
              let entCountC = 0;
              let extTickC = -1;
              let onTicksC = 0;
              let minTC = 1;
              let maxTC = 0;
              for (let t = midTick; t < nextTargetTick; t++) {
                const evs3 = stepFixed(probe3, true);
                for (const ev of evs3) {
                  if (ev.type === "bar_hit") {
                    if (ev.barId === chosenBar.id) {
                      hit3++;
                      hitTick3 = t;
                    } else {
                      other3++;
                    }
                  } else if (ev.type === "rail_enter" && ev.railId === railC.id) {
                    entC = true;
                    entCountC++;
                  } else if (ev.type === "rail_exit" && ev.railId === railC.id) {
                    extC = true;
                    extTickC = t;
                  }
                }
                const pm3 = probe3.marbles[0];
                if (pm3 && pm3.activeRailId === railC.id && pm3.activeRailT !== undefined) {
                  if (pm3.activeRailT < minTC) minTC = pm3.activeRailT;
                  if (pm3.activeRailT > maxTC) maxTC = pm3.activeRailT;
                  onTicksC++;
                }
              }
              const m3 = probe3.marbles[0];
              if (
                m3 &&
                hit3 === 1 &&
                Math.abs(hitTick3 - curTick) <= 1 &&
                other3 === 0 &&
                entC &&
                extC &&
                entCountC >= 1 &&
                entCountC <= 3 &&
                onTicksC >= 8 &&
                minTC <= 0.32 &&
                maxTC >= 0.74 &&
                extTickC <= nextTargetTick - 5 &&
                m3.vy > Math.max(20, 34 * Math.max(0.55, fallSpeedScale)) &&
                Math.hypot(m3.vx, m3.vy) <= MAX_SPEED - 30 &&
                m3.x >= minBound - 8 &&
                m3.x <= maxBound + 8
              ) {
                const clear3 = Math.min(
                  projectPointOntoRailDist(geomA, m3.x, m3.y),
                  projectPointOntoRailDist(geomB, m3.x, m3.y),
                  projectPointOntoRailDist(geomC, m3.x, m3.y)
                );
                const yErr3 = targetEndY !== undefined ? Math.abs(m3.y - targetEndY) : 0;
                if (
                  clear3 >= 22 &&
                  (targetEndY === undefined || maxSyncYErr === undefined || yErr3 <= maxSyncYErr)
                ) {
                  const candRes3 = {
                    bar: chosenBar,
                    rails: [railA, railB, railC],
                    railGeoms: [geomA, geomB, geomC],
                    endX: m3.x,
                    yErr: yErr3,
                  };
                  if (targetEndY === undefined || yErr3 <= 48) {
                    return {
                      bar: candRes3.bar,
                      rails: candRes3.rails,
                      railGeoms: candRes3.railGeoms,
                      endX: candRes3.endX,
                    };
                  }
                  if (!bestChainResult || yErr3 < bestChainResult.yErr) {
                    bestChainResult = candRes3;
                  }
                }
              }
            }
            }
          }

          const m = probeFull.marbles[0];
          const clearB = m ? projectPointOntoRailDist(geomB, m.x, m.y) : 0;
          const clearA = m ? projectPointOntoRailDist(geomA, m.x, m.y) : 0;
          if (
            !m ||
            !baseBValid ||
            extTickB > nextTargetTick - 5 ||
            m.vy <= Math.max(20, 34 * Math.max(0.55, fallSpeedScale)) ||
            Math.hypot(m.vx, m.vy) > MAX_SPEED - 30 ||
            Math.min(clearA, clearB) < 22 ||
            m.x < minBound - 8 ||
            m.x > maxBound + 8
          ) {
            continue;
          }

          const yErr = targetEndY !== undefined ? Math.abs(m.y - targetEndY) : 0;
          if (targetEndY !== undefined && maxSyncYErr !== undefined && yErr > maxSyncYErr) {
            continue;
          }
          const candRes = {
            bar: chosenBar,
            rails: [railA, railB],
            railGeoms: [geomA, geomB],
            endX: m.x,
            yErr,
          };
          if (targetEndY === undefined || yErr <= 42) {
            return {
              bar: candRes.bar,
              rails: candRes.rails,
              railGeoms: candRes.railGeoms,
              endX: candRes.endX,
            };
          }
          if (!bestChainResult || yErr < bestChainResult.yErr) {
            bestChainResult = candRes;
          }
        }
      }
    }
  }

  if (bestChainResult) {
    return {
      bar: bestChainResult.bar,
      rails: bestChainResult.rails,
      railGeoms: bestChainResult.railGeoms,
      endX: bestChainResult.endX,
    };
  }
  return null;
}

function buildChainSculpture(
  song: MarbleSongDef,
  chain: SongPhraseChain,
  cIdx: number,
  masterTopY: number,
  yPerBeat: number,
  timbreOverride: MelodicInstrumentId | undefined,
  allowMidRails: boolean,
  expressiveChoreo: boolean,
  effectiveGravity: number,
  fallSpeedScale: number,
  barSpacingScale: number,
  multiChain: boolean,
  maxMidRails = 24,
  allowLeadRail = true,
  skipRailWaypoints?: ReadonlySet<number>,
  masterTimeline?: MasterTimeline,
  compactDuet = false,
  otherChainBars?: ReadonlyArray<{ x: number; y: number }>
): {
  emitter: Emitter;
  bars: BarPiece[];
  bumpers: BumperPiece[];
  rails: TransferRailPiece[];
  railWaypointMap: Map<string, number>;
  barWaypointMap: Map<string, number>;
  beatYTrack: Array<{ beat: number; y: number }>;
} {
  const beatPerTick = (song.bpm / 60) * FIXED_DT;
  const waypoints = buildContinuousWaypoints(
    chain,
    song.bpm,
    false,
    multiChain,
    Boolean(masterTimeline),
    compactDuet
  );
  const baseBarLen = Math.max(56, Math.min(96, chain.barLen || 64));
  const xs = layoutZigzagX(
    chain,
    waypoints,
    baseBarLen * 0.5,
    cIdx,
    song.bpm,
    barSpacingScale,
    multiChain
  );
  const pad = baseBarLen * 0.5 + 14;
  const { minBound, maxBound } = computeChainBounds(
    chain,
    pad,
    barSpacingScale,
    multiChain
  );

  const railGeoms: RailGeometry[] = [];
  const firstNote = waypoints[0];
  const phaseOffset = Math.max(0, firstNote.beat);
  const emitTick = Math.round(phaseOffset / beatPerTick);
  const note0TargetX = round2(xs[0]);
  const note0TargetY = masterTimeline
    ? round2(sampleMasterTimelineY(masterTimeline, firstNote.beat))
    : round2(masterTopY + firstNote.beat * yPerBeat * 0.65);
  const dir0 = xs.length > 1 && xs[1] < xs[0] ? -1 : 1;

  let emitter: Emitter;
  const initialRails: TransferRailPiece[] = [];

  const leadIn = allowLeadRail
    ? (buildLeadInDualRail(
      song.id,
      chain,
      cIdx,
      dir0,
      note0TargetX,
      note0TargetY,
      phaseOffset,
      song.loopBeats,
      effectiveGravity,
      fallSpeedScale
    ) ??
      buildLeadInDualRail(
        song.id,
        chain,
        cIdx,
        -dir0,
        note0TargetX,
        note0TargetY,
        phaseOffset,
        song.loopBeats,
        effectiveGravity,
        fallSpeedScale
      ))
    : null;

  if (leadIn) {
    emitter = leadIn.emitter;
    initialRails.push(leadIn.rail);
    railGeoms.push(buildRailGeometry(leadIn.rail));
  } else {
    const dropDist = 0.5 * effectiveGravity * Math.pow(SONG_LEAD_IN_TICKS * FIXED_DT, 2);
    emitter = {
      id: `song_em_${chain.id}`,
      x: note0TargetX,
      y: round2(note0TargetY - dropDist),
      vx: 0,
      vy: 0,
      beatInterval: song.loopBeats,
      phaseOffset,
      locked: false,
      trackChannel: chain.trackChannel,
      nextEmitBeat: phaseOffset,
      pulse: 0,
    };
  }

  // Live physics-synchronized world + mid-flight snapshot for 100% bit-exact collision replay
  const chainWorld = makeChainWorld(song, emitter, initialRails, effectiveGravity);
  let curTick = emitTick + SONG_LEAD_IN_TICKS;
  const leadMidGap = 16;
  const preMidTick = Math.max(0, curTick - leadMidGap);
  for (let t = 0; t < preMidTick; t++) {
    stepFixed(chainWorld, true);
  }
  let midSnapshot = cloneWorldForProbe(chainWorld);
  let midTick = preMidTick;
  for (let t = preMidTick; t < curTick; t++) {
    stepFixed(chainWorld, true);
  }

  let musicIdx = 0;
  let midRailCount = 0;
  let lastRailVariant: RailVariant | null = null;
  let barsSinceRail = 1;
  let sameDirStreak = 0;
  let prevDtTicks = 30;
  const minBarsBetweenDirectRails =
    maxMidRails <= 12
      ? Math.max(2, Math.floor(waypoints.length / Math.max(1, maxMidRails)))
      : waypoints.length > maxMidRails * 1.35
        ? Math.max(2, Math.floor(waypoints.length / Math.max(1, maxMidRails * 1.15)))
        : 1;
  const railWaypointMap = new Map<string, number>();
  const barWaypointMap = new Map<string, number>();
  const beatYTrack: Array<{ beat: number; y: number }> = [];

  for (let i = 0; i < waypoints.length; i++) {
    const activeMarble = chainWorld.marbles[0];
    if (!activeMarble) break;
    const curState: SimState = {
      x: activeMarble.x,
      y: activeMarble.y,
      vx: activeMarble.vx,
      vy: activeMarble.vy,
    };

    const note = waypoints[i];
    beatYTrack.push({ beat: note.beat, y: curState.y });
    const spec = MATERIALS[note.material];
    const minDist = MARBLE_RADIUS + spec.thickness * 0.5;

    // 1. Chained 2-Rail Flowing Cascade (long rests >= 0.78s) or Single Curved Dual Rail (>= 0.35s)
    // Replaces all bumper relays and distributes curved braking tracks from start to end of the song!
    if (
      allowMidRails &&
      midRailCount < maxMidRails &&
      !note.silent &&
      !skipRailWaypoints?.has(i) &&
      i + 1 < waypoints.length
    ) {
      const nextReal = waypoints[i + 1];
      const nextRealTick = Math.round(nextReal.beat / beatPerTick) + SONG_LEAD_IN_TICKS;
      const totalBridgeTicks = nextRealTick - curTick;
      const isLongRest = totalBridgeTicks >= 165;
      const aboveMasterTimeline =
        masterTimeline !== undefined &&
        curState.y < sampleMasterTimelineY(masterTimeline, note.beat) - 68;
      const belowMasterTimeline =
        masterTimeline !== undefined &&
        curState.y > sampleMasterTimelineY(masterTimeline, note.beat) + 55;
      const canPlaceHere =
        !aboveMasterTimeline &&
        (belowMasterTimeline ||
          (maxMidRails <= 12
            ? barsSinceRail >= minBarsBetweenDirectRails
            : totalBridgeTicks >= 94 ||
              isLongRest ||
              barsSinceRail >= minBarsBetweenDirectRails));
      const dtBridgeBeats = Math.max(0.25, nextReal.beat - note.beat);
      const railTargetEndY = masterTimeline
        ? sampleMasterTimelineY(masterTimeline, nextReal.beat)
        : multiChain
          ? curState.y +
          dtBridgeBeats * Math.max(44, yPerBeat * 1.18 * Math.sqrt(Math.max(0.55, fallSpeedScale)))
          : undefined;
      const singleRailMaxYErr = masterTimeline
        ? compactDuet
          ? 74
          : 82
        : multiChain
          ? 105
          : undefined;
      const chainedRailMaxYErr = masterTimeline
        ? totalBridgeTicks >= 240
          ? 112
          : 84
        : multiChain
          ? 125
          : undefined;

      if (canPlaceHere && totalBridgeTicks >= 42 && totalBridgeTicks <= 480) {
        const allowStraightHere: boolean = lastRailVariant !== "straight";
        let res: ReturnType<typeof tryPlaceMidSongDualRail> =
          isLongRest && midRailCount + 2 <= maxMidRails && maxMidRails > 8
            ? tryPlaceChainedDualRails(
              song,
              chain,
              cIdx,
              midRailCount,
              note,
              musicIdx,
              timbreOverride,
              midSnapshot,
              midTick,
              curTick,
              curState,
              prevDtTicks,
              baseBarLen * 0.5,
              totalBridgeTicks,
              minBound,
              maxBound,
              railGeoms,
              effectiveGravity,
              fallSpeedScale,
              barSpacingScale,
              railTargetEndY,
              chainedRailMaxYErr,
              allowStraightHere
            )
            : null;

        if (!res && totalBridgeTicks <= 340) {
          res = tryPlaceMidSongDualRail(
            song,
            chain,
            cIdx,
            midRailCount,
            note,
            musicIdx,
            timbreOverride,
            midSnapshot,
            midTick,
            curTick,
            curState,
            prevDtTicks,
            baseBarLen * 0.5,
            totalBridgeTicks,
            minBound,
            maxBound,
            railGeoms,
            effectiveGravity,
            fallSpeedScale,
            barSpacingScale,
            railTargetEndY,
            singleRailMaxYErr,
            allowStraightHere
          );
        }

        if (res) {
          const replayWorld = cloneWorldForProbe(midSnapshot);
          replayWorld.bars.push(res.bar);
          replayWorld.rails.push(...res.rails);
          railGeoms.push(...res.railGeoms);
          barWaypointMap.set(res.bar.id, i);
          for (const placedRail of res.rails) {
            railWaypointMap.set(placedRail.id, i);
          }
          musicIdx++;
          midRailCount += res.rails.length;
          lastRailVariant = res.rails[res.rails.length - 1]?.variant ?? null;
          barsSinceRail = 0;

          const newMidTick = curTick + Math.max(10, totalBridgeTicks - 10);
          for (let t = midTick; t < newMidTick; t++) {
            stepFixed(replayWorld, true);
          }
          midSnapshot = cloneWorldForProbe(replayWorld);
          midTick = newMidTick;
          for (let t = newMidTick; t < nextRealTick; t++) {
            stepFixed(replayWorld, true);
          }
          Object.assign(chainWorld, replayWorld);
          curTick = nextRealTick;
          prevDtTicks = totalBridgeTicks;
          xs[i + 1] = chainWorld.marbles[0]?.x ?? res.endX;
          continue;
        }
      }
    }

    let nextX: number;
    let nextY: number;
    let dtTicks: number;
    let halfLen = baseBarLen * 0.5;

    if (i < waypoints.length - 1) {
      let nextNote = waypoints[i + 1];
      let nextTargetTick = Math.round(nextNote.beat / beatPerTick) + SONG_LEAD_IN_TICKS;
      dtTicks = Math.max(8, nextTargetTick - curTick);

      let dtSec = dtTicks * FIXED_DT;
      let arcDropBudget = 0.5 * effectiveGravity * dtSec * dtSec;
      let dtBeat = nextNote.beat - note.beat;

      // Parallel-row safeguard: if a secondary chain has an unbridged long rest (> 1.45s) where
      // Newtonian free fall would force the marble to either soar high above or plummet far below
      // Chain 0's horizontal row, insert evenly spaced silent bounce steps so all marbles stay side-by-side!
      if (masterTimeline && dtSec > 1.42) {
        const targetNextY = sampleMasterTimelineY(masterTimeline, nextNote.beat);
        const reqDrop = targetNextY - curState.y;
        const maxSafeSingleHopDrop = Math.max(260, 315 * dtSec);
        if (arcDropBudget - reqDrop > maxSafeSingleHopDrop) {
          const segs = Math.max(2, Math.ceil(dtSec / 0.98));
          const inserts: WaypointNote[] = [];
          const insertXs: number[] = [];
          const midLaneX = (minBound + maxBound) * 0.5;
          for (let s = 1; s < segs; s++) {
            const frac = s / segs;
            inserts.push({
              ...note,
              beat: round4(note.beat + dtBeat * frac),
              silent: true,
              pieceKind: "bar",
            });
            insertXs.push(
              round2(
                midLaneX + (s % 2 === 1 ? 1 : -1) * Math.min(72, (maxBound - minBound) * 0.24)
              )
            );
          }
          waypoints.splice(i + 1, 0, ...inserts);
          xs.splice(i + 1, 0, ...insertXs);
          nextNote = waypoints[i + 1];
          nextTargetTick = Math.round(nextNote.beat / beatPerTick) + SONG_LEAD_IN_TICKS;
          dtTicks = Math.max(8, nextTargetTick - curTick);
          dtSec = dtTicks * FIXED_DT;
          arcDropBudget = 0.5 * effectiveGravity * dtSec * dtSec;
          dtBeat = nextNote.beat - note.beat;
        }
      }

      const isRapid16th = dtBeat <= 0.35;
      const corridorW = maxBound - minBound;

      // Dynamic choreographic motion motifs (stepping-stone staircase cascades, wide cross-sweeps,
      // tight snappy ping-pong rebounds, and high-pop parabolic arches) inspired by acoustic marble runs!
      const incomingDir =
        curState.vx > 35
          ? 1
          : curState.vx < -35
            ? -1
            : curState.x > (minBound + maxBound) * 0.5
              ? 1
              : -1;
      const motif = Math.floor((i + cIdx * 2) / 3) % 4; // 0: staircase, 1: wide sweep, 2: tight ping-pong, 3: high-pop arc
      const isDenseRapid = dtBeat <= 0.52 || !expressiveChoreo;
      const roomSame = incomingDir > 0 ? maxBound - curState.x : curState.x - minBound;
      const minStairRoom = Math.round(108 * (0.85 + 0.15 * barSpacingScale));
      const doStaircaseStep =
        expressiveChoreo &&
        i > 0 &&
        !isDenseRapid &&
        motif === 0 &&
        sameDirStreak < 1 &&
        dtBeat >= 0.55 &&
        dtBeat <= 1.15 &&
        roomSame >= minStairRoom;
      const wantDir = i === 0 ? dir0 : doStaircaseStep ? incomingDir : -incomingDir;
      const roomWant = wantDir > 0 ? maxBound - curState.x : curState.x - minBound;
      const minRoomWant = Math.round(76 * (0.8 + 0.2 * barSpacingScale));
      const useDir = roomWant >= minRoomWant ? wantDir : -wantDir;
      sameDirStreak = i > 0 && useDir === incomingDir ? sameDirStreak + 1 : 0;

      const spanTable =
        isDenseRapid
          ? [0.68, 0.98, 0.76, 0.92, 0.64, 0.86]
          : motif === 1
            ? [0.90, 1.02, 0.86, 0.98] // Wide cross-corridor sweep
            : motif === 2
              ? [0.56, 0.68, 0.58, 0.72] // Tight rhythmic ping-pong
              : motif === 0
                ? [0.62, 0.78, 0.68, 0.84] // Stepping-stone staircase
                : [0.74, 0.94, 0.64, 0.88]; // Expressive high-pop switchback
      const spanFactor = spanTable[(i + cIdx * 2) % spanTable.length];
      const minLiveSpan = Math.max(
        46,
        isRapid16th
          ? Math.round(46 * Math.min(1.2, Math.max(1, barSpacingScale)))
          : !isDenseRapid && motif === 2
            ? Math.round(64 * Math.max(0.84, barSpacingScale))
            : Math.min(
              Math.round(98 * Math.max(0.82, barSpacingScale)),
              corridorW * (0.36 * Math.min(1.22, Math.max(0.86, barSpacingScale)))
            )
      );
      const maxLiveSpan = Math.max(
        minLiveSpan + 2,
        Math.min(
          corridorW * Math.min(0.85, 0.75 * (0.85 + 0.15 * barSpacingScale)),
          dtSec * (395 * Math.min(1.18, 0.85 + 0.15 * barSpacingScale))
        )
      );
      const liveSpan = Math.max(
        minLiveSpan,
        Math.min(maxLiveSpan, maxLiveSpan * spanFactor * barSpacingScale)
      );
      const wallInset = ((i * 23 + cIdx * 11) % 36) + 4;
      nextX = Math.max(
        minBound + wallInset * 0.5,
        Math.min(maxBound - wallInset * 0.5, curState.x + useDir * liveSpan)
      );

      const dxNext = nextX - curState.x;
      const dxAbs = Math.abs(dxNext);
      const dxPrev = i > 0 ? curState.x - xs[i - 1] : dxNext;

      const durationBonus = dtBeat >= 1.4 ? 18 : dtBeat >= 0.9 ? 10 : 0;
      const roleLen = isRapid16th
        ? Math.min(46, Math.max(38, baseBarLen * 0.72))
        : note.material === "bass"
          ? Math.max(baseBarLen, 74) + durationBonus * 0.4
          : baseBarLen + durationBonus;
      const spanMin = Math.max(48, Math.min(dxAbs, Math.max(48, Math.abs(dxPrev))));
      const maxSafeLen = isRapid16th
        ? Math.min(46, Math.max(36, (spanMin - minDist - 12) * 0.75))
        : Math.min(92, Math.max(54, (spanMin - minDist - 14) * 0.84));
      halfLen = Math.min(92, Math.max(36, Math.min(roleLen, maxSafeLen))) * 0.5;
      if (i === 0 || useDir === incomingDir) {
        halfLen = Math.min(halfLen, 26);
      }

      const dyStretch = 0.55 + 0.45 * barSpacingScale;
      const staggerPhase = (i + cIdx) % 3;
      const isHighPopBeat =
        expressiveChoreo &&
        !isDenseRapid &&
        i > 0 &&
        useDir !== incomingDir &&
        barsSinceRail > 0 &&
        curState.vy > 40 &&
        dtBeat >= 0.56 &&
        (motif === 3 || (i + cIdx) % 5 === 2);
      let targetDy: number;
      if (isRapid16th) {
        targetDy = Math.round(
          (barsSinceRail === 0 ? 38 : staggerPhase === 1 ? 26 : 20) * barSpacingScale
        );
      } else if (i === 0) {
        targetDy = Math.max(
          Math.round(42 * dyStretch),
          Math.min(Math.round(82 * dyStretch), Math.round(arcDropBudget * 0.64 * dyStretch))
        );
      } else if (useDir === incomingDir) {
        // Stepping-stone staircase hop: crisp downward skip in the same travel direction
        targetDy = Math.max(
          Math.round(42 * dyStretch),
          Math.min(Math.round(82 * dyStretch), Math.round(arcDropBudget * 0.76 * dyStretch))
        );
      } else if (barsSinceRail === 0) {
        targetDy = Math.max(
          Math.round(42 * dyStretch),
          Math.min(Math.round(88 * dyStretch), Math.round(arcDropBudget * 0.78 * dyStretch))
        );
      } else if (isHighPopBeat) {
        // Expressive high-arc pop bounce: marble springs gracefully upward before curving down
        const maxPopUpSpeed = Math.round(
          195 / Math.max(0.68, Math.min(1.2, barSpacingScale))
        );
        const minPopApexDy = Math.round(arcDropBudget - maxPopUpSpeed * dtSec);
        targetDy = Math.max(
          Math.round(32 * dyStretch),
          minPopApexDy,
          Math.min(Math.round(110 * barSpacingScale), Math.round(arcDropBudget * 0.46 * dyStretch))
        );
      } else if (dtBeat < 0.82) {
        const ratio = motif === 1 ? 0.68 : staggerPhase === 0 ? 0.76 : staggerPhase === 1 ? 0.9 : 0.82;
        targetDy = Math.max(
          Math.round(36 * dyStretch),
          Math.min(Math.round(78 * dyStretch), Math.round(arcDropBudget * ratio * dyStretch))
        );
      } else {
        // Longer beat intervals: graceful upward parabolic arch with safe apex clearance
        const maxUpSpeed = Math.round(
          175 / Math.max(0.68, Math.min(1.2, barSpacingScale))
        );
        const minApexSafeDy = Math.round(arcDropBudget - maxUpSpeed * dtSec);
        const desiredLongDy = Math.round(
          arcDropBudget * (motif === 1 ? 0.62 : staggerPhase === 1 ? 0.84 : 0.70) * barSpacingScale
        );
        targetDy = Math.max(
          Math.round(46 * barSpacingScale),
          minApexSafeDy,
          Math.min(Math.round(170 * barSpacingScale), desiredLongDy)
        );
      }

      const maxPhysicalDy = Math.floor(arcDropBudget + Math.max(-25, curState.vy - 125) * dtSec);
      const floorDy = isRapid16th
        ? Math.max(14, Math.round(18 * Math.min(1, barSpacingScale)))
        : Math.max(24, Math.round(30 * Math.min(1, barSpacingScale)));

      if (masterTimeline) {
        // Lock parallel chain's vertical height closely onto Chain 0's beat->Y master timeline
        // while staying strictly within physically feasible bounce bounds (no upside-down bars or upper-bar clips).
        const desiredMasterY = sampleMasterTimelineY(masterTimeline, nextNote.beat);
        const desiredSyncDy = Math.round(desiredMasterY - curState.y);
        const syncMaxPhysicalDy = Math.floor(
          arcDropBudget + Math.max(45, curState.vy) * dtSec
        );
        const maxSyncUpSpeed = Math.round(
          (desiredSyncDy < arcDropBudget * 0.45 ? 360 : dtBeat >= 1.0 ? 315 : 265) /
            Math.max(0.75, Math.min(1.15, barSpacingScale))
        );
        const minSyncApexDy = Math.round(arcDropBudget - maxSyncUpSpeed * dtSec);
        const railExitFloor =
          barsSinceRail === 0 && dtBeat >= 0.7
            ? Math.round(36 * Math.min(1, barSpacingScale))
            : floorDy;
        const baseFloor =
          syncMaxPhysicalDy > floorDy
            ? Math.min(Math.max(floorDy, railExitFloor), syncMaxPhysicalDy)
            : floorDy;
        const syncCeil =
          syncMaxPhysicalDy > baseFloor
            ? Math.min(syncMaxPhysicalDy, Math.max(280, Math.round(arcDropBudget * 1.75)))
            : baseFloor;
        const syncFloor = Math.min(syncCeil, Math.max(baseFloor, minSyncApexDy));
        targetDy = Math.max(syncFloor, Math.min(syncCeil, desiredSyncDy));
      } else {
        if (maxPhysicalDy > floorDy) {
          targetDy = Math.min(targetDy, maxPhysicalDy);
        }
        targetDy = Math.max(floorDy, targetDy);
      }

      nextY = curState.y + targetDy;

      // Guard: ensure the ballistic arc from Bar i to (nextX, nextY) never flies back up into any existing Dual Rail
      const arcClipsAnyRail = (tx: number, ty: number): boolean => {
        if (railGeoms.length === 0) return false;
        const vxArc = (tx - curState.x) / dtSec;
        const vyArc = (ty - curState.y - 0.5 * effectiveGravity * dtSec * dtSec) / dtSec;
        for (let k = 1; k <= 10; k++) {
          const t = (dtSec * k) / 11;
          const px = curState.x + vxArc * t;
          const py = curState.y + vyArc * t + 0.5 * effectiveGravity * t * t;
          for (const rg of railGeoms) {
            if (
              px >= rg.bounds.minX - 24 &&
              px <= rg.bounds.maxX + 24 &&
              py >= rg.bounds.minY - 24 &&
              py <= rg.bounds.maxY + 24
            ) {
              if (projectPointOntoRailDist(rg, px, py) < 28) {
                return true;
              }
            }
          }
        }
        return false;
      };

      if (railGeoms.length > 0 && arcClipsAnyRail(nextX, nextY)) {
        // First try flipping horizontal bounce direction away from the rail above
        const altX = Math.max(
          minBound + wallInset * 0.5,
          Math.min(maxBound - wallInset * 0.5, curState.x - useDir * liveSpan)
        );
        if (!arcClipsAnyRail(altX, nextY)) {
          nextX = altX;
        } else {
          // Lower the parabolic apex by dropping further downward cleanly beneath the rail
          for (const extraDrop of [28, 56, 88, 124]) {
            if (!arcClipsAnyRail(nextX, nextY + extraDrop)) {
              nextY += extraDrop;
              break;
            }
            if (!arcClipsAnyRail(altX, nextY + extraDrop)) {
              nextX = altX;
              nextY += extraDrop;
              break;
            }
          }
        }
      }

      // In compact parallel duet mode, keep Back-plane (Lane 1) bars cleanly staggered away from Front-plane (Lane 0) bars
      // in (X, Y) so front bars never obscure back-lane bounces even while both marbles weave across the same 9:16 frame.
      if (otherChainBars && otherChainBars.length > 0) {
        const minClearSq = 54 * 54;
        const hitsOtherBar = (tx: number, ty: number): boolean => {
          for (let k = 0; k < otherChainBars.length; k++) {
            const ob = otherChainBars[k];
            const dy = ob.y - ty;
            if (dy > 58 || dy < -58) continue;
            const dx = ob.x - tx;
            if (dx * dx + dy * dy < minClearSq) return true;
          }
          return false;
        };
        if (hitsOtherBar(nextX, nextY)) {
          const loX = minBound + 8;
          const hiX = maxBound - 8;
          const candidatesX = [
            curState.x - useDir * liveSpan,
            nextX + 48,
            nextX - 48,
            nextX + 78,
            nextX - 78,
            nextX + 108,
            nextX - 108,
          ];
          const maxReachX = Math.max(96, Math.min(230, 340 * dtSec));
          for (const cxCand of candidatesX) {
            const clampedX = Math.max(loX, Math.min(hiX, cxCand));
            const dxReach = Math.abs(clampedX - curState.x);
            if (
              dxReach >= 34 &&
              dxReach <= maxReachX &&
              !hitsOtherBar(clampedX, nextY) &&
              !arcClipsAnyRail(clampedX, nextY)
            ) {
              nextX = clampedX;
              break;
            }
          }
        }
      }
    } else {
      halfLen = Math.min(34, Math.max(baseBarLen, 64) * 0.5);
      dtTicks = 36;
      const laneCenter = (minBound + maxBound) * 0.5;
      const dirSign = curState.x > laneCenter ? -1 : 1;
      const exitVx = dirSign * Math.max(120, Math.min(220, Math.abs(curState.vx)));
      nextX = curState.x + exitVx * (dtTicks * FIXED_DT);
      nextY = curState.y + 18;
    }

    let solved = solveExactBounce(
      curState,
      nextX,
      nextY,
      Math.max(2, dtTicks * SUB_STEPS - 1),
      effectiveGravity
    );
    // Safety guard: if a stylized staircase/high-pop bounce yields extreme restitution or grazing angle,
    // cleanly switch to a mirrored reverse bounce for crisp physics without disturbing dense rapid runs.
    if (
      expressiveChoreo &&
      i < waypoints.length - 1 &&
      (sameDirStreak > 0 || solved.restitution < 0.12 || solved.restitution > 2.45) &&
      (solved.restitution < 0.16 || solved.restitution > 2.15 || Math.abs(solved.ny) < 0.56)
    ) {
      const mirrorX = Math.max(
        minBound + 10,
        Math.min(maxBound - 10, curState.x - (nextX - curState.x))
      );
      const mirrorSolved = solveExactBounce(
        curState,
        mirrorX,
        nextY,
        Math.max(2, dtTicks * SUB_STEPS - 1),
        effectiveGravity
      );
      const origScore =
        (solved.restitution < 0.16 ? 5 : solved.restitution > 2.15 ? 4 : 0) +
        (Math.abs(solved.ny) < 0.56 ? 3 : 0);
      const mirScore =
        (mirrorSolved.restitution < 0.16 ? 5 : mirrorSolved.restitution > 2.15 ? 4 : 0) +
        (Math.abs(mirrorSolved.ny) < 0.56 ? 3 : 0);
      if (mirScore < origScore) {
        nextX = mirrorX;
        solved = mirrorSolved;
      }
    }

    const replayWorld = cloneWorldForProbe(midSnapshot);
    {
      barsSinceRail++;
      if (Math.abs(solved.ny) < 0.72) {
        halfLen = Math.min(halfLen, 24);
      }

      const cx = curState.x - solved.nx * (minDist - solved.penetration);
      const cy = curState.y - solved.ny * (minDist - solved.penetration);

      const resolvedInst: MelodicInstrumentId | undefined =
        note.silent || note.drum
          ? undefined
          : timbreOverride ?? note.instrument ?? chain.defaultInstrument;

      const barId = note.silent
        ? `song_${song.id}_${chain.id}_guide_${i}`
        : `song_${song.id}_${chain.id}_${musicIdx++}`;
      const makeBarWithHalf = (hl: number): BarPiece => ({
        id: barId,
        ax: round2(cx - solved.tx * hl),
        ay: round2(cy - solved.ty * hl),
        bx: round2(cx + solved.tx * hl),
        by: round2(cy + solved.ty * hl),
        material: note.material,
        locked: false,
        fixedMidi: note.silent ? undefined : note.midi,
        instrumentOverride: resolvedInst,
        drumOverride: note.silent ? undefined : note.drum,
        customRestitution: round4(solved.restitution),
        noteLabel: note.silent ? undefined : note.label,
        trackChannel: chain.trackChannel,
        silent: note.silent ? true : undefined,
      });

      const minDistSq = (minDist - 0.05) * (minDist - 0.05);
      const maxBackSteps = Math.max(32, Math.min(90, prevDtTicks * SUB_STEPS - 6));
      const candidates = [halfLen, Math.min(halfLen, 22), 17, 12, 7, 3].filter(
        (v, idx, arr) => v <= halfLen + 0.01 && arr.indexOf(v) === idx
      );
      let chosenHalf = 3;
      for (const hl of candidates) {
        const cand = makeBarWithHalf(hl);
        let clipsEarly = false;
        for (let k = 1; k <= maxBackSteps; k++) {
          const dtBack = k * SUB_DT;
          const px = curState.x - curState.vx * dtBack;
          const py =
            curState.y - curState.vy * dtBack + 0.5 * effectiveGravity * dtBack * dtBack;
          const cp = closestPointOnSegment(px, py, cand.ax, cand.ay, cand.bx, cand.by);
          if ((px - cp.cx) ** 2 + (py - cp.cy) ** 2 < minDistSq) {
            clipsEarly = true;
            break;
          }
        }
        if (!clipsEarly) {
          let clipsRail = false;
          for (const rg of railGeoms) {
            const dMin = Math.min(
              projectPointOntoRailDist(rg, (cand.ax + cand.bx) * 0.5, (cand.ay + cand.by) * 0.5),
              projectPointOntoRailDist(rg, cand.ax, cand.ay),
              projectPointOntoRailDist(rg, cand.bx, cand.by)
            );
            if (dMin < 19) {
              clipsRail = true;
              break;
            }
          }
          if (!clipsRail) {
            chosenHalf = hl;
            break;
          }
        }
      }
      const placedBar = makeBarWithHalf(chosenHalf);
      barWaypointMap.set(placedBar.id, i);
      replayWorld.bars.push(placedBar);
    }

    const nextMidTick = curTick + Math.max(4, Math.floor(dtTicks * 0.55));
    for (let t = midTick; t < nextMidTick; t++) {
      stepFixed(replayWorld, true);
    }
    midSnapshot = cloneWorldForProbe(replayWorld);
    midTick = nextMidTick;
    for (let t = nextMidTick; t < curTick + dtTicks; t++) {
      stepFixed(replayWorld, true);
    }
    Object.assign(chainWorld, replayWorld);
    curTick += dtTicks;
    prevDtTicks = dtTicks;
  }

  return {
    emitter,
    bars: chainWorld.bars
      .filter((b) => b.id !== "__sculpt_floor__")
      .map((b) => ({
        ...b,
        flexOffset: undefined,
        flexVel: undefined,
        hitNx: undefined,
        hitNy: undefined,
        glow: undefined,
      })),
    bumpers: [],
    rails: chainWorld.rails.map((r) => ({
      ...r,
      activeGlow: undefined,
      pulseT: undefined,
      exitPulse: undefined,
      exitX: undefined,
      exitY: undefined,
      hitFlash: undefined,
      hitX: undefined,
      hitY: undefined,
    })),
    railWaypointMap,
    barWaypointMap,
    beatYTrack,
  };
}

interface ChainVerifyResult {
  ok: boolean;
  conflictRailId?: string;
  conflictBarId?: string;
}

function verifySingleChainSculpture(
  song: MarbleSongDef,
  sculpt: {
    emitter: Emitter;
    bars: BarPiece[];
    bumpers: BumperPiece[];
    rails: TransferRailPiece[];
  },
  effectiveGravity: number
): ChainVerifyResult {
  // Reject any sculpture where bars are stacked/overlapping or colliding with a Dual Rail
  const railGeoms = sculpt.rails.map((r) => ({ id: r.id, geom: buildRailGeometry(r) }));
  for (let i = 0; i < sculpt.bars.length; i++) {
    const a = sculpt.bars[i];
    const ax = (a.ax + a.bx) * 0.5;
    const ay = (a.ay + a.by) * 0.5;
    for (let j = i + 1; j < sculpt.bars.length; j++) {
      const b = sculpt.bars[j];
      const bx = (b.ax + b.bx) * 0.5;
      const by = (b.ay + b.by) * 0.5;
      if (Math.hypot(ax - bx, ay - by) < 30) {
        return { ok: false, conflictBarId: b.id };
      }
    }
    for (const rg of railGeoms) {
      if (
        ax >= rg.geom.bounds.minX - 18 &&
        ax <= rg.geom.bounds.maxX + 18 &&
        ay >= rg.geom.bounds.minY - 18 &&
        ay <= rg.geom.bounds.maxY + 18
      ) {
        const dMid = projectPointOntoRailDist(rg.geom, ax, ay);
        const dA = projectPointOntoRailDist(rg.geom, a.ax, a.ay);
        const dB = projectPointOntoRailDist(rg.geom, a.bx, a.by);
        if (Math.min(dMid, dA, dB) < 18) {
          return { ok: false, conflictRailId: rg.id, conflictBarId: a.id };
        }
      }
    }
  }

  const testWorld: WorldState = {
    bpm: song.bpm,
    gravity: effectiveGravity,
    scaleId: song.scaleId,
    bars: sculpt.bars.map((b) => ({ ...b })),
    bumpers: sculpt.bumpers.map((b) => ({ ...b })),
    splitters: [],
    rails: sculpt.rails.map((r) => ({ ...r })),
    emitters: [{ ...sculpt.emitter }],
    rings: [],
    marbles: [],
    ripples: [],
    popups: [],
    beatClock: 0,
    nextMarbleId: 1,
    allChargedTimer: 0,
    levelSolved: false,
  };

  const totalTicks = computeSongOneLoopTicks(song.loopBeats, song.bpm);
  const hits = new Map<string, number>();
  let lastRailId: string | undefined;

  for (let t = 0; t < totalTicks; t++) {
    const evs = stepFixed(testWorld, true);
    for (const ev of evs) {
      if (ev.type === "rail_enter" || ev.type === "rail_exit") {
        lastRailId = ev.railId;
      } else if (ev.type === "bar_hit") {
        const nextCount = (hits.get(ev.barId) ?? 0) + 1;
        if (nextCount > 1) {
          return { ok: false, conflictRailId: lastRailId, conflictBarId: ev.barId };
        }
        hits.set(ev.barId, nextCount);
      }
    }
  }

  const missed = sculpt.bars.find((b) => (hits.get(b.id) ?? 0) !== 1);
  if (missed) {
    return { ok: false, conflictRailId: lastRailId, conflictBarId: missed.id };
  }
  return { ok: true };
}

function findPrunableRailWaypoint(
  cand: ReturnType<typeof buildChainSculpture>,
  res: ChainVerifyResult
): number | null {
  if (res.conflictRailId && cand.railWaypointMap.has(res.conflictRailId)) {
    return cand.railWaypointMap.get(res.conflictRailId) ?? null;
  }
  if (res.conflictBarId) {
    const badWp = cand.barWaypointMap.get(res.conflictBarId);
    if (badWp !== undefined) {
      // Find the closest mid-rail placed at or shortly before the conflicting bar
      let bestWp: number | null = null;
      let bestDist = Infinity;
      for (const wp of cand.railWaypointMap.values()) {
        if (wp <= badWp && badWp - wp < bestDist) {
          bestDist = badWp - wp;
          bestWp = wp;
        }
      }
      if (bestWp !== null) return bestWp;
    }
  }
  // Fallback: prune the last mid-rail waypoint in the chain
  let lastWp: number | null = null;
  for (const wp of cand.railWaypointMap.values()) {
    if (lastWp === null || wp > lastWp) lastWp = wp;
  }
  return lastWp;
}

const SCULPT_CACHE_LIMIT = 64;
const sculptCache = new Map<string, WorldState>();

function buildSculptCacheKey(
  song: MarbleSongDef,
  timbreOverride: MelodicInstrumentId | undefined,
  fallSpeedScale: number,
  barSpacingScale: number,
  compactDuet: boolean
): string {
  let sig = `${song.id}|${song.bpm}|${song.scaleId}|${song.loopBeats}|${timbreOverride ?? ""}|${fallSpeedScale.toFixed(3)}|${barSpacingScale.toFixed(3)}|${compactDuet ? "duet" : "std"}`;
  for (const ch of song.chains) {
    sig += `|${ch.id}:${ch.defaultInstrument}:${ch.notes.length}`;
    let h = 2166136261;
    for (let i = 0; i < ch.notes.length; i++) {
      const n = ch.notes[i];
      const v =
        Math.round(n.beat * 100) * 131 +
        (n.midi ?? 0) * 17 +
        (n.drum ? n.drum.charCodeAt(0) : 0);
      h = Math.imul(h ^ v, 16777619) >>> 0;
    }
    sig += `:${h.toString(36)}`;
  }
  return sig;
}

function cloneSculptedWorld(w: WorldState): WorldState {
  return {
    bpm: w.bpm,
    gravity: w.gravity,
    scaleId: w.scaleId,
    bars: w.bars.map((b) => ({ ...b, glow: 0, flexOffset: 0, flexVel: 0 })),
    bumpers: w.bumpers.map((b) => ({ ...b, pulse: 0 })),
    splitters: [],
    rails: w.rails.map((r) => ({
      ...r,
      activeGlow: 0,
      exitPulse: 0,
      hitFlash: 0,
    })),
    emitters: w.emitters.map((e) => ({
      ...e,
      nextEmitBeat: e.phaseOffset,
      pulse: 0,
    })),
    rings: [],
    marbles: [],
    ripples: [],
    popups: [],
    beatClock: 0,
    nextMarbleId: 1,
    allChargedTimer: 0,
    levelSolved: false,
  };
}

function resolveSculptCacheParams(
  song: MarbleSongDef,
  timbreOrOptions?: MelodicInstrumentId | SongSculptOptions
): {
  opts: SongSculptOptions;
  fallSpeedScale: number;
  barSpacingScale: number;
  timbreOverride: MelodicInstrumentId | undefined;
  compactDuet: boolean;
  cacheKey: string;
} {
  const opts: SongSculptOptions =
    typeof timbreOrOptions === "string"
      ? { timbreOverride: timbreOrOptions }
      : (timbreOrOptions ?? {});
  const defaults = getSongMotionSettings();
  const fallSpeedScale = clampFallSpeedScale(
    opts.fallSpeedScale ?? defaults.fallSpeedScale
  );
  const barSpacingScale = clampBarSpacingScale(
    opts.barSpacingScale ?? defaults.barSpacingScale
  );
  const timbreOverride = opts.timbreOverride;
  const activeChains = song.chains.filter((c) => c.notes.length > 0);
  const multiChain = activeChains.length > 1;
  const compactDuet = Boolean(opts.compactDuet && multiChain);
  const cacheKey = buildSculptCacheKey(
    song,
    timbreOverride,
    fallSpeedScale,
    barSpacingScale,
    compactDuet
  );
  return {
    opts,
    fallSpeedScale,
    barSpacingScale,
    timbreOverride,
    compactDuet,
    cacheKey,
  };
}

export function getCachedSculptedSong(
  song: MarbleSongDef,
  timbreOrOptions?: MelodicInstrumentId | SongSculptOptions
): WorldState | null {
  const { cacheKey } = resolveSculptCacheParams(song, timbreOrOptions);
  const cached = sculptCache.get(cacheKey);
  if (!cached) return null;
  sculptCache.delete(cacheKey);
  sculptCache.set(cacheKey, cached);
  return cloneSculptedWorld(cached);
}

export function putCachedSculptedSong(
  song: MarbleSongDef,
  timbreOrOptions: MelodicInstrumentId | SongSculptOptions | undefined,
  world: WorldState
): void {
  const { cacheKey } = resolveSculptCacheParams(song, timbreOrOptions);
  if (sculptCache.size >= SCULPT_CACHE_LIMIT) {
    const oldestKey = sculptCache.keys().next().value;
    if (oldestKey !== undefined) sculptCache.delete(oldestKey);
  }
  sculptCache.set(cacheKey, cloneSculptedWorld(world));
}

export function sculptMarbleSong(
  song: MarbleSongDef,
  timbreOrOptions?: MelodicInstrumentId | SongSculptOptions
): WorldState {
  const opts: SongSculptOptions =
    typeof timbreOrOptions === "string"
      ? { timbreOverride: timbreOrOptions }
      : (timbreOrOptions ?? {});
  const defaults = getSongMotionSettings();
  const fallSpeedScale = clampFallSpeedScale(
    opts.fallSpeedScale ?? defaults.fallSpeedScale
  );
  const barSpacingScale = clampBarSpacingScale(
    opts.barSpacingScale ?? defaults.barSpacingScale
  );
  const effectiveGravity = round2(SONG_GRAVITY * fallSpeedScale);
  const timbreOverride = opts.timbreOverride;
  const activeChains = song.chains.filter((c) => c.notes.length > 0);
  const multiChain = activeChains.length > 1;
  const compactDuet = Boolean(opts.compactDuet && multiChain);

  const cacheKey = buildSculptCacheKey(
    song,
    timbreOverride,
    fallSpeedScale,
    barSpacingScale,
    compactDuet
  );
  const cached = sculptCache.get(cacheKey);
  if (cached) {
    // Refresh LRU order and return a clean fresh clone
    sculptCache.delete(cacheKey);
    sculptCache.set(cacheKey, cached);
    return cloneSculptedWorld(cached);
  }

  const emitters: Emitter[] = [];
  const bars: BarPiece[] = [];
  const bumpers: BumperPiece[] = [];
  const rails: TransferRailPiece[] = [];
  const masterTopY = Math.max(225, (song.chains[0]?.startY ?? 132) + 95);
  const spacingFactors =
    Math.abs(barSpacingScale - 1) < 1e-3 ? [1, 1.08] : [1, 0.55, 0];
  const midRailConfigs: Array<[boolean, boolean, number, boolean]> = [
    [true, true, 28, true],
    [true, false, 16, true],
    [true, false, 6, true],
  ];
  const fallbackConfigs: Array<[boolean, boolean, number, boolean]> = [
    [false, false, 0, true],
    [false, false, 0, false],
  ];

  interface PlannedChainEntry {
    cIdx: number;
    rawChain: SongPhraseChain;
    rawIsVocal: boolean;
    isDuetHeroLane: boolean;
    duetSlot: number;
    laneZPlane: number;
    chain: SongPhraseChain;
    makeDuetChain: (halfSpan: number, startShift: number) => SongPhraseChain;
  }

  const DUET_FRONT_Z = 25;
  const DUET_BACK_Z = -25;
  const isVocalChain = (ch: SongPhraseChain): boolean =>
    ch.id === "vocal" ||
    ch.id.startsWith("vocal_") ||
    ch.trackChannel.toLowerCase().includes("vocal");
  const hasAnyVocalChain = activeChains.some(isVocalChain);
  let activeDuetIdx = 0;
  let nonVocalDuetCount = 0;
  let prevLaneMaxX = -Infinity;

  // Precompute all chain layouts in original order so sculpting the widest-span master timeline
  // chain FIRST never alters horizontal corridor assignments or world.emitters ordering.
  const plannedChains: PlannedChainEntry[] = [];
  for (let cIdx = 0; cIdx < song.chains.length; cIdx++) {
    const rawChain = song.chains[cIdx];
    if (rawChain.notes.length === 0) continue;

    // In Compact Duet mode, Lane 0 runs on the Front/Outer 3D plane (zPlane = +25, closer to viewer)
    // and Lane 1 runs on the Back/Inner 3D plane (zPlane = -25, closer to wall) with half-depth bars
    // ([+8..+42] vs [-42..-8], leaving 16..29 units of empty 3D air between planes!).
    // When Vocal/Lyric chains exist, ALL vocal phrase chains share the Front plane (duetSlot = 0)
    // and the 1st backing chain runs on the Back plane (duetSlot = 1).
    let chain = rawChain;
    const rawIsVocal = isVocalChain(rawChain);
    let isDuetHeroLane = false;
    let duetSlot = 0;
    if (compactDuet) {
      if (hasAnyVocalChain) {
        if (rawIsVocal) {
          isDuetHeroLane = true;
          duetSlot = 0;
        } else if (nonVocalDuetCount === 0) {
          isDuetHeroLane = true;
          duetSlot = 1;
          nonVocalDuetCount++;
        }
      } else if (activeDuetIdx < 2) {
        isDuetHeroLane = true;
        duetSlot = activeDuetIdx;
      }
    }
    const laneZPlane = isDuetHeroLane ? (duetSlot === 0 ? DUET_FRONT_Z : DUET_BACK_Z) : 0;
    const makeDuetChain = (halfSpan: number, startShift: number): SongPhraseChain =>
      duetSlot === 0
        ? {
            ...rawChain,
            minX: 500 - halfSpan,
            maxX: 500 + halfSpan - 10,
            startX: 500 - startShift,
            stepX: Math.min(rawChain.stepX, 88),
            barLen: Math.min(rawChain.barLen || 60, 54),
          }
        : {
            ...rawChain,
            minX: 500 - halfSpan + 10,
            maxX: 500 + halfSpan,
            startX: 500 + startShift,
            stepX: Math.min(rawChain.stepX, 88),
            barLen: Math.min(rawChain.barLen || 60, 54),
          };
    if (isDuetHeroLane) {
      chain = makeDuetChain(168, 46); // Front (+25): [332..658], Back (-25): [342..668] -> maxDx <= 290px (100% inside 9:16!)
    } else if (multiChain && prevLaneMaxX > -Infinity && !(hasAnyVocalChain && rawIsVocal)) {
      const minAllowedX = prevLaneMaxX + 84;
      const rawMin = rawChain.minX ?? Math.min(rawChain.startX, 90);
      if (rawMin < minAllowedX) {
        const shiftX = Math.ceil(minAllowedX - rawMin);
        chain = {
          ...rawChain,
          minX: rawMin + shiftX,
          maxX: rawChain.maxX + shiftX,
          startX: rawChain.startX + shiftX,
        };
      }
    }
    if (!(hasAnyVocalChain && rawIsVocal)) {
      prevLaneMaxX = Math.max(prevLaneMaxX, chain.maxX);
    }
    activeDuetIdx++;

    plannedChains.push({
      cIdx,
      rawChain,
      rawIsVocal,
      isDuetHeroLane,
      duetSlot,
      laneZPlane,
      chain,
      makeDuetChain,
    });
  }

  // Pick the widest beat-span chain to anchor the master beat->Y timeline (prevents late-entering
  // vocal/lead phrases from extrapolating earlier backing chains to negative Y).
  let masterRefPos = 0;
  let bestSpan = -1;
  let bestFirstBeat = Infinity;
  let bestNoteCount = -1;
  for (let p = 0; p < plannedChains.length; p++) {
    const notes = plannedChains[p].rawChain.notes;
    const firstB = notes[0].beat;
    const lastB = notes[notes.length - 1].beat;
    const span = lastB - firstB;
    if (
      span > bestSpan + 1e-4 ||
      (Math.abs(span - bestSpan) <= 1e-4 &&
        (firstB < bestFirstBeat - 1e-4 ||
          (Math.abs(firstB - bestFirstBeat) <= 1e-4 && notes.length > bestNoteCount)))
    ) {
      bestSpan = span;
      bestFirstBeat = firstB;
      bestNoteCount = notes.length;
      masterRefPos = p;
    }
  }

  const sculptOrder: number[] = [];
  if (plannedChains.length > 0) {
    sculptOrder.push(masterRefPos);
    for (let p = 0; p < plannedChains.length; p++) {
      if (p !== masterRefPos) sculptOrder.push(p);
    }
  }

  let masterTimeline: MasterTimeline | undefined;
  let duetFrontBars: Array<{ x: number; y: number }> | undefined;
  let duetBackBars: Array<{ x: number; y: number }> | undefined;
  const sculptedByPos: Array<ReturnType<typeof buildChainSculpture> | undefined> = new Array(
    plannedChains.length
  );

  for (const pos of sculptOrder) {
    const plan = plannedChains[pos];
    const { cIdx, isDuetHeroLane, duetSlot, laneZPlane, makeDuetChain } = plan;
    let chain = plan.chain;
    const otherBarsForChain = isDuetHeroLane
      ? duetSlot === 1
        ? duetFrontBars
        : duetBackBars
      : undefined;

    let chosen: ReturnType<typeof buildChainSculpture> | null = null;
    const runConfigPass = (
      targetChain: SongPhraseChain,
      configs: Array<[boolean, boolean, number, boolean]>,
      factors: number[],
      otherBars: ReadonlyArray<{ x: number; y: number }> | undefined
    ): ReturnType<typeof buildChainSculpture> | null => {
      let bestCand: ReturnType<typeof buildChainSculpture> | null = null;
      let bestScore = -Infinity;
      for (const factor of factors) {
        const chainSpacing =
          Math.abs(barSpacingScale - 1) < 1e-3
            ? factor
            : 1 + (barSpacingScale - 1) * factor;
        const chainYPerBeat = Math.max(
          28,
          (song.chains[0]?.dropPerHit ?? 46) * chainSpacing
        );
        for (let mIdx = 0; mIdx < configs.length; mIdx++) {
          const [midRails, extraRelays, maxMid, allowLead] = configs[mIdx];
          const skipWaypoints = new Set<number>();
          const maxPrunes = midRails ? (mIdx === 0 ? 4 : 3) : 0;
          for (let attempt = 0; attempt <= maxPrunes; attempt++) {
            const cand = buildChainSculpture(
              song,
              targetChain,
              cIdx,
              masterTopY,
              chainYPerBeat,
              timbreOverride,
              midRails,
              extraRelays,
              effectiveGravity,
              fallSpeedScale,
              chainSpacing,
              multiChain,
              maxMid,
              allowLead,
              skipWaypoints.size > 0 ? skipWaypoints : undefined,
              masterTimeline,
              isDuetHeroLane,
              otherBars
            );
            const verifyRes = verifySingleChainSculpture(song, cand, effectiveGravity);
            if (verifyRes.ok) {
              if (!midRails) return cand;
              const midRailList = cand.rails.filter((r) =>
                r.id.includes("_midrail_")
              );
              const midCount = midRailList.length;
              let deepPct = 0;
              if (midCount > 0 && cand.bars.length > 1) {
                let minBarY = Infinity;
                let maxBarY = -Infinity;
                for (const b of cand.bars) {
                  const by = (b.ay + b.by) * 0.5;
                  if (by < minBarY) minBarY = by;
                  if (by > maxBarY) maxBarY = by;
                }
                const maxRailY = Math.max(...midRailList.map((r) => r.y));
                deepPct = (maxRailY - minBarY) / Math.max(1, maxBarY - minBarY);
              }
              let maxTimelineErr = 0;
              if (masterTimeline && cand.beatYTrack.length > 0) {
                for (let bi = 0; bi < cand.beatYTrack.length; bi++) {
                  const pt = cand.beatYTrack[bi];
                  const err = Math.abs(pt.y - sampleMasterTimelineY(masterTimeline, pt.beat));
                  if (err > maxTimelineErr) maxTimelineErr = err;
                }
              }
              if (
                maxTimelineErr <= 85 &&
                ((midCount >= 2 && deepPct >= 0.65) ||
                  (midCount >= 3 && deepPct >= 0.45))
              ) {
                return cand;
              }
              const score =
                (deepPct >= 0.65 ? 1000 : 0) +
                deepPct * 100 +
                midCount * 3 -
                maxTimelineErr * 0.4;
              if (score > bestScore) {
                bestScore = score;
                bestCand = cand;
              }
              break;
            }
            if (!midRails || cand.railWaypointMap.size === 0) break;
            const badWp = findPrunableRailWaypoint(cand, verifyRes);
            if (badWp === null || skipWaypoints.has(badWp)) break;
            skipWaypoints.add(badWp);
          }
          // If config 0 already produced a clean verified mid-rail sculpture, skip lower-cap retries
          if (bestCand && mIdx === 0 && bestScore >= 40) {
            break;
          }
        }
        // Once the user's requested spacing (factor === 1) succeeds with rails, stop brute-forcing fallback spacings
        if (bestCand && factor === factors[0]) {
          return bestCand;
        }
      }
      return bestCand;
    };

    chosen = runConfigPass(chain, midRailConfigs, spacingFactors, otherBarsForChain);
    if (!chosen) {
      chosen = runConfigPass(chain, fallbackConfigs, [spacingFactors[0], 0.9, 1.1], otherBarsForChain);
    }
    if (!chosen && otherBarsForChain) {
      chosen = runConfigPass(chain, fallbackConfigs, [spacingFactors[0], 0.9, 1.1], undefined);
    }
    // If a rapid dense lane needed a bit more breathing room in compact duet, expand slightly while keeping
    // both lanes compactly centered around x=500 on their separate front (+25) and back (-25) 3D planes.
    if (!chosen && isDuetHeroLane) {
      const relaxedChain = makeDuetChain(196, 52); // Front (+25): [304..686], Back (-25): [314..696]
      chosen =
        runConfigPass(relaxedChain, midRailConfigs, [1, 1.1], otherBarsForChain) ??
        runConfigPass(relaxedChain, midRailConfigs, [1, 1.1], undefined) ??
        runConfigPass(relaxedChain, fallbackConfigs, [1, 0.9, 1.15], undefined);
      if (chosen) chain = relaxedChain;
    }

    if (!chosen) {
      chosen = buildChainSculpture(
        song,
        chain,
        cIdx,
        masterTopY,
        Math.max(28, song.chains[0]?.dropPerHit ?? 46),
        timbreOverride,
        false,
        false,
        effectiveGravity,
        fallSpeedScale,
        1,
        multiChain,
        0,
        false,
        undefined,
        masterTimeline,
        isDuetHeroLane,
        undefined
      );
    }

    if (!masterTimeline && multiChain && pos === masterRefPos && chosen.beatYTrack.length > 0) {
      masterTimeline = createMasterTimeline(
        chosen.beatYTrack,
        Math.max(58, (song.chains[0]?.dropPerHit ?? 48) * 1.45 * barSpacingScale)
      );
    }
    if (isDuetHeroLane) {
      const mapped = chosen.bars.map((b) => ({
        x: (b.ax + b.bx) * 0.5,
        y: (b.ay + b.by) * 0.5,
      }));
      if (duetSlot === 0) {
        duetFrontBars = duetFrontBars ? [...duetFrontBars, ...mapped] : mapped;
      } else {
        duetBackBars = duetBackBars ? [...duetBackBars, ...mapped] : mapped;
      }
    }
    // Stamp physical 3D zPlane (+25 front/outer, -25 back/inner, 0 single-plane) onto all lane pieces
    chosen.emitter.zPlane = laneZPlane;
    for (const b of chosen.bars) b.zPlane = laneZPlane;
    for (const bmp of chosen.bumpers) bmp.zPlane = laneZPlane;
    for (const r of chosen.rails) r.zPlane = laneZPlane;

    sculptedByPos[pos] = chosen;
  }

  for (let p = 0; p < plannedChains.length; p++) {
    const chosen = sculptedByPos[p];
    if (!chosen) continue;
    emitters.push(chosen.emitter);
    bars.push(...chosen.bars);
    bumpers.push(...chosen.bumpers);
    rails.push(...chosen.rails);
  }

  const result: WorldState = {
    bpm: song.bpm,
    gravity: effectiveGravity,
    scaleId: song.scaleId,
    bars,
    bumpers,
    splitters: [],
    rails,
    emitters,
    rings: [],
    marbles: [],
    ripples: [],
    popups: [],
    beatClock: 0,
    nextMarbleId: 1,
    allChargedTimer: 0,
    levelSolved: false,
  };

  if (sculptCache.size >= SCULPT_CACHE_LIMIT) {
    const oldestKey = sculptCache.keys().next().value;
    if (oldestKey !== undefined) sculptCache.delete(oldestKey);
  }
  sculptCache.set(cacheKey, result);
  return cloneSculptedWorld(result);
}

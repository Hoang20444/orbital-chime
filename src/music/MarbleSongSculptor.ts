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
  projectPointOntoRail,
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
  "cradle",
  "u",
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
    return pts[0].y + (beat - pts[0].beat) * tl.slopeYPerBeat;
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
  bpm: number,
  allowSilentGuideBars: boolean,
  multiChain = false,
  hasMasterTimeline = false,
  compactDuet = false
): WaypointNote[] {
  // Never emit bumpers in Songs. Keep medium musical rests whole on primary pass so Single & Chained
  // Dual Rails bridge them seamlessly; on multi-chain follower tracks cap single hop duration (~0.95s)
  // so sparse bass/harmony marbles never plunge below Chain 0 during long rests at 1.0x gravity.
  const maxGapBeats = allowSilentGuideBars
    ? Math.max(1.25, (1.05 * bpm) / 60)
    : compactDuet && hasMasterTimeline
      ? Math.max(1.0, (0.92 * bpm) / 60)
      : hasMasterTimeline
        ? Math.max(1.25, (1.12 * bpm) / 60)
        : multiChain
          ? Math.max(2.05, (1.55 * bpm) / 60)
          : Infinity;
  const out: WaypointNote[] = [];

  for (let i = 0; i < chain.notes.length; i++) {
    const curr = chain.notes[i];
    out.push({ ...curr, pieceKind: "bar" });

    if (i < chain.notes.length - 1 && Number.isFinite(maxGapBeats)) {
      const next = chain.notes[i + 1];
      const gap = next.beat - curr.beat;
      if (gap > maxGapBeats) {
        const segments = Math.ceil(gap / maxGapBeats);
        for (let s = 1; s < segments; s++) {
          const midBeat = curr.beat + (gap * s) / segments;
          out.push({
            beat: Math.round(midBeat * 100) / 100,
            material: curr.material,
            silent: true,
            pieceKind: "bar",
          });
        }
      }
    }
  }
  return out;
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
  const variants: RailVariant[] = rotatedCurvedVariants(cIdx);
  const rotScales = [1.0, 1.35, 0.55];

  for (const variant of variants) {
    for (const rs of rotScales) {
      const baseRot =
        variant === "v"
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
        variant === "chute"
          ? 34
          : variant === "double_s"
            ? 34
            : variant === "cradle"
              ? 38
              : variant === "s"
                ? 40
                : variant === "u"
                  ? 42
                  : 46;
      const railBoost =
        variant === "cradle"
          ? -0.26
          : variant === "chute"
            ? -0.22
            : variant === "double_s"
              ? -0.20
              : variant === "s"
                ? -0.16
                : variant === "u"
                  ? -0.14
                  : -0.12;
      const localRail: TransferRailPiece = {
        id: `song_${songId}_${chain.id}_leadrail`,
        variant,
        x: 0,
        y: 0,
        rotation: (dir0 > 0 ? baseRot : -baseRot) * rs,
        armLength: armLen,
        openingAngle: variant === "v" ? 78 : 90,
        curvature: variant === "chute" ? 0.80 : 0.84,
        slopeBias: variant === "v" ? 0.14 : 0.18,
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

      const endDist = projectPointOntoRail(localGeom, simBody.x, simBody.y).dist;
      const minEndDist = Math.round(16 + 7 * Math.min(1, fallSpeedScale));
      if (
        !entered ||
        !exited ||
        wasOnRail ||
        enterCount !== 1 ||
        minT > 0.24 ||
        maxT < 0.9 ||
        maxTJump > 0.08 ||
        exitSub - enterSub < 14 ||
        exitSub > substepsTotal - 16 ||
        simBody.vy <= Math.max(24, 48 * Math.max(0.55, fallSpeedScale)) ||
        simBody.y < localGeom.exitPoint.y + 6 ||
        endDist < minEndDist ||
        Math.hypot(simBody.vx, simBody.vy) > MAX_SPEED - 38
      ) {
        continue;
      }

      const shiftX = targetX - simBody.x;
      const shiftY = targetY - simBody.y;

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
    case "chute":
      return 0.68;
    case "double_s":
      return 0.60;
    case "cradle":
      return 0.74;
    case "s":
      return 0.80;
    case "u":
      return 0.84;
    default:
      return 1.0;
  }
}

function buildMidRailCandidates(
  totalBridgeTicks: number,
  seed: number,
  _effectiveGravity: number,
  _barSpacingScale: number,
  fallSpeedScale: number
): MidRailCandidateSpec[] {
  // Rotate across all 6 sculpted curved profiles (chute, double_s, cradle, u, s, v) — zero straight sticks!
  const order: RailVariant[] = rotatedCurvedVariants(seed);

  const specs: MidRailCandidateSpec[] = [];
  const gravScale = Math.sqrt(Math.max(0.55, fallSpeedScale));
  const baseArm = Math.round(
    (totalBridgeTicks < 62
      ? 20
      : totalBridgeTicks < 78
        ? 25
        : totalBridgeTicks < 96
          ? 31
          : totalBridgeTicks < 125
            ? 40
            : totalBridgeTicks < 160
              ? 48
              : 56) * gravScale
  );
  const bridgeSp =
    totalBridgeTicks < 78 ? 14 : totalBridgeTicks <= 135 ? 16 : 18;
  const catchTicks = Math.max(13, Math.min(24, Math.round(totalBridgeTicks * 0.21)));

  for (const v of order) {
    const baseRot =
      v === "v"
        ? 0.56
        : v === "u"
          ? 0.16
          : v === "cradle"
            ? 0.14
            : v === "double_s"
              ? 0.26
              : 0.16;
    const brakePrimary =
      totalBridgeTicks < 64
        ? 0.16
        : totalBridgeTicks < 82
          ? 0.0
          : v === "cradle"
            ? -0.22
            : v === "chute"
              ? -0.18
              : v === "double_s"
                ? -0.10
                : -0.14;
    const scaledArm = Math.max(15, Math.round(baseArm * variantArmFactor(v)));

    specs.push({
      variant: v,
      armLength: scaledArm,
      rotMag: baseRot,
      openingAngle: 80,
      curvature: v === "double_s" ? 0.74 : v === "chute" ? 0.78 : 0.82,
      slopeBias: 0.28,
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
        if (projectPointOntoRail(eg, pt.x, pt.y).dist < 24) {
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
      const dMid = projectPointOntoRail(railGeom, midBx, midBy).dist;
      const dA = projectPointOntoRail(railGeom, eb.ax, eb.ay).dist;
      const dB = projectPointOntoRail(railGeom, eb.bx, eb.by).dist;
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
  maxSyncYErr?: number
): {
  bar: BarPiece;
  rails: TransferRailPiece[];
  railGeoms: RailGeometry[];
  endX: number;
} | null {
  if (totalBridgeTicks < 42 || totalBridgeTicks > 300) return null;

  const midCorridor = (minBound + maxBound) * 0.5;
  const primaryDir = curState.x > midCorridor ? -1 : 1;
  const candidates = buildMidRailCandidates(
    totalBridgeTicks,
    cIdx * 3 + midRailCount * 2 + musicIdx,
    effectiveGravity,
    barSpacingScale,
    fallSpeedScale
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
  let probeBudget = 24;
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
      const maxCatch = totalBridgeTicks - (totalBridgeTicks < 66 ? 22 : 34);
      const catchTicksList =
        totalBridgeTicks < 66
          ? [14, 18]
          : totalBridgeTicks < 96
            ? [18, 24, 30, 38]
            : [22, 36, 48, 56, 62];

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

      // 1. Adaptive Lip Drop-In (ideal for cradle, u, s, chute, v, double_s on medium-long & long gaps)
      let lipAdded = 0;
      for (const ct of catchTicksList) {
        if (ct > maxCatch) continue;
        const catchSec = ct * FIXED_DT;
        const remTicks = totalBridgeTicks - ct;
        const dynBaseArm = Math.round(
          (remTicks < 36 ? 19 : remTicks < 52 ? 25 : remTicks < 74 ? 33 : remTicks < 102 ? 42 : 52) *
          gravScale
        );
        const armLen = Math.max(15, Math.min(cand.armLength, Math.round(dynBaseArm * variantArmFactor(cand.variant))));
        const dynBoost = remTicks < 46 ? 0.14 : remTicks < 62 ? 0.0 : cand.boost;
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
        const vAlong = Math.round((remTicks < 52 ? 225 : 190) * gravScale);
        const vInto = Math.round(80 * gravScale);
        const vxTarget = lg.entryTangent.x * vAlong - lg.entryUpNormal.x * vInto;
        const vyArrival = lg.entryTangent.y * vAlong - lg.entryUpNormal.y * vInto;
        const vyLaunch = vyArrival - effectiveGravity * catchSec;
        if (isBounceFeasible(curState, vxTarget, vyLaunch)) {
          attempts.push({
            catchTicks: ct,
            armLength: armLen,
            boost: dynBoost,
            vxTarget,
            vyLaunch,
            catchLocalX:
              lg.entryPoint.x +
              lg.entryTangent.x * 9 +
              lg.entryUpNormal.x * (lg.supportHeight + 0.3),
            catchLocalY:
              lg.entryPoint.y +
              lg.entryTangent.y * 9 +
              lg.entryUpNormal.y * (lg.supportHeight + 0.3),
          });
          if (++lipAdded >= 2) break;
        }
      }

      // 2. Concave Saddle Arc-In (balanced catchU across all 6 shapes so chute/cradle/u/s/double_s/v all engage cleanly)
      const catchU =
        cand.variant === "v"
          ? 0.12
          : cand.variant === "double_s"
            ? 0.14
            : cand.variant === "chute"
              ? 0.17
              : 0.16;
      for (const ct of catchTicksList.slice(0, 3)) {
        if (ct > maxCatch) continue;
        const catchSec = ct * FIXED_DT;
        const remTicks = totalBridgeTicks - ct;
        const dynBaseArm = Math.round(
          (remTicks < 36 ? 19 : remTicks < 52 ? 25 : remTicks < 74 ? 33 : remTicks < 102 ? 42 : 52) *
          gravScale
        );
        const armLen = Math.max(15, Math.min(cand.armLength, Math.round(dynBaseArm * variantArmFactor(cand.variant))));
        const dynBoost = remTicks < 46 ? 0.18 : remTicks < 62 ? 0.02 : cand.boost;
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
        const idx = Math.min(
          lg.centerPoints.length - 2,
          Math.max(1, Math.round(catchU * (lg.centerPoints.length - 1)))
        );
        const pt = lg.centerPoints[idx];
        const ptNext = lg.centerPoints[idx + 1];
        const tLen = Math.hypot(ptNext.x - pt.x, ptNext.y - pt.y) || 1;
        let unx = (ptNext.y - pt.y) / tLen;
        let uny = -(ptNext.x - pt.x) / tLen;
        if (uny > 0) {
          unx = -unx;
          uny = -uny;
        }
        let addedSaddle = false;
        for (const vxMag of [185, 225, 145]) {
          const vxTarget = railDir * Math.round(vxMag * gravScale);
          const vInto = Math.round(80 * gravScale);
          const vyArrival = Math.max(
            70,
            Math.min(260, (-vInto - vxTarget * unx) / Math.min(-0.35, uny))
          );
          const vyLaunch = vyArrival - effectiveGravity * catchSec;
          if (isBounceFeasible(curState, vxTarget, vyLaunch)) {
            attempts.push({
              catchTicks: ct,
              armLength: armLen,
              boost: dynBoost,
              vxTarget,
              vyLaunch,
              catchLocalX: pt.x + unx * (lg.supportHeight + 0.5),
              catchLocalY: pt.y + uny * (lg.supportHeight + 0.5),
            });
            addedSaddle = true;
            break;
          }
        }
        if (addedSaddle) break;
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

        if (railGeom.bounds.minX < minBound - 72 || railGeom.bounds.maxX > maxBound + 72) {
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
              projectPointOntoRail(railGeom, midX, midY).dist,
              projectPointOntoRail(railGeom, testBar.ax, testBar.ay).dist,
              projectPointOntoRail(railGeom, testBar.bx, testBar.by).dist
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
        }

        const m = probe.marbles[0];
        const endRailClear = m ? projectPointOntoRail(railGeom, m.x, m.y).dist : 0;
        if (
          !m ||
          barHitCount !== 1 ||
          Math.abs(barHitTick - curTick) > 1 ||
          otherBarHits > 0 ||
          bumperHits > 0 ||
          !entered ||
          !exited ||
          enterCount !== 1 ||
          onTicks < 10 ||
          minT > 0.26 ||
          maxT < 0.88 ||
          maxTJump > (cand.variant === "v" ? 0.125 : 0.1) ||
          exitTick - enterTick < 10 ||
          exitTick > nextTargetTick - 5 ||
          m.vy <= Math.max(20, 34 * Math.max(0.55, fallSpeedScale)) ||
          Math.hypot(m.vx, m.vy) > MAX_SPEED - 30 ||
          endRailClear < 22 ||
          m.x < minBound - 56 ||
          m.x > maxBound + 56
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
        if (targetEndY === undefined || yErr <= 95) {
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
  maxSyncYErr?: number
): {
  bar: BarPiece;
  rails: TransferRailPiece[];
  railGeoms: RailGeometry[];
  endX: number;
} | null {
  if (totalBridgeTicks < 94 || totalBridgeTicks > 420) return null;

  const midCorridor = (minBound + maxBound) * 0.5;
  const primaryDir = curState.x > midCorridor ? -1 : 1;
  const dirs = [primaryDir];
  const variantsA = rotatedCurvedVariants(cIdx * 3 + midRailCount * 2 + musicIdx).slice(0, 2);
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
  const baseLegArm = Math.round(
    (totalBridgeTicks < 135 ? 28 : totalBridgeTicks < 210 ? 38 : 46) * gravScale
  );

  for (const dirA of dirs) {
    for (const varA of variantsA) {
      const rotA =
        varA === "v" ? 0.56 : varA === "u" ? 0.16 : varA === "cradle" ? 0.14 : varA === "double_s" ? 0.26 : 0.16;
      const boostA =
        varA === "cradle" ? -0.22 : varA === "chute" ? -0.18 : varA === "double_s" ? -0.10 : -0.14;
      const armA = Math.max(18, Math.round(baseLegArm * variantArmFactor(varA)));

      const candA: TransferRailPiece = {
        id: `song_${song.id}_${chain.id}_midrail_${midRailCount}`,
        variant: varA,
        x: 0,
        y: 0,
        rotation: dirA > 0 ? rotA : -rotA,
        armLength: armA,
        openingAngle: varA === "v" ? 80 : 90,
        curvature: varA === "double_s" ? 0.74 : varA === "chute" ? 0.78 : 0.82,
        slopeBias: 0.28,
        railSpacing: 12.8,
        bridgeSpacing: 16,
        boost: boostA,
        flipped: dirA < 0,
        trackChannel: chain.trackChannel,
      };
      const localGeomA = buildRailGeometry(candA);
      const vAlongA = Math.round(200 * gravScale);
      const vIntoA = Math.round(82 * gravScale);
      const vxTargetA =
        localGeomA.entryTangent.x * vAlongA - localGeomA.entryUpNormal.x * vIntoA;
      const vyArrA =
        localGeomA.entryTangent.y * vAlongA - localGeomA.entryUpNormal.y * vIntoA;

      // Adaptively choose the first catchTicks that produces a physically valid bounce off Bar i
      let catchTicks = -1;
      let vyLaunchA = 0;
      const maxChainCatch = Math.min(72, totalBridgeTicks - 66);
      for (const ct of [20, 32, 46, 60]) {
        if (ct > maxChainCatch) continue;
        const vyL = vyArrA - effectiveGravity * (ct * FIXED_DT);
        if (isBounceFeasible(curState, vxTargetA, vyL)) {
          catchTicks = ct;
          vyLaunchA = vyL;
          break;
        }
      }
      if (catchTicks < 0) continue;
      const catchSec = catchTicks * FIXED_DT;

      const catchLocalAX =
        localGeomA.entryPoint.x +
        localGeomA.entryTangent.x * 9 +
        localGeomA.entryUpNormal.x * (localGeomA.supportHeight + 0.3);
      const catchLocalAY =
        localGeomA.entryPoint.y +
        localGeomA.entryTangent.y * 9 +
        localGeomA.entryUpNormal.y * (localGeomA.supportHeight + 0.3);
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
      if (geomA.bounds.minX < minBound - 72 || geomA.bounds.maxX > maxBound + 72) continue;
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
            projectPointOntoRail(geomA, midX, midY).dist,
            projectPointOntoRail(geomA, testBar.ax, testBar.ay).dist,
            projectPointOntoRail(geomA, testBar.bx, testBar.by).dist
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
          if (dtAfter === 10 || dtAfter === 18) {
            const pm = probeA.marbles[0];
            handoffStates.push({ tick: t, x: pm.x, y: pm.y, vx: pm.vx, vy: pm.vy });
          }
          if (dtAfter > 20) break;
        }
      }

      if (
        barHitCountA !== 1 ||
        Math.abs(barHitTickA - curTick) > 1 ||
        otherBarHitsA > 0 ||
        !enteredA ||
        !exitedA ||
        enterCountA !== 1 ||
        onTicksA < 10 ||
        minTA > 0.26 ||
        maxTA < 0.88 ||
        maxTJumpA > 0.1 ||
        exitTickA - enterTickA < 10 ||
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
        const baseArmB = Math.round(
          (remTicks < 62 ? 34 : remTicks < 105 ? 44 : 52) * gravScale
        );

        for (const varB of variantsB.slice(0, 2)) {
          const rotB =
            varB === "v" ? 0.56 : varB === "u" ? 0.16 : varB === "cradle" ? 0.14 : varB === "double_s" ? 0.26 : 0.16;
          const boostB =
            varB === "cradle"
              ? -0.22
              : varB === "chute"
                ? -0.18
                : varB === "double_s"
                  ? -0.10
                  : -0.14;
          const armB = Math.max(18, Math.round(baseArmB * variantArmFactor(varB)));
          const candB: TransferRailPiece = {
            id: `song_${song.id}_${chain.id}_midrail_${midRailCount + 1}`,
            variant: varB,
            x: 0,
            y: 0,
            rotation: dirB > 0 ? rotB : -rotB,
            armLength: armB,
            openingAngle: varB === "v" ? 80 : 90,
            curvature: varB === "double_s" ? 0.74 : varB === "chute" ? 0.78 : 0.82,
            slopeBias: 0.28,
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
          if (geomB.bounds.minX < minBound - 72 || geomB.bounds.maxX > maxBound + 72) continue;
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
          }

          const m = probeFull.marbles[0];
          const clearB = m ? projectPointOntoRail(geomB, m.x, m.y).dist : 0;
          const clearA = m ? projectPointOntoRail(geomA, m.x, m.y).dist : 0;
          if (
            !m ||
            hitCnt !== 1 ||
            Math.abs(hitTick - curTick) > 1 ||
            otherHits > 0 ||
            !entA ||
            !extA ||
            entCountA !== 1 ||
            !entB ||
            !extB ||
            entCountB !== 1 ||
            onTicksB < 10 ||
            minTB > 0.26 ||
            maxTB < 0.88 ||
            maxTJumpB > 0.1 ||
            extTickB - entTickB < 10 ||
            extTickB > nextTargetTick - 5 ||
            m.vy <= Math.max(20, 34 * Math.max(0.55, fallSpeedScale)) ||
            Math.hypot(m.vx, m.vy) > MAX_SPEED - 30 ||
            Math.min(clearA, clearB) < 22 ||
            m.x < minBound - 56 ||
            m.x > maxBound + 56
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
          if (targetEndY === undefined || yErr <= 115) {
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
  allowExtraMidRelays: boolean,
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
    allowExtraMidRelays,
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
  let barsSinceRail = 1;
  let sameDirStreak = 0;
  let prevDtTicks = 30;
  const minBarsBetweenDirectRails =
    maxMidRails <= 12
      ? Math.max(3, Math.floor(waypoints.length / Math.max(1, maxMidRails)))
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
      const isLongRest = totalBridgeTicks >= 94;
      const canPlaceHere = isLongRest || barsSinceRail >= minBarsBetweenDirectRails;
      const dtBridgeBeats = Math.max(0.25, nextReal.beat - note.beat);
      const railTargetEndY = masterTimeline
        ? sampleMasterTimelineY(masterTimeline, nextReal.beat)
        : multiChain
          ? curState.y +
          dtBridgeBeats * Math.max(44, yPerBeat * 1.45 * Math.sqrt(Math.max(0.55, fallSpeedScale)))
          : undefined;
      const singleRailMaxYErr = masterTimeline
        ? compactDuet
          ? 125
          : 210
        : multiChain
          ? 245
          : undefined;
      const chainedRailMaxYErr = masterTimeline
        ? compactDuet
          ? 150
          : 245
        : multiChain
          ? 280
          : undefined;

      if (canPlaceHere && totalBridgeTicks >= 42 && totalBridgeTicks <= 420) {
        let res =
          isLongRest && midRailCount + 2 <= maxMidRails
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
              chainedRailMaxYErr
            )
            : null;

        if (!res && totalBridgeTicks <= 300) {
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
            singleRailMaxYErr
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
      const nextNote = waypoints[i + 1];
      const nextTargetTick = Math.round(nextNote.beat / beatPerTick) + SONG_LEAD_IN_TICKS;
      dtTicks = Math.max(8, nextTargetTick - curTick);

      const dtSec = dtTicks * FIXED_DT;
      const arcDropBudget = 0.5 * effectiveGravity * dtSec * dtSec;
      const dtBeat = nextNote.beat - note.beat;
      const isRapid16th = dtBeat <= 0.35;
      const corridorW = maxBound - minBound;

      // Weave across varied multi-station X offsets (never stacking in 2 rigid vertical columns
      // and never lining up in flat horizontal rows), while reversing vx for clean upward arcs
      const incomingDir =
        curState.vx > 35
          ? 1
          : curState.vx < -35
            ? -1
            : curState.x > (minBound + maxBound) * 0.5
              ? 1
              : -1;
      const wantDir = i === 0 ? dir0 : -incomingDir;
      const roomWant = wantDir > 0 ? maxBound - curState.x : curState.x - minBound;
      const minRoomWant = Math.round(76 * (0.8 + 0.2 * barSpacingScale));
      const useDir = roomWant >= minRoomWant ? wantDir : -wantDir;
      sameDirStreak = i > 0 && useDir === incomingDir ? sameDirStreak + 1 : 0;

      const spanTable = [0.68, 0.98, 0.76, 0.92, 0.64, 0.86];
      const spanFactor = spanTable[(i + cIdx * 2) % spanTable.length];
      const minLiveSpan = Math.max(
        46,
        isRapid16th
          ? Math.round(46 * Math.min(1.2, Math.max(1, barSpacingScale)))
          : Math.min(
            Math.round(98 * Math.max(0.82, barSpacingScale)),
            corridorW * (0.36 * Math.min(1.22, Math.max(0.86, barSpacingScale)))
          )
      );
      const maxLiveSpan = Math.max(
        minLiveSpan + 2,
        Math.min(
          corridorW * Math.min(0.84, 0.74 * (0.85 + 0.15 * barSpacingScale)),
          dtSec * (385 * Math.min(1.18, 0.85 + 0.15 * barSpacingScale))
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
        : note.silent
          ? Math.min(74, Math.max(60, baseBarLen))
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
        targetDy = Math.max(
          Math.round(40 * dyStretch),
          Math.min(Math.round(68 * dyStretch), Math.round(arcDropBudget * 0.7 * dyStretch))
        );
      } else if (barsSinceRail === 0) {
        targetDy = Math.max(
          Math.round(42 * dyStretch),
          Math.min(Math.round(88 * dyStretch), Math.round(arcDropBudget * 0.78 * dyStretch))
        );
      } else if (dtBeat < 0.82) {
        const ratio = staggerPhase === 0 ? 0.76 : staggerPhase === 1 ? 0.9 : 0.82;
        targetDy = Math.max(
          Math.round(38 * dyStretch),
          Math.min(Math.round(74 * dyStretch), Math.round(arcDropBudget * ratio * dyStretch))
        );
      } else {
        // Longer beat intervals: graceful upward parabolic arch with safe apex clearance
        const maxUpSpeed = Math.round(
          145 / Math.max(0.68, Math.min(1.2, barSpacingScale))
        );
        const minApexSafeDy = Math.round(arcDropBudget - maxUpSpeed * dtSec);
        const desiredLongDy = Math.round(
          arcDropBudget * (staggerPhase === 1 ? 0.82 : 0.7) * barSpacingScale
        );
        targetDy = Math.max(
          Math.round(48 * barSpacingScale),
          minApexSafeDy,
          Math.min(Math.round(165 * barSpacingScale), desiredLongDy)
        );
      }

      const maxPhysicalDy = Math.floor(arcDropBudget + Math.max(-25, curState.vy - 125) * dtSec);
      const floorDy = isRapid16th
        ? Math.max(14, Math.round(18 * Math.min(1, barSpacingScale)))
        : Math.max(24, Math.round(30 * Math.min(1, barSpacingScale)));

      if (masterTimeline) {
        // Lock parallel chain's vertical height closely onto Chain 0's beat->Y master timeline
        // while preserving rail-exit clearance so all parallel marbles stay side-by-side AND keep mid-rails.
        const desiredMasterY = sampleMasterTimelineY(masterTimeline, nextNote.beat);
        const desiredSyncDy = Math.round(desiredMasterY - curState.y);
        const maxSyncUpSpeed = Math.round(
          245 / Math.max(0.72, Math.min(1.15, barSpacingScale))
        );
        const minSyncApexDy = Math.round(arcDropBudget - maxSyncUpSpeed * dtSec);
        const railExitFloor =
          barsSinceRail === 0 && dtBeat >= 0.7
            ? Math.round(38 * Math.min(1, barSpacingScale))
            : floorDy;
        const baseFloor =
          maxPhysicalDy > floorDy
            ? Math.min(Math.max(floorDy, railExitFloor), maxPhysicalDy)
            : floorDy;
        const syncCeil =
          maxPhysicalDy > baseFloor
            ? Math.min(maxPhysicalDy, Math.max(220, Math.round(arcDropBudget * 1.45)))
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
              if (projectPointOntoRail(rg, px, py).dist < 28) {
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

      // In compact parallel duet mode, keep Chain 1's landing bars cleanly separated from Chain 0's bars
      // when weaving across the central crossing zone so bars never visually stack or clutter.
      if (otherChainBars && otherChainBars.length > 0) {
        const minClearSq = 38 * 38;
        const hitsOtherBar = (tx: number, ty: number): boolean => {
          for (let k = 0; k < otherChainBars.length; k++) {
            const ob = otherChainBars[k];
            const dy = ob.y - ty;
            if (dy > 42 || dy < -42) continue;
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
          for (const cxCand of candidatesX) {
            const clampedX = Math.max(loX, Math.min(hiX, cxCand));
            if (
              Math.abs(clampedX - curState.x) >= 34 &&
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
      const dirSign = curState.vx > 15 ? -1 : 1;
      const exitVx = dirSign * Math.max(210, Math.min(310, Math.abs(curState.vx)));
      nextX = curState.x + exitVx * (dtTicks * FIXED_DT);
      nextY = curState.y + 18;
    }

    const solved = solveExactBounce(
      curState,
      nextX,
      nextY,
      Math.max(2, dtTicks * SUB_STEPS - 1),
      effectiveGravity
    );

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
              projectPointOntoRail(rg, (cand.ax + cand.bx) * 0.5, (cand.ay + cand.by) * 0.5).dist,
              projectPointOntoRail(rg, cand.ax, cand.ay).dist,
              projectPointOntoRail(rg, cand.bx, cand.by).dist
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
        const dMid = projectPointOntoRail(rg.geom, ax, ay).dist;
        const dA = projectPointOntoRail(rg.geom, a.ax, a.ay).dist;
        const dB = projectPointOntoRail(rg.geom, a.bx, a.by).dist;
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

const SCULPT_CACHE_LIMIT = 32;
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
    Math.abs(barSpacingScale - 1) < 1e-3 ? [1, 1.1] : [1, 0.75, 0.5, 0.25, 0];
  const midRailConfigs: Array<[boolean, boolean, number, boolean]> = [
    [true, false, 24, true],
    [true, true, 14, true],
    [true, false, 12, true],
    [true, false, 6, true],
  ];
  const fallbackConfigs: Array<[boolean, boolean, number, boolean]> = [
    [false, true, 0, true],
    [false, true, 0, false],
  ];

  let masterTimeline: MasterTimeline | undefined;
  let activeDuetIdx = 0;
  let primaryDuetBars: Array<{ x: number; y: number }> | undefined;

  for (let cIdx = 0; cIdx < song.chains.length; cIdx++) {
    const rawChain = song.chains[cIdx];
    if (rawChain.notes.length === 0) continue;

    // In Compact Duet mode (for 9:16 vertical twin-marble framing), compress the first 2 active lanes
    // into tight side-by-side chutes centered at x=500 with a generous central crossing weave zone
    // ([448, 552]). Starting slightly across each lane's midpoint ensures even the curved lead-in rails
    // stay 100% inside the compact 9:16 frame with a synchronized opening crossover!
    let chain = rawChain;
    const isDuetHeroLane = compactDuet && activeDuetIdx < 2;
    const makeDuetChain = (halfOuter: number, innerOverlap: number): SongPhraseChain =>
      activeDuetIdx === 0
        ? {
            ...rawChain,
            minX: 500 - halfOuter,
            maxX: 500 + innerOverlap,
            startX: 460,
            stepX: Math.min(rawChain.stepX, 94),
            barLen: Math.min(rawChain.barLen || 60, 58),
          }
        : {
            ...rawChain,
            minX: 500 - innerOverlap,
            maxX: 500 + halfOuter,
            startX: 540,
            stepX: Math.min(rawChain.stepX, 94),
            barLen: Math.min(rawChain.barLen || 60, 58),
          };
    if (isDuetHeroLane) {
      chain = makeDuetChain(242, 72); // [258..572] & [428..742] -> marble centers inside [278..722]
    }
    const otherBarsForChain = isDuetHeroLane && activeDuetIdx === 1 ? primaryDuetBars : undefined;

    let chosen: ReturnType<typeof buildChainSculpture> | null = null;
    const runConfigPass = (
      targetChain: SongPhraseChain,
      configs: Array<[boolean, boolean, number, boolean]>,
      factors: number[],
      otherBars: ReadonlyArray<{ x: number; y: number }> | undefined
    ): ReturnType<typeof buildChainSculpture> | null => {
      let bestCand: ReturnType<typeof buildChainSculpture> | null = null;
      let bestMidCount = -1;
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
              const midCount = cand.rails.filter((r) =>
                r.id.includes("_midrail_")
              ).length;
              if (midCount >= 2) {
                return cand;
              }
              if (midCount > bestMidCount) {
                bestMidCount = midCount;
                bestCand = cand;
              }
              break;
            }
            if (!midRails || cand.railWaypointMap.size === 0) break;
            const badWp = findPrunableRailWaypoint(cand, verifyRes);
            if (badWp === null || skipWaypoints.has(badWp)) break;
            skipWaypoints.add(badWp);
          }
        }
      }
      return bestCand;
    };

    chosen = runConfigPass(chain, midRailConfigs, spacingFactors, otherBarsForChain);
    if (!chosen) {
      chosen = runConfigPass(chain, fallbackConfigs, [spacingFactors[0], 0.9, 1.1], otherBarsForChain);
    }
    // If a rapid dense lane needed a tiny bit more breathing room in compact duet, relax corridor slightly
    // while still staying tightly centered around x=500 so 0 notes are ever dropped.
    if (!chosen && isDuetHeroLane) {
      const relaxedChain = makeDuetChain(280, 96); // [220..596] & [404..780]
      chosen =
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
        otherBarsForChain
      );
    }

    if (!masterTimeline && multiChain && chosen.beatYTrack.length > 0) {
      masterTimeline = createMasterTimeline(
        chosen.beatYTrack,
        Math.max(58, (song.chains[0]?.dropPerHit ?? 48) * 1.45 * barSpacingScale)
      );
    }
    if (isDuetHeroLane && activeDuetIdx === 0) {
      primaryDuetBars = chosen.bars.map((b) => ({
        x: (b.ax + b.bx) * 0.5,
        y: (b.ay + b.by) * 0.5,
      }));
    }
    activeDuetIdx++;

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

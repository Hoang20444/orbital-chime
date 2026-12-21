import type { TransferRailPiece, Vec2 } from "./types.ts";

export const DUAL_RAIL_ROD_RADIUS = 3.2;

export interface BridgeStation {
  point: Vec2;
  tangent: Vec2;
  upNormal: Vec2;
  u: number;
}

export interface RailGeometry {
  railId: string;
  centerPoints: Vec2[];
  tangents: Vec2[];
  upNormals: Vec2[];
  rodRadius: number;
  railSpacing: number;
  bridgeSpacing: number;
  supportHeight: number;
  totalLength: number;
  bridges: BridgeStation[];
  standoffs: BridgeStation[];
  entryPoint: Vec2;
  exitPoint: Vec2;
  entryTangent: Vec2;
  exitTangent: Vec2;
  entryUpNormal: Vec2;
  exitUpNormal: Vec2;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

/**
 * Exact normal height of a sphere center resting symmetrically on top of two
 * parallel cylindrical rods separated in depth by `railSpacing`.
 */
export function computeDualRailSupportHeight(
  marbleRadius: number,
  rodRadius: number,
  railSpacing: number
): number {
  const sumR = marbleRadius + rodRadius;
  const halfS = Math.min(sumR - 0.8, Math.max(2, railSpacing * 0.5));
  return Math.sqrt(sumR * sumR - halfS * halfS);
}

function rotatePoint(lx: number, ly: number, cosR: number, sinR: number): Vec2 {
  return {
    x: lx * cosR - ly * sinR,
    y: lx * sinR + ly * cosR,
  };
}

function sampleStationAtArcLength(
  centerPoints: Vec2[],
  upNormals: Vec2[],
  cumLen: number[],
  targetArc: number
): BridgeStation {
  const n = centerPoints.length;
  const totalLen = Math.max(1e-4, cumLen[n - 1]);
  const clamped = Math.max(0, Math.min(totalLen, targetArc));
  let idx = 0;
  while (idx < n - 2 && cumLen[idx + 1] < clamped) {
    idx++;
  }
  const segLen = Math.max(1e-5, cumLen[idx + 1] - cumLen[idx]);
  const frac = Math.max(0, Math.min(1, (clamped - cumLen[idx]) / segLen));

  const a = centerPoints[idx];
  const b = centerPoints[idx + 1];
  const point = {
    x: a.x + (b.x - a.x) * frac,
    y: a.y + (b.y - a.y) * frac,
  };

  const tdx = b.x - a.x;
  const tdy = b.y - a.y;
  const tlen = Math.hypot(tdx, tdy) || 1;
  const tangent = { x: tdx / tlen, y: tdy / tlen };

  const na = upNormals[idx];
  const nb = upNormals[idx + 1];
  const nx = na.x + (nb.x - na.x) * frac;
  const ny = na.y + (nb.y - na.y) * frac;
  const nlen = Math.hypot(nx, ny) || 1;
  const upNormal = { x: nx / nlen, y: ny / nlen };

  return {
    point,
    tangent,
    upNormal,
    u: clamped / totalLen,
  };
}

const railGeomCache = new Map<string, RailGeometry>();
const RAIL_GEOM_CACHE_MAX = 4096;

interface CachedRailObjEntry {
  variant: TransferRailPiece["variant"];
  x: number;
  y: number;
  rotation: number;
  armLength: number;
  openingAngle: number;
  curvature: number;
  slopeBias: number;
  railSpacing: number;
  bridgeSpacing: number;
  flipped: boolean;
  geom: RailGeometry;
}
const railObjCache = new WeakMap<TransferRailPiece, CachedRailObjEntry>();

function railGeometryKey(rail: TransferRailPiece): string {
  return `${rail.variant}|${rail.x}|${rail.y}|${rail.rotation}|${rail.armLength}|${rail.openingAngle}|${rail.curvature}|${rail.slopeBias}|${rail.railSpacing ?? 12.8}|${rail.bridgeSpacing ?? 22}|${rail.flipped ? 1 : 0}`;
}

/**
 * Builds the shared 2D centerline curve, upper support normals, connecting bridge
 * stations, and standoffs for the Curved Dual-Support Rail.
 */
export function buildRailGeometry(rail: TransferRailPiece): RailGeometry {
  const rs = rail.railSpacing ?? 12.8;
  const bs = rail.bridgeSpacing ?? 22;
  const fl = Boolean(rail.flipped);
  const objEntry = railObjCache.get(rail);
  if (
    objEntry &&
    objEntry.variant === rail.variant &&
    objEntry.x === rail.x &&
    objEntry.y === rail.y &&
    objEntry.rotation === rail.rotation &&
    objEntry.armLength === rail.armLength &&
    objEntry.openingAngle === rail.openingAngle &&
    objEntry.curvature === rail.curvature &&
    objEntry.slopeBias === rail.slopeBias &&
    objEntry.railSpacing === rs &&
    objEntry.bridgeSpacing === bs &&
    objEntry.flipped === fl
  ) {
    return objEntry.geom;
  }

  const cacheKey = railGeometryKey(rail);
  const cached = railGeomCache.get(cacheKey);
  if (cached) {
    railObjCache.set(rail, {
      variant: rail.variant,
      x: rail.x,
      y: rail.y,
      rotation: rail.rotation,
      armLength: rail.armLength,
      openingAngle: rail.openingAngle,
      curvature: rail.curvature,
      slopeBias: rail.slopeBias,
      railSpacing: rs,
      bridgeSpacing: bs,
      flipped: fl,
      geom: cached,
    });
    return cached;
  }

  const armLen = Math.max(34, Math.min(280, rail.armLength || 120));
  const halfOpenRad =
    (Math.max(36, Math.min(150, rail.openingAngle || 82)) * 0.5 * Math.PI) / 180;
  const curv = Math.max(0.2, Math.min(0.94, rail.curvature || 0.72));
  const bias = Math.max(-0.45, Math.min(0.45, rail.slopeBias || 0));
  const rodRadius = DUAL_RAIL_ROD_RADIUS;
  const railSpacing = Math.max(9, Math.min(14.5, rail.railSpacing || 12.8));
  const bridgeSpacing = Math.max(12, Math.min(96, rail.bridgeSpacing || 22));
  const supportHeight = computeDualRailSupportHeight(8, rodRadius, railSpacing);

  const localPts: Vec2[] = [];

  switch (rail.variant) {
    case "straight": {
      const steps = 28;
      const startX = -armLen;
      const startY = -bias * armLen * 0.22;
      const endX = armLen;
      const endY = bias * armLen * 0.22;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        localPts.push({
          x: startX + (endX - startX) * u,
          y: startY + (endY - startY) * u,
        });
      }
      break;
    }
    case "u": {
      // Gravity-powered sweeping downward roller-coaster trough (∪ in +Y-down screen coordinates):
      // smooth 55°-62° entry ramp -> deep downward belly -> sweeping upward ski-jump launch lip
      const steps = 56;
      const halfSpan = armLen * 0.86;
      const depth = armLen * (0.56 + curv * 0.48);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -halfSpan + 2 * halfSpan * u;
        const drop = (u - 0.5) * depth * (0.62 + bias * 0.45);
        const uWarp = u + 0.16 * u * (1 - u);
        const belly = Math.sin(Math.PI * uWarp) * depth * (0.68 + curv * 0.28);
        localPts.push({
          x,
          y: drop + belly - depth * 0.26,
        });
      }
      break;
    }
    case "s":
    case "custom": {
      // Swooping long roller-coaster wave: smooth downhill plunge -> deep downward valley -> graceful crest -> sweeping exit
      const steps = 56;
      const halfSpan = armLen * 0.96;
      const dropSpan = armLen * (0.64 + curv * 0.26);
      const bellyAmp = armLen * (0.38 + curv * 0.32);
      const waveAmp = armLen * (0.10 + curv * 0.12);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -halfSpan + 2 * halfSpan * u;
        const drop = (u - 0.5) * dropSpan * (1 + bias * 0.48);
        const belly = Math.sin(Math.PI * u) * bellyAmp;
        const wave = Math.sin(2 * Math.PI * u) * waveAmp;
        localPts.push({
          x,
          y: drop + belly + wave - bellyAmp * 0.34,
        });
      }
      break;
    }
    case "chute": {
      // Long gentle sweeping Glide Chute (Máng lướt êm):
      // smooth finite-slope tangential catch lip -> extended sweeping glide run -> clean gentle upward release
      const steps = 64;
      const halfSpan = armLen * 1.24;
      const dropSpan = armLen * (0.52 + curv * 0.22);
      const troughAmp = armLen * (0.24 + curv * 0.22);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -halfSpan + 2 * halfSpan * u;
        // Ease-out drop concentrates descent near the entry catch, flattening into a smooth sweeping glide
        const easedDrop = (1 - Math.pow(1 - u, 1.5) - 0.5) * dropSpan * (1 + bias * 0.45);
        const uWarp = u + 0.20 * u * (1 - u);
        const cradleBelly = Math.sin(Math.PI * uWarp) * troughAmp;
        localPts.push({
          x,
          y: easedDrop + cradleBelly - troughAmp * 0.36,
        });
      }
      break;
    }
    case "double_s": {
      // Extended Twin-Wave Serpentine Ribbon (Sóng đôi):
      // two smooth harmonic wave valleys cascading gracefully across wide musical rests
      const steps = 72;
      const halfSpan = armLen * 1.24;
      const dropSpan = armLen * (0.64 + curv * 0.24);
      const bellyAmp = armLen * (0.20 + curv * 0.18);
      const twinWaveAmp = armLen * (0.044 + curv * 0.044);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -halfSpan + 2 * halfSpan * u;
        const drop = (u - 0.5) * dropSpan * (1 + bias * 0.42);
        const belly = Math.sin(Math.PI * u) * bellyAmp;
        // Two smooth downhill ripples (first trough near u=0.22, second trough near u=0.72)
        const twinWave = Math.sin(4 * Math.PI * u) * twinWaveAmp * (0.55 + 0.45 * Math.sin(Math.PI * u));
        localPts.push({
          x,
          y: drop + belly + twinWave - bellyAmp * 0.30,
        });
      }
      break;
    }
    case "cradle": {
      // Deep Wrap-Around Ski-Jump Scoop (Vòng ôm bật vọt):
      // smooth finite-slope tangential catch -> deep concave basin -> upward-curving launch ramp
      const steps = 68;
      const halfSpan = armLen * 1.02;
      const depth = armLen * (0.60 + curv * 0.44);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const xBase = -halfSpan + 2 * halfSpan * u;
        const xCurl = -Math.sin(Math.PI * u) * armLen * 0.06 * curv;
        const drop = (u - 0.5) * depth * (0.62 + bias * 0.42);
        // Deep concave basin sweeping smoothly UPWARD at the exit lip so marbles launch into an authentic parabolic arc
        const uWarp = u + 0.22 * u * (1 - u);
        const deepBasin = Math.sin(Math.PI * uWarp) * depth * (0.72 + curv * 0.22);
        localPts.push({
          x: xBase + xCurl,
          y: drop + deepBasin - depth * 0.30,
        });
      }
      break;
    }
    case "v":
    default: {
      // Deep swooping parabolic valley: incoming plunge -> generous G1 curved trough -> redirecting exit ramp
      const dirInX = -Math.sin(halfOpenRad + bias * 0.45);
      const dirInY = -Math.cos(halfOpenRad + bias * 0.45);
      const dirOutX = Math.sin(halfOpenRad - bias * 0.45);
      const dirOutY = -Math.cos(halfOpenRad - bias * 0.45);

      const inLen = armLen * (1 - bias * 0.25);
      const outLen = armLen * (1 + bias * 0.25);
      const fillet = Math.min(inLen, outLen) * Math.min(0.95, curv * 1.06);

      const p0 = { x: dirInX * inLen, y: dirInY * inLen };
      const t1 = { x: dirInX * fillet, y: dirInY * fillet };
      const t2 = { x: dirOutX * fillet, y: dirOutY * fillet };
      const p2 = { x: dirOutX * outLen, y: dirOutY * outLen };

      const armSteps = 8;
      for (let i = 0; i < armSteps; i++) {
        const u = i / armSteps;
        localPts.push({
          x: p0.x + (t1.x - p0.x) * u,
          y: p0.y + (t1.y - p0.y) * u,
        });
      }

      const curveSteps = 32;
      for (let i = 0; i <= curveSteps; i++) {
        const u = i / curveSteps;
        const omt = 1 - u;
        localPts.push({
          x: omt * omt * t1.x + u * u * t2.x,
          y: omt * omt * t1.y + u * u * t2.y,
        });
      }

      for (let i = 1; i <= armSteps; i++) {
        const u = i / armSteps;
        localPts.push({
          x: t2.x + (p2.x - t2.x) * u,
          y: t2.y + (p2.y - t2.y) * u,
        });
      }
      break;
    }
  }

  // Compute local upward normal BEFORE flipped reversal so upper hardware face stays consistent
  const count = localPts.length;
  const localUpNormals: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const prev = localPts[Math.max(0, i - 1)];
    const next = localPts[Math.min(count - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Left-hand normal in screen coordinates (for dx > 0, dy = 0 => (0, -1) pointing UP)
    localUpNormals.push({ x: dy / len, y: -dx / len });
  }

  if (rail.flipped) {
    for (let i = 0; i < count; i++) {
      localPts[i] = { x: -localPts[i].x, y: localPts[i].y };
      localUpNormals[i] = { x: -localUpNormals[i].x, y: localUpNormals[i].y };
    }
  }

  const cosR = Math.cos(rail.rotation);
  const sinR = Math.sin(rail.rotation);
  const centerPoints = localPts.map((p) => {
    const rp = rotatePoint(p.x, p.y, cosR, sinR);
    return { x: rail.x + rp.x, y: rail.y + rp.y };
  });
  const upNormals = localUpNormals.map((n) => rotatePoint(n.x, n.y, cosR, sinR));

  const tangents: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const prev = centerPoints[Math.max(0, i - 1)];
    const next = centerPoints[Math.min(count - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    tangents.push({ x: dx / len, y: dy / len });
  }

  const cumLen: number[] = [0];
  for (let i = 1; i < count; i++) {
    cumLen.push(
      cumLen[i - 1] +
      Math.hypot(
        centerPoints[i].x - centerPoints[i - 1].x,
        centerPoints[i].y - centerPoints[i - 1].y
      )
    );
  }
  const totalLength = cumLen[count - 1];

  // Connecting support bridges at regular arc-length intervals along usable span
  const inset = Math.min(14, totalLength * 0.16);
  const usable = Math.max(10, totalLength - 2 * inset);
  const nIntervals = Math.max(1, Math.round(usable / bridgeSpacing));
  const bridges: BridgeStation[] = [];
  for (let i = 0; i <= nIntervals; i++) {
    const arc = inset + (usable * i) / nIntervals;
    bridges.push(sampleStationAtArcLength(centerPoints, upNormals, cumLen, arc));
  }

  // Two rear mounting standoffs matching brushed door-handle proportions
  const standoffs: BridgeStation[] = [
    sampleStationAtArcLength(centerPoints, upNormals, cumLen, totalLength * 0.22),
    sampleStationAtArcLength(centerPoints, upNormals, cumLen, totalLength * 0.78),
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const boundPad = supportHeight + 14;
  for (const p of centerPoints) {
    if (p.x - boundPad < minX) minX = p.x - boundPad;
    if (p.y - boundPad < minY) minY = p.y - boundPad;
    if (p.x + boundPad > maxX) maxX = p.x + boundPad;
    if (p.y + boundPad > maxY) maxY = p.y + boundPad;
  }

  const result: RailGeometry = {
    railId: rail.id,
    centerPoints,
    tangents,
    upNormals,
    rodRadius,
    railSpacing,
    bridgeSpacing,
    supportHeight,
    totalLength,
    bridges,
    standoffs,
    entryPoint: centerPoints[0],
    exitPoint: centerPoints[count - 1],
    entryTangent: tangents[0],
    exitTangent: tangents[count - 1],
    entryUpNormal: upNormals[0],
    exitUpNormal: upNormals[count - 1],
    bounds: { minX, minY, maxX, maxY },
  };
  if (railGeomCache.size >= RAIL_GEOM_CACHE_MAX) {
    const oldest = railGeomCache.keys().next().value;
    if (oldest !== undefined) railGeomCache.delete(oldest);
  }
  railGeomCache.set(cacheKey, result);
  railObjCache.set(rail, {
    variant: rail.variant,
    x: rail.x,
    y: rail.y,
    rotation: rail.rotation,
    armLength: rail.armLength,
    openingAngle: rail.openingAngle,
    curvature: rail.curvature,
    slopeBias: rail.slopeBias,
    railSpacing: rs,
    bridgeSpacing: bs,
    flipped: fl,
    geom: result,
  });
  return result;
}

/**
 * Fast zero-allocation distance query from a 2D point to a rail's centerline polyline.
 */
export function projectPointOntoRailDist(
  geom: RailGeometry,
  px: number,
  py: number
): number {
  const pts = geom.centerPoints;
  const last = pts.length - 1;
  let bestD2 = Infinity;
  let ax = pts[0].x;
  let ay = pts[0].y;
  for (let i = 0; i < last; i++) {
    const b = pts[i + 1];
    const bx = b.x;
    const by = b.y;
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    let u = 0;
    if (len2 > 1e-6) {
      u = ((px - ax) * abx + (py - ay) * aby) / len2;
      if (u < 0) u = 0;
      else if (u > 1) u = 1;
    }
    const dx = px - (ax + abx * u);
    const dy = py - (ay + aby * u);
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
    }
    ax = bx;
    ay = by;
  }
  return Math.sqrt(bestD2);
}

/**
 * Projects a marble center onto the shared 2D centerline polyline, smoothly
 * interpolating the upper-surface normal across curved transitions.
 */
export function projectPointOntoRail(
  geom: RailGeometry,
  px: number,
  py: number
): {
  t: number;
  dist: number;
  signedUpDist: number;
  closest: Vec2;
  tangent: Vec2;
  upNormal: Vec2;
} {
  const pts = geom.centerPoints;
  const last = pts.length - 1;
  let bestD2 = Infinity;
  let bestIdx = 0;
  let bestU = 0;
  let bestCx = pts[0].x;
  let bestCy = pts[0].y;
  let bestAbx = 0;
  let bestAby = 0;
  let bestLen2 = 0;

  let ax = pts[0].x;
  let ay = pts[0].y;
  for (let i = 0; i < last; i++) {
    const b = pts[i + 1];
    const bx = b.x;
    const by = b.y;
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    let u = 0;
    if (len2 > 1e-6) {
      u = ((px - ax) * abx + (py - ay) * aby) / len2;
      if (u < 0) u = 0;
      else if (u > 1) u = 1;
    }
    const cx = ax + abx * u;
    const cy = ay + aby * u;
    const dx = px - cx;
    const dy = py - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
      bestU = u;
      bestCx = cx;
      bestCy = cy;
      bestAbx = abx;
      bestAby = aby;
      bestLen2 = len2;
    }
    ax = bx;
    ay = by;
  }

  let tanX: number;
  let tanY: number;
  if (bestLen2 > 1e-6) {
    const invLen = 1 / Math.sqrt(bestLen2);
    tanX = bestAbx * invLen;
    tanY = bestAby * invLen;
  } else {
    const t0 = geom.tangents[bestIdx];
    tanX = t0.x;
    tanY = t0.y;
  }

  const na = geom.upNormals[bestIdx];
  const nb = geom.upNormals[bestIdx + 1];
  const nx = na.x + (nb.x - na.x) * bestU;
  const ny = na.y + (nb.y - na.y) * bestU;
  const nlen = Math.sqrt(nx * nx + ny * ny) || 1;
  const upX = nx / nlen;
  const upY = ny / nlen;

  const dist = Math.sqrt(bestD2);
  const signedUpDist = (px - bestCx) * upX + (py - bestCy) * upY;
  return {
    t: (bestIdx + bestU) / last,
    dist,
    signedUpDist,
    closest: { x: bestCx, y: bestCy },
    tangent: { x: tanX, y: tanY },
    upNormal: { x: upX, y: upY },
  };
}

/**
 * Evaluates world position, tangent, and upward normal at normalized parameter t in [0, 1].
 */
export function sampleRailPose(
  geom: RailGeometry,
  t: number
): { point: Vec2; tangent: Vec2; upNormal: Vec2 } {
  const pts = geom.centerPoints;
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (pts.length - 1);
  const idx = Math.min(pts.length - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const a = pts[idx];
  const b = pts[idx + 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const na = geom.upNormals[idx];
  const nb = geom.upNormals[idx + 1];
  const nx = na.x + (nb.x - na.x) * frac;
  const ny = na.y + (nb.y - na.y) * frac;
  const nlen = Math.hypot(nx, ny) || 1;

  return {
    point: {
      x: a.x + dx * frac,
      y: a.y + dy * frac,
    },
    tangent: { x: dx / len, y: dy / len },
    upNormal: { x: nx / nlen, y: ny / nlen },
  };
}

export function sampleRailCenter(geom: RailGeometry, t: number): Vec2 {
  return sampleRailPose(geom, t).point;
}

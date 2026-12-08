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

function railGeometryKey(rail: TransferRailPiece): string {
  return `${rail.id}|${rail.variant}|${rail.x}|${rail.y}|${rail.rotation}|${rail.armLength}|${rail.openingAngle}|${rail.curvature}|${rail.slopeBias}|${rail.railSpacing ?? 12.8}|${rail.bridgeSpacing ?? 22}|${rail.flipped ? 1 : 0}`;
}

/**
 * Builds the shared 2D centerline curve, upper support normals, connecting bridge
 * stations, and standoffs for the Curved Dual-Support Rail.
 */
export function buildRailGeometry(rail: TransferRailPiece): RailGeometry {
  const cacheKey = railGeometryKey(rail);
  const cached = railGeomCache.get(cacheKey);
  if (cached) return cached;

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
      const steps = 20;
      const startX = -armLen;
      const startY = -bias * armLen * 0.3;
      const endX = armLen;
      const endY = bias * armLen * 0.3;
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
      // Gravity-powered deep downward roller-coaster trough (∪ in +Y-down screen coordinates):
      // steep high catch entry -> deep downward belly -> smooth sweeping upward-to-horizontal launch lip
      const steps = 56;
      const halfSpan = armLen * 0.76;
      const depth = armLen * (0.5 + curv * 0.48);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -halfSpan + 2 * halfSpan * u;
        const drop = (u - 0.5) * depth * (0.74 + bias * 0.5);
        const belly = Math.sin(Math.PI * Math.pow(u, 0.8)) * depth * (0.64 + curv * 0.28);
        localPts.push({
          x,
          y: drop + belly - depth * 0.26,
        });
      }
      break;
    }
    case "s":
    case "custom": {
      // Swooping roller-coaster wave: steep plunge into deep downward valley -> smooth crest -> sweeping exit
      const steps = 56;
      const halfSpan = armLen * 0.78;
      const dropSpan = armLen * (0.62 + curv * 0.28);
      const bellyAmp = armLen * (0.34 + curv * 0.32);
      const waveAmp = armLen * (0.11 + curv * 0.14);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -halfSpan + 2 * halfSpan * u;
        const drop = (u - 0.5) * dropSpan * (1 + bias * 0.5);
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
      // Long gentle decelerating Glide Chute (Máng lướt êm):
      // rounded tangential catch lip -> extended low-slope horizontal glide run -> soft downward exit lip
      const steps = 64;
      const halfSpan = armLen * 1.18;
      const dropSpan = armLen * (0.44 + curv * 0.22);
      const troughAmp = armLen * (0.24 + curv * 0.22);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = -halfSpan + 2 * halfSpan * u;
        // Ease-out drop concentrates descent near the entry catch, flattening into a calm mid-run glide
        const easedDrop = (1 - Math.pow(1 - u, 1.55) - 0.5) * dropSpan * (1 + bias * 0.45);
        const cradleBelly = Math.sin(Math.PI * Math.pow(u, 0.72)) * troughAmp;
        const exitLip = Math.pow(Math.max(0, u - 0.72) / 0.28, 2) * armLen * 0.10;
        localPts.push({
          x,
          y: easedDrop + cradleBelly + exitLip - troughAmp * 0.36,
        });
      }
      break;
    }
    case "double_s": {
      // Extended Twin-Wave Serpentine Ribbon (Sóng đôi):
      // two smooth harmonic wave valleys cascading gently across wide musical rests
      const steps = 72;
      const halfSpan = armLen * 1.14;
      const dropSpan = armLen * (0.62 + curv * 0.24);
      const bellyAmp = armLen * (0.20 + curv * 0.18);
      const twinWaveAmp = armLen * (0.14 + curv * 0.14);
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
      // Deep Wrap-Around Decelerating Scoop (Vòng ôm giảm tốc):
      // steep tangential catch -> deep wide energy-absorbing basin -> long gentle decelerating rise -> calm release lip
      const steps = 68;
      const halfSpan = armLen * 0.88;
      const depth = armLen * (0.56 + curv * 0.44);
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        // Subtle inward curl near entry and graceful horizontal sweep toward exit
        const xBase = -halfSpan + 2 * halfSpan * u;
        const xCurl = -Math.sin(Math.PI * u) * armLen * 0.10 * curv;
        const drop = (u - 0.5) * depth * (0.52 + bias * 0.45);
        // Asymmetric deep basin biased toward first half so marble climbs gently in second half to bleed speed
        const deepBasin = Math.sin(Math.PI * Math.pow(u, 0.66)) * depth * (0.72 + curv * 0.24);
        const releaseCurl = Math.pow(Math.max(0, u - 0.76) / 0.24, 2) * depth * 0.14;
        localPts.push({
          x: xBase + xCurl,
          y: drop + deepBasin + releaseCurl - depth * 0.30,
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
  if (railGeomCache.size > 512) {
    railGeomCache.clear();
  }
  railGeomCache.set(cacheKey, result);
  return result;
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
  const n = pts.length;
  let bestD2 = Infinity;
  let bestT = 0;
  let bestPt = pts[0];
  let bestTan = geom.tangents[0];
  let bestUp = geom.upNormals[0];

  for (let i = 0; i < n - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const len2 = abx * abx + aby * aby;
    const u =
      len2 > 1e-6
        ? Math.max(0, Math.min(1, ((px - a.x) * abx + (py - a.y) * aby) / len2))
        : 0;
    const cx = a.x + abx * u;
    const cy = a.y + aby * u;
    const d2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestT = (i + u) / (n - 1);
      bestPt = { x: cx, y: cy };
      bestTan =
        len2 > 1e-6
          ? { x: abx / Math.sqrt(len2), y: aby / Math.sqrt(len2) }
          : geom.tangents[i];
      const na = geom.upNormals[i];
      const nb = geom.upNormals[i + 1];
      const nx = na.x + (nb.x - na.x) * u;
      const ny = na.y + (nb.y - na.y) * u;
      const nlen = Math.hypot(nx, ny) || 1;
      bestUp = { x: nx / nlen, y: ny / nlen };
    }
  }

  const dist = Math.sqrt(bestD2);
  const signedUpDist = (px - bestPt.x) * bestUp.x + (py - bestPt.y) * bestUp.y;
  return {
    t: bestT,
    dist,
    signedUpDist,
    closest: bestPt,
    tangent: bestTan,
    upNormal: bestUp,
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

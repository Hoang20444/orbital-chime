import * as THREE from "three";
import { BAR_STYLE_SPECS, type BarStyleId } from "../theme/instrumentStyles.ts";

/**
 * Computes graceful vertical arch amplitude tailored to each smooth bar style.
 */
export function computeSmoothBarArchAmp(halfLen: number, style: BarStyleId): number {
  const ratio = BAR_STYLE_SPECS[style]?.archRatio ?? 0.1;
  return Math.min(13.5, Math.max(3.2, halfLen * ratio));
}

export function computeSmoothBarArchY(u: number, halfLen: number, style: BarStyleId): number {
  const amp = computeSmoothBarArchAmp(halfLen, style);
  return amp * (u * u - 0.3);
}

export function computeSmoothBarArchSlope(u: number, halfLen: number, style: BarStyleId): number {
  const amp = computeSmoothBarArchAmp(halfLen, style);
  return Math.atan2(2 * amp * u, Math.max(14, halfLen));
}

/**
 * Signed power helper for silky superellipse cross-sections (zero sharp boxy corners).
 */
function spow(v: number, exp: number): number {
  return Math.sign(v) * Math.pow(Math.abs(v), exp);
}

/**
 * Builds a silky-smooth, seamlessly rounded procedural 3D music bar mesh
 * tailored to each BarStyleId — using 32 longitudinal stations x 24 smooth
 * circumferential superellipse/teardrop points, smooth interpolated normals,
 * clean UVs for PBR texture mapping, and smoothly dome-capped rounded tips
 * (zero blocky boxes, zero sharp jagged facets or protruding edges).
 */
export function buildSmoothBarGeometry(
  halfLen: number,
  halfThick: number,
  depth: number,
  style: BarStyleId
): THREE.BufferGeometry {
  const hl = Math.max(14, halfLen);
  const ht = Math.max(4.6, halfThick * 1.15);
  const hz = Math.max(7.6, depth * 0.56);

  const lengthSegs = 32;
  const radialSegs = 24;

  // Cross-section superellipse exponent: 1.0 = pure organic ellipse/pill,
  // 0.72 = soft rounded pillowed rectangle (concert marimba / porcelain),
  // 0.85 = sleek aerodynamic foil (brushed brass)
  const superExp =
    style === "artisan_marimba"
      ? 0.68
      : style === "celadon_porcelain"
        ? 0.84
        : style === "sculpted_brass"
          ? 0.9
          : style === "kintsugi_stone"
            ? 0.94
            : 0.96; // murano_crystal & aurora_ribbon: silky organic oval

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringStride = radialSegs + 1;

  // Build smooth loft stations from u = -1 to +1, with soft domed rounding right at the tips
  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    // Slight cosine clustering near both ends makes rounded end shoulders extra smooth
    const uLinear = t * 2 - 1;
    const u = Math.sign(uLinear) * (0.72 * Math.abs(uLinear) + 0.28 * Math.pow(Math.abs(uLinear), 0.75));
    const absU = Math.abs(u);

    const x = u * hl;
    const cy = computeSmoothBarArchY(u, hl, style);
    const slope = computeSmoothBarArchSlope(u, hl, style);
    const nx = -Math.sin(slope);
    const ny = Math.cos(slope);

    // Smooth tip rounding envelope (hemispherical taper in the last 8% so ends never look abruptly cut)
    const tipZone = Math.max(0, (absU - 0.9) / 0.1);
    const tipRound = tipZone > 0 ? Math.sqrt(Math.max(0.06, 1 - tipZone * tipZone * 0.94)) : 1.0;

    // Style-specific organic silhouette contour along the bar length
    let yScale = 1.0;
    let zScale = 1.0;
    let bottomScoop = 0;

    if (style === "artisan_marimba") {
      // Classic concert marimba: flat-crowned striking deck, smoothly carved underside acoustic arch
      yScale = 1.05 - 0.18 * (1 - u * u);
      zScale = 1.08 + 0.08 * (1 - u * u);
      bottomScoop = 0.28 * (1 - u * u) * ht;
    } else if (style === "murano_crystal") {
      // Graceful hand-blown swell in the waist tapering delicately into turned gold ferrules
      yScale = 1.12 - 0.22 * u * u;
      zScale = 1.06 - 0.18 * u * u;
    } else if (style === "celadon_porcelain") {
      // Soft pillowed ceramic boat silhouette
      yScale = 1.16 - 0.2 * u * u;
      zScale = 1.12 - 0.16 * u * u;
    } else if (style === "sculpted_brass") {
      // Sleek tapered aerodynamic resonator blade
      yScale = 0.86 + 0.12 * (1 - u * u);
      zScale = 1.18 - 0.14 * u * u;
    } else if (style === "kintsugi_stone") {
      // Natural water-worn river pebble gentle organic swell
      const organicWave = 1 + 0.045 * Math.sin(u * Math.PI * 3.0);
      yScale = (1.14 - 0.18 * u * u) * organicWave;
      zScale = (1.1 - 0.12 * u * u) * organicWave;
    } else {
      // aurora_ribbon: silky, slender pillowed crescent ribbon
      yScale = 0.88 - 0.14 * u * u;
      zScale = 1.04 - 0.12 * u * u;
    }

    const ry = ht * yScale * tipRound;
    const rz = hz * zScale * tipRound;

    for (let j = 0; j <= radialSegs; j++) {
      const vFrac = j / radialSegs;
      const theta = vFrac * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let py = spow(sinT, superExp) * ry;
      const pz = spow(cosT, superExp) * rz;

      // Smooth underside resonance carving for Artisan Marimba
      if (bottomScoop > 0 && sinT < 0) {
        py += bottomScoop * Math.abs(sinT);
      }

      // Gently flatter top striking crown on marimba/brass so the bouncing ball lands naturally
      if (sinT > 0 && (style === "artisan_marimba" || style === "sculpted_brass")) {
        py *= 0.94;
      }

      positions.push(x + nx * py, cy + ny * py, pz);
      uvs.push(t * Math.max(1.2, hl / 52), vFrac);
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, c, a, c, d);
    }
  }

  // Smooth end poles sealing the rounded tips cleanly
  const leftPoleIdx = positions.length / 3;
  positions.push(-hl - 1.2, computeSmoothBarArchY(-1, hl, style), 0);
  uvs.push(0, 0.5);

  const rightPoleIdx = positions.length / 3;
  positions.push(hl + 1.2, computeSmoothBarArchY(1, hl, style), 0);
  uvs.push(1, 0.5);

  const lastRingStart = lengthSegs * ringStride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(leftPoleIdx, j + 1, j);
    indices.push(rightPoleIdx, lastRingStart + j, lastRingStart + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved inner luminous acoustic filament following the exact bar arch.
 */
export function buildSmoothCurvedCoreGeometry(
  halfLen: number,
  style: BarStyleId
): THREE.BufferGeometry {
  const hl = Math.max(10, halfLen * 0.8);
  const pts: THREE.Vector3[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const u = (i / steps) * 2 - 1;
    pts.push(new THREE.Vector3(u * hl, computeSmoothBarArchY(u * 0.8, halfLen, style), 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 24, 2.0, 12, false);
}

/**
 * Smooth lathe-turned ferrule collar (unit height along Y, unit radius) with
 * softly crowned chamfered shoulders — hugs the bar taper seamlessly without
 * hard boxy cylinder edges.
 */
export function buildTurnedFerruleGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.84, -0.52),
    new THREE.Vector2(0.96, -0.44),
    new THREE.Vector2(1.04, -0.26),
    new THREE.Vector2(1.06, 0.0),
    new THREE.Vector2(1.04, 0.26),
    new THREE.Vector2(0.96, 0.44),
    new THREE.Vector2(0.84, 0.52),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth lathe-turned cabochon end-cap jewel sitting flush inside the ferrule
 * (replaces sharp protruding octahedrons).
 */
export function buildSmoothCabochonGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    const r = Math.sin(a) * 3.4;
    const y = -Math.cos(a) * 2.5;
    pts.push(new THREE.Vector2(Math.max(0.02, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth hand-blown glass dewdrop / teardrop charm (`LatheGeometry`, 28 radial segs)
 * that hangs gracefully beneath Murano Glass & Frosted Opal chimes.
 */
export function buildSmoothDewdropGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.02, 7.2),
    new THREE.Vector2(0.95, 5.4),
    new THREE.Vector2(2.05, 2.6),
    new THREE.Vector2(3.35, -0.8),
    new THREE.Vector2(3.85, -3.4),
    new THREE.Vector2(3.45, -5.6),
    new THREE.Vector2(2.25, -7.2),
    new THREE.Vector2(0.95, -8.1),
    new THREE.Vector2(0.02, -8.4),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted acoustic bumper cushion dome (`LatheGeometry`, unit radius)
 * replacing sharp cylinder/sphere intersections.
 */
export function buildSmoothBumperDomeGeometry(radius: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.94, 0),
    new THREE.Vector2(radius * 0.92, 2.2),
    new THREE.Vector2(radius * 0.8, 5.6),
    new THREE.Vector2(radius * 0.56, 8.6),
    new THREE.Vector2(radius * 0.28, 10.4),
    new THREE.Vector2(0.02, 11.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth contoured outer bumper bezel housing (`LatheGeometry`, unit radius).
 */
export function buildSmoothBumperHousingGeometry(radius: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.88, -6.2),
    new THREE.Vector2(radius * 1.04, -5.2),
    new THREE.Vector2(radius * 1.08, -1.8),
    new THREE.Vector2(radius * 1.08, 1.8),
    new THREE.Vector2(radius * 1.02, 4.4),
    new THREE.Vector2(radius * 0.86, 5.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth organic biconvex optical lens / pebble prism for splitters
 * (replaces raw blocky low-poly octahedron).
 */
export function buildSmoothPrismLensGeometry(radius: number): THREE.LatheGeometry {
  const r = Math.max(6, radius);
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = (t - 0.5) * Math.PI;
    // Softly pinched biconvex drop lens profile
    const rad = Math.pow(Math.max(0.001, Math.cos(ang)), 0.72) * r * 1.08;
    const y = Math.sin(ang) * r * 0.78;
    pts.push(new THREE.Vector2(Math.max(0.03, rad), y));
  }
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

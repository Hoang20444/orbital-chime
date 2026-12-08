import * as THREE from "three";
import type { BarStyleId } from "../theme/instrumentStyles.ts";

/**
 * All music bars are strictly straight (zero vertical curvature/arch) across
 * every craft style, guaranteeing exact visual-to-physics alignment along the
 * linear striking surface and a crisp, refined silhouette.
 */
export function computeSmoothBarArchAmp(_halfLen: number, _style: BarStyleId): number {
  return 0;
}

export function computeSmoothBarArchY(_u: number, _halfLen: number, _style: BarStyleId): number {
  return 0;
}

export function computeSmoothBarArchSlope(_u: number, _halfLen: number, _style: BarStyleId): number {
  return 0;
}

/**
 * Signed power helper for sleek superellipse / precision-chamfered cross-sections.
 */
function spow(v: number, exp: number): number {
  return Math.sign(v) * Math.pow(Math.abs(v), exp);
}

/**
 * Builds a strictly straight, sleek, slender, smoothly beveled 3D music bar mesh
 * tailored to each BarStyleId — zero arch/curvature, refined slim cross-section,
 * clean continuous chamfer highlights along the arrises, smooth UVs for PBR maps,
 * and subtly rounded end shoulders (zero boxy sharp edges or bloated profiles).
 */
export function buildSmoothBarGeometry(
  halfLen: number,
  halfThick: number,
  depth: number,
  style: BarStyleId
): THREE.BufferGeometry {
  const hl = Math.max(14, halfLen);
  // Sleek, slender proportions across all styles
  const ht = Math.max(3.1, halfThick * 0.72);
  const hz = Math.max(5.2, depth * 0.41);

  const lengthSegs = 28;
  const radialSegs = 24;

  // Precision-chamfered superellipse exponent: catches crisp continuous bevel highlights
  // without looking like a sharp box or a puffy sausage
  const superExp =
    style === "artisan_marimba"
      ? 0.56
      : style === "sculpted_brass"
        ? 0.62
        : style === "celadon_porcelain"
          ? 0.72
          : style === "kintsugi_stone"
            ? 0.76
            : style === "aurora_ribbon"
              ? 0.84
              : 0.66; // murano_crystal: sleek precision-beveled crystal bar

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringStride = radialSegs + 1;

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    // Cosine-weighted station density near both tips for silky micro-beveled ends
    const uLinear = t * 2 - 1;
    const u =
      Math.sign(uLinear) *
      (0.76 * Math.abs(uLinear) + 0.24 * Math.pow(Math.abs(uLinear), 0.78));
    const absU = Math.abs(u);
    const x = u * hl;

    // Subtle machined bevel rounding in the outer 7% of the bar length (keeps bar completely straight!)
    const tipZone = Math.max(0, (absU - 0.93) / 0.07);
    const tipRound =
      tipZone > 0 ? Math.sqrt(Math.max(0.14, 1 - tipZone * tipZone * 0.86)) : 1.0;

    // Subtle slender style refinements along a 100% straight horizontal spine
    let yScale = 1.0;
    let zScale = 1.0;

    if (style === "artisan_marimba") {
      yScale = 1.04;
      zScale = 1.06;
    } else if (style === "sculpted_brass") {
      // Ultra-sleek resonant metal blade
      yScale = 0.82;
      zScale = 1.04;
    } else if (style === "aurora_ribbon") {
      // Delicate slender frosted quartz ribbon
      yScale = 0.84;
      zScale = 0.96;
    } else if (style === "celadon_porcelain") {
      yScale = 0.98;
      zScale = 1.02;
    } else if (style === "kintsugi_stone") {
      yScale = 1.02;
      zScale = 1.0;
    } else {
      // murano_crystal: crisp slender crystal percussion bar
      yScale = 0.94;
      zScale = 0.98;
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

      // Keep top striking surface cleanly flat & aligned with the straight physics segment
      if (sinT > 0 && (style === "artisan_marimba" || style === "sculpted_brass")) {
        py *= 0.94;
      }

      positions.push(x, py, pz);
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

  // Smooth flat-domed end caps sealing both ends cleanly
  const leftPoleIdx = positions.length / 3;
  positions.push(-hl - 0.65, 0, 0);
  uvs.push(0, 0.5);

  const rightPoleIdx = positions.length / 3;
  positions.push(hl + 0.65, 0, 0);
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
 * Strictly straight slender inner luminous acoustic filament centered inside the bar.
 */
export function buildSmoothCurvedCoreGeometry(
  halfLen: number,
  _style: BarStyleId
): THREE.BufferGeometry {
  const len = Math.max(16, halfLen * 1.68);
  const geo = new THREE.CylinderGeometry(1.15, 1.15, len, 12, 1, false);
  geo.rotateZ(Math.PI * 0.5);
  return geo;
}

/**
 * Compact, sleek lathe-turned ferrule collar (unit height along Y, unit radius)
 * tailored to hug slender straight music bars without bulky protrusion.
 */
export function buildTurnedFerruleGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.86, -0.5),
    new THREE.Vector2(0.96, -0.42),
    new THREE.Vector2(1.03, -0.22),
    new THREE.Vector2(1.04, 0.0),
    new THREE.Vector2(1.03, 0.22),
    new THREE.Vector2(0.96, 0.42),
    new THREE.Vector2(0.86, 0.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Compact flush cabochon end-cap jewel sitting seamlessly at the tip of slender bars.
 */
export function buildSmoothCabochonGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI;
    const r = Math.sin(a) * 2.4;
    const y = -Math.cos(a) * 1.7;
    pts.push(new THREE.Vector2(Math.max(0.02, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Petite hand-blown glass dewdrop charm proportioned cleanly for slender straight bars.
 */
export function buildSmoothDewdropGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.02, 5.4),
    new THREE.Vector2(0.72, 4.0),
    new THREE.Vector2(1.55, 1.8),
    new THREE.Vector2(2.45, -0.7),
    new THREE.Vector2(2.8, -2.6),
    new THREE.Vector2(2.48, -4.2),
    new THREE.Vector2(1.6, -5.4),
    new THREE.Vector2(0.68, -6.1),
    new THREE.Vector2(0.02, -6.3),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth sculpted acoustic bumper cushion dome (`LatheGeometry`, unit radius).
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
 * Smooth organic biconvex optical lens / pebble prism for splitters.
 */
export function buildSmoothPrismLensGeometry(radius: number): THREE.LatheGeometry {
  const r = Math.max(6, radius);
  const pts: THREE.Vector2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = (t - 0.5) * Math.PI;
    const rad = Math.pow(Math.max(0.001, Math.cos(ang)), 0.72) * r * 1.08;
    const y = Math.sin(ang) * r * 0.78;
    pts.push(new THREE.Vector2(Math.max(0.03, rad), y));
  }
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stepped CNC-turned wall escutcheon rosette (unit radius, oriented along Y;
 * rotateX(PI/2) to mount flush on BACKWALL_Z). Replaces plain flat wall dots
 * with a realistic beveled instrument mounting plate + collar boss.
 */
export function buildMachinedWallEscutcheonGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(1.18, 0.0),
    new THREE.Vector2(1.18, 0.24),
    new THREE.Vector2(1.04, 0.44),
    new THREE.Vector2(0.84, 0.48),
    new THREE.Vector2(0.76, 0.78),
    new THREE.Vector2(0.62, 0.96),
    new THREE.Vector2(0.02, 1.0),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contoured neoprene/rubber acoustic isolation grommet seated under each bar's
 * nodal suspension point (unit radius ~2.2, height ~1.5).
 */
export function buildAcousticGrommetGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(1.25, -0.78),
    new THREE.Vector2(2.3, -0.68),
    new THREE.Vector2(2.42, -0.25),
    new THREE.Vector2(1.96, 0.0),
    new THREE.Vector2(2.36, 0.34),
    new THREE.Vector2(2.12, 0.74),
    new THREE.Vector2(1.2, 0.8),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Precision turned acoustic nodal cap fastener with beveled washer shoulder
 * and subtle domed crown sitting cleanly on the top bar striking surface.
 */
export function buildMachinedFastenerCapGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(2.45, 0.0),
    new THREE.Vector2(2.45, 0.22),
    new THREE.Vector2(2.15, 0.36),
    new THREE.Vector2(1.88, 0.38),
    new THREE.Vector2(1.76, 0.68),
    new THREE.Vector2(1.24, 0.88),
    new THREE.Vector2(0.54, 0.96),
    new THREE.Vector2(0.02, 0.98),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Precision lathe-turned brass aperture nozzle for marble Emitters:
 * stepped outer bezel, chamfered intake lip, and deeply recessed dark bore.
 */
export function buildEmitterNozzleGeometry(radius = 15.2): THREE.LatheGeometry {
  const r = Math.max(10, radius);
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(r * 0.86, -6.5),
    new THREE.Vector2(r * 1.04, -5.8),
    new THREE.Vector2(r * 1.1, -2.0),
    new THREE.Vector2(r * 1.1, 2.2),
    new THREE.Vector2(r * 1.02, 4.8),
    new THREE.Vector2(r * 0.88, 5.6),
    new THREE.Vector2(r * 0.76, 5.1),
    new THREE.Vector2(r * 0.7, 2.2),
    new THREE.Vector2(r * 0.68, -2.5),
    new THREE.Vector2(0.05, -2.8),
  ];
  const geo = new THREE.LatheGeometry(pts, 40);
  geo.rotateX(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sharp jewel-cut 8-sided optical diamond/octahedron prism for Splitters
 * with beveled girdle & flat crisp optical facets so studio light flashes cleanly.
 */
export function buildFacetedPrismGeometry(radius: number): THREE.BufferGeometry {
  const r = Math.max(7, radius);
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.02, -r * 0.94),
    new THREE.Vector2(r * 0.58, -r * 0.52),
    new THREE.Vector2(r * 1.04, -r * 0.1),
    new THREE.Vector2(r * 1.04, r * 0.1),
    new THREE.Vector2(r * 0.58, r * 0.52),
    new THREE.Vector2(0.02, r * 0.94),
  ];
  const indexed = new THREE.LatheGeometry(pts, 8);
  const nonIndexed = indexed.toNonIndexed();
  indexed.dispose();
  nonIndexed.computeVertexNormals();
  return nonIndexed;
}


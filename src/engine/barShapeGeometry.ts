import * as THREE from "three";
import type { BarShapeId, BarStyleId } from "../theme/instrumentStyles.ts";
import type { BarPiece } from "./types.ts";

export type AcousticInstrumentKind =
  | "piano_key"
  | "rosewood_marimba"
  | "rainbow_xylophone"
  | "silver_vibraphone"
  | "boomwhacker_tube"
  | "hammered_cymbal";

/**
 * Picks the real-world 3D sculpted instrument shape for a bar based on its
 * musical voice, track channel, and acoustic material — creating instant
 * visual-auditory clarity (e.g., Piano vs Marimba / Xylophone / Vibraphone /
 * Boomwhacker Tube / Hammered Cymbal).
 */
export function pickAcousticInstrumentKind(
  bar: Pick<BarPiece, "material" | "instrumentOverride" | "drumOverride" | "trackChannel" | "id">
): AcousticInstrumentKind {
  if (bar.drumOverride || bar.trackChannel === "perc" || bar.trackChannel === "drums") {
    return "hammered_cymbal";
  }
  const voice = (bar.instrumentOverride ?? "").toLowerCase();
  const ch = (bar.trackChannel ?? "").toLowerCase();

  if (voice) {
    if (voice.includes("marimba") || voice.includes("kalimba") || voice.includes("wood")) {
      return "rosewood_marimba";
    }
    if (
      voice.includes("xylo") ||
      voice.includes("glock") ||
      voice.includes("celesta") ||
      voice.includes("music_box") ||
      voice.includes("toy")
    ) {
      return "rainbow_xylophone";
    }
    if (
      voice.includes("vibra") ||
      voice.includes("crystal") ||
      voice.includes("bell") ||
      voice.includes("chime") ||
      voice.includes("glass") ||
      voice.includes("pad") ||
      voice.includes("synth")
    ) {
      return "silver_vibraphone";
    }
    if (voice.includes("steel") || voice.includes("brass") || voice.includes("horn") || voice.includes("trumpet")) {
      return "hammered_cymbal";
    }
    if (voice.includes("boom") || voice.includes("sub") || voice.includes("bass")) {
      return ch === "bass" && bar.material === "marimba" ? "rosewood_marimba" : "boomwhacker_tube";
    }
    if (
      voice.includes("piano") ||
      voice.includes("harp") ||
      voice.includes("guitar") ||
      voice.includes("string") ||
      voice.includes("violin") ||
      voice.includes("cello") ||
      voice.includes("flute")
    ) {
      // Give bass/accompaniment lanes rich rosewood contrast against ivory melody keys (like Piano & Marimba duet!)
      if (ch === "bass" || ch === "harmony") return "rosewood_marimba";
      return "piano_key";
    }
  }

  if (ch === "bass") {
    return bar.material === "bass" ? "boomwhacker_tube" : "rosewood_marimba";
  }
  if (ch === "harmony" || ch === "chords") {
    return bar.material === "brass" ? "silver_vibraphone" : "rainbow_xylophone";
  }
  if (ch === "melody" || ch === "lead") {
    if (bar.material === "brass") return "silver_vibraphone";
    if (bar.material === "ceramic") return "rainbow_xylophone";
    return "piano_key";
  }

  // Sandbox / Create mode direct material mapping
  switch (bar.material) {
    case "marimba":
      return "rosewood_marimba";
    case "brass":
      return "hammered_cymbal";
    case "ceramic":
      return "piano_key";
    case "bass":
      return "boomwhacker_tube";
    default:
      return "piano_key";
  }
}

/* ------------------------------------------------------------------ */
/*  Per-Bar Elastic Spring Recoil Kinematics                          */
/* ------------------------------------------------------------------ */

export interface BarRecoilSpring {
  dispY: number;
  velY: number;
  tiltZ: number;
  tiltVelZ: number;
  pitchX: number;
  pitchVelX: number;
}

export function createBarRecoilSpring(): BarRecoilSpring {
  return {
    dispY: 0,
    velY: 0,
    tiltZ: 0,
    tiltVelZ: 0,
    pitchX: 0,
    pitchVelX: 0,
  };
}

/**
 * Applies a physical collision impulse to a bar's visual spring recoil state.
 * Keeps the physics engine untouched while delivering tactile shelf/key dip,
 * hit-offset cantilever tilt, and subtle forward key-press hinge motion.
 */
export function impulseBarRecoil(
  spring: BarRecoilSpring,
  intensity: number,
  normalizedHitX: number,
  shape: BarShapeId,
  reducedMotion: boolean
): void {
  const amp = Math.max(0.35, Math.min(1.35, intensity)) * (reducedMotion ? 0.28 : 1.0);
  const clampedX = Math.max(-1, Math.min(1, normalizedHitX));

  const dipGain =
    shape === "piano_key"
      ? 1.25
      : shape === "wall_shelf"
        ? 1.08
        : shape === "resonator_xylo"
          ? 1.15
          : shape === "neon_plinth"
            ? 0.92
            : 1.0;

  const pitchGain =
    shape === "piano_key"
      ? 0.085
      : shape === "wall_shelf"
        ? 0.072
        : shape === "crystal_prism"
          ? 0.055
          : 0.052;

  // Negative Y in Three.js stage coordinates dips downward cleanly
  spring.velY = Math.max(-180, spring.velY - 92 * amp * dipGain);
  // Hitting left (-1) tilts left side down (+Z rotation); hitting right (+1) tilts right side down (-Z rotation)
  spring.tiltVelZ = THREE.MathUtils.clamp(
    spring.tiltVelZ - clampedX * 1.15 * amp,
    -2.2,
    2.2
  );
  // Forward cantilever hinge dip (+X rotation tips the protruding front lip downward around the wall socket)
  spring.pitchVelX = THREE.MathUtils.clamp(
    spring.pitchVelX + pitchGain * 11.5 * amp,
    -2.0,
    2.0
  );
}

/**
 * Frame-rate independent damped spring solver (substepped for stability).
 */
export function stepBarRecoilSpring(spring: BarRecoilSpring, dt: number): void {
  const clampedDt = Math.min(0.05, Math.max(0, dt));
  if (clampedDt <= 0) return;

  const steps = clampedDt > 0.018 ? 2 : 1;
  const h = clampedDt / steps;

  const kY = 235;
  const cY = 17.5;
  const kRot = 210;
  const cRot = 16.5;

  for (let i = 0; i < steps; i++) {
    const aY = -kY * spring.dispY - cY * spring.velY;
    spring.velY += aY * h;
    spring.dispY += spring.velY * h;

    const aZ = -kRot * spring.tiltZ - cRot * spring.tiltVelZ;
    spring.tiltVelZ += aZ * h;
    spring.tiltZ += spring.tiltVelZ * h;

    const aX = -kRot * spring.pitchX - cRot * spring.pitchVelX;
    spring.pitchVelX += aX * h;
    spring.pitchX += spring.pitchVelX * h;
  }

  // Clamp subtle safety envelopes
  spring.dispY = THREE.MathUtils.clamp(spring.dispY, -11, 6);
  spring.tiltZ = THREE.MathUtils.clamp(spring.tiltZ, -0.14, 0.14);
  spring.pitchX = THREE.MathUtils.clamp(spring.pitchX, -0.12, 0.24);

  // Snap microscopic residue cleanly to zero
  if (Math.abs(spring.dispY) < 0.004 && Math.abs(spring.velY) < 0.02) {
    spring.dispY = 0;
    spring.velY = 0;
  }
  if (Math.abs(spring.tiltZ) < 0.0004 && Math.abs(spring.tiltVelZ) < 0.002) {
    spring.tiltZ = 0;
    spring.tiltVelZ = 0;
  }
  if (Math.abs(spring.pitchX) < 0.0004 && Math.abs(spring.pitchVelX) < 0.002) {
    spring.pitchX = 0;
    spring.pitchVelX = 0;
  }
}

/* ------------------------------------------------------------------ */
/*  Swapped Cantilever Shelf Dimensions (Long along +Z, Narrow in X)  */
/* ------------------------------------------------------------------ */

export interface BarShapeDimensions {
  /** Half-width along the bounce axis (local X) */
  halfX: number;
  /** Full width along local X */
  widthX: number;
  /** Top striking plane Y */
  topY: number;
  /** Bottom underside plane Y */
  bottomY: number;
  /** Protruding front tip along +Z (pointing toward the screen) */
  frontZ: number;
  /** Rear edge along -Z (closest to the back wall) */
  backZ: number;
  /** Total cantilevered shelf length along Z (frontZ - backZ) */
  lengthZ: number;
}

/**
 * Computes the swapped cantilevered shelf envelope for each BarShapeId.
 * Musical keys swap length ↔ width so the LONG axis protrudes boldly outward
 * from the back wall toward the viewer (+Z) while the bounce face stays
 * compact and proportional to the ball along X (matching wall-mounted TikTok
 * acoustic shelves/keys). Longer musical bars extend farther forward along +Z.
 */
export function getBarShapeDimensions(
  halfThick: number,
  _depth: number,
  shape: BarShapeId,
  halfLen = 60,
  isStructuralWall = false,
  isStudioBlock = false,
  duetHalfDepth = false
): BarShapeDimensions {
  const ht = Math.max(1.65, Math.min(2.35, halfThick * 0.34));
  const clampedHalfLen = Math.max(18, halfLen);

  // Preserve full structural blocking span only for silent barriers / tall fixed dividers
  if (isStructuralWall) {
    const backZ = -24;
    const frontZ = 28;
    const topY = ht * 0.95;
    const bottomY = -ht * 0.95;
    return {
      halfX: clampedHalfLen,
      widthX: clampedHalfLen * 2,
      topY,
      bottomY,
      frontZ,
      backZ,
      lengthZ: frontZ - backZ,
    };
  }

  // Cycles-style chunky rectangular studio musical block facing viewer on long twin chrome pins
  if (isStudioBlock) {
    const halfX = THREE.MathUtils.clamp(clampedHalfLen * 0.88, 22, 34);
    const backZ = -10;
    const frontZ = 14;
    return {
      halfX,
      widthX: halfX * 2,
      topY: 7.4,
      bottomY: -7.4,
      frontZ,
      backZ,
      lengthZ: frontZ - backZ,
    };
  }

  // Narrow width along X (~24..33 total width vs 16-unit ball diameter, matching reference shelves)
  const baseHalfX = THREE.MathUtils.clamp(12.2 + (clampedHalfLen - 22) * 0.068, 12.2, 16.5);
  // Long shelf protrusion along +Z (~104..138 total length pointing boldly toward viewer)
  const baseLengthZ = THREE.MathUtils.clamp(104 + (clampedHalfLen - 22) * 0.56, 104, 138);

  let widthMul = 1.0;
  let lengthMul = 1.0;
  let topMul = 0.92;
  let botMul = 0.92;

  switch (shape) {
    case "instrument_auto":
    case "wall_shelf":
      widthMul = 1.0;
      lengthMul = 1.0;
      topMul = 0.88;
      botMul = 0.88;
      break;
    case "piano_key":
      widthMul = 0.92;
      lengthMul = 1.07;
      topMul = 0.96;
      botMul = 1.08;
      break;
    case "neon_plinth":
      widthMul = 1.05;
      lengthMul = 0.95;
      topMul = 0.95;
      botMul = 1.02;
      break;
    case "resonator_xylo":
      widthMul = 1.02;
      lengthMul = 0.98;
      topMul = 0.88;
      botMul = 0.88;
      break;
    case "crystal_prism":
      widthMul = 0.96;
      lengthMul = 0.96;
      topMul = 0.92;
      botMul = 1.08;
      break;
    case "slender_bar":
    default:
      widthMul = 0.82;
      lengthMul = 0.88;
      topMul = 0.86;
      botMul = 0.86;
      break;
  }

  const halfX = baseHalfX * widthMul;
  const lengthZ = duetHalfDepth ? 34 : baseLengthZ * lengthMul;
  // In dual-plane duet mode, center compact half-depth bar at [-17, +17] so front (+25) and back (-25) planes never overlap
  const backZ = duetHalfDepth ? -17 : -THREE.MathUtils.clamp(lengthZ * 0.34, 32, 44);
  const frontZ = backZ + lengthZ;

  return {
    halfX,
    widthX: halfX * 2,
    topY: ht * topMul,
    bottomY: -ht * botMul,
    frontZ,
    backZ,
    lengthZ,
  };
}

/* ------------------------------------------------------------------ */
/*  Top-Down XZ Plank Extrusion Helpers                               */
/* ------------------------------------------------------------------ */

/**
 * Builds a counter-clockwise 2D Shape in (u = X, v = -Z) coordinates representing
 * the shelf's top-down footprint with softly rounded or faceted corners.
 * After rotating -90 deg around X, v = -frontZ maps to +frontZ and v = -backZ maps to backZ.
 */
function buildTopDownPlankShape(
  halfX: number,
  backZ: number,
  frontZ: number,
  shape: BarShapeId,
  insetXZ: number
): THREE.Shape {
  const hx = Math.max(4, halfX - insetXZ);
  const fz = frontZ - insetXZ;
  const bz = backZ + insetXZ;
  const vMin = -fz; // Front edge (+Z)
  const vMax = -bz; // Rear edge (-Z)
  const zSpan = Math.max(8, fz - bz);

  const s = new THREE.Shape();

  if (shape === "crystal_prism") {
    // Faceted jewel-cut octagonal top-down footprint
    const cF = Math.min(hx * 0.34, zSpan * 0.09, 5.2);
    const cB = Math.min(hx * 0.26, zSpan * 0.07, 3.8);
    s.moveTo(-hx + cF, vMin);
    s.lineTo(hx - cF, vMin);
    s.lineTo(hx, vMin + cF);
    s.lineTo(hx, vMax - cB);
    s.lineTo(hx - cB, vMax);
    s.lineTo(-hx + cB, vMax);
    s.lineTo(-hx, vMax - cB);
    s.lineTo(-hx, vMin + cF);
    s.closePath();
    return s;
  }

  let rFront = 5.0;
  let rBack = 3.2;
  let frontFlare = 1.0;

  if (shape === "wall_shelf" || shape === "instrument_auto") {
    rFront = Math.min(hx * 0.34, 5.6);
    rBack = Math.min(hx * 0.24, 3.6);
    frontFlare = 1.03;
  } else if (shape === "piano_key") {
    rFront = Math.min(hx * 0.16, 2.4);
    rBack = Math.min(hx * 0.12, 1.6);
  } else if (shape === "neon_plinth") {
    rFront = Math.min(hx * 0.2, 3.2);
    rBack = Math.min(hx * 0.16, 2.4);
  } else if (shape === "resonator_xylo") {
    rFront = Math.min(hx * 0.26, 4.0);
    rBack = Math.min(hx * 0.22, 3.2);
  } else {
    // "slender_bar": pill-rounded protruding chime tongue
    rFront = Math.min(hx * 0.88, zSpan * 0.2);
    rBack = Math.min(hx * 0.45, 4.5);
  }

  const hxFront = hx * frontFlare;
  const rF = Math.min(rFront, hxFront - 0.5, zSpan * 0.35);
  const rB = Math.min(rBack, hx - 0.5, zSpan * 0.35);

  s.moveTo(-hxFront + rF, vMin);
  s.lineTo(hxFront - rF, vMin);
  s.quadraticCurveTo(hxFront, vMin, hxFront, vMin + rF);
  s.lineTo(hx, vMax - rB);
  s.quadraticCurveTo(hx, vMax, hx - rB, vMax);
  s.lineTo(-hx + rB, vMax);
  s.quadraticCurveTo(-hx, vMax, -hx, vMax - rB);
  s.lineTo(-hxFront, vMin + rF);
  s.quadraticCurveTo(-hxFront, vMin, -hxFront + rF, vMin);
  s.closePath();
  return s;
}

/**
 * Extrudes a top-down (X, -Z) shelf silhouette vertically along Y so the
 * protruding shelf has authentic rounded/faceted XZ corners, crisp beveled
 * perimeter edges, and a strictly flat straight top striking plane.
 */
function extrudeShelfPlankAlongY(
  dim: BarShapeDimensions,
  shape: BarShapeId,
  bevelSize = 0.42,
  bevelThickness = 0.38
): THREE.BufferGeometry {
  const totalHeight = Math.max(1.8, dim.topY - dim.bottomY);
  const bevY = Math.min(bevelThickness, totalHeight * 0.28);
  const innerHeight = Math.max(0.4, totalHeight - bevY * 2);

  const plankShape = buildTopDownPlankShape(
    dim.halfX,
    dim.backZ,
    dim.frontZ,
    shape,
    bevelSize
  );

  const geo = new THREE.ExtrudeGeometry(plankShape, {
    depth: innerHeight,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: bevY,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 10,
  });

  // Rotate from XY extrusion (+Z depth) into XZ shelf plane (+Y height)
  geo.rotateX(-Math.PI * 0.5);
  // Align exact vertical bounds [dim.bottomY, dim.topY]
  geo.translate(0, dim.bottomY + bevY, 0);

  // Smooth planar UVs oriented along the protruding Z length (V) and narrow X width (U)
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  const spanX = Math.max(16, dim.widthX);
  const spanZ = Math.max(24, dim.lengthZ);
  const tileU = Math.max(0.9, dim.widthX / 36);
  const tileV = Math.max(1.4, dim.lengthZ / 42);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const u = (px / spanX + 0.5) * tileU;
    const v = ((pz - dim.backZ) / spanZ) * tileV;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D cross-section defined in (z, y) coordinates along the X axis
 * from -halfSpan to +halfSpan (used by machined side clamps).
 */
function extrudeStraightProfileAlongX(
  profileZY: Array<[number, number]>,
  halfSpan: number,
  bevelSize = 0.22,
  bevelThickness = 0.28
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < profileZY.length; i++) {
    const [z, y] = profileZY[i];
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  }
  shape.closePath();

  const innerLen = Math.max(1.4, halfSpan * 2 - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerLen,
    steps: 1,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 6,
  });

  geo.translate(0, 0, -innerLen * 0.5);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/*  6 Swapped Cantilevered Sound-Shelf Geometries                     */
/* ------------------------------------------------------------------ */

/**
 * Builds the 6 true-shape 3D acoustic instrument geometries for Daylight Gallery mode:
 * - piano_key: crisp beveled ivory key bar with key-split proportion
 * - rosewood_marimba: substantial chamfered tonewood slab protruding along +Z
 * - rainbow_xylophone: sleek rounded-end gloss xylophone key bar
 * - silver_vibraphone: slim brushed-aluminum resonant bar with pill tips
 * - boomwhacker_tube: true open-ended hollow cylindrical percussion tube along +Z
 * - hammered_cymbal: thin circular domed bronze/brass cymbal disc in XZ bounce plane
 */
export function buildAcousticInstrumentGeometry(
  halfLen: number,
  _halfThick: number,
  kind: AcousticInstrumentKind,
  duetHalfDepth = false
): THREE.BufferGeometry {
  const clampedHalfLen = Math.max(18, halfLen);

  if (kind === "boomwhacker_tube") {
    const outerR = THREE.MathUtils.clamp(8.4 + (clampedHalfLen - 22) * 0.04, 8.4, 11.2);
    const innerR = outerR * 0.72;
    const lenZ = duetHalfDepth ? 34 : THREE.MathUtils.clamp(92 + (clampedHalfLen - 22) * 0.65, 92, 134);
    const backZ = duetHalfDepth ? -17 : -THREE.MathUtils.clamp(lenZ * 0.34, 30, 42);
    const frontZ = backZ + lenZ;
    // Closed-wall hollow tube lathe profile revolved around Y, then rotated +90deg around X to point along +Z
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(innerR, backZ),
      new THREE.Vector2(outerR - 0.5, backZ),
      new THREE.Vector2(outerR, backZ + 0.6),
      new THREE.Vector2(outerR, frontZ - 0.8),
      new THREE.Vector2(outerR - 0.55, frontZ),
      new THREE.Vector2(innerR + 0.4, frontZ),
      new THREE.Vector2(innerR, frontZ - 0.6),
      new THREE.Vector2(innerR, backZ + 0.6),
      new THREE.Vector2(innerR + 0.35, backZ),
    ];
    const geo = new THREE.LatheGeometry(pts, 28);
    geo.rotateX(Math.PI * 0.5);
    // Align top striking tangent cleanly near y = +2.2 so ball bounces flush on top of the tube
    geo.translate(0, -(outerR - 2.4), 0);
    geo.computeVertexNormals();
    return geo;
  }

  if (kind === "hammered_cymbal") {
    const baseRadius = THREE.MathUtils.clamp(21 + (clampedHalfLen - 22) * 0.12, 21, 29);
    const radius = duetHalfDepth ? Math.min(16.5, baseRadius * 0.76) : baseRadius;
    const bellR = radius * 0.24;
    const thickness = 1.25;
    // Slight realistic cymbal dome + bell profile revolved around Y (flat XZ disc facing upward)
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.4, 2.3),
      new THREE.Vector2(bellR * 0.75, 2.2),
      new THREE.Vector2(bellR, 1.35),
      new THREE.Vector2(radius * 0.62, 0.88),
      new THREE.Vector2(radius, 0.35),
      new THREE.Vector2(radius, 0.35 - thickness),
      new THREE.Vector2(radius * 0.62, 0.88 - thickness),
      new THREE.Vector2(bellR, 1.35 - thickness),
      new THREE.Vector2(0.4, 2.1 - thickness),
    ];
    const geo = new THREE.LatheGeometry(pts, 36);
    // Center cymbal cleanly at z=0 in dual-plane duet mode so front (+25) and back (-25) planes stay strictly disjoint
    geo.translate(0, 0.8, duetHalfDepth ? 0 : 12);
    geo.computeVertexNormals();
    return geo;
  }

  // Plank-based real instruments (piano_key, rosewood_marimba, rainbow_xylophone, silver_vibraphone)
  const baseHalfX =
    kind === "piano_key"
      ? THREE.MathUtils.clamp(12.0 + (clampedHalfLen - 22) * 0.055, 12.0, 15.6)
      : kind === "rosewood_marimba"
        ? THREE.MathUtils.clamp(13.8 + (clampedHalfLen - 22) * 0.065, 13.8, 18.0)
        : kind === "rainbow_xylophone"
          ? THREE.MathUtils.clamp(11.4 + (clampedHalfLen - 22) * 0.05, 11.4, 14.8)
          : THREE.MathUtils.clamp(11.8 + (clampedHalfLen - 22) * 0.055, 11.8, 15.2);

  const lengthZ = duetHalfDepth
    ? 34
    : kind === "piano_key"
      ? THREE.MathUtils.clamp(108 + (clampedHalfLen - 22) * 0.58, 108, 144)
      : kind === "rosewood_marimba"
        ? THREE.MathUtils.clamp(102 + (clampedHalfLen - 22) * 0.56, 102, 138)
        : kind === "rainbow_xylophone"
          ? THREE.MathUtils.clamp(96 + (clampedHalfLen - 22) * 0.54, 96, 130)
          : THREE.MathUtils.clamp(104 + (clampedHalfLen - 22) * 0.56, 104, 140);

  const ht =
    kind === "piano_key"
      ? 2.8
      : kind === "rosewood_marimba"
        ? 3.1
        : kind === "rainbow_xylophone"
          ? 2.05
          : 2.35;

  const backZ = duetHalfDepth ? -17 : -THREE.MathUtils.clamp(lengthZ * 0.34, 32, 44);
  const frontZ = backZ + lengthZ;
  const dim: BarShapeDimensions = {
    halfX: baseHalfX,
    widthX: baseHalfX * 2,
    topY: ht,
    bottomY: -ht,
    frontZ,
    backZ,
    lengthZ,
  };

  const shapeHint: BarShapeId =
    kind === "piano_key"
      ? "piano_key"
      : kind === "rosewood_marimba"
        ? "wall_shelf"
        : kind === "rainbow_xylophone"
          ? "resonator_xylo"
          : "slender_bar";

  const bevelSize = kind === "rosewood_marimba" ? 0.62 : kind === "piano_key" ? 0.32 : 0.45;
  const bevelThick = kind === "rosewood_marimba" ? 0.55 : kind === "piano_key" ? 0.28 : 0.38;
  return extrudeShelfPlankAlongY(dim, shapeHint, bevelSize, bevelThick);
}

/**
 * Builds the primary cantilevered 3D sound-shelf geometry for any of the 6 BarShapeIds.
 * Protrudes long and sleek toward the viewer (+Z) while staying narrow across X,
 * with a strictly flat top surface and softly rounded/faceted XZ corners.
 */
export function buildBarShapeGeometry(
  halfLen: number,
  halfThick: number,
  depth: number,
  shape: BarShapeId,
  style: BarStyleId,
  isStructuralWall = false,
  acousticKind?: AcousticInstrumentKind,
  duetHalfDepth = false
): THREE.BufferGeometry {
  if (shape === "instrument_auto" && style !== "studio_obsidian" && !isStructuralWall && acousticKind) {
    return buildAcousticInstrumentGeometry(halfLen, halfThick, acousticKind, duetHalfDepth);
  }
  const isStudioBlock = style === "studio_obsidian" && !isStructuralWall;
  const dim = getBarShapeDimensions(halfThick, depth, shape, halfLen, isStructuralWall, isStudioBlock, duetHalfDepth);
  const bevelSize = isStudioBlock ? 0.95 : shape === "crystal_prism" ? 0.52 : shape === "piano_key" ? 0.34 : 0.42;
  const bevelThick = isStudioBlock ? 0.85 : shape === "crystal_prism" ? 0.48 : 0.36;
  return extrudeShelfPlankAlongY(dim, isStudioBlock ? "neon_plinth" : shape, bevelSize, bevelThick);
}

/**
 * Builds a thin luminous front-lip trim bar matching the protruding front edge
 * (used on piano_key and neon_plinth accents).
 */
export function buildPaddleRimBezelGeometry(
  halfLen: number,
  halfThick: number,
  shape: BarShapeId,
  isStructuralWall = false
): THREE.BufferGeometry {
  const dim = getBarShapeDimensions(halfThick, 18, shape, halfLen, isStructuralWall);
  const w = Math.max(10, dim.widthX - 3.6);
  const h = Math.max(1.2, (dim.topY - dim.bottomY) * 0.72);
  const geo = new THREE.BoxGeometry(w, h, 0.9);
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/*  Architectural Clamp Geometry                                       */
/* ------------------------------------------------------------------ */

/**
 * Compact machined architectural side clamp mount for the Beveled Crystal Shelf.
 */
export function buildSideClampGeometry(
  topY: number,
  bottomY: number,
  frontZ: number,
  backZ: number
): THREE.BufferGeometry {
  const spanHalfZ = Math.min(12, (frontZ - backZ) * 0.16);
  const pad = 0.38;
  const pts: Array<[number, number]> = [
    [-spanHalfZ, topY + pad * 0.38],
    [spanHalfZ, topY + pad * 0.38],
    [spanHalfZ, bottomY - pad * 0.28],
    [-spanHalfZ, bottomY - pad * 0.28],
  ];
  return extrudeStraightProfileAlongX(pts, 1.35, 0.2, 0.24);
}

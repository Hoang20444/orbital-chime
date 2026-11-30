import * as THREE from "three";
import type { BarShapeId, BarStyleId } from "../theme/instrumentStyles.ts";
import { buildSmoothBarGeometry } from "./smoothInstrumentGeometry.ts";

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
        ? 1.05
        : shape === "resonator_xylo"
          ? 1.15
          : shape === "neon_plinth"
            ? 0.92
            : 1.0;

  const pitchGain =
    shape === "piano_key"
      ? 0.24
      : shape === "wall_shelf"
        ? 0.14
        : shape === "crystal_prism"
          ? 0.1
          : 0.08;

  // Negative Y in Three.js stage coordinates dips downward cleanly
  spring.velY = Math.max(-180, spring.velY - 92 * amp * dipGain);
  // Hitting left (-1) tilts left side down (+Z rotation); hitting right (+1) tilts right side down (-Z rotation)
  spring.tiltVelZ = THREE.MathUtils.clamp(
    spring.tiltVelZ - clampedX * 1.15 * amp,
    -2.2,
    2.2
  );
  // Forward cantilever hinge dip (+X rotation tips the front lip downward slightly)
  spring.pitchVelX = THREE.MathUtils.clamp(
    spring.pitchVelX + pitchGain * 11.5 * amp,
    -3.2,
    3.2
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
/*  2D Profile Extrusion Helper (Strictly Straight Along X Axis)      */
/* ------------------------------------------------------------------ */

/**
 * Extrudes a 2D cross-section defined in (z, y) coordinates along the X axis
 * from -halfLen to +halfLen with clean machined end bevels and smooth UVs.
 * Because every cross-section station shares the exact same top Y, the bar is
 * guaranteed 100% strictly straight with zero arch or bow.
 */
function extrudeStraightProfileAlongX(
  profileZY: Array<[number, number]>,
  halfLen: number,
  bevelSize = 0.85,
  bevelThickness = 1.15
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < profileZY.length; i++) {
    const [z, y] = profileZY[i];
    if (i === 0) shape.moveTo(z, y);
    else shape.lineTo(z, y);
  }
  shape.closePath();

  const innerLen = Math.max(8, halfLen * 2 - bevelThickness * 2);
  const steps = Math.max(6, Math.round(innerLen / 22));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerLen,
    steps,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 8,
  });

  // ExtrudeGeometry extrudes along +Z from 0..innerLen with shape in XY.
  // Center along Z first, then rotateY(+PI/2) so extrusion axis becomes X,
  // shape.x maps to -Z (so we pass -z when building or flip cleanly), and shape.y stays Y.
  geo.translate(0, 0, -innerLen * 0.5);
  geo.rotateY(Math.PI * 0.5);

  // Normalize UVs cleanly across the length (X) and perimeter (Y/Z) for PBR wood/metal/stone maps
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  const spanX = Math.max(24, halfLen * 2);
  const tileU = Math.max(1.2, halfLen / 48);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const u = ((px / spanX) + 0.5) * tileU;
    const v = (py * 0.032 + pz * 0.024) + 0.5;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/*  6 Architectural Straight Music Bar Body Geometries                */
/* ------------------------------------------------------------------ */

export interface BarShapeDimensions {
  topY: number;
  bottomY: number;
  frontZ: number;
  backZ: number;
}

/**
 * Returns the exact bounding cross-section envelope for each BarShapeId
 * so brackets, under-LED diffusers, resonator pipes, and impact ripples
 * align flush with zero floating gaps or clipping.
 */
export function getBarShapeDimensions(
  halfThick: number,
  depth: number,
  shape: BarShapeId
): BarShapeDimensions {
  const ht = Math.max(1.9, halfThick * 0.44);
  switch (shape) {
    case "wall_shelf":
      return {
        topY: ht * 0.88,
        bottomY: -ht * 0.92,
        frontZ: Math.max(9.2, depth * 0.62),
        backZ: -Math.max(7.2, depth * 0.46),
      };
    case "piano_key":
      return {
        topY: ht * 0.94,
        bottomY: -ht * 1.05,
        frontZ: Math.max(10.4, depth * 0.7),
        backZ: -Math.max(7.6, depth * 0.5),
      };
    case "neon_plinth":
      return {
        topY: ht * 0.92,
        bottomY: -ht * 1.0,
        frontZ: Math.max(8.2, depth * 0.54),
        backZ: -Math.max(7.4, depth * 0.48),
      };
    case "resonator_xylo":
      return {
        topY: ht * 0.88,
        bottomY: -ht * 0.86,
        frontZ: Math.max(7.8, depth * 0.5),
        backZ: -Math.max(7.2, depth * 0.46),
      };
    case "crystal_prism":
      return {
        topY: ht * 0.88,
        bottomY: -ht * 1.12,
        frontZ: Math.max(8.0, depth * 0.52),
        backZ: -Math.max(7.4, depth * 0.48),
      };
    case "slender_bar":
    default:
      return {
        topY: ht * 0.95,
        bottomY: -ht * 0.95,
        frontZ: Math.max(4.6, depth * 0.34),
        backZ: -Math.max(4.6, depth * 0.34),
      };
  }
}

/**
 * Builds the primary straight 3D bar body geometry for any of the 6 BarShapeIds.
 * Every silhouette maintains a crisp, strictly straight thin top striking plane.
 */
export function buildBarShapeGeometry(
  halfLen: number,
  halfThick: number,
  depth: number,
  shape: BarShapeId,
  style: BarStyleId
): THREE.BufferGeometry {
  const hl = Math.max(14, halfLen);
  if (shape === "slender_bar") {
    return buildSmoothBarGeometry(hl, halfThick * 0.78, depth * 0.86, style);
  }

  const d = getBarShapeDimensions(halfThick, depth, shape);
  // Note: because rotateY(+PI/2) maps shape.x -> -worldZ, pass x = -worldZ so
  // positive frontZ sits toward the camera (+Z) and backZ sits toward the wall (-Z).
  const bev = 0.38;
  const top = d.topY - bev;
  const bot = d.bottomY + bev;
  const fz = -(d.frontZ - bev);
  const bz = -(d.backZ + bev);

  if (shape === "wall_shelf") {
    // Sleek thin floating wall shelf: slim flat top deck with subtle chamfered front lip
    const profile: Array<[number, number]> = [
      [bz, top],
      [fz + 0.45, top],
      [fz, top - 0.55],
      [fz, bot + 0.45],
      [fz + 1.5, bot],
      [bz, bot - 0.15],
    ];
    return extrudeStraightProfileAlongX(profile, hl, bev, 0.72);
  }

  if (shape === "piano_key") {
    // Slim cantilevered piano key: crisp thin playing top with subtle front undercut lip
    const lipZ = fz + 1.8;
    const midY = bot + (top - bot) * 0.36;
    const profile: Array<[number, number]> = [
      [bz, top],
      [fz + 0.5, top],
      [fz, top - 0.5],
      [fz, midY],
      [lipZ, midY - 0.2],
      [lipZ, bot],
      [bz, bot],
    ];
    return extrudeStraightProfileAlongX(profile, hl, 0.36, 0.68);
  }

  if (shape === "neon_plinth") {
    // Slim architectural light-box plinth
    const profile: Array<[number, number]> = [
      [bz, top],
      [fz + 0.7, top],
      [fz, top - 0.6],
      [fz, bot + 0.6],
      [fz + 0.7, bot],
      [bz, bot],
    ];
    return extrudeStraightProfileAlongX(profile, hl, 0.35, 0.68);
  }

  if (shape === "resonator_xylo") {
    // Slender concert xylophone / vibraphone tone bar
    const profile: Array<[number, number]> = [
      [bz - 0.6, top],
      [fz + 0.6, top],
      [fz, top - 0.65],
      [fz + 1.0, bot],
      [bz - 1.0, bot],
      [bz, top - 0.65],
    ];
    return extrudeStraightProfileAlongX(profile, hl, 0.34, 0.66);
  }

  // "crystal_prism": Sleek beveled hexagonal crystal slab
  const prismBottomF = fz + (bz - fz) * 0.28;
  const prismBottomB = bz - (bz - fz) * 0.28;
  const shoulderY = top - (top - bot) * 0.42;
  const profile: Array<[number, number]> = [
    [bz - 0.85, top],
    [fz + 0.85, top],
    [fz, shoulderY],
    [prismBottomF, bot],
    [prismBottomB, bot],
    [bz, shoulderY],
  ];
  return extrudeStraightProfileAlongX(profile, hl, 0.34, 0.72);
}

/* ------------------------------------------------------------------ */
/*  Architectural Sub-Component Geometries (Brackets, Cradles, LEDs)  */
/* ------------------------------------------------------------------ */

/**
 * Sculpted architectural wall-shelf L-bracket / corbel connecting the underside
 * of a floating shelf cleanly back to the backdrop wall plane.
 * Built in local bar space: x = thickness, y = vertical drop below shelf, z = depth.
 */
export function buildWallBracketGeometry(
  shelfBottomY: number,
  shelfFrontZ: number,
  backwallZ: number
): THREE.BufferGeometry {
  const drop = 7.2;
  const armFront = Math.min(shelfFrontZ * 0.54, 5.2);
  const wallS = -(backwallZ + 0.3); // positive shape X = back wall (-worldZ)
  const flangeFrontS = wallS - 1.65;
  const topY = shelfBottomY + 0.15;
  const botY = shelfBottomY - drop;
  const gussetFrontZ = armFront - 1.2;

  // Compact, slender non-self-intersecting corbel L-bracket in (sx = -worldZ, sy = worldY)
  const pts: Array<[number, number]> = [
    [wallS, topY + 0.8],
    [wallS, botY],
    [flangeFrontS, botY],
    [flangeFrontS, botY + 1.6],
    [-gussetFrontZ, topY - 1.5],
    [-armFront, topY - 1.5],
    [-armFront, topY],
    [flangeFrontS, topY],
    [flangeFrontS, topY + 0.8],
  ];

  const shape = new THREE.Shape();
  for (let i = 0; i < pts.length; i++) {
    const [sx, sy] = pts[i];
    if (i === 0) shape.moveTo(sx, sy);
    else shape.lineTo(sx, sy);
  }
  shape.closePath();

  const thick = 1.75;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.2,
    bevelSize: 0.18,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thick * 0.5);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Compact machined architectural side clamp mount for the Beveled Crystal Slab.
 */
export function buildSideClampGeometry(
  topY: number,
  bottomY: number,
  frontZ: number,
  backZ: number
): THREE.BufferGeometry {
  const pad = 0.45;
  const pts: Array<[number, number]> = [
    [-(backZ - pad), topY + pad * 0.4],
    [-(frontZ + pad), topY + pad * 0.4],
    [-(frontZ + pad), bottomY - pad * 0.25],
    [-(backZ - pad), bottomY - pad * 0.25],
  ];
  return extrudeStraightProfileAlongX(pts, 1.35, 0.22, 0.28);
}

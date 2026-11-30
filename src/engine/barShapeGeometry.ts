import * as THREE from "three";
import type { BarShapeId, BarStyleId } from "../theme/instrumentStyles.ts";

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
      ? 0.08
      : shape === "wall_shelf"
        ? 0.065
        : shape === "crystal_prism"
          ? 0.055
          : 0.05;

  // Negative Y in Three.js stage coordinates dips downward cleanly
  spring.velY = Math.max(-180, spring.velY - 92 * amp * dipGain);
  // Hitting left (-1) tilts left side down (+Z rotation); hitting right (+1) tilts right side down (-Z rotation)
  spring.tiltVelZ = THREE.MathUtils.clamp(
    spring.tiltVelZ - clampedX * 1.15 * amp,
    -2.2,
    2.2
  );
  // Forward cantilever hinge dip (+X rotation tips the front lip downward around the wall socket)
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
/*  2D Cross-Section Extrusion Helpers                                */
/* ------------------------------------------------------------------ */

/**
 * Extrudes a 2D cross-section defined in (z, y) coordinates along the X axis
 * from -halfLen to +halfLen (used by clamp mounts).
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

  geo.translate(0, 0, -innerLen * 0.5);
  geo.rotateY(Math.PI * 0.5);

  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  const spanX = Math.max(24, halfLen * 2);
  const tileU = Math.max(1.2, halfLen / 48);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const u = (px / spanX + 0.5) * tileU;
    const v = py * 0.032 + pz * 0.024 + 0.5;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D cross-section defined in (x, y) coordinates spanning [-halfLen, +halfLen]
 * directly along world Z from backZ to frontZ so the sound paddle cantilevers boldly outward
 * from the back wall while maintaining exact 2D physics width along X at z = 2.5.
 */
function extrudePaddleProfileAlongZ(
  profileXY: Array<[number, number]>,
  backZ: number,
  frontZ: number,
  halfLen: number,
  bevelSize = 0.4,
  bevelThickness = 0.62
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < profileXY.length; i++) {
    const [x, y] = profileXY[i];
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const innerDepth = Math.max(1.2, frontZ - backZ - bevelThickness * 2);
  const steps = Math.max(1, Math.round(innerDepth / 18));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    steps,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 8,
  });

  const zStart = backZ + bevelThickness;
  geo.translate(0, 0, zStart);

  // Normalize UVs smoothly across (x, z) for PBR wood/crystal/stone/metal maps
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  const spanX = Math.max(24, halfLen * 2);
  const spanZ = Math.max(12, frontZ - backZ);
  const tileU = Math.max(1.2, halfLen / 42);
  const tileV = Math.max(1.0, spanZ / 42);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const u = (px / spanX + 0.5) * tileU;
    const v = ((pz - backZ) / spanZ) * tileV;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/*  6 Cantilevered Sound Paddle Geometries                            */
/* ------------------------------------------------------------------ */

export interface BarShapeDimensions {
  topY: number;
  bottomY: number;
  frontZ: number;
  backZ: number;
}

/**
 * Returns the exact bounding cross-section envelope for each BarShapeId
 * so the wall-mounted cantilever boom, perpendicular risers, pin rivets,
 * rim bezels, and impact ripples align flush with zero floating gaps.
 */
export function getBarShapeDimensions(
  halfThick: number,
  _depth: number,
  shape: BarShapeId
): BarShapeDimensions {
  const ht = Math.max(1.9, halfThick * 0.44);
  switch (shape) {
    case "wall_shelf":
      return {
        topY: ht * 0.9,
        bottomY: -ht * 0.92,
        frontZ: 30.0,
        backZ: -32.0,
      };
    case "piano_key":
      return {
        topY: ht * 0.95,
        bottomY: -ht * 1.05,
        frontZ: 31.0,
        backZ: -32.0,
      };
    case "neon_plinth":
      return {
        topY: ht * 0.92,
        bottomY: -ht * 1.0,
        frontZ: 29.5,
        backZ: -31.5,
      };
    case "resonator_xylo":
      return {
        topY: ht * 0.88,
        bottomY: -ht * 0.88,
        frontZ: 29.0,
        backZ: -31.0,
      };
    case "crystal_prism":
      return {
        topY: ht * 0.9,
        bottomY: -ht * 1.12,
        frontZ: 29.5,
        backZ: -31.5,
      };
    case "slender_bar":
    default:
      return {
        topY: ht * 0.94,
        bottomY: -ht * 0.94,
        frontZ: 27.5,
        backZ: -29.5,
      };
  }
}

function buildPaddleCrossSectionXY(
  halfLen: number,
  dim: BarShapeDimensions,
  shape: BarShapeId,
  bev: number,
  expand = 0
): Array<[number, number]> {
  const hl = Math.max(14, halfLen) + expand - bev;
  const top = dim.topY + expand - bev;
  const bot = dim.bottomY - expand + bev;

  if (shape === "wall_shelf") {
    // Sleek arched-wing sound paddle: flat center striking deck (|x| <= 0.74 * hl),
    // outer wing shoulders gracefully curve downward by ~2.2 units into crisp wing tips.
    const flatW = hl * 0.74;
    const dropMax = Math.min(2.2, Math.max(1.2, (top - bot) * 0.56));
    const wingSteps = 5;
    const pts: Array<[number, number]> = [];
    // Top profile left -> right
    for (let i = wingSteps; i >= 1; i--) {
      const t = i / wingSteps;
      const x = -(flatW + (hl - flatW) * t);
      const drop = dropMax * Math.pow(t, 1.85);
      pts.push([x, top - drop]);
    }
    pts.push([-flatW, top], [flatW, top]);
    for (let i = 1; i <= wingSteps; i++) {
      const t = i / wingSteps;
      const x = flatW + (hl - flatW) * t;
      const drop = dropMax * Math.pow(t, 1.85);
      pts.push([x, top - drop]);
    }
    // Outer wing rounded lip down to bottom curve right -> left
    for (let i = wingSteps; i >= 1; i--) {
      const t = i / wingSteps;
      const x = flatW + (hl - flatW) * t;
      const drop = dropMax * Math.pow(t, 1.85);
      pts.push([x, bot - drop * 0.75]);
    }
    pts.push([flatW, bot], [-flatW, bot]);
    for (let i = 1; i <= wingSteps; i++) {
      const t = i / wingSteps;
      const x = -(flatW + (hl - flatW) * t);
      const drop = dropMax * Math.pow(t, 1.85);
      pts.push([x, bot - drop * 0.75]);
    }
    return pts;
  }

  if (shape === "piano_key") {
    const ch = 0.9;
    return [
      [-hl + ch, top],
      [hl - ch, top],
      [hl, top - ch * 0.7],
      [hl, bot + ch * 0.5],
      [hl - ch, bot],
      [-hl + ch, bot],
      [-hl, bot + ch * 0.5],
      [-hl, top - ch * 0.7],
    ];
  }

  if (shape === "neon_plinth") {
    const ch = 0.75;
    return [
      [-hl + ch, top],
      [hl - ch, top],
      [hl, top - ch],
      [hl, bot + ch],
      [hl - ch, bot],
      [-hl + ch, bot],
      [-hl, bot + ch],
      [-hl, top - ch],
    ];
  }

  if (shape === "resonator_xylo") {
    const inset = 1.4;
    return [
      [-hl + 0.5, top],
      [hl - 0.5, top],
      [hl, top - 0.65],
      [hl - inset, bot],
      [-hl + inset, bot],
      [-hl, top - 0.65],
    ];
  }

  if (shape === "crystal_prism") {
    const inset = Math.min(5.5, hl * 0.14);
    const shY = top - (top - bot) * 0.44;
    return [
      [-hl + 0.9, top],
      [hl - 0.9, top],
      [hl, shY],
      [hl - inset, bot],
      [-hl + inset, bot],
      [-hl, shY],
    ];
  }

  // "slender_bar": Rounded pill-edged slim chime paddle
  const edgeW = Math.min(2.6, hl * 0.12);
  const midY = (top + bot) * 0.5;
  return [
    [-hl + edgeW, top],
    [hl - edgeW, top],
    [hl - edgeW * 0.3, top - 0.38],
    [hl, midY],
    [hl - edgeW * 0.3, bot + 0.38],
    [hl - edgeW, bot],
    [-hl + edgeW, bot],
    [-hl + edgeW * 0.3, bot + 0.38],
    [-hl, midY],
    [-hl + edgeW * 0.3, top - 0.38],
  ];
}

/**
 * Builds the primary cantilevered 3D sound-paddle geometry for any of the 6 BarShapeIds.
 * Extrudes directly along Z so each bar juts outward from the wall toward the viewer
 * while preserving the exact straight top striking surface in X/Y.
 */
export function buildBarShapeGeometry(
  halfLen: number,
  halfThick: number,
  depth: number,
  shape: BarShapeId,
  _style: BarStyleId
): THREE.BufferGeometry {
  const hl = Math.max(14, halfLen);
  const dim = getBarShapeDimensions(halfThick, depth, shape);
  const bev = 0.4;
  const profileXY = buildPaddleCrossSectionXY(hl, dim, shape, bev, 0);
  return extrudePaddleProfileAlongZ(profileXY, dim.backZ, dim.frontZ, hl, bev, 0.62);
}

/**
 * Builds a sleek outer rim bezel silhouette matching the paddle's arched cross-section,
 * positioned at the front and rear Z ends so glowing bars keep razor-sharp dark borders.
 */
export function buildPaddleRimBezelGeometry(
  halfLen: number,
  halfThick: number,
  shape: BarShapeId
): THREE.BufferGeometry {
  const hl = Math.max(14, halfLen);
  const dim = getBarShapeDimensions(halfThick, 18, shape);
  const bev = 0.22;
  const outer = buildPaddleCrossSectionXY(hl, dim, shape, bev, 0.34);
  const rimShape = new THREE.Shape();
  for (let i = 0; i < outer.length; i++) {
    const [x, y] = outer[i];
    if (i === 0) rimShape.moveTo(x, y);
    else rimShape.lineTo(x, y);
  }
  rimShape.closePath();

  const geo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 1.35,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.16,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -0.675);
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ */
/*  Architectural Clamp Geometry                                       */
/* ------------------------------------------------------------------ */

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

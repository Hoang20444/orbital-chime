import * as THREE from "three";
import { makeSeededRandom } from "./worldShared3d.ts";

/**
 * Architectural & Atmospheric Primitives Library for Background Worlds.
 *
 * Design principles:
 * - Zero overlapping raw primitive stacks (no cone trees, box houses, stacked rocks/cylinders).
 * - Single-contour beveled architectural geometry (arches, portals, fluted acoustic bays,
 *   swept vault ribs, precision horological rings, smooth bezier horizon ridges).
 * - Matte calibrated PBR roughness (>= 0.72 on stone/timber/plaster, >= 0.36 on brushed metal)
 *   so background architecture frames the stage without stealing focus from glowing foreground bars.
 * - All atmospheric horizon planes and volumetric curtains fade softly to 0.0 alpha on all 4 UV edges.
 * - Zero per-frame heap allocations inside update loops.
 */

const _vivifyColor = new THREE.Color();
const _vivifyHsl = { h: 0, s: 0, l: 0 };
/** Lift chroma of authored hues so worlds read rich & natural (neutrals/blacks untouched). */
export function vivifyHex(hex: number, satMul = 1.32): number {
  _vivifyColor.setHex(hex);
  _vivifyColor.getHSL(_vivifyHsl);
  if (_vivifyHsl.s < 0.08 || _vivifyHsl.l < 0.06) return hex;
  _vivifyColor.setHSL(
    _vivifyHsl.h,
    Math.min(0.92, _vivifyHsl.s * satMul),
    _vivifyHsl.l
  );
  return _vivifyColor.getHex();
}

export function makeMatteArchitecturalMaterial(
  hex: number,
  options: {
    roughness?: number;
    metalness?: number;
    emissiveHex?: number;
    emissiveIntensity?: number;
    opacity?: number;
    side?: THREE.Side;
  } = {}
): THREE.MeshStandardMaterial {
  const opacity = options.opacity ?? 1;
  const mat = new THREE.MeshStandardMaterial({
    color: vivifyHex(hex, 1.28),
    roughness: Math.max(0.72, options.roughness ?? 0.84),
    metalness: Math.min(0.18, options.metalness ?? 0.05),
    emissive: options.emissiveHex !== undefined ? vivifyHex(options.emissiveHex, 1.3) : 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: opacity < 0.999,
    opacity,
    side: options.side ?? THREE.FrontSide,
  });
  if (opacity < 0.999) {
    mat.userData.__keepTransparent = true;
  }
  return mat;
}

export function makeBrushedMetalMaterial(
  hex: number,
  options: {
    roughness?: number;
    metalness?: number;
    emissiveHex?: number;
    emissiveIntensity?: number;
    opacity?: number;
  } = {}
): THREE.MeshStandardMaterial {
  const opacity = options.opacity ?? 1;
  const mat = new THREE.MeshStandardMaterial({
    color: vivifyHex(hex, 1.32),
    roughness: Math.max(0.36, options.roughness ?? 0.44),
    metalness: Math.min(0.82, options.metalness ?? 0.72),
    emissive: options.emissiveHex !== undefined ? vivifyHex(options.emissiveHex, 1.3) : 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: opacity < 0.999,
    opacity,
  });
  if (opacity < 0.999) {
    mat.userData.__keepTransparent = true;
  }
  return mat;
}

export type ArchStyle = "semicircular" | "gothic" | "minimal_portal" | "ogee";

export interface BeveledArchPortalOptions {
  outerWidth: number;
  outerHeight: number;
  openingWidth: number;
  openingHeight: number;
  depth?: number;
  bevelSize?: number;
  style?: ArchStyle;
  material: THREE.Material;
}

/**
 * Single continuous extruded architectural portal wall with a smooth beveled arch cutout.
 * Produces crisp, gallery-grade architectural framing with zero intersecting box seams.
 */
export function createBeveledArchPortal(opts: BeveledArchPortalOptions): THREE.Mesh {
  const {
    outerWidth,
    outerHeight,
    openingWidth,
    openingHeight,
    depth = 26,
    bevelSize = 3.5,
    style = "semicircular",
    material,
  } = opts;

  const maxJamb = 96;
  const maxLintel = 84;
  const ohw = Math.min(openingWidth * 0.5, outerWidth * 0.5 - 44);
  const hw = Math.min(outerWidth * 0.5, ohw + maxJamb);
  const hh = outerHeight * 0.5;
  const topY = Math.min(-hh + openingHeight, hh - Math.min(maxLintel, 52));
  const archSpringY =
    style === "minimal_portal"
      ? topY - 36
      : style === "gothic"
        ? Math.max(-hh + 80, topY - ohw * 0.72)
        : Math.max(-hh + 80, topY - ohw * 0.58);

  // Single continuous U-shaped architectural portal contour (no crossing holes -> guaranteed open arch)
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(-hw, hh);
  shape.lineTo(hw, hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(ohw, -hh);
  shape.lineTo(ohw, archSpringY);

  if (style === "gothic") {
    shape.quadraticCurveTo(ohw * 0.94, topY - (topY - archSpringY) * 0.14, 0, topY);
    shape.quadraticCurveTo(-ohw * 0.94, topY - (topY - archSpringY) * 0.14, -ohw, archSpringY);
  } else if (style === "ogee") {
    const midY = (archSpringY + topY) * 0.52;
    shape.bezierCurveTo(ohw, midY, ohw * 0.24, topY * 0.96, 0, topY + 12);
    shape.bezierCurveTo(-ohw * 0.24, topY * 0.96, -ohw, midY, -ohw, archSpringY);
  } else if (style === "minimal_portal") {
    shape.quadraticCurveTo(ohw, topY, ohw - 36, topY);
    shape.lineTo(-ohw + 36, topY);
    shape.quadraticCurveTo(-ohw, topY, -ohw, archSpringY);
  } else {
    // Smooth elliptical / semicircular arch traced right-to-left
    const segments = 36;
    const ry = Math.max(32, topY - archSpringY);
    for (let i = 1; i <= segments; i++) {
      const a = (i / segments) * Math.PI;
      shape.lineTo(Math.cos(a) * ohw, archSpringY + Math.sin(a) * ry);
    }
  }

  shape.lineTo(-ohw, -hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize * 1.15,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.translate(0, 0, -depth * 0.5);
  return new THREE.Mesh(geo, material);
}

export interface FlutedAcousticBayOptions {
  slatCount: number;
  width: number;
  height: number;
  slatDepth?: number;
  material: THREE.Material;
  backingMaterial?: THREE.Material;
}

/**
 * Clean recessed architectural fluted timber / stone acoustic bay for outer flanks.
 */
export function createFlutedAcousticBay(opts: FlutedAcousticBayOptions): THREE.Group {
  const { slatCount, width, height, slatDepth = 16, material, backingMaterial } = opts;
  const bay = new THREE.Group();

  if (backingMaterial) {
    const backGeo = new THREE.BoxGeometry(width + 16, height, 6);
    const back = new THREE.Mesh(backGeo, backingMaterial);
    back.position.z = -slatDepth * 0.5 - 4;
    bay.add(back);
  }

  const pitch = width / Math.max(1, slatCount);
  const slatW = pitch * 0.54;
  const slatGeo = new THREE.BoxGeometry(slatW, height, slatDepth);
  const inst = new THREE.InstancedMesh(slatGeo, material, slatCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    const x = -width * 0.5 + (i + 0.5) * pitch;
    dummy.position.set(x, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  bay.add(inst);

  return bay;
}

export interface CurvedArchitecturalRibOptions {
  points: THREE.Vector3[];
  radius: number;
  material: THREE.Material;
  tubularSegments?: number;
  radialSegments?: number;
}

/**
 * Smooth swept architectural rib / observatory frame arc / torii beam curve.
 */
export function createCurvedArchitecturalRib(opts: CurvedArchitecturalRibOptions): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(opts.points);
  const geo = new THREE.TubeGeometry(
    curve,
    opts.tubularSegments ?? 48,
    opts.radius,
    opts.radialSegments ?? 12,
    false
  );
  return new THREE.Mesh(geo, opts.material);
}

export interface SmoothHorizonRidgeOptions {
  width: number;
  baseHeight: number;
  peaks: Array<[number, number]>; // normalized x in [-0.5..0.5], height above base
  material: THREE.Material;
  thickness?: number;
}

/**
 * Continuous smooth spline ridge (mountains, dunes, cloud shelves, sumi-e peaks).
 * Zero jagged blocks or triangle cones — pure continuous bezier contour.
 */
export function createSmoothHorizonRidge(opts: SmoothHorizonRidgeOptions): THREE.Mesh {
  const { width, baseHeight, peaks, material, thickness = 6 } = opts;
  const hw = width * 0.5;
  const wing = hw + 560;
  const skirtY = -360;
  const shape = new THREE.Shape();
  shape.moveTo(-wing, skirtY);

  const pts: THREE.Vector2[] = [
    new THREE.Vector2(-wing, baseHeight * 0.52),
    new THREE.Vector2(-hw, baseHeight * 0.65),
  ];
  for (const [nx, h] of peaks) {
    pts.push(new THREE.Vector2(nx * width, baseHeight + h));
  }
  pts.push(new THREE.Vector2(hw, baseHeight * 0.6));
  pts.push(new THREE.Vector2(wing, baseHeight * 0.48));

  const spline = new THREE.SplineCurve(pts);
  const sampled = spline.getPoints(64);
  for (const p of sampled) {
    shape.lineTo(p.x, p.y);
  }
  shape.lineTo(wing, skirtY);
  shape.closePath();

  const geo =
    thickness > 0
      ? new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
      : new THREE.ShapeGeometry(shape, 24);
  return new THREE.Mesh(geo, material);
}

export interface PrecisionRingOptions {
  radius: number;
  tubeRadius: number;
  material: THREE.Material;
  accentMaterial?: THREE.Material;
  tickCount?: number;
}

/**
 * Precision-milled horological / observatory ring with optional delicate engraved degree ticks.
 */
export function createPrecisionRing(opts: PrecisionRingOptions): THREE.Group {
  const { radius, tubeRadius, material, accentMaterial, tickCount = 0 } = opts;
  const group = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(radius, tubeRadius, 14, 96);
  group.add(new THREE.Mesh(ringGeo, material));

  if (tickCount > 0) {
    const tickGeo = new THREE.BoxGeometry(tubeRadius * 1.15, tubeRadius * 4.2, tubeRadius * 0.9);
    const tickMat = accentMaterial ?? material;
    const ticks = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const major = i % 3 === 0 ? 1.55 : 0.85;
      dummy.position.set(Math.cos(a) * (radius - tubeRadius * 2.2), Math.sin(a) * (radius - tubeRadius * 2.2), 0);
      dummy.rotation.set(0, 0, a - Math.PI * 0.5);
      dummy.scale.set(1, major, 1);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;
    group.add(ticks);
  }

  return group;
}

/**
 * Calm atmospheric reflective horizon plane (mirror pond, obsidian floor, mist basin, synth perspective grid).
 * Softly fades to 0.0 alpha on all 4 UV edges so no hard rectangular geometry seam ever shows.
 */
export function createAtmosphericHorizonShader(options: {
  nearHex: string;
  farHex: string;
  shimmerHex: string;
  mode: "water" | "mist" | "obsidian" | "grid";
  opacity?: number;
}): THREE.ShaderMaterial {
  const modeVal =
    options.mode === "water" ? 0 : options.mode === "mist" ? 1 : options.mode === "obsidian" ? 2 : 3;

  return new THREE.ShaderMaterial({
    uniforms: {
      uNear: { value: new THREE.Color(options.nearHex) },
      uFar: { value: new THREE.Color(options.farHex) },
      uShimmer: { value: new THREE.Color(options.shimmerHex) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uBaseAlpha: { value: options.opacity ?? 0.62 },
      uAudio: { value: 0 },
      uMode: { value: modeVal },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uNear;
      uniform vec3 uFar;
      uniform vec3 uShimmer;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uBaseAlpha;
      uniform float uAudio;
      uniform float uMode;
      varying vec2 vUv;

      void main() {
        // Smooth all-4-edge fade so no rectangular border ever appears
        float fadeX = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float fadeY = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.68, vUv.y);
        float edge = fadeX * fadeY;
        if (edge < 0.002) discard;

        vec3 col = mix(uNear, uFar, smoothstep(0.0, 1.0, vUv.y));
        float pattern = 0.0;

        if (uMode < 0.5) {
          // Quiet reflecting water ripples + subtle concentric ring
          float r1 = sin(vUv.x * 26.0 + uTime * 0.55 + sin(vUv.y * 14.0) * 0.8) * 0.5 + 0.5;
          float r2 = cos(vUv.x * 16.0 - uTime * 0.42 + vUv.y * 28.0) * 0.5 + 0.5;
          pattern = pow(r1 * r2, 2.4) * 0.34;
          vec2 c = (vUv - vec2(0.5, 0.46)) * vec2(2.4, 1.0);
          float d = length(c);
          float ring = max(0.0, sin((d - fract(uTime * 0.11) * 0.75) * 42.0)) * exp(-d * 6.5);
          pattern += ring * (0.14 + uAudio * 0.14);
        } else if (uMode < 1.5) {
          // Smooth drifting horizon mist / cloud basin
          float w1 = sin(vUv.x * 6.0 + uTime * 0.18) * cos(vUv.y * 5.0 - uTime * 0.12);
          float w2 = sin(vUv.x * 11.0 - uTime * 0.14 + w1 * 1.4);
          pattern = (0.5 + 0.5 * w2) * 0.26 * (1.0 + uAudio * 0.25);
        } else if (uMode < 2.5) {
          // Honed obsidian / architectural floor specular band
          float band = exp(-pow((vUv.x - 0.5) * 2.2, 2.0)) * smoothstep(0.05, 0.75, vUv.y);
          float grain = 0.5 + 0.5 * sin(vUv.y * 36.0 - uTime * 0.25);
          pattern = band * (0.16 + 0.08 * grain) * (1.0 + uAudio * 0.25);
        } else {
          // Restrained architectural synth horizon grid (perspective lines, low glare)
          float persp = mix(0.28, 1.0, 1.0 - vUv.y);
          float gx = abs(fract((vUv.x - 0.5) * 14.0 / max(0.22, persp) + 0.5) - 0.5);
          float gz = abs(fract(vUv.y * 10.0 - uTime * 0.18) - 0.5);
          float lineX = 1.0 - smoothstep(0.015, 0.045, gx);
          float lineZ = 1.0 - smoothstep(0.02, 0.055, gz);
          pattern = max(lineX, lineZ) * (0.34 + uAudio * 0.18) * smoothstep(1.0, 0.18, vUv.y);
        }

        col = mix(col, uShimmer, clamp(pattern, 0.0, 0.65));
        float alpha = edge * uBaseAlpha * uOpacity;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

/**
 * Volumetric light curtain shader (cathedral shafts, northern aurora, caustic ribbons, dust beams).
 * Soft horizontal & vertical envelope, restrained opacity so foreground stays focal.
 */
export function createVolumetricLightCurtainShader(options: {
  topHex: string;
  bottomHex: string;
  slant?: number;
  density?: number;
  speed?: number;
  opacity?: number;
  additive?: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(options.topHex) },
      uBottom: { value: new THREE.Color(options.bottomHex) },
      uSlant: { value: options.slant ?? 0.22 },
      uDensity: { value: options.density ?? 10.0 },
      uSpeed: { value: options.speed ?? 0.25 },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uBaseAlpha: { value: options.opacity ?? 0.18 },
      uAudio: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform float uSlant;
      uniform float uDensity;
      uniform float uSpeed;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uBaseAlpha;
      uniform float uAudio;
      varying vec2 vUv;

      void main() {
        float xShift = vUv.x + (1.0 - vUv.y) * uSlant;
        float b1 = pow(0.5 + 0.5 * sin(xShift * uDensity + uTime * uSpeed), 3.0);
        float b2 = pow(0.5 + 0.5 * sin(xShift * (uDensity * 1.65) - uTime * (uSpeed * 0.72) + 1.9), 4.0);
        float curtain = b1 * 0.62 + b2 * 0.45;

        float vEnv = smoothstep(0.02, 0.45, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
        float hEnv = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float alpha = curtain * vEnv * hEnv * uBaseAlpha * (1.0 + uAudio * 0.22) * uOpacity;
        if (alpha < 0.002) discard;

        vec3 col = mix(uBottom, uTop, vUv.y);
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: options.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

export interface AmbientMoteField {
  mesh: THREE.InstancedMesh;
  update: (dt: number, clock: number, audioEnergy?: number) => void;
}

export interface AmbientMoteFieldOptions {
  count: number;
  seed: number;
  colorHex: number;
  emissiveHex?: number;
  opacity?: number;
  shape?: "sphere" | "petal" | "diamond" | "square";
  driftMode: "fall" | "rise" | "float" | "orbit";
  xSpread?: number;
  ySpread?: number;
  zMin?: number;
  zMax?: number;
  speed?: number;
  sizeMin?: number;
  sizeMax?: number;
}

/**
 * Sparse, whisper-fine instanced ambient motes in recessed background depth.
 * Pre-allocates dummy transform for zero per-frame GC churn.
 */
export function createAmbientMoteField(opts: AmbientMoteFieldOptions): AmbientMoteField {
  const rand = makeSeededRandom(opts.seed);
  const count = Math.max(6, opts.count);
  const xSpread = opts.xSpread ?? 1480;
  const ySpread = opts.ySpread ?? 820;
  const zMin = opts.zMin ?? -420;
  const zMax = opts.zMax ?? -240;
  const baseSpeed = opts.speed ?? 16;
  const sizeMin = opts.sizeMin ?? 2.2;
  const sizeMax = opts.sizeMax ?? 4.8;

  let geo: THREE.BufferGeometry;
  if (opts.shape === "petal") {
    const s = new THREE.Shape();
    s.moveTo(0, -1);
    s.bezierCurveTo(0.85, -0.4, 0.85, 0.65, 0, 1);
    s.bezierCurveTo(-0.85, 0.65, -0.85, -0.4, 0, -1);
    geo = new THREE.ShapeGeometry(s, 6);
  } else if (opts.shape === "diamond") {
    geo = new THREE.OctahedronGeometry(1, 0);
  } else if (opts.shape === "square") {
    geo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
  } else {
    geo = new THREE.SphereGeometry(1, 8, 6);
  }

  const mat = new THREE.MeshStandardMaterial({
    color: opts.colorHex,
    emissive: opts.emissiveHex ?? opts.colorHex,
    emissiveIntensity: 0.35,
    roughness: 0.7,
    metalness: 0.05,
    transparent: true,
    opacity: opts.opacity ?? 0.58,
    side: opts.shape === "petal" ? THREE.DoubleSide : THREE.FrontSide,
  });
  mat.userData.__keepTransparent = true;

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const seeds = Array.from({ length: count }, () => ({
    x: (rand() - 0.5) * xSpread,
    y: (rand() - 0.5) * ySpread,
    z: zMin + rand() * (zMax - zMin),
    phase: rand() * Math.PI * 2,
    speed: baseSpeed * (0.65 + rand() * 0.7),
    scale: sizeMin + rand() * (sizeMax - sizeMin),
    sway: 10 + rand() * 20,
    radius: 160 + rand() * 440,
    angle: rand() * Math.PI * 2,
  }));

  const dummy = new THREE.Object3D();
  const halfY = ySpread * 0.55;
  const halfX = xSpread * 0.55;

  const writeInstances = (dt: number, clock: number, audioEnergy = 0) => {
    const boost = 1 + audioEnergy * 0.25;
    for (let i = 0; i < count; i++) {
      const p = seeds[i];
      if (opts.driftMode === "fall") {
        p.y -= p.speed * dt * boost;
        p.x += Math.sin(clock * 0.65 + p.phase) * 7 * dt;
        if (p.y < -halfY) p.y = halfY;
        if (p.x > halfX) p.x = -halfX;
        if (p.x < -halfX) p.x = halfX;
        dummy.position.set(p.x + Math.sin(clock * 0.7 + p.phase) * p.sway, p.y, p.z);
        dummy.rotation.set(
          opts.shape === "petal" ? Math.sin(clock * 1.1 + p.phase) * 0.8 : 0,
          clock * 0.5 + p.phase,
          Math.cos(clock * 0.8 + p.phase) * 0.5
        );
      } else if (opts.driftMode === "rise") {
        p.y += p.speed * dt * boost;
        if (p.y > halfY) p.y = -halfY;
        dummy.position.set(p.x + Math.sin(clock * 0.8 + p.phase) * p.sway, p.y, p.z);
        dummy.rotation.set(0, clock * 0.4 + p.phase, 0);
      } else if (opts.driftMode === "orbit") {
        const a = p.angle + clock * (p.speed * 0.004);
        dummy.position.set(
          Math.cos(a) * p.radius * 1.35,
          Math.sin(a) * p.radius * 0.72,
          p.z
        );
        dummy.rotation.set(clock * 0.3 + p.phase, clock * 0.4, 0);
      } else {
        dummy.position.set(
          p.x + Math.sin(clock * 0.32 + p.phase) * p.sway,
          p.y + Math.cos(clock * 0.28 + p.phase) * (p.sway * 0.75),
          p.z
        );
        dummy.rotation.set(clock * 0.25 + p.phase, clock * 0.3 + p.phase, 0);
      }
      const pulse = 0.88 + 0.14 * Math.sin(clock * 1.1 + p.phase);
      dummy.scale.setScalar(p.scale * pulse);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  writeInstances(0, 0, 0);

  return {
    mesh,
    update: writeInstances,
  };
}

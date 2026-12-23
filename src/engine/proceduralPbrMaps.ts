import * as THREE from "three";
import type { PbrTextureKind } from "../theme/instrumentStyles.ts";

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

/**
 * Deterministic 2D hash & smooth value noise for zero-dependency procedural PBR maps.
 */
function hash2(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function periodicNoise(u: number, v: number, periodX: number, periodY: number, seed: number): number {
  const x = ((u % 1) + 1) % 1 * periodX;
  const y = ((v % 1) + 1) % 1 * periodY;
  const x0 = Math.floor(x) % periodX;
  const y0 = Math.floor(y) % periodY;
  const x1 = (x0 + 1) % periodX;
  const y1 = (y0 + 1) % periodY;
  const fx = x - Math.floor(x);
  const fy = y - Math.floor(y);
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbmPeriodic(u: number, v: number, px: number, py: number, seed: number): number {
  let val = 0;
  let amp = 0.56;
  let freqX = px;
  let freqY = py;
  for (let oct = 0; oct < 3; oct++) {
    val += periodicNoise(u, v, freqX, freqY, seed + oct * 19) * amp;
    freqX *= 2;
    freqY *= 2;
    amp *= 0.48;
  }
  return Math.min(1, Math.max(0, val));
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Builds a high-contrast photographic studio HDR environment with structured
 * overhead softboxes, architectural window mullions, and warm/cool rim reflectors
 * so brushed metals, cast glass, porcelain, chrome spheres, and tonewood display
 * authentic crisp specular ribbons and deep grounded contrast.
 */
export function createStudioPbrEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color().setRGB(0.024, 0.028, 0.04, THREE.LinearSRGBColorSpace);

  const addCard = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    rgb: [number, number, number]
  ) => {
    const col = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.LinearSRGBColorSpace);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // Architectural 3x2 studio daylight softbox window panes with dark mullions
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = -5.4 + (col - 1) * 1.54;
      const wy = 4.8 + (row - 0.5) * 1.62;
      addCard(1.12, 1.2, [wx, wy, 5.1], [0, 0, 0], [4.2, 4.02, 3.62]);
    }
  }

  // Crisp narrow overhead studio strip-box (carves clean specular highlights along bar bevels & rails)
  addCard(9.2, 1.35, [-0.4, 7.0, 1.8], [0, 0, 0], [2.45, 2.52, 2.75]);

  // Cool architectural side rim softbox (defines metallic & glass edges)
  addCard(3.4, 6.4, [6.6, 2.0, 2.2], [0, 0, 0], [0.92, 1.18, 1.68]);

  // Warm tungsten-champagne back-rim kicker (sculpts turned brass flanges & chrome arcs)
  addCard(5.6, 2.4, [2.6, 4.2, -5.6], [0, 0, 0], [2.45, 1.92, 1.24]);

  // Subtle frontal catchlight strip for polished marbles & prism facets
  addCard(2.2, 1.1, [-2.4, 2.6, 6.4], [0, 0, 0], [1.65, 1.68, 1.78]);

  // Warm dark walnut floor bounce to ground undersides realistically
  addCard(12.0, 12.0, [0, -5.4, 0], [0, 0, 0], [0.14, 0.11, 0.08]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.006);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });

  return rt.texture;
}

/**
 * Generates and caches seamless coupled procedural PBR texture sets
 * (albedo + roughness + bump + Sobel tangent-space normal) so every craft
 * material family exhibits authentic micro-relief and realistic studio shading.
 */
export class ProceduralPbrBank {
  private cache = new Map<PbrTextureKind, PbrTextureSet>();
  private maxAnisotropy: number;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, Math.min(16, maxAnisotropy));
  }

  public get(kind: PbrTextureKind): PbrTextureSet {
    const existing = this.cache.get(kind);
    if (existing) return existing;
    const built = this.buildTextureSet(kind);
    this.cache.set(kind, built);
    return built;
  }

  private configureTex(canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = this.maxAnisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private buildTextureSet(kind: PbrTextureKind): PbrTextureSet {
    const size = 256;
    const albedoC = document.createElement("canvas");
    const roughC = document.createElement("canvas");
    const bumpC = document.createElement("canvas");
    const normalC = document.createElement("canvas");
    albedoC.width = roughC.width = bumpC.width = normalC.width = size;
    albedoC.height = roughC.height = bumpC.height = normalC.height = size;

    const aCtx = albedoC.getContext("2d")!;
    const rCtx = roughC.getContext("2d")!;
    const bCtx = bumpC.getContext("2d")!;
    const nCtx = normalC.getContext("2d")!;

    const aImg = aCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const nImg = nCtx.createImageData(size, size);

    const aData = aImg.data;
    const rData = rImg.data;
    const bData = bImg.data;
    const nData = nImg.data;
    const heightBuf = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const pIdx = y * size + x;
        const idx = pIdx * 4;

        let ar = 255;
        let ag = 255;
        let ab = 255;
        let rough = 128;
        let heightF = 0.5;

        if (kind === "wood") {
          // Flowing cathedral timber grain + open vessel pores + satin medullary rays
          const wobble = fbmPeriodic(u, v, 3, 6, 11) * 1.5;
          const ringPhase = ((v * 8.0 + Math.sin(u * Math.PI * 2) * 0.48 + wobble) % 1 + 1) % 1;
          const latewood = Math.pow(Math.max(0, Math.sin(ringPhase * Math.PI)), 3.0);
          const fineFiber = periodicNoise(u, v, 4, 64, 37);
          const pores = Math.max(0, periodicNoise(u, v, 12, 84, 73) - 0.7) * 3.6;
          const ray = Math.max(0, periodicNoise(u, v, 28, 6, 97) - 0.66) * 1.9;

          const shade = 0.7 + latewood * 0.28 - pores * 0.24 + (fineFiber - 0.5) * 0.12 + ray * 0.13;
          ar = clampByte(255 * Math.min(1.06, shade * 1.03));
          ag = clampByte(255 * Math.min(1.02, shade * 0.96));
          ab = clampByte(255 * Math.min(0.98, shade * 0.86));

          rough = clampByte((0.48 + latewood * 0.14 + pores * 0.32 - ray * 0.16) * 255);
          heightF = 0.52 + latewood * 0.22 - pores * 0.38 + (fineFiber - 0.5) * 0.14;
        } else if (kind === "brushed_metal") {
          // Precision CNC/lathe brushed directional hairline streaks + micro-burnished variation
          const streak1 = periodicNoise(u, v, 4, 128, 17);
          const streak2 = periodicNoise(u, v, 10, 192, 43);
          const fineTool = periodicNoise(u, v, 2, 256, 71);
          const smear = fbmPeriodic(u, v, 4, 4, 83);
          const micro = streak1 * 0.52 + streak2 * 0.32 + fineTool * 0.16 - 0.5;

          const lum = 0.9 + micro * 0.18 + (smear - 0.5) * 0.08;
          ar = clampByte(255 * Math.min(1.0, lum));
          ag = clampByte(255 * Math.min(1.0, lum));
          ab = clampByte(255 * Math.min(1.0, lum));

          rough = clampByte((0.3 + micro * 0.32 + (smear - 0.5) * 0.22) * 255);
          heightF = 0.5 + micro * 0.52;
        } else if (kind === "porcelain") {
          // High-gloss celadon kiln glaze clouding + delicate mineral speckles + fine craquelure
          const cloud = fbmPeriodic(u, v, 4, 4, 29);
          const glazeWave = fbmPeriodic(u, v, 6, 6, 61);
          const speck = Math.max(0, periodicNoise(u, v, 52, 52, 113) - 0.88) * 2.4;
          const c1 = Math.abs(fbmPeriodic(u, v, 8, 8, 101) - 0.5);
          const c2 = Math.abs(fbmPeriodic(u + 0.37, v + 0.21, 10, 10, 131) - 0.5);
          const crack = Math.max(
            c1 < 0.014 ? 1 - c1 / 0.014 : 0,
            c2 < 0.01 ? (1 - c2 / 0.01) * 0.68 : 0
          );

          const baseLum = 0.92 + cloud * 0.1 - crack * 0.16 - speck * 0.12;
          ar = clampByte(255 * Math.min(1.0, baseLum));
          ag = clampByte(255 * Math.min(1.0, baseLum * 1.01));
          ab = clampByte(255 * Math.min(1.0, baseLum * 0.99));

          rough = clampByte((0.1 + (1 - glazeWave) * 0.12 + crack * 0.24) * 255);
          heightF = 0.5 + (glazeWave - 0.5) * 0.22 - crack * 0.38;
        } else if (kind === "kintsugi") {
          // Lustrous jewel river stone with crisp luminous molten-gold kintsugi repair seams
          const grain = fbmPeriodic(u, v, 16, 16, 53);
          const speck = periodicNoise(u, v, 64, 64, 89);
          const seamField = fbmPeriodic(u, v, 4, 4, 151);
          const seamDist = Math.abs(seamField - 0.5);
          const seamMask = seamDist < 0.036 ? Math.pow(1 - seamDist / 0.036, 0.5) : 0;

          const stoneLum = 0.84 + grain * 0.16 + (speck - 0.5) * 0.08;
          ar = clampByte(255 * (stoneLum * (1 - seamMask) + 1.0 * seamMask));
          ag = clampByte(255 * (stoneLum * (1 - seamMask) + 0.88 * seamMask));
          ab = clampByte(255 * (stoneLum * (1 - seamMask) + 0.42 * seamMask));

          rough = clampByte(((0.52 + (grain - 0.5) * 0.16) * (1 - seamMask) + 0.06 * seamMask) * 255);
          heightF = 0.52 + (grain - 0.5) * 0.26 + (speck - 0.5) * 0.14 - seamMask * 0.3;
        } else if (kind === "jade") {
          // Luminous glossy imperial jade veining & optical polish depth
          const swirl = fbmPeriodic(u, v, 3, 3, 41);
          const vein = Math.sin((u * 4 + v * 2.5 + swirl * 3.4) * Math.PI * 2) * 0.5 + 0.5;
          const mineral = fbmPeriodic(u, v, 9, 9, 79);
          const lum = 0.84 + vein * 0.16 + mineral * 0.1;

          ar = clampByte(255 * Math.min(1.0, lum * 0.96));
          ag = clampByte(255 * Math.min(1.0, lum * 1.04));
          ab = clampByte(255 * Math.min(1.0, lum * 0.99));

          rough = clampByte((0.12 + (1 - vein) * 0.14 + (mineral - 0.5) * 0.08) * 255);
          heightF = 0.5 + (vein - 0.5) * 0.2 + (mineral - 0.5) * 0.12;
        } else {
          // "crystal" — ultra-clear high-gloss blown Murano crystal with luminous optical caustics
          const flow = fbmPeriodic(u, v, 3, 6, 23);
          const striae = periodicNoise(u, v, 4, 28, 67);
          const caustic = Math.pow(Math.max(0, Math.sin((u * 2.0 + flow * 2.4) * Math.PI * 2) * 0.5 + 0.5), 2.2);
          const lum = 0.93 + flow * 0.06 + caustic * 0.06 + (striae - 0.5) * 0.03;
          ar = clampByte(255 * Math.min(1.0, lum));
          ag = clampByte(255 * Math.min(1.0, lum));
          ab = clampByte(255 * Math.min(1.0, lum));

          rough = clampByte((0.05 + (1 - flow) * 0.08 + (1 - caustic) * 0.04 + (striae - 0.5) * 0.04) * 255);
          heightF = 0.5 + (flow - 0.5) * 0.22 + (striae - 0.5) * 0.1;
        }

        const clampedH = Math.min(1, Math.max(0, heightF));
        heightBuf[pIdx] = clampedH;
        const height = clampByte(clampedH * 255);

        aData[idx] = ar;
        aData[idx + 1] = ag;
        aData[idx + 2] = ab;
        aData[idx + 3] = 255;

        rData[idx] = rough;
        rData[idx + 1] = rough;
        rData[idx + 2] = rough;
        rData[idx + 3] = 255;

        bData[idx] = height;
        bData[idx + 1] = height;
        bData[idx + 2] = height;
        bData[idx + 3] = 255;
      }
    }

    // Generate seamless tangent-space Sobel normal map from heightfield
    const strength =
      kind === "wood"
        ? 3.2
        : kind === "kintsugi"
          ? 3.6
          : kind === "brushed_metal"
            ? 2.4
            : kind === "porcelain"
              ? 2.2
              : kind === "jade"
                ? 1.9
                : 1.5; // crystal subtle optical wave

    const sampleH = (x: number, y: number): number => {
      const wx = ((x % size) + size) % size;
      const wy = ((y % size) + size) % size;
      return heightBuf[wy * size + wx];
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const invLen = 1 / Math.hypot(dX, dY, 1.0);
        const nx = -dX * invLen;
        const ny = -dY * invLen;
        const nz = invLen;

        const idx = (y * size + x) * 4;
        nData[idx] = clampByte((nx * 0.5 + 0.5) * 255);
        nData[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
        nData[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
        nData[idx + 3] = 255;
      }
    }

    aCtx.putImageData(aImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
    nCtx.putImageData(nImg, 0, 0);

    return {
      map: this.configureTex(albedoC, true),
      roughnessMap: this.configureTex(roughC, false),
      bumpMap: this.configureTex(bumpC, false),
      normalMap: this.configureTex(normalC, false),
    };
  }

  public dispose(): void {
    for (const set of this.cache.values()) {
      set.map.dispose();
      set.roughnessMap.dispose();
      set.bumpMap.dispose();
      set.normalMap.dispose();
    }
    this.cache.clear();
  }
}

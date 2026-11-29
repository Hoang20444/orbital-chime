import * as THREE from "three";
import type { PbrTextureKind } from "../theme/instrumentStyles.ts";

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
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
 * Builds a high-contrast dark HDR architectural studio environment (following
 * the `3d-metal-material` dark-room + bright-window-cards PMREM recipe).
 * Gives brushed metals, blown glass, glazed porcelain, and oiled tonewood
 * crisp, organic reflections instead of washed-out grey plastic sheen.
 */
export function createStudioPbrEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color().setRGB(0.032, 0.038, 0.052, THREE.LinearSRGBColorSpace);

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

  // Architectural 3x2 studio window softbox array (creates authentic structured reflections!)
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = -5.6 + (col - 1) * 1.48;
      const wy = 4.6 + (row - 0.5) * 1.56;
      addCard(1.16, 1.24, [wx, wy, 5.2], [0, 0, 0], [3.4, 3.22, 2.85]);
    }
  }

  // Cool architectural side rim card (sculpts glass & porcelain edges)
  addCard(3.8, 6.2, [6.4, 1.8, 2.4], [0, 0, 0], [0.68, 0.88, 1.25]);

  // Warm champagne studio back-rim softbox (highlights top bevels & metallic arcs)
  addCard(5.2, 2.8, [2.2, 4.4, -5.8], [0, 0, 0], [1.95, 1.55, 1.05]);

  // Overhead soft diffuser strip
  addCard(8.4, 2.2, [0, 6.8, 0.6], [0, 0, 0], [0.78, 0.82, 0.92]);

  // Subtle warm dark timber floor bounce
  addCard(10.0, 10.0, [0, -5.0, 0], [0, 0, 0], [0.16, 0.12, 0.08]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromScene(envScene, 0.008);
  pmrem.dispose();

  // Clean up temporary environment scene meshes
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
 * (albedo + roughness + bump) so every craft material family has organic
 * surface micro-structure and varied roughness (never uniform CG plastic).
 */
export class ProceduralPbrBank {
  private cache = new Map<PbrTextureKind, PbrTextureSet>();
  private maxAnisotropy: number;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, Math.min(8, maxAnisotropy));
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
    albedoC.width = roughC.width = bumpC.width = size;
    albedoC.height = roughC.height = bumpC.height = size;

    const aCtx = albedoC.getContext("2d")!;
    const rCtx = roughC.getContext("2d")!;
    const bCtx = bumpC.getContext("2d")!;

    const aImg = aCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    const aData = aImg.data;
    const rData = rImg.data;
    const bData = bImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const idx = (y * size + x) * 4;

        let ar = 255;
        let ag = 255;
        let ab = 255;
        let rough = 128;
        let height = 128;

        if (kind === "wood") {
          // Flowing cathedral timber grain + vessel pores + subtle medullary rays
          const wobble = fbmPeriodic(u, v, 3, 6, 11) * 1.45;
          const ringPhase = ((v * 7.5 + Math.sin(u * Math.PI * 2) * 0.45 + wobble) % 1 + 1) % 1;
          const latewood = Math.pow(Math.max(0, Math.sin(ringPhase * Math.PI)), 3.2);
          const fineFiber = periodicNoise(u, v, 4, 48, 37);
          const pores = Math.max(0, periodicNoise(u, v, 10, 64, 73) - 0.72) * 3.4;
          const ray = Math.max(0, periodicNoise(u, v, 24, 6, 97) - 0.68) * 1.8;

          const shade = 0.74 + latewood * 0.24 - pores * 0.2 + (fineFiber - 0.5) * 0.1 + ray * 0.12;
          ar = clampByte(255 * Math.min(1.06, shade * 1.02));
          ag = clampByte(255 * Math.min(1.02, shade * 0.96));
          ab = clampByte(255 * Math.min(0.98, shade * 0.88));

          // Pores are matte, rays catch satin oil finish -> kills plastic sheen!
          rough = clampByte((0.52 + latewood * 0.12 + pores * 0.28 - ray * 0.14) * 255);
          height = clampByte((0.52 + latewood * 0.18 - pores * 0.34 + (fineFiber - 0.5) * 0.12) * 255);
        } else if (kind === "brushed_metal") {
          // Fine directional anisotropic hairline streaks + subtle hand-burnished roughness variation
          const streak1 = periodicNoise(u, v, 4, 96, 17);
          const streak2 = periodicNoise(u, v, 8, 128, 43);
          const smear = fbmPeriodic(u, v, 3, 3, 83);
          const micro = (streak1 * 0.65 + streak2 * 0.35 - 0.5);

          const lum = 0.92 + micro * 0.13 + (smear - 0.5) * 0.06;
          ar = clampByte(255 * Math.min(1.0, lum));
          ag = clampByte(255 * Math.min(1.0, lum));
          ab = clampByte(255 * Math.min(1.0, lum));

          rough = clampByte((0.36 + micro * 0.26 + (smear - 0.5) * 0.2) * 255);
          height = clampByte((0.5 + micro * 0.42) * 255);
        } else if (kind === "porcelain") {
          // Organic celadon kiln glaze clouding + hairline mineral craquelure
          const cloud = fbmPeriodic(u, v, 4, 4, 29);
          const glazeWave = fbmPeriodic(u, v, 6, 6, 61);
          // Delicate organic crackle web via ridged noise
          const c1 = Math.abs(fbmPeriodic(u, v, 7, 7, 101) - 0.5);
          const c2 = Math.abs(fbmPeriodic(u + 0.37, v + 0.21, 9, 9, 131) - 0.5);
          const crack = Math.max(
            c1 < 0.016 ? 1 - c1 / 0.016 : 0,
            c2 < 0.012 ? (1 - c2 / 0.012) * 0.72 : 0
          );

          const baseLum = 0.88 + cloud * 0.14 - crack * 0.2;
          ar = clampByte(255 * Math.min(1.0, baseLum));
          ag = clampByte(255 * Math.min(1.0, baseLum * 1.01));
          ab = clampByte(255 * Math.min(1.0, baseLum * 0.99));

          rough = clampByte((0.24 + (1 - glazeWave) * 0.16 + crack * 0.28) * 255);
          height = clampByte((0.5 + (glazeWave - 0.5) * 0.22 - crack * 0.35) * 255);
        } else if (kind === "kintsugi") {
          // Velvety matte river stone with crisp sinuous molten-gold kintsugi repair seams
          const grain = fbmPeriodic(u, v, 14, 14, 53);
          const speck = periodicNoise(u, v, 48, 48, 89);
          const seamField = fbmPeriodic(u, v, 4, 4, 151);
          const seamDist = Math.abs(seamField - 0.5);
          const seamMask = seamDist < 0.032 ? Math.pow(1 - seamDist / 0.032, 0.55) : 0;

          const stoneLum = 0.8 + grain * 0.16 + (speck - 0.5) * 0.08;
          // Blend neutral stone albedo toward gleaming warm gold strictly inside kintsugi vein
          ar = clampByte(255 * (stoneLum * (1 - seamMask) + 1.0 * seamMask));
          ag = clampByte(255 * (stoneLum * (1 - seamMask) + 0.84 * seamMask));
          ab = clampByte(255 * (stoneLum * (1 - seamMask) + 0.36 * seamMask));

          // Stone stays velvety satin-matte (high roughness), gold veins drop sharply to glossy mirror!
          rough = clampByte(((0.74 + (grain - 0.5) * 0.18) * (1 - seamMask) + 0.1 * seamMask) * 255);
          height = clampByte((0.52 + (grain - 0.5) * 0.24 + (speck - 0.5) * 0.14 - seamMask * 0.26) * 255);
        } else if (kind === "jade") {
          // Translucent cloudy mineral jade veining
          const swirl = fbmPeriodic(u, v, 3, 3, 41);
          const vein = Math.sin((u * 4 + v * 2.5 + swirl * 3.2) * Math.PI * 2) * 0.5 + 0.5;
          const mineral = fbmPeriodic(u, v, 8, 8, 79);
          const lum = 0.76 + vein * 0.18 + mineral * 0.12;

          ar = clampByte(255 * Math.min(1.0, lum * 0.94));
          ag = clampByte(255 * Math.min(1.0, lum * 1.04));
          ab = clampByte(255 * Math.min(1.0, lum * 0.97));

          rough = clampByte((0.26 + (1 - vein) * 0.18 + (mineral - 0.5) * 0.1) * 255);
          height = clampByte((0.5 + (vein - 0.5) * 0.18 + (mineral - 0.5) * 0.12) * 255);
        } else {
          // "crystal" — ultra-silky hand-blown Murano glass subtle optical flow
          const flow = fbmPeriodic(u, v, 3, 5, 23);
          const silk = fbmPeriodic(u, v, 8, 8, 67);
          const lum = 0.9 + flow * 0.12;
          ar = clampByte(255 * Math.min(1.0, lum));
          ag = clampByte(255 * Math.min(1.0, lum));
          ab = clampByte(255 * Math.min(1.0, lum));

          rough = clampByte((0.18 + (1 - flow) * 0.14 + (silk - 0.5) * 0.08) * 255);
          height = clampByte((0.5 + (flow - 0.5) * 0.24) * 255);
        }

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

    aCtx.putImageData(aImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    return {
      map: this.configureTex(albedoC, true),
      roughnessMap: this.configureTex(roughC, false),
      bumpMap: this.configureTex(bumpC, false),
    };
  }

  public dispose(): void {
    for (const set of this.cache.values()) {
      set.map.dispose();
      set.roughnessMap.dispose();
      set.bumpMap.dispose();
    }
    this.cache.clear();
  }
}

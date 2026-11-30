import * as THREE from "three";
import { getBackgroundTheme, type BackgroundThemeId, type GraphicsQuality } from "../backgroundThemes.ts";
import type { WorldReactiveState } from "../worldMechanics.ts";
import { createBackdropQuadShader } from "./worldShaders3d.ts";

export interface WorldDiorama3D {
  id: BackgroundThemeId;
  group: THREE.Group;
  backdropMaterial: THREE.ShaderMaterial;
  /** Optional full-screen additive volumetric overlay (e.g., underwater god rays) rendered in sky pass */
  skyOverlayMaterial?: THREE.ShaderMaterial;
  setOpacity: (alpha: number) => void;
  update: (
    dt: number,
    clock: number,
    fx: number,
    fyThree: number,
    audioEnergy: number,
    reactive?: WorldReactiveState,
    camera?: THREE.PerspectiveCamera
  ) => void;
  dispose: () => void;
}

function disposeMaterialTextures(mat: THREE.Material): void {
  const anyMat = mat as unknown as Record<string, unknown>;
  for (const key of ["map", "alphaMap", "roughnessMap", "metalnessMap", "emissiveMap", "normalMap"]) {
    const val = anyMat[key];
    if (val instanceof THREE.Texture) {
      val.dispose();
    }
  }
}

export function disposeObjectDeep(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        disposeMaterialTextures(m);
        m.dispose();
      }
    } else if (mat) {
      disposeMaterialTextures(mat);
      mat.dispose();
    }
  });
}

export function makeOpacityController(
  root: THREE.Group,
  shaderMats: THREE.ShaderMaterial[]
) {
  const baseOpacities = new Map<THREE.Material, number>();
  root.traverse((obj) => {
    const m = (obj as { material?: THREE.Material | THREE.Material[] }).material;
    if (!m) return;
    const list = Array.isArray(m) ? m : [m];
    for (const mat of list) {
      if (!baseOpacities.has(mat)) {
        baseOpacities.set(mat, mat.opacity ?? 1);
      }
    }
  });

  return (alpha: number) => {
    const a = Math.max(0, Math.min(1, alpha));
    for (const sm of shaderMats) {
      const fMult =
        typeof sm.userData.__focusOpacityMult === "number"
          ? sm.userData.__focusOpacityMult
          : 1;
      if (sm.uniforms.uOpacity) sm.uniforms.uOpacity.value = a * fMult;
    }
    for (const [mat, baseOp] of baseOpacities.entries()) {
      if (mat instanceof THREE.ShaderMaterial) continue;
      const fMult =
        typeof mat.userData.__focusOpacityMult === "number"
          ? mat.userData.__focusOpacityMult
          : 1;
      const effBase = baseOp * fMult;
      const effOp = effBase * a;
      if (effOp < 0.995) {
        mat.transparent = true;
        mat.opacity = effOp;
      } else {
        mat.opacity = effBase;
        if (effBase >= 0.999 && mat.userData.__keepTransparent !== true) {
          mat.transparent = false;
        }
      }
    }
  };
}

export function createBackdropMaterial(id: BackgroundThemeId): THREE.ShaderMaterial {
  const theme = getBackgroundTheme(id);
  const stops = theme.gradient.stops;
  const c0 = stops[0]?.color ?? "#111522";
  const c1 = stops[1]?.color ?? c0;
  const c2 = stops[2]?.color ?? c1;
  const c3 = stops[3]?.color ?? c2;
  const idx = Math.max(0, parseInt(theme.number, 10) - 1);
  return createBackdropQuadShader(c0, c1, c2, c3, idx);
}

export function makeSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export type DioramaFactory = (quality: GraphicsQuality) => WorldDiorama3D;

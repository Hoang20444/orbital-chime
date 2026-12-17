import * as THREE from "three";
import {
  getBackgroundTheme,
  type BackdropDensityMode,
  type BackgroundThemeId,
} from "../backgroundThemes.ts";
import { getWorldAtmosphereSpec } from "./worldAtmosphereConfig.ts";

/**
 * Shared visual budget for every world: the center playfield stays calm,
 * uncluttered, and high-contrast for the marble & music bars while each world
 * retains its signature atmosphere around the perimeter & horizon.
 */
export interface WorldCompositionProfile {
  /** Atmospheric depth veil opacity in Scenic mode */
  focusOpacity: number;
  /** Atmospheric depth veil opacity in Focus mode (default) */
  focusModeVeilOpacity: number;
  focusRadius: number;
  /** Instanced detail retention ratio in Scenic mode */
  detailScale: number;
  /** Instanced detail retention ratio in Focus mode */
  focusDetailScale: number;
  /** Motion speed multiplier in Scenic mode */
  motionScale: number;
  /** Motion speed multiplier in Focus mode */
  focusMotionScale: number;
  audioResponse: number;
  /** Extra Z recession (negative) applied to the 3D world diorama in Focus mode */
  focusPushZ: number;
  /** Perimeter outward XY scale factor in Focus mode to open the center sightline */
  focusExpandXY: number;
  /** FogExp2 density multiplier in Focus mode */
  focusFogMultiplier: number;
  /** Sky/backdrop desaturation strength in Focus mode (0..0.45) */
  focusDesaturation: number;
}

export interface WorldFocusStageParams {
  veilOpacity: number;
  veilHex: number;
  focusRadius: number;
  dioramaPushZ: number;
  dioramaExpandXY: number;
  fogMultiplier: number;
  desaturation: number;
  vignetteStrength: number;
  skyRayScale: number;
  skyOverlayScale: number;
  detailScale: number;
  motionScale: number;
  emissiveAtten: number;
  audioResponse: number;
}

const WORLD_COMPOSITION: Record<BackgroundThemeId, WorldCompositionProfile> = {
  sakura_sanctuary: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.3,
    focusRadius: 0.86,
    detailScale: 0.82,
    focusDetailScale: 0.36,
    motionScale: 0.78,
    focusMotionScale: 0.52,
    audioResponse: 0.12,
    focusPushZ: -165,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.32,
    focusDesaturation: 0.24,
  },
  vinyl_memories: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.46,
    focusRadius: 0.86,
    detailScale: 0.88,
    focusDetailScale: 0.4,
    motionScale: 0.8,
    focusMotionScale: 0.54,
    audioResponse: 0.14,
    focusPushZ: -185,
    focusExpandXY: 1.16,
    focusFogMultiplier: 1.6,
    focusDesaturation: 0.24,
  },
  abyssal_bloom: {
    focusOpacity: 0.1,
    focusModeVeilOpacity: 0.4,
    focusRadius: 0.84,
    detailScale: 0.86,
    focusDetailScale: 0.34,
    motionScale: 0.78,
    focusMotionScale: 0.5,
    audioResponse: 0.12,
    focusPushZ: -180,
    focusExpandXY: 1.2,
    focusFogMultiplier: 1.55,
    focusDesaturation: 0.26,
  },
  solstice_desert: {
    focusOpacity: 0.13,
    focusModeVeilOpacity: 0.42,
    focusRadius: 0.86,
    detailScale: 0.84,
    focusDetailScale: 0.36,
    motionScale: 0.78,
    focusMotionScale: 0.52,
    audioResponse: 0.12,
    focusPushZ: -170,
    focusExpandXY: 1.16,
    focusFogMultiplier: 1.6,
    focusDesaturation: 0.3,
  },
  winter_letter: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.32,
    focusRadius: 0.86,
    detailScale: 0.82,
    focusDetailScale: 0.36,
    motionScale: 0.74,
    focusMotionScale: 0.5,
    audioResponse: 0.12,
    focusPushZ: -165,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.35,
    focusDesaturation: 0.24,
  },
  glass_cathedral: {
    focusOpacity: 0.15,
    focusModeVeilOpacity: 0.52,
    focusRadius: 0.88,
    detailScale: 0.82,
    focusDetailScale: 0.34,
    motionScale: 0.78,
    focusMotionScale: 0.52,
    audioResponse: 0.12,
    focusPushZ: -210,
    focusExpandXY: 1.2,
    focusFogMultiplier: 1.75,
    focusDesaturation: 0.3,
  },
  cloud_kingdom: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.32,
    focusRadius: 0.86,
    detailScale: 0.84,
    focusDetailScale: 0.38,
    motionScale: 0.82,
    focusMotionScale: 0.52,
    audioResponse: 0.12,
    focusPushZ: -165,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.35,
    focusDesaturation: 0.26,
  },
  pixel_paradise: {
    focusOpacity: 0.14,
    focusModeVeilOpacity: 0.5,
    focusRadius: 0.86,
    detailScale: 0.86,
    focusDetailScale: 0.38,
    motionScale: 0.84,
    focusMotionScale: 0.54,
    audioResponse: 0.1,
    focusPushZ: -195,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.7,
    focusDesaturation: 0.32,
  },
  amber_forest: {
    focusOpacity: 0.14,
    focusModeVeilOpacity: 0.46,
    focusRadius: 0.86,
    detailScale: 0.82,
    focusDetailScale: 0.34,
    motionScale: 0.78,
    focusMotionScale: 0.52,
    audioResponse: 0.12,
    focusPushZ: -185,
    focusExpandXY: 1.2,
    focusFogMultiplier: 1.65,
    focusDesaturation: 0.28,
  },
  celestial_observatory: {
    focusOpacity: 0.1,
    focusModeVeilOpacity: 0.44,
    focusRadius: 0.86,
    detailScale: 0.84,
    focusDetailScale: 0.38,
    motionScale: 0.82,
    focusMotionScale: 0.5,
    audioResponse: 0.1,
    focusPushZ: -195,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.65,
    focusDesaturation: 0.24,
  },
  paper_dreams: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.3,
    focusRadius: 0.86,
    detailScale: 0.88,
    focusDetailScale: 0.4,
    motionScale: 0.8,
    focusMotionScale: 0.52,
    audioResponse: 0.1,
    focusPushZ: -160,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.34,
    focusDesaturation: 0.22,
  },
  golden_reverie: {
    focusOpacity: 0.13,
    focusModeVeilOpacity: 0.44,
    focusRadius: 0.86,
    detailScale: 0.84,
    focusDetailScale: 0.36,
    motionScale: 0.78,
    focusMotionScale: 0.52,
    audioResponse: 0.12,
    focusPushZ: -180,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.65,
    focusDesaturation: 0.26,
  },
  upside_down_city: {
    focusOpacity: 0.14,
    focusModeVeilOpacity: 0.5,
    focusRadius: 0.88,
    detailScale: 0.82,
    focusDetailScale: 0.36,
    motionScale: 0.78,
    focusMotionScale: 0.52,
    audioResponse: 0.12,
    focusPushZ: -205,
    focusExpandXY: 1.2,
    focusFogMultiplier: 1.75,
    focusDesaturation: 0.3,
  },
  liquid_world: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.44,
    focusRadius: 0.86,
    detailScale: 0.84,
    focusDetailScale: 0.38,
    motionScale: 0.72,
    focusMotionScale: 0.48,
    audioResponse: 0.1,
    focusPushZ: -175,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.65,
    focusDesaturation: 0.3,
  },
  mushroom_valley: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.44,
    focusRadius: 0.86,
    detailScale: 0.82,
    focusDetailScale: 0.34,
    motionScale: 0.74,
    focusMotionScale: 0.5,
    audioResponse: 0.1,
    focusPushZ: -185,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.65,
    focusDesaturation: 0.28,
  },
  ink_horizon: {
    focusOpacity: 0.12,
    focusModeVeilOpacity: 0.36,
    focusRadius: 0.86,
    detailScale: 0.88,
    focusDetailScale: 0.42,
    motionScale: 0.8,
    focusMotionScale: 0.52,
    audioResponse: 0.1,
    focusPushZ: -155,
    focusExpandXY: 1.14,
    focusFogMultiplier: 1.5,
    focusDesaturation: 0.2,
  },
  neon_afterglow: {
    focusOpacity: 0.16,
    focusModeVeilOpacity: 0.52,
    focusRadius: 0.88,
    detailScale: 0.8,
    focusDetailScale: 0.32,
    motionScale: 0.72,
    focusMotionScale: 0.48,
    audioResponse: 0.1,
    focusPushZ: -215,
    focusExpandXY: 1.28,
    focusFogMultiplier: 1.82,
    focusDesaturation: 0.36,
  },
  clockwork_garden: {
    focusOpacity: 0.15,
    focusModeVeilOpacity: 0.52,
    focusRadius: 0.88,
    detailScale: 0.82,
    focusDetailScale: 0.34,
    motionScale: 0.76,
    focusMotionScale: 0.5,
    audioResponse: 0.12,
    focusPushZ: -210,
    focusExpandXY: 1.22,
    focusFogMultiplier: 1.75,
    focusDesaturation: 0.28,
  },
  floating_kyoto: {
    focusOpacity: 0.13,
    focusModeVeilOpacity: 0.42,
    focusRadius: 0.86,
    detailScale: 0.8,
    focusDetailScale: 0.36,
    motionScale: 0.74,
    focusMotionScale: 0.5,
    audioResponse: 0.12,
    focusPushZ: -175,
    focusExpandXY: 1.18,
    focusFogMultiplier: 1.6,
    focusDesaturation: 0.26,
  },
  kaleidoscope: {
    focusOpacity: 0.18,
    focusModeVeilOpacity: 0.58,
    focusRadius: 0.9,
    detailScale: 0.68,
    focusDetailScale: 0.32,
    motionScale: 0.66,
    focusMotionScale: 0.44,
    audioResponse: 0.1,
    focusPushZ: -225,
    focusExpandXY: 1.24,
    focusFogMultiplier: 1.85,
    focusDesaturation: 0.38,
  },
  last_orbit: {
    focusOpacity: 0.1,
    focusModeVeilOpacity: 0.36,
    focusRadius: 0.86,
    detailScale: 0.84,
    focusDetailScale: 0.38,
    motionScale: 0.78,
    focusMotionScale: 0.52,
    audioResponse: 0.1,
    focusPushZ: -165,
    focusExpandXY: 1.16,
    focusFogMultiplier: 1.5,
    focusDesaturation: 0.22,
  },
  candy_dimension: {
    focusOpacity: 0.16,
    focusModeVeilOpacity: 0.48,
    focusRadius: 0.86,
    detailScale: 0.78,
    focusDetailScale: 0.34,
    motionScale: 0.74,
    focusMotionScale: 0.5,
    audioResponse: 0.1,
    focusPushZ: -195,
    focusExpandXY: 1.2,
    focusFogMultiplier: 1.7,
    focusDesaturation: 0.34,
  },
  gallery_warm_plaster: {
    focusOpacity: 0.04,
    focusModeVeilOpacity: 0.36,
    focusRadius: 0.94,
    detailScale: 0.8,
    focusDetailScale: 0.38,
    motionScale: 0.5,
    focusMotionScale: 0.25,
    audioResponse: 0.05,
    focusPushZ: -160,
    focusExpandXY: 1.14,
    focusFogMultiplier: 1.35,
    focusDesaturation: 0.16,
  },
  studio_slate_wall: {
    focusOpacity: 0.04,
    focusModeVeilOpacity: 0.36,
    focusRadius: 0.94,
    detailScale: 0.8,
    focusDetailScale: 0.38,
    motionScale: 0.5,
    focusMotionScale: 0.25,
    audioResponse: 0.06,
    focusPushZ: -160,
    focusExpandXY: 1.14,
    focusFogMultiplier: 1.35,
    focusDesaturation: 0.18,
  },
};

export function getWorldCompositionProfile(id: BackgroundThemeId): WorldCompositionProfile {
  return WORLD_COMPOSITION[id];
}

/**
 * Returns the horizon-matched atmospheric veil color for each world so
 * the Focus Stage veil behaves like genuine optical depth haze rather than muddy gray.
 */
export function getWorldFocusWashHex(id: BackgroundThemeId): number {
  return getWorldAtmosphereSpec(id).fogHex;
}

/**
 * Pure deterministic Focus Stage parameters for any world in Focus or Scenic mode.
 */
export function computeFocusStageParams(
  id: BackgroundThemeId,
  mode: BackdropDensityMode
): WorldFocusStageParams {
  const p = getWorldCompositionProfile(id);
  const isFocus = mode === "focus";
  const scenicVeil = Math.min(0.11, p.focusOpacity);
  const focusVeil = Math.max(scenicVeil + 0.17, Math.min(0.32, p.focusModeVeilOpacity * 0.68));
  const focusFog = 1.0 + (p.focusFogMultiplier - 1.0) * 0.42;
  return {
    veilOpacity: isFocus ? focusVeil : scenicVeil,
    veilHex: getWorldFocusWashHex(id),
    focusRadius: p.focusRadius,
    dioramaPushZ: isFocus ? p.focusPushZ : 0,
    dioramaExpandXY: isFocus ? p.focusExpandXY : 1.0,
    fogMultiplier: isFocus ? focusFog : 1.0,
    desaturation: isFocus ? p.focusDesaturation : 0.06,
    vignetteStrength: isFocus ? 0.26 : 0.12,
    skyRayScale: isFocus ? 0.24 : 0.85,
    skyOverlayScale: isFocus ? 0.36 : 0.88,
    detailScale: isFocus ? p.focusDetailScale : p.detailScale,
    motionScale: isFocus ? p.focusMotionScale : p.motionScale,
    emissiveAtten: isFocus ? 0.62 : 0.90,
    audioResponse: isFocus ? p.audioResponse * 0.72 : p.audioResponse,
  };
}

/**
 * Optical Atmospheric Depth Veil shader positioned strictly behind BACKWALL_Z
 * and in front of all 3D world diorama geometry. Uses screen-space UV so the
 * center safe-zone stays cleanly aligned in both Front and 3/4 Persp cameras.
 */
export function createWorldFocusWashMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x1c1412) },
      uOpacity: { value: 0.44 },
      uRadius: { value: 0.86 },
      uAspect: { value: 16 / 9 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
      uFocusAmount: { value: 1.0 },
      uAudioBreath: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uRadius;
      uniform float uAspect;
      uniform vec2 uResolution;
      uniform float uFocusAmount;
      uniform float uAudioBreath;

      float ocVeilIgn(vec2 px) {
        return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / max(vec2(1.0), uResolution);
        vec2 p = (uv - vec2(0.5, 0.5)) * vec2(uAspect * 0.72, 1.0);
        float d = length(p);

        // Strongest atmospheric softness over the center playfield safe-zone,
        // easing smoothly toward the perimeter so framed silhouettes breathe gently.
        float centerMask = 1.0 - smoothstep(uRadius * 0.34, uRadius * 1.05, d);
        float veilFactor = mix(0.42, 1.0, centerMask);

        // Subtle warm/luminous atmospheric breath synced to slow-smoothed audio energy
        vec3 col = uColor * (1.0 + uAudioBreath * 0.06);
        float alpha = clamp(uOpacity * veilFactor * mix(0.45, 1.0, uFocusAmount), 0.0, 0.52);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
        #include <colorspace_fragment>
        // Micro-grain anti-banding dither (imperceptible, eliminates flat gradient steps)
        gl_FragColor.rgb = clamp(gl_FragColor.rgb + (ocVeilIgn(gl_FragCoord.xy) - 0.5) * 0.006, 0.0, 1.0);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Applies the Focus Stage budget across any of the 22 3D world dioramas:
 * - Assigns explicit background renderOrder so transparent diorama meshes always render
 *   behind the atmospheric depth veil (renderOrder = -3).
 * - Thins dense instanced particles/leaves/windows/motes cleanly.
 * - In Focus mode, hides center-clutter props (__focusHide), dims focal distractions
 *   (__focusOpacityScale), and softens harsh emissive/unlit background materials so
 *   the foreground marble & narrow music bars remain the unmistakable hero.
 */
export type WorldLayerRole = "landmark" | "detail" | "accent";

export function markRole(object: THREE.Object3D, role: WorldLayerRole): void {
  object.userData.__worldRole = role;
  if (role === "landmark") {
    object.userData.__focusOpacityScale = 0.92;
  } else if (role === "detail") {
    object.userData.__focusOpacityScale = 0.68;
  } else {
    object.userData.__focusOpacityScale = 0.52;
  }
}

export function applyWorldFocusStage(
  root: THREE.Group,
  id: BackgroundThemeId,
  mode: BackdropDensityMode = "focus"
): void {
  const params = computeFocusStageParams(id, mode);
  const isFocus = mode === "focus";
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  const processedMats = new Set<THREE.Material>();

  const getInheritedHide = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.userData.__focusHide === true) return true;
      if (cur === root) break;
      cur = cur.parent;
    }
    return false;
  };

  const getInheritedOpacityScale = (obj: THREE.Object3D): number => {
    let scale = 1.0;
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (typeof cur.userData.__focusOpacityScale === "number") {
        scale *= cur.userData.__focusOpacityScale;
      }
      if (cur === root) break;
      cur = cur.parent;
    }
    return scale;
  };

  root.traverse((object) => {
    if (getInheritedHide(object)) {
      object.visible = !isFocus;
    }

    const focusOpacityScale = getInheritedOpacityScale(object);

    if (object instanceof THREE.InstancedMesh && object.count >= 16) {
      if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
      const radius = object.geometry.boundingSphere?.radius ?? Infinity;
      if (radius <= 24) {
        const sourceCount = object.count;
        const targetCount = Math.max(8, Math.floor(sourceCount * params.detailScale));
        if (targetCount < sourceCount) {
          for (let i = 0; i < targetCount; i++) {
            const sourceIndex = Math.min(
              sourceCount - 1,
              Math.floor((i * sourceCount) / targetCount)
            );
            object.getMatrixAt(sourceIndex, matrix);
            object.setMatrixAt(i, matrix);
            if (object.instanceColor) {
              object.getColorAt(sourceIndex, color);
              object.setColorAt(i, color);
            }
          }
          object.count = targetCount;
          object.instanceMatrix.needsUpdate = true;
          if (object.instanceColor) object.instanceColor.needsUpdate = true;
        }
      }
    }

    const mesh = object as THREE.Mesh;
    const rawMat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (!rawMat) return;
    const mats = Array.isArray(rawMat) ? rawMat : [rawMat];

    for (const mat of mats) {
      // Ensure transparent world props always draw behind the Focus Stage depth veil (-3)
      if (mat.transparent || mat.userData.__keepTransparent || (isFocus && focusOpacityScale < 0.99)) {
        mesh.renderOrder = -6;
      }

      if (processedMats.has(mat)) continue;
      processedMats.add(mat);

      if (!isFocus) {
        mat.userData.__focusOpacityMult = 1.0;
        continue;
      }

      let opacityMult = focusOpacityScale < 0.99 ? focusOpacityScale : 1.0;

      // Soften harsh specular & emissive contrast on background 3D geometry in Focus mode
      if (
        mat instanceof THREE.MeshStandardMaterial ||
        mat instanceof THREE.MeshPhysicalMaterial
      ) {
        mat.roughness = Math.max(mat.roughness, 0.64);
        if (mat.emissiveIntensity > 0) {
          mat.emissiveIntensity *= params.emissiveAtten;
        }
      } else if (mat instanceof THREE.MeshBasicMaterial) {
        // Re-enable tone mapping on loud neon background accents so they never overpower notes
        if (mat.toneMapped === false) {
          mat.toneMapped = true;
        }
        if (mat.transparent || mat.blending === THREE.AdditiveBlending) {
          opacityMult *= 0.62;
        }
      }

      mat.userData.__focusOpacityMult = opacityMult;
      if (opacityMult < 0.99) {
        if (mat instanceof THREE.ShaderMaterial) {
          if (mat.uniforms.uOpacity) {
            mat.uniforms.uOpacity.value *= opacityMult;
          }
        } else {
          mat.transparent = true;
          mat.userData.__keepTransparent = true;
          mat.opacity = (mat.opacity ?? 1) * opacityMult;
        }
      }
    }
  });
}

/** Backwards-compatible alias */
export function applyWorldDetailBudget(
  root: THREE.Group,
  id: BackgroundThemeId,
  mode: BackdropDensityMode = "focus"
): void {
  applyWorldFocusStage(root, id, mode);
}

export function drawWorldFocusWash2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fromId: BackgroundThemeId,
  toId: BackgroundThemeId,
  blend: number,
  mode: BackdropDensityMode = "focus"
): void {
  const from = computeFocusStageParams(fromId, mode);
  const to = computeFocusStageParams(toId, mode);
  const t = Math.max(0, Math.min(1, blend));
  const fromHex = from.veilHex;
  const toHex = to.veilHex;
  const channel = (hex: number, shift: number) => ((hex >> shift) & 0xff) / 255;
  const r = channel(fromHex, 16) + (channel(toHex, 16) - channel(fromHex, 16)) * t;
  const g = channel(fromHex, 8) + (channel(toHex, 8) - channel(fromHex, 8)) * t;
  const b = channel(fromHex, 0) + (channel(toHex, 0) - channel(fromHex, 0)) * t;
  const opacity = from.veilOpacity + (to.veilOpacity - from.veilOpacity) * t;
  const radius = from.focusRadius + (to.focusRadius - from.focusRadius) * t;
  const isBright = getBackgroundTheme(blend >= 0.5 ? toId : fromId).readability.luminance === "bright";

  const inner = Math.min(width, height) * radius * 0.28;
  const outer = Math.max(width, height) * radius * 0.78;
  const gradient = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    inner,
    width * 0.5,
    height * 0.5,
    outer
  );
  const rgb = `${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}`;
  const centerOp = Math.min(0.66, opacity * (isBright ? 1.05 : 0.96));
  gradient.addColorStop(0, `rgba(${rgb}, ${centerOp})`);
  gradient.addColorStop(0.58, `rgba(${rgb}, ${centerOp * 0.74})`);
  gradient.addColorStop(1, `rgba(${rgb}, ${centerOp * 0.34})`);

  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

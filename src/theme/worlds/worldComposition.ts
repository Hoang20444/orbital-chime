import * as THREE from "three";
import { getBackgroundTheme, type BackgroundThemeId } from "../backgroundThemes.ts";

/** Shared visual budget for every world: the playfield stays quiet while each scene keeps its signature. */
export interface WorldCompositionProfile {
  focusOpacity: number;
  focusRadius: number;
  detailScale: number;
  motionScale: number;
  audioResponse: number;
}

const WORLD_COMPOSITION: Record<BackgroundThemeId, WorldCompositionProfile> = {
  sakura_sanctuary: { focusOpacity: 0.13, focusRadius: 0.76, detailScale: 0.82, motionScale: 0.78, audioResponse: 0.12 },
  vinyl_memories: { focusOpacity: 0.11, focusRadius: 0.74, detailScale: 0.9, motionScale: 0.8, audioResponse: 0.13 },
  abyssal_bloom: { focusOpacity: 0.08, focusRadius: 0.74, detailScale: 0.86, motionScale: 0.78, audioResponse: 0.12 },
  solstice_desert: { focusOpacity: 0.12, focusRadius: 0.78, detailScale: 0.86, motionScale: 0.78, audioResponse: 0.12 },
  winter_letter: { focusOpacity: 0.13, focusRadius: 0.76, detailScale: 0.82, motionScale: 0.74, audioResponse: 0.12 },
  glass_cathedral: { focusOpacity: 0.13, focusRadius: 0.76, detailScale: 0.82, motionScale: 0.78, audioResponse: 0.12 },
  cloud_kingdom: { focusOpacity: 0.14, focusRadius: 0.78, detailScale: 0.84, motionScale: 0.82, audioResponse: 0.12 },
  pixel_paradise: { focusOpacity: 0.1, focusRadius: 0.74, detailScale: 0.88, motionScale: 0.86, audioResponse: 0.1 },
  amber_forest: { focusOpacity: 0.12, focusRadius: 0.76, detailScale: 0.82, motionScale: 0.78, audioResponse: 0.12 },
  celestial_observatory: { focusOpacity: 0.08, focusRadius: 0.74, detailScale: 0.86, motionScale: 0.84, audioResponse: 0.1 },
  paper_dreams: { focusOpacity: 0.13, focusRadius: 0.78, detailScale: 0.9, motionScale: 0.82, audioResponse: 0.1 },
  golden_reverie: { focusOpacity: 0.12, focusRadius: 0.76, detailScale: 0.86, motionScale: 0.8, audioResponse: 0.12 },
  upside_down_city: { focusOpacity: 0.11, focusRadius: 0.76, detailScale: 0.82, motionScale: 0.8, audioResponse: 0.12 },
  liquid_world: { focusOpacity: 0.1, focusRadius: 0.78, detailScale: 0.84, motionScale: 0.72, audioResponse: 0.1 },
  mushroom_valley: { focusOpacity: 0.1, focusRadius: 0.76, detailScale: 0.82, motionScale: 0.74, audioResponse: 0.1 },
  ink_horizon: { focusOpacity: 0.1, focusRadius: 0.78, detailScale: 0.9, motionScale: 0.82, audioResponse: 0.1 },
  neon_afterglow: { focusOpacity: 0.12, focusRadius: 0.74, detailScale: 0.8, motionScale: 0.72, audioResponse: 0.1 },
  clockwork_garden: { focusOpacity: 0.12, focusRadius: 0.76, detailScale: 0.82, motionScale: 0.76, audioResponse: 0.12 },
  floating_kyoto: { focusOpacity: 0.12, focusRadius: 0.78, detailScale: 0.8, motionScale: 0.74, audioResponse: 0.12 },
  kaleidoscope: { focusOpacity: 0.15, focusRadius: 0.68, detailScale: 0.68, motionScale: 0.66, audioResponse: 0.12 },
  last_orbit: { focusOpacity: 0.07, focusRadius: 0.78, detailScale: 0.86, motionScale: 0.78, audioResponse: 0.1 },
  candy_dimension: { focusOpacity: 0.14, focusRadius: 0.74, detailScale: 0.78, motionScale: 0.74, audioResponse: 0.1 },
};

export function getWorldCompositionProfile(id: BackgroundThemeId): WorldCompositionProfile {
  return WORLD_COMPOSITION[id];
}

export function getWorldFocusWashHex(id: BackgroundThemeId): number {
  const luminance = getBackgroundTheme(id).readability.luminance;
  return luminance === "bright" ? 0x263440 : luminance === "dark" ? 0x030811 : 0x101827;
}

export function createWorldFocusWashMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xfffbf5) },
      uOpacity: { value: 0.12 },
      uRadius: { value: 0.76 },
      uAspect: { value: 16 / 9 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uRadius;
      uniform float uAspect;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - vec2(0.5, 0.52)) * vec2(uAspect, 1.0);
        float d = length(p);
        float falloff = 1.0 - smoothstep(uRadius * 0.46, uRadius, d);
        gl_FragColor = vec4(uColor, uOpacity * falloff);
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}

/** Thin only dense, small repeated details; retain the same spatial spread across the scene. */
export function applyWorldDetailBudget(root: THREE.Group, id: BackgroundThemeId): void {
  const density = getWorldCompositionProfile(id).detailScale;
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();

  root.traverse((object) => {
    if (!(object instanceof THREE.InstancedMesh) || object.count < 24) return;
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    if ((object.geometry.boundingSphere?.radius ?? Infinity) > 14) return;

    const sourceCount = object.count;
    const targetCount = Math.max(16, Math.floor(sourceCount * density));
    if (targetCount >= sourceCount) return;

    for (let i = 0; i < targetCount; i++) {
      const sourceIndex = Math.min(sourceCount - 1, Math.floor((i * sourceCount) / targetCount));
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
  });
}

export function drawWorldFocusWash2D(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fromId: BackgroundThemeId,
  toId: BackgroundThemeId,
  blend: number
): void {
  const from = getWorldCompositionProfile(fromId);
  const to = getWorldCompositionProfile(toId);
  const t = Math.max(0, Math.min(1, blend));
  const fromHex = getWorldFocusWashHex(fromId);
  const toHex = getWorldFocusWashHex(toId);
  const channel = (hex: number, shift: number) => ((hex >> shift) & 0xff) / 255;
  const r = channel(fromHex, 16) + (channel(toHex, 16) - channel(fromHex, 16)) * t;
  const g = channel(fromHex, 8) + (channel(toHex, 8) - channel(fromHex, 8)) * t;
  const b = channel(fromHex, 0) + (channel(toHex, 0) - channel(fromHex, 0)) * t;
  const opacity = from.focusOpacity + (to.focusOpacity - from.focusOpacity) * t;
  const radius = from.focusRadius + (to.focusRadius - from.focusRadius) * t;
  const inner = Math.min(width, height) * radius * 0.46;
  const outer = Math.min(width, height) * radius;
  const gradient = ctx.createRadialGradient(width * 0.5, height * 0.52, inner, width * 0.5, height * 0.52, outer);
  const tint = `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;
  gradient.addColorStop(0, tint.replace("rgb(", "rgba(").replace(")", `, ${opacity})`));
  gradient.addColorStop(0.6, tint.replace("rgb(", "rgba(").replace(")", `, ${opacity * 0.56})`));
  gradient.addColorStop(1, tint.replace("rgb(", "rgba(").replace(")", ", 0)"));
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

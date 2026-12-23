import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/**
 * Lightweight 1-pass Vertical Tilt-Shift Optical Depth-of-Field shader.
 * Keeps the central hero marble band razor-sharp while softly blurring the
 * extreme top/bottom edges like a fast telephoto cinema lens (60fps safe).
 */
const TILT_SHIFT_DOF_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1080, 1920) },
    uFocusY: { value: 0.49 },
    uBandHalf: { value: 0.27 },
    uStrength: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uFocusY;
    uniform float uBandHalf;
    uniform float uStrength;
    varying vec2 vUv;

    void main() {
      vec4 center = texture2D(tDiffuse, vUv);
      if (uStrength <= 0.001) {
        gl_FragColor = center;
        return;
      }
      float dist = max(0.0, abs(vUv.y - uFocusY) - uBandHalf);
      float coc = smoothstep(0.0, 0.28, dist) * uStrength;
      if (coc <= 0.002) {
        gl_FragColor = center;
        return;
      }
      vec2 texel = (1.0 / max(vec2(1.0), uResolution)) * (coc * 4.2);
      vec4 sum = center * 0.24;
      sum += texture2D(tDiffuse, vUv + vec2( texel.x,  0.0)) * 0.11;
      sum += texture2D(tDiffuse, vUv + vec2(-texel.x,  0.0)) * 0.11;
      sum += texture2D(tDiffuse, vUv + vec2( 0.0,  texel.y)) * 0.11;
      sum += texture2D(tDiffuse, vUv + vec2( 0.0, -texel.y)) * 0.11;
      sum += texture2D(tDiffuse, vUv + vec2( texel.x,  texel.y) * 0.82) * 0.08;
      sum += texture2D(tDiffuse, vUv + vec2(-texel.x,  texel.y) * 0.82) * 0.08;
      sum += texture2D(tDiffuse, vUv + vec2( texel.x, -texel.y) * 0.82) * 0.08;
      sum += texture2D(tDiffuse, vUv + vec2(-texel.x, -texel.y) * 0.82) * 0.08;
      gl_FragColor = sum;
    }
  `,
};

export class StudioPostFx {
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private dofPass: ShaderPass;
  private renderTarget: THREE.WebGLRenderTarget;

  constructor(
    renderer: THREE.WebGLRenderer,
    skyScene: THREE.Scene,
    skyCamera: THREE.Camera,
    mainScene: THREE.Scene,
    mainCamera: THREE.Camera,
    width: number,
    height: number
  ) {
    const safeW = Math.max(2, Math.round(width));
    const safeH = Math.max(2, Math.round(height));
    const maxSamples = (renderer.capabilities as { maxSamples?: number }).maxSamples ?? 4;
    this.renderTarget = new THREE.WebGLRenderTarget(safeW, safeH, {
      type: THREE.HalfFloatType,
      samples: Math.min(4, maxSamples),
    });
    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(safeW, safeH);

    const skyPass = new RenderPass(skyScene, skyCamera);
    skyPass.clear = true;
    skyPass.clearDepth = true;
    this.composer.addPass(skyPass);

    const mainPass = new RenderPass(mainScene, mainCamera);
    mainPass.clear = false;
    mainPass.clearDepth = true;
    this.composer.addPass(mainPass);

    // Selective HDR Bloom at half resolution (visually identical soft glow at 4x lower GPU fill cost)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(2, Math.floor(safeW * 0.5)), Math.max(2, Math.floor(safeH * 0.5))),
      0.38,
      0.52,
      1.06
    );
    this.composer.addPass(this.bloomPass);

    this.dofPass = new ShaderPass(TILT_SHIFT_DOF_SHADER);
    this.dofPass.uniforms.uResolution.value.set(safeW, safeH);
    this.composer.addPass(this.dofPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);
  }

  public setParams(opts: {
    bloomStrength: number;
    bloomThreshold?: number;
    dofStrength: number;
    focusY?: number;
  }): void {
    this.bloomPass.strength = opts.bloomStrength;
    this.bloomPass.enabled = opts.bloomStrength > 0.005;
    if (opts.bloomThreshold !== undefined) {
      this.bloomPass.threshold = opts.bloomThreshold;
    }
    this.dofPass.uniforms.uStrength.value = opts.dofStrength;
    this.dofPass.enabled = opts.dofStrength > 0.005;
    if (opts.focusY !== undefined) {
      this.dofPass.uniforms.uFocusY.value = opts.focusY;
    }
  }

  public resize(width: number, height: number, pixelRatio: number): void {
    const safeW = Math.max(2, Math.round(width));
    const safeH = Math.max(2, Math.round(height));
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(safeW, safeH);
    this.bloomPass.resolution.set(
      Math.max(2, Math.floor(safeW * 0.5)),
      Math.max(2, Math.floor(safeH * 0.5))
    );
    this.dofPass.uniforms.uResolution.value.set(safeW * pixelRatio, safeH * pixelRatio);
  }

  public render(): void {
    this.composer.render();
  }

  public dispose(): void {
    this.bloomPass.dispose();
    this.dofPass.dispose();
    this.composer.dispose();
    this.renderTarget.dispose();
  }
}

import * as THREE from "three";

/**
 * Shared compact GLSL hash + gradient noise helpers for procedural PBR shaders.
 * NOTE: Always use block comments inside GLSL template literals so minification
 * or single-line concatenation never comments out shader code.
 */
const GLSL_NOISE_HELPERS = /* glsl */ `
float ocHash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float ocHash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float ocVNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = ocHash21(i);
  float b = ocHash21(i + vec2(1.0, 0.0));
  float c = ocHash21(i + vec2(0.0, 1.0));
  float d = ocHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float ocFbm2(vec2 p) {
  float v = 0.0;
  float a = 0.56;
  for (int i = 0; i < 3; i++) {
    v += ocVNoise2(p) * a;
    p = p * 2.03 + vec2(17.1, 31.7);
    a *= 0.48;
  }
  return v;
}
`;

export interface ConductorMetalOptions {
  /** Base hex color interpreted as linear F0 conductor tint */
  f0Hex: number;
  /** Base roughness (0.09 polished, 0.24 brushed, 0.34 aged) */
  baseRoughness?: number;
  /** Hairline brushed streak strength */
  brushedStrength?: number;
  /** Deterministic per-object seed */
  seed?: number;
}

/**
 * Patches a MeshPhysicalMaterial into a true physical conductor following the
 * `3d-metal-material` skill:
 * - metalness = 1.0, zero clearcoat plastic shell
 * - Linear F0 reflectance color
 * - Layered micro-scratches, low-frequency fingerprints/smears, and fine grain
 *   modulated directly into `roughnessFactor` with `fwidth` footprint antialiasing
 * - Anisotropic highlight streaks aligned along the bar axis (X)
 */
export function applyConductorMetalShader(
  mat: THREE.MeshPhysicalMaterial,
  opts: ConductorMetalOptions
): void {
  const f0 = new THREE.Color(opts.f0Hex);
  const linR = Math.pow(f0.r, 1.0);
  const linG = Math.pow(f0.g, 1.0);
  const linB = Math.pow(f0.b, 1.0);
  mat.color.setRGB(
    Math.min(1, Math.max(0.18, linR)),
    Math.min(1, Math.max(0.18, linG)),
    Math.min(1, Math.max(0.18, linB)),
    THREE.LinearSRGBColorSpace
  );
  mat.metalness = 1.0;
  mat.roughness = opts.baseRoughness ?? 0.22;
  mat.clearcoat = 0.0;
  mat.anisotropy = 0.82;
  mat.anisotropyRotation = 0.0;

  const brushed = opts.brushedStrength ?? 0.85;
  const seed = opts.seed ?? 1.37;

  mat.customProgramCacheKey = () => "oc-conductor-metal-v2";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOcMetalSeed = { value: seed };
    shader.uniforms.uOcBrushed = { value: brushed };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcObjPos;
        varying vec3 vOcObjNormal;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vOcObjPos = position;
        vOcObjNormal = normalize(normal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcObjPos;
        varying vec3 vOcObjNormal;
        uniform float uOcMetalSeed;
        uniform float uOcBrushed;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        #include <roughnessmap_fragment>
        {
          vec3 p = vOcObjPos * 0.045 + vec3(uOcMetalSeed * 3.17, uOcMetalSeed * 1.43, 0.0);
          float fw = max(length(dFdx(p)), length(dFdy(p)));

          /* Low-frequency satin smear / fingerprint handling variation */
          float smear = (ocFbm2(p.xy * 1.6 + vec2(p.z * 0.9, 0.0)) - 0.5) * 0.13;

          /* Hairline brushed streaks aligned along bar axis X, faded by pixel footprint */
          vec2 streakCoord = vec2(p.x * 1.6, (p.y + p.z * 0.85) * 44.0);
          float streakFade = 1.0 - smoothstep(0.15, 0.85, fw * 32.0);
          float streakA = ocVNoise2(streakCoord) - 0.5;
          float streakB = ocVNoise2(streakCoord * vec2(2.3, 2.7) + 9.4) - 0.5;
          float streaks = (streakA * 0.65 + streakB * 0.35) * 0.22 * uOcBrushed * streakFade;

          /* Two subtle cross-angles of micro-scratches */
          float scratchFade = 1.0 - smoothstep(0.15, 0.8, fw * 42.0);
          vec2 sc1 = vec2(p.x * 0.7 + p.y * 0.7, -p.x * 0.7 + p.y * 0.7);
          float scLine = smoothstep(0.86, 0.96, ocVNoise2(vec2(sc1.x * 2.2, sc1.y * 28.0)));
          float scratch = scLine * 0.16 * scratchFade;

          /* Micro grain */
          float grainFade = 1.0 - smoothstep(0.12, 0.75, fw * 60.0);
          float grain = (ocVNoise2(p.xy * 55.0 + p.z * 19.0) - 0.5) * 0.04 * grainFade;

          /* Crisp bevel arris wear catches a cleaner highlight */
          vec3 an = abs(normalize(vOcObjNormal));
          float edgeK = 1.0 - max(an.x, max(an.y, an.z));
          float bevelPolish = -edgeK * 0.055;

          roughnessFactor = clamp(roughnessFactor + smear + streaks + scratch + grain + bevelPolish, 0.07, 0.78);
        }
        `
      );
  };
  mat.needsUpdate = true;
}

export interface TonewoodOptions {
  /** Pale earlywood color hex */
  paleHex: number;
  /** Dark latewood color hex */
  darkHex: number;
  /** Base satin roughness */
  baseRoughness?: number;
  /** Unique per-bar seed so no two tonewood bars repeat identical grain */
  seed?: number;
}

/**
 * Patches a MeshPhysicalMaterial into object-space procedural tonewood
 * following the `3d-wood-material` skill:
 * - Object-space growth rings + cathedral grain + pores + medullary rays
 * - Grain-coupled roughness (pores rougher, latewood slightly rougher, rays glossier)
 * - Automatic matte end-grain cellular transition on cut ends (`pow(|n.x|, 6.0)`)
 * - Screen-footprint `fwidth` antialiasing to eliminate shimmer and moire at distance
 * - Zero UV seams or repeating photo tiles
 */
export function applyTonewoodShader(
  mat: THREE.MeshPhysicalMaterial,
  opts: TonewoodOptions
): void {
  const pale = new THREE.Color(opts.paleHex);
  const dark = new THREE.Color(opts.darkHex);
  mat.color.setHex(0xffffff);
  mat.map = null;
  mat.roughness = Math.max(0.44, opts.baseRoughness ?? 0.54);
  mat.metalness = 0.0;
  mat.ior = 1.44;
  mat.specularIntensity = 0.68;
  mat.clearcoat = 0.18;
  mat.clearcoatRoughness = 0.42;

  const seed = opts.seed ?? 3.19;

  mat.customProgramCacheKey = () => "oc-tonewood-v2";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWoodPale = { value: pale };
    shader.uniforms.uWoodDark = { value: dark };
    shader.uniforms.uWoodSeed = { value: seed };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcWoodPos;
        varying vec3 vOcWoodNormal;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vOcWoodPos = position;
        vOcWoodNormal = normalize(normal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcWoodPos;
        varying vec3 vOcWoodNormal;
        uniform vec3 uWoodPale;
        uniform vec3 uWoodDark;
        uniform float uWoodSeed;
        ${GLSL_NOISE_HELPERS}

        struct OcWoodSample {
          vec3 albedo;
          float roughMul;
          float height;
        };

        OcWoodSample sampleOcWood(vec3 objPos, vec3 objNorm) {
          /* Scale to real-world timber coordinates with bar-axis X as log axis */
          vec3 p = objPos * 0.028 + vec3(uWoodSeed * 5.71, uWoodSeed * 1.93, uWoodSeed * 2.37);
          float along = p.x;
          vec2 cross2 = vec2(p.y, p.z);

          float endgrain = pow(abs(normalize(objNorm).x), 6.0);

          /* Slow wandering pith for authentic cathedral arcs */
          vec2 drift = vec2(
            ocFbm2(vec2(along * 0.32, uWoodSeed * 0.7)) - 0.5,
            ocFbm2(vec2(along * 0.28 + 11.3, uWoodSeed * 1.3)) - 0.5
          ) * 0.72;
          float offAxis = 0.44 + fract(uWoodSeed * 0.37) * 0.65;
          float radius = length((cross2 + vec2(-drift.x, offAxis + drift.y)) * vec2(1.0, 0.58));

          float wobble = (ocFbm2(vec2(along * 0.55, radius * 2.2)) - 0.5) * 1.15;
          float growth = radius * 11.5 + wobble;
          float ringId = floor(growth);
          float phase = fract(growth);
          float fwGrowth = fwidth(growth);
          float ringFade = 1.0 - smoothstep(0.18, 0.72, fwGrowth);

          float annual = ocHash21(vec2(ringId, uWoodSeed * 7.0));
          float lateW = 0.08 + annual * 0.22;
          float lateRaw = smoothstep(0.92 - lateW, 0.965 - lateW, phase) * (1.0 - smoothstep(0.965, 1.0, phase));
          float late = mix(lateW * 0.5, lateRaw, ringFade);
          float early = mix(0.35, smoothstep(0.05, 0.65, phase) * (1.0 - lateRaw), ringFade);

          /* Vessels / pores (streaks on side grain, open cells on end grain) */
          vec2 poreUV = mix(vec2(growth * 3.8, along * 5.5), cross2 * 34.0, endgrain);
          float fwPore = max(length(dFdx(poreUV)), length(dFdy(poreUV)));
          float poreFade = 1.0 - smoothstep(0.2, 0.85, fwPore);
          float pores = smoothstep(0.62, 0.78, ocVNoise2(poreUV)) * poreFade;

          /* Fine longitudinal wood fibres */
          vec2 fibUV = vec2(growth * 8.5, along * 1.8);
          float fwFib = max(length(dFdx(fibUV)), length(dFdy(fibUV)));
          float fibFade = 1.0 - smoothstep(0.2, 0.85, fwFib);
          float fibres = (ocVNoise2(fibUV) - 0.5) * (1.0 - endgrain * 0.75) * fibFade;

          /* Subtle glossy medullary rays crossing the rings */
          vec2 rayUV = vec2(cross2.x * 5.5 + cross2.y * 3.2, along * 22.0);
          float fwRay = max(length(dFdx(rayUV)), length(dFdy(rayUV)));
          float rayFade = 1.0 - smoothstep(0.2, 0.85, fwRay);
          float rays = smoothstep(0.68, 0.84, ocVNoise2(rayUV)) * (1.0 - endgrain) * rayFade;

          float broad = ocFbm2(vec2(along * 0.6, cross2.x * 2.1 + cross2.y * 1.7));

          float tone = 0.10 + late * 0.42 + early * 0.08 + pores * 0.24 - fibres * 0.14 + (broad - 0.5) * 0.22;
          vec3 col = mix(uWoodPale, uWoodDark, clamp(tone, 0.04, 0.88));
          col = mix(col, uWoodPale * 1.12, rays * 0.22);
          col *= (0.93 + annual * 0.09);

          /* End grain absorbs more oil and reads slightly darker & matte */
          col *= (1.0 - endgrain * (0.09 + pores * 0.12));

          float roughMul = 0.90 + late * 0.13 + pores * 0.19 + (broad - 0.5) * 0.16 - rays * 0.08 + endgrain * 0.16;
          float height = -pores * 0.42 + fibres * 0.10 + late * 0.08;

          OcWoodSample res;
          res.albedo = col;
          res.roughMul = clamp(roughMul, 0.62, 1.38);
          res.height = height;
          return res;
        }
        `
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        #include <map_fragment>
        OcWoodSample ocW = sampleOcWood(vOcWoodPos, vOcWoodNormal);
        diffuseColor.rgb *= ocW.albedo;
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * ocW.roughMul, 0.36, 0.98);
        `
      );
  };
  mat.needsUpdate = true;
}

export interface WashiPaperOptions {
  /** Base paper stock hex tint */
  tintHex: number;
  /** Back-lit warm transmission color hex */
  backLightHex?: number;
  /** Back-lit transmission strength (0..1) */
  translucency?: number;
  /** Warm aged edge / foxing intensity */
  edgeToast?: number;
  /** Seed for fibre variation */
  seed?: number;
  /** Side rendering */
  side?: THREE.Side;
}

/**
 * Builds a tactile washi / cotton-rag paper MeshPhysicalMaterial following
 * the `3d-paper-material` skill:
 * - Domain-warped & locally rotated multi-scale kozo fibre lattice
 * - Pulp formation cloud variation + rounded organic bark flecks
 * - Formation-driven back-lit translucency (thin spots glow warmly, fibre bundles hold light back)
 * - Soft toasted paper edges and velvety matte roughness (0.92+) with gentle sheen
 */
export function createWashiPaperMaterial(
  opts: WashiPaperOptions
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: opts.tintHex,
    roughness: 0.93,
    metalness: 0.0,
    sheen: 0.36,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color(opts.backLightHex ?? 0xfff2dc),
    side: opts.side ?? THREE.FrontSide,
  });

  const backCol = new THREE.Color(opts.backLightHex ?? 0xffd79e);
  const translucency = opts.translucency ?? 0.34;
  const edgeToast = opts.edgeToast ?? 0.26;
  const seed = opts.seed ?? 4.13;

  mat.customProgramCacheKey = () => "oc-washi-paper-v2";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPaperBackCol = { value: backCol };
    shader.uniforms.uPaperTrans = { value: translucency };
    shader.uniforms.uPaperToast = { value: edgeToast };
    shader.uniforms.uPaperSeed = { value: seed };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcPaperPos;
        varying vec2 vOcPaperUv;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vOcPaperPos = position;
        vOcPaperUv = uv;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcPaperPos;
        varying vec2 vOcPaperUv;
        uniform vec3 uPaperBackCol;
        uniform float uPaperTrans;
        uniform float uPaperToast;
        uniform float uPaperSeed;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        #include <map_fragment>
        float ocPaperForm = 0.5;
        float ocPaperFibre = 0.0;
        float ocPaperFleck = 0.0;
        {
          vec2 q = vOcPaperPos.xy * 0.0085 + vec2(uPaperSeed * 2.3, uPaperSeed * 4.1);
          float fw = max(length(dFdx(q)), length(dFdy(q)));
          float detailFade = 1.0 - smoothstep(0.06, 0.35, fw * 16.0);

          /* Formation clouds (thin/thick pulp density) */
          ocPaperForm = ocFbm2(q * 2.8);

          /* Domain-warped rotated kozo fibre lattice */
          vec2 warp = vec2(ocVNoise2(q * 3.1) - 0.5, ocVNoise2(q * 3.1 + 7.4) - 0.5) * 0.14;
          float ang = (ocVNoise2(q * 2.1 + 3.2) - 0.5) * 1.42;
          float ca = cos(ang);
          float sa = sin(ang);
          vec2 rq = mat2(ca, -sa, sa, ca) * (q + warp);

          float fA = 1.0 - abs(ocVNoise2(rq * vec2(2.4, 34.0)) * 2.0 - 1.0);
          float fB = 1.0 - abs(ocVNoise2(rq * vec2(28.0, 2.8) + 5.7) * 2.0 - 1.0);
          float fFine = 1.0 - abs(ocVNoise2(rq * vec2(6.5, 76.0) + 11.2) * 2.0 - 1.0);
          ocPaperFibre = (pow(fA, 3.0) * 0.45 + pow(fB, 3.0) * 0.35 + pow(fFine, 4.0) * 0.25) * detailFade;

          /* Rounded organic bark flecks */
          vec2 cell = floor(q * 18.0);
          vec2 cf = fract(q * 18.0) - 0.5;
          float hasFleck = step(0.92, ocHash21(cell + uPaperSeed));
          ocPaperFleck = hasFleck * smoothstep(0.46, 0.12, length(cf * vec2(1.0, 1.85))) * detailFade;

          /* Subtle tooth & formation tonal modulation */
          float tooth = (ocVNoise2(q * 95.0) - 0.5) * 0.055 * detailFade;
          vec3 fibreTint = mix(vec3(0.95, 0.93, 0.89), vec3(1.04, 1.02, 0.98), ocPaperForm);
          diffuseColor.rgb *= fibreTint;
          diffuseColor.rgb += vec3(ocPaperFibre * 0.055 + tooth);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.35, 0.25), ocPaperFleck * 0.48);

          /* Warm toasted deckle upper edge aging */
          float edgeBand = smoothstep(0.86, 1.0, vOcPaperUv.y) * uPaperToast;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.78, 0.64), edgeBand);
        }
        `
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `
        #include <emissivemap_fragment>
        {
          /* Formation-driven back-lit translucency: thin spots transmit warm light, thick fibres block it */
          float tr = clamp(0.72 + (0.5 - ocPaperForm) * 0.85 - ocPaperFibre * 0.28 - ocPaperFleck * 0.55, 0.12, 1.15);
          totalEmissiveRadiance += uPaperBackCol * tr * uPaperTrans;
        }
        `
      );
  };

  return mat;
}

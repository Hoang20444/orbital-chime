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

export const MAX_REFLECTED_MARBLES = 6;

export interface MarbleReflectionUniforms {
  uMarblePos: { value: THREE.Vector3[] };
  uMarbleColor: { value: THREE.Color[] };
  uMarbleRadius: { value: number[] };
  uMarbleCount: { value: number };
}

export function createMarbleReflectionUniforms(): MarbleReflectionUniforms {
  const pos: THREE.Vector3[] = [];
  const col: THREE.Color[] = [];
  const rad: number[] = [];
  for (let i = 0; i < MAX_REFLECTED_MARBLES; i++) {
    pos.push(new THREE.Vector3(0, 0, -9999));
    col.push(new THREE.Color(0xffcc48));
    rad.push(8.8);
  }
  return {
    uMarblePos: { value: pos },
    uMarbleColor: { value: col },
    uMarbleRadius: { value: rad },
    uMarbleCount: { value: 0 },
  };
}

export interface MarbleReflectionOptions {
  /** Reflection strength (0.0..1.5); higher on mirror-lacquer crystal & porcelain */
  strength: number;
  /** Gloss roughness controlling reflected orb sharpness (0.04 mirror .. 0.6 satin) */
  roughness: number;
}

/**
 * Composes real-time glossy mirror reflections + proximity specular glow of
 * approaching luminous marbles directly onto any MeshPhysicalMaterial via
 * `onBeforeCompile` (preserving any prior shader hook like conductor/tonewood).
 */
export function applyMarbleReflectionShader(
  mat: THREE.MeshPhysicalMaterial,
  sharedUniforms: MarbleReflectionUniforms,
  opts: MarbleReflectionOptions
): void {
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);
  const strength = opts.strength;
  const reflectRough = Math.max(0.02, Math.min(0.85, opts.roughness));

  mat.customProgramCacheKey = () =>
    `${prevKey ? prevKey() : "std"}-oc-marble-refl-v1`;

  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uMarblePos = sharedUniforms.uMarblePos;
    shader.uniforms.uMarbleColor = sharedUniforms.uMarbleColor;
    shader.uniforms.uMarbleRadius = sharedUniforms.uMarbleRadius;
    shader.uniforms.uMarbleCount = sharedUniforms.uMarbleCount;
    shader.uniforms.uOcReflectStrength = { value: strength };
    shader.uniforms.uOcReflectRough = { value: reflectRough };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcReflWorldPos;
        varying vec3 vOcReflWorldNormal;
        `
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        #include <project_vertex>
        vOcReflWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vOcReflWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcReflWorldPos;
        varying vec3 vOcReflWorldNormal;
        uniform vec3 uMarblePos[${MAX_REFLECTED_MARBLES}];
        uniform vec3 uMarbleColor[${MAX_REFLECTED_MARBLES}];
        uniform float uMarbleRadius[${MAX_REFLECTED_MARBLES}];
        uniform int uMarbleCount;
        uniform float uOcReflectStrength;
        uniform float uOcReflectRough;
        `
      )
      .replace(
        "#include <tonemapping_fragment>",
        /* glsl */ `
        {
          if (uOcReflectStrength > 0.001) {
            vec3 rN = normalize(vOcReflWorldNormal);
            if (!gl_FrontFacing) rN = -rN;
            vec3 rV = normalize(cameraPosition - vOcReflWorldPos);
            vec3 rRefl = normalize(reflect(-rV, rN));
            float rNdv = clamp(dot(rN, rV), 0.0, 1.0);
            float rFresnel = mix(0.28, 1.0, pow(1.0 - rNdv, 2.6));
            float rGlossAmt = clamp(1.0 - uOcReflectRough * 2.2, 0.0, 1.0);

            /* 1. Anti-milkiness pure jewel-lacquer chroma & mirror clearcoat polish */
            float rLuma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            gl_FragColor.rgb = max(vec3(0.0), mix(vec3(rLuma), gl_FragColor.rgb, 1.0 + 0.28 * rGlossAmt));
            /* Sleek glossy clearcoat sheen sweep across flat bar faces & bevels (never washes face white) */
            float rSweepCoord = dot(rRefl, normalize(vec3(-0.42, 0.78, 0.46))) + dot(vOcReflWorldPos.xy, vec2(0.0042, 0.0056));
            float rStudioBand = smoothstep(0.76, 0.98, 0.5 + 0.5 * sin(rSweepCoord * 3.4));
            float rEdgeGlint = pow(1.0 - rNdv, 3.6) * smoothstep(0.15, 0.88, dot(rN, normalize(vec3(-0.35, 0.82, 0.45))));
            gl_FragColor.rgb *= mix(1.0, 0.80 + 0.24 * rNdv, rGlossAmt * 0.62);
            gl_FragColor.rgb += vec3(1.0, 0.99, 0.97) * (rStudioBand * 0.11 * rFresnel + rEdgeGlint * 0.22) * rGlossAmt * uOcReflectStrength;

            /* 2. Real-time focused mirror reflection of approaching luminous marbles */
            if (uMarbleCount > 0) {
              float rSpecExp = mix(112.0, 26.0, uOcReflectRough);
              vec3 marbleReflAccum = vec3(0.0);
              float marbleMaskAccum = 0.0;

              for (int mi = 0; mi < ${MAX_REFLECTED_MARBLES}; mi++) {
                if (mi >= uMarbleCount) break;
                vec3 rL = uMarblePos[mi] - vOcReflWorldPos;
                float rDist = length(rL);
                if (rDist > 260.0) continue;

                float rHgt = dot(rN, rL);
                float rAbove = smoothstep(-14.0, 8.0, rHgt);
                if (rAbove <= 0.001) continue;

                float rProx = smoothstep(260.0, 12.0, rDist) * rAbove;
                float rOrb = max(6.5, uMarbleRadius[mi]);

                /* Exact 3D mirror-ray reflection (razor-sharp on bevels & aligned faces) */
                float rRayT = max(0.0, dot(rL, rRefl));
                float rPerp = length(rL - rRefl * rRayT);
                float rSharp = rOrb * (0.95 + uOcReflectRough * 0.85) + rDist * 0.024;
                float rOrbImg = smoothstep(rSharp * 1.45, rSharp * 0.22, rPerp);
                float rOrbCore = smoothstep(rSharp * 0.65, rSharp * 0.08, rPerp);

                /* Focused glossy clearcoat orb reflection gliding inside the bar face */
                float rPosH = max(0.0, rHgt);
                vec3 rVtan = rV - rN * dot(rV, rN);
                vec3 rTanOffset = (rL - rN * rHgt) - rVtan * clamp(rPosH * 0.18, 0.0, 18.0);
                float rTanDist = length(rTanOffset);
                float rFootRad = rOrb * (0.72 + uOcReflectRough * 0.85) + rPosH * (0.09 + uOcReflectRough * 0.24);
                float rCloseGain = smoothstep(210.0, 10.0, rDist);
                float rGlossHalo = exp(-(rTanDist * rTanDist) / (2.0 * (rFootRad * 1.38) * (rFootRad * 1.38))) * rCloseGain;
                float rGlossOrb = smoothstep(rFootRad * 1.18, rFootRad * 0.20, rTanDist) * smoothstep(175.0, 10.0, rDist);
                float rGlossCore = smoothstep(rFootRad * 0.56, rFootRad * 0.08, rTanDist) * smoothstep(140.0, 10.0, rDist);

                /* Crisp bevel specular catch from the approaching orb */
                vec3 rLdir = rL / max(rDist, 0.001);
                vec3 rH = normalize(rLdir + rV);
                float rNdl = max(dot(rN, rLdir), 0.0);
                float rSpec = pow(max(dot(rN, rH), 0.0), rSpecExp) * (0.35 + 0.65 * rNdl);

                vec3 mCol = uMarbleColor[mi];
                float reflIntensity = (
                  rFresnel * rOrbImg * 1.85 +
                  rGlossOrb * (1.42 + 0.45 * rFresnel) +
                  rGlossHalo * 0.36 +
                  rSpec * 0.85
                ) * rProx * uOcReflectStrength;

                float coreIntensity = (
                  rFresnel * rOrbCore * 1.35 +
                  rGlossCore * 1.22 +
                  rSpec * 0.42
                ) * rProx * uOcReflectStrength;

                marbleReflAccum += mCol * reflIntensity + vec3(1.0, 0.98, 0.90) * coreIntensity;
                marbleMaskAccum = max(marbleMaskAccum, clamp((rGlossOrb * 0.52 + rOrbImg * 0.55) * rProx, 0.0, 0.52));
              }

              /* Darken underlying lacquer slightly beneath the crisp mirror-orb spot for authentic clearcoat depth */
              gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - marbleMaskAccum * 0.36 * rGlossAmt) + marbleReflAccum;
            }
          }
        }
        #include <tonemapping_fragment>
        `
      );
  };
  mat.needsUpdate = true;
}

export interface GlossyMarbleUniforms {
  uOrbCoreColor: { value: THREE.Color };
  uOrbShadowColor: { value: THREE.Color };
  uOrbRimColor: { value: THREE.Color };
  uOrbGlossStrength: { value: number };
  uOrbCausticStrength: { value: number };
}

export function createGlossyMarbleUniforms(): GlossyMarbleUniforms {
  return {
    uOrbCoreColor: { value: new THREE.Color(0xffc942) },
    uOrbShadowColor: { value: new THREE.Color(0x6e2200) },
    uOrbRimColor: { value: new THREE.Color(0xfff4d6) },
    uOrbGlossStrength: { value: 1.0 },
    uOrbCausticStrength: { value: 0.78 },
  };
}

/**
 * Enhances the marble's MeshPhysicalMaterial with razor-sharp photographic studio
 * softbox reflections, deep 3D spherical curvature, internal caustic glow, and a
 * crisp Fresnel glass rim so the orb has the same jewel-glossy finish as the bars.
 */
export function applyGlossyMarbleShader(
  mat: THREE.MeshPhysicalMaterial,
  uniforms: GlossyMarbleUniforms
): void {
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey?.bind(mat);

  mat.customProgramCacheKey = () =>
    `${prevKey ? prevKey() : "std"}-oc-glossy-marble-v1`;

  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uOrbCoreColor = uniforms.uOrbCoreColor;
    shader.uniforms.uOrbShadowColor = uniforms.uOrbShadowColor;
    shader.uniforms.uOrbRimColor = uniforms.uOrbRimColor;
    shader.uniforms.uOrbGlossStrength = uniforms.uOrbGlossStrength;
    shader.uniforms.uOrbCausticStrength = uniforms.uOrbCausticStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcOrbWorldPos;
        varying vec3 vOcOrbWorldNormal;
        `
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        #include <project_vertex>
        vOcOrbWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vOcOrbWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcOrbWorldPos;
        varying vec3 vOcOrbWorldNormal;
        uniform vec3 uOrbCoreColor;
        uniform vec3 uOrbShadowColor;
        uniform vec3 uOrbRimColor;
        uniform float uOrbGlossStrength;
        uniform float uOrbCausticStrength;
        `
      )
      .replace(
        "#include <tonemapping_fragment>",
        /* glsl */ `
        {
          vec3 oN = normalize(vOcOrbWorldNormal);
          if (!gl_FrontFacing) oN = -oN;
          vec3 oV = normalize(cameraPosition - vOcOrbWorldPos);
          vec3 oR = normalize(reflect(-oV, oN));
          float oNdv = clamp(dot(oN, oV), 0.0, 1.0);
          float oFresnel = pow(1.0 - oNdv, 3.0);

          /* Preserve rich jewel-lacquer chroma (resist cream washout under ACES Filmic) */
          float oLuma = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          gl_FragColor.rgb = max(vec3(0.0), mix(vec3(oLuma), gl_FragColor.rgb, 1.42));

          /* Grounded 3D spherical curvature shadow crescent (opposite upper-left studio key) */
          vec3 keyDir = normalize(vec3(-0.46, 0.62, 0.64));
          float keyNdl = dot(oN, keyDir);
          float shadowBand = smoothstep(0.26, -0.56, keyNdl);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uOrbShadowColor * 0.68, shadowBand * 0.68);

          /* Focused internal glass caustic refraction glow along lower-right curve */
          vec3 causticDir = normalize(vec3(0.38, -0.52, 0.76));
          float causticSpot = pow(max(dot(oN, causticDir), 0.0), 3.6) * smoothstep(0.1, 0.72, oNdv);
          gl_FragColor.rgb += uOrbCoreColor * (causticSpot * 0.72) * uOrbCausticStrength;

          /* Primary razor-crisp curved studio softbox reflection (upper-left crown catchlight) */
          vec3 winDir1 = normalize(vec3(-0.44, 0.56, 0.70));
          float winDot1 = dot(oR, winDir1);
          float winCard1 = smoothstep(0.932, 0.964, winDot1);
          vec3 oH1 = normalize(keyDir + oV);
          float specPin1 = pow(max(dot(oN, oH1), 0.0), 190.0);

          /* Secondary studio fill highlight (lower-right edge reflection) */
          vec3 winDir2 = normalize(vec3(0.58, -0.34, 0.74));
          float winCard2 = smoothstep(0.94, 0.974, dot(oR, winDir2));
          vec3 fillDir = normalize(vec3(0.55, -0.38, 0.74));
          vec3 oH2 = normalize(fillDir + oV);
          float specPin2 = pow(max(dot(oN, oH2), 0.0), 90.0);

          /* Mirror-polish studio reflection catchlights + crisp Fresnel crystal rim */
          gl_FragColor.rgb += vec3(1.0, 0.995, 0.98) * (
            winCard1 * 1.55 +
            specPin1 * 2.25 +
            winCard2 * 0.48 +
            specPin2 * 0.45
          ) * uOrbGlossStrength;
          gl_FragColor.rgb += uOrbRimColor * (oFresnel * 0.82) * uOrbGlossStrength;
        }
        #include <tonemapping_fragment>
        `
      );
  };
  mat.needsUpdate = true;
}

/**
 * Photorealistic Cat's-Eye Glass Swirl Marble shader (Cycles-style):
 * Transparent crystal glass shell (IOR 1.52) with refracted 3D magenta,
 * cyan & royal-cobalt internal swirl ribbons that shift with real parallax
 * and rotate naturally with marble angular velocity.
 */
export type GlassSwirlVariant = "magenta_cyan" | "emerald_gold" | "cobalt_teal" | "coral_ember";

export function applyGlassSwirlMarbleShader(
  mat: THREE.MeshPhysicalMaterial,
  variant: GlassSwirlVariant = "magenta_cyan"
): void {
  mat.customProgramCacheKey = () => `oc-glass-swirl-marble-v2-${variant}`;
  const paletteGlsl =
    variant === "coral_ember"
      ? `
          vec3 glassBase = vec3(0.76, 0.56, 0.50);
          vec3 colRibA   = vec3(0.98, 0.24, 0.14);
          vec3 colRibB   = vec3(0.84, 0.08, 0.06);
          vec3 colRibC   = vec3(1.00, 0.58, 0.16);
          vec3 rimTint   = vec3(1.00, 0.80, 0.72);
          vec3 caustTint = vec3(1.00, 0.44, 0.26);
      `
      : variant === "emerald_gold"
      ? `
          vec3 glassBase = vec3(0.68, 0.71, 0.66);
          vec3 colRibA   = vec3(0.18, 0.64, 0.12);
          vec3 colRibB   = vec3(0.05, 0.38, 0.12);
          vec3 colRibC   = vec3(0.90, 0.74, 0.10);
          vec3 rimTint   = vec3(0.84, 0.87, 0.82);
          vec3 caustTint = vec3(0.74, 0.88, 0.56);
      `
      : variant === "cobalt_teal"
        ? `
          vec3 glassBase = vec3(0.66, 0.70, 0.73);
          vec3 colRibA   = vec3(0.05, 0.34, 0.78);
          vec3 colRibB   = vec3(0.04, 0.20, 0.58);
          vec3 colRibC   = vec3(0.12, 0.74, 0.80);
          vec3 rimTint   = vec3(0.80, 0.86, 0.90);
          vec3 caustTint = vec3(0.54, 0.82, 0.94);
      `
        : `
          vec3 glassBase = vec3(0.18, 0.24, 0.34);
          vec3 colRibA   = vec3(0.88, 0.08, 0.48);
          vec3 colRibB   = vec3(0.06, 0.24, 0.84);
          vec3 colRibC   = vec3(0.06, 0.68, 0.86);
          vec3 rimTint   = vec3(0.66, 0.76, 0.88);
          vec3 caustTint = vec3(0.48, 0.72, 0.94);
      `;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vSwirlLocalPos;
        varying vec3 vSwirlWorldPos;
        varying vec3 vSwirlWorldNormal;
        varying mat3 vSwirlInvModel;
        `
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        #include <project_vertex>
        vSwirlLocalPos = normalize(position);
        vSwirlWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vSwirlWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vSwirlInvModel = transpose(mat3(modelMatrix));
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vSwirlLocalPos;
        varying vec3 vSwirlWorldPos;
        varying vec3 vSwirlWorldNormal;
        varying mat3 vSwirlInvModel;
        ${GLSL_NOISE_HELPERS}
        `
      )
      .replace(
        "#include <tonemapping_fragment>",
        /* glsl */ `
        {
          vec3 N = normalize(vSwirlWorldNormal);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(cameraPosition - vSwirlWorldPos);
          vec3 R = reflect(-V, N);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, 3.0);

          /* Snell refraction ray into internal glass core in marble local space */
          vec3 refrW = refract(-V, N, 0.66);
          vec3 refrL = normalize(vSwirlInvModel * refrW);
          vec3 p = normalize(vSwirlLocalPos) + refrL * (0.44 * ndv);

          /* Twisted 3D cat's-eye ribbons */
          float twist = p.y * 3.4 + ocFbm2(p.xz * 2.2) * 1.45;
          float cT = cos(twist);
          float sT = sin(twist);
          vec2 tp = vec2(p.x * cT - p.z * sT, p.x * sT + p.z * cT);

          float ribbonA = exp(-abs(tp.x - 0.14 * sin(p.y * 4.2)) * 5.6);
          float ribbonB = exp(-abs(tp.y + 0.18 * cos(p.y * 3.6 + 1.2)) * 5.0);
          float ribbonC = exp(-abs((tp.x + tp.y) * 0.72 - 0.12) * 6.2);

          ${paletteGlsl}

          vec3 coreCol = glassBase;
          coreCol = mix(coreCol, colRibB, clamp(ribbonB * 0.96, 0.0, 1.0));
          coreCol = mix(coreCol, colRibA, clamp(ribbonA * 0.98, 0.0, 1.0));
          coreCol = mix(coreCol, colRibC, clamp(ribbonC * 0.92, 0.0, 1.0));

          /* Subtle internal glass depth shading & lower caustic focus */
          vec3 keyDir = normalize(vec3(-0.24, 0.38, 0.89));
          float keyNdl = dot(N, keyDir);
          float coreDepth = smoothstep(-0.62, 0.48, keyNdl);
          coreCol *= mix(0.46, 1.06, coreDepth);

          /* Lower-right focused glass caustic transmission */
          float caustic = pow(max(dot(N, normalize(vec3(0.32, -0.58, 0.75))), 0.0), 3.4) * ndv;
          coreCol += caustTint * caustic * 0.28;

          /* Studio softbox specular reflections + glass Fresnel rim (kept below bloom threshold) */
          vec3 H1 = normalize(keyDir + V);
          float specSharp = pow(max(dot(N, H1), 0.0), 220.0);
          float softbox = smoothstep(0.932, 0.968, dot(R, normalize(vec3(-0.34, 0.50, 0.79))));
          float fillBox = smoothstep(0.94, 0.978, dot(R, normalize(vec3(0.54, -0.32, 0.77))));

          vec3 finalRgb = mix(coreCol, rimTint, fresnel * 0.44);
          finalRgb += vec3(0.95, 0.97, 1.0) * (softbox * 0.56 + specSharp * 0.88 + fillBox * 0.18);

          gl_FragColor.rgb = finalRgb;
        }
        #include <tonemapping_fragment>
        `
      );
  };
  mat.needsUpdate = true;
}



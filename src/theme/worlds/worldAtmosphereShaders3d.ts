import * as THREE from "three";
import { makeSeededRandom } from "./worldShared3d.ts";

/* ================================================================== */
/*  1. VOLUMETRIC UNDERWATER GOD RAYS & DAPPLE (3d-underwater-god-rays) */
/* ================================================================== */

export const UNDERWATER_SWELL_GLSL = /* glsl */ `
float ocSwellField(vec2 p, float t) {
  /* Domain warp for organic refracting ocean surface */
  vec2 w = vec2(
    sin(p.y * 0.72 + t * 0.31) + cos(p.x * 0.58 - t * 0.23),
    cos(p.x * 0.67 + t * 0.27) - sin(p.y * 0.61 + t * 0.19)
  ) * 0.31;
  vec2 q = p + w;
  float s = 0.0;
  s += sin(dot(q, vec2( 0.86,  0.51)) * 1.00 + t * 0.29);
  s += sin(dot(q, vec2(-0.42,  0.91)) * 1.23 + t * 0.24);
  s += sin(dot(q, vec2( 0.13, -0.99)) * 0.87 + t * 0.19);
  s += sin(dot(q, vec2(-0.97, -0.24)) * 1.41 + t * 0.15);
  return s * 0.25;
}

float ocUnderwaterShaftLight(vec3 worldPos, vec3 sunDir, float t) {
  /* Build orthonormal basis perpendicular to the sun so shafts form parallel world columns */
  vec3 upRef = abs(sunDir.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 right = normalize(cross(upRef, sunDir));
  vec3 ortho = cross(sunDir, right);

  vec2 perp = vec2(dot(worldPos, right), dot(worldPos, ortho)) * 0.0145;
  float swell = ocSwellField(perp, t);
  /* Sparse peaks (never ridge-only haze) preserve crisp dark water gaps between beams */
  float focus = smoothstep(-0.05, 0.95, swell);
  focus = focus * focus;

  /* Fine caustic web running along each volumetric shaft */
  float webRaw = ocSwellField(perp * 2.55, t * 1.35);
  float web = pow(clamp(1.0 - abs(webRaw), 0.0, 1.0), 5.0);

  /* Exponential depth attenuation from water surface along sun vector */
  float distToSurface = max(0.0, (420.0 - worldPos.y) / max(0.25, sunDir.y));
  float depthAtten = exp(-0.0014 * distToSurface);

  return focus * (0.48 + 0.92 * web) * depthAtten;
}
`;

/**
 * Full-frame volumetric underwater light shaft + shimmering surface underside shader
 * following `3d-underwater-god-rays`:
 * - Reconstructs world view ray per pixel from camera matrices -> genuine camera parallax!
 * - 26-step ray march with stable interleaved gradient noise jitter (zero crawl on stills)
 * - Sparse swell peaks + integrated caustic streaks + sun-hole closure (`mix(total, 0.16, mu^28)`)
 */
export function createVolumetricUnderwaterShader(
  sunDirection: THREE.Vector3
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uSunDirection: { value: sunDirection.clone().normalize() },
      uCameraWorld: { value: new THREE.Matrix4() },
      uInverseProjection: { value: new THREE.Matrix4() },
      uCameraPosition: { value: new THREE.Vector3(0, 0, 900) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uSunDirection;
      uniform mat4 uCameraWorld;
      uniform mat4 uInverseProjection;
      uniform vec3 uCameraPosition;
      varying vec2 vUv;

      ${UNDERWATER_SWELL_GLSL}

      float ocIgn(vec2 px) {
        return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
      }

      void main() {
        vec2 ndc = vUv * 2.0 - 1.0;
        vec4 clip = vec4(ndc, -1.0, 1.0);
        vec4 viewP = uInverseProjection * clip;
        vec3 viewDir = normalize(viewP.xyz / max(0.0001, viewP.w));
        vec3 ray = normalize((uCameraWorld * vec4(viewDir, 0.0)).xyz);
        vec3 sunDir = normalize(uSunDirection);

        /* Scale camera origin into volumetric shaft space so camera pan & zoom give clear parallax */
        vec3 origin = uCameraPosition * 0.22;

        float jitter = ocIgn(gl_FragCoord.xy);
        float accum = 0.0;
        float weightSum = 0.0;

        /* 26-step quadratic depth march starting away from near lens plane */
        const int STEPS = 26;
        for (int i = 0; i < STEPS; i++) {
          float f = (float(i) + jitter) / float(STEPS);
          float dist = 36.0 + 520.0 * f * f;
          vec3 samplePos = origin + ray * dist;
          float w = exp(-0.0042 * dist) * (0.10 + f);
          float beam = ocUnderwaterShaftLight(samplePos, sunDir, uTime);
          accum += beam * w;
          weightSum += w;
        }
        float total = accum / max(0.0001, weightSum);

        /* Phase scattering & closure of dark hole when looking straight toward sun */
        float mu = max(0.0, dot(ray, sunDir));
        total = mix(total, 0.22, pow(mu, 22.0));
        float phase = 0.78 + 1.15 * pow(mu, 4.0) + 0.9 * pow(mu, 28.0);
        float horizonAtten = mix(0.54, 1.0, smoothstep(-0.62, 0.22, ray.y));

        vec3 shaftCol = vec3(0.18, 0.64, 0.74) * total * phase * horizonAtten * 3.15;

        /* Shimmering rippled water underside near upper screen edge */
        vec3 undersideCol = vec3(0.0);
        float surfSlope = ray.y + 0.14;
        if (surfSlope > 0.04) {
          float planeT = 240.0 / max(0.05, surfSlope);
          vec2 surfPos = (origin.xz + ray.xz * planeT) * 0.013;
          float r1 = pow(clamp(1.0 - abs(ocSwellField(surfPos * 1.15, uTime * 1.55)), 0.0, 1.0), 6.0) * 0.78;
          float r2 = pow(clamp(1.0 - abs(ocSwellField(surfPos * 2.18, uTime * 2.05)), 0.0, 1.0), 8.0) * 0.56;
          float distFade = exp(-0.00058 * planeT);
          float topMask = smoothstep(0.04, 0.30, surfSlope);
          undersideCol = vec3(0.20, 0.62, 0.72) * (r1 + r2) * distFade * topMask * 0.85;
        }

        /* Soft sun corona glow above surface */
        vec3 corona = vec3(0.16, 0.48, 0.58) * pow(mu, 18.0) * 0.62;

        vec3 finalCol = shaftCol + undersideCol + corona;
        float alpha = clamp(max(finalCol.r, max(finalCol.g, finalCol.b)) * 1.18, 0.0, 0.86) * uOpacity;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

/**
 * Patches underwater meshes (jellyfish, corals) with synchronized `underwaterDapple`
 * so marine life brightens and dims naturally as it drifts through the volumetric beams.
 */
export function applyUnderwaterDappleShader(
  mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial,
  sharedTimeUniform: { value: number },
  sharedSunUniform: { value: THREE.Vector3 }
): void {
  mat.customProgramCacheKey = () => "oc-underwater-dapple-v1";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOcWaterTime = sharedTimeUniform;
    shader.uniforms.uOcWaterSun = sharedSunUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcWaterWorldPos;
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vOcWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcWaterWorldPos;
        uniform float uOcWaterTime;
        uniform vec3 uOcWaterSun;
        ${UNDERWATER_SWELL_GLSL}
        `
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `
        #include <emissivemap_fragment>
        {
          float dapple = ocUnderwaterShaftLight(vOcWaterWorldPos * 0.38, normalize(uOcWaterSun), uOcWaterTime);
          totalEmissiveRadiance += vec3(0.14, 0.58, 0.66) * dapple * 0.85;
        }
        `
      );
  };
  mat.needsUpdate = true;
}

/* ================================================================== */
/*  2. CREPUSCULAR SKY RAYS PASS (3d-sky-rays)                        */
/* ================================================================== */

/**
 * Screen-space projected sun crepuscular ray shader following `3d-sky-rays`:
 * - Uses the world's unified normalized sun direction projected through the camera
 * - Rejects sun sources behind camera and fades smoothly when off-screen (zero edge bands)
 * - Aspect-correct radial falloff + procedural canopy/arch angular occlusion breakup
 * - Normalized sample weight sum (36 steps) with stable noise jitter -> zero shimmer
 */
export function createCrepuscularSkyRaysShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSunUv: { value: new THREE.Vector2(0.7, 0.82) },
      uSunVisible: { value: 1.0 },
      uAspect: { value: 16 / 9 },
      uColor: { value: new THREE.Color(0xffe0a8) },
      uIntensity: { value: 0.3 },
      uDensity: { value: 0.92 },
      uDecay: { value: 0.95 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec2 uSunUv;
      uniform float uSunVisible;
      uniform float uAspect;
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uDensity;
      uniform float uDecay;
      varying vec2 vUv;

      float ocRayIgn(vec2 px) {
        return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
      }

      /* Broad architectural / canopy sky gap transmittance mask */
      float ocSkyGapMask(vec2 uv, float t) {
        vec2 d = (uv - uSunUv) * vec2(uAspect, 1.0);
        float ang = atan(d.y, d.x);
        float dist = length(d);

        /* Multi-frequency soft angular gaps (trees, arches, cloud breaks) */
        float g1 = 0.5 + 0.5 * sin(ang * 7.0 + t * 0.08 + 0.4);
        float g2 = 0.5 + 0.5 * sin(ang * 13.0 - t * 0.05 + 2.1);
        float g3 = 0.5 + 0.5 * cos(ang * 21.0 + t * 0.04);
        float gaps = smoothstep(0.24, 0.88, g1 * 0.52 + g2 * 0.32 + g3 * 0.16);

        /* Soft radial source glow + clean horizon dissipation */
        float sourceCore = exp(-dist * 2.1);
        float skyBand = smoothstep(0.05, 0.48, uv.y);
        return (0.28 + 0.72 * gaps) * (0.35 + 0.65 * sourceCore) * (0.55 + 0.45 * skyBand);
      }

      void main() {
        if (uOpacity <= 0.002 || uSunVisible <= 0.002) discard;

        const int SAMPLES = 36;
        vec2 delta = (vUv - uSunUv) * uDensity / float(SAMPLES);
        float jitter = ocRayIgn(gl_FragCoord.xy);
        vec2 sampleUv = vUv - delta * jitter;

        float accum = 0.0;
        float weightSum = 0.0;
        float weight = 1.0;

        for (int i = 0; i < SAMPLES; i++) {
          sampleUv -= delta;
          if (
            sampleUv.x >= -0.08 && sampleUv.x <= 1.08 &&
            sampleUv.y >= -0.08 && sampleUv.y <= 1.08
          ) {
            float skyVal = ocSkyGapMask(sampleUv, uTime);
            accum += skyVal * weight;
          }
          weightSum += weight;
          weight *= uDecay;
        }

        float rays = accum / max(0.0001, weightSum);

        /* Aspect-correct radial falloff keeps shafts graceful without whiteout */
        vec2 aspectDelta = (vUv - uSunUv) * vec2(uAspect, 1.0);
        float radial = exp(-length(aspectDelta) * 1.18);
        float strength = rays * radial * uIntensity * uSunVisible * uOpacity;

        /* Attenuate slightly in center foreground so music bars keep crisp contrast */
        float centerAtten = 0.72 + 0.28 * smoothstep(0.18, 0.62, length((vUv - 0.5) * vec2(1.1, 1.3)));
        vec3 col = uColor * strength * centerAtten;
        gl_FragColor = vec4(col, clamp(strength * centerAtten, 0.0, 0.65));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

/* ================================================================== */
/*  3. WORLD-SPACE 3D FALLING LEAVES / PETALS (3d-falling-leaves)     */
/* ================================================================== */

export interface WorldSpaceLeafConfig {
  kind: "sakura" | "maple";
  count: number;
  palette: number[];
  backTintHex: number;
  sunTransmitHex: number;
  seed: number;
  windX: number;
  fallSpeedRange: [number, number];
  scaleRange: [number, number];
}

export interface WorldSpaceLeafSystem {
  mesh: THREE.InstancedMesh;
  material: THREE.MeshLambertMaterial;
  update: (dt: number, clock: number, camFocusX: number, camFocusYThree: number, updraftBoost?: number) => void;
  dispose: () => void;
}

/**
 * Creates a cupped 3D leaf or sakura petal geometry so turning edge-on
 * produces an authentic thin silhouette and sculptural highlight catch.
 */
function buildCuppedLeafGeometry(kind: "sakura" | "maple"): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (kind === "maple") {
    shape.moveTo(0, -8.5);
    shape.lineTo(5.8, -2.5);
    shape.lineTo(2.8, 0.8);
    shape.lineTo(7.4, 5.4);
    shape.lineTo(2.4, 5.2);
    shape.lineTo(0, 9.2);
    shape.lineTo(-2.4, 5.2);
    shape.lineTo(-7.4, 5.4);
    shape.lineTo(-2.8, 0.8);
    shape.lineTo(-5.8, -2.5);
    shape.closePath();
  } else {
    shape.moveTo(0, -7.2);
    shape.quadraticCurveTo(5.8, -1.6, 4.2, 5.4);
    shape.lineTo(0, 2.8);
    shape.lineTo(-4.2, 5.4);
    shape.quadraticCurveTo(-5.8, -1.6, 0, -7.2);
  }
  const geo = new THREE.ShapeGeometry(shape, 4);
  // Subtle natural cup bend along X and Y so light plays across the blade
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const cupZ = (x * x) * 0.042 - (y * y) * 0.018;
    pos.setZ(i, cupZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Reusable true world-space instanced falling leaves system (`3d-falling-leaves`):
 * - Coupled tumble & lateral slip (`sideOffset = -(slip / omega) * cos(phase + omega * t)`)
 * - Preserves world-space positions as camera moves; wraps smoothly around camera volume
 * - `gl_FrontFacing` front/back color differentiation & restrained sun-linked transmission
 * - Soft boundary fade (`smoothstep`) hides wrap resets cleanly
 */
export function createWorldSpaceLeafSystem(
  cfg: WorldSpaceLeafConfig
): WorldSpaceLeafSystem {
  const geo = buildCuppedLeafGeometry(cfg.kind);
  const backTint = new THREE.Color(cfg.backTintHex);
  const sunTrans = new THREE.Color(cfg.sunTransmitHex);

  const uCamCenter = { value: new THREE.Vector2(0, 0) };
  const mat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  mat.userData.__keepTransparent = true;

  mat.customProgramCacheKey = () => `oc-leaf-ws-${cfg.kind}-v1`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLeafBackTint = { value: backTint };
    shader.uniforms.uLeafSunTrans = { value: sunTrans };
    shader.uniforms.uLeafCamCenter = uCamCenter;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcLeafWorldPos;
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vOcLeafWorldPos = worldPosition.xyz;
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vOcLeafWorldPos;
        uniform vec3 uLeafBackTint;
        uniform vec3 uLeafSunTrans;
        uniform vec2 uLeafCamCenter;
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        /* Paler, cooler back surface so each leaf visibly flashes through face -> edge -> back */
        if (!gl_FrontFacing) {
          diffuseColor.rgb = mix(diffuseColor.rgb, uLeafBackTint, 0.38);
        }
        /* Smooth boundary fade hides spawn/wrap resets cleanly (inner < outer) */
        vec2 rel = abs(vOcLeafWorldPos.xy - uLeafCamCenter);
        float fadeX = 1.0 - smoothstep(640.0, 820.0, rel.x);
        float fadeY = 1.0 - smoothstep(370.0, 500.0, rel.y);
        diffuseColor.a *= fadeX * fadeY;
        `
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `
        #include <emissivemap_fragment>
        /* Subtle sun-linked translucency strongest on backlit side */
        totalEmissiveRadiance += uLeafSunTrans * (gl_FrontFacing ? 0.14 : 0.24);
        `
      );
  };

  const mesh = new THREE.InstancedMesh(geo, mat, cfg.count);
  mesh.frustumCulled = false;

  const rand = makeSeededRandom(cfg.seed);
  const halfW = 820;
  const halfH = 490;
  const spanW = halfW * 2;
  const spanH = halfH * 2;

  const seeds = Array.from({ length: cfg.count }, () => ({
    wx: (rand() - 0.5) * spanW,
    wy: (rand() - 0.5) * spanH,
    wz: -62 - rand() * 140,
    phase: rand() * Math.PI * 2,
    omega: 1.35 + rand() * 2.1,
    rollRate: 0.75 + rand() * 1.45,
    fallSpeed: cfg.fallSpeedRange[0] + rand() * (cfg.fallSpeedRange[1] - cfg.fallSpeedRange[0]),
    slip: 24 + rand() * 34,
    windMul: 0.78 + rand() * 0.44,
    scale: cfg.scaleRange[0] + rand() * (cfg.scaleRange[1] - cfg.scaleRange[0]),
    dirAngle: (rand() - 0.5) * 0.6,
  }));

  const tmpCol = new THREE.Color();
  for (let i = 0; i < cfg.count; i++) {
    tmpCol.setHex(cfg.palette[i % cfg.palette.length]);
    mesh.setColorAt(i, tmpCol);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const dummy = new THREE.Object3D();

  const wrapAround = (val: number, center: number, halfSpan: number): number => {
    const span = halfSpan * 2;
    const rel = (((val - (center - halfSpan)) % span) + span) % span;
    return center - halfSpan + rel;
  };

  return {
    mesh,
    material: mat,
    update(dt, clock, camFocusX, camFocusYThree, updraftBoost = 0) {
      uCamCenter.value.set(camFocusX, camFocusYThree);

      for (let i = 0; i < cfg.count; i++) {
        const s = seeds[i];
        // Integrate world coordinates independently of camera translation
        s.wy += (-s.fallSpeed + updraftBoost * 72) * dt;
        s.wx += cfg.windX * s.windMul * dt;

        // Coupled tumble & lateral slip (slips fastest when edge-on)
        const angle = s.phase + s.omega * clock;
        const sideOffset = -(s.slip / s.omega) * Math.cos(angle);
        const worldX = wrapAround(s.wx + sideOffset * Math.cos(s.dirAngle), camFocusX, halfW);
        const worldY = wrapAround(s.wy, camFocusYThree, halfH);

        // Counter-offset by diorama parent group position (camFocusX, camFocusYThree)
        // so leaf remains genuinely anchored in world space during camera motion!
        dummy.position.set(worldX - camFocusX, worldY - camFocusYThree, s.wz);
        dummy.rotation.set(
          angle,
          s.phase + s.rollRate * clock,
          Math.sin(angle) * 0.58 + s.dirAngle * 0.3
        );
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/* ================================================================== */
/*  4. MODULAR MULTI-MASS BUILDING GENERATOR (3d-modular-buildings)   */
/* ================================================================== */

export interface ModularTowerSpec {
  x: number;
  baseY: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  inverted?: boolean;
  seed: number;
  accentIsPrimary?: boolean;
}

export interface ModularWindowSlot {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  isPrimaryAccent: boolean;
}

/**
 * Generates an architectural tower massing following `3d-modular-buildings`:
 * - Distinct base plinth / entry threshold, occupied middle shaft with projecting
 *   floor cornice bands, and stepped mechanical crown / signal mast
 * - Deterministic bay layout derived from faceWidth & endMargin:
 *   `count = max(1, round((faceWidth - 2*endMargin) / targetBay))`
 * - Returns recessed window slots for instanced rendering (minimal draw calls)
 */
export function buildModularTower(
  spec: ModularTowerSpec,
  mats: {
    bodyMat: THREE.Material;
    trimMat: THREE.Material;
    corniceMat: THREE.Material;
    accentMatA: THREE.Material;
    accentMatB: THREE.Material;
  },
  outWindows: ModularWindowSlot[]
): { group: THREE.Group; beacon: THREE.Mesh | null } {
  const g = new THREE.Group();
  const dir = spec.inverted ? -1 : 1;
  const rand = makeSeededRandom(spec.seed);

  // 1. Base plinth / podium (broader grounded footprint)
  const baseH = Math.min(48, spec.height * 0.14);
  const baseW = spec.width * 1.12;
  const baseD = spec.depth * 1.12;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), mats.corniceMat);
  podium.position.set(spec.x, spec.baseY + dir * (baseH * 0.5), spec.z);
  g.add(podium);

  // 2. Main occupied floor shaft
  const shaftH = spec.height - baseH;
  const shaftCenterY = spec.baseY + dir * (baseH + shaftH * 0.5);
  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width, shaftH, spec.depth),
    mats.bodyMat
  );
  shaft.position.set(spec.x, shaftCenterY, spec.z);
  g.add(shaft);

  // Corner pilasters framing the facade cleanly
  const pilW = Math.max(4.5, spec.width * 0.08);
  for (const side of [-1, 1]) {
    const pil = new THREE.Mesh(
      new THREE.BoxGeometry(pilW, shaftH, spec.depth + 2.5),
      mats.corniceMat
    );
    pil.position.set(spec.x + side * (spec.width * 0.5 - pilW * 0.4), shaftCenterY, spec.z);
    g.add(pil);
  }

  // Projecting horizontal floor spandrel bands (reads cleanly at skyline distance)
  const bandStep = 64;
  const bandCount = Math.max(2, Math.floor(shaftH / bandStep));
  for (let b = 1; b <= bandCount; b++) {
    const by = spec.baseY + dir * (baseH + (b / (bandCount + 0.25)) * shaftH);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 5, 4.5, spec.depth + 4),
      mats.corniceMat
    );
    band.position.set(spec.x, by, spec.z);
    g.add(band);
  }

  // 3. Stepped mechanical penthouse crown + parapet overhang
  const topY = spec.baseY + dir * spec.height;
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 8, 7, spec.depth + 6),
    mats.corniceMat
  );
  parapet.position.set(spec.x, topY, spec.z);
  g.add(parapet);

  const crownH = 22 + rand() * 26;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.64, crownH, spec.depth * 0.66),
    mats.bodyMat
  );
  crown.position.set(spec.x, topY + dir * (crownH * 0.5 + 2), spec.z);
  g.add(crown);

  // Subtle architectural accent trim line under parapet
  const accentStrip = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 4, 3.6, 3.6),
    spec.accentIsPrimary ? mats.accentMatA : mats.accentMatB
  );
  accentStrip.position.set(spec.x, topY - dir * 7, spec.z + spec.depth * 0.5 + 2.2);
  g.add(accentStrip);

  // Signal mast / roof spire on taller towers
  let beacon: THREE.Mesh | null = null;
  if (spec.height > 250) {
    const mastH = 54 + rand() * 34;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.6, mastH, 6), mats.trimMat);
    mast.position.set(spec.x, topY + dir * (crownH + mastH * 0.5 + 2), spec.z);
    g.add(mast);

    beacon = new THREE.Mesh(
      new THREE.SphereGeometry(4.8, 8, 8),
      spec.accentIsPrimary ? mats.accentMatA : mats.accentMatB
    );
    beacon.position.set(spec.x, topY + dir * (crownH + mastH + 4), spec.z);
    g.add(beacon);
  }

  // 4. Deterministic bay window grid (exact skill bay formula)
  const endMargin = Math.max(8, pilW + 4);
  const targetBay = 18;
  const bayCount = Math.max(1, Math.round((spec.width - 2 * endMargin) / targetBay));
  const baySpan = (spec.width - 2 * endMargin) / bayCount;
  const floorHeight = 26;
  const floorCount = Math.max(3, Math.floor((shaftH - 18) / floorHeight));

  for (let f = 0; f < floorCount; f++) {
    const wy = spec.baseY + dir * (baseH + 16 + (f + 0.5) * floorHeight);
    for (let i = 0; i < bayCount; i++) {
      // Seeded occupancy so lit rooms remain stable across camera angles
      const occ = rand();
      if (occ < 0.36) continue;
      const wx = spec.x - spec.width * 0.5 + endMargin + (i + 0.5) * baySpan;
      outWindows.push({
        x: wx,
        y: wy,
        z: spec.z + spec.depth * 0.5 + 1.6,
        w: Math.max(6, baySpan * 0.54),
        h: 11.5,
        isPrimaryAccent: (f + i) % 3 === 0 ? !spec.accentIsPrimary : !!spec.accentIsPrimary,
      });
    }
  }

  return { group: g, beacon };
}

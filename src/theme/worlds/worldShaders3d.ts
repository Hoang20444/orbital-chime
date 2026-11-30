import * as THREE from "three";

const COMMON_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export function createBackdropQuadShader(
  c0Hex: string,
  c1Hex: string,
  c2Hex: string,
  c3Hex: string,
  modeId: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uC0: { value: new THREE.Color(c0Hex) },
      uC1: { value: new THREE.Color(c1Hex) },
      uC2: { value: new THREE.Color(c2Hex) },
      uC3: { value: new THREE.Color(c3Hex) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uMode: { value: modeId },
      uFocusAmount: { value: 1.0 },
      uDesaturation: { value: 0.26 },
      uVignette: { value: 0.28 },
      uAudioBreath: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uC0;
      uniform vec3 uC1;
      uniform vec3 uC2;
      uniform vec3 uC3;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uMode;
      uniform float uFocusAmount;
      uniform float uDesaturation;
      uniform float uVignette;
      uniform float uAudioBreath;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        float y = 1.0 - vUv.y;
        vec3 col = mix(uC0, uC1, smoothstep(0.0, 0.38, y));
        col = mix(col, uC2, smoothstep(0.36, 0.72, y));
        col = mix(col, uC3, smoothstep(0.7, 1.0, y));

        // 01 Sakura morning light haze & garden horizon mist
        if (uMode < 0.5) {
          float mist = sin(vUv.x * 5.0 + uTime * 0.25) * 0.5 + 0.5;
          float band = smoothstep(0.22, 0.62, y) * (1.0 - smoothstep(0.62, 0.92, y));
          col += vec3(0.035, 0.022, 0.03) * band * mist * (1.0 - uFocusAmount * 0.4);
        }
        // 02 Vinyl warm tungsten vignette glow from upper center lamp
        else if (uMode < 1.5) {
          float lampDist = length((vUv - vec2(0.5, 0.58)) * vec2(1.0, 1.3));
          float lamp = exp(-lampDist * lampDist * 3.0);
          col += vec3(0.14, 0.075, 0.028) * lamp * (1.0 - uFocusAmount * 0.22);
        }
        // 03 Abyssal depth current waves
        else if (uMode < 2.5) {
          float wave = sin(vUv.x * 8.0 + uTime * 0.35 + sin(vUv.y * 4.0) * 1.4);
          float topGlow = (1.0 - smoothstep(0.0, 0.55, y));
          col += vec3(0.02, 0.11, 0.14) * topGlow * (0.55 + 0.45 * wave) * (1.0 - uFocusAmount * 0.45);
        }
        // 08 Pixel quantized sky bands + restrained 8-bit dither stars
        else if (uMode > 6.5 && uMode < 7.5) {
          vec2 pUv = floor(vUv * vec2(160.0, 96.0)) / vec2(160.0, 96.0);
          float py = floor((1.0 - pUv.y) * 9.0) / 9.0;
          vec3 pxCol = mix(uC0, uC1, smoothstep(0.0, 0.42, py));
          pxCol = mix(pxCol, uC2, smoothstep(0.4, 0.8, py));
          pxCol = mix(pxCol, uC3, smoothstep(0.78, 1.0, py));
          col = mix(pxCol, col, uFocusAmount * 0.45);
          float starSeed = hash21(floor(vUv * vec2(120.0, 72.0)));
          if (starSeed > 0.994 && pUv.y > 0.52) {
            float tw = (0.45 + 0.35 * sin(uTime * 2.4 + starSeed * 90.0)) * (1.0 - uFocusAmount * 0.5);
            col = mix(col, vec3(0.96, 0.92, 0.68), tw);
          }
        }
        // 14 Liquid iridescent flowing plasma silk (calm in Focus mode)
        else if (uMode > 12.5 && uMode < 13.5) {
          vec2 q = vUv * 2.8;
          float n1 = vnoise(q + vec2(uTime * 0.11, -uTime * 0.08));
          float n2 = vnoise(q * 1.5 + vec2(n1 * 1.8 - uTime * 0.09, n1 * 1.4));
          float irid = 0.5 + 0.5 * sin((n1 + n2) * 4.8 + uTime * 0.32);
          vec3 cyanGlow = vec3(0.26, 0.72, 0.74);
          vec3 roseGlow = vec3(0.76, 0.48, 0.70);
          col = mix(col, mix(cyanGlow, roseGlow, irid), (0.22 - uFocusAmount * 0.11) * (0.4 + 0.6 * n2));
        }
        // 16 Ink Horizon warm textured Xuan rice paper
        else if (uMode > 14.5 && uMode < 15.5) {
          float f1 = vnoise(vUv * vec2(180.0, 42.0));
          float f2 = vnoise(vUv * vec2(28.0, 140.0));
          float grain = (f1 * 0.6 + f2 * 0.4 - 0.5) * 0.036;
          col += grain;
        }

        // Universal Focus Stage: calm saturation + soft atmospheric breathing
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, vec3(luma), clamp(uDesaturation, 0.0, 0.48));

        // Gently tame glare on bright skies so balls & pastel bars stay crystal-clear
        float brightGuard = smoothstep(0.76, 0.96, luma) * uFocusAmount;
        col *= 1.0 - brightGuard * 0.08;

        // Subtle horizon atmospheric breath driven by slow-smoothed musical energy
        float horizonHalo = exp(-pow((vUv.y - 0.52) * 2.4, 2.0));
        col *= 1.0 + uAudioBreath * (0.045 + 0.035 * horizonHalo);

        // Radial vignette framing (draws eye naturally toward center ball & music bars)
        vec2 vp = (vUv - 0.5) * vec2(1.18, 1.04);
        float edge = length(vp);
        float vig = smoothstep(0.38, 0.98, edge) * uVignette;
        col *= 1.0 - vig;

        // Imperceptible high-frequency micro-grain (zero gradient banding on all screens)
        float microGrain = (hash21(floor(gl_FragCoord.xy)) - 0.5) * 0.012;
        col += microGrain;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

export function createSakuraWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: COMMON_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * vec2(12.0, 5.0);
        float r1 = sin(p.x * 2.2 + uTime * 0.9 + sin(p.y * 3.0) * 0.7) * 0.5 + 0.5;
        float r2 = cos(p.x * 1.4 - uTime * 0.65 + p.y * 5.2) * 0.5 + 0.5;
        float shimmer = pow(r1 * r2, 2.2);

        // Expanding blossom drop ring ripples
        vec2 c1 = vUv - vec2(0.28, 0.52);
        float d1 = length(c1 * vec2(2.6, 1.0));
        float ring1 = sin((d1 - fract(uTime * 0.16) * 0.55) * 48.0) * exp(-d1 * 7.0);

        vec2 c2 = vUv - vec2(0.74, 0.44);
        float d2 = length(c2 * vec2(2.6, 1.0));
        float ring2 = sin((d2 - fract(uTime * 0.16 + 0.5) * 0.55) * 48.0) * exp(-d2 * 7.0);

        vec3 baseWater = mix(vec3(0.54, 0.68, 0.63), vec3(0.75, 0.83, 0.78), vUv.y);
        vec3 sakuraRefl = vec3(0.95, 0.84, 0.87);
        vec3 col = mix(baseWater, sakuraRefl, shimmer * 0.48 + max(0.0, ring1 + ring2) * 0.25);

        float edgeFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        gl_FragColor = vec4(col, uOpacity * 0.78 * edgeFade);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

export function createVinylDiscShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: COMMON_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0 || r < 0.04) discard;

        float angle = atan(c.y, c.x);
        // Classic warm crimson-terracotta vintage LP center label + gold rim
        if (r < 0.31) {
          vec3 label = mix(vec3(0.68, 0.24, 0.18), vec3(0.52, 0.16, 0.12), smoothstep(0.08, 0.31, r));
          float ring = smoothstep(0.285, 0.295, r) * (1.0 - smoothstep(0.30, 0.31, r));
          label = mix(label, vec3(0.86, 0.71, 0.44), ring);
          // Subtle label print stripes rotating with disc
          float printBand = smoothstep(0.14, 0.15, r) * (1.0 - smoothstep(0.18, 0.19, r));
          label += vec3(0.14, 0.11, 0.07) * printBand * (0.5 + 0.5 * cos(angle * 2.0));
          gl_FragColor = vec4(label, uOpacity);
          return;
        }

        // Dense concentric vinyl micro-grooves + silent track gaps
        float grooves = sin(r * 420.0) * 0.5 + 0.5;
        float trackGap = smoothstep(0.96, 1.0, sin(r * 38.0));
        // Anisotropic conical tungsten highlight (bowtie glint across rotating LP)
        float diag = abs(cos(angle - 0.62));
        float bow = pow(diag, 9.0) * 0.42 + pow(diag, 28.0) * 0.28;
        float wobble = 0.92 + 0.08 * sin(angle * 3.0 + uTime * 1.4);

        vec3 vinylBase = vec3(0.045, 0.042, 0.046);
        vec3 warmHighlight = vec3(0.95, 0.72, 0.46) * bow * wobble * (0.45 + 0.55 * grooves);
        vec3 rimBevel = vec3(0.36, 0.26, 0.18) * smoothstep(0.965, 1.0, r) * 0.55;
        vec3 col = vinylBase + warmHighlight * (1.0 - trackGap * 0.5) + rimBevel;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: true,
    toneMapped: false,
  });
}

export function createAbyssalGodRayShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: COMMON_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Slanted shafts converging upward toward water surface
        float tilt = vUv.x + (1.0 - vUv.y) * 0.24;
        float beam1 = pow(0.5 + 0.5 * sin(tilt * 14.0 + uTime * 0.45), 3.0);
        float beam2 = pow(0.5 + 0.5 * sin(tilt * 23.0 - uTime * 0.32 + 1.8), 4.0);
        float caustic = beam1 * 0.65 + beam2 * 0.55;

        float vertFade = smoothstep(0.08, 0.95, vUv.y) * (1.0 - smoothstep(0.94, 1.0, vUv.y));
        float sideFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float alpha = caustic * vertFade * sideFade * 0.32 * uOpacity;

        vec3 rayCol = mix(vec3(0.14, 0.72, 0.84), vec3(0.45, 0.96, 0.92), vUv.y);
        gl_FragColor = vec4(rayCol, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

export function createSunDiscShader(innerRgb: string, outerRgb: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInner: { value: new THREE.Color(innerRgb) },
      uOuter: { value: new THREE.Color(outerRgb) },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: COMMON_VERT,
    fragmentShader: /* glsl */ `
      uniform vec3 uInner;
      uniform vec3 uOuter;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        float mirage = sin(vUv.y * 42.0 - uTime * 1.4) * 0.018 * smoothstep(0.25, 0.7, r);
        float rd = r + mirage;
        float disc = 1.0 - smoothstep(0.36, 0.41, rd);
        float aura = exp(-r * r * 4.2) * 0.75;
        vec3 col = mix(uOuter, uInner, clamp(disc + aura * 0.4, 0.0, 1.0));
        float a = clamp(disc * 0.96 + aura * 0.68, 0.0, 1.0) * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

export function createStainedGlassRoseShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: COMMON_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r = length(c);
        if (r > 0.98) discard;
        float ang = atan(c.y, c.x);

        float petals12 = abs(sin(ang * 6.0));
        float petals24 = abs(sin(ang * 12.0));
        float leadRing = smoothstep(0.015, 0.028, abs(fract(r * 4.5) - 0.5));
        float leadSpoke = smoothstep(0.06, 0.14, petals24);
        float lead = min(leadRing, leadSpoke) * (1.0 - smoothstep(0.92, 0.96, r));

        float sector = floor(mod((ang + 3.14159) / 0.5236, 4.0));
        vec3 gem = sector < 0.5 ? vec3(0.88, 0.24, 0.42)
                 : sector < 1.5 ? vec3(0.22, 0.58, 0.92)
                 : sector < 2.5 ? vec3(0.94, 0.72, 0.26)
                                : vec3(0.54, 0.34, 0.88);
        float glow = 0.72 + 0.28 * sin(uTime * 0.7 + petals12 * 3.0 + r * 4.0);
        vec3 stoneLead = vec3(0.07, 0.06, 0.11);
        vec3 col = mix(stoneLead, gem * glow * (1.15 - r * 0.35), lead);
        float outerRim = 1.0 - smoothstep(0.95, 0.98, r);
        gl_FragColor = vec4(col, outerRim * uOpacity * 0.94);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

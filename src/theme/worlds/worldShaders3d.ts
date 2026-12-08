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
      uDesaturation: { value: 0.22 },
      uVignette: { value: 0.30 },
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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.03 + vec2(11.3, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float y = 1.0 - vUv.y;
        vec3 col = mix(uC0, uC1, smoothstep(0.0, 0.36, y));
        col = mix(col, uC2, smoothstep(0.34, 0.72, y));
        col = mix(col, uC3, smoothstep(0.70, 1.0, y));

        float calm = (1.0 - uFocusAmount * 0.34) * 0.42;

        // 01 Sakura Sanctuary: misty blush-pink spring dawn & warm horizon glow
        if (uMode < 0.5) {
          float mist = fbm(vUv * vec2(3.0, 2.2) + vec2(uTime * 0.022, 0.0));
          float dawnSun = exp(-length((vUv - vec2(0.68, 0.62)) * vec2(1.15, 1.0)) * 2.8);
          float horizon = exp(-pow((y - 0.58) * 3.0, 2.0));
          col += vec3(0.11, 0.075, 0.088) * dawnSun * calm;
          col = mix(col, vec3(0.84, 0.70, 0.76), horizon * mist * 0.22 * calm);
        }
        // 02 Vinyl Memories: intimate tungsten acoustic wall wash
        else if (uMode < 1.5) {
          float lampDist = length((vUv - vec2(0.5, 0.58)) * vec2(1.05, 1.32));
          float lamp = exp(-lampDist * lampDist * 2.9);
          col += vec3(0.11, 0.058, 0.024) * lamp * (1.0 - uFocusAmount * 0.24);
        }
        // 03 Abyssal Bloom: tranquil underwater caustic currents
        else if (uMode < 2.5) {
          float n = fbm(vUv * vec2(4.0, 2.6) + vec2(uTime * 0.04, -uTime * 0.02));
          float topGlow = 1.0 - smoothstep(0.0, 0.62, y);
          col += vec3(0.025, 0.085, 0.105) * topGlow * (0.4 + 0.6 * n) * calm;
        }
        // 04 Solstice Desert: warm dusk atmospheric horizon glow
        else if (uMode < 3.5) {
          float sunDist = length((vUv - vec2(0.66, 0.52)) * vec2(1.25, 1.0));
          float glow = exp(-sunDist * sunDist * 4.2);
          float haze = fbm(vUv * vec2(5.0, 2.0) + vec2(uTime * 0.03, 0.0));
          col += vec3(0.14, 0.072, 0.036) * glow * calm;
          col += vec3(0.045, 0.026, 0.018) * haze * exp(-pow((y - 0.66) * 3.5, 2.0));
        }
        // 05 Winter Letter: quiet Nordic aurora veil in upper sky
        else if (uMode < 4.5) {
          float ribbon = sin(vUv.x * 5.2 + fbm(vUv * 2.6 + vec2(uTime * 0.035, 0.0)) * 3.6);
          float aurora = smoothstep(0.2, 0.95, ribbon * 0.5 + 0.5) * exp(-pow((y - 0.26) * 4.2, 2.0));
          col += vec3(0.032, 0.068, 0.082) * aurora * calm;
        }
        // 06 Glass Cathedral: subtle vaulted stained-glass ambiance
        else if (uMode < 5.5) {
          float roseDist = length((vUv - vec2(0.5, 0.64)) * vec2(1.15, 1.0));
          float aura = exp(-roseDist * roseDist * 5.5);
          col += vec3(0.075, 0.038, 0.085) * aura * calm;
        }
        // 07 Cloud Kingdom: silky layered blue-hour cloud veil
        else if (uMode < 6.5) {
          float clouds = fbm(vUv * vec2(3.6, 2.4) + vec2(uTime * 0.022, 0.0));
          float band = smoothstep(0.32, 0.78, y) * (1.0 - smoothstep(0.78, 0.98, y));
          col += vec3(0.055, 0.062, 0.088) * clouds * band * calm;
        }
        // 08 Pixel Paradise: subtle twilight stepped horizon bands + sparse stars
        else if (uMode < 7.5) {
          float stepped = floor(y * 12.0) / 12.0;
          vec3 pxCol = mix(uC0, uC1, smoothstep(0.0, 0.4, stepped));
          pxCol = mix(pxCol, uC2, smoothstep(0.38, 0.78, stepped));
          pxCol = mix(pxCol, uC3, smoothstep(0.76, 1.0, stepped));
          col = mix(pxCol, col, 0.48 + uFocusAmount * 0.25);
          vec2 cell = floor(vUv * vec2(110.0, 64.0));
          float starSeed = hash21(cell);
          if (starSeed > 0.994 && vUv.y > 0.54) {
            float tw = (0.35 + 0.35 * sin(uTime * 1.8 + starSeed * 70.0)) * calm;
            col = mix(col, vec3(0.84, 0.80, 0.62), tw * 0.55);
          }
        }
        // 09 Amber Forest: warm woodland dusk mist & canopy filter
        else if (uMode < 8.5) {
          float haze = fbm(vUv * vec2(3.2, 2.4) + vec2(uTime * 0.02, 0.0));
          float shaft = exp(-pow((vUv.x - 0.52 + y * 0.22) * 3.4, 2.0));
          col += vec3(0.085, 0.048, 0.018) * (shaft * 0.65 + haze * 0.35) * calm;
        }
        // 10 Celestial Observatory: subtle deep-space dust band + fine stars
        else if (uMode < 9.5) {
          float dust = fbm(vUv * vec2(3.4, 2.8) + vec2(0.0, uTime * 0.012));
          float diag = exp(-pow((vUv.y - 0.55 - (vUv.x - 0.5) * 0.45) * 3.6, 2.0));
          col += vec3(0.042, 0.052, 0.088) * dust * diag * calm;
          vec2 starUv = vUv * vec2(130.0, 76.0);
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float s = hash21(cell);
          if (s > 0.993) {
            float pt = exp(-dot(f, f) * 52.0);
            col += vec3(0.24, 0.23, 0.20) * pt * (0.5 + 0.5 * sin(uTime * 1.6 + s * 90.0)) * calm;
          }
        }
        // 11 Paper Dreams: warm handmade vellum grain + gentle relief light
        else if (uMode < 10.5) {
          float fiber = (vnoise(vUv * vec2(160.0, 48.0)) - 0.5) * 0.022;
          float glow = exp(-length((vUv - vec2(0.76, 0.68)) * vec2(1.2, 1.0)) * 2.8);
          col += fiber + vec3(0.068, 0.046, 0.036) * glow * calm;
        }
        // 12 Golden Reverie: emerald lacquer radial Deco shimmer
        else if (uMode < 11.5) {
          vec2 p = vUv - vec2(0.5, 0.54);
          float ang = atan(p.y, p.x);
          float rays = pow(0.5 + 0.5 * cos(ang * 16.0), 4.0);
          float rad = exp(-length(p) * 2.8);
          col += vec3(0.075, 0.062, 0.030) * rays * rad * calm;
        }
        // 13 Upside Down City: twilight slate mist band
        else if (uMode < 12.5) {
          float mist = fbm(vUv * vec2(4.0, 2.2) + vec2(uTime * 0.018, 0.0));
          float midBand = exp(-pow((y - 0.52) * 3.4, 2.0));
          col += vec3(0.055, 0.052, 0.062) * mist * midBand * calm;
        }
        // 14 Liquid World: smoked iridescent silk currents (refined, never loud)
        else if (uMode < 13.5) {
          vec2 q = vUv * 2.4;
          float n1 = fbm(q + vec2(uTime * 0.05, -uTime * 0.035));
          float n2 = fbm(q * 1.4 + vec2(n1 * 1.5 - uTime * 0.04, n1 * 1.2));
          float irid = 0.5 + 0.5 * sin((n1 + n2) * 4.2 + uTime * 0.22);
          vec3 tealSilk = vec3(0.18, 0.34, 0.38);
          vec3 plumSilk = vec3(0.32, 0.22, 0.34);
          col = mix(col, mix(tealSilk, plumSilk, irid), (0.20 - uFocusAmount * 0.09) * n2);
        }
        // 15 Mushroom Valley: muted twilight grove luminescence
        else if (uMode < 14.5) {
          float mist = fbm(vUv * vec2(3.2, 2.6) + vec2(0.0, -uTime * 0.02));
          float floorGlow = smoothstep(0.45, 0.98, y);
          col += vec3(0.025, 0.062, 0.058) * mist * floorGlow * calm;
        }
        // 16 Ink Horizon: charcoal Xuan paper fiber + drifting ink mist
        else if (uMode < 15.5) {
          float f1 = vnoise(vUv * vec2(170.0, 40.0));
          float f2 = vnoise(vUv * vec2(26.0, 130.0));
          float paper = (f1 * 0.6 + f2 * 0.4 - 0.5) * 0.024;
          float wash = fbm(vUv * vec2(2.8, 2.0) + vec2(uTime * 0.015, 0.0));
          col += paper + vec3(0.035, 0.037, 0.040) * wash * exp(-pow((y - 0.6) * 3.0, 2.0)) * calm;
        }
        // 17 Neon Afterglow: neo-noir horizon dusk bloom (restrained rose-teal haze)
        else if (uMode < 16.5) {
          float horizon = exp(-pow((y - 0.64) * 4.5, 2.0));
          float mist = fbm(vUv * vec2(3.8, 2.0) + vec2(uTime * 0.03, 0.0));
          vec3 noirGlow = mix(vec3(0.12, 0.048, 0.088), vec3(0.035, 0.082, 0.105), smoothstep(0.2, 0.8, vUv.x));
          col += noirGlow * horizon * (0.55 + 0.45 * mist) * calm;
        }
        // 18 Clockwork Garden: warm amber rotunda atmosphere
        else if (uMode < 17.5) {
          float steam = fbm(vUv * vec2(3.4, 2.6) + vec2(uTime * 0.02, -uTime * 0.025));
          float halo = exp(-length((vUv - vec2(0.5, 0.52)) * vec2(1.1, 1.2)) * 2.6);
          col += vec3(0.085, 0.055, 0.024) * halo * (0.6 + 0.4 * steam) * calm;
        }
        // 19 Floating Kyoto: indigo-plum twilight mist & distant horizon moonwash
        else if (uMode < 18.5) {
          float mist = fbm(vUv * vec2(3.6, 2.4) + vec2(uTime * 0.02, 0.0));
          float band = exp(-pow((y - 0.64) * 3.6, 2.0));
          col += vec3(0.095, 0.056, 0.068) * band * (0.5 + 0.5 * mist) * calm;
        }
        // 20 Kaleidoscope: smoked architectural prism refraction veil
        else if (uMode < 19.5) {
          vec2 p = vUv - vec2(0.5, 0.5);
          float r = length(p);
          float ang = atan(p.y, p.x);
          float sym = abs(sin(ang * 4.0 + uTime * 0.08));
          float ring = exp(-pow((r - 0.34) * 5.2, 2.0)) * sym;
          vec3 prism = mix(vec3(0.04, 0.088, 0.095), vec3(0.095, 0.052, 0.085), 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.15));
          col += prism * ring * calm;
        }
        // 21 Last Orbit: serene orbital twilight limb & fine distant starfield
        else if (uMode < 20.5) {
          float limb = exp(-length((vUv - vec2(0.70, 0.56)) * vec2(1.25, 1.0)) * 3.2);
          col += vec3(0.036, 0.068, 0.098) * limb * calm;
          vec2 starUv = vUv * vec2(145.0, 86.0);
          vec2 cell = floor(starUv);
          vec2 f = fract(starUv) - 0.5;
          float s = hash21(cell);
          if (s > 0.992) {
            float pt = exp(-dot(f, f) * 58.0);
            col += vec3(0.22, 0.26, 0.32) * pt * (0.45 + 0.55 * sin(uTime * 1.4 + s * 80.0)) * calm;
          }
        }
        // 22 Candy Dimension (Velvet Confection): soft smoked-rose & pistachio silk wash
        else {
          float silk = fbm(vUv * vec2(3.0, 2.4) + vec2(uTime * 0.02, 0.0));
          float glow = exp(-pow((y - 0.58) * 3.0, 2.0));
          vec3 roseMint = mix(vec3(0.075, 0.042, 0.062), vec3(0.038, 0.068, 0.065), vUv.x);
          col += roseMint * glow * (0.5 + 0.5 * silk) * calm;
        }

        // Universal Focus Stage: gentle saturation restraint + luminance-aware framing
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        float isPastel = smoothstep(0.32, 0.62, luma);
        col = mix(col, vec3(luma), clamp(uDesaturation * mix(0.50, 0.22, isPastel), 0.0, 0.22));

        // Gently tame pure-white glare on bright skies while preserving silky pastel lightness
        float brightGuard = smoothstep(0.72, 0.96, luma) * uFocusAmount;
        col *= 1.0 - brightGuard * 0.12;

        // Subtle horizon atmospheric breath driven by slow-smoothed musical energy
        float horizonHalo = exp(-pow((vUv.y - 0.50) * 2.4, 2.0));
        col *= 1.0 + uAudioBreath * (0.04 + 0.028 * horizonHalo);

        // Soft editorial vignette (lighter touch on airy pastel skies so edges never look dirty gray)
        vec2 vp = (vUv - 0.5) * vec2(1.14, 1.04);
        float edge = length(vp);
        float vigAmt = uVignette * mix(0.68, 0.28, isPastel);
        float vig = smoothstep(0.46, 1.06, edge) * vigAmt;
        col = mix(col, col * (1.0 - vig), 1.0);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
        #include <colorspace_fragment>
        // Imperceptible sRGB-space micro-grain (zero gradient banding on all displays)
        float microGrain = (hash21(floor(gl_FragCoord.xy)) - 0.5) * 0.008;
        gl_FragColor.rgb = clamp(gl_FragColor.rgb + microGrain, 0.0, 1.0);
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
        float r1 = sin(p.x * 2.1 + uTime * 0.65 + sin(p.y * 3.0) * 0.7) * 0.5 + 0.5;
        float r2 = cos(p.x * 1.3 - uTime * 0.48 + p.y * 5.0) * 0.5 + 0.5;
        float shimmer = pow(r1 * r2, 2.4);

        vec2 c1 = vUv - vec2(0.32, 0.52);
        float d1 = length(c1 * vec2(2.6, 1.0));
        float ring1 = sin((d1 - fract(uTime * 0.12) * 0.58) * 44.0) * exp(-d1 * 7.2);

        vec2 c2 = vUv - vec2(0.68, 0.46);
        float d2 = length(c2 * vec2(2.6, 1.0));
        float ring2 = sin((d2 - fract(uTime * 0.12 + 0.5) * 0.58) * 44.0) * exp(-d2 * 7.2);

        vec3 baseWater = mix(vec3(0.46, 0.44, 0.52), vec3(0.70, 0.58, 0.65), vUv.y);
        vec3 sakuraRefl = vec3(0.95, 0.78, 0.85);
        vec3 col = mix(baseWater, sakuraRefl, shimmer * 0.42 + max(0.0, ring1 + ring2) * 0.24);

        float edgeFadeX = smoothstep(0.0, 0.20, vUv.x) * smoothstep(1.0, 0.80, vUv.x);
        float edgeFadeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        gl_FragColor = vec4(col, uOpacity * 0.72 * edgeFadeX * edgeFadeY);
        #include <colorspace_fragment>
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
        if (r < 0.30) {
          vec3 label = mix(vec3(0.46, 0.17, 0.13), vec3(0.34, 0.11, 0.09), smoothstep(0.08, 0.30, r));
          float ring = smoothstep(0.28, 0.29, r) * (1.0 - smoothstep(0.295, 0.305, r));
          label = mix(label, vec3(0.74, 0.58, 0.35), ring);
          gl_FragColor = vec4(label, uOpacity * 0.92);
          return;
        }

        float grooves = sin(r * 380.0) * 0.5 + 0.5;
        float trackGap = smoothstep(0.96, 1.0, sin(r * 36.0));
        float diag = abs(cos(angle - 0.62));
        float bow = pow(diag, 10.0) * 0.30 + pow(diag, 28.0) * 0.20;
        float wobble = 0.93 + 0.07 * sin(angle * 3.0 + uTime * 1.1);

        vec3 vinylBase = vec3(0.04, 0.036, 0.038);
        vec3 warmHighlight = vec3(0.84, 0.62, 0.38) * bow * wobble * (0.45 + 0.55 * grooves);
        vec3 rimBevel = vec3(0.32, 0.23, 0.15) * smoothstep(0.965, 1.0, r) * 0.45;
        vec3 col = vinylBase + warmHighlight * (1.0 - trackGap * 0.5) + rimBevel;
        gl_FragColor = vec4(col, uOpacity * 0.92);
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
        float tilt = vUv.x + (1.0 - vUv.y) * 0.24;
        float beam1 = pow(0.5 + 0.5 * sin(tilt * 12.0 + uTime * 0.32), 3.0);
        float beam2 = pow(0.5 + 0.5 * sin(tilt * 20.0 - uTime * 0.24 + 1.8), 4.0);
        float caustic = beam1 * 0.62 + beam2 * 0.48;

        float vertFade = smoothstep(0.08, 0.92, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
        float sideFade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
        float alpha = caustic * vertFade * sideFade * 0.20 * uOpacity;

        vec3 rayCol = mix(vec3(0.14, 0.48, 0.56), vec3(0.32, 0.68, 0.72), vUv.y);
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
        float mirage = sin(vUv.y * 36.0 - uTime * 0.9) * 0.012 * smoothstep(0.28, 0.7, r);
        float rd = r + mirage;
        float disc = 1.0 - smoothstep(0.36, 0.43, rd);
        float aura = exp(-r * r * 4.5) * 0.52;
        vec3 col = mix(uOuter, uInner, clamp(disc + aura * 0.35, 0.0, 1.0));
        float a = clamp(disc * 0.78 + aura * 0.50, 0.0, 1.0) * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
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
        float leadRing = smoothstep(0.018, 0.032, abs(fract(r * 4.0) - 0.5));
        float leadSpoke = smoothstep(0.07, 0.16, petals24);
        float lead = min(leadRing, leadSpoke) * (1.0 - smoothstep(0.90, 0.96, r));

        float sector = floor(mod((ang + 3.14159) / 0.5236, 4.0));
        vec3 gem = sector < 0.5 ? vec3(0.62, 0.24, 0.36)
                 : sector < 1.5 ? vec3(0.24, 0.42, 0.64)
                 : sector < 2.5 ? vec3(0.66, 0.52, 0.26)
                                : vec3(0.42, 0.28, 0.58);
        float glow = 0.76 + 0.18 * sin(uTime * 0.5 + petals12 * 3.0 + r * 4.0);
        vec3 stoneLead = vec3(0.08, 0.07, 0.12);
        vec3 col = mix(stoneLead, gem * glow * (1.05 - r * 0.32), lead);
        float outerRim = 1.0 - smoothstep(0.94, 0.98, r);
        gl_FragColor = vec4(col, outerRim * uOpacity * 0.76);
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

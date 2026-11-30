import * as THREE from "three";

/* ------------------------------------------------------------------ */
/*  1. NEON AFTERGLOW — Cyberpunk Sky + Striped Outrun Sun + Grid     */
/* ------------------------------------------------------------------ */

export function createNeonSkyAndGridShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPulse: { value: 0 },
      uFocusAmount: { value: 1.0 },
      uDesaturation: { value: 0.34 },
      uVignette: { value: 0.32 },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPulse;
      uniform float uFocusAmount;
      uniform float uDesaturation;
      uniform float uVignette;
      uniform float uAudioBreath;
      varying vec2 vUv;

      void main() {
        // Sky gradient (deep midnight violet to restrained dusk magenta horizon)
        vec3 skyTop = vec3(0.035, 0.022, 0.09);
        vec3 skyMid = vec3(0.095, 0.038, 0.20);
        vec3 skyHorizon = vec3(0.24, 0.075, 0.30);

        float horizon = 0.33;
        vec3 col;
        float focusCalm = mix(1.0, 0.34, uFocusAmount);

        if (vUv.y >= horizon) {
          float sy = clamp((vUv.y - horizon) / (1.0 - horizon), 0.0, 1.0);
          col = mix(skyHorizon, skyMid, smoothstep(0.0, 0.42, sy));
          col = mix(col, skyTop, smoothstep(0.38, 1.0, sy));

          // Retro-futuristic striped synthwave sun (softened behind skyline in Focus mode)
          vec2 sunPos = vec2(0.5, horizon + 0.14);
          vec2 d = (vUv - sunPos) * vec2(1.55, 1.0);
          float dist = length(d);
          float sunRadius = 0.145 + uPulse * 0.006;
          if (dist < sunRadius) {
            float t = clamp((vUv.y - (sunPos.y - sunRadius)) / (sunRadius * 2.0), 0.0, 1.0);
            vec3 sunCol = mix(vec3(0.86, 0.22, 0.52), vec3(0.92, 0.72, 0.36), t);
            float sliceFreq = 24.0;
            float sliceMask = smoothstep(0.42, 0.05, t);
            float stripe = step(0.28 * sliceMask, fract((vUv.y - uTime * 0.012) * sliceFreq));
            col = mix(col, sunCol, stripe * smoothstep(sunRadius, sunRadius - 0.014, dist) * mix(1.0, 0.32, uFocusAmount));
          }

          // Atmospheric sun halo bloom
          float halo = exp(-dist * dist * 14.0);
          col += vec3(0.84, 0.22, 0.52) * halo * (0.28 + uPulse * 0.16) * mix(1.0, 0.45, uFocusAmount);

          // Subtle diagonal cyber-cloud streaks
          float streak = sin(vUv.x * 11.0 + uTime * 0.15 + vUv.y * 5.0) * 0.5 + 0.5;
          col += vec3(0.10, 0.32, 0.44) * streak * smoothstep(0.0, 0.6, sy) * 0.05 * focusCalm;
        } else {
          // Perspective cyber-grid below horizon (whisper-soft in Focus mode)
          float depth = max(0.018, horizon - vUv.y);
          float z = 0.28 / depth;
          float gx = (vUv.x - 0.5) * z * 2.2;
          float gz = z + uTime * mix(1.35, 0.65, uFocusAmount);

          float lineX = 1.0 - smoothstep(0.0, 0.055, abs(fract(gx + 0.5) - 0.5));
          float lineZ = 1.0 - smoothstep(0.0, 0.075, abs(fract(gz) - 0.5));
          float grid = max(lineX, lineZ);

          float fade = smoothstep(0.0, 0.14, depth) * (1.0 - smoothstep(0.26, 0.34, depth) * 0.35);
          vec3 floorBase = mix(vec3(0.12, 0.038, 0.20), vec3(0.03, 0.02, 0.075), clamp(depth / horizon, 0.0, 1.0));
          vec3 gridCol = mix(vec3(0.16, 0.78, 0.88), vec3(0.86, 0.24, 0.60), smoothstep(0.1, 0.8, sin(gz * 0.4) * 0.5 + 0.5));
          col = floorBase + gridCol * grid * fade * (0.52 + uPulse * 0.32) * focusCalm;

          float seam = exp(-depth * 32.0);
          col += vec3(0.86, 0.30, 0.64) * seam * (0.38 + uPulse * 0.22) * mix(1.0, 0.42, uFocusAmount);
        }

        // Focus desaturation + calm center well + gentle audio breathing + vignette
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, vec3(luma), clamp(uDesaturation, 0.0, 0.48));
        col *= 1.0 + uAudioBreath * 0.06;

        float edge = length((vUv - vec2(0.5, 0.5)) * vec2(1.15, 1.0));
        col *= 1.0 - smoothstep(0.4, 0.98, edge) * uVignette;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/* ------------------------------------------------------------------ */
/*  2. NEON AFTERGLOW — Animated Holographic Ad Billboard             */
/* ------------------------------------------------------------------ */

export function createHologramPanelShader(
  accentHex: string,
  secondaryHex: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPulse: { value: 0 },
      uAccent: { value: new THREE.Color(accentHex) },
      uSecondary: { value: new THREE.Color(secondaryHex) },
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
      uniform float uPulse;
      uniform vec3 uAccent;
      uniform vec3 uSecondary;
      varying vec2 vUv;

      void main() {
        // Holographic frame border
        float bx = min(vUv.x, 1.0 - vUv.x);
        float by = min(vUv.y, 1.0 - vUv.y);
        float border = 1.0 - smoothstep(0.025, 0.048, min(bx, by));

        // Animated audio-eq hologram bars inside frame
        float colIdx = floor(vUv.x * 10.0);
        float barWave = 0.25 + 0.45 * abs(sin(colIdx * 1.17 + uTime * 2.4)) + uPulse * 0.24;
        float eqMask = step(0.14, vUv.x) * step(vUv.x, 0.86) * step(0.18, vUv.y) * step(vUv.y, 0.18 + barWave * 0.55);
        float barGap = step(0.18, fract(vUv.x * 10.0));

        // Rotating orbital emblem at upper band
        vec2 c = (vUv - vec2(0.5, 0.78)) * vec2(1.4, 1.0);
        float r = length(c);
        float ring = smoothstep(0.11, 0.095, r) * smoothstep(0.06, 0.075, r);

        // Scanline + flicker
        float scan = 0.74 + 0.26 * sin(vUv.y * 92.0 - uTime * 5.0);
        float sweep = exp(-pow((vUv.y - fract(uTime * 0.22)) * 9.0, 2.0)) * 0.35;
        float flicker = 0.92 + 0.08 * sin(uTime * 19.0) + uPulse * 0.3;

        vec3 col = mix(uAccent, uSecondary, vUv.y);
        float fill = 0.16 + border * 0.85 + eqMask * barGap * 0.58 + ring * 0.75 + sweep;
        float alpha = clamp(fill * scan * flicker, 0.0, 0.92) * uOpacity;

        gl_FragColor = vec4(col * (1.05 + uPulse * 0.55), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/* ------------------------------------------------------------------ */
/*  3. FLOATING KYOTO — Interactive Impact-Rippling Mirror Pond       */
/* ------------------------------------------------------------------ */

export function createKyotoWaterShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPulse: { value: 0 },
      uRippleX: { value: 0.5 },
      uRippleAge: { value: 10.0 },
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
      uniform float uPulse;
      uniform float uRippleX;
      uniform float uRippleAge;
      varying vec2 vUv;

      void main() {
        // Mirror sky & twilight teal-indigo water reflection
        vec3 deepWater = vec3(0.08, 0.15, 0.24);
        vec3 twilightRef = vec3(0.24, 0.23, 0.34);
        vec3 blossomGlow = vec3(0.95, 0.66, 0.78);
        vec3 lanternWarm = vec3(1.0, 0.78, 0.46);

        float grad = smoothstep(0.0, 0.85, vUv.y);
        vec3 col = mix(deepWater, twilightRef, grad);

        // Gentle horizontal wind shimmer
        float wave1 = sin(vUv.x * 26.0 + uTime * 0.9 + vUv.y * 12.0);
        float wave2 = sin(vUv.x * 42.0 - uTime * 0.65 - vUv.y * 18.0);
        float shimmer = smoothstep(0.55, 0.98, 0.5 + 0.25 * wave1 + 0.25 * wave2);
        col += blossomGlow * shimmer * 0.14;

        // Warm vertical lantern reflections on left & right banks
        float lRef = exp(-pow((vUv.x - 0.24) * 14.0, 2.0)) * (0.45 + 0.55 * sin(vUv.y * 34.0 + uTime * 2.4));
        float rRef = exp(-pow((vUv.x - 0.76) * 14.0, 2.0)) * (0.45 + 0.55 * sin(vUv.y * 31.0 - uTime * 2.1));
        col += lanternWarm * (lRef + rRef) * 0.34 * smoothstep(0.05, 0.9, vUv.y);

        // Real-time collision-triggered expanding concentric ripple ring
        vec2 rp = (vUv - vec2(uRippleX, 0.52)) * vec2(2.6, 1.0);
        float d = length(rp);
        float radius = uRippleAge * 0.42;
        float ring1 = exp(-pow((d - radius) * 26.0, 2.0));
        float ring2 = exp(-pow((d - max(0.0, radius - 0.085)) * 22.0, 2.0)) * 0.6;
        float ringFade = exp(-uRippleAge * 1.15) * step(uRippleAge, 3.8);
        col += mix(blossomGlow, vec3(1.0, 0.95, 0.98), 0.5) * (ring1 + ring2) * ringFade * 0.72;

        // Feather only top shoreline edge so water fills cleanly to bottom of viewport
        float edgeMask = smoothstep(0.0, 0.24, 1.0 - vUv.y);
        gl_FragColor = vec4(col, edgeMask * 0.92 * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/* ------------------------------------------------------------------ */
/*  4. KALEIDOSCOPE — Sound-Reactive N-Fold Prismatic Mandala         */
/* ------------------------------------------------------------------ */

export function createKaleidoscopeBackdropShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uEnergy: { value: 0 },
      uHueShift: { value: 0 },
      uSpin: { value: 0 },
      uFocusAmount: { value: 1.0 },
      uDesaturation: { value: 0.36 },
      uVignette: { value: 0.34 },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform float uEnergy;
      uniform float uHueShift;
      uniform float uSpin;
      uniform float uFocusAmount;
      uniform float uDesaturation;
      uniform float uVignette;
      uniform float uAudioBreath;
      varying vec2 vUv;

      vec3 palette(float t) {
        vec3 a = vec3(0.20, 0.14, 0.32);
        vec3 b = vec3(0.28, 0.24, 0.34);
        vec3 c = vec3(1.0, 1.0, 1.0);
        vec3 d = vec3(0.02, 0.33, 0.67);
        return a + b * cos(6.28318 * (c * t + d));
      }

      void main() {
        vec2 p = (vUv - 0.5) * vec2(1.6, 1.0);
        float r = length(p);
        float a = atan(p.y, p.x) + uSpin;

        float folds = 8.0;
        float sector = 6.2831853 / folds;
        a = mod(a, sector);
        a = abs(a - sector * 0.5);

        vec2 kp = vec2(cos(a), sin(a)) * r;

        float w1 = sin(kp.x * 16.0 - uTime * 0.6 + uEnergy * 1.1) * cos(kp.y * 14.0 + uTime * 0.45);
        float w2 = abs(sin(r * 20.0 - uTime * 0.85 - a * 6.0));
        float facet = abs(sin((kp.x * 1.2 + kp.y * 0.85) * 18.0 + uTime * 0.28));
        float diamond = abs(fract((kp.x - kp.y) * 4.4 + uTime * 0.09) - 0.5);

        float pattern = 0.45 + 0.3 * w1 + 0.25 * w2;
        vec3 base = vec3(0.055, 0.04, 0.12);
        vec3 prism = palette(pattern * 0.65 + r * 0.55 + uHueShift * 0.16);

        float lineScale = mix(1.0, 0.18, uFocusAmount);
        float line = smoothstep(0.94, 0.995, facet) * (0.28 + uEnergy * 0.35) * lineScale;
        float bevelGlint = (1.0 - smoothstep(0.0, 0.045, diamond)) * (0.22 + uEnergy * 0.26) * lineScale;
        vec3 col = mix(base, prism, mix(0.52, 0.24, uFocusAmount) + uEnergy * 0.12)
          + vec3(0.42, 0.86, 0.94) * line
          + vec3(0.90, 0.52, 0.88) * bevelGlint;

        // Wide calm velvet center well in Focus mode so notes & ball dominate cleanly
        float centerCalm = smoothstep(0.08, mix(0.44, 0.72, uFocusAmount), r);
        col = mix(base * 1.18, col, mix(0.38, 0.18, uFocusAmount) + mix(0.62, 0.82, uFocusAmount) * centerCalm);

        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, vec3(luma), clamp(uDesaturation, 0.0, 0.48));
        col *= 1.0 + uAudioBreath * 0.06;
        col *= 1.0 - smoothstep(0.52, 1.08, r) * uVignette;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/* ------------------------------------------------------------------ */
/*  4B. CLOCKWORK GARDEN — Warm Amber Victorian Clocktower Backdrop   */
/* ------------------------------------------------------------------ */

export function createClockworkBackdropShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPulse: { value: 0 },
      uFocusAmount: { value: 1.0 },
      uDesaturation: { value: 0.28 },
      uVignette: { value: 0.3 },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPulse;
      uniform float uFocusAmount;
      uniform float uDesaturation;
      uniform float uVignette;
      uniform float uAudioBreath;
      varying vec2 vUv;

      void main() {
        vec3 topCol = vec3(0.11, 0.08, 0.055);
        vec3 midCol = vec3(0.22, 0.15, 0.092);
        vec3 botCol = vec3(0.085, 0.06, 0.04);

        vec3 col = mix(botCol, midCol, smoothstep(0.0, 0.45, vUv.y));
        col = mix(col, topCol, smoothstep(0.55, 1.0, vUv.y));

        vec2 d = (vUv - vec2(0.5, 0.54)) * vec2(1.3, 1.0);
        float glow = exp(-dot(d, d) * 3.8);
        col += vec3(0.34, 0.21, 0.08) * glow * (0.65 + uPulse * 0.22) * mix(1.0, 0.45, uFocusAmount);

        float rib = exp(-pow(fract(vUv.x * 12.0) - 0.5, 2.0) * 180.0);
        col += vec3(0.18, 0.12, 0.06) * rib * mix(0.14, 0.04, uFocusAmount);

        float wave = 0.5 + 0.5 * sin(vUv.x * 9.0 + uTime * 0.35) * cos(vUv.y * 7.0 - uTime * 0.25);
        col += vec3(0.12, 0.08, 0.03) * wave * glow * mix(0.35, 0.14, uFocusAmount);

        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, vec3(luma), clamp(uDesaturation, 0.0, 0.45));
        col *= 1.0 + uAudioBreath * 0.06;
        float edge = length((vUv - 0.5) * vec2(1.18, 1.04));
        col *= 1.0 - smoothstep(0.38, 0.98, edge) * uVignette;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/* ------------------------------------------------------------------ */
/*  4C. LAST ORBIT — Deep-Space Atmospheric Teal Nebula Backdrop      */
/* ------------------------------------------------------------------ */

export function createLastOrbitBackdropShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPulse: { value: 0 },
      uFocusAmount: { value: 1.0 },
      uDesaturation: { value: 0.22 },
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
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPulse;
      uniform float uFocusAmount;
      uniform float uDesaturation;
      uniform float uVignette;
      uniform float uAudioBreath;
      varying vec2 vUv;

      void main() {
        vec3 deepTop = vec3(0.025, 0.04, 0.08);
        vec3 midSpace = vec3(0.055, 0.095, 0.16);
        vec3 deepBot = vec3(0.02, 0.032, 0.065);

        vec3 col = mix(deepBot, midSpace, smoothstep(0.0, 0.55, vUv.y));
        col = mix(col, deepTop, smoothstep(0.55, 1.0, vUv.y));

        float diag = (vUv.x * 0.65 + vUv.y * 0.75) - 0.72;
        float band = exp(-diag * diag * 12.0);
        float wisp = 0.5 + 0.5 * sin(vUv.x * 8.0 + vUv.y * 5.0 + uTime * 0.12);
        col += vec3(0.10, 0.22, 0.34) * band * (0.45 + 0.55 * wisp) * mix(1.0, 0.55, uFocusAmount);

        vec2 pDist = (vUv - vec2(0.68, 0.64)) * vec2(1.4, 1.0);
        float scatter = exp(-dot(pDist, pDist) * 5.0);
        col += vec3(0.14, 0.38, 0.54) * scatter * (0.32 + uPulse * 0.16) * mix(1.0, 0.55, uFocusAmount);

        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, vec3(luma), clamp(uDesaturation, 0.0, 0.4));
        col *= 1.0 + uAudioBreath * 0.06;
        float edge = length((vUv - 0.5) * vec2(1.18, 1.04));
        col *= 1.0 - smoothstep(0.4, 0.98, edge) * uVignette;

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/* ------------------------------------------------------------------ */
/*  5. LAST ORBIT — Banded Distant Gas Giant with Atmospheric Limb    */
/* ------------------------------------------------------------------ */

export function createPlanetAtmosphereShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPulse: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPulse;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec2 vUv;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        vec3 L = normalize(vec3(-0.68, 0.48, 0.55));

        float ndl = dot(N, L);
        float lit = smoothstep(-0.18, 0.72, ndl);

        // Atmospheric gas bands drifting subtly
        float y = vUv.y;
        float swirl = sin(vUv.x * 12.0 + uTime * 0.08 + y * 9.0) * 0.025;
        float b1 = sin((y + swirl) * 24.0) * 0.5 + 0.5;
        float b2 = sin((y - swirl * 1.4) * 52.0) * 0.5 + 0.5;

        vec3 bandDeep = vec3(0.08, 0.17, 0.30);
        vec3 bandMid = vec3(0.20, 0.38, 0.56);
        vec3 bandLight = vec3(0.46, 0.69, 0.84);
        vec3 surface = mix(bandDeep, bandMid, b1);
        surface = mix(surface, bandLight, b2 * 0.45);

        // Day/night terminator + subtle night-side ambient
        vec3 col = surface * (0.08 + lit * 0.94);

        // Fresnel cyan-ice atmospheric rim glow on sunlit limb
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.8);
        float sunRim = smoothstep(-0.25, 0.55, ndl);
        col += vec3(0.36, 0.82, 1.0) * fresnel * (0.55 + sunRim * 0.85 + uPulse * 0.35);

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

/* ------------------------------------------------------------------ */
/*  Procedural CanvasTexture Helpers (SRGBColorSpace, lightweight)    */
/* ------------------------------------------------------------------ */

export function makeClockDialTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  const cx = 256;
  const cy = 256;

  // Antique parchment / brushed brass radial dial
  const bg = g.createRadialGradient(cx, cy, 18, cx, cy, 248);
  bg.addColorStop(0, "#3A281A");
  bg.addColorStop(0.55, "#281C13");
  bg.addColorStop(0.84, "#4A3421");
  bg.addColorStop(1, "#1D140D");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);

  // Concentric filigree brass rings
  g.strokeStyle = "#D8A960";
  g.lineWidth = 4;
  for (const r of [240, 214, 162, 108, 42]) {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }

  // 60 minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    const r0 = major ? 214 : 224;
    const r1 = 238;
    g.strokeStyle = major ? "#F3CE8A" : "rgba(216,169,96,0.55)";
    g.lineWidth = major ? 4 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.stroke();
  }

  // Roman numerals
  const numerals = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  g.fillStyle = "#F4D59A";
  g.font = "bold 28px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  numerals.forEach((txt, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    g.save();
    g.translate(cx + Math.cos(a) * 188, cy + Math.sin(a) * 188);
    g.rotate(a + Math.PI / 2);
    g.fillText(txt, 0, 0);
    g.restore();
  });

  // Astrolabe compass star rays
  g.strokeStyle = "rgba(227,168,87,0.45)";
  g.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
    g.lineTo(cx + Math.cos(a) * 160, cy + Math.sin(a) * 160);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePeppermintTexture(
  primary = "#FF6EA9",
  secondary = "#FFF7FA",
  accent = "#7CE8D8"
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const cx = 128;
  const cy = 128;

  g.fillStyle = secondary;
  g.fillRect(0, 0, 256, 256);

  const slices = 8;
  for (let r = 132; r > 4; r -= 2) {
    const twist = (132 - r) * 0.032;
    for (let i = 0; i < slices; i++) {
      const a0 = (i / slices) * Math.PI * 2 + twist;
      const a1 = ((i + 0.48) / slices) * Math.PI * 2 + twist;
      g.beginPath();
      g.arc(cx, cy, r, a0, a1);
      g.strokeStyle = i % 2 === 0 ? primary : accent;
      g.lineWidth = 3.2;
      g.stroke();
    }
  }

  // Glossy candy center dot
  g.beginPath();
  g.arc(cx, cy, 12, 0, Math.PI * 2);
  g.fillStyle = secondary;
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCandyStripeTexture(
  stripeA = "#FF7AA8",
  stripeB = "#FFF8FB",
  stripeC = "#8EE8DC"
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = stripeB;
  g.fillRect(0, 0, 256, 256);

  g.lineWidth = 28;
  for (let i = -256; i < 512; i += 64) {
    g.strokeStyle = stripeA;
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 256, 256);
    g.stroke();

    g.strokeStyle = stripeC;
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(i + 28, 0);
    g.lineTo(i + 284, 256);
    g.stroke();
    g.lineWidth = 28;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSolarArrayTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0F2442";
  g.fillRect(0, 0, 256, 256);

  // Photovoltaic cells
  g.strokeStyle = "#3E6D9C";
  g.lineWidth = 3;
  for (let x = 0; x <= 256; x += 32) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 256);
    g.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }

  // Fine silver collector busbars
  g.strokeStyle = "rgba(182, 224, 255, 0.35)";
  g.lineWidth = 1;
  for (let y = 16; y < 256; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

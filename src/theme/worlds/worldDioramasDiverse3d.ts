import * as THREE from "three";
import type { BackgroundThemeId, GraphicsQuality } from "../backgroundThemes.ts";
import {
  createAmbientMoteField,
  createAtmosphericHorizonShader,
  createBeveledArchPortal,
  createCurvedArchitecturalRib,
  createPrecisionRing,
  createSmoothHorizonRidge,
  createVolumetricLightCurtainShader,
  makeBrushedMetalMaterial,
  makeMatteArchitecturalMaterial,
} from "./architecturalPrimitives3d.ts";
import { markRole } from "./worldComposition.ts";
import { createSunDiscShader } from "./worldShaders3d.ts";
import {
  createBackdropMaterial,
  disposeObjectDeep,
  makeOpacityController,
  type WorldDiorama3D,
} from "./worldShared3d.ts";

/**
 * 6 Signature Architectural Worlds:
 * - floating_kyoto
 * - clockwork_garden
 * - last_orbit
 * - kaleidoscope
 * - neon_afterglow
 * - candy_dimension (Velvet Confection Atelier)
 */

function createFloatingKyoto(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("floating_kyoto");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  // Calm twilight mirror water horizon plane (4-edge smooth fade)
  const waterMat = createAtmosphericHorizonShader({
    nearHex: "#4d3c56",
    farHex: "#876178",
    shimmerHex: "#f4b9c8",
    mode: "water",
    opacity: 0.68,
  });
  shaderMats.push(waterMat);
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 620), waterMat);
  waterMesh.rotation.x = -Math.PI * 0.41;
  waterMesh.position.set(0, -355, -540);
  markRole(waterMesh, "landmark");
  group.add(waterMesh);

  // Smooth receding mauve-indigo twilight mountain ridges
  const ridgeFar = createSmoothHorizonRidge({
    width: 2400,
    baseHeight: 110,
    peaks: [
      [-0.36, 170],
      [-0.12, 85],
      [0.18, 130],
      [0.40, 195],
    ],
    material: makeMatteArchitecturalMaterial(0x524568, { roughness: 0.90 }),
    thickness: 4,
  });
  ridgeFar.position.set(0, -420, -560);
  markRole(ridgeFar, "landmark");
  group.add(ridgeFar);

  const ridgeMid = createSmoothHorizonRidge({
    width: 2200,
    baseHeight: 80,
    peaks: [
      [-0.42, 130],
      [-0.22, 62],
      [0.24, 72],
      [0.44, 145],
    ],
    material: makeMatteArchitecturalMaterial(0x3c3452, { roughness: 0.88 }),
    thickness: 4,
  });
  ridgeMid.position.set(0, -430, -450);
  markRole(ridgeMid, "detail");
  group.add(ridgeMid);

  // Minimalist architectural vermilion torii framing silhouette on outer flanks
  const vermilionMat = makeMatteArchitecturalMaterial(0x9e3b3f, { roughness: 0.76 });
  const darkCapMat = makeMatteArchitecturalMaterial(0x2a2438, { roughness: 0.80 });
  const toriiFrame = new THREE.Group();
  toriiFrame.position.set(0, -20, -340);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(16, 20, 780, 16), vermilionMat);
    pillar.position.set(side * 580, -30, 0);
    pillar.rotation.z = side * 0.025;
    toriiFrame.add(pillar);
  }

  // Swept graceful kasagi upper lintel curve (high above the playfield)
  const kasagi = createCurvedArchitecturalRib({
    points: [
      new THREE.Vector3(-690, 368, 0),
      new THREE.Vector3(-340, 344, 0),
      new THREE.Vector3(0, 336, 0),
      new THREE.Vector3(340, 344, 0),
      new THREE.Vector3(690, 368, 0),
    ],
    radius: 17,
    material: darkCapMat,
    tubularSegments: 64,
    radialSegments: 12,
  });
  toriiFrame.add(kasagi);

  const nuki = createCurvedArchitecturalRib({
    points: [
      new THREE.Vector3(-625, 290, 0),
      new THREE.Vector3(0, 286, 0),
      new THREE.Vector3(625, 290, 0),
    ],
    radius: 10,
    material: vermilionMat,
    tubularSegments: 48,
    radialSegments: 10,
  });
  toriiFrame.add(nuki);
  markRole(toriiFrame, "landmark");
  group.add(toriiFrame);

  // Subtle twilight mist veil
  const mistMat = createVolumetricLightCurtainShader({
    topHex: "#d89ab0",
    bottomHex: "#2d2544",
    slant: -0.12,
    density: 7.0,
    speed: 0.16,
    opacity: 0.14,
  });
  shaderMats.push(mistMat);
  const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(1800, 900), mistMat);
  mistPlane.position.set(0, 40, -490);
  markRole(mistPlane, "accent");
  group.add(mistPlane);

  // Delicate drifting sakura petals
  const petals = createAmbientMoteField({
    count: quality === "high" ? 30 : 14,
    seed: 1901,
    colorHex: 0xdca2b6,
    emissiveHex: 0x8f566c,
    opacity: 0.56,
    shape: "petal",
    driftMode: "fall",
    speed: 14,
    sizeMin: 3.0,
    sizeMax: 5.4,
  });
  markRole(petals.mesh, "detail");
  group.add(petals.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "floating_kyoto",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      waterMat.uniforms.uTime.value = clock;
      waterMat.uniforms.uAudio.value = audioEnergy;
      mistMat.uniforms.uTime.value = clock;
      mistMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      petals.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createClockworkGarden(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("clockwork_garden");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const brassMat = makeBrushedMetalMaterial(0x9a7846, { roughness: 0.44, metalness: 0.74 });
  const darkIronMat = makeMatteArchitecturalMaterial(0x241d17, { roughness: 0.78, metalness: 0.16 });
  const bronzeAccent = makeBrushedMetalMaterial(0x7c5a34, { roughness: 0.48, metalness: 0.68 });

  // Architectural conservatory rotunda framing ribs on outer left & right
  const rotunda = new THREE.Group();
  rotunda.position.set(0, 0, -320);
  for (const side of [-1, 1]) {
    const outerRib = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 680, -440, 20),
        new THREE.Vector3(side * 635, -80, -10),
        new THREE.Vector3(side * 540, 250, -30),
        new THREE.Vector3(side * 340, 440, -50),
      ],
      radius: 14,
      material: darkIronMat,
      tubularSegments: 48,
    });
    rotunda.add(outerRib);

    const innerBrassRib = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 645, -420, 12),
        new THREE.Vector3(side * 602, -70, -16),
        new THREE.Vector3(side * 510, 235, -34),
        new THREE.Vector3(side * 320, 415, -52),
      ],
      radius: 4.5,
      material: brassMat,
      tubularSegments: 48,
    });
    rotunda.add(innerBrassRib);
  }
  markRole(rotunda, "landmark");
  group.add(rotunda);

  // Recessed precision horological astrolabe rings (clean concentric geometry, zero chunky gear collisions)
  const horology = new THREE.Group();
  horology.position.set(0, 18, -420);

  const ringOuter = createPrecisionRing({
    radius: 365,
    tubeRadius: 5.5,
    material: bronzeAccent,
    accentMaterial: brassMat,
    tickCount: 36,
  });
  const ringMid = createPrecisionRing({
    radius: 275,
    tubeRadius: 4.2,
    material: brassMat,
    accentMaterial: darkIronMat,
    tickCount: 24,
  });
  ringMid.rotation.x = 0.24;
  ringMid.rotation.y = -0.18;

  const ringInner = createPrecisionRing({
    radius: 188,
    tubeRadius: 3.2,
    material: bronzeAccent,
    tickCount: 12,
  });
  ringInner.rotation.x = -0.22;
  ringInner.rotation.y = 0.26;

  horology.add(ringOuter, ringMid, ringInner);
  markRole(horology, "landmark");
  group.add(horology);

  // Subtle architectural obsidian floor wash
  const floorMat = createAtmosphericHorizonShader({
    nearHex: "#18120c",
    farHex: "#2d2016",
    shimmerHex: "#c99b56",
    mode: "obsidian",
    opacity: 0.56,
  });
  shaderMats.push(floorMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2200, 620), floorMat);
  floor.rotation.x = -Math.PI * 0.42;
  floor.position.set(0, -375, -550);
  markRole(floor, "detail");
  group.add(floor);

  // Warm conservatory light curtain
  const warmCurtain = createVolumetricLightCurtainShader({
    topHex: "#d8a866",
    bottomHex: "#2a1e14",
    slant: 0.18,
    density: 8.5,
    speed: 0.15,
    opacity: 0.13,
  });
  shaderMats.push(warmCurtain);
  const curtainMesh = new THREE.Mesh(new THREE.PlaneGeometry(1700, 900), warmCurtain);
  curtainMesh.position.set(0, 30, -490);
  markRole(curtainMesh, "accent");
  group.add(curtainMesh);

  // Fine brass dust motes
  const motes = createAmbientMoteField({
    count: quality === "high" ? 26 : 12,
    seed: 1802,
    colorHex: 0xd9b06c,
    emissiveHex: 0x8f6632,
    opacity: 0.48,
    shape: "sphere",
    driftMode: "rise",
    speed: 10,
    sizeMin: 1.8,
    sizeMax: 3.6,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "clockwork_garden",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      floorMat.uniforms.uTime.value = clock;
      floorMat.uniforms.uAudio.value = audioEnergy;
      warmCurtain.uniforms.uTime.value = clock;
      warmCurtain.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);

      ringOuter.rotation.z = clock * 0.035;
      ringMid.rotation.z = -clock * 0.058;
      ringMid.rotation.y = -0.18 + Math.sin(clock * 0.18) * 0.12;
      ringInner.rotation.z = clock * 0.085;
      ringInner.rotation.x = -0.22 + Math.cos(clock * 0.14) * 0.10;
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createLastOrbit(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("last_orbit");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const titaniumMat = makeBrushedMetalMaterial(0x3a4658, { roughness: 0.48, metalness: 0.66 });
  const hullDarkMat = makeMatteArchitecturalMaterial(0x141b28, { roughness: 0.78, metalness: 0.16 });

  // Sleek curved orbital observatory viewport frame on outer flanks
  const viewport = new THREE.Group();
  viewport.position.set(0, 0, -290);
  for (const side of [-1, 1]) {
    const outerArc = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 660, -410, 10),
        new THREE.Vector3(side * 690, -140, 0),
        new THREE.Vector3(side * 690, 140, 0),
        new THREE.Vector3(side * 610, 390, -20),
      ],
      radius: 16,
      material: hullDarkMat,
      tubularSegments: 48,
    });
    viewport.add(outerArc);

    const trimArc = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 630, -395, 14),
        new THREE.Vector3(side * 658, -135, 4),
        new THREE.Vector3(side * 658, 135, 4),
        new THREE.Vector3(side * 584, 375, -16),
      ],
      radius: 3.6,
      material: titaniumMat,
      tubularSegments: 48,
    });
    viewport.add(trimArc);
  }
  markRole(viewport, "landmark");
  group.add(viewport);

  // Distant ringed gas giant tucked gracefully into upper-right observatory vista
  const planetGroup = new THREE.Group();
  planetGroup.position.set(420, 125, -660);

  const planetMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 1 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec2 vUv;
      void main() {
        vec3 lightDir = normalize(vec3(-0.62, 0.45, 0.64));
        float ndl = dot(normalize(vNormal), lightDir);
        float lit = smoothstep(-0.18, 0.85, ndl);
        float band = 0.5 + 0.5 * sin(vUv.y * 28.0 + sin(vUv.x * 6.0 + uTime * 0.04) * 0.5);
        vec3 shadowCol = vec3(0.03, 0.05, 0.09);
        vec3 bodyCol = mix(vec3(0.14, 0.25, 0.36), vec3(0.28, 0.44, 0.56), band);
        float rim = pow(1.0 - max(0.0, normalize(vNormal).z), 3.0) * smoothstep(-0.1, 0.5, ndl);
        vec3 col = mix(shadowCol, bodyCol, lit) + vec3(0.32, 0.54, 0.70) * rim * 0.42;
        gl_FragColor = vec4(col, uOpacity * 0.94);
      }
    `,
    transparent: true,
  });
  shaderMats.push(planetMat);

  const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(195, 48, 36), planetMat);
  planetGroup.add(planetMesh);

  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying float vRad;
      void main() {
        vRad = (length(position.xy) - 225.0) / 140.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vRad;
      void main() {
        float r = clamp(vRad, 0.0, 1.0);
        float edgeMask = smoothstep(0.0, 0.12, r) * (1.0 - smoothstep(0.88, 1.0, r));
        float striations = 0.55 + 0.45 * sin(r * 42.0);
        float gap = 1.0 - smoothstep(0.46, 0.50, r) * (1.0 - smoothstep(0.55, 0.59, r)) * 0.72;
        vec3 col = mix(vec3(0.24, 0.38, 0.50), vec3(0.56, 0.70, 0.80), striations);
        float alpha = edgeMask * gap * 0.42 * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  shaderMats.push(ringMat);

  const ringPlane = new THREE.Mesh(new THREE.RingGeometry(225, 365, 96), ringMat);
  ringPlane.rotation.set(Math.PI * 0.40, 0.24, -0.32);
  planetGroup.add(ringPlane);
  markRole(planetGroup, "landmark");
  group.add(planetGroup);

  // Subtle wide orbital meridian ring
  const orbitArc = createPrecisionRing({
    radius: 520,
    tubeRadius: 2.2,
    material: makeBrushedMetalMaterial(0x4b6a84, { roughness: 0.50, opacity: 0.45 }),
  });
  orbitArc.position.set(0, -10, -580);
  orbitArc.rotation.set(0.34, -0.18, 0.14);
  markRole(orbitArc, "detail");
  group.add(orbitArc);

  // Quiet star-dust motes
  const stars = createAmbientMoteField({
    count: quality === "high" ? 30 : 14,
    seed: 2103,
    colorHex: 0xa6c8e2,
    emissiveHex: 0x5c84a4,
    opacity: 0.46,
    shape: "sphere",
    driftMode: "orbit",
    speed: 6,
    sizeMin: 1.5,
    sizeMax: 3.0,
  });
  markRole(stars.mesh, "detail");
  group.add(stars.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "last_orbit",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      planetMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
      orbitArc.rotation.z = 0.14 + clock * 0.015;
      planetGroup.position.y = 125 + Math.sin(clock * 0.18) * 6;
      stars.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createKaleidoscope(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("kaleidoscope");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const smokedTealMetal = makeBrushedMetalMaterial(0x4f7f8a, { roughness: 0.44, metalness: 0.68, opacity: 0.72 });
  const smokedPlumMetal = makeBrushedMetalMaterial(0x7c547e, { roughness: 0.46, metalness: 0.65, opacity: 0.68 });
  const obsidianMat = makeMatteArchitecturalMaterial(0x161228, { roughness: 0.80 });

  // Architectural outer octagonal framing portal
  const portal = createBeveledArchPortal({
    outerWidth: 1680,
    outerHeight: 1120,
    openingWidth: 1180,
    openingHeight: 920,
    depth: 22,
    bevelSize: 4,
    style: "minimal_portal",
    material: obsidianMat,
  });
  portal.position.set(0, -10, -340);
  markRole(portal, "landmark");
  group.add(portal);

  // Concentric architectural smoked-prism rings in deep recessed apse
  const chamber = new THREE.Group();
  chamber.position.set(0, 10, -450);

  const ring1 = createPrecisionRing({
    radius: 390,
    tubeRadius: 4.5,
    material: smokedTealMetal,
    tickCount: 24,
  });
  const ring2 = createPrecisionRing({
    radius: 300,
    tubeRadius: 3.6,
    material: smokedPlumMetal,
    tickCount: 16,
  });
  const ring3 = createPrecisionRing({
    radius: 215,
    tubeRadius: 2.8,
    material: smokedTealMetal,
    tickCount: 12,
  });

  // Clean wireframe-like thin polygonal crystal frames (zero overlapping chunky solids)
  const hexGeo = new THREE.RingGeometry(246, 250, 8);
  const hexMat = makeBrushedMetalMaterial(0x6c8ca0, { roughness: 0.42, opacity: 0.48 });
  hexMat.side = THREE.DoubleSide;
  const hexRing = new THREE.Mesh(hexGeo, hexMat);

  chamber.add(ring1, ring2, ring3, hexRing);
  markRole(chamber, "landmark");
  group.add(chamber);

  // Subtle spectral refraction veil
  const prismCurtain = createVolumetricLightCurtainShader({
    topHex: "#5ea6ae",
    bottomHex: "#7e4f7c",
    slant: -0.14,
    density: 9.0,
    speed: 0.18,
    opacity: 0.14,
  });
  shaderMats.push(prismCurtain);
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(1700, 960), prismCurtain);
  curtain.position.set(0, 0, -520);
  markRole(curtain, "accent");
  group.add(curtain);

  // Sparse faceted diamond motes
  const motes = createAmbientMoteField({
    count: quality === "high" ? 24 : 12,
    seed: 2004,
    colorHex: 0x8ac8cc,
    emissiveHex: 0x5c4270,
    opacity: 0.44,
    shape: "diamond",
    driftMode: "orbit",
    speed: 7,
    sizeMin: 2.0,
    sizeMax: 3.8,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "kaleidoscope",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      prismCurtain.uniforms.uTime.value = clock;
      prismCurtain.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);

      const speedBoost = 1 + audioEnergy * 0.45;
      ring1.rotation.z += dt * 0.055 * speedBoost;
      ring2.rotation.z -= dt * 0.08 * speedBoost;
      ring3.rotation.z += dt * 0.11 * speedBoost;
      hexRing.rotation.z -= dt * 0.04 * speedBoost;
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createNeonAfterglow(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("neon_afterglow");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const noirSlateMat = makeMatteArchitecturalMaterial(0x130e22, { roughness: 0.80, metalness: 0.10 });
  const roseTrimMat = makeBrushedMetalMaterial(0x9a4b72, {
    roughness: 0.44,
    emissiveHex: 0x622444,
    emissiveIntensity: 0.42,
  });
  const tealTrimMat = makeBrushedMetalMaterial(0x427c90, {
    roughness: 0.44,
    emissiveHex: 0x204d5c,
    emissiveIntensity: 0.40,
  });

  // Sleek neo-noir architectural portal framing the outer viewport
  const portal = createBeveledArchPortal({
    outerWidth: 1680,
    outerHeight: 1120,
    openingWidth: 1160,
    openingHeight: 900,
    depth: 26,
    bevelSize: 3.5,
    style: "minimal_portal",
    material: noirSlateMat,
  });
  portal.position.set(0, -10, -320);
  markRole(portal, "landmark");
  group.add(portal);

  // Thin vertical architectural light inlays along outer pilasters (restrained neo-noir)
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 680, 4),
      side < 0 ? tealTrimMat : roseTrimMat
    );
    strip.position.set(side * 586, -20, -304);
    markRole(strip, "accent");
    group.add(strip);
  }

  // Restrained dusk solar disc low on the far horizon
  const sunMat = createSunDiscShader("#d890a4", "#5c2748");
  shaderMats.push(sunMat);
  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), sunMat);
  sunDisc.position.set(0, 30, -540);
  markRole(sunDisc, "landmark");
  group.add(sunDisc);

  // Smooth perspective horizon grid floor (fades seamlessly on all 4 edges)
  const gridMat = createAtmosphericHorizonShader({
    nearHex: "#0f0a1d",
    farHex: "#241332",
    shimmerHex: "#629eb0",
    mode: "grid",
    opacity: 0.56,
  });
  shaderMats.push(gridMat);
  const gridFloor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 620), gridMat);
  gridFloor.rotation.x = -Math.PI * 0.42;
  gridFloor.position.set(0, -360, -550);
  markRole(gridFloor, "landmark");
  group.add(gridFloor);

  // Subtle rain-haze atmospheric motes
  const motes = createAmbientMoteField({
    count: quality === "high" ? 26 : 12,
    seed: 1705,
    colorHex: 0x98b4cc,
    emissiveHex: 0x5c3664,
    opacity: 0.42,
    shape: "sphere",
    driftMode: "fall",
    speed: 18,
    sizeMin: 1.5,
    sizeMax: 2.8,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "neon_afterglow",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      sunMat.uniforms.uTime.value = clock;
      gridMat.uniforms.uTime.value = clock;
      gridMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createCandyDimension(quality: GraphicsQuality): WorldDiorama3D {
  // Elevated Parisian Velvet Confection Atelier — zero loud cartoon lollipops or clunky domes!
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("candy_dimension");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const frostedRoseMat = makeMatteArchitecturalMaterial(0xdcbcc9, { roughness: 0.82 });
  const pistachioArchMat = makeMatteArchitecturalMaterial(0xc0d2cc, { roughness: 0.84 });
  const champagneMat = makeBrushedMetalMaterial(0xd4b28a, { roughness: 0.44, metalness: 0.62 });

  // Sculpted Parisian ogee-arch architectural portal framing the outer gallery
  const mainArch = createBeveledArchPortal({
    outerWidth: 1680,
    outerHeight: 1120,
    openingWidth: 1220,
    openingHeight: 920,
    depth: 22,
    bevelSize: 4.5,
    style: "ogee",
    material: frostedRoseMat,
  });
  mainArch.position.set(0, -18, -330);
  markRole(mainArch, "landmark");
  group.add(mainArch);

  // Recessed secondary pastel pistachio arch silhouette in depth
  const backArch = createBeveledArchPortal({
    outerWidth: 1580,
    outerHeight: 1060,
    openingWidth: 1000,
    openingHeight: 810,
    depth: 16,
    bevelSize: 3.5,
    style: "semicircular",
    material: pistachioArchMat,
  });
  backArch.position.set(0, -30, -455);
  markRole(backArch, "detail");
  group.add(backArch);

  // Delicate champagne-gold sculptural medallion ring high in the recessed vault
  const medallion = createPrecisionRing({
    radius: 210,
    tubeRadius: 3.4,
    material: champagneMat,
    tickCount: 16,
  });
  medallion.position.set(0, 70, -505);
  markRole(medallion, "accent");
  group.add(medallion);

  // Silky pistachio-rose pastel horizon mist basin
  const mistMat = createAtmosphericHorizonShader({
    nearHex: "#c9becd",
    farHex: "#d6e2dc",
    shimmerHex: "#fff2f6",
    mode: "mist",
    opacity: 0.66,
  });
  shaderMats.push(mistMat);
  const mistFloor = new THREE.Mesh(new THREE.PlaneGeometry(2200, 620), mistMat);
  mistFloor.rotation.x = -Math.PI * 0.42;
  mistFloor.position.set(0, -360, -550);
  markRole(mistFloor, "landmark");
  group.add(mistFloor);

  // Soft pearlescent confection motes drifting upward slowly
  const motes = createAmbientMoteField({
    count: quality === "high" ? 26 : 12,
    seed: 2206,
    colorHex: 0xf4b6cc,
    emissiveHex: 0xdc94ae,
    opacity: 0.62,
    shape: "sphere",
    driftMode: "rise",
    speed: 11,
    sizeMin: 2.0,
    sizeMax: 4.0,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "candy_dimension",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      mistMat.uniforms.uTime.value = clock;
      mistMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      medallion.rotation.z = Math.sin(clock * 0.16) * 0.12;
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

export function buildDiverseDioramaForWorld(
  id: BackgroundThemeId,
  quality: GraphicsQuality
): WorldDiorama3D | null {
  switch (id) {
    case "floating_kyoto":
      return createFloatingKyoto(quality);
    case "clockwork_garden":
      return createClockworkGarden(quality);
    case "last_orbit":
      return createLastOrbit(quality);
    case "kaleidoscope":
      return createKaleidoscope(quality);
    case "neon_afterglow":
      return createNeonAfterglow(quality);
    case "candy_dimension":
      return createCandyDimension(quality);
    default:
      return null;
  }
}

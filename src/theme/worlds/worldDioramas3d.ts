import * as THREE from "three";
import type {
  BackdropDensityMode,
  BackgroundThemeId,
  GraphicsQuality,
} from "../backgroundThemes.ts";
import {
  createAmbientMoteField,
  createAtmosphericHorizonShader,
  createCurvedArchitecturalRib,
  createFlutedAcousticBay,
  createSmoothHorizonRidge,
  createVolumetricLightCurtainShader,
  makeBrushedMetalMaterial,
  makeMatteArchitecturalMaterial,
} from "./architecturalPrimitives3d.ts";
import { applyWorldFocusStage, markRole } from "./worldComposition.ts";
import { buildExtraDioramaForWorld } from "./worldDioramas3dExtra.ts";
import { buildDiverseDioramaForWorld } from "./worldDioramasDiverse3d.ts";
import {
  createAbyssalGodRayShader,
  createSakuraWaterShader,
  createVinylDiscShader,
} from "./worldShaders3d.ts";
import {
  createBackdropMaterial,
  disposeObjectDeep,
  makeOpacityController,
  type WorldDiorama3D,
} from "./worldShared3d.ts";

export type { WorldDiorama3D } from "./worldShared3d.ts";

/**
 * Flagship Core Worlds:
 * - sakura_sanctuary (Twilight Japanese Engawa Pavilion & Mirror Pond)
 * - vinyl_memories (Fluted Walnut Listening Lounge & Spinning LP — Default World)
 * - abyssal_bloom (Midnight Ocean Stone Atrium & Refracted Caustics)
 */

function createSakuraBlossomGeometry(): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const petals = 5;
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * Math.PI * 2;
    const aMid = ((i + 0.5) / petals) * Math.PI * 2;
    const a1 = ((i + 1) / petals) * Math.PI * 2;
    const rInner = 0.24;
    const rOuter = 1.0;
    const x0 = Math.cos(a0) * rInner;
    const y0 = Math.sin(a0) * rInner;
    if (i === 0) s.moveTo(x0, y0);
    s.quadraticCurveTo(
      Math.cos(a0 + 0.28) * rOuter,
      Math.sin(a0 + 0.28) * rOuter,
      Math.cos(aMid) * (rOuter * 0.92),
      Math.sin(aMid) * (rOuter * 0.92)
    );
    s.quadraticCurveTo(
      Math.cos(a1 - 0.28) * rOuter,
      Math.sin(a1 - 0.28) * rOuter,
      Math.cos(a1) * rInner,
      Math.sin(a1) * rInner
    );
  }
  s.closePath();
  return new THREE.ShapeGeometry(s, 6);
}

function createSakuraSanctuary(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("sakura_sanctuary");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  // Soft misty dawn sunrise halo gently behind the far hills
  const mistCurtain = createVolumetricLightCurtainShader({
    topHex: "#fff0f4",
    bottomHex: "#e6c6d4",
    slant: -0.14,
    density: 6.5,
    speed: 0.12,
    opacity: 0.20,
    additive: false,
  });
  shaderMats.push(mistCurtain);
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(1900, 920), mistCurtain);
  mist.position.set(0, 40, -510);
  markRole(mist, "accent");
  group.add(mist);

  // Smooth receding misty lavender-mauve dawn ridges
  const ridgeFar = createSmoothHorizonRidge({
    width: 2500,
    baseHeight: 130,
    peaks: [
      [-0.38, 155],
      [-0.08, 90],
      [0.22, 148],
      [0.46, 118],
    ],
    material: makeMatteArchitecturalMaterial(0xcab5c4, { roughness: 0.92 }),
    thickness: 4,
  });
  ridgeFar.position.set(0, -430, -560);
  markRole(ridgeFar, "landmark");
  group.add(ridgeFar);

  const ridgeNear = createSmoothHorizonRidge({
    width: 2300,
    baseHeight: 82,
    peaks: [
      [-0.44, 102],
      [-0.14, 58],
      [0.18, 72],
      [0.42, 112],
    ],
    material: makeMatteArchitecturalMaterial(0xb49eb0, { roughness: 0.90 }),
    thickness: 4,
  });
  ridgeNear.position.set(0, -440, -455);
  markRole(ridgeNear, "detail");
  group.add(ridgeNear);

  // Luminous blush-dawn mirror pond below (4-edge smooth alpha fade)
  const waterMat = createSakuraWaterShader();
  shaderMats.push(waterMat);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 620), waterMat);
  water.rotation.x = -Math.PI * 0.41;
  water.position.set(0, -352, -540);
  markRole(water, "landmark");
  group.add(water);

  // Slender weeping cherry-blossom boughs framing the upper-left and upper-right edges
  // (keeps the center playfield completely open and unobstructed)
  const barkMat = makeMatteArchitecturalMaterial(0x634d59, { roughness: 0.86 });
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 0, -330);

  const branchSpecs: Array<{ pts: THREE.Vector3[]; radius: number }> = [
    // Upper-left primary bough & delicate sub-twigs
    {
      radius: 7.5,
      pts: [
        new THREE.Vector3(-760, 380, 0),
        new THREE.Vector3(-590, 355, -8),
        new THREE.Vector3(-420, 320, -14),
        new THREE.Vector3(-250, 315, -18),
      ],
    },
    {
      radius: 4.0,
      pts: [
        new THREE.Vector3(-560, 350, -8),
        new THREE.Vector3(-490, 275, -12),
        new THREE.Vector3(-415, 225, -14),
      ],
    },
    {
      radius: 3.4,
      pts: [
        new THREE.Vector3(-430, 322, -14),
        new THREE.Vector3(-345, 275, -16),
        new THREE.Vector3(-260, 260, -18),
      ],
    },
    // Upper-right graceful bough & sub-twigs
    {
      radius: 7.2,
      pts: [
        new THREE.Vector3(760, 365, -4),
        new THREE.Vector3(585, 340, -10),
        new THREE.Vector3(410, 318, -16),
        new THREE.Vector3(245, 326, -20),
      ],
    },
    {
      radius: 3.8,
      pts: [
        new THREE.Vector3(570, 338, -10),
        new THREE.Vector3(495, 265, -14),
        new THREE.Vector3(425, 215, -16),
      ],
    },
    {
      radius: 3.2,
      pts: [
        new THREE.Vector3(420, 318, -16),
        new THREE.Vector3(335, 276, -18),
        new THREE.Vector3(260, 268, -20),
      ],
    },
  ];

  const blossomAnchors: THREE.Vector3[] = [];
  for (const spec of branchSpecs) {
    const curve = new THREE.CatmullRomCurve3(spec.pts);
    const rib = createCurvedArchitecturalRib({
      points: spec.pts,
      radius: spec.radius,
      material: barkMat,
      tubularSegments: 32,
      radialSegments: 8,
    });
    canopyGroup.add(rib);

    const sampleCount = spec.radius > 5 ? 10 : 7;
    for (let i = 1; i <= sampleCount; i++) {
      blossomAnchors.push(curve.getPoint(i / sampleCount));
    }
  }

  // Airy, translucent 5-petal sakura blossom clusters along the boughs (zero chunky balls)
  const blossomCount = quality === "high" ? 156 : 78;
  const blossomGeo = createSakuraBlossomGeometry();
  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe684a8,
    emissiveIntensity: 0.34,
    roughness: 0.80,
    metalness: 0.0,
    transparent: true,
    opacity: 0.90,
    side: THREE.DoubleSide,
  });
  blossomMat.userData.__keepTransparent = true;

  const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, blossomCount);
  const palette = [
    new THREE.Color(0xffd7e5),
    new THREE.Color(0xffb5ce),
    new THREE.Color(0xf08bb0),
    new THREE.Color(0xffeaf2),
  ];
  const dummy = new THREE.Object3D();
  // Deterministic placement around branch anchors
  let s = 1019;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < blossomCount; i++) {
    const anchor = blossomAnchors[i % blossomAnchors.length];
    const spread = 46;
    dummy.position.set(
      anchor.x + (nextRand() - 0.5) * spread * 1.4,
      anchor.y + (nextRand() - 0.5) * spread * 0.95,
      anchor.z + (nextRand() - 0.5) * 18
    );
    dummy.rotation.set(
      (nextRand() - 0.5) * 0.45,
      (nextRand() - 0.5) * 0.45,
      nextRand() * Math.PI * 2
    );
    const sc = 9 + nextRand() * 14;
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    blossoms.setMatrixAt(i, dummy.matrix);
    blossoms.setColorAt(i, palette[i % palette.length]);
  }
  blossoms.instanceMatrix.needsUpdate = true;
  if (blossoms.instanceColor) blossoms.instanceColor.needsUpdate = true;
  canopyGroup.add(blossoms);

  markRole(canopyGroup, "landmark");
  group.add(canopyGroup);

  // Delicate drifting blush sakura petals across the misty morning breeze
  const petals = createAmbientMoteField({
    count: quality === "high" ? 36 : 16,
    seed: 101,
    colorHex: 0xf4a8c0,
    emissiveHex: 0xd87a98,
    opacity: 0.72,
    shape: "petal",
    driftMode: "fall",
    speed: 14,
    sizeMin: 3.4,
    sizeMax: 6.0,
  });
  markRole(petals.mesh, "detail");
  group.add(petals.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "sakura_sanctuary",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      waterMat.uniforms.uTime.value = clock;
      mistCurtain.uniforms.uTime.value = clock;
      mistCurtain.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      // Whisper-gentle spring breeze sway on the upper blossom boughs
      canopyGroup.position.x = Math.sin(clock * 0.45) * 4.5;
      canopyGroup.position.y = Math.cos(clock * 0.38) * 2.5;
      petals.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createVinylMemories(quality: GraphicsQuality): WorldDiorama3D {
  // Default Flagship: Intimate fluted walnut acoustic lounge & recessed spinning LP
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("vinyl_memories");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const walnutMat = makeMatteArchitecturalMaterial(0x3a2015, { roughness: 0.78 });
  const backingMat = makeMatteArchitecturalMaterial(0x160c08, { roughness: 0.88 });
  const brassMat = makeBrushedMetalMaterial(0xc09052, { roughness: 0.42, metalness: 0.74 });

  // Clean fluted walnut timber acoustic bays on left and right outer flanks
  for (const side of [-1, 1]) {
    const bay = createFlutedAcousticBay({
      slatCount: quality === "high" ? 10 : 6,
      width: 220,
      height: 980,
      slatDepth: 18,
      material: walnutMat,
      backingMaterial: backingMat,
    });
    bay.position.set(side * 645, 0, -340);
    markRole(bay, "landmark");
    group.add(bay);
  }

  // Subtle horizontal brushed-brass architectural trim rail below stage
  const brassRail = new THREE.Mesh(new THREE.BoxGeometry(1620, 5, 8), brassMat);
  brassRail.position.set(0, -330, -325);
  markRole(brassRail, "accent");
  group.add(brassRail);

  // Iconic rotating LP nestled cleanly in the far right architectural alcove (never collides with playfield)
  const vinylGroup = new THREE.Group();
  vinylGroup.position.set(445, 48, -420);

  const vinylMat = createVinylDiscShader();
  shaderMats.push(vinylMat);
  const discMesh = new THREE.Mesh(new THREE.PlaneGeometry(390, 390), vinylMat);
  vinylGroup.add(discMesh);

  // Subtle brushed-brass turntable spindle & tonearm silhouette
  const tonearm = createCurvedArchitecturalRib({
    points: [
      new THREE.Vector3(175, 130, 6),
      new THREE.Vector3(145, 55, 6),
      new THREE.Vector3(98, -28, 6),
    ],
    radius: 3.0,
    material: brassMat,
    tubularSegments: 24,
  });
  vinylGroup.add(tonearm);
  markRole(vinylGroup, "landmark");
  group.add(vinylGroup);

  // Calm dark walnut-obsidian console surface below
  const floorMat = createAtmosphericHorizonShader({
    nearHex: "#150c08",
    farHex: "#2a1710",
    shimmerHex: "#c88844",
    mode: "obsidian",
    opacity: 0.62,
  });
  shaderMats.push(floorMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2200, 620), floorMat);
  floor.rotation.x = -Math.PI * 0.42;
  floor.position.set(0, -370, -550);
  markRole(floor, "detail");
  group.add(floor);

  // Warm floating dust motes in tungsten lamplight
  const dust = createAmbientMoteField({
    count: quality === "high" ? 24 : 12,
    seed: 202,
    colorHex: 0xe6b87c,
    emissiveHex: 0x8f5624,
    opacity: 0.42,
    shape: "sphere",
    driftMode: "float",
    speed: 8,
    sizeMin: 1.5,
    sizeMax: 3.0,
  });
  markRole(dust.mesh, "detail");
  group.add(dust.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "vinyl_memories",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      vinylMat.uniforms.uTime.value = clock;
      floorMat.uniforms.uTime.value = clock;
      floorMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      discMesh.rotation.z = -clock * 0.28;
      dust.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createAbyssalBloom(quality: GraphicsQuality): WorldDiorama3D {
  // Tranquil midnight underwater architectural atrium — zero clunky sphere-and-tube jellyfish stacks
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("abyssal_bloom");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const basaltMat = makeMatteArchitecturalMaterial(0x0b1d2e, { roughness: 0.86 });
  const biolumeEdge = makeBrushedMetalMaterial(0x3e9aa4, {
    roughness: 0.46,
    emissiveHex: 0x1d5860,
    emissiveIntensity: 0.34,
  });

  // Swept abyssal basalt arch ribs framing left and right flanks
  const atrium = new THREE.Group();
  atrium.position.set(0, 0, -330);
  for (const side of [-1, 1]) {
    const outerRib = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 660, -430, 10),
        new THREE.Vector3(side * 610, -60, -10),
        new THREE.Vector3(side * 510, 240, -30),
        new THREE.Vector3(side * 300, 430, -50),
      ],
      radius: 16,
      material: basaltMat,
      tubularSegments: 48,
    });
    atrium.add(outerRib);

    const trimRib = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 628, -410, 14),
        new THREE.Vector3(side * 578, -50, -6),
        new THREE.Vector3(side * 482, 228, -26),
        new THREE.Vector3(side * 282, 405, -46),
      ],
      radius: 3.4,
      material: biolumeEdge,
      tubularSegments: 48,
    });
    atrium.add(trimRib);
  }
  markRole(atrium, "landmark");
  group.add(atrium);

  // Smooth deep-trench horizon silhouette
  const seabed = createSmoothHorizonRidge({
    width: 2400,
    baseHeight: 92,
    peaks: [
      [-0.38, 118],
      [-0.08, 48],
      [0.24, 96],
      [0.44, 132],
    ],
    material: makeMatteArchitecturalMaterial(0x071524, { roughness: 0.90 }),
  });
  seabed.position.set(0, -440, -510);
  markRole(seabed, "landmark");
  group.add(seabed);

  // Soft refracted underwater caustic light curtains
  const godRayMat = createAbyssalGodRayShader();
  shaderMats.push(godRayMat);
  const rayPlane = new THREE.Mesh(new THREE.PlaneGeometry(1800, 980), godRayMat);
  rayPlane.position.set(0, 30, -460);
  markRole(rayPlane, "accent");
  group.add(rayPlane);

  // Quiet deep ocean mist floor
  const waterFloorMat = createAtmosphericHorizonShader({
    nearHex: "#040d18",
    farHex: "#0b2234",
    shimmerHex: "#44a4b0",
    mode: "water",
    opacity: 0.58,
  });
  shaderMats.push(waterFloorMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2300, 620), waterFloorMat);
  floor.rotation.x = -Math.PI * 0.42;
  floor.position.set(0, -360, -550);
  markRole(floor, "detail");
  group.add(floor);

  // Slow-rising luminescent deep-sea bubbles
  const bubbles = createAmbientMoteField({
    count: quality === "high" ? 30 : 14,
    seed: 303,
    colorHex: 0x72d0d8,
    emissiveHex: 0x307e8c,
    opacity: 0.46,
    shape: "sphere",
    driftMode: "rise",
    speed: 14,
    sizeMin: 1.6,
    sizeMax: 3.4,
  });
  markRole(bubbles.mesh, "detail");
  group.add(bubbles.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "abyssal_bloom",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      godRayMat.uniforms.uTime.value = clock;
      waterFloorMat.uniforms.uTime.value = clock;
      waterFloorMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      bubbles.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createGalleryWarmPlaster(_quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("gallery_warm_plaster");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  // Recessed warm ivory-greige matte plaster gallery wall
  const backPanelMat = makeMatteArchitecturalMaterial(0xc8c3b9, {
    roughness: 0.96,
    metalness: 0.01,
  });
  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), backPanelMat);
  backPanel.position.set(0, 0, -280);
  markRole(backPanel, "landmark");
  group.add(backPanel);

  // Subtle sunlit museum skylight falloff curtain
  const lightWashMat = createVolumetricLightCurtainShader({
    topHex: "#ebe6dc",
    bottomHex: "#a8a196",
    slant: -0.26,
    density: 1.9,
    speed: 0.02,
    opacity: 0.09,
    additive: false,
  });
  shaderMats.push(lightWashMat);
  const lightWash = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3200), lightWashMat);
  lightWash.position.set(0, 0, -240);
  markRole(lightWash, "accent");
  group.add(lightWash);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "gallery_warm_plaster",
    group,
    backdropMaterial,
    setOpacity,
    update(_dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      lightWashMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createStudioSlateWall(_quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("studio_slate_wall");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  // Recessed minimalist matte architectural studio panels (keeps z <= -220 cleanly behind playfield)
  const backPanelMat = makeMatteArchitecturalMaterial(0x708299, {
    roughness: 0.94,
    metalness: 0.02,
  });
  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), backPanelMat);
  backPanel.position.set(0, 0, -280);
  markRole(backPanel, "landmark");
  group.add(backPanel);

  // Subtle architectural studio light-gradient wash plane
  const lightWashMat = createVolumetricLightCurtainShader({
    topHex: "#a7bcd4",
    bottomHex: "#55667b",
    slant: -0.22,
    density: 2.2,
    speed: 0.03,
    opacity: 0.11,
    additive: false,
  });
  shaderMats.push(lightWashMat);
  const lightWash = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3200), lightWashMat);
  lightWash.position.set(0, 0, -240);
  markRole(lightWash, "accent");
  group.add(lightWash);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "studio_slate_wall",
    group,
    backdropMaterial,
    setOpacity,
    update(_dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      lightWashMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

export function buildDioramaForWorld(
  id: BackgroundThemeId,
  quality: GraphicsQuality,
  mode: BackdropDensityMode = "focus"
): WorldDiorama3D {
  const diorama =
    id === "gallery_warm_plaster"
      ? createGalleryWarmPlaster(quality)
      : id === "studio_slate_wall"
        ? createStudioSlateWall(quality)
      : id === "sakura_sanctuary"
        ? createSakuraSanctuary(quality)
        : id === "vinyl_memories"
          ? createVinylMemories(quality)
          : id === "abyssal_bloom"
            ? createAbyssalBloom(quality)
            : buildDiverseDioramaForWorld(id, quality) ?? buildExtraDioramaForWorld(id, quality);
  applyWorldFocusStage(diorama.group, id, mode);
  return diorama;
}

import * as THREE from "three";
import type { BackgroundThemeId, GraphicsQuality } from "../backgroundThemes.ts";
import {
  createAmbientMoteField,
  createAtmosphericHorizonShader,
  createBeveledArchPortal,
  createCurvedArchitecturalRib,
  createFlutedAcousticBay,
  createPrecisionRing,
  createSmoothHorizonRidge,
  createVolumetricLightCurtainShader,
  makeBrushedMetalMaterial,
  makeMatteArchitecturalMaterial,
} from "./architecturalPrimitives3d.ts";
import { markRole } from "./worldComposition.ts";
import { createStainedGlassRoseShader, createSunDiscShader } from "./worldShaders3d.ts";
import {
  createBackdropMaterial,
  disposeObjectDeep,
  makeOpacityController,
  type WorldDiorama3D,
} from "./worldShared3d.ts";

/**
 * Tailored Architectural Builders for the remaining 13 worlds:
 * solstice_desert, winter_letter, glass_cathedral, cloud_kingdom, pixel_paradise,
 * amber_forest, celestial_observatory, paper_dreams, golden_reverie,
 * upside_down_city, liquid_world, mushroom_valley, ink_horizon.
 */

function createSolsticeDesert(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("solstice_desert");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  // Monolithic warm sandstone architectural arch framing the outer flanks
  const sandstoneMat = makeMatteArchitecturalMaterial(0x7c483a, { roughness: 0.88 });
  const arch = createBeveledArchPortal({
    outerWidth: 1680,
    outerHeight: 1120,
    openingWidth: 1220,
    openingHeight: 920,
    depth: 26,
    bevelSize: 4.5,
    style: "semicircular",
    material: sandstoneMat,
  });
  arch.position.set(0, -18, -320);
  markRole(arch, "landmark");
  group.add(arch);

  // Glowing golden-apricot solstice sun disc
  const sunMat = createSunDiscShader("#ffdfa8", "#d67d54");
  shaderMats.push(sunMat);
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(380, 380), sunMat);
  sun.position.set(280, 95, -560);
  markRole(sun, "landmark");
  group.add(sun);

  // Three smooth wind-swept dune ridges (continuous splines, zero faceted cones)
  const dune1 = createSmoothHorizonRidge({
    width: 2400,
    baseHeight: 120,
    peaks: [
      [-0.38, 120],
      [-0.08, 60],
      [0.22, 138],
      [0.44, 92],
    ],
    material: makeMatteArchitecturalMaterial(0xb46d52, { roughness: 0.90 }),
  });
  dune1.position.set(0, -430, -520);
  markRole(dune1, "landmark");
  group.add(dune1);

  const dune2 = createSmoothHorizonRidge({
    width: 2200,
    baseHeight: 90,
    peaks: [
      [-0.42, 95],
      [-0.14, 118],
      [0.18, 58],
      [0.40, 108],
    ],
    material: makeMatteArchitecturalMaterial(0x8c503e, { roughness: 0.88 }),
  });
  dune2.position.set(0, -440, -420);
  markRole(dune2, "detail");
  group.add(dune2);

  // Warm sand-mist motes
  const motes = createAmbientMoteField({
    count: quality === "high" ? 26 : 12,
    seed: 401,
    colorHex: 0xdca874,
    emissiveHex: 0x7c4624,
    opacity: 0.44,
    shape: "sphere",
    driftMode: "float",
    speed: 14,
    sizeMin: 1.6,
    sizeMax: 3.2,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "solstice_desert",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      sunMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createWinterLetter(quality: GraphicsQuality): WorldDiorama3D {
  // Serene Nordic twilight architectural observatory — zero cone trees or box cabins!
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("winter_letter");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const nordicFrostMat = makeMatteArchitecturalMaterial(0x8ea4be, { roughness: 0.82 });
  const hearthTrimMat = makeBrushedMetalMaterial(0xd4a46c, {
    roughness: 0.46,
    emissiveHex: 0x9c6a34,
    emissiveIntensity: 0.22,
  });

  // Slender frosted Nordic arch framing the crisp morning vista
  const windowArch = createBeveledArchPortal({
    outerWidth: 2100,
    outerHeight: 1180,
    openingWidth: 1560,
    openingHeight: 960,
    depth: 22,
    bevelSize: 4,
    style: "minimal_portal",
    material: nordicFrostMat,
  });
  windowArch.position.set(0, -14, -330);
  markRole(windowArch, "landmark");
  group.add(windowArch);

  // Subtle warm brass hearth trim inset along inner lower sill
  const sillTrim = new THREE.Mesh(new THREE.BoxGeometry(1540, 4, 6), hearthTrimMat);
  sillTrim.position.set(0, -440, -314);
  markRole(sillTrim, "accent");
  group.add(sillTrim);

  // Smooth frost-blue alpine snow ridges receding softly into winter mist
  const ridgeFar = createSmoothHorizonRidge({
    width: 2400,
    baseHeight: 135,
    peaks: [
      [-0.40, 175],
      [-0.14, 96],
      [0.16, 152],
      [0.42, 185],
    ],
    material: makeMatteArchitecturalMaterial(0xa4b8d0, { roughness: 0.90 }),
  });
  ridgeFar.position.set(0, -430, -560);
  markRole(ridgeFar, "landmark");
  group.add(ridgeFar);

  const ridgeNear = createSmoothHorizonRidge({
    width: 2200,
    baseHeight: 90,
    peaks: [
      [-0.44, 118],
      [-0.18, 65],
      [0.24, 82],
      [0.45, 130],
    ],
    material: makeMatteArchitecturalMaterial(0x889fb9, { roughness: 0.88 }),
  });
  ridgeNear.position.set(0, -445, -440);
  markRole(ridgeNear, "detail");
  group.add(ridgeNear);

  // Soft translucent winter morning light veil across upper sky
  const auroraMat = createVolumetricLightCurtainShader({
    topHex: "#eef6ff",
    bottomHex: "#b8cde4",
    slant: -0.16,
    density: 6.5,
    speed: 0.14,
    opacity: 0.16,
    additive: false,
  });
  shaderMats.push(auroraMat);
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(1900, 700), auroraMat);
  aurora.position.set(0, 180, -520);
  markRole(aurora, "accent");
  group.add(aurora);

  // Quiet pale snow-mist basin
  const mistMat = createAtmosphericHorizonShader({
    nearHex: "#9cb2ca",
    farHex: "#c8d7e8",
    shimmerHex: "#f4f8ff",
    mode: "mist",
    opacity: 0.62,
  });
  shaderMats.push(mistMat);
  const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(2300, 620), mistMat);
  mistPlane.rotation.x = -Math.PI * 0.42;
  mistPlane.position.set(0, -370, -550);
  markRole(mistPlane, "detail");
  group.add(mistPlane);

  // Delicate slow-falling snow motes
  const snow = createAmbientMoteField({
    count: quality === "high" ? 36 : 16,
    seed: 502,
    colorHex: 0xffffff,
    emissiveHex: 0xc2d6ec,
    opacity: 0.70,
    shape: "sphere",
    driftMode: "fall",
    speed: 14,
    sizeMin: 1.8,
    sizeMax: 3.6,
  });
  markRole(snow.mesh, "detail");
  group.add(snow.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "winter_letter",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      auroraMat.uniforms.uTime.value = clock;
      auroraMat.uniforms.uAudio.value = audioEnergy;
      mistMat.uniforms.uTime.value = clock;
      mistMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      snow.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createGlassCathedral(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("glass_cathedral");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const stoneMat = makeMatteArchitecturalMaterial(0x1b172b, { roughness: 0.86 });
  const ribStoneMat = makeMatteArchitecturalMaterial(0x28223d, { roughness: 0.82 });

  // Soaring pointed Gothic stone arch framing portal
  const gothicArch = createBeveledArchPortal({
    outerWidth: 1680,
    outerHeight: 1140,
    openingWidth: 1120,
    openingHeight: 920,
    depth: 32,
    bevelSize: 5,
    style: "gothic",
    material: stoneMat,
  });
  gothicArch.position.set(0, -18, -320);
  markRole(gothicArch, "landmark");
  group.add(gothicArch);

  // Recessed secondary Gothic nave vault behind the primary portal
  const innerVault = createBeveledArchPortal({
    outerWidth: 1560,
    outerHeight: 1080,
    openingWidth: 880,
    openingHeight: 790,
    depth: 22,
    bevelSize: 4,
    style: "gothic",
    material: ribStoneMat,
  });
  innerVault.position.set(0, -25, -440);
  markRole(innerVault, "detail");
  group.add(innerVault);

  // Polychrome stained-glass rose window nestled high in the far apse
  const roseMat = createStainedGlassRoseShader();
  shaderMats.push(roseMat);
  const roseMesh = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), roseMat);
  roseMesh.position.set(0, 125, -510);
  markRole(roseMesh, "landmark");
  group.add(roseMesh);

  // Restrained diagonal stained-glass light curtain
  const lightCurtain = createVolumetricLightCurtainShader({
    topHex: "#c988a8",
    bottomHex: "#3a5a8a",
    slant: 0.24,
    density: 9.0,
    speed: 0.14,
    opacity: 0.14,
  });
  shaderMats.push(lightCurtain);
  const shaftPlane = new THREE.Mesh(new THREE.PlaneGeometry(1600, 960), lightCurtain);
  shaftPlane.position.set(0, 10, -480);
  markRole(shaftPlane, "accent");
  group.add(shaftPlane);

  // Honed dark stone cathedral floor shimmer
  const floorMat = createAtmosphericHorizonShader({
    nearHex: "#100d1b",
    farHex: "#201a34",
    shimmerHex: "#9e749e",
    mode: "obsidian",
    opacity: 0.62,
  });
  shaderMats.push(floorMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2100, 620), floorMat);
  floor.rotation.x = -Math.PI * 0.42;
  floor.position.set(0, -375, -550);
  markRole(floor, "detail");
  group.add(floor);

  const motes = createAmbientMoteField({
    count: quality === "high" ? 24 : 12,
    seed: 603,
    colorHex: 0xd8c4e4,
    emissiveHex: 0x70548c,
    opacity: 0.42,
    shape: "sphere",
    driftMode: "float",
    speed: 9,
    sizeMin: 1.6,
    sizeMax: 3.0,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "glass_cathedral",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      roseMat.uniforms.uTime.value = clock;
      lightCurtain.uniforms.uTime.value = clock;
      lightCurtain.uniforms.uAudio.value = audioEnergy;
      floorMat.uniforms.uTime.value = clock;
      floorMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createCloudKingdom(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("cloud_kingdom");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  // Airy dawn ivory-marble architectural colonnade along outer flanks
  const ivorySlateMat = makeMatteArchitecturalMaterial(0xbec6d6, { roughness: 0.80 });
  const goldTrimMat = makeBrushedMetalMaterial(0xd2b486, { roughness: 0.44, metalness: 0.62 });

  for (const side of [-1, 1]) {
    const bay = createFlutedAcousticBay({
      slatCount: 6,
      width: 112,
      height: 820,
      slatDepth: 16,
      material: ivorySlateMat,
    });
    bay.position.set(side * 655, 0, -345);
    markRole(bay, "landmark");
    group.add(bay);

    const archRib = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 655, -360, -335),
        new THREE.Vector3(side * 595, 120, -355),
        new THREE.Vector3(side * 425, 390, -385),
      ],
      radius: 4.5,
      material: goldTrimMat,
    });
    markRole(archRib, "accent");
    group.add(archRib);
  }

  // Silky layered dawn cloud-bank ridges (continuous smooth contours, zero puff balls)
  const bankFar = createSmoothHorizonRidge({
    width: 2400,
    baseHeight: 110,
    peaks: [
      [-0.36, 95],
      [-0.10, 130],
      [0.20, 88],
      [0.42, 118],
    ],
    material: makeMatteArchitecturalMaterial(0xcbc4d2, { roughness: 0.92 }),
  });
  bankFar.position.set(0, -430, -540);
  markRole(bankFar, "landmark");
  group.add(bankFar);

  const mistMat = createAtmosphericHorizonShader({
    nearHex: "#bcb8cb",
    farHex: "#e6dce2",
    shimmerHex: "#fff4ec",
    mode: "mist",
    opacity: 0.68,
  });
  shaderMats.push(mistMat);
  const mistFloor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 620), mistMat);
  mistFloor.rotation.x = -Math.PI * 0.42;
  mistFloor.position.set(0, -355, -545);
  markRole(mistFloor, "landmark");
  group.add(mistFloor);

  const motes = createAmbientMoteField({
    count: quality === "high" ? 26 : 12,
    seed: 704,
    colorHex: 0xfff6ee,
    emissiveHex: 0xd0d8ea,
    opacity: 0.62,
    shape: "sphere",
    driftMode: "float",
    speed: 10,
    sizeMin: 1.8,
    sizeMax: 3.4,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "cloud_kingdom",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      mistMat.uniforms.uTime.value = clock;
      mistMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createPixelParadise(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("pixel_paradise");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const indigoMat = makeMatteArchitecturalMaterial(0x4a6f94, { roughness: 0.84 });
  const tealAccent = makeMatteArchitecturalMaterial(0x63989c, { roughness: 0.80 });
  const goldAccent = makeBrushedMetalMaterial(0xdac678, { roughness: 0.50, metalness: 0.52 });

  // Clean stepped minimalist 16-bit architectural monolith terraces strictly on outer flanks
  const terraces = new THREE.Group();
  terraces.position.set(0, 0, -390);
  for (const side of [-1, 1]) {
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(220, 320, 20), indigoMat);
    step1.position.set(side * 620, -240, 0);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(150, 210, 20), tealAccent);
    step2.position.set(side * 550, -295, -24);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(220, 6, 22), goldAccent);
    cap.position.set(side * 620, -78, 0);
    terraces.add(step1, step2, cap);
  }
  markRole(terraces, "landmark");
  group.add(terraces);

  // Calm stepped horizon water plane
  const waterMat = createAtmosphericHorizonShader({
    nearHex: "#486e8c",
    farHex: "#7ca2b8",
    shimmerHex: "#cde6dc",
    mode: "water",
    opacity: 0.62,
  });
  shaderMats.push(waterMat);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2300, 620), waterMat);
  water.rotation.x = -Math.PI * 0.42;
  water.position.set(0, -360, -550);
  markRole(water, "landmark");
  group.add(water);

  // Sparse crisp chiptune square star motes
  const pixelStars = createAmbientMoteField({
    count: quality === "high" ? 24 : 12,
    seed: 805,
    colorHex: 0xd0c684,
    emissiveHex: 0x5c9c84,
    opacity: 0.48,
    shape: "square",
    driftMode: "float",
    speed: 9,
    sizeMin: 2.0,
    sizeMax: 3.4,
  });
  markRole(pixelStars.mesh, "detail");
  group.add(pixelStars.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "pixel_paradise",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      waterMat.uniforms.uTime.value = clock;
      waterMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      pixelStars.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createAmberForest(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("amber_forest");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  // Tall, clean architectural cedar trunk columns strictly framing far outer flanks
  const barkDark = makeMatteArchitecturalMaterial(0x28170d, { roughness: 0.88 });
  const barkMid = makeMatteArchitecturalMaterial(0x3a2212, { roughness: 0.86 });

  const groveFrame = new THREE.Group();
  groveFrame.position.set(0, 0, -340);
  const trunks: Array<[number, number, number, THREE.Material]> = [
    [-640, 26, 980, barkDark],
    [-540, 18, 940, barkMid],
    [540, 18, 940, barkMid],
    [640, 26, 980, barkDark],
  ];
  for (const [x, r, h, mat] of trunks) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 1.12, h, 16), mat);
    col.position.set(x, -20, 0);
    groveFrame.add(col);
  }
  markRole(groveFrame, "landmark");
  group.add(groveFrame);

  // Smooth autumn ridge silhouette
  const ridge = createSmoothHorizonRidge({
    width: 2400,
    baseHeight: 95,
    peaks: [
      [-0.38, 120],
      [-0.08, 65],
      [0.24, 110],
      [0.44, 140],
    ],
    material: makeMatteArchitecturalMaterial(0x2e1b10, { roughness: 0.90 }),
  });
  ridge.position.set(0, -430, -520);
  markRole(ridge, "landmark");
  group.add(ridge);

  // Warm diagonal woodland sunbeams
  const sunCurtain = createVolumetricLightCurtainShader({
    topHex: "#dca256",
    bottomHex: "#3a2010",
    slant: 0.26,
    density: 8.5,
    speed: 0.14,
    opacity: 0.16,
  });
  shaderMats.push(sunCurtain);
  const beams = new THREE.Mesh(new THREE.PlaneGeometry(1700, 960), sunCurtain);
  beams.position.set(0, 20, -470);
  markRole(beams, "accent");
  group.add(beams);

  // Drifting autumn maple petals
  const leaves = createAmbientMoteField({
    count: quality === "high" ? 28 : 14,
    seed: 906,
    colorHex: 0xd98a42,
    emissiveHex: 0x7c3e14,
    opacity: 0.56,
    shape: "petal",
    driftMode: "fall",
    speed: 15,
    sizeMin: 3.0,
    sizeMax: 5.5,
  });
  markRole(leaves.mesh, "detail");
  group.add(leaves.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "amber_forest",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      sunCurtain.uniforms.uTime.value = clock;
      sunCurtain.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      leaves.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createCelestialObservatory(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("celestial_observatory");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const domeSlate = makeMatteArchitecturalMaterial(0x131b32, { roughness: 0.82 });
  const antiqueBrass = makeBrushedMetalMaterial(0xb49254, { roughness: 0.42, metalness: 0.74 });

  // Swept curved planetarium dome ribs flanking left and right
  const dome = new THREE.Group();
  dome.position.set(0, 0, -320);
  for (const side of [-1, 1]) {
    const rib = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 660, -420, 10),
        new THREE.Vector3(side * 620, 0, -15),
        new THREE.Vector3(side * 480, 340, -40),
        new THREE.Vector3(side * 220, 470, -60),
      ],
      radius: 13,
      material: domeSlate,
    });
    dome.add(rib);
  }
  markRole(dome, "landmark");
  group.add(dome);

  // Precision rotating antique brass armillary gimbals recessed in upper-right vista
  const armillary = new THREE.Group();
  armillary.position.set(340, 48, -440);

  const g1 = createPrecisionRing({
    radius: 260,
    tubeRadius: 4.0,
    material: antiqueBrass,
    tickCount: 36,
  });
  const g2 = createPrecisionRing({
    radius: 205,
    tubeRadius: 3.2,
    material: antiqueBrass,
    tickCount: 24,
  });
  g2.rotation.x = 0.72;

  const g3 = createPrecisionRing({
    radius: 148,
    tubeRadius: 2.6,
    material: antiqueBrass,
    tickCount: 12,
  });
  g3.rotation.y = 0.85;

  armillary.add(g1, g2, g3);
  markRole(armillary, "landmark");
  group.add(armillary);

  const stars = createAmbientMoteField({
    count: quality === "high" ? 30 : 14,
    seed: 1007,
    colorHex: 0xe2d6b6,
    emissiveHex: 0x806c44,
    opacity: 0.48,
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
    id: "celestial_observatory",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
      g1.rotation.z = clock * 0.04;
      g2.rotation.y = clock * 0.065;
      g3.rotation.x = clock * 0.08;
      stars.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createPaperDreams(quality: GraphicsQuality): WorldDiorama3D {
  // Gallery-grade dark vellum & clay architectural relief installation
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("paper_dreams");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const layers: Array<{ z: number; hex: number; base: number; peaks: Array<[number, number]> }> = [
    {
      z: -540,
      hex: 0xd4c0ac,
      base: 140,
      peaks: [
        [-0.36, 145],
        [-0.08, 92],
        [0.24, 155],
        [0.46, 110],
      ],
    },
    {
      z: -450,
      hex: 0xc2ab96,
      base: 105,
      peaks: [
        [-0.42, 110],
        [-0.12, 128],
        [0.18, 72],
        [0.40, 125],
      ],
    },
    {
      z: -360,
      hex: 0xae9680,
      base: 76,
      peaks: [
        [-0.34, 80],
        [0.05, 62],
        [0.36, 98],
      ],
    },
  ];

  layers.forEach((layer, idx) => {
    const ridge = createSmoothHorizonRidge({
      width: 2400,
      baseHeight: layer.base,
      peaks: layer.peaks,
      material: makeMatteArchitecturalMaterial(layer.hex, { roughness: 0.92 }),
      thickness: 8,
    });
    ridge.position.set(0, -440, layer.z);
    markRole(ridge, idx === 0 ? "landmark" : "detail");
    group.add(ridge);
  });

  // Minimalist terracotta vellum disc suspended by a hairline filament on upper right
  const mobile = new THREE.Group();
  mobile.position.set(420, 155, -420);
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(72, 72, 6, 48),
    makeMatteArchitecturalMaterial(0xc8785c, { roughness: 0.84 })
  );
  disc.rotation.x = Math.PI * 0.5;
  const thread = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 340, 6),
    makeBrushedMetalMaterial(0x9e8876, { roughness: 0.55 })
  );
  thread.position.y = 240;
  mobile.add(disc, thread);
  markRole(mobile, "landmark");
  group.add(mobile);

  const motes = createAmbientMoteField({
    count: quality === "high" ? 22 : 10,
    seed: 1108,
    colorHex: 0xd6bfa8,
    emissiveHex: 0x6e5446,
    opacity: 0.42,
    shape: "diamond",
    driftMode: "float",
    speed: 9,
    sizeMin: 1.8,
    sizeMax: 3.4,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "paper_dreams",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
      mobile.rotation.z = Math.sin(clock * 0.35) * 0.04;
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createGoldenReverie(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("golden_reverie");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const emeraldMat = makeMatteArchitecturalMaterial(0x0f2c24, { roughness: 0.80 });
  const goldMat = makeBrushedMetalMaterial(0xc4a460, { roughness: 0.40, metalness: 0.76 });

  // Stepped emerald Art Deco portal frame
  const portal = createBeveledArchPortal({
    outerWidth: 1680,
    outerHeight: 1120,
    openingWidth: 1140,
    openingHeight: 900,
    depth: 26,
    bevelSize: 4,
    style: "minimal_portal",
    material: emeraldMat,
  });
  portal.position.set(0, -14, -320);
  markRole(portal, "landmark");
  group.add(portal);

  // Concentric champagne-gold Art Deco architectural halo recessed behind playfield
  const decoHalo = new THREE.Group();
  decoHalo.position.set(0, 24, -460);
  const r1 = createPrecisionRing({ radius: 360, tubeRadius: 4.0, material: goldMat, tickCount: 24 });
  const r2 = createPrecisionRing({ radius: 260, tubeRadius: 3.0, material: goldMat, tickCount: 16 });
  decoHalo.add(r1, r2);
  markRole(decoHalo, "landmark");
  group.add(decoHalo);

  // Lacquered emerald-gold obsidian horizon reflection
  const floorMat = createAtmosphericHorizonShader({
    nearHex: "#081814",
    farHex: "#12342a",
    shimmerHex: "#cbb072",
    mode: "obsidian",
    opacity: 0.62,
  });
  shaderMats.push(floorMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2200, 620), floorMat);
  floor.rotation.x = -Math.PI * 0.42;
  floor.position.set(0, -370, -550);
  markRole(floor, "detail");
  group.add(floor);

  const motes = createAmbientMoteField({
    count: quality === "high" ? 24 : 12,
    seed: 1209,
    colorHex: 0xdec484,
    emissiveHex: 0x8c7036,
    opacity: 0.46,
    shape: "diamond",
    driftMode: "rise",
    speed: 10,
    sizeMin: 1.6,
    sizeMax: 3.2,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "golden_reverie",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      floorMat.uniforms.uTime.value = clock;
      floorMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      r1.rotation.z = clock * 0.024;
      r2.rotation.z = -clock * 0.036;
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createUpsideDownCity(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("upside_down_city");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const monolithMat = makeMatteArchitecturalMaterial(0x1f2b3e, { roughness: 0.84 });
  const warmSlitMat = makeBrushedMetalMaterial(0xd4a46e, {
    roughness: 0.45,
    emissiveHex: 0x8a5e32,
    emissiveIntensity: 0.45,
  });

  // Suspended minimalist architectural monoliths cleanly hanging along the far upper perimeter
  const skyline = new THREE.Group();
  skyline.position.set(0, 0, -450);
  const towers: Array<[number, number, number]> = [
    [-590, 96, 310],
    [-470, 74, 230],
    [-365, 62, 165],
    [365, 64, 175],
    [475, 76, 245],
    [595, 98, 320],
  ];
  for (const [x, w, h] of towers) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 36), monolithMat);
    body.position.set(x, 460 - h * 0.5, 0);
    skyline.add(body);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 4, 38), warmSlitMat);
    slit.position.set(x, 460 - h + 28, 0);
    skyline.add(slit);
  }
  markRole(skyline, "landmark");
  group.add(skyline);

  // Reflective twilight mist plane below
  const mistMat = createAtmosphericHorizonShader({
    nearHex: "#192232",
    farHex: "#31425b",
    shimmerHex: "#c9a47c",
    mode: "mist",
    opacity: 0.64,
  });
  shaderMats.push(mistMat);
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(2300, 620), mistMat);
  mist.rotation.x = -Math.PI * 0.42;
  mist.position.set(0, -360, -550);
  markRole(mist, "landmark");
  group.add(mist);

  const motes = createAmbientMoteField({
    count: quality === "high" ? 22 : 10,
    seed: 1310,
    colorHex: 0xd4b490,
    emissiveHex: 0x6e563c,
    opacity: 0.40,
    shape: "sphere",
    driftMode: "rise",
    speed: 9,
    sizeMin: 1.5,
    sizeMax: 2.8,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "upside_down_city",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      mistMat.uniforms.uTime.value = clock;
      mistMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      skyline.position.y = Math.sin(clock * 0.25) * 6;
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createLiquidWorld(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("liquid_world");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const chromeMat = makeBrushedMetalMaterial(0x7aa0b4, { roughness: 0.38, metalness: 0.72 });
  const plumChrome = makeBrushedMetalMaterial(0x9a82a6, { roughness: 0.40, metalness: 0.68 });

  // Sweeping fluid sculptural metallic ribbons framing outer flanks
  const ribbons = new THREE.Group();
  ribbons.position.set(0, 0, -350);
  for (const side of [-1, 1]) {
    const r = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 650, -390, 0),
        new THREE.Vector3(side * 560, -110, -25),
        new THREE.Vector3(side * 620, 150, 10),
        new THREE.Vector3(side * 480, 410, -30),
      ],
      radius: 12,
      material: side < 0 ? chromeMat : plumChrome,
      tubularSegments: 64,
    });
    ribbons.add(r);
  }
  markRole(ribbons, "landmark");
  group.add(ribbons);

  // Pearlescent seafoam-lilac reflective horizon surface
  const liquidMat = createAtmosphericHorizonShader({
    nearHex: "#3e556e",
    farHex: "#696686",
    shimmerHex: "#b6dde0",
    mode: "water",
    opacity: 0.66,
  });
  shaderMats.push(liquidMat);
  const basin = new THREE.Mesh(new THREE.PlaneGeometry(2400, 620), liquidMat);
  basin.rotation.x = -Math.PI * 0.42;
  basin.position.set(0, -355, -545);
  markRole(basin, "landmark");
  group.add(basin);

  const motes = createAmbientMoteField({
    count: quality === "high" ? 24 : 12,
    seed: 1411,
    colorHex: 0x9ec8d2,
    emissiveHex: 0x566484,
    opacity: 0.46,
    shape: "sphere",
    driftMode: "float",
    speed: 11,
    sizeMin: 2.0,
    sizeMax: 3.8,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "liquid_world",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      liquidMat.uniforms.uTime.value = clock;
      liquidMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      ribbons.position.y = Math.sin(clock * 0.3) * 8;
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createMushroomValley(quality: GraphicsQuality): WorldDiorama3D {
  // Sculptural twilight botanical canopy pavilion — zero stacked cylinder toadstools!
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("mushroom_valley");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const stemSlate = makeMatteArchitecturalMaterial(0x1f1c36, { roughness: 0.84 });
  const biolumeRim = makeBrushedMetalMaterial(0x529e8e, {
    roughness: 0.46,
    emissiveHex: 0x2c6e60,
    emissiveIntensity: 0.36,
  });

  // Sweeping organic canopy ribs arching gracefully from left and right outer flanks
  const canopy = new THREE.Group();
  canopy.position.set(0, 0, -340);
  for (const side of [-1, 1]) {
    const mainArch = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 650, -440, 0),
        new THREE.Vector3(side * 610, -80, -10),
        new THREE.Vector3(side * 520, 220, -20),
        new THREE.Vector3(side * 280, 385, -35),
      ],
      radius: 14,
      material: stemSlate,
      tubularSegments: 52,
    });
    canopy.add(mainArch);

    const gillRib = createCurvedArchitecturalRib({
      points: [
        new THREE.Vector3(side * 620, -420, 6),
        new THREE.Vector3(side * 580, -70, -4),
        new THREE.Vector3(side * 490, 205, -14),
        new THREE.Vector3(side * 270, 355, -28),
      ],
      radius: 3.4,
      material: biolumeRim,
      tubularSegments: 48,
    });
    canopy.add(gillRib);
  }
  markRole(canopy, "landmark");
  group.add(canopy);

  // Bioluminescent twilight valley mist floor
  const mistMat = createAtmosphericHorizonShader({
    nearHex: "#0f1524",
    farHex: "#1d1b36",
    shimmerHex: "#5aa896",
    mode: "mist",
    opacity: 0.64,
  });
  shaderMats.push(mistMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2300, 620), mistMat);
  floor.rotation.x = -Math.PI * 0.42;
  floor.position.set(0, -360, -550);
  markRole(floor, "landmark");
  group.add(floor);

  // Slow-rising spore motes
  const spores = createAmbientMoteField({
    count: quality === "high" ? 30 : 14,
    seed: 1512,
    colorHex: 0x76cbb6,
    emissiveHex: 0x4a8c7a,
    opacity: 0.50,
    shape: "sphere",
    driftMode: "rise",
    speed: 12,
    sizeMin: 1.6,
    sizeMax: 3.4,
  });
  markRole(spores.mesh, "detail");
  group.add(spores.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "mushroom_valley",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      mistMat.uniforms.uTime.value = clock;
      mistMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      spores.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

function createInkHorizon(quality: GraphicsQuality): WorldDiorama3D {
  // Nocturne sumi-e charcoal slate gallery with receding smooth ink ridges & single vermilion seal
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("ink_horizon");
  const shaderMats: THREE.ShaderMaterial[] = [backdropMaterial];

  const inkLayers: Array<{ z: number; hex: number; base: number; peaks: Array<[number, number]> }> = [
    {
      z: -580,
      hex: 0xbcb8b0,
      base: 145,
      peaks: [
        [-0.38, 180],
        [-0.10, 95],
        [0.22, 165],
        [0.44, 130],
      ],
    },
    {
      z: -480,
      hex: 0x989692,
      base: 105,
      peaks: [
        [-0.44, 132],
        [-0.16, 70],
        [0.14, 118],
        [0.42, 152],
      ],
    },
    {
      z: -380,
      hex: 0x737476,
      base: 72,
      peaks: [
        [-0.36, 86],
        [0.06, 54],
        [0.38, 96],
      ],
    },
  ];

  inkLayers.forEach((layer, idx) => {
    const ridge = createSmoothHorizonRidge({
      width: 2400,
      baseHeight: layer.base,
      peaks: layer.peaks,
      material: makeMatteArchitecturalMaterial(layer.hex, { roughness: 0.92 }),
      thickness: 4,
    });
    ridge.position.set(0, -435, layer.z);
    markRole(ridge, idx === 0 ? "landmark" : "detail");
    group.add(ridge);
  });

  // Single restrained vermilion hanko seal accent tucked quietly at upper-right perimeter
  const seal = new THREE.Mesh(
    new THREE.BoxGeometry(28, 28, 4),
    makeMatteArchitecturalMaterial(0xb4443a, { roughness: 0.78 })
  );
  seal.position.set(520, 210, -410);
  markRole(seal, "accent");
  group.add(seal);

  // Soft rice-paper mist horizon
  const mistMat = createAtmosphericHorizonShader({
    nearHex: "#b8b2a8",
    farHex: "#dcd7ce",
    shimmerHex: "#f4f1ea",
    mode: "mist",
    opacity: 0.64,
  });
  shaderMats.push(mistMat);
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(2400, 620), mistMat);
  mist.rotation.x = -Math.PI * 0.42;
  mist.position.set(0, -365, -550);
  markRole(mist, "landmark");
  group.add(mist);

  const motes = createAmbientMoteField({
    count: quality === "high" ? 18 : 10,
    seed: 1613,
    colorHex: 0x9aa0a8,
    emissiveHex: 0x484c52,
    opacity: 0.34,
    shape: "sphere",
    driftMode: "float",
    speed: 7,
    sizeMin: 1.5,
    sizeMax: 2.6,
  });
  markRole(motes.mesh, "detail");
  group.add(motes.mesh);

  const setOpacity = makeOpacityController(group, shaderMats);

  return {
    id: "ink_horizon",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      mistMat.uniforms.uTime.value = clock;
      mistMat.uniforms.uAudio.value = audioEnergy;
      group.position.set(fx, fyThree, 0);
      motes.update(dt, clock, audioEnergy);
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

export function buildExtraDioramaForWorld(
  id: BackgroundThemeId,
  quality: GraphicsQuality
): WorldDiorama3D {
  switch (id) {
    case "solstice_desert":
      return createSolsticeDesert(quality);
    case "winter_letter":
      return createWinterLetter(quality);
    case "glass_cathedral":
      return createGlassCathedral(quality);
    case "cloud_kingdom":
      return createCloudKingdom(quality);
    case "pixel_paradise":
      return createPixelParadise(quality);
    case "amber_forest":
      return createAmberForest(quality);
    case "celestial_observatory":
      return createCelestialObservatory(quality);
    case "paper_dreams":
      return createPaperDreams(quality);
    case "golden_reverie":
      return createGoldenReverie(quality);
    case "upside_down_city":
      return createUpsideDownCity(quality);
    case "liquid_world":
      return createLiquidWorld(quality);
    case "mushroom_valley":
      return createMushroomValley(quality);
    case "ink_horizon":
    default:
      return createInkHorizon(quality);
  }
}

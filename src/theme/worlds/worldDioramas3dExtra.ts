import * as THREE from "three";
import type { BackgroundThemeId, GraphicsQuality } from "../backgroundThemes.ts";
import { createWashiPaperMaterial } from "../../engine/craftPbrShaders.ts";
import {
  buildModularTower,
  createWorldSpaceLeafSystem,
  type ModularWindowSlot,
} from "./worldAtmosphereShaders3d.ts";
import { createStainedGlassRoseShader, createSunDiscShader } from "./worldShaders3d.ts";
import {
  createBackdropMaterial,
  disposeObjectDeep,
  makeOpacityController,
  makeSeededRandom,
  type WorldDiorama3D,
} from "./worldShared3d.ts";

/* ================================================================== */
/*  04. SOLSTICE DESERT — Dunes, Mirage Sun, Sandstone Arch, Dust     */
/* ================================================================== */

function createSolsticeDesert(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("solstice_desert");
  const sunMat = createSunDiscShader("#FFF2B8", "#E67936");
  sunMat.userData.__keepTransparent = true;
  const shaderMats = [backdropMaterial, sunMat];

  // Giant Mirage Solstice Sun + outer brass halo
  const sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), sunMat);
  sunDisc.position.set(140, 95, -420);
  group.add(sunDisc);

  // Layered Rolling Sand Dune Waves spanning bottom frame
  const duneColors = [0xa85532, 0xc7713b, 0xdf954e, 0x7c3b22];
  const makeDune = (
    x: number,
    crestY: number,
    z: number,
    halfW: number,
    crestH: number,
    skewX: number,
    colHex: number
  ) => {
    const sh = new THREE.Shape();
    sh.moveTo(-halfW, -1100);
    sh.lineTo(-halfW, crestY - crestH * 0.55);
    sh.quadraticCurveTo(skewX, crestY + crestH, halfW, crestY - crestH * 0.45);
    sh.lineTo(halfW, -1100);
    sh.closePath();
    const mat = new THREE.MeshStandardMaterial({
      color: colHex,
      roughness: 0.92,
      metalness: 0.04,
    });
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 32), mat);
    m.position.set(x, 0, z);
    return m;
  };
  group.add(
    makeDune(-420, -415, -330, 2400, 95, -120, duneColors[0]),
    makeDune(460, -425, -300, 2400, 90, 140, duneColors[0]),
    makeDune(-180, -465, -240, 2400, 82, 90, duneColors[1]),
    makeDune(380, -490, -200, 2400, 76, -110, duneColors[2]),
    makeDune(40, -535, -165, 2600, 68, 40, duneColors[3])
  );

  // Weathered Sandstone Arch flanking left desert shelf
  const archMat = new THREE.MeshStandardMaterial({ color: 0x914628, roughness: 0.94, metalness: 0.04 });
  const arch = new THREE.Mesh(new THREE.TorusGeometry(135, 22, 10, 26, Math.PI), archMat);
  arch.position.set(-485, -435, -175);
  arch.rotation.z = 0.06;
  group.add(arch);

  // Wind-blown golden sand particles
  const count = quality === "low" ? 28 : 64;
  const sandMat = new THREE.MeshBasicMaterial({
    color: 0xffd79b,
    transparent: true,
    opacity: 0.42,
    toneMapped: false,
  });
  sandMat.userData.__keepTransparent = true;
  const sandInst = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 1.4, 1.4), sandMat, count);
  const rand = makeSeededRandom(404);
  const seeds = Array.from({ length: count }, () => ({
    x: (rand() - 0.5) * 1600,
    y: -460 + rand() * 580,
    z: -70 - rand() * 120,
    speed: 65 + rand() * 75,
    phase: rand() * Math.PI * 2,
  }));
  const dummy = new THREE.Object3D();
  group.add(sandInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "solstice_desert",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      sunMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (let i = 0; i < count; i++) {
        const p = seeds[i];
        p.x += p.speed * dt;
        if (p.x > 820) p.x = -820;
        dummy.position.set(p.x, p.y + Math.sin(clock * 1.4 + p.phase) * 7, p.z);
        dummy.rotation.set(0, 0, -0.05);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        sandInst.setMatrixAt(i, dummy.matrix);
      }
      sandInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  05. WINTER LETTER — Snowy Pines, Warm Hearth Cabin, Falling Snow  */
/* ================================================================== */

function createWinterLetter(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("winter_letter");
  const shaderMats = [backdropMaterial];

  // Snow-blanketed valley slopes lowered so pines & cabin sit cleanly above snowline
  const snowHillMat = new THREE.MeshStandardMaterial({ color: 0xcfe0f0, roughness: 0.85, metalness: 0.02 });
  const backSlopeMat = new THREE.MeshStandardMaterial({ color: 0x617d9c, roughness: 0.9, metalness: 0.02 });
  const h1 = new THREE.Mesh(new THREE.SphereGeometry(720, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), backSlopeMat);
  h1.scale.set(2.0, 0.22, 0.25);
  h1.position.set(-340, -615, -300);
  const h2 = new THREE.Mesh(new THREE.SphereGeometry(780, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), snowHillMat);
  h2.scale.set(2.2, 0.22, 0.25);
  h2.position.set(240, -625, -215);
  group.add(h1, h2);

  // Instanced Evergreen Pine Forest with frost caps standing above snow ridges
  const pinePositions = [-660, -570, -310, 320, 415, 510, 620, 700];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.9 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xe4eef8, roughness: 0.8 });
  pinePositions.forEach((px, idx) => {
    const scale = 0.85 + (idx % 3) * 0.28;
    const py = -475 - (idx % 2) * 16;
    const pz = -165 - (idx % 3) * 18;
    const pg = new THREE.Group();
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(42, 76, 7), trunkMat);
    c1.position.y = 30;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(31, 64, 7), trunkMat);
    c2.position.y = 66;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(22, 42, 7), snowCapMat);
    cap.position.y = 84;
    pg.add(c1, c2, cap);
    pg.position.set(px, py, pz);
    pg.scale.setScalar(scale);
    group.add(pg);
  });

  // Cozy Timber A-Frame Cabin on left snow knoll with glowing hearth windows & chimney smoke
  const cabin = new THREE.Group();
  cabin.position.set(-455, -430, -140);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2822, roughness: 0.88 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(118, 66, 60), woodMat);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(88, 62, 4), snowCapMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 58;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(16, 42, 16), woodMat);
  chimney.position.set(34, 62, 0);
  const windowMat = new THREE.MeshBasicMaterial({
    color: 0xffb356,
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });
  windowMat.userData.__keepTransparent = true;
  const win1 = new THREE.Mesh(new THREE.PlaneGeometry(24, 28), windowMat);
  win1.position.set(-22, 0, 31);
  const win2 = new THREE.Mesh(new THREE.PlaneGeometry(24, 28), windowMat);
  win2.position.set(22, 0, 31);
  cabin.add(body, roof, chimney, win1, win2);
  group.add(cabin);

  // Rising chimney smoke spheres
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xd4e2f0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  smokeMat.userData.__keepTransparent = true;
  const smokePuffs = Array.from({ length: 6 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(11 + i * 2.5, 10, 8), smokeMat.clone());
    m.material.userData.__keepTransparent = true;
    group.add(m);
    return { mesh: m, offset: i / 6 };
  });

  // 3D Falling Snowflakes (InstancedMesh)
  const snowCount = quality === "low" ? 45 : 105;
  const snowMat = new THREE.MeshBasicMaterial({
    color: 0xf4f8ff,
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  });
  snowMat.userData.__keepTransparent = true;
  const snowInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.6, 6, 6), snowMat, snowCount);
  const rand = makeSeededRandom(505);
  const seeds = Array.from({ length: snowCount }, () => ({
    x: (rand() - 0.5) * 1650,
    y: (rand() - 0.5) * 950 - 60,
    z: -55 - rand() * 140,
    fall: 28 + rand() * 34,
    phase: rand() * Math.PI * 2,
    scale: 0.55 + rand() * 0.75,
  }));
  const dummy = new THREE.Object3D();
  group.add(snowInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "winter_letter",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (const sm of smokePuffs) {
        const life = (clock * 0.2 + sm.offset) % 1;
        sm.mesh.position.set(-421 + life * 48 + Math.sin(clock * 1.5 + life * 4) * 8, -345 + life * 130, -140);
        sm.mesh.scale.setScalar(0.6 + life * 1.3);
        (sm.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - life) * 0.25;
      }

      for (let i = 0; i < snowCount; i++) {
        const p = seeds[i];
        p.y -= p.fall * dt;
        if (p.y < -520) p.y = 400;
        dummy.position.set(p.x + Math.sin(clock * 1.2 + p.phase) * 16 - (clock * 8) % 80, p.y, p.z);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        snowInst.setMatrixAt(i, dummy.matrix);
      }
      snowInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  06. GLASS CATHEDRAL — Gothic Arches, Rose Window, Light Shafts    */
/* ================================================================== */

function createGlassCathedral(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("glass_cathedral");
  const roseMat = createStainedGlassRoseShader();
  roseMat.userData.__keepTransparent = true;
  const shaderMats = [backdropMaterial, roseMat];

  // Giant Gothic Stained-Glass Rose Window centered high in upper vault
  const roseWindow = new THREE.Mesh(new THREE.CircleGeometry(210, 48), roseMat);
  roseWindow.position.set(45, 70, -255);
  roseWindow.userData.__focusOpacityScale = 0.34;
  group.add(roseWindow);

  // Carved Stone Gothic Pillars & Pointed Vault Arches framing stage
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x242038, roughness: 0.85, metalness: 0.12 });
  for (const px of [-620, -455, 535, 700]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(24, 28, 1200, 8), stoneMat);
    pillar.position.set(px, -120, -175);
    group.add(pillar);
  }
  const archLeft = new THREE.Mesh(new THREE.TorusGeometry(280, 18, 8, 28, Math.PI), stoneMat);
  archLeft.position.set(-455, 160, -190);
  archLeft.rotation.z = -0.1;
  const archRight = new THREE.Mesh(new THREE.TorusGeometry(280, 18, 8, 28, Math.PI), stoneMat);
  archRight.position.set(535, 160, -190);
  archRight.rotation.z = 0.1;
  group.add(archLeft, archRight);

  // Diagonal Polychrome Light Beams radiating from Rose Window
  const beamColors = [0xe8487a, 0x3fa8f2, 0xf2bf48, 0x9c62f4];
  const beams: Array<{ mesh: THREE.Mesh; baseOp: number; phase: number }> = [];
  beamColors.forEach((hex, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mat.userData.__keepTransparent = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 980), mat);
    m.position.set(-150 + idx * 140, -140, -195 - idx * 8);
    m.rotation.z = -0.35 + idx * 0.14;
    m.userData.__focusOpacityScale = 0.22;
    group.add(m);
    beams.push({ mesh: m, baseOp: 0.11, phase: idx * 1.4 });
  });

  // Floating luminous polychrome dust motes inside cathedral beams
  const moteCount = quality === "low" ? 20 : 45;
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xf4dcf8,
    transparent: true,
    opacity: 0.45,
    toneMapped: false,
  });
  moteMat.userData.__keepTransparent = true;
  const moteInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.2, 6, 6), moteMat, moteCount);
  const rand = makeSeededRandom(606);
  const seeds = Array.from({ length: moteCount }, () => ({
    x: (rand() - 0.5) * 1400,
    y: (rand() - 0.5) * 760 - 90,
    z: -80 - rand() * 110,
    phase: rand() * Math.PI * 2,
  }));
  const dummy = new THREE.Object3D();
  group.add(moteInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "glass_cathedral",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(_dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      roseMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (const b of beams) {
        const mat = b.mesh.material as THREE.MeshBasicMaterial;
        const fMult =
          typeof mat.userData.__focusOpacityMult === "number"
            ? mat.userData.__focusOpacityMult
            : 1;
        mat.opacity =
          (b.baseOp + Math.sin(clock * 0.8 + b.phase) * 0.03 + audioEnergy * 0.08) * fMult;
      }

      for (let i = 0; i < moteCount; i++) {
        const m = seeds[i];
        dummy.position.set(
          m.x + Math.sin(clock * 0.35 + m.phase) * 20,
          m.y + Math.cos(clock * 0.3 + m.phase) * 22,
          m.z
        );
        dummy.scale.setScalar(0.75 + 0.35 * Math.sin(clock * 1.8 + m.phase));
        dummy.updateMatrix();
        moteInst.setMatrixAt(i, dummy.matrix);
      }
      moteInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  07. CLOUD KINGDOM — Sculpted Cumulus, Pastel Sky, Golden Spires   */
/* ================================================================== */

function createCloudKingdom(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("cloud_kingdom");
  const shaderMats = [backdropMaterial];

  const cloudTopMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.02 });
  const cloudWarmMat = new THREE.MeshStandardMaterial({ color: 0xfbe3ea, roughness: 0.76, metalness: 0.02 });
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xf4efe8, roughness: 0.45, metalness: 0.12 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b966, roughness: 0.32, metalness: 0.78 });

  const clouds: Array<{ node: THREE.Group; baseX: number; baseY: number; speed: number }> = [];
  const makeCumulus = (cx: number, cy: number, cz: number, scale: number, withSpire: boolean) => {
    const cg = new THREE.Group();
    const puffs: Array<[number, number, number, number, boolean]> = [
      [0, 12, 0, 58, true],
      [-55, -2, -6, 46, true],
      [58, 0, -4, 48, false],
      [-105, -14, -10, 34, false],
      [108, -12, -8, 36, false],
    ];
    for (const [px, py, pz, pr, top] of puffs) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(pr, 16, 12), top ? cloudTopMat : cloudWarmMat);
      s.scale.set(1.25, 0.76, 0.65);
      s.position.set(px, py, pz);
      cg.add(s);
    }
    if (withSpire) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(16, 22, 92, 12), ivoryMat);
      tower.position.set(0, 74, -4);
      const dome = new THREE.Mesh(new THREE.ConeGeometry(22, 46, 12), goldMat);
      dome.position.set(0, 140, -4);
      cg.add(tower, dome);
    }
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(scale);
    group.add(cg);
    clouds.push({ node: cg, baseX: cx, baseY: cy, speed: 0.4 + scale * 0.18 });
  };

  makeCumulus(-500, 155, -185, 1.0, false);
  makeCumulus(525, 145, -195, 1.1, true);
  makeCumulus(-455, -395, -165, 1.25, true);
  makeCumulus(470, -430, -175, 1.35, false);
  makeCumulus(55, -480, -240, 1.45, false);

  // Soft breeze sunlit motes
  const count = quality === "low" ? 20 : 42;
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
  });
  moteMat.userData.__keepTransparent = true;
  const motes = new THREE.InstancedMesh(new THREE.SphereGeometry(2.2, 6, 6), moteMat, count);
  const rand = makeSeededRandom(707);
  const seeds = Array.from({ length: count }, () => ({
    x: (rand() - 0.5) * 1500,
    y: (rand() - 0.5) * 850 - 80,
    z: -70 - rand() * 110,
    speed: 22 + rand() * 20,
    phase: rand() * Math.PI * 2,
  }));
  const dummy = new THREE.Object3D();
  group.add(motes);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "cloud_kingdom",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (const c of clouds) {
        c.node.position.x = c.baseX + Math.sin(clock * 0.25 * c.speed) * 28;
        c.node.position.y = c.baseY + Math.cos(clock * 0.35 * c.speed) * 12;
      }

      for (let i = 0; i < count; i++) {
        const m = seeds[i];
        m.x += m.speed * dt;
        if (m.x > 780) m.x = -780;
        dummy.position.set(m.x, m.y + Math.sin(clock + m.phase) * 10, m.z);
        dummy.scale.setScalar(0.8);
        dummy.updateMatrix();
        motes.setMatrixAt(i, dummy.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  08. PIXEL PARADISE — Voxel Floating Islands, Stepped Waterfall    */
/* ================================================================== */

function createPixelParadise(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("pixel_paradise");
  const shaderMats = [backdropMaterial];

  // Voxel Floating Islands constructed from InstancedMesh sharp boxes
  const voxels: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; hex: number }> = [
    // Left grass island + earth underside
    { x: -500, y: -360, z: -155, sx: 260, sy: 34, sz: 50, hex: 0x00e436 },
    { x: -500, y: -405, z: -158, sx: 220, sy: 56, sz: 46, hex: 0xab5236 },
    { x: -500, y: -455, z: -160, sx: 140, sy: 44, sz: 40, hex: 0x742f29 },
    // Right grass island + waterfall cliff
    { x: 520, y: -340, z: -155, sx: 280, sy: 34, sz: 50, hex: 0x00e436 },
    { x: 520, y: -385, z: -158, sx: 240, sy: 56, sz: 46, hex: 0xab5236 },
    { x: 520, y: -435, z: -160, sx: 150, sy: 44, sz: 40, hex: 0x742f29 },
    // Blocky white pixel clouds overhead
    { x: -460, y: 205, z: -195, sx: 180, sy: 38, sz: 24, hex: 0xfff1e8 },
    { x: -460, y: 238, z: -195, sx: 105, sy: 30, sz: 24, hex: 0xfff1e8 },
    { x: 480, y: 190, z: -195, sx: 195, sy: 38, sz: 24, hex: 0xfff1e8 },
    { x: 480, y: 225, z: -195, sx: 110, sy: 30, sz: 24, hex: 0xfff1e8 },
    // Distant gold 8-bit sun square top center-right
    { x: 180, y: 185, z: -260, sx: 88, sy: 88, sz: 12, hex: 0xffec27 },
  ];

  const boxMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const voxMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), boxMat, voxels.length);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  voxels.forEach((v, i) => {
    dummy.position.set(v.x, v.y, v.z);
    dummy.scale.set(v.sx, v.sy, v.sz);
    dummy.updateMatrix();
    voxMesh.setMatrixAt(i, dummy.matrix);
    c.setHex(v.hex);
    voxMesh.setColorAt(i, c);
  });
  if (voxMesh.instanceColor) voxMesh.instanceColor.needsUpdate = true;
  group.add(voxMesh);

  // Animated stepped voxel waterfall + 8-bit square sparkles
  const wfCount = quality === "low" ? 14 : 28;
  const wfInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(20, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0x56d8ff, toneMapped: false }),
    wfCount
  );
  const wfSeeds = Array.from({ length: wfCount }, (_, i) => ({
    x: (i % 2 === 0 ? 445 : -435) + ((i * 19) % 36) - 18,
    offset: (i * 0.13) % 1,
    speed: 0.42 + (i % 3) * 0.08,
  }));
  group.add(wfInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "pixel_paradise",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(_dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (let i = 0; i < wfCount; i++) {
        const w = wfSeeds[i];
        const frac = (clock * w.speed + w.offset) % 1;
        // Quantized 8-bit stepped motion
        const yStepped = Math.round((-355 - frac * 220) / 14) * 14;
        dummy.position.set(w.x, yStepped, -140);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        wfInst.setMatrixAt(i, dummy.matrix);
      }
      wfInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  09. AMBER FOREST — Autumn Woods, Sun Shafts, Falling Maple Leaves */
/* ================================================================== */

function createAmberForest(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("amber_forest");
  const shaderMats = [backdropMaterial];

  // Silhouette woodland trunks flanking left & right edges (crepuscular sky rays shine between them!)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2b170c, roughness: 0.92 });
  for (const tx of [-720, -585, -495, 510, 625, 745]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(18, 28, 1200, 10), trunkMat);
    t.position.set(tx, -80, -180 - Math.abs(tx) * 0.08);
    group.add(t);
  }

  // True world-space cupped 3D maple leaves (3d-falling-leaves: front/back shading + soft wrap fade)
  const leafCount = quality === "low" ? 28 : 58;
  const leafSystem = createWorldSpaceLeafSystem({
    kind: "maple",
    count: leafCount,
    palette: [0xe86424, 0xf2a838, 0xc83a22, 0xd88228],
    backTintHex: 0xa45e36,
    sunTransmitHex: 0xffb85c,
    seed: 909,
    windX: 12,
    fallSpeedRange: [24, 48],
    scaleRange: [0.76, 1.36],
  });
  group.add(leafSystem.mesh);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "amber_forest",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
      leafSystem.update(dt, clock, fx, fyThree);
    },
    dispose() {
      leafSystem.dispose();
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  10. CELESTIAL OBSERVATORY — Rotating Brass Armillary & Stars      */
/* ================================================================== */

function createCelestialObservatory(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("celestial_observatory");
  const shaderMats = [backdropMaterial];

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd8b062,
    roughness: 0.28,
    metalness: 0.86,
  });

  // Giant Multi-Axis Antique Brass Armillary Sphere on right-back vault
  const armillary = new THREE.Group();
  armillary.position.set(395, -105, -200);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(215, 4.2, 12, 72), brassMat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(182, 3.8, 12, 64), brassMat);
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(148, 3.5, 12, 56), brassMat);
  const coreSun = new THREE.Mesh(
    new THREE.SphereGeometry(26, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe4a8, toneMapped: false })
  );
  armillary.add(ring1, ring2, ring3, coreSun);
  group.add(armillary);

  // Orbiting miniature celestial planet on left-top flank
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(42, 24, 18),
    new THREE.MeshStandardMaterial({ color: 0x708ab8, roughness: 0.6, metalness: 0.2 })
  );
  planet.position.set(-465, 115, -185);
  const planetRing = new THREE.Mesh(new THREE.TorusGeometry(68, 2.2, 8, 48), brassMat);
  planetRing.rotation.set(1.2, 0.4, 0.2);
  planet.add(planetRing);
  group.add(planet);

  // Twinkling constellation field (InstancedMesh star diamonds)
  const starCount = quality === "low" ? 36 : 78;
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xf4efe2,
    transparent: true,
    opacity: 0.78,
    toneMapped: false,
  });
  starMat.userData.__keepTransparent = true;
  const starInst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(2.8, 0), starMat, starCount);
  const rand = makeSeededRandom(1010);
  const seeds = Array.from({ length: starCount }, () => ({
    x: (rand() - 0.5) * 1600,
    y: (rand() - 0.5) * 900 - 80,
    z: -160 - rand() * 180,
    phase: rand() * Math.PI * 2,
  }));
  const dummy = new THREE.Object3D();
  group.add(starInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "celestial_observatory",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      ring1.rotation.y += dt * 0.16;
      ring1.rotation.x = 0.42;
      ring2.rotation.x += dt * 0.24;
      ring2.rotation.y = -0.3;
      ring3.rotation.z += dt * 0.32;
      ring3.rotation.x = 0.85;
      planet.rotation.y += dt * 0.12;

      for (let i = 0; i < starCount; i++) {
        const s = seeds[i];
        const tw = 0.45 + 0.55 * Math.sin(clock * 2.2 + s.phase);
        dummy.position.set(s.x, s.y, s.z);
        dummy.scale.setScalar(tw);
        dummy.updateMatrix();
        starInst.setMatrixAt(i, dummy.matrix);
      }
      starInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  11. PAPER DREAMS — Cut-Paper Hills, Twine Sun & Origami Birds     */
/* ================================================================== */

function createPaperDreams(_quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("paper_dreams");
  const shaderMats = [backdropMaterial];

  // Stacked multi-layer washi cut-paper hills with organic torn deckle contours & backlit fibres (3d-paper-material)
  const layerSpecs: Array<[number, number, number, number, number, number]> = [
    [-460, -430, -280, 0xe4d8c4, 1300, 11.1],
    [450, -455, -240, 0xdac8b0, 1350, 22.3],
    [-120, -490, -195, 0xcab69d, 1600, 33.7],
    [220, -545, -155, 0x5c8592, 1800, 44.9],
  ];
  for (const [lx, ly, lz, hex, w, seed] of layerSpecs) {
    const rand = makeSeededRandom(Math.floor(seed * 100));
    const frontMat = createWashiPaperMaterial({
      tintHex: hex,
      backLightHex: 0xffe4b8,
      translucency: 0.28,
      edgeToast: 0.34,
      seed,
    });
    const backTint = new THREE.Color(hex).multiplyScalar(0.86).getHex();
    const edgeLayerMat = createWashiPaperMaterial({
      tintHex: backTint,
      backLightHex: 0xffd7a4,
      translucency: 0.14,
      edgeToast: 0.18,
      seed: seed + 1.7,
    });
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x564231, transparent: true, opacity: 0.2 });
    shadowMat.userData.__keepTransparent = true;

    // Multi-segment organic torn deckle hill contour (runs straight, turns, runs again — never a CSS wave)
    const hw = 2400;
    const peakH = w * 0.125;
    const segs = 44;
    const sh = new THREE.Shape();
    sh.moveTo(-hw, -1100);
    let tearDrift = 0;
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const x = -hw + f * hw * 2;
      const u = f * 2 - 1;
      const hillBaseY = ly + peakH * (1 - u * u) - peakH * 0.35;
      tearDrift = tearDrift * 0.65 + (rand() - 0.5) * 14;
      sh.lineTo(x, hillBaseY + tearDrift);
    }
    sh.lineTo(hw, -1100);
    sh.closePath();
    const hillGeo = new THREE.ShapeGeometry(sh, 1);

    // 3-layer offset paper thickness + cast shadow against backdrop (3d-paper-material)
    const drop = new THREE.Mesh(hillGeo, shadowMat);
    drop.position.set(lx + 11, 8, lz - 5);
    const layerBack = new THREE.Mesh(hillGeo, edgeLayerMat);
    layerBack.position.set(lx, 1.8, lz - 2.6);
    const layerMid = new THREE.Mesh(hillGeo, edgeLayerMat);
    layerMid.position.set(lx, 0.9, lz - 1.3);
    const hill = new THREE.Mesh(hillGeo, frontMat);
    hill.position.set(lx, 0, lz);
    group.add(drop, layerBack, layerMid, hill);
  }

  // Hand-torn backlit washi sun hung on fine twine top-right
  const sunRig = new THREE.Group();
  sunRig.position.set(490, 155, -150);
  const twine = new THREE.Mesh(new THREE.BoxGeometry(2, 260, 1), new THREE.MeshBasicMaterial({ color: 0x9b8672 }));
  twine.position.y = 130;
  const sunPaperMat = createWashiPaperMaterial({
    tintHex: 0xe68460,
    backLightHex: 0xffd090,
    translucency: 0.52,
    edgeToast: 0.22,
    seed: 77.4,
  });
  const sunPaper = new THREE.Mesh(new THREE.CylinderGeometry(58, 58, 4.5, 32), sunPaperMat);
  sunPaper.rotation.x = Math.PI / 2;
  sunRig.add(twine, sunPaper);
  group.add(sunRig);

  // Folded multi-layer washi origami birds with backlit fibre glow
  const makeBird = (bx: number, by: number, bz: number, hex: number, seed: number) => {
    const bg = new THREE.Group();
    const mat = createWashiPaperMaterial({
      tintHex: hex,
      backLightHex: 0xfff0d4,
      translucency: 0.36,
      edgeToast: 0.16,
      seed,
      side: THREE.DoubleSide,
    });
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-26, 4);
    wingShape.lineTo(0, -10);
    wingShape.lineTo(26, 4);
    wingShape.lineTo(0, 14);
    wingShape.closePath();
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    const front = new THREE.Mesh(wingGeo, mat);
    const back = new THREE.Mesh(wingGeo, mat);
    back.position.z = -1.1;
    bg.add(front, back);
    bg.position.set(bx, by, bz);
    bg.rotation.set(0.35, 0, 0.12);
    group.add(bg);
    return { mesh: bg, baseX: bx, baseY: by };
  };
  const bird1 = makeBird(-420, 145, -135, 0xfaf5eb, 91.2);
  const bird2 = makeBird(-320, 95, -155, 0xeadbc8, 95.8);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "paper_dreams",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(_dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      sunRig.rotation.z = Math.sin(clock * 0.75) * 0.04;
      bird1.mesh.position.y = bird1.baseY + Math.sin(clock * 1.4) * 12;
      bird1.mesh.rotation.z = 0.12 + Math.sin(clock * 2.2) * 0.08;
      bird2.mesh.position.y = bird2.baseY + Math.cos(clock * 1.2) * 10;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  12. GOLDEN REVERIE — Art Deco Emerald & Champagne Gold Geometry   */
/* ================================================================== */

function createGoldenReverie(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("golden_reverie");
  const shaderMats = [backdropMaterial];

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdfbe74, roughness: 0.28, metalness: 0.88 });
  const emMat = new THREE.MeshStandardMaterial({ color: 0x0f352b, roughness: 0.48, metalness: 0.18 });

  // Central Art Deco Radial Sunburst Group — softened gently in Focus mode so bars stand out crisply
  const sunburst = new THREE.Group();
  sunburst.position.set(60, -70, -280);
  sunburst.userData.__focusOpacityScale = 0.28;
  const rayCount = 24;
  const rayGeo = new THREE.BoxGeometry(4, 520, 4);
  const rayInst = new THREE.InstancedMesh(rayGeo, goldMat, rayCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2;
    dummy.position.set(Math.cos(ang) * 260, Math.sin(ang) * 260, 0);
    dummy.rotation.set(0, 0, ang + Math.PI / 2);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    rayInst.setMatrixAt(i, dummy.matrix);
  }
  sunburst.add(rayInst);

  // Geometric stepped Art Deco arch rings & diamond frames
  const arch1 = new THREE.Mesh(new THREE.RingGeometry(240, 246, 48), goldMat);
  const arch2 = new THREE.Mesh(new THREE.RingGeometry(360, 366, 64), goldMat);
  const plate = new THREE.Mesh(new THREE.CircleGeometry(140, 32), emMat);
  plate.position.z = 4;
  sunburst.add(arch1, arch2, plate);
  group.add(sunburst);

  // Rising golden champagne micro-effervescence
  const count = quality === "low" ? 22 : 52;
  const bubMat = new THREE.MeshBasicMaterial({
    color: 0xfaf0d7,
    transparent: true,
    opacity: 0.46,
    toneMapped: false,
  });
  bubMat.userData.__keepTransparent = true;
  const bubInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.0, 6, 6), bubMat, count);
  const rand = makeSeededRandom(1212);
  const seeds = Array.from({ length: count }, () => ({
    x: (rand() - 0.5) * 1450,
    y: (rand() - 0.5) * 850 - 90,
    z: -75 - rand() * 90,
    rise: 20 + rand() * 22,
  }));
  group.add(bubInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "golden_reverie",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);
      sunburst.rotation.z = clock * 0.04;

      for (let i = 0; i < count; i++) {
        const b = seeds[i];
        b.y += b.rise * dt;
        if (b.y > 390) b.y = -500;
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bubInst.setMatrixAt(i, dummy.matrix);
      }
      bubInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  13. UPSIDE DOWN CITY — Inverted Skyline & Floating Monoliths      */
/* ================================================================== */

function createUpsideDownCity(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("upside_down_city");
  const shaderMats = [backdropMaterial];

  const towerMat = new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.72, metalness: 0.28 });
  const corniceMat = new THREE.MeshStandardMaterial({ color: 0x1a2334, roughness: 0.64, metalness: 0.36 });
  const winWarmMat = new THREE.MeshBasicMaterial({
    color: 0xf4c482,
    transparent: true,
    opacity: 0.82,
    toneMapped: false,
  });
  const winCoolMat = new THREE.MeshBasicMaterial({
    color: 0x9cd2f6,
    transparent: true,
    opacity: 0.68,
    toneMapped: false,
  });
  winWarmMat.userData.__keepTransparent = true;
  winCoolMat.userData.__keepTransparent = true;

  // Inverted modular skyscrapers hanging from zenith (3d-modular-buildings: plinth, pilasters, bays, stepped crowns)
  const hangSpecs: Array<[number, number, number, number, number]> = [
    [-600, 108, -210, 285, 1301],
    [-465, 128, -185, 240, 1302],
    [-335, 92, -230, 325, 1303],
    [380, 118, -195, 260, 1304],
    [515, 98, -215, 305, 1305],
    [655, 124, -185, 230, 1306],
  ];
  const winSlots: ModularWindowSlot[] = [];
  for (let idx = 0; idx < hangSpecs.length; idx++) {
    const [bx, bw, bz, bh, seed] = hangSpecs[idx];
    const { group: tGroup } = buildModularTower(
      {
        x: bx,
        baseY: 365,
        z: bz,
        width: bw,
        height: bh,
        depth: 74,
        inverted: true,
        seed,
        accentIsPrimary: idx % 2 === 0,
      },
      {
        bodyMat: towerMat,
        trimMat: corniceMat,
        corniceMat,
        accentMatA: winWarmMat,
        accentMatB: winCoolMat,
      },
      winSlots
    );
    group.add(tGroup);
  }

  // Instanced seeded illuminated bay windows (2 draw calls total)
  const winGeo = new THREE.PlaneGeometry(1, 1);
  const warmWins = winSlots.filter((w) => w.isPrimaryAccent);
  const coolWins = winSlots.filter((w) => !w.isPrimaryAccent);
  const wDummy = new THREE.Object3D();
  const warmWinInst = new THREE.InstancedMesh(winGeo, winWarmMat, Math.max(1, warmWins.length));
  warmWins.forEach((w, i) => {
    wDummy.position.set(w.x, w.y, w.z);
    wDummy.rotation.set(0, 0, 0);
    wDummy.scale.set(w.w, w.h, 1);
    wDummy.updateMatrix();
    warmWinInst.setMatrixAt(i, wDummy.matrix);
  });
  warmWinInst.instanceMatrix.needsUpdate = true;
  const coolWinInst = new THREE.InstancedMesh(winGeo, winCoolMat, Math.max(1, coolWins.length));
  coolWins.forEach((w, i) => {
    wDummy.position.set(w.x, w.y, w.z);
    wDummy.rotation.set(0, 0, 0);
    wDummy.scale.set(w.w, w.h, 1);
    wDummy.updateMatrix();
    coolWinInst.setMatrixAt(i, wDummy.matrix);
  });
  coolWinInst.instanceMatrix.needsUpdate = true;
  group.add(warmWinInst, coolWinInst);
  const winMat = winWarmMat;

  // Lower right-side-up distant mirrored spires + floating gravity blocks
  const floatBlocks: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  const floatSpecs: Array<[number, number, number, number]> = [
    [-490, -210, -150, 34],
    [495, -240, -160, 38],
    [-380, -340, -185, 46],
    [360, -380, -195, 42],
  ];
  floatSpecs.forEach(([fxp, fyp, fzp, fs], idx) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(fs, fs * 1.4, fs), towerMat);
    m.position.set(fxp, fyp, fzp);
    group.add(m);
    floatBlocks.push({ mesh: m, baseY: fyp, phase: idx * 1.6 });
  });

  // Upward rising zero-gravity dust motes
  const count = quality === "low" ? 18 : 38;
  const moteInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.0, 6, 6), winMat, count);
  const rand = makeSeededRandom(1313);
  const seeds = Array.from({ length: count }, () => ({
    x: (rand() - 0.5) * 1500,
    y: (rand() - 0.5) * 850 - 100,
    z: -80 - rand() * 110,
    rise: 18 + rand() * 18,
  }));
  const dummy = new THREE.Object3D();
  group.add(moteInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "upside_down_city",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (const fb of floatBlocks) {
        fb.mesh.position.y = fb.baseY + Math.sin(clock * 0.8 + fb.phase) * 18;
        fb.mesh.rotation.y = clock * 0.18 + fb.phase;
      }

      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        s.y += s.rise * dt;
        if (s.y > 390) s.y = -500;
        dummy.position.set(s.x, s.y, s.z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        moteInst.setMatrixAt(i, dummy.matrix);
      }
      moteInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  14. LIQUID WORLD — Iridescent Silk Backdrop & Zero-G Chrome Orbs  */
/* ================================================================== */

function createLiquidWorld(_quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("liquid_world");
  const shaderMats = [backdropMaterial];

  const orbs: Array<{ mesh: THREE.Mesh; bx: number; by: number; phase: number }> = [];
  const orbSpecs: Array<[number, number, number, number, number]> = [
    [-465, 110, -140, 62, 0x5ae4df],
    [-390, -255, -175, 78, 0xf69cd8],
    [480, 90, -145, 68, 0x7aa4ff],
    [430, -275, -170, 86, 0x5ae4df],
    [45, -420, -220, 95, 0xa87eff],
  ];
  orbSpecs.forEach(([ox, oy, oz, r, hex], idx) => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: hex,
      emissive: new THREE.Color(hex),
      emissiveIntensity: 0.25,
      roughness: 0.08,
      metalness: 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), mat);
    m.position.set(ox, oy, oz);
    group.add(m);
    orbs.push({ mesh: m, bx: ox, by: oy, phase: idx * 1.4 });
  });

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "liquid_world",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(_dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (const o of orbs) {
        const s = 1 + 0.08 * Math.sin(clock * 1.4 + o.phase) + audioEnergy * 0.06;
        const sy = 1 + 0.08 * Math.cos(clock * 1.1 + o.phase);
        o.mesh.scale.set(s, sy, 1);
        o.mesh.position.set(
          o.bx + Math.sin(clock * 0.45 + o.phase) * 20,
          o.by + Math.cos(clock * 0.4 + o.phase) * 18,
          o.mesh.position.z
        );
      }
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  15. MUSHROOM VALLEY — Bioluminescent Toadstools & Spores          */
/* ================================================================== */

function createMushroomValley(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("mushroom_valley");
  const shaderMats = [backdropMaterial];

  // Dark mossy forest floor knoll grounding the bioluminescent mushrooms
  const mossFloor = new THREE.Mesh(
    new THREE.SphereGeometry(880, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    new THREE.MeshStandardMaterial({ color: 0x132428, roughness: 0.92 })
  );
  mossFloor.scale.set(2.2, 0.22, 0.25);
  mossFloor.position.set(40, -625, -190);
  group.add(mossFloor);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3b355c, roughness: 0.72 });
  const makeMushroom = (mx: number, my: number, mz: number, scale: number, glowHex: number) => {
    const mg = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -140, 0),
      new THREE.Vector3(-12, -50, 0),
      new THREE.Vector3(6, 30, 0),
    ]);
    mg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 15, 10, false), stemMat));

    const capMat = new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: new THREE.Color(glowHex),
      emissiveIntensity: 0.24,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(78, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    cap.scale.set(1.25, 0.72, 1.1);
    cap.position.set(6, 22, 0);
    const gill = new THREE.Mesh(
      new THREE.CircleGeometry(94, 24),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.34, toneMapped: false })
    );
    (gill.material as THREE.MeshBasicMaterial).userData.__keepTransparent = true;
    gill.rotation.x = Math.PI * 0.46;
    gill.position.set(6, 20, 0);
    mg.add(cap, gill);
    mg.position.set(mx, my, mz);
    mg.scale.setScalar(scale);
    group.add(mg);
    return mg;
  };

  makeMushroom(-515, -415, -145, 1.15, 0x4ef0c8);
  makeMushroom(-345, -455, -170, 0.85, 0xc87dff);
  makeMushroom(455, -430, -155, 1.05, 0xff7ec0);
  makeMushroom(595, -405, -140, 0.92, 0x4ef0c8);

  // Drifting glowing spores
  const count = quality === "low" ? 28 : 60;
  const sporeMat = new THREE.MeshBasicMaterial({
    color: 0x80ffe2,
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
  });
  sporeMat.userData.__keepTransparent = true;
  const sporeInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.5, 6, 6), sporeMat, count);
  const rand = makeSeededRandom(1515);
  const seeds = Array.from({ length: count }, () => ({
    x: (rand() - 0.5) * 1500,
    y: (rand() - 0.5) * 850 - 110,
    z: -70 - rand() * 100,
    phase: rand() * Math.PI * 2,
    rise: 12 + rand() * 16,
  }));
  const dummy = new THREE.Object3D();
  group.add(sporeInst);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "mushroom_valley",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (let i = 0; i < count; i++) {
        const s = seeds[i];
        s.y += s.rise * dt;
        if (s.y > 380) s.y = -480;
        const pulse = 0.55 + 0.45 * Math.sin(clock * 2.1 + s.phase);
        dummy.position.set(s.x + Math.sin(clock * 0.7 + s.phase) * 20, s.y, s.z);
        dummy.scale.setScalar(pulse);
        dummy.updateMatrix();
        sporeInst.setMatrixAt(i, dummy.matrix);
      }
      sporeInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  16. INK HORIZON — Sumi-e Mountains, White Mist & Red Seal         */
/* ================================================================== */

function createInkHorizon(_quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("ink_horizon");
  const shaderMats = [backdropMaterial];

  // 4 Receding Monochromatic Sumi-e Mountain Ink Wash Ridges
  const mtnLayers: Array<{ x: number; y: number; z: number; w: number; h: number; hex: number; op: number }> = [
    { x: -380, y: -395, z: -380, w: 960, h: 360, hex: 0xb0aca2, op: 0.52 },
    { x: 420, y: -410, z: -330, w: 1080, h: 340, hex: 0x9b978e, op: 0.62 },
    { x: -160, y: -455, z: -260, w: 1180, h: 290, hex: 0x76746e, op: 0.78 },
    { x: 260, y: -510, z: -190, w: 1320, h: 260, hex: 0x4b4a46, op: 0.92 },
  ];
  for (const m of mtnLayers) {
    const hw = 2400;
    const peakY = m.y + m.h * 0.42;
    const shoulderY = m.y - m.h * 0.16;
    const sh = new THREE.Shape();
    sh.moveTo(-hw, -1100);
    sh.lineTo(-hw, shoulderY);
    sh.quadraticCurveTo(m.x - m.w * 0.28, peakY * 0.82, m.x, peakY);
    sh.quadraticCurveTo(m.x + m.w * 0.34, peakY * 0.86, hw, shoulderY);
    sh.lineTo(hw, -1100);
    sh.closePath();
    const geo = new THREE.ShapeGeometry(sh, 32);
    const mat = new THREE.MeshBasicMaterial({
      color: m.hex,
      transparent: true,
      opacity: m.op,
      toneMapped: false,
    });
    mat.userData.__keepTransparent = true;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, m.z);
    group.add(mesh);
  }

  // Drifting horizontal white rice-paper mist bands between mountain peaks
  const mistBands: Array<{ mesh: THREE.Mesh; bx: number; phase: number }> = [];
  for (let i = 0; i < 3; i++) {
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xf4f0e8,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      toneMapped: false,
    });
    mistMat.userData.__keepTransparent = true;
    const mb = new THREE.Mesh(new THREE.PlaneGeometry(1750, 95), mistMat);
    mb.position.set(0, -340 - i * 65, -220 + i * 30);
    group.add(mb);
    mistBands.push({ mesh: mb, bx: 0, phase: i * 1.9 });
  }

  // Single minimalist vermilion Hanko seal stamp tucked below top-right HUD pills
  const hanko = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshBasicMaterial({ color: 0xc03a2e, toneMapped: false })
  );
  hanko.position.set(575, 135, -145);
  group.add(hanko);

  const setOp = makeOpacityController(group, shaderMats);
  return {
    id: "ink_horizon",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(_dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      for (const mb of mistBands) {
        mb.mesh.position.x = mb.bx + Math.sin(clock * 0.25 + mb.phase) * 75;
      }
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

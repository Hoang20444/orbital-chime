import * as THREE from "three";
import type { BackgroundThemeId, GraphicsQuality } from "../backgroundThemes.ts";
import { createAbyssalGodRayShader, createSakuraWaterShader, createVinylDiscShader } from "./worldShaders3d.ts";
import {
  createBackdropMaterial,
  disposeObjectDeep,
  makeOpacityController,
  makeSeededRandom,
  type WorldDiorama3D,
} from "./worldShared3d.ts";
import { buildExtraDioramaForWorld } from "./worldDioramas3dExtra.ts";
import { buildDiverseDioramaForWorld } from "./worldDioramasDiverse3d.ts";

export type { WorldDiorama3D } from "./worldShared3d.ts";

/* ================================================================== */
/*  01. SAKURA SANCTUARY — Japanese Garden, Blossoms, Lanterns, Pond  */
/* ================================================================== */

function createSakuraSanctuary(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("sakura_sanctuary");
  const waterMat = createSakuraWaterShader();
  waterMat.userData.__keepTransparent = true;
  const shaderMats = [backdropMaterial, waterMat];

  // Expansive serene spring pond along lower horizon (zero edge cutoffs)
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(3400, 620), waterMat);
  pond.position.set(60, -565, -180);
  pond.rotation.x = -0.22;
  group.add(pond);

  // Soft distant sage-celadon foothills pushed cleanly behind the pond horizon
  const farHillGeo = new THREE.SphereGeometry(540, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
  farHillGeo.scale(2.4, 0.18, 0.15);
  const farHillMat = new THREE.MeshLambertMaterial({
    color: 0xa0b9ac,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  farHillMat.userData.__keepTransparent = true;
  const hillL = new THREE.Mesh(farHillGeo, farHillMat);
  hillL.position.set(-540, -520, -470);
  const hillR = new THREE.Mesh(farHillGeo, farHillMat.clone());
  hillR.position.set(560, -530, -490);
  group.add(hillL, hillR);

  // Mossy stepping garden rocks at pond edge
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x767d80, roughness: 0.9, metalness: 0.04 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x739c80, roughness: 0.85, metalness: 0.02 });
  const rockSpecs: Array<[number, number, number, number, number]> = [
    [-510, -430, -145, 108, 36],
    [-355, -455, -158, 76, 26],
    [470, -452, -152, 86, 28],
    [605, -420, -140, 110, 38],
  ];
  for (const [rx, ry, rz, rw, rh] of rockSpecs) {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), rockMat);
    stone.scale.set(rw, rh, rw * 0.55);
    stone.position.set(rx, ry, rz);
    const moss = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      mossMat
    );
    moss.scale.set(rw * 0.86, rh * 0.72, rw * 0.5);
    moss.position.set(rx, ry + rh * 0.34, rz + 2);
    group.add(stone, moss);
  }

  // Carved Stone Tōrō Lanterns with warm paper core glow
  const stoneLanternMat = new THREE.MeshStandardMaterial({
    color: 0x939a98,
    roughness: 0.88,
    metalness: 0.05,
  });
  const warmPaperMat = new THREE.MeshBasicMaterial({
    color: 0xffd594,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });
  warmPaperMat.userData.__keepTransparent = true;

  const lanternCores: THREE.Mesh[] = [];
  const makeLantern = (lx: number, ly: number, lz: number, scale: number) => {
    const lg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(18, 26, 22, 6), stoneLanternMat);
    base.position.y = -46;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(10, 13, 46, 6), stoneLanternMat);
    post.position.y = -14;
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(24, 16, 12, 6), stoneLanternMat);
    platform.position.y = 14;
    const firebox = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 24, 6), warmPaperMat);
    firebox.position.y = 30;
    lanternCores.push(firebox);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(34, 22, 6), stoneLanternMat);
    roof.position.y = 51;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(6, 10, 8), stoneLanternMat);
    finial.position.y = 65;
    lg.add(base, post, platform, firebox, roof, finial);
    lg.position.set(lx, ly, lz);
    lg.scale.setScalar(scale);
    return lg;
  };
  group.add(makeLantern(-515, -365, -125, 1.08));
  group.add(makeLantern(575, -360, -130, 0.95));

  // Sculptural Cherry Blossom corner canopy boughs (irregular layered clusters framing top corners)
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4d3539, roughness: 0.86, metalness: 0.04 });
  const petalClusterPalette = [0xf8d4e0, 0xf2a7c0, 0xfce9ef, 0xefb7cb];
  const makeBough = (
    pts: THREE.Vector3[],
    subPts: THREE.Vector3[],
    blossomCenters: Array<[number, number, number, number]>
  ) => {
    const bg = new THREE.Group();
    bg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 8.5, 8, false), barkMat));
    bg.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(subPts), 14, 5.2, 7, false), barkMat));
    blossomCenters.forEach(([bx, by, bz, br], idx) => {
      const m = new THREE.Mesh(
        new THREE.IcosahedronGeometry(br, 1),
        new THREE.MeshLambertMaterial({
          color: petalClusterPalette[idx % petalClusterPalette.length],
          emissive: new THREE.Color(0x632e42),
          emissiveIntensity: 0.16,
        })
      );
      m.scale.set(1.32, 0.72, 0.78);
      m.rotation.z = ((idx % 5) - 2) * 0.22;
      m.position.set(bx, by, bz);
      bg.add(m);
    });
    return bg;
  };

  const boughL = makeBough(
    [
      new THREE.Vector3(-820, 290, -105),
      new THREE.Vector3(-620, 248, -96),
      new THREE.Vector3(-440, 224, -90),
      new THREE.Vector3(-305, 250, -94),
    ],
    [
      new THREE.Vector3(-600, 245, -95),
      new THREE.Vector3(-480, 185, -92),
      new THREE.Vector3(-390, 175, -95),
    ],
    [
      [-640, 265, -86, 46],
      [-560, 240, -82, 52],
      [-475, 252, -88, 44],
      [-410, 222, -84, 38],
      [-335, 244, -88, 32],
      [-515, 198, -86, 36],
      [-425, 182, -90, 28],
    ]
  );
  const boughR = makeBough(
    [
      new THREE.Vector3(840, 270, -108),
      new THREE.Vector3(645, 222, -98),
      new THREE.Vector3(465, 202, -92),
      new THREE.Vector3(350, 225, -96),
    ],
    [
      new THREE.Vector3(610, 218, -96),
      new THREE.Vector3(510, 165, -94),
    ],
    [
      [660, 238, -86, 48],
      [570, 216, -82, 50],
      [480, 228, -88, 40],
      [395, 206, -86, 34],
      [525, 174, -89, 32],
    ]
  );
  group.add(boughL, boughR);

  // Instanced 3D Sakura Petals (coupled tumble & drift per 3d-falling-leaves skill)
  const petalCount = quality === "low" ? 44 : 96;
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, -6.5);
  petalShape.quadraticCurveTo(5.2, -1.5, 3.8, 5.2);
  petalShape.lineTo(0, 2.8);
  petalShape.lineTo(-3.8, 5.2);
  petalShape.quadraticCurveTo(-5.2, -1.5, 0, -6.5);
  const petalInst = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(petalShape),
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x582538),
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.92,
    }),
    petalCount
  );
  petalInst.material.userData.__keepTransparent = true;
  petalInst.frustumCulled = false;

  const rand = makeSeededRandom(4219);
  const seeds = Array.from({ length: petalCount }, () => ({
    x: (rand() - 0.5) * 1550,
    y: (rand() - 0.5) * 900 - 80,
    z: -62 - rand() * 90,
    phase: rand() * Math.PI * 2,
    omega: 1.4 + rand() * 1.9,
    rollRate: 0.9 + rand() * 1.3,
    fallSpeed: 22 + rand() * 24,
    slip: 26 + rand() * 28,
    scale: 0.72 + rand() * 0.65,
  }));
  const tmpCol = new THREE.Color();
  const palette = [0xf9dbe5, 0xf3acc3, 0xfcecf1, 0xee95b3];
  for (let i = 0; i < petalCount; i++) {
    tmpCol.setHex(palette[i % palette.length]);
    petalInst.setColorAt(i, tmpCol);
  }
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
  group.add(petalInst);

  const dummy = new THREE.Object3D();
  const setOp = makeOpacityController(group, shaderMats);

  return {
    id: "sakura_sanctuary",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      waterMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      boughL.rotation.z = Math.sin(clock * 0.7) * 0.014;
      boughR.rotation.z = Math.cos(clock * 0.65) * 0.014;

      lanternCores.forEach((core, idx) => {
        const flicker = 0.86 + 0.11 * Math.sin(clock * 4.5 + idx * 1.7);
        (core.material as THREE.MeshBasicMaterial).color.setRGB(flicker, 0.83 * flicker, 0.56 * flicker);
      });

      for (let i = 0; i < petalCount; i++) {
        const p = seeds[i];
        p.y -= p.fallSpeed * dt;
        if (p.y < -520) p.y = 380;
        const angle = p.phase + p.omega * clock;
        const sideOffset = -(p.slip / p.omega) * Math.cos(angle) + clock * 14;
        const wrappedX = (((p.x + sideOffset + 800) % 1600) + 1600) % 1600 - 800;
        dummy.position.set(wrappedX, p.y, p.z);
        dummy.rotation.set(angle, p.phase + p.rollRate * clock, Math.sin(angle) * 0.55);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        petalInst.setMatrixAt(i, dummy.matrix);
      }
      petalInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  02. VINYL MEMORIES — Walnut Studio, Rotating LP, Analog VU Meters */
/* ================================================================== */

function createVinylMemories(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("vinyl_memories");
  const vinylMat = createVinylDiscShader();
  vinylMat.userData.__keepTransparent = true;
  const shaderMats = [backdropMaterial, vinylMat];

  // Oversized acoustic walnut wood-slat wall so zoom/aspect never reveals a border seam
  const slatCount = quality === "low" ? 34 : 60;
  const slatGeo = new THREE.BoxGeometry(28, 2200, 14);
  const slatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0.08 });
  const slatMesh = new THREE.InstancedMesh(slatGeo, slatMat, slatCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const walnutTones = [0x4c2918, 0x3b1f12, 0x59311d, 0x422315];
  for (let i = 0; i < slatCount; i++) {
    const sx = -1320 + (i / (slatCount - 1)) * 2720;
    dummy.position.set(sx, -160, -255 - (i % 2) * 5);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slatMesh.setMatrixAt(i, dummy.matrix);
    col.setHex(walnutTones[i % walnutTones.length]);
    slatMesh.setColorAt(i, col);
  }
  if (slatMesh.instanceColor) slatMesh.instanceColor.needsUpdate = true;
  group.add(slatMesh);

  // Brass dado trim shelf
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc8964e, roughness: 0.34, metalness: 0.78 });
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2800, 8, 22), brassMat);
  shelf.position.set(40, -370, -230);
  group.add(shelf);

  // Hero Spinning Turntable Assembly
  const turntable = new THREE.Group();
  turntable.position.set(405, -185, -148);
  turntable.rotation.set(0.28, -0.22, -0.05);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(490, 440, 26),
    new THREE.MeshStandardMaterial({ color: 0x3c1f12, roughness: 0.48, metalness: 0.12 })
  );
  plinth.position.z = -18;
  turntable.add(plinth);

  const platterRim = new THREE.Mesh(
    new THREE.TorusGeometry(205, 7, 14, 64),
    new THREE.MeshStandardMaterial({ color: 0x9b8672, roughness: 0.3, metalness: 0.8 })
  );
  platterRim.position.set(-14, 0, -2);
  turntable.add(platterRim);

  const lpDisc = new THREE.Mesh(new THREE.CircleGeometry(200, 64), vinylMat);
  lpDisc.position.set(-14, 0, 2);
  turntable.add(lpDisc);

  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 16, 16), brassMat);
  spindle.rotation.x = Math.PI / 2;
  spindle.position.set(-14, 0, 8);
  turntable.add(spindle);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(198, 145, 12),
    new THREE.Vector3(186, 40, 14),
    new THREE.Vector3(145, -45, 13),
    new THREE.Vector3(108, -110, 10),
  ]);
  const tonearm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, 4.5, 10, false), brassMat);
  const gimbalBase = new THREE.Mesh(new THREE.CylinderGeometry(24, 28, 14, 24), brassMat);
  gimbalBase.rotation.x = Math.PI / 2;
  gimbalBase.position.set(198, 145, 6);
  const cartridge = new THREE.Mesh(
    new THREE.BoxGeometry(16, 26, 10),
    new THREE.MeshStandardMaterial({ color: 0x201815, roughness: 0.4, metalness: 0.5 })
  );
  cartridge.position.set(106, -116, 10);
  cartridge.rotation.z = 0.45;
  turntable.add(tonearm, gimbalBase, cartridge);
  group.add(turntable);

  // Twin Glowing Analog VU Meters
  const vuNeedles: THREE.Group[] = [];
  const vuScreenMat = new THREE.MeshBasicMaterial({
    color: 0xf7b963,
    transparent: true,
    opacity: 0.88,
    toneMapped: false,
  });
  vuScreenMat.userData.__keepTransparent = true;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x231510, roughness: 0.5, metalness: 0.45 });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0x2a140c });

  for (let i = 0; i < 2; i++) {
    const meter = new THREE.Group();
    meter.position.set(-430 + i * 165, -295, -155);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(142, 92, 16), frameMat);
    const windowGlow = new THREE.Mesh(new THREE.PlaneGeometry(120, 68), vuScreenMat);
    windowGlow.position.z = 9;
    const pivot = new THREE.Group();
    pivot.position.set(0, -24, 10.5);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(2.4, 54, 1), needleMat);
    needle.position.y = 26;
    pivot.add(needle);
    meter.add(bezel, windowGlow, pivot);
    group.add(meter);
    vuNeedles.push(pivot);
  }

  // Warm dust motes orbiting inside analog light
  const dustCount = quality === "low" ? 20 : 44;
  const dustMat = new THREE.MeshBasicMaterial({
    color: 0xffd59e,
    transparent: true,
    opacity: 0.36,
    toneMapped: false,
  });
  dustMat.userData.__keepTransparent = true;
  const dustInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.0, 6, 6), dustMat, dustCount);
  const dSeeds = Array.from({ length: dustCount }, (_, i) => ({
    x: ((i * 197) % 1400) - 700,
    y: ((i * 131) % 800) - 460,
    z: -80 - (i % 5) * 20,
    phase: i * 0.7,
    speed: 6 + (i % 4) * 3,
  }));
  group.add(dustInst);

  let vuLevel = 0.2;
  const setOp = makeOpacityController(group, shaderMats);

  return {
    id: "vinyl_memories",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree, audioEnergy) {
      backdropMaterial.uniforms.uTime.value = clock;
      vinylMat.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      lpDisc.rotation.z -= dt * 0.62;
      tonearm.rotation.z = Math.sin(clock * 0.8) * 0.004;

      const target = Math.min(1, 0.2 + audioEnergy * 0.85);
      vuLevel += (target - vuLevel) * Math.min(1, dt * 11);
      vuNeedles[0].rotation.z = 0.58 - vuLevel * 1.15 - Math.sin(clock * 7.2) * 0.08;
      vuNeedles[1].rotation.z = 0.54 - vuLevel * 1.05 - Math.cos(clock * 6.4) * 0.09;

      for (let i = 0; i < dustCount; i++) {
        const d = dSeeds[i];
        d.y += d.speed * dt;
        if (d.y > 380) d.y = -480;
        dummy.position.set(d.x + Math.sin(clock * 0.4 + d.phase) * 18, d.y, d.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.7 + 0.4 * Math.sin(clock * 1.2 + d.phase));
        dummy.updateMatrix();
        dustInst.setMatrixAt(i, dummy.matrix);
      }
      dustInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  03. ABYSSAL BLOOM — Underwater Trench, Jellyfish, Coral, God-Rays */
/* ================================================================== */

function createAbyssalBloom(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("abyssal_bloom");
  const godRayMat = createAbyssalGodRayShader();
  const godRayMat2 = createAbyssalGodRayShader();
  godRayMat.userData.__keepTransparent = true;
  godRayMat2.userData.__keepTransparent = true;
  const shaderMats = [backdropMaterial, godRayMat, godRayMat2];

  const rayPlane1 = new THREE.Mesh(new THREE.PlaneGeometry(2200, 1200), godRayMat);
  rayPlane1.position.set(40, 20, -210);
  const rayPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(2100, 1100), godRayMat2);
  rayPlane2.position.set(110, 60, -290);
  rayPlane2.rotation.z = -0.06;
  group.add(rayPlane1, rayPlane2);

  // Abyssal rocky ocean floor resting cleanly along bottom border of screen
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x071828, roughness: 0.92, metalness: 0.05 });
  const trenchHills: Array<[number, number, number, number, number]> = [
    [-640, -565, -200, 320, 150],
    [-220, -615, -230, 360, 120],
    [240, -605, -220, 340, 125],
    [680, -555, -195, 320, 160],
  ];
  for (const [rx, ry, rz, rw, rh] of trenchHills) {
    const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), rockMat);
    mound.scale.set(rw, rh, 48);
    mound.position.set(rx, ry, rz);
    group.add(mound);
  }

  // Bioluminescent branching Coral Fans anchored cleanly along trench floor
  const coralColors = [0x26e6d0, 0xff6ea8, 0x46b8ff];
  const makeCoralCluster = (cx: number, cy: number, cz: number, colorHex: number) => {
    const cg = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 0.68,
      roughness: 0.4,
      metalness: 0.1,
    });
    for (const ang of [-0.48, -0.15, 0.22, 0.52]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.sin(ang) * 24, 38, 0),
        new THREE.Vector3(Math.sin(ang * 1.4) * 52, 78 + Math.cos(ang) * 18, 0),
      ]);
      cg.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 4.2, 7, false), mat));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(6.2, 8, 8), mat);
      bulb.position.copy(curve.getPoint(1));
      cg.add(bulb);
    }
    cg.position.set(cx, cy, cz);
    return cg;
  };
  group.add(
    makeCoralCluster(-560, -480, -148, coralColors[0]),
    makeCoralCluster(-365, -520, -165, coralColors[1]),
    makeCoralCluster(420, -510, -158, coralColors[1]),
    makeCoralCluster(620, -475, -142, coralColors[0]),
    makeCoralCluster(220, -530, -172, coralColors[2])
  );

  // 5 Animated Pulsing Translucent Jellyfish in outer perimeter
  const jellies: Array<{
    root: THREE.Group;
    bell: THREE.Mesh;
    tentacles: THREE.Mesh[];
    baseX: number;
    baseY: number;
    phase: number;
    speed: number;
  }> = [];
  const jellySpecs: Array<[number, number, number, number, number]> = [
    [-490, 20, -108, 36, 0x3bf2dc],
    [-345, -205, -158, 27, 0xff7cc4],
    [515, 45, -112, 40, 0x62d8ff],
    [425, -225, -166, 28, 0x3bf2dc],
    [95, 115, -225, 24, 0xc98eff],
  ];
  for (let j = 0; j < jellySpecs.length; j++) {
    const [jx, jy, jz, jr, hex] = jellySpecs[j];
    const root = new THREE.Group();
    root.position.set(jx, jy, jz);
    const bellMat = new THREE.MeshPhysicalMaterial({
      color: hex,
      emissive: new THREE.Color(hex),
      emissiveIntensity: 0.62,
      roughness: 0.15,
      metalness: 0.05,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
    });
    bellMat.userData.__keepTransparent = true;
    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(jr, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      bellMat
    );
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
      toneMapped: false,
    });
    coreMat.userData.__keepTransparent = true;
    const core = new THREE.Mesh(new THREE.SphereGeometry(jr * 0.42, 12, 10), coreMat);
    core.position.y = jr * 0.12;
    root.add(bell, core);

    const tentacles: THREE.Mesh[] = [];
    const tMat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.5,
      toneMapped: false,
    });
    tMat.userData.__keepTransparent = true;
    for (let t = 0; t < 4; t++) {
      const ang = (t / 4) * Math.PI * 2;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * jr * 0.35, 0, Math.sin(ang) * jr * 0.35),
        new THREE.Vector3(Math.cos(ang) * jr * 0.5, -jr * 0.9, 0),
        new THREE.Vector3(Math.cos(ang) * jr * 0.25, -jr * 1.9, 0),
      ]);
      const tMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 1.35, 5, false), tMat);
      root.add(tMesh);
      tentacles.push(tMesh);
    }
    group.add(root);
    jellies.push({
      root,
      bell,
      tentacles,
      baseX: jx,
      baseY: jy,
      phase: j * 1.35,
      speed: 1.45 + (j % 3) * 0.28,
    });
  }

  // Rising sea bubbles & bioluminescent plankton
  const bubbleCount = quality === "low" ? 36 : 84;
  const bubbleMat = new THREE.MeshBasicMaterial({
    color: 0x8ef5ff,
    transparent: true,
    opacity: 0.4,
    toneMapped: false,
  });
  bubbleMat.userData.__keepTransparent = true;
  const bubbleInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.4, 8, 6), bubbleMat, bubbleCount);
  const bSeeds = Array.from({ length: bubbleCount }, (_, i) => ({
    x: ((i * 179) % 1500) - 750,
    y: ((i * 113) % 860) - 520,
    z: -60 - (i % 6) * 24,
    phase: i * 0.85,
    rise: 16 + (i % 5) * 6,
    scale: 0.45 + (i % 4) * 0.32,
  }));
  group.add(bubbleInst);
  const dummy = new THREE.Object3D();

  const setOp = makeOpacityController(group, shaderMats);

  return {
    id: "abyssal_bloom",
    group,
    backdropMaterial,
    setOpacity: setOp,
    update(dt, clock, fx, fyThree) {
      backdropMaterial.uniforms.uTime.value = clock;
      godRayMat.uniforms.uTime.value = clock;
      godRayMat2.uniforms.uTime.value = clock * 0.82 + 2.1;
      group.position.set(fx, fyThree, 0);

      for (const jf of jellies) {
        const swim = clock * jf.speed + jf.phase;
        const pulse = Math.pow(0.5 + 0.5 * Math.sin(swim), 1.6);
        jf.bell.scale.set(1 + pulse * 0.16, 1 - pulse * 0.2, 1 + pulse * 0.16);
        jf.root.position.set(
          jf.baseX + Math.sin(clock * 0.42 + jf.phase) * 22,
          jf.baseY + Math.sin(swim * 0.5) * 28,
          jf.root.position.z
        );
        jf.root.rotation.z = Math.cos(clock * 0.42 + jf.phase) * 0.1;
        jf.tentacles.forEach((tm, idx) => {
          tm.rotation.z = Math.sin(swim * 1.1 + idx) * 0.14;
        });
      }

      for (let i = 0; i < bubbleCount; i++) {
        const b = bSeeds[i];
        b.y += b.rise * dt;
        if (b.y > 400) b.y = -520;
        dummy.position.set(b.x + Math.sin(clock * 1.1 + b.phase) * 14, b.y, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(b.scale);
        dummy.updateMatrix();
        bubbleInst.setMatrixAt(i, dummy.matrix);
      }
      bubbleInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

export function buildDioramaForWorld(
  id: BackgroundThemeId,
  quality: GraphicsQuality
): WorldDiorama3D {
  if (id === "sakura_sanctuary") return createSakuraSanctuary(quality);
  if (id === "vinyl_memories") return createVinylMemories(quality);
  if (id === "abyssal_bloom") return createAbyssalBloom(quality);
  const diverse = buildDiverseDioramaForWorld(id, quality);
  if (diverse) return diverse;
  return buildExtraDioramaForWorld(id, quality);
}

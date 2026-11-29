import * as THREE from "three";
import type { BackgroundThemeId, GraphicsQuality } from "../backgroundThemes.ts";
import {
  createClockworkBackdropShader,
  createHologramPanelShader,
  createKaleidoscopeBackdropShader,
  createKyotoWaterShader,
  createLastOrbitBackdropShader,
  createNeonSkyAndGridShader,
  createPlanetAtmosphereShader,
  makeCandyStripeTexture,
  makeClockDialTexture,
  makePeppermintTexture,
  makeSolarArrayTexture,
} from "./worldShadersDiverse3d.ts";
import {
  createBackdropMaterial,
  disposeObjectDeep,
  makeOpacityController,
  makeSeededRandom,
  type WorldDiorama3D,
} from "./worldShared3d.ts";

/* ================================================================== */
/*  Helper: Extruded Mechanical Gear with Teeth, Rim, Spokes & Hub    */
/* ================================================================== */

function buildExtrudedGearGeometry(
  outerR: number,
  teeth: number,
  depth: number,
  holeRatio = 0.24
): THREE.ExtrudeGeometry {
  const rootR = outerR * 0.87;
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.42;
    const a3 = a0 + step * 0.6;
    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * rootR, Math.sin(a3) * rootR);
  }
  shape.closePath();

  // Center axle hole
  const hubHole = new THREE.Path();
  hubHole.absarc(0, 0, outerR * holeRatio, 0, Math.PI * 2, true);
  shape.holes.push(hubHole);

  // Decorative spoke cutouts for realistic clockwork silhouette
  const spokes = Math.max(4, Math.min(6, Math.round(teeth / 3)));
  const innerSpokeR = outerR * (holeRatio + 0.15);
  const outerSpokeR = outerR * 0.72;
  if (outerSpokeR > innerSpokeR + 8) {
    const spokeStep = (Math.PI * 2) / spokes;
    for (let s = 0; s < spokes; s++) {
      const sa0 = s * spokeStep + 0.16;
      const sa1 = (s + 1) * spokeStep - 0.16;
      const cut = new THREE.Path();
      cut.moveTo(Math.cos(sa0) * innerSpokeR, Math.sin(sa0) * innerSpokeR);
      cut.absarc(0, 0, outerSpokeR, sa0, sa1, false);
      cut.absarc(0, 0, innerSpokeR, sa1, sa0, true);
      shape.holes.push(cut);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: Math.min(3.5, depth * 0.2),
    bevelSize: Math.min(2.5, outerR * 0.02),
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/* ================================================================== */
/*  17. NEON AFTERGLOW — Cyberpunk Skyline, Holograms & Light-Tracks  */
/* ================================================================== */

function createNeonAfterglow(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createNeonSkyAndGridShader();
  const holoMatL = createHologramPanelShader("#28F0FF", "#FF3CAC");
  const holoMatR = createHologramPanelShader("#FF45B5", "#6B7CFF");
  holoMatL.userData.__keepTransparent = true;
  holoMatR.userData.__keepTransparent = true;
  const shaderMats = [backdropMaterial, holoMatL, holoMatR];

  const rand = makeSeededRandom(1707);

  // Layered neon skyline architecture framing left & right edges (clear center playfield)
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x130d24,
    roughness: 0.52,
    metalness: 0.45,
  });
  const trimCyanMat = new THREE.MeshBasicMaterial({
    color: 0x35f0ff,
    toneMapped: false,
  });
  const trimPinkMat = new THREE.MeshBasicMaterial({
    color: 0xff3dac,
    toneMapped: false,
  });

  // Curated skyline silhouette towers: [x, width, height, depth, z, accentCyan]
  const towerSpecs: Array<[number, number, number, number, number, boolean]> = [
    [-640, 110, 480, 70, -250, true],
    [-535, 86, 560, 66, -280, false],
    [-440, 74, 390, 58, -245, true],
    [-355, 62, 280, 52, -310, false],
    [-250, 56, 210, 48, -350, true],
    [255, 58, 220, 48, -350, false],
    [358, 68, 300, 54, -305, true],
    [450, 82, 430, 62, -250, false],
    [548, 92, 570, 68, -280, true],
    [655, 112, 460, 72, -245, false],
  ];

  const windowPositions: Array<{ x: number; y: number; z: number; sx: number; sy: number; cyan: boolean }> = [];
  const spireTips: THREE.Mesh[] = [];
  const baseFloorY = -580;

  for (const [tx, tw, th0, td, tz, isCyan] of towerSpecs) {
    const th = th0 + 135;
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), towerMat);
    bldg.position.set(tx, baseFloorY + th * 0.5, tz);
    group.add(bldg);

    // Stepped penthouse crown + neon edge strip
    const crownH = 26 + rand() * 24;
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(tw * 0.66, crownH, td * 0.68),
      towerMat
    );
    crown.position.set(tx, baseFloorY + th + crownH * 0.5, tz);
    group.add(crown);

    const trimStrip = new THREE.Mesh(
      new THREE.BoxGeometry(tw + 2, 4, 4),
      isCyan ? trimCyanMat : trimPinkMat
    );
    trimStrip.position.set(tx, baseFloorY + th - 6, tz + td * 0.5 + 1);
    group.add(trimStrip);

    // Rooftop antenna spire on taller towers
    if (th > 350) {
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 4, 72, 6),
        towerMat
      );
      spire.position.set(tx, baseFloorY + th + crownH + 36, tz);
      group.add(spire);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(5.5, 8, 8),
        isCyan ? trimCyanMat : trimPinkMat
      );
      beacon.position.set(tx, baseFloorY + th + crownH + 74, tz);
      spireTips.push(beacon);
      group.add(beacon);
    }

    // Collect instanced glowing windows
    const cols = Math.max(2, Math.floor(tw / 22));
    const rows = Math.max(4, Math.floor(th / 30));
    for (let r = 1; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rand() < 0.42) continue;
        const wx = tx - tw * 0.36 + (cols > 1 ? (c / (cols - 1)) * tw * 0.72 : 0);
        const wy = baseFloorY + 24 + r * 28;
        windowPositions.push({
          x: wx,
          y: wy,
          z: tz + td * 0.5 + 1.5,
          sx: 10,
          sy: 6,
          cyan: (r + c) % 3 === 0 ? !isCyan : isCyan,
        });
      }
    }
  }

  // Instanced glowing skyscraper windows (2 draw calls total: cyan + magenta)
  const winGeo = new THREE.PlaneGeometry(1, 1);
  const cyanWins = windowPositions.filter((w) => w.cyan);
  const pinkWins = windowPositions.filter((w) => !w.cyan);
  const dummy = new THREE.Object3D();

  const cyanWinInst = new THREE.InstancedMesh(winGeo, trimCyanMat, Math.max(1, cyanWins.length));
  cyanWins.forEach((w, i) => {
    dummy.position.set(w.x, w.y, w.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(w.sx, w.sy, 1);
    dummy.updateMatrix();
    cyanWinInst.setMatrixAt(i, dummy.matrix);
  });
  cyanWinInst.instanceMatrix.needsUpdate = true;

  const pinkWinInst = new THREE.InstancedMesh(winGeo, trimPinkMat, Math.max(1, pinkWins.length));
  pinkWins.forEach((w, i) => {
    dummy.position.set(w.x, w.y, w.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(w.sx, w.sy, 1);
    dummy.updateMatrix();
    pinkWinInst.setMatrixAt(i, dummy.matrix);
  });
  pinkWinInst.instanceMatrix.needsUpdate = true;
  group.add(cyanWinInst, pinkWinInst);

  // Floating holographic advertisements flanking left & right skyline
  const holoGeo = new THREE.PlaneGeometry(165, 220);
  const holoLeft = new THREE.Mesh(holoGeo, holoMatL);
  holoLeft.position.set(-485, 118, -165);
  holoLeft.rotation.y = 0.24;

  const holoRight = new THREE.Mesh(holoGeo, holoMatR);
  holoRight.position.set(492, 105, -168);
  holoRight.rotation.y = -0.24;
  group.add(holoLeft, holoRight);

  // Two sweeping glowing electronic light-tracks matching the slipstream physics bands!
  const trackCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-760, 82, -160),
    new THREE.Vector3(-280, 96, -185),
    new THREE.Vector3(280, 88, -185),
    new THREE.Vector3(760, 74, -160),
  ]);
  const trackCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-760, -118, -150),
    new THREE.Vector3(-260, -104, -172),
    new THREE.Vector3(260, -114, -172),
    new THREE.Vector3(760, -124, -150),
  ]);
  const trackMat1 = new THREE.MeshBasicMaterial({
    color: 0x2df2ff,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const trackMat2 = new THREE.MeshBasicMaterial({
    color: 0xff3dac,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  trackMat1.userData.__keepTransparent = true;
  trackMat2.userData.__keepTransparent = true;

  const trackMesh1 = new THREE.Mesh(new THREE.TubeGeometry(trackCurve1, 40, 3.2, 6, false), trackMat1);
  const trackMesh2 = new THREE.Mesh(new THREE.TubeGeometry(trackCurve2, 40, 3.2, 6, false), trackMat2);
  group.add(trackMesh1, trackMesh2);

  // Instanced racing light-packets traveling along the glowing tracks
  const packetCount = quality === "high" ? 28 : 14;
  const packetGeo = new THREE.BoxGeometry(36, 4.5, 4.5);
  const packetMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  packetMat.userData.__keepTransparent = true;
  const packetInst = new THREE.InstancedMesh(packetGeo, packetMat, packetCount);
  const packetSeeds = Array.from({ length: packetCount }, (_, i) => ({
    t: i / packetCount,
    speed: 0.14 + (i % 5) * 0.025,
    lane: i % 2,
    dir: i % 2 === 0 ? 1 : -1,
  }));
  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const cCyan = new THREE.Color(0x38f6ff);
  const cPink = new THREE.Color(0xff4ac0);
  for (let i = 0; i < packetCount; i++) {
    packetInst.setColorAt(i, packetSeeds[i].lane === 0 ? cCyan : cPink);
  }
  if (packetInst.instanceColor) packetInst.instanceColor.needsUpdate = true;
  group.add(packetInst);

  const setOpacity = makeOpacityController(group, shaderMats);
  let surgeBoost = 0;
  let lastHitSerial = 0;

  return {
    id: "neon_afterglow",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy, reactive) {
      const energy = Math.max(audioEnergy, reactive?.energy ?? 0);
      if (reactive && reactive.hitSerial !== lastHitSerial) {
        lastHitSerial = reactive.hitSerial;
        surgeBoost = Math.min(1.6, surgeBoost + 0.75);
      }
      surgeBoost *= Math.exp(-dt * 3.4);

      backdropMaterial.uniforms.uTime.value = clock;
      backdropMaterial.uniforms.uPulse.value = energy;
      holoMatL.uniforms.uTime.value = clock;
      holoMatL.uniforms.uPulse.value = energy + surgeBoost * 0.4;
      holoMatR.uniforms.uTime.value = clock * 1.1 + 1.4;
      holoMatR.uniforms.uPulse.value = energy + surgeBoost * 0.4;

      group.position.set(fx, fyThree, 0);

      // Gently float holograms
      holoLeft.position.y = 118 + Math.sin(clock * 1.2) * 8;
      holoRight.position.y = 105 + Math.cos(clock * 1.15) * 8;

      // Pulse track glow and accelerate packets on collision
      trackMat1.opacity = 0.36 + energy * 0.42;
      trackMat2.opacity = 0.36 + energy * 0.42;

      for (let i = 0; i < packetCount; i++) {
        const s = packetSeeds[i];
        const vel = s.speed * (1 + surgeBoost * 1.45 + energy * 0.55);
        s.t = (s.t + s.dir * vel * dt + 1) % 1;
        const curve = s.lane === 0 ? trackCurve1 : trackCurve2;
        curve.getPointAt(s.t, tmpPos);
        curve.getTangentAt(s.t, tmpTan);
        dummy.position.copy(tmpPos);
        dummy.rotation.set(0, 0, Math.atan2(tmpTan.y, tmpTan.x));
        dummy.scale.set(1 + surgeBoost * 0.65, 1 + energy * 0.35, 1);
        dummy.updateMatrix();
        packetInst.setMatrixAt(i, dummy.matrix);
      }
      packetInst.instanceMatrix.needsUpdate = true;

      spireTips.forEach((b, idx) => {
        const s = 0.85 + 0.35 * Math.sin(clock * 3.2 + idx * 1.3) + energy * 0.45;
        b.scale.setScalar(s);
      });
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  18. CLOCKWORK GARDEN — Giant Gears, Astrolabe Clock & Steam       */
/* ================================================================== */

function createClockworkGarden(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createClockworkBackdropShader();
  const shaderMats = [backdropMaterial];
  const rand = makeSeededRandom(1808);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99649,
    roughness: 0.34,
    metalness: 0.78,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xa8643e,
    roughness: 0.4,
    metalness: 0.74,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x694d32,
    roughness: 0.5,
    metalness: 0.68,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c2420,
    roughness: 0.62,
    metalness: 0.65,
  });
  const warmGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffd082,
    transparent: true,
    opacity: 0.86,
    toneMapped: false,
  });
  warmGlowMat.userData.__keepTransparent = true;

  // Grand Mechanical Astrolabe Clock centered deep behind stage
  const dialTex = makeClockDialTexture();
  const dialMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    roughness: 0.55,
    metalness: 0.35,
  });
  const clockGroup = new THREE.Group();
  clockGroup.position.set(0, 30, -340);

  const dialBack = new THREE.Mesh(new THREE.CylinderGeometry(245, 245, 14, 48), bronzeMat);
  dialBack.rotation.x = Math.PI * 0.5;
  const dialFace = new THREE.Mesh(new THREE.CircleGeometry(243, 48), dialMat);
  dialFace.position.z = 7.5;
  clockGroup.add(dialBack, dialFace);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(252, 16, 12, 48), brassMat);
  clockGroup.add(bezel);

  // Sweeping clock hands
  const hourHand = new THREE.Group();
  const hourBlade = new THREE.Mesh(new THREE.BoxGeometry(12, 130, 6), brassMat);
  hourBlade.position.y = 52;
  hourHand.add(hourBlade);
  hourHand.position.z = 14;

  const minHand = new THREE.Group();
  const minBlade = new THREE.Mesh(new THREE.BoxGeometry(7, 190, 6), copperMat);
  minBlade.position.y = 82;
  minHand.add(minBlade);
  minHand.position.z = 18;

  const centerCap = new THREE.Mesh(new THREE.CylinderGeometry(18, 22, 18, 16), brassMat);
  centerCap.rotation.x = Math.PI * 0.5;
  centerCap.position.z = 18;

  // Swinging brass pendulum suspended below the astrolabe
  const pendulumPivot = new THREE.Group();
  pendulumPivot.position.set(0, -180, -305);
  const pendRod = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 290, 8), brassMat);
  pendRod.position.y = -145;
  const pendBob = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 16, 28), brassMat);
  pendBob.rotation.x = Math.PI * 0.5;
  pendBob.position.y = -290;
  const pendCore = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 20, 18), warmGlowMat);
  pendCore.rotation.x = Math.PI * 0.5;
  pendCore.position.y = -290;
  pendulumPivot.add(pendRod, pendBob, pendCore);

  clockGroup.add(hourHand, minHand, centerCap);
  group.add(clockGroup, pendulumPivot);

  // Interlocking Giant Extruded Gears framing left & right workshops
  interface GearNode {
    mesh: THREE.Mesh;
    speedRatio: number;
    baseAngle: number;
  }
  const gears: GearNode[] = [];
  const gearSpecs: Array<[number, number, number, number, number, number, THREE.Material]> = [
    [-535, 135, -210, 148, 16, 0.24, brassMat],
    [-385, -30, -226, 112, 12, -0.32, copperMat],
    [-565, -215, -195, 134, 15, 0.26, bronzeMat],
    [540, 145, -215, 152, 16, -0.24, brassMat],
    [392, -25, -230, 108, 12, 0.34, copperMat],
    [570, -210, -195, 132, 14, -0.28, bronzeMat],
    [0, -365, -265, 126, 14, 0.22, bronzeMat],
  ];

  for (const [gx, gy, gz, radius, teeth, speedRatio, mat] of gearSpecs) {
    const geo = buildExtrudedGearGeometry(radius, teeth, 18);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(gx, gy, gz);
    const baseAngle = rand() * Math.PI * 2;
    mesh.rotation.z = baseAngle;
    group.add(mesh);
    gears.push({ mesh, speedRatio, baseAngle });
  }

  // Brass steam pipes & botanical copper vines along outer frame
  const pipeL = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 780, 10), ironMat);
  pipeL.position.set(-645, -20, -175);
  const pipeR = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 780, 10), ironMat);
  pipeR.position.set(645, -20, -175);
  const flangeGeo = new THREE.CylinderGeometry(22, 22, 12, 12);
  for (const fy of [-220, 0, 220]) {
    const flL = new THREE.Mesh(flangeGeo, brassMat);
    flL.position.set(-645, fy, -175);
    const flR = new THREE.Mesh(flangeGeo, brassMat);
    flR.position.set(645, fy, -175);
    group.add(flL, flR);
  }
  group.add(pipeL, pipeR);

  // Instanced warm rising steam puffs venting from pipes on collisions
  const steamCount = quality === "high" ? 36 : 18;
  const steamGeo = new THREE.IcosahedronGeometry(14, 1);
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xf4dec0,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  steamMat.userData.__keepTransparent = true;
  const steamInst = new THREE.InstancedMesh(steamGeo, steamMat, steamCount);
  const steamSeeds = Array.from({ length: steamCount }, (_, i) => ({
    x: (i % 2 === 0 ? -1 : 1) * (500 + rand() * 155),
    y: -360 + rand() * 700,
    z: -165 - rand() * 80,
    speed: 32 + rand() * 34,
    phase: rand() * Math.PI * 2,
    baseScale: 0.7 + rand() * 1.15,
  }));
  const dummy = new THREE.Object3D();
  group.add(steamInst);

  const setOpacity = makeOpacityController(group, shaderMats);
  let gearAngleAccum = 0;
  let ratchetBoost = 0;
  let lastHitSerial = 0;

  return {
    id: "clockwork_garden",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy, reactive) {
      const energy = Math.max(audioEnergy, reactive?.energy ?? 0);
      if (reactive && reactive.hitSerial !== lastHitSerial) {
        lastHitSerial = reactive.hitSerial;
        ratchetBoost = Math.min(2.2, ratchetBoost + 1.15);
      }
      ratchetBoost *= Math.exp(-dt * 4.2);

      backdropMaterial.uniforms.uTime.value = clock;
      backdropMaterial.uniforms.uPulse.value = energy;
      group.position.set(fx, fyThree, 0);

      // Interlocking mechanical gear torque + collision ratchet
      gearAngleAccum += dt * (0.45 + ratchetBoost * 2.1);
      for (const g of gears) {
        g.mesh.rotation.z = g.baseAngle + gearAngleAccum * g.speedRatio;
      }

      // Astrolabe hands & swinging pendulum
      minHand.rotation.z = -clock * 0.28 - gearAngleAccum * 0.12;
      hourHand.rotation.z = -clock * 0.045;
      pendulumPivot.rotation.z = Math.sin(clock * 1.65) * (0.28 + energy * 0.08);
      pendCore.scale.setScalar(0.95 + energy * 0.35);

      // Steam vents accelerate on impact
      const steamSpeedBoost = 1 + ratchetBoost * 1.35;
      for (let i = 0; i < steamCount; i++) {
        const s = steamSeeds[i];
        s.y += s.speed * steamSpeedBoost * dt;
        if (s.y > 390) s.y = -380;
        const lifeT = (s.y + 380) / 770;
        const puffScale = s.baseScale * (0.65 + lifeT * 1.15) * (1 + energy * 0.25);
        dummy.position.set(
          s.x + Math.sin(clock * 0.8 + s.phase) * (18 + lifeT * 26),
          s.y,
          s.z
        );
        dummy.rotation.set(clock * 0.2, s.phase, 0);
        dummy.scale.setScalar(puffScale);
        dummy.updateMatrix();
        steamInst.setMatrixAt(i, dummy.matrix);
      }
      steamInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  19. FLOATING KYOTO — Sky Temples, Mirror Pond, Lanterns & Sakura  */
/* ================================================================== */

function createFloatingKyoto(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("floating_kyoto");
  const waterMat = createKyotoWaterShader();
  waterMat.userData.__keepTransparent = true;
  const shaderMats = [backdropMaterial, waterMat];
  const rand = makeSeededRandom(1909);

  // Expansive serene twilight mirror pond covering the entire lower vista cleanly
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(5200, 1800), waterMat);
  pond.position.set(120, -640, -200);
  pond.rotation.x = -0.78;
  group.add(pond);

  // Soft distant misty mountain silhouettes forming a continuous horizon range
  const mtnGeo = new THREE.SphereGeometry(560, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.48);
  mtnGeo.scale(2.4, 0.36, 0.16);
  const mtnMat = new THREE.MeshBasicMaterial({
    color: 0x3b3556,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  mtnMat.userData.__keepTransparent = true;
  const mtnL = new THREE.Mesh(mtnGeo, mtnMat);
  mtnL.position.set(-880, -490, -520);
  const mtnC = new THREE.Mesh(mtnGeo, mtnMat);
  mtnC.position.set(140, -510, -560);
  const mtnR = new THREE.Mesh(mtnGeo, mtnMat);
  mtnR.position.set(1120, -485, -530);
  group.add(mtnL, mtnC, mtnR);

  // Materials for floating temple islands
  const cliffMat = new THREE.MeshStandardMaterial({
    color: 0x3a3748,
    roughness: 0.9,
    metalness: 0.06,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x456b5e,
    roughness: 0.84,
    metalness: 0.04,
  });
  const vermilionMat = new THREE.MeshStandardMaterial({
    color: 0xc8433a,
    roughness: 0.56,
    metalness: 0.12,
  });
  const roofSlateMat = new THREE.MeshStandardMaterial({
    color: 0x26293a,
    roughness: 0.52,
    metalness: 0.24,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6be68,
    roughness: 0.34,
    metalness: 0.78,
  });
  const lanternGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffce82,
    transparent: true,
    opacity: 0.94,
    toneMapped: false,
  });
  lanternGlowMat.userData.__keepTransparent = true;
  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xf6a9c4,
    roughness: 0.72,
    metalness: 0.02,
  });

  // Composite Floating Pagoda Temple Island builder
  const buildFloatingIsland = (
    ix: number,
    iy: number,
    iz: number,
    scale: number,
    tiers: number
  ) => {
    const island = new THREE.Group();

    // Sculpted floating cliff underside (inverted tapered rock + moss terrace cap)
    const rock = new THREE.Mesh(new THREE.ConeGeometry(92, 138, 7), cliffMat);
    rock.rotation.x = Math.PI;
    rock.position.y = -68;
    const subRock = new THREE.Mesh(new THREE.ConeGeometry(44, 88, 6), cliffMat);
    subRock.rotation.x = Math.PI;
    subRock.position.set(42, -72, -16);
    const terrace = new THREE.Mesh(new THREE.CylinderGeometry(96, 86, 18, 8), mossMat);
    terrace.position.y = 4;
    island.add(rock, subRock, terrace);

    // Multi-tiered Kyoto pagoda temple
    let curY = 14;
    for (let t = 0; t < tiers; t++) {
      const shrink = 1 - t * 0.22;
      const wallW = 54 * shrink;
      const wallH = 28 * shrink;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(wallW, wallH, wallW * 0.9),
        vermilionMat
      );
      wall.position.y = curY + wallH * 0.5;
      // Glowing shoji window band
      const shoji = new THREE.Mesh(
        new THREE.BoxGeometry(wallW * 0.62, wallH * 0.45, wallW * 0.92),
        lanternGlowMat
      );
      shoji.position.y = curY + wallH * 0.5;
      // Sweeping upturned pyramid eaves
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(wallW * 1.05, 18 * shrink, 4),
        roofSlateMat
      );
      roof.rotation.y = Math.PI * 0.25;
      roof.position.y = curY + wallH + 8 * shrink;
      island.add(wall, shoji, roof);
      curY += wallH + 14 * shrink;
    }

    // Golden sōrin spire finial
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 3.5, 36, 8), goldMat);
    finial.position.y = curY + 16;
    island.add(finial);

    // Compact sakura tree canopy on side of terrace
    const treeTrunk = new THREE.Mesh(new THREE.CylinderGeometry(4, 6.5, 34, 6), cliffMat);
    treeTrunk.position.set(-56, 22, 12);
    treeTrunk.rotation.z = 0.28;
    const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(26, 1), blossomMat);
    canopy1.position.set(-64, 44, 14);
    const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(19, 1), blossomMat);
    canopy2.position.set(-46, 52, 10);
    island.add(treeTrunk, canopy1, canopy2);

    island.position.set(ix, iy, iz);
    island.scale.setScalar(scale);
    return island;
  };

  const islandLeft = buildFloatingIsland(-490, 95, -225, 1.42, 3);
  const islandRight = buildFloatingIsland(510, 145, -255, 1.24, 2);
  group.add(islandLeft, islandRight);

  // Vermilion Torii Gate resting gracefully along distant right shoreline
  const torii = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(6.5, 8, 120, 8);
  const pL = new THREE.Mesh(pillarGeo, vermilionMat);
  pL.position.set(-46, 0, 0);
  const pR = new THREE.Mesh(pillarGeo, vermilionMat);
  pR.position.set(46, 0, 0);
  const topLint = new THREE.Mesh(new THREE.BoxGeometry(142, 12, 14), roofSlateMat);
  topLint.position.set(0, 60, 0);
  const subLint = new THREE.Mesh(new THREE.BoxGeometry(116, 9, 10), vermilionMat);
  subLint.position.set(0, 42, 0);
  torii.add(pL, pR, topLint, subLint);
  torii.position.set(430, -305, -210);
  torii.rotation.y = -0.22;
  group.add(torii);

  // Swaying hanging Japanese Chōchin paper lanterns flanking upper frame
  const lanterns: Array<{ pivot: THREE.Group; phase: number }> = [];
  const lanternSpecs: Array<[number, number, number, number]> = [
    [-555, 295, -140, 1.05],
    [-415, 340, -175, 0.86],
    [435, 335, -170, 0.88],
    [560, 290, -145, 1.04],
  ];
  for (const [lx, ly, lz, sc] of lanternSpecs) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, ly, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 56, 6), roofSlateMat);
    cord.position.y = -28;
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 6, 12), roofSlateMat);
    capTop.position.y = -58;
    const body = new THREE.Mesh(new THREE.SphereGeometry(20, 12, 10), lanternGlowMat);
    body.scale.set(0.92, 1.22, 0.92);
    body.position.y = -82;
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 6, 12), roofSlateMat);
    capBot.position.y = -106;
    pivot.add(cord, capTop, body, capBot);
    pivot.scale.setScalar(sc);
    group.add(pivot);
    lanterns.push({ pivot, phase: rand() * Math.PI * 2 });
  }

  // Instanced drifting cherry blossom petals lifted by Zen updraft gusts on note hits
  const petalCount = quality === "high" ? 72 : 34;
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, -6);
  petalShape.quadraticCurveTo(6, 0, 0, 7);
  petalShape.quadraticCurveTo(-6, 0, 0, -6);
  const petalGeo = new THREE.ShapeGeometry(petalShape, 5);
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xffb8d2,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  petalMat.userData.__keepTransparent = true;
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const petalSeeds = Array.from({ length: petalCount }, () => ({
    x: (rand() - 0.5) * 1450,
    y: (rand() - 0.5) * 840,
    z: -105 - rand() * 210,
    vx: 16 + rand() * 22,
    vy: -14 - rand() * 16,
    phase: rand() * Math.PI * 2,
    scale: 0.8 + rand() * 0.95,
  }));
  const dummy = new THREE.Object3D();
  group.add(petalInst);

  const setOpacity = makeOpacityController(group, shaderMats);
  let lastHitSerial = 0;
  let rippleAge = 10;
  let updraftGust = 0;

  return {
    id: "floating_kyoto",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy, reactive) {
      const energy = Math.max(audioEnergy, reactive?.energy ?? 0);
      if (reactive && reactive.hitSerial !== lastHitSerial) {
        lastHitSerial = reactive.hitSerial;
        // Spawn concentric mirror pond ripple aligned to collision X
        waterMat.uniforms.uRippleX.value = Math.max(0.08, Math.min(0.92, reactive.lastHitX / 1000));
        rippleAge = 0;
        updraftGust = Math.min(1.5, updraftGust + 0.85);
      }
      rippleAge = Math.min(10, rippleAge + dt);
      updraftGust *= Math.exp(-dt * 2.2);

      backdropMaterial.uniforms.uTime.value = clock;
      waterMat.uniforms.uTime.value = clock;
      waterMat.uniforms.uPulse.value = energy;
      waterMat.uniforms.uRippleAge.value = rippleAge;

      group.position.set(fx, fyThree, 0);

      // Floating temple islands gently levitate
      islandLeft.position.y = 110 + Math.sin(clock * 0.65) * 14;
      islandRight.position.y = 155 + Math.cos(clock * 0.58 + 1.2) * 12;

      // Sway lanterns in zen breeze
      for (const l of lanterns) {
        l.pivot.rotation.z = Math.sin(clock * 1.15 + l.phase) * (0.09 + updraftGust * 0.08);
      }

      // Sakura petals drift and swirl upward on note-triggered Zen gusts
      for (let i = 0; i < petalCount; i++) {
        const p = petalSeeds[i];
        p.x += (p.vx + Math.sin(clock * 0.9 + p.phase) * 18) * dt;
        p.y += (p.vy + updraftGust * 78) * dt;
        if (p.x > 760) p.x = -760;
        if (p.y < -440) p.y = 430;
        if (p.y > 440) p.y = -420;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(
          clock * 1.1 + p.phase,
          clock * 1.4 + p.phase,
          Math.sin(clock + p.phase) * 0.8
        );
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
/*  20. KALEIDOSCOPE — Rotating Symmetry Rings & Prismatic Crystals   */
/* ================================================================== */

function createKaleidoscope(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createKaleidoscopeBackdropShader();
  const shaderMats = [backdropMaterial];

  // Outer & mid counter-rotating symmetry rings of faceted refractive prisms
  const ringMatOuter = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.72,
    emissive: new THREE.Color(0x2d1d55),
    emissiveIntensity: 0.55,
  });
  const ringMatInner = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.65,
    emissive: new THREE.Color(0x164a5c),
    emissiveIntensity: 0.55,
  });

  const outerGroup = new THREE.Group();
  outerGroup.position.set(0, 0, -260);
  const midGroup = new THREE.Group();
  midGroup.position.set(0, 0, -210);
  const frameGroup = new THREE.Group();
  frameGroup.position.set(0, 0, -305);

  const outerCount = quality === "high" ? 16 : 12;
  const outerGeo = new THREE.OctahedronGeometry(34, 0);
  const outerInst = new THREE.InstancedMesh(outerGeo, ringMatOuter, outerCount);

  const midCount = quality === "high" ? 12 : 8;
  const midGeo = new THREE.TetrahedronGeometry(26, 0);
  const midInst = new THREE.InstancedMesh(midGeo, ringMatInner, midCount);

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 465, Math.sin(a) * 355, 0);
    dummy.rotation.set(a, a * 0.5, a);
    dummy.scale.set(1.15, 0.75, 0.85);
    dummy.updateMatrix();
    outerInst.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL((i / outerCount) % 1, 0.82, 0.62);
    outerInst.setColorAt(i, colorTmp);
  }
  outerInst.instanceMatrix.needsUpdate = true;
  if (outerInst.instanceColor) outerInst.instanceColor.needsUpdate = true;
  outerGroup.add(outerInst);

  for (let i = 0; i < midCount; i++) {
    const a = (i / midCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 340, Math.sin(a) * 265, 0);
    dummy.rotation.set(-a, a, 0);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    midInst.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(((i / midCount) + 0.5) % 1, 0.86, 0.64);
    midInst.setColorAt(i, colorTmp);
  }
  midInst.instanceMatrix.needsUpdate = true;
  if (midInst.instanceColor) midInst.instanceColor.needsUpdate = true;
  midGroup.add(midInst);

  // Thin luminous geometric mandala wireframe rings framing the background
  const wireMat1 = new THREE.MeshBasicMaterial({
    color: 0x4ef6ee,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wireMat2 = new THREE.MeshBasicMaterial({
    color: 0xf466ff,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  wireMat1.userData.__keepTransparent = true;
  wireMat2.userData.__keepTransparent = true;

  const hexRing1 = new THREE.Mesh(new THREE.TorusGeometry(390, 2.6, 6, 6), wireMat1);
  const hexRing2 = new THREE.Mesh(new THREE.TorusGeometry(455, 2.2, 6, 8), wireMat2);
  hexRing2.rotation.z = Math.PI / 8;
  frameGroup.add(hexRing1, hexRing2);

  group.add(frameGroup, outerGroup, midGroup);

  const setOpacity = makeOpacityController(group, shaderMats);
  let spinAccum = 0;
  let spinKick = 0;
  let hueAccum = 0;
  let lastHitSerial = 0;

  return {
    id: "kaleidoscope",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy, reactive) {
      const energy = Math.max(audioEnergy, reactive?.energy ?? 0);
      if (reactive && reactive.hitSerial !== lastHitSerial) {
        lastHitSerial = reactive.hitSerial;
        spinKick = Math.min(2.2, spinKick + 0.85 + reactive.lastPitch01 * 0.6);
        hueAccum += 0.25 + reactive.lastPitch01 * 0.45;
      }
      spinKick *= Math.exp(-dt * 2.8);
      spinAccum += dt * (0.16 + spinKick * 0.65);

      backdropMaterial.uniforms.uTime.value = clock;
      backdropMaterial.uniforms.uEnergy.value = energy;
      backdropMaterial.uniforms.uHueShift.value = hueAccum + clock * 0.12;
      backdropMaterial.uniforms.uSpin.value = spinAccum * 0.65;

      group.position.set(fx, fyThree, 0);

      outerGroup.rotation.z = spinAccum * 0.55;
      midGroup.rotation.z = -spinAccum * 0.88;
      frameGroup.rotation.z = spinAccum * 0.32;

      const breathe = 1 + energy * 0.08 + Math.sin(clock * 1.4) * 0.025;
      outerGroup.scale.setScalar(breathe);
      midGroup.scale.setScalar(1 + energy * 0.12);
      wireMat1.opacity = 0.28 + energy * 0.42;
      wireMat2.opacity = 0.26 + energy * 0.4;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  21. LAST ORBIT — Derelict Space Station, Ringed Planet & Debris   */
/* ================================================================== */

function createLastOrbit(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createLastOrbitBackdropShader();
  const planetMat = createPlanetAtmosphereShader();
  const shaderMats = [backdropMaterial, planetMat];
  const rand = makeSeededRandom(2111);

  // Distant ringed gas giant poised gracefully inside upper-right vista (zero top clip)
  const planetGroup = new THREE.Group();
  planetGroup.position.set(235, 42, -430);

  const planetSphere = new THREE.Mesh(
    new THREE.SphereGeometry(162, quality === "high" ? 36 : 24, quality === "high" ? 24 : 16),
    planetMat
  );
  const planetRingMat = new THREE.MeshBasicMaterial({
    color: 0x9cd8f5,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  planetRingMat.userData.__keepTransparent = true;
  const planetRing = new THREE.Mesh(new THREE.RingGeometry(205, 295, 56), planetRingMat);
  planetRing.rotation.x = 1.06;
  planetRing.rotation.y = -0.22;
  planetGroup.add(planetSphere, planetRing);
  group.add(planetGroup);

  // Instanced crisp deep-space starfield
  const starCount = quality === "high" ? 120 : 60;
  const starGeo = new THREE.OctahedronGeometry(2.2, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xdff2ff, toneMapped: false });
  const starInst = new THREE.InstancedMesh(starGeo, starMat, starCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < starCount; i++) {
    dummy.position.set(
      (rand() - 0.5) * 1850,
      (rand() - 0.5) * 1100,
      -460 - rand() * 80
    );
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.55 + rand() * 1.15);
    dummy.updateMatrix();
    starInst.setMatrixAt(i, dummy.matrix);
  }
  starInst.instanceMatrix.needsUpdate = true;
  group.add(starInst);

  // Abandoned Space Station Hull Trusses & Solar Wings framing left & lower-right
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x5c6d82,
    roughness: 0.48,
    metalness: 0.68,
  });
  const darkHullMat = new THREE.MeshStandardMaterial({
    color: 0x263140,
    roughness: 0.62,
    metalness: 0.6,
  });
  const solarTex = makeSolarArrayTexture();
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarTex,
    roughness: 0.28,
    metalness: 0.72,
  });
  const amberBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xffa63d,
    toneMapped: false,
  });
  const cyanPortMat = new THREE.MeshBasicMaterial({
    color: 0x54d8ff,
    toneMapped: false,
  });

  // Left derelict command ring + docking module + broken solar wing
  const stationLeft = new THREE.Group();
  stationLeft.position.set(-510, -25, -185);
  stationLeft.rotation.z = -0.14;

  const habCore = new THREE.Mesh(new THREE.CylinderGeometry(42, 46, 250, 14), hullMat);
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(66, 9, 10, 24), darkHullMat);
  dockRing.rotation.x = Math.PI * 0.5;
  dockRing.position.y = 40;
  const dockRing2 = new THREE.Mesh(new THREE.TorusGeometry(58, 7, 10, 24), darkHullMat);
  dockRing2.rotation.x = Math.PI * 0.5;
  dockRing2.position.y = -48;

  // Viewport porthole glow strip
  const portWindow = new THREE.Mesh(new THREE.BoxGeometry(18, 6, 48), cyanPortMat);
  portWindow.position.set(36, 12, 10);

  // Angled solar array wing extending outward
  const solarStrut = new THREE.Mesh(new THREE.BoxGeometry(195, 6, 6), darkHullMat);
  solarStrut.position.set(85, 86, -10);
  const solarWing = new THREE.Mesh(new THREE.BoxGeometry(165, 62, 3), solarMat);
  solarWing.position.set(110, 86, -10);
  solarWing.rotation.x = 0.35;

  const beaconL = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 8), amberBeaconMat);
  beaconL.position.set(0, 132, 16);
  stationLeft.add(habCore, dockRing, dockRing2, portWindow, solarStrut, solarWing, beaconL);
  group.add(stationLeft);

  // Right lower derelict truss + dish antenna
  const stationRight = new THREE.Group();
  stationRight.position.set(535, -240, -175);
  stationRight.rotation.z = 0.22;

  const trussBeam = new THREE.Mesh(new THREE.BoxGeometry(240, 26, 26), darkHullMat);
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(46, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42),
    hullMat
  );
  dish.rotation.x = Math.PI * 0.65;
  dish.position.set(-40, 32, 10);
  const beaconR = new THREE.Mesh(new THREE.SphereGeometry(6.5, 10, 8), amberBeaconMat);
  beaconR.position.set(-96, 22, 18);
  stationRight.add(trussBeam, dish, beaconR);
  group.add(stationRight);

  // Instanced zero-G floating hull debris nudged by musical impacts
  const debrisCount = quality === "high" ? 36 : 18;
  const debrisGeo = new THREE.DodecahedronGeometry(10, 0);
  const debrisInst = new THREE.InstancedMesh(debrisGeo, hullMat, debrisCount);
  const debrisSeeds = Array.from({ length: debrisCount }, (_, i) => {
    // Keep debris framing the outer perimeter rather than crowding center stage
    const side = i % 2 === 0 ? -1 : 1;
    return {
      x: side * (260 + rand() * 390),
      y: (rand() - 0.5) * 680,
      z: -120 - rand() * 190,
      rx: rand() * Math.PI,
      ry: rand() * Math.PI,
      vrx: (rand() - 0.5) * 0.45,
      vry: (rand() - 0.5) * 0.55,
      phase: rand() * Math.PI * 2,
      sx: 0.7 + rand() * 1.4,
      sy: 0.35 + rand() * 0.9,
      sz: 0.5 + rand() * 0.9,
    };
  });
  group.add(debrisInst);

  const setOpacity = makeOpacityController(group, shaderMats);
  let shockImpulse = 0;
  let lastHitSerial = 0;

  return {
    id: "last_orbit",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy, reactive) {
      const energy = Math.max(audioEnergy, reactive?.energy ?? 0);
      if (reactive && reactive.hitSerial !== lastHitSerial) {
        lastHitSerial = reactive.hitSerial;
        shockImpulse = Math.min(1.6, shockImpulse + 0.8);
      }
      shockImpulse *= Math.exp(-dt * 2.1);

      backdropMaterial.uniforms.uTime.value = clock;
      backdropMaterial.uniforms.uPulse.value = energy;
      planetMat.uniforms.uTime.value = clock;
      planetMat.uniforms.uPulse.value = energy;

      group.position.set(fx, fyThree, 0);

      // Slow majestic orbital drift
      planetGroup.rotation.y = clock * 0.025;
      stationLeft.position.y = -25 + Math.sin(clock * 0.42) * 12;
      stationRight.position.y = -240 + Math.cos(clock * 0.38) * 10;

      // Emergency beacons blink & sweep brighter on collisions
      const blinkL = 0.55 + 0.45 * Math.sin(clock * 3.8) + shockImpulse * 0.65;
      const blinkR = 0.55 + 0.45 * Math.sin(clock * 3.8 + Math.PI) + shockImpulse * 0.65;
      beaconL.scale.setScalar(0.85 + blinkL * 0.55);
      beaconR.scale.setScalar(0.85 + blinkR * 0.55);

      // Tumbling zero-G hull debris
      for (let i = 0; i < debrisCount; i++) {
        const d = debrisSeeds[i];
        d.rx += d.vrx * (1 + shockImpulse * 1.6) * dt;
        d.ry += d.vry * (1 + shockImpulse * 1.6) * dt;
        dummy.position.set(
          d.x + Math.cos(clock * 0.35 + d.phase) * 16,
          d.y + Math.sin(clock * 0.4 + d.phase) * 18 + shockImpulse * 10,
          d.z
        );
        dummy.rotation.set(d.rx, d.ry, 0);
        dummy.scale.set(d.sx, d.sy, d.sz);
        dummy.updateMatrix();
        debrisInst.setMatrixAt(i, dummy.matrix);
      }
      debrisInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      disposeObjectDeep(group);
      backdropMaterial.dispose();
    },
  };
}

/* ================================================================== */
/*  22. CANDY DIMENSION — Toy Arches, Lollipops & Squashy Gumdrops    */
/* ================================================================== */

function createCandyDimension(quality: GraphicsQuality): WorldDiorama3D {
  const group = new THREE.Group();
  const backdropMaterial = createBackdropMaterial("candy_dimension");
  const shaderMats = [backdropMaterial];
  const rand = makeSeededRandom(2212);

  // Carefully balanced pastel-rich confection palette (never neon-blinding)
  const stripeTex = makeCandyStripeTexture("#FF78A8", "#FFF7FA", "#7FE5D6");
  const caneMat = new THREE.MeshStandardMaterial({
    map: stripeTex,
    roughness: 0.24,
    metalness: 0.04,
  });
  const popTexA = makePeppermintTexture("#FF6EA4", "#FFF8FB", "#78E2D4");
  const popTexB = makePeppermintTexture("#987BFF", "#FFF8FB", "#FFD36B");
  const popMatA = new THREE.MeshStandardMaterial({ map: popTexA, roughness: 0.22, metalness: 0.04 });
  const popMatB = new THREE.MeshStandardMaterial({ map: popTexB, roughness: 0.22, metalness: 0.04 });
  const stickMat = new THREE.MeshStandardMaterial({ color: 0xfff5f8, roughness: 0.45, metalness: 0.02 });

  const gumMatPink = new THREE.MeshPhysicalMaterial({
    color: 0xff8bb8,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });
  const gumMatMint = new THREE.MeshPhysicalMaterial({
    color: 0x7be0cf,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
  });
  const gumMatButter = new THREE.MeshPhysicalMaterial({
    color: 0xffd782,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.68,
    clearcoatRoughness: 0.18,
  });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff6f0, roughness: 0.62, metalness: 0.02 });

  // Seamless edge-to-edge pastel rolling frosting hills recessed cleanly behind playfield (z <= -235)
  const hillGeo = new THREE.SphereGeometry(480, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  hillGeo.scale(2.8, 0.38, 0.2);
  const hillFarL = new THREE.Mesh(hillGeo, gumMatButter);
  hillFarL.position.set(-1120, -505, -390);
  const hillL = new THREE.Mesh(hillGeo, gumMatPink);
  hillL.position.set(-460, -485, -340);
  const hillR = new THREE.Mesh(hillGeo, gumMatMint);
  hillR.position.set(540, -490, -360);
  const hillFarR = new THREE.Mesh(hillGeo, gumMatButter);
  hillFarR.position.set(1260, -505, -395);
  const hillMid = new THREE.Mesh(hillGeo, creamMat);
  hillMid.position.set(40, -515, -420);
  group.add(hillFarL, hillL, hillR, hillFarR, hillMid);

  // Sculptural curved peppermint candy-cane arches framing left & right behind gameplay plane
  const makeCandyArch = (side: -1 | 1) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 640, -450, -255),
      new THREE.Vector3(side * 610, 85, -255),
      new THREE.Vector3(side * 545, 255, -255),
      new THREE.Vector3(side * 440, 220, -255),
      new THREE.Vector3(side * 400, 130, -255),
    ]);
    return new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 22, 12, false), caneMat);
  };
  group.add(makeCandyArch(-1), makeCandyArch(1));

  // Giant spiraled lollipops + squash-and-stretch gumdrop/macaron pedestals
  const bouncyProps: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];

  const makeLollipop = (lx: number, ly: number, lz: number, r: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 250, 8), stickMat);
    stick.position.y = -125;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 18, 28), mat);
    disc.rotation.x = Math.PI * 0.5;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 5, 8, 28), creamMat);
    g.add(stick, disc, rim);
    g.position.set(lx, ly, lz);
    return g;
  };
  const popL = makeLollipop(-475, -135, -265, 62, popMatA);
  const popR = makeLollipop(490, -115, -275, 58, popMatB);
  group.add(popL, popR);
  bouncyProps.push(
    { mesh: popL, baseY: -135, phase: 0 },
    { mesh: popR, baseY: -115, phase: 1.4 }
  );

  // Glossy gumdrop domes & stacked macaron towers that squash-and-stretch on bounce
  const makeMacaron = (mx: number, my: number, mz: number, r: number, shellMat: THREE.Material) => {
    const g = new THREE.Group();
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, 22, 22), shellMat);
    const filling = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 12, 22), creamMat);
    filling.position.y = 16;
    const top = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), shellMat);
    top.scale.set(1, 0.52, 1);
    top.position.y = 20;
    g.add(bot, filling, top);
    g.position.set(mx, my, mz);
    return g;
  };
  const macL = makeMacaron(-355, -365, -255, 56, gumMatButter);
  const macR = makeMacaron(385, -360, -260, 52, gumMatPink);
  const gumCenter = new THREE.Mesh(
    new THREE.SphereGeometry(48, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    gumMatMint
  );
  gumCenter.position.set(-555, -355, -250);
  group.add(macL, macR, gumCenter);
  bouncyProps.push(
    { mesh: macL, baseY: -365, phase: 0.7 },
    { mesh: macR, baseY: -360, phase: 2.1 },
    { mesh: gumCenter, baseY: -355, phase: 2.9 }
  );

  // Instanced playful floating sugar-confetti cubes & sprinkles that pop upward on collisions
  const confettiCount = quality === "high" ? 54 : 26;
  const confettiGeo = new THREE.OctahedronGeometry(7, 0);
  const confettiMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.05,
  });
  const confettiInst = new THREE.InstancedMesh(confettiGeo, confettiMat, confettiCount);
  const palette = [
    new THREE.Color(0xff7fb0),
    new THREE.Color(0x7be8d8),
    new THREE.Color(0xffd978),
    new THREE.Color(0xb695ff),
  ];
  const confettiSeeds = Array.from({ length: confettiCount }, (_, i) => {
    confettiInst.setColorAt(i, palette[i % palette.length]);
    return {
      x: (rand() - 0.5) * 1400,
      y: (rand() - 0.5) * 760,
      z: -115 - rand() * 175,
      vy: 14 + rand() * 22,
      phase: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.9,
    };
  });
  if (confettiInst.instanceColor) confettiInst.instanceColor.needsUpdate = true;
  const dummy = new THREE.Object3D();
  group.add(confettiInst);

  const setOpacity = makeOpacityController(group, shaderMats);
  let bouncePhase = 10;
  let lastHitSerial = 0;

  return {
    id: "candy_dimension",
    group,
    backdropMaterial,
    setOpacity,
    update(dt, clock, fx, fyThree, audioEnergy, reactive) {
      const energy = Math.max(audioEnergy, reactive?.energy ?? 0);
      if (reactive && reactive.hitSerial !== lastHitSerial) {
        lastHitSerial = reactive.hitSerial;
        bouncePhase = 0;
      }
      bouncePhase = Math.min(10, bouncePhase + dt);

      backdropMaterial.uniforms.uTime.value = clock;
      group.position.set(fx, fyThree, 0);

      // Damped harmonic squash-and-stretch on every note bounce!
      const springWave =
        bouncePhase < 2.2
          ? Math.sin(bouncePhase * 15.5) * Math.exp(-bouncePhase * 2.8) * 0.22
          : 0;

      for (const bp of bouncyProps) {
        const idle = Math.sin(clock * 1.9 + bp.phase) * 0.035;
        const squashY = 1 + springWave + idle + energy * 0.06;
        const squashXZ = 1 / Math.sqrt(Math.max(0.7, squashY));
        bp.mesh.scale.set(squashXZ, squashY, squashXZ);
        bp.mesh.position.y = bp.baseY + Math.max(0, springWave * 36);
      }
      popL.rotation.z = Math.sin(clock * 1.1) * 0.09;
      popR.rotation.z = -Math.sin(clock * 1.05 + 1) * 0.09;

      // Confetti pops happily upward on bounce
      const popBoost = bouncePhase < 0.6 ? 115 * (1 - bouncePhase / 0.6) : 0;
      for (let i = 0; i < confettiCount; i++) {
        const c = confettiSeeds[i];
        c.y += (c.vy + popBoost) * dt;
        if (c.y > 410) c.y = -400;
        dummy.position.set(
          c.x + Math.sin(clock * 1.2 + c.phase) * 20,
          c.y,
          c.z
        );
        dummy.rotation.set(clock * 1.4 + c.phase, clock * 1.1, c.phase);
        dummy.scale.setScalar(c.scale * (1 + energy * 0.22));
        dummy.updateMatrix();
        confettiInst.setMatrixAt(i, dummy.matrix);
      }
      confettiInst.instanceMatrix.needsUpdate = true;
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
    case "neon_afterglow":
      return createNeonAfterglow(quality);
    case "clockwork_garden":
      return createClockworkGarden(quality);
    case "floating_kyoto":
      return createFloatingKyoto(quality);
    case "kaleidoscope":
      return createKaleidoscope(quality);
    case "last_orbit":
      return createLastOrbit(quality);
    case "candy_dimension":
      return createCandyDimension(quality);
    default:
      return null;
  }
}

import * as THREE from "three";
import { lengthToNote } from "../audio/scales.ts";
import {
  backgroundThemeManager,
  type ThemeTransitionState,
} from "../theme/BackgroundThemeManager.ts";
import {
  type BackgroundThemeConfig,
  type GraphicsQuality,
} from "../theme/backgroundThemes.ts";
import {
  BAR_STYLE_SPECS,
  HARDWARE_STYLE_SPECS,
  getStyledBarTone,
  instrumentStyleManager,
  type BallStyleId,
  type BarStyleId,
  type HardwareStyleId,
  type InstrumentStyleSelection,
  type StyledBarTone,
} from "../theme/instrumentStyles.ts";
import {
  buildDioramaForWorld,
  type WorldDiorama3D,
} from "../theme/worlds/worldDioramas3d.ts";
import type { WorldReactiveState } from "../theme/worldMechanics.ts";
import { FONTS, MATERIALS, STAGE_H } from "../theme/tokens.ts";
import {
  buildRailGeometry,
  sampleRailPose,
  type RailGeometry,
} from "./railGeometry.ts";
import type {
  BarPiece,
  BumperPiece,
  Emitter,
  Marble,
  MaterialType,
  ResonanceRing,
  SplitterPiece,
  TransferRailPiece,
  Vec2,
  WorldState,
} from "./types.ts";
import {
  BAR_IMPACT_DURATION,
  computeLocalHitX,
  evaluateCollisionPulse,
} from "./crystalBarPalette.ts";
import {
  createStudioPbrEnvironment,
  ProceduralPbrBank,
} from "./proceduralPbrMaps.ts";
import {
  buildSmoothBarGeometry,
  buildSmoothBumperDomeGeometry,
  buildSmoothBumperHousingGeometry,
  buildSmoothCabochonGeometry,
  buildSmoothCurvedCoreGeometry,
  buildSmoothDewdropGeometry,
  buildSmoothPrismLensGeometry,
  buildTurnedFerruleGeometry,
  computeSmoothBarArchSlope,
  computeSmoothBarArchY,
} from "./smoothInstrumentGeometry.ts";
import type { CameraState, RenderOptions } from "./renderer.ts";

/* ------------------------------------------------------------------ */
/*  Sculpted Crystal & Percussion Instrument Bar State                 */
/* ------------------------------------------------------------------ */

const RAIL_CENTER_Z = 2;
const BACKWALL_Z = -12;

interface BarImpactState {
  age: number;
  hitX: number;
  hitY: number;
  intensity: number;
}

/* ------------------------------------------------------------------ */
/*  Mesh bookkeeping                                                   */
/* ------------------------------------------------------------------ */

interface BarMeshEntry {
  group: THREE.Group;
  body: THREE.Mesh;
  core: THREE.Mesh;
  collarA: THREE.Mesh;
  collarB: THREE.Mesh;
  finialA: THREE.Mesh;
  finialB: THREE.Mesh;
  accentGroup: THREE.Group;
  pendantA: THREE.Group | null;
  pendantB: THREE.Group | null;
  impactFlash: THREE.Sprite;
  impactRippleA: THREE.Mesh;
  impactRippleB: THREE.Mesh;
  impactRippleC: THREE.Mesh;
  impactSparkles: THREE.Points;
  sparkleSeeds: Array<{ vx: number; vy: number; vz: number }>;
  wallWash: THREE.Mesh;
  material: MaterialType;
  barStyle: BarStyleId;
  toneId: string;
  silent: boolean;
  cachedLen: number;
  phase: number;
  lastLocalHitX: number;
}

interface BumperMeshEntry {
  group: THREE.Group;
  collar: THREE.Mesh;
  dome: THREE.Mesh;
  ringTube: THREE.Mesh;
  wallWash: THREE.Mesh;
  hardwareStyle: HardwareStyleId;
}

interface SplitterMeshEntry {
  group: THREE.Group;
  crystal: THREE.Mesh;
  wallWash: THREE.Mesh;
  hardwareStyle: HardwareStyleId;
}

interface EmitterMeshEntry {
  group: THREE.Group;
  bezel: THREE.Mesh;
  face: THREE.Mesh;
  spinRing: THREE.Mesh;
  core: THREE.Mesh;
  hardwareStyle: HardwareStyleId;
}

interface RingMeshEntry {
  group: THREE.Group;
  torus: THREE.Mesh;
  core: THREE.Mesh;
  wallWash: THREE.Mesh;
}

interface RailMeshEntry {
  group: THREE.Group;
  frontMesh: THREE.Mesh;
  backMesh: THREE.Mesh;
  frontStrip: THREE.Mesh;
  backStrip: THREE.Mesh;
  frontContactSprite: THREE.Sprite;
  backContactSprite: THREE.Sprite;
  wallWash: THREE.Mesh;
  sig: string;
  geom: RailGeometry;
}

interface MarbleMeshEntry {
  group: THREE.Group;
  bodySpin: THREE.Group;
  sphere: THREE.Mesh;
  seamRing: THREE.Mesh;
  coreMedallion: THREE.Mesh;
  coreBezel: THREE.Mesh;
  coreBezelBack: THREE.Mesh;
  inlayDots: THREE.Mesh[];
  innerPearl: THREE.Mesh;
  haloRing: THREE.Mesh;
  rimSprite: THREE.Sprite;
  trailMesh: THREE.Mesh;
  trailDots: THREE.Points;
  ballStyle: BallStyleId;
}

interface ActiveLampLight {
  x: number;
  y: number;
  color: number;
  power: number;
  radius: number;
}

/* ------------------------------------------------------------------ */
/*  Helpers & Procedural Soft Textures                                 */
/* ------------------------------------------------------------------ */

function makeSoftDotTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.32, "rgba(255,255,255,0.48)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp optical contact starburst flare (warm-white core + delicate 4-point
 * & diagonal crystal refraction rays) shown strictly at the ball impact point.
 */
function makeImpactStarburstTexture(): THREE.CanvasTexture {
  const size = 128;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;

  // Soft warm golden-white radial core
  const core = g.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  core.addColorStop(0, "rgba(255, 255, 250, 1.0)");
  core.addColorStop(0.18, "rgba(255, 240, 198, 0.92)");
  core.addColorStop(0.42, "rgba(255, 210, 138, 0.34)");
  core.addColorStop(0.75, "rgba(255, 196, 128, 0.08)");
  core.addColorStop(1, "rgba(255, 196, 128, 0)");
  g.fillStyle = core;
  g.fillRect(0, 0, size, size);

  // Crisp horizontal & vertical specular star rays
  g.save();
  g.translate(cx, cy);
  const drawRay = (len: number, thick: number, angle: number, alpha: number) => {
    g.save();
    g.rotate(angle);
    const rg = g.createLinearGradient(-len, 0, len, 0);
    rg.addColorStop(0, "rgba(255,244,214,0)");
    rg.addColorStop(0.42, `rgba(255,248,224,${(alpha * 0.65).toFixed(2)})`);
    rg.addColorStop(0.5, `rgba(255,255,255,${alpha.toFixed(2)})`);
    rg.addColorStop(0.58, `rgba(255,248,224,${(alpha * 0.65).toFixed(2)})`);
    rg.addColorStop(1, "rgba(255,244,214,0)");
    g.fillStyle = rg;
    g.fillRect(-len, -thick * 0.5, len * 2, thick);
    g.restore();
  };
  drawRay(size * 0.48, 3.6, 0, 0.95);
  drawRay(size * 0.38, 3.0, Math.PI * 0.5, 0.85);
  drawRay(size * 0.28, 2.0, Math.PI * 0.25, 0.55);
  drawRay(size * 0.28, 2.0, -Math.PI * 0.25, 0.55);
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Wide, ultra-smooth feathered radial texture for backwall sconce illumination.
 * Strictly sits flush on the backwall (z = -10.1) behind instruments so the background
 * visibly catches warm/luminous light without ever creating a halo over the marble.
 */
function makeWallWashTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  grad.addColorStop(0.22, "rgba(255, 255, 255, 0.62)");
  grad.addColorStop(0.52, "rgba(255, 255, 255, 0.22)");
  grad.addColorStop(0.8, "rgba(255, 255, 255, 0.05)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDualRodTube(pts: Vec2[], z: number, radius: number): THREE.TubeGeometry {
  const vecs = pts.map((p) => new THREE.Vector3(p.x, -p.y, z));
  const curve = new THREE.CatmullRomCurve3(vecs);
  return new THREE.TubeGeometry(curve, 48, radius, 16, false);
}

function buildDualStripTube(
  pts: Vec2[],
  upNormals: Vec2[],
  upOffset: number,
  z: number
): THREE.TubeGeometry {
  const vecs = pts.map(
    (p, i) =>
      new THREE.Vector3(
        p.x + upNormals[i].x * upOffset,
        -(p.y + upNormals[i].y * upOffset),
        z
      )
  );
  const curve = new THREE.CatmullRomCurve3(vecs);
  return new THREE.TubeGeometry(curve, 40, 0.62, 8, false);
}

function hashPhase(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return (((h >>> 0) % 1000) / 1000) * Math.PI * 2;
}

/* ------------------------------------------------------------------ */
/*  Renderer                                                           */
/* ------------------------------------------------------------------ */

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return false;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
    const isSw = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return isSw;
  } catch {
    return false;
  }
}

export class OrbitalRenderer3D {
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private warmLight: THREE.DirectionalLight;
  private shadowPlane: THREE.Mesh;
  private wallWashTex: THREE.CanvasTexture;
  private worldContainer = new THREE.Group();
  private activeDiorama: WorldDiorama3D;
  private outgoingDiorama: WorldDiorama3D | null = null;
  private activeQuality: GraphicsQuality = "high";
  private skyScene: THREE.Scene;
  private skyCamera: THREE.OrthographicCamera;
  private skyQuadGeo = new THREE.PlaneGeometry(2, 2);
  private skyPlaneFrom: THREE.Mesh;
  private skyPlaneTo: THREE.Mesh;
  private envTexture: THREE.Texture;
  private pbrBank: ProceduralPbrBank;
  private softDot: THREE.CanvasTexture;
  private impactStarTex: THREE.CanvasTexture;

  private activeStyleVersion = -1;
  private activeStyle: InstrumentStyleSelection = instrumentStyleManager.getActiveSelection();

  // Lightweight pool of soft local lights for gentle musical glow
  private readonly LAMP_LIGHT_COUNT = 6;
  private lampLights: THREE.PointLight[] = [];
  private activeLampCandidates: ActiveLampLight[] = [];

  private barGeoCache = new Map<string, THREE.BufferGeometry>();
  private coreGeoCache = new Map<string, THREE.BufferGeometry>();
  private barImpactStates = new Map<string, BarImpactState>();

  private barMeshes = new Map<string, BarMeshEntry>();
  private bumperMeshes = new Map<string, BumperMeshEntry>();
  private splitterMeshes = new Map<string, SplitterMeshEntry>();
  private emitterMeshes = new Map<string, EmitterMeshEntry>();
  private ringMeshes = new Map<string, RingMeshEntry>();
  private railMeshes = new Map<string, RailMeshEntry>();
  private marbleMeshes = new Map<number, MarbleMeshEntry>();

  private sharedMarbleGeo = new THREE.SphereGeometry(8.8, 36, 28);
  private sharedMarbleSeamGeo = new THREE.TorusGeometry(8.86, 0.36, 12, 40);
  private sharedMarbleCoreGeo = new THREE.CylinderGeometry(3.3, 3.4, 17.3, 24);
  private sharedMarbleBezelGeo = new THREE.TorusGeometry(3.7, 0.42, 12, 28);
  private sharedMarbleInlayGeo = new THREE.SphereGeometry(0.68, 10, 8);
  private sharedMarbleInnerPearlGeo = new THREE.SphereGeometry(4.2, 24, 18);
  private sharedMarbleHaloGeo = new THREE.TorusGeometry(11.3, 0.44, 12, 48);
  private sharedCollarGeo = buildTurnedFerruleGeometry();
  private sharedFinialGeo = buildSmoothCabochonGeometry();
  private sharedCharmRingGeo = new THREE.TorusGeometry(2.15, 0.42, 12, 24);
  private sharedCharmPrismGeo = buildSmoothDewdropGeometry();
  private sharedNodePinGeo = new THREE.CylinderGeometry(1.85, 1.85, 2.2, 20);
  private sharedPearlTipGeo = new THREE.SphereGeometry(3.3, 22, 18);
  private sharedImpactRingGeo = new THREE.RingGeometry(0.89, 1.0, 48);
  private sharedRailCapGeo = new THREE.SphereGeometry(1, 16, 12);
  private sharedBridgeGeo = new THREE.CylinderGeometry(1, 1, 1, 18);
  private sharedWashPlaneGeo = new THREE.PlaneGeometry(1, 1);

  private marbleMat: THREE.MeshPhysicalMaterial;
  private marbleSeamMat: THREE.MeshPhysicalMaterial;
  private marbleCoreMat: THREE.MeshPhysicalMaterial;
  private marbleInlayMat: THREE.MeshBasicMaterial;
  private marbleHaloMat: THREE.MeshPhysicalMaterial;
  private silentMaterial: THREE.MeshPhysicalMaterial;
  private collarBrassMat: THREE.MeshPhysicalMaterial;
  private collarRoseMat: THREE.MeshPhysicalMaterial;
  private collarSilverMat: THREE.MeshPhysicalMaterial;
  private brassMat: THREE.MeshPhysicalMaterial;
  private railGraphiteMat: THREE.MeshPhysicalMaterial;
  private railChampagneMat: THREE.MeshPhysicalMaterial;
  private cameraViewMode: "perspective" | "front" = "perspective";

  private currentThemeState: ThemeTransitionState = backgroundThemeManager.getFrameState();
  private audioEnergy = 0;

  private raycaster = new THREE.Raycaster();
  private stagePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private lastTime = performance.now();
  private clock = 0;
  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();

  constructor(canvas: HTMLCanvasElement) {
    this.isSoftwareGl = detectSoftwareWebGL();
    this.activeQuality = this.currentThemeState.quality;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(
      this.isSoftwareGl || this.activeQuality === "low"
        ? 1
        : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.activeQuality === "high";
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;

    this.scene = new THREE.Scene();
    this.skyScene = new THREE.Scene();
    this.skyCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.softDot = makeSoftDotTexture();
    this.impactStarTex = makeImpactStarburstTexture();
    this.wallWashTex = makeWallWashTexture();

    // High-contrast dark HDR studio environment + coupled procedural PBR texture bank
    this.envTexture = createStudioPbrEnvironment(this.renderer);
    this.scene.environment = this.envTexture;
    this.pbrBank = new ProceduralPbrBank(this.renderer.capabilities.getMaxAnisotropy());

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 10, 6000);
    this.scene.add(this.camera);

    // Build initial 3D Miniature World diorama + custom backdrop sky shader
    this.activeDiorama = buildDioramaForWorld(
      this.currentThemeState.toTheme.id,
      this.activeQuality
    );
    this.worldContainer.add(this.activeDiorama.group);
    this.scene.add(this.worldContainer);

    this.skyPlaneFrom = new THREE.Mesh(
      this.skyQuadGeo,
      this.activeDiorama.backdropMaterial
    );
    this.skyPlaneFrom.position.set(0, 0, -0.5);
    this.skyPlaneFrom.frustumCulled = false;

    this.skyPlaneTo = new THREE.Mesh(
      this.skyQuadGeo,
      this.activeDiorama.backdropMaterial
    );
    this.skyPlaneTo.position.set(0, 0, -0.2);
    this.skyPlaneTo.frustumCulled = false;
    this.skyPlaneTo.visible = false;
    this.skyScene.add(this.skyPlaneFrom, this.skyPlaneTo);

    // Soft diffused lighting rig (driven smoothly by current world theme)
    this.hemiLight = new THREE.HemisphereLight(0x89819f, 0x151928, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xdcd6e2, 0.86);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 100;
    this.sunLight.shadow.camera.far = 1800;
    const d = 820;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.radius = 6;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x71849a, 0.38);
    this.rimLight.position.set(600, -500, 320);
    this.scene.add(this.rimLight);

    this.warmLight = new THREE.DirectionalLight(0xc5a77c, 0.22);
    this.warmLight.position.set(-480, 420, 260);
    this.scene.add(this.warmLight);

    // Lightweight local point light pool for calm environmental glow
    for (let i = 0; i < this.LAMP_LIGHT_COUNT; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 280, 0);
      pl.castShadow = false;
      this.scene.add(pl);
      this.lampLights.push(pl);
    }

    // Soft shadow catcher on backdrop depth plane
    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(8000, 20000),
      new THREE.ShadowMaterial({ color: 0x0b0e1a, opacity: 0.24, depthWrite: false })
    );
    this.shadowPlane.position.set(500, -4000, BACKWALL_Z);
    this.shadowPlane.receiveShadow = true;
    this.shadowPlane.renderOrder = -1;
    this.scene.add(this.shadowPlane);

    const metalMaps = this.pbrBank.get("brushed_metal");

    // Shared brushed metallic fittings (explicitly binding studio envMap for r163+ fidelity)
    this.brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9b472,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.2,
      roughness: 0.54,
      metalness: 0.9,
      clearcoat: 0.36,
      clearcoatRoughness: 0.16,
      envMap: this.envTexture,
      envMapIntensity: 1.35,
    });

    this.collarBrassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfb972,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.16,
      roughness: 0.46,
      metalness: 0.94,
      clearcoat: 0.42,
      clearcoatRoughness: 0.14,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
    });

    this.collarRoseMat = new THREE.MeshPhysicalMaterial({
      color: 0xe3a182,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.16,
      roughness: 0.46,
      metalness: 0.92,
      clearcoat: 0.42,
      clearcoatRoughness: 0.14,
      envMap: this.envTexture,
      envMapIntensity: 1.4,
    });

    this.collarSilverMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6dfec,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.14,
      roughness: 0.42,
      metalness: 0.95,
      clearcoat: 0.46,
      clearcoatRoughness: 0.12,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
    });

    this.silentMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x363a52,
      roughness: 0.55,
      metalness: 0.2,
      clearcoat: 0.22,
      transparent: true,
      opacity: 0.84,
      envMap: this.envTexture,
      envMapIntensity: 0.85,
    });

    // Dynamic Ball PBR materials (reconfigured live per active BallStyleId)
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xb6c4dc,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.12,
      roughness: 0.28,
      metalness: 0.86,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      ior: 1.54,
      envMap: this.envTexture,
      envMapIntensity: 1.55,
    });
    this.marbleSeamMat = new THREE.MeshPhysicalMaterial({
      color: 0x262d42,
      roughness: 0.42,
      metalness: 0.86,
      envMap: this.envTexture,
      envMapIntensity: 1.1,
    });
    this.marbleCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0xd99654,
      emissive: new THREE.Color(0xb87638),
      emissiveIntensity: 0.22,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.72,
      envMap: this.envTexture,
      envMapIntensity: 1.35,
    });
    this.marbleInlayMat = new THREE.MeshBasicMaterial({
      color: 0xfff0d4,
      transparent: true,
      opacity: 0.92,
    });
    this.marbleHaloMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8c684,
      emissive: new THREE.Color(0xc89a4a),
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.94,
      clearcoat: 0.5,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
    });

    // Sculptural brushed Dual-Support Rail materials (dynamically styled by HardwareStyleId)
    this.railGraphiteMat = new THREE.MeshPhysicalMaterial({
      color: 0x43465a,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.16,
      roughness: 0.58,
      metalness: 0.76,
      clearcoat: 0.34,
      clearcoatRoughness: 0.2,
      envMap: this.envTexture,
      envMapIntensity: 1.1,
    });

    this.railChampagneMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6b276,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.14,
      roughness: 0.48,
      metalness: 0.88,
      clearcoat: 0.38,
      clearcoatRoughness: 0.18,
      envMap: this.envTexture,
      envMapIntensity: 1.35,
    });

    this.syncInstrumentStyle();
  }

  public getMemoryInfo() {
    return this.renderer.info.memory;
  }

  public getActiveWorldId() {
    return this.activeDiorama.id;
  }

  /**
   * Paces the animation loop cleanly on software WebGL (SwiftShader/llvmpipe)
   * using a WebGL2 fenceSync so the compositor never starves under heavy scenes.
   */
  public afterDraw(cb: () => void): () => void {
    let cancelled = false;
    let timerId: number | null = null;
    let rafId = 0;

    if (!this.isSoftwareGl) {
      rafId = requestAnimationFrame(() => {
        if (!cancelled) cb();
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
      };
    }

    const gl = this.renderer.getContext();
    if (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        if (!sync || gl.clientWaitSync(sync, 0, 0) !== gl.TIMEOUT_EXPIRED) {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(() => {
            if (!cancelled) cb();
          }, 80);
        } else {
          timerId = window.setTimeout(poll, 16);
        }
      };
      poll();
    } else {
      timerId = window.setTimeout(() => {
        if (!cancelled) cb();
      }, 80);
    }

    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }

  private makeWallWashMesh(colorHex: number): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      map: this.wallWashTex,
      color: colorHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedWashPlaneGeo, mat);
    mesh.position.z = BACKWALL_Z + 0.9;
    return mesh;
  }

  /* -------------------------------------------------------------- */
  /*  Camera & coordinate helpers                                   */
  /* -------------------------------------------------------------- */

  public resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public setCameraViewMode(mode: "perspective" | "front"): void {
    this.cameraViewMode = mode;
  }

  public updateCamera(cameraState: CameraState): void {
    const zoom = Math.max(0.28, Math.min(2.6, cameraState.zoom));
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const baseDist = (STAGE_H * 1.32) / (2 * Math.tan(fovRad * 0.5));
    const dist = baseDist / zoom;

    const fx = cameraState.focusX;
    const fy = -cameraState.focusY;

    if (this.cameraViewMode === "front") {
      this.camera.position.set(fx, fy + dist * 0.055, dist * 0.998);
    } else {
      this.camera.position.set(fx - dist * 0.3, fy + dist * 0.62, dist * 0.73);
    }
    this.camera.lookAt(fx, fy, 0);
    this.camera.updateMatrixWorld();

    this.sunLight.position.set(fx - 180, fy + 280, 760);
    this.sunLight.target.position.set(fx, fy, 0);
    this.sunLight.target.updateMatrixWorld();
  }

  public screenToStage(clientX: number, clientY: number, rect: DOMRect): Vec2 | null {
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = new THREE.Vector3();
    const ok = this.raycaster.ray.intersectPlane(this.stagePlane, hit);
    if (!ok) return null;
    return { x: hit.x, y: -hit.y };
  }

  public projectToScreen(
    stageX: number,
    stageY: number,
    stageZ: number,
    viewW: number,
    viewH: number
  ): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(stageX, -stageY, stageZ);
    v.project(this.camera);
    const x = (v.x * 0.5 + 0.5) * viewW;
    const y = (-v.y * 0.5 + 0.5) * viewH;
    return { x, y, visible: v.z >= -1 && v.z <= 1 };
  }

  /* -------------------------------------------------------------- */
  /*  Geometry caches                                               */
  /* -------------------------------------------------------------- */

  /**
   * Records a real physical ball-vs-bar collision event so ONLY that specific
   * music bar triggers its localized impact illumination, acoustic ripples, and sparkles.
   */
  public onBarCollision(barId: string, hitX: number, hitY: number, speed: number): void {
    const intensity = Math.max(0.45, Math.min(1.18, 0.55 + speed / 520));
    this.barImpactStates.set(barId, {
      age: 0,
      hitX,
      hitY,
      intensity,
    });
  }

  /* -------------------------------------------------------------- */
  /*  Dynamic Instrument & Craft Style Sync                         */
  /* -------------------------------------------------------------- */

  private syncInstrumentStyle(): void {
    const ver = instrumentStyleManager.getVersion();
    if (ver === this.activeStyleVersion) return;
    this.activeStyleVersion = ver;
    this.activeStyle = instrumentStyleManager.getActiveSelection();
    this.applyHardwareStyleMaterials();
    this.applyBallStyleMaterials();
  }

  private applyHardwareStyleMaterials(): void {
    const hw = HARDWARE_STYLE_SPECS[this.activeStyle.hardwareStyle];
    const maps = this.pbrBank.get(hw.textureKind);

    this.brassMat.color.setHex(hw.collarHex);
    this.brassMat.map = maps.map;
    this.brassMat.roughnessMap = maps.roughnessMap;
    this.brassMat.bumpMap = maps.bumpMap;
    this.brassMat.roughness = Math.min(0.92, hw.roughness + 0.25);
    this.brassMat.metalness = hw.metalness;
    this.brassMat.clearcoat = hw.clearcoat;
    this.brassMat.envMap = this.envTexture;
    this.brassMat.needsUpdate = true;

    this.railGraphiteMat.color.setHex(hw.railPrimaryHex);
    this.railGraphiteMat.map = maps.map;
    this.railGraphiteMat.roughnessMap = maps.roughnessMap;
    this.railGraphiteMat.bumpMap = maps.bumpMap;
    this.railGraphiteMat.metalness = Math.max(0.15, hw.metalness * 0.85);
    this.railGraphiteMat.roughness = Math.min(0.9, hw.roughness + 0.28);
    this.railGraphiteMat.clearcoat = hw.clearcoat;
    this.railGraphiteMat.envMap = this.envTexture;
    this.railGraphiteMat.needsUpdate = true;

    this.railChampagneMat.color.setHex(hw.railTrimHex);
    this.railChampagneMat.map = maps.map;
    this.railChampagneMat.roughnessMap = maps.roughnessMap;
    this.railChampagneMat.bumpMap = maps.bumpMap;
    this.railChampagneMat.metalness = Math.max(0.4, hw.metalness);
    this.railChampagneMat.roughness = Math.min(0.85, hw.roughness + 0.2);
    this.railChampagneMat.envMap = this.envTexture;
    this.railChampagneMat.needsUpdate = true;
  }

  private applyBallStyleMaterials(): void {
    const style = this.activeStyle.ballStyle;
    const mat = this.marbleMat;
    mat.envMap = this.envTexture;
    mat.transparent = false;
    mat.opacity = 1.0;
    mat.iridescence = 0;
    mat.iridescenceIOR = 1.35;
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;

    if (style === "murano_orb") {
      const maps = this.pbrBank.get("crystal");
      mat.color.setHex(0xd4e8ff);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.08;
      mat.roughness = 0.28;
      mat.metalness = 0.06;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.03;
      mat.iridescence = 0.42;
      mat.transparent = true;
      mat.opacity = 0.56;
      mat.envMapIntensity = 1.65;
    } else if (style === "kintsugi_pearl") {
      const maps = this.pbrBank.get("kintsugi");
      mat.color.setHex(0x3a4152);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.34;
      mat.roughness = 0.9;
      mat.metalness = 0.22;
      mat.clearcoat = 0.42;
      mat.clearcoatRoughness = 0.18;
      mat.envMapIntensity = 1.3;
      this.marbleSeamMat.color.setHex(0xe8c06e);
      this.marbleSeamMat.metalness = 0.94;
      this.marbleSeamMat.roughness = 0.22;
    } else if (style === "brushed_gold") {
      const maps = this.pbrBank.get("brushed_metal");
      mat.color.setHex(0xe5be70);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.22;
      mat.roughness = 0.48;
      mat.metalness = 0.96;
      mat.clearcoat = 0.35;
      mat.clearcoatRoughness = 0.16;
      mat.envMapIntensity = 1.5;
      this.marbleSeamMat.color.setHex(0x9a7230);
      this.marbleSeamMat.metalness = 0.92;
      this.marbleSeamMat.roughness = 0.34;
    } else if (style === "jade_marble") {
      const maps = this.pbrBank.get("jade");
      mat.color.setHex(0x42ad88);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.18;
      mat.roughness = 0.46;
      mat.metalness = 0.04;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.05;
      mat.envMapIntensity = 1.4;
    } else if (style === "celestial_opal") {
      const maps = this.pbrBank.get("crystal");
      mat.color.setHex(0xe4ecfc);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.08;
      mat.roughness = 0.42;
      mat.metalness = 0.08;
      mat.clearcoat = 0.92;
      mat.clearcoatRoughness = 0.08;
      mat.iridescence = 0.96;
      mat.iridescenceIOR = 1.38;
      mat.envMapIntensity = 1.48;
    } else {
      // obsidian_chrome
      const maps = this.pbrBank.get("brushed_metal");
      mat.color.setHex(0xb8c6de);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.12;
      mat.roughness = 0.26;
      mat.metalness = 0.88;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.04;
      mat.envMapIntensity = 1.6;
      this.marbleSeamMat.color.setHex(0x262d42);
      this.marbleSeamMat.metalness = 0.86;
      this.marbleSeamMat.roughness = 0.42;
    }

    mat.needsUpdate = true;
    this.marbleSeamMat.needsUpdate = true;
  }

  private createStyledBarMaterial(
    barStyle: BarStyleId,
    tone: StyledBarTone
  ): THREE.MeshPhysicalMaterial {
    const spec = BAR_STYLE_SPECS[barStyle];
    const maps = this.pbrBank.get(spec.textureKind);

    // Calibrate roughness multiplier with each procedural roughnessMap so surfaces look organic, never plastic
    const roughMul =
      barStyle === "artisan_marimba"
        ? 0.94
        : barStyle === "kintsugi_stone"
          ? 0.94
          : barStyle === "sculpted_brass"
            ? 0.62
            : barStyle === "celadon_porcelain"
              ? 0.56
              : barStyle === "aurora_ribbon"
                ? 0.86
                : 0.42; // murano_crystal

    return new THREE.MeshPhysicalMaterial({
      color: tone.baseHex,
      map: maps.map,
      roughnessMap: maps.roughnessMap,
      bumpMap: maps.bumpMap,
      bumpScale: spec.bumpScale,
      emissive: new THREE.Color(tone.emissiveHex),
      emissiveIntensity: 0,
      roughness: roughMul,
      metalness: spec.metalness,
      clearcoat: spec.clearcoat,
      clearcoatRoughness: spec.clearcoatRoughness,
      iridescence: spec.iridescence,
      iridescenceIOR: 1.38,
      ior: spec.ior,
      specularIntensity: barStyle === "artisan_marimba" ? 0.55 : 0.95,
      specularColor: new THREE.Color(tone.litHex),
      transparent: spec.opacity < 0.98,
      opacity: spec.opacity,
      depthWrite: true,
      envMap: this.envTexture,
      envMapIntensity: spec.envMapIntensity,
    });
  }

  private getCollarMaterialForTone(tone: StyledBarTone): THREE.MeshPhysicalMaterial {
    if (tone.collarHex === 0xe2a484 || tone.collarHex === 0xe0a87e || tone.collarHex === 0xbd7258) {
      return this.collarRoseMat;
    }
    if (tone.collarHex === 0xd6dfec || tone.collarHex === 0xdce4f4) {
      return this.collarSilverMat;
    }
    return this.collarBrassMat;
  }

  private getBarGeometry(
    halfLen: number,
    halfThick: number,
    depth: number,
    style: BarStyleId
  ): THREE.BufferGeometry {
    const qLen = Math.round(halfLen * 2);
    const qThick = Math.round(halfThick * 2);
    const key = `${qLen}_${qThick}_${depth}_${style}`;
    const existing = this.barGeoCache.get(key);
    if (existing) return existing;

    const geo = buildSmoothBarGeometry(qLen * 0.5, qThick * 0.5, depth, style);
    this.barGeoCache.set(key, geo);
    return geo;
  }

  private getCoreGeometry(halfLen: number, style: BarStyleId): THREE.BufferGeometry {
    const qLen = Math.max(12, Math.round(halfLen * 2));
    const key = `core_${qLen}_${style}`;
    const existing = this.coreGeoCache.get(key);
    if (existing) return existing;
    const geo = buildSmoothCurvedCoreGeometry(qLen * 0.5, style);
    this.coreGeoCache.set(key, geo);
    return geo;
  }

  private disposeAccentChildren(accentGroup: THREE.Group): void {
    for (const child of [...accentGroup.children]) {
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (
            m.geometry !== this.sharedCharmRingGeo &&
            m.geometry !== this.sharedCharmPrismGeo &&
            m.geometry !== this.sharedCollarGeo &&
            m.geometry !== this.sharedNodePinGeo &&
            m.geometry !== this.sharedPearlTipGeo
          ) {
            m.geometry.dispose();
          }
          const mat = m.material as THREE.Material;
          if (
            mat !== this.collarBrassMat &&
            mat !== this.collarRoseMat &&
            mat !== this.collarSilverMat &&
            mat !== this.marbleSeamMat
          ) {
            mat.dispose();
          }
        }
      });
      accentGroup.remove(child);
    }
  }

  private rebuildBarAccents(
    entry: BarMeshEntry,
    barStyle: BarStyleId,
    tone: StyledBarTone,
    halfLen: number,
    halfThick: number,
    depth: number,
    silent: boolean
  ): void {
    this.disposeAccentChildren(entry.accentGroup);
    entry.pendantA = null;
    entry.pendantB = null;
    if (silent) return;

    const spec = BAR_STYLE_SPECS[barStyle];
    const collarMat = this.getCollarMaterialForTone(tone);
    const collarX = Math.max(10, halfLen - 5.2);
    const endArchY = computeSmoothBarArchY(0.92, halfLen, barStyle);
    const collarR = Math.max(halfThick * 1.02, depth * 0.44);

    if (barStyle === "artisan_marimba") {
      // Concert marimba flush brass acoustic mounting pins at the two vibration nodes (u = ±0.56)
      for (const side of [-1, 1]) {
        const u = side * 0.56;
        const pin = new THREE.Mesh(this.sharedNodePinGeo, collarMat);
        const py = computeSmoothBarArchY(u, halfLen, barStyle) + halfThick * 0.94;
        pin.position.set(u * halfLen, py, 0);
        pin.rotation.z = computeSmoothBarArchSlope(u, halfLen, barStyle);
        entry.accentGroup.add(pin);
      }
      return;
    }

    if (barStyle === "aurora_ribbon") {
      // Smooth pearlescent floating tip beads instead of metallic collars
      const pearlMat = new THREE.MeshPhysicalMaterial({
        color: 0xf4f0ff,
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 1.0,
        iridescence: 0.85,
        envMap: this.envTexture,
        envMapIntensity: 1.45,
      });
      for (const side of [-1, 1]) {
        const tip = new THREE.Mesh(this.sharedPearlTipGeo, pearlMat);
        tip.position.set(side * (halfLen + 2.8), computeSmoothBarArchY(side, halfLen, barStyle), 0);
        entry.accentGroup.add(tip);
      }
    }

    // Smooth blown-glass dewdrop pendants strictly for Murano Glass & Frosted Opal Silk
    if (spec.hasDewdropCharm) {
      const crystalMaps = this.pbrBank.get("crystal");
      const dewMat = new THREE.MeshPhysicalMaterial({
        color: tone.litHex,
        map: crystalMaps.map,
        roughnessMap: crystalMaps.roughnessMap,
        emissive: new THREE.Color(tone.emissiveHex),
        emissiveIntensity: 0,
        roughness: barStyle === "aurora_ribbon" ? 0.58 : 0.24,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        iridescence: barStyle === "aurora_ribbon" ? 0.85 : 0.28,
        transparent: true,
        opacity: 0.88,
        envMap: this.envTexture,
        envMapIntensity: 1.5,
      });

      const makeDewPendant = (px: number): THREE.Group => {
        const g = new THREE.Group();
        g.position.set(px, endArchY - collarR * 0.85, 0);
        const link = new THREE.Mesh(this.sharedCharmRingGeo, collarMat);
        link.position.y = -1.6;
        const drop = new THREE.Mesh(this.sharedCharmPrismGeo, dewMat);
        drop.position.y = -10.0;
        g.add(link, drop);
        return g;
      };

      entry.pendantA = makeDewPendant(-collarX);
      entry.pendantB = makeDewPendant(collarX);
      entry.accentGroup.add(entry.pendantA, entry.pendantB);
    }
  }

  /* -------------------------------------------------------------- */
  /*  Scene sync                                                    */
  /* -------------------------------------------------------------- */

  private syncBars(bars: BarPiece[], selectedId: string | null, dt: number): void {
    for (const [id, st] of this.barImpactStates.entries()) {
      st.age += dt;
      if (st.age >= BAR_IMPACT_DURATION) {
        this.barImpactStates.delete(id);
      }
    }

    const activeBarStyle = this.activeStyle.barStyle;
    const activeImpactStyle = this.activeStyle.impactStyle;
    const styleSpec = BAR_STYLE_SPECS[activeBarStyle];

    const alive = new Set<string>();
    for (const bar of bars) {
      alive.add(bar.id);
      const tone = getStyledBarTone(bar.id, bar.material, activeBarStyle);
      const rawDx = bar.bx - bar.ax;
      const rawDy = bar.by - bar.ay;
      const len = Math.max(16, Math.hypot(rawDx, rawDy));
      const halfLen = len * 0.5;
      const flippedDir = rawDx < 0;
      const visDx = flippedDir ? -rawDx : rawDx;
      const visDy = flippedDir ? -rawDy : rawDy;
      const spec = MATERIALS[bar.material];
      const halfThick = spec.thickness * 0.5;
      const depth = bar.material === "bass" ? 21 : 17;
      const angle = Math.atan2(visDy, visDx);
      const midX = (bar.ax + bar.bx) * 0.5;
      const midY = (bar.ay + bar.by) * 0.5;
      const flex = bar.flexOffset ?? 0;

      // Strictly independent per-bar illumination from this bar's own collision event
      const impactState = bar.silent ? undefined : this.barImpactStates.get(bar.id);
      const pulseEnv = impactState
        ? evaluateCollisionPulse(impactState.age, impactState.intensity)
        : evaluateCollisionPulse(-1);
      const rawGlow = bar.silent ? 0 : Math.max(bar.glow ?? 0, pulseEnv.coreGlow);
      const flexGlow = bar.silent ? 0 : Math.min(0.45, Math.abs(flex) * 0.08);
      const bulbEase = rawGlow > 0.01 ? Math.pow(Math.min(1, rawGlow), 0.72) : 0;
      const qLen = Math.round(len);

      let entry = this.barMeshes.get(bar.id);
      if (!entry) {
        const group = new THREE.Group();
        const baseMat = bar.silent
          ? this.silentMaterial.clone()
          : this.createStyledBarMaterial(activeBarStyle, tone);
        const body = new THREE.Mesh(
          this.getBarGeometry(halfLen, halfThick, depth, activeBarStyle),
          baseMat
        );
        body.castShadow = true;
        body.receiveShadow = true;

        const coreMat = new THREE.MeshBasicMaterial({
          color: tone.coreHex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const core = new THREE.Mesh(this.getCoreGeometry(halfLen, activeBarStyle), coreMat);

        const collarMat = this.getCollarMaterialForTone(tone);
        const collarA = new THREE.Mesh(this.sharedCollarGeo, collarMat);
        const collarB = new THREE.Mesh(this.sharedCollarGeo, collarMat);

        const finialMat = new THREE.MeshPhysicalMaterial({
          color: tone.litHex,
          emissive: new THREE.Color(tone.emissiveHex),
          emissiveIntensity: 0,
          roughness: 0.14,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          envMap: this.envTexture,
          envMapIntensity: 1.45,
        });
        const finialA = new THREE.Mesh(this.sharedFinialGeo, finialMat);
        const finialB = new THREE.Mesh(this.sharedFinialGeo, finialMat);

        const accentGroup = new THREE.Group();

        const impactFlash = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.impactStarTex,
            color: 0xfff2cc,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        impactFlash.visible = false;

        const makeRippleMesh = (hex: number) => {
          const m = new THREE.Mesh(
            this.sharedImpactRingGeo,
            new THREE.MeshBasicMaterial({
              color: hex,
              transparent: true,
              opacity: 0,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          m.rotation.x = Math.PI * 0.38;
          m.visible = false;
          return m;
        };
        const impactRippleA = makeRippleMesh(0xffe7a6);
        const impactRippleB = makeRippleMesh(tone.litHex);
        const impactRippleC = makeRippleMesh(0xffdfa0);

        const sparkleCount = 14;
        const spPos = new Float32Array(sparkleCount * 3);
        const spGeo = new THREE.BufferGeometry();
        spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
        const spMat = new THREE.PointsMaterial({
          map: this.impactStarTex,
          color: 0xffe8b0,
          size: 11.0,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const impactSparkles = new THREE.Points(spGeo, spMat);
        impactSparkles.visible = false;
        impactSparkles.frustumCulled = false;

        const phase = hashPhase(bar.id);
        const sparkleSeeds = Array.from({ length: sparkleCount }, (_, idx) => {
          const a = phase + idx * 0.91;
          return {
            vx: Math.cos(a) * (18 + (idx % 4) * 11),
            vy: 22 + (idx % 5) * 12,
            vz: Math.sin(a * 1.6) * 12,
          };
        });

        const wallWash = this.makeWallWashMesh(tone.emissiveHex);
        this.scene.add(wallWash);

        group.add(
          body,
          core,
          collarA,
          collarB,
          finialA,
          finialB,
          accentGroup,
          impactFlash,
          impactRippleA,
          impactRippleB,
          impactRippleC,
          impactSparkles
        );
        this.scene.add(group);
        entry = {
          group,
          body,
          core,
          collarA,
          collarB,
          finialA,
          finialB,
          accentGroup,
          pendantA: null,
          pendantB: null,
          impactFlash,
          impactRippleA,
          impactRippleB,
          impactRippleC,
          impactSparkles,
          sparkleSeeds,
          wallWash,
          material: bar.material,
          barStyle: activeBarStyle,
          toneId: tone.id,
          silent: !!bar.silent,
          cachedLen: -1,
          phase,
          lastLocalHitX: 0,
        };
        this.barMeshes.set(bar.id, entry);
      }

      const needsRebuild =
        entry.cachedLen !== qLen ||
        entry.material !== bar.material ||
        entry.barStyle !== activeBarStyle ||
        entry.toneId !== tone.id ||
        entry.silent !== !!bar.silent;

      if (needsRebuild) {
        entry.body.geometry = this.getBarGeometry(halfLen, halfThick, depth, activeBarStyle);
        entry.core.geometry = this.getCoreGeometry(halfLen, activeBarStyle);

        const showFerrules =
          !bar.silent && styleSpec.hasEndFerrule && activeBarStyle !== "artisan_marimba";
        entry.collarA.visible = showFerrules;
        entry.collarB.visible = showFerrules;
        entry.finialA.visible = showFerrules;
        entry.finialB.visible = showFerrules;

        if (showFerrules) {
          const collarX = Math.max(10, halfLen - 5.2);
          const collarR = Math.max(halfThick * 1.02, depth * 0.45);
          const ferruleLen =
            activeBarStyle === "celadon_porcelain" || activeBarStyle === "sculpted_brass"
              ? 6.2
              : 7.8;
          const archEndY = computeSmoothBarArchY(0.92, halfLen, activeBarStyle);
          const endSlope = computeSmoothBarArchSlope(0.92, halfLen, activeBarStyle);

          entry.collarA.scale.set(collarR, ferruleLen, collarR);
          entry.collarA.position.set(-collarX, archEndY, 0);
          entry.collarA.rotation.z = Math.PI * 0.5 - endSlope;

          entry.collarB.scale.set(collarR, ferruleLen, collarR);
          entry.collarB.position.set(collarX, archEndY, 0);
          entry.collarB.rotation.z = Math.PI * 0.5 + endSlope;

          const finialOut = halfLen + 0.6;
          const finialY = computeSmoothBarArchY(0.98, halfLen, activeBarStyle);
          entry.finialA.position.set(-finialOut, finialY, 0);
          entry.finialA.rotation.z = Math.PI * 0.5 - endSlope;
          entry.finialB.position.set(finialOut, finialY, 0);
          entry.finialB.rotation.z = -Math.PI * 0.5 + endSlope;

          const collarMat = this.getCollarMaterialForTone(tone);
          entry.collarA.material = collarMat;
          entry.collarB.material = collarMat;
        }

        const nextMat = bar.silent
          ? this.silentMaterial.clone()
          : this.createStyledBarMaterial(activeBarStyle, tone);
        (entry.body.material as THREE.Material).dispose();
        entry.body.material = nextMat;
        (entry.core.material as THREE.MeshBasicMaterial).color.setHex(tone.coreHex);
        const fMat = entry.finialA.material as THREE.MeshPhysicalMaterial;
        fMat.color.setHex(tone.litHex);
        fMat.emissive.setHex(tone.emissiveHex);
        (entry.wallWash.material as THREE.MeshBasicMaterial).color.setHex(tone.emissiveHex);

        this.rebuildBarAccents(
          entry,
          activeBarStyle,
          tone,
          halfLen,
          halfThick,
          depth,
          !!bar.silent
        );

        entry.cachedLen = qLen;
        entry.material = bar.material;
        entry.barStyle = activeBarStyle;
        entry.toneId = tone.id;
        entry.silent = !!bar.silent;
      }

      const isSel = selectedId === bar.id;
      const bodyMat = entry.body.material as THREE.MeshPhysicalMaterial;
      const finialMat = entry.finialA.material as THREE.MeshPhysicalMaterial;

      // Idle bars remain completely unlit; struck bar illuminates smoothly according to ImpactStyleId
      if (!bar.silent) {
        this.tmpColorA.setHex(tone.baseHex);
        this.tmpColorB.setHex(tone.litHex);
        const litBlend = activeImpactStyle === "zen_whisper" ? bulbEase * 0.36 : bulbEase * 0.54;
        bodyMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, litBlend);

        this.tmpColorA.setHex(tone.emissiveHex);
        this.tmpColorB.setHex(
          activeImpactStyle === "water_caustic"
            ? tone.litHex
            : activeImpactStyle === "kintsugi_bloom"
              ? 0xffb84d
              : 0xffd27a
        );
        bodyMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, pulseEnv.contactPeak * 0.55);
        const emissiveMul =
          activeImpactStyle === "kintsugi_bloom"
            ? 1.32
            : activeImpactStyle === "zen_whisper"
              ? 0.74
              : 1.08;
        bodyMat.emissiveIntensity = isSel
          ? Math.max(0.26, bulbEase * emissiveMul)
          : bulbEase * emissiveMul;
        finialMat.emissiveIntensity = bulbEase * 0.85;
      } else {
        bodyMat.emissive.setHex(0xc5a77c);
        bodyMat.emissiveIntensity = isSel ? 0.22 : 0;
        finialMat.emissiveIntensity = 0;
      }

      const coreMat = entry.core.material as THREE.MeshBasicMaterial;
      const coreStrength = activeImpactStyle === "kintsugi_bloom" ? 0.96 : 0.78;
      coreMat.opacity = bar.silent ? 0 : bulbEase > 0.01 ? bulbEase * coreStrength : 0;

      if (entry.pendantA && entry.pendantB) {
        const sway =
          Math.sin(this.clock * 1.6 + entry.phase) * 0.05 +
          Math.sin(this.clock * 14 + entry.phase) * bulbEase * 0.24;
        entry.pendantA.rotation.z = sway;
        entry.pendantB.rotation.z = -sway * 0.92;
      }

      // Localized Impact-Point Lighting Effects tailored to activeImpactStyle
      if (!bar.silent && (pulseEnv.active || bulbEase > 0.03)) {
        if (impactState) {
          const projX = computeLocalHitX(
            bar.ax,
            bar.ay,
            bar.bx,
            bar.by,
            impactState.hitX,
            impactState.hitY
          );
          entry.lastLocalHitX = flippedDir ? -projX : projX;
        }
        const hitXLocal = entry.lastLocalHitX;
        const uHit = Math.max(-0.92, Math.min(0.92, hitXLocal / Math.max(12, halfLen)));
        const strikeY = computeSmoothBarArchY(uHit, halfLen, activeBarStyle) + halfThick * 1.18 + 1.4;

        // 1. Contact starburst flare
        const flashPower = Math.max(pulseEnv.contactPeak, bulbEase * 0.6);
        const flashMat = entry.impactFlash.material as THREE.SpriteMaterial;
        flashMat.color.setHex(
          activeImpactStyle === "water_caustic"
            ? tone.litHex
            : activeImpactStyle === "kintsugi_bloom"
              ? 0xffd27a
              : activeImpactStyle === "zen_whisper"
                ? 0xeef4ff
                : 0xfff2cc
        );
        const flashGain = activeImpactStyle === "zen_whisper" ? 0.56 : 0.96;
        entry.impactFlash.visible = flashPower > 0.02;
        entry.impactFlash.position.set(hitXLocal, strikeY + 1.2, depth * 0.34);
        const flashScale =
          (activeImpactStyle === "zen_whisper" ? 22 : 28) + flashPower * 42;
        entry.impactFlash.scale.set(flashScale * 1.5, flashScale * 1.0, 1);
        flashMat.opacity = Math.min(1.0, flashPower * flashGain);

        // 2. Concentric acoustic wave rings
        const ripProg = pulseEnv.active ? pulseEnv.rippleProgress : 1 - bulbEase;
        const ripAlpha = pulseEnv.active ? pulseEnv.rippleAlpha : bulbEase * 0.56;
        const matA = entry.impactRippleA.material as THREE.MeshBasicMaterial;
        const matB = entry.impactRippleB.material as THREE.MeshBasicMaterial;
        const matC = entry.impactRippleC.material as THREE.MeshBasicMaterial;

        if (activeImpactStyle === "water_caustic") {
          matA.color.setHex(tone.litHex);
          matB.color.setHex(0xc8f2ff);
          matC.color.setHex(tone.litHex);
        } else if (activeImpactStyle === "kintsugi_bloom") {
          matA.color.setHex(0xffc966);
          matB.color.setHex(0xffe6a6);
          matC.color.setHex(0xff9c38);
        } else if (activeImpactStyle === "zen_whisper") {
          matA.color.setHex(0xeaf0fa);
        } else {
          matA.color.setHex(0xffe7a6);
          matB.color.setHex(tone.litHex);
          matC.color.setHex(0xffdfa0);
        }

        if (ripAlpha > 0.02) {
          const ringReach = activeImpactStyle === "water_caustic" ? 56 : 46;
          entry.impactRippleA.visible = true;
          entry.impactRippleA.position.set(hitXLocal, strikeY + 1.2, 1.5);
          const rA = 11 + ripProg * ringReach;
          entry.impactRippleA.scale.set(rA, rA, 1);
          matA.opacity = ripAlpha * (activeImpactStyle === "zen_whisper" ? 0.68 : 0.9);

          const multiRing = activeImpactStyle !== "zen_whisper";
          entry.impactRippleB.visible = multiRing && ripProg > 0.06;
          entry.impactRippleB.position.set(hitXLocal, strikeY + 1.6, 1.8);
          const rB = 8 + Math.max(0, ripProg - 0.06) * (ringReach * 0.74);
          entry.impactRippleB.scale.set(rB, rB, 1);
          matB.opacity = ripAlpha * 0.66;

          entry.impactRippleC.visible = multiRing && ripProg > 0.14;
          entry.impactRippleC.position.set(hitXLocal, strikeY + 2.0, 2.0);
          const rC = 5 + Math.max(0, ripProg - 0.14) * (ringReach * 0.5);
          entry.impactRippleC.scale.set(rC, rC, 1);
          matC.opacity = ripAlpha * 0.5;
        } else {
          entry.impactRippleA.visible = false;
          entry.impactRippleB.visible = false;
          entry.impactRippleC.visible = false;
        }

        // 3. Rising impact sparkles (suppressed in serene Zen Whisper mode)
        if (
          activeImpactStyle !== "zen_whisper" &&
          pulseEnv.active &&
          pulseEnv.sparkleAlpha > 0.02 &&
          impactState
        ) {
          entry.impactSparkles.visible = true;
          const tSec = impactState.age;
          const posAttr = entry.impactSparkles.geometry.getAttribute(
            "position"
          ) as THREE.BufferAttribute;
          const spMat = entry.impactSparkles.material as THREE.PointsMaterial;
          spMat.color.setHex(
            activeImpactStyle === "water_caustic"
              ? tone.litHex
              : activeImpactStyle === "kintsugi_bloom"
                ? 0xffbe54
                : 0xffe8b0
          );
          for (let i = 0; i < entry.sparkleSeeds.length; i++) {
            const sd = entry.sparkleSeeds[i];
            const ease = 1 - Math.exp(-tSec * 3.4);
            posAttr.setXYZ(
              i,
              hitXLocal + sd.vx * ease * 1.25,
              strikeY + sd.vy * ease * 1.2,
              sd.vz * ease + 2.5
            );
          }
          posAttr.needsUpdate = true;
          spMat.opacity = pulseEnv.sparkleAlpha * 0.92;
        } else {
          entry.impactSparkles.visible = false;
        }
      } else {
        entry.impactFlash.visible = false;
        entry.impactRippleA.visible = false;
        entry.impactRippleB.visible = false;
        entry.impactRippleC.visible = false;
        entry.impactSparkles.visible = false;
      }

      // Soft, restrained backwall glow tinted strictly to the struck bar's color
      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (!bar.silent && bulbEase > 0.03) {
        entry.wallWash.visible = true;
        entry.wallWash.position.set(midX, -midY, BACKWALL_Z + 0.9);
        entry.wallWash.rotation.z = -angle;
        const wx = Math.max(135, len * 2.1) * (0.85 + bulbEase * 0.16);
        const wy = Math.max(105, len * 1.55) * (0.85 + bulbEase * 0.16);
        entry.wallWash.scale.set(wx, wy, 1);
        washMat.opacity = bulbEase * 0.2;

        this.activeLampCandidates.push({
          x: midX,
          y: -midY,
          color: tone.emissiveHex,
          power: bulbEase * 1.9,
          radius: 235,
        });
      } else {
        entry.wallWash.visible = false;
      }

      const bob = Math.sin(this.clock * 1.25 + entry.phase) * 0.7;
      entry.group.position.set(midX, -midY - flex * 0.55, (isSel ? 5 : 0) + bob);
      entry.group.rotation.z = -angle;
      entry.group.scale.set(1 + flexGlow * 0.02, 1 - flexGlow * 0.1, 1 + bulbEase * 0.035);
    }

    for (const [id, entry] of this.barMeshes.entries()) {
      if (!alive.has(id)) {
        this.disposeBarEntry(entry);
        this.barMeshes.delete(id);
        this.barImpactStates.delete(id);
      }
    }
  }

  private disposeBarEntry(entry: BarMeshEntry): void {
    this.scene.remove(entry.group);
    this.scene.remove(entry.wallWash);
    (entry.body.material as THREE.Material).dispose();
    (entry.core.material as THREE.Material).dispose();
    (entry.finialA.material as THREE.Material).dispose();
    (entry.impactFlash.material as THREE.Material).dispose();
    (entry.impactRippleA.material as THREE.Material).dispose();
    (entry.impactRippleB.material as THREE.Material).dispose();
    (entry.impactRippleC.material as THREE.Material).dispose();
    entry.impactSparkles.geometry.dispose();
    (entry.impactSparkles.material as THREE.Material).dispose();
    (entry.wallWash.material as THREE.Material).dispose();
    this.disposeAccentChildren(entry.accentGroup);
  }

  private syncBumpers(bumpers: BumperPiece[]): void {
    const hwId = this.activeStyle.hardwareStyle;
    const hw = HARDWARE_STYLE_SPECS[hwId];
    const hwMaps = this.pbrBank.get(hw.textureKind);

    const alive = new Set<string>();
    for (const bmp of bumpers) {
      alive.add(bmp.id);
      let entry = this.bumperMeshes.get(bmp.id);
      if (!entry) {
        const group = new THREE.Group();
        const collar = new THREE.Mesh(
          buildSmoothBumperHousingGeometry(bmp.radius),
          new THREE.MeshPhysicalMaterial({
            color: hw.railPrimaryHex,
            map: hwMaps.map,
            roughnessMap: hwMaps.roughnessMap,
            bumpMap: hwMaps.bumpMap,
            bumpScale: 0.16,
            roughness: Math.min(0.88, hw.roughness + 0.25),
            metalness: Math.max(0.18, hw.metalness * 0.85),
            clearcoat: hw.clearcoat,
            envMap: this.envTexture,
            envMapIntensity: 1.25,
          })
        );
        collar.castShadow = true;

        const dome = new THREE.Mesh(
          buildSmoothBumperDomeGeometry(bmp.radius),
          new THREE.MeshPhysicalMaterial({
            color: hw.domeHex,
            map: hwMaps.map,
            roughnessMap: hwMaps.roughnessMap,
            bumpMap: hwMaps.bumpMap,
            bumpScale: 0.12,
            roughness: 0.36,
            metalness: hwId === "atelier_brass" ? 0.12 : 0.08,
            clearcoat: 0.92,
            clearcoatRoughness: 0.08,
            emissive: new THREE.Color(hw.collarHex),
            emissiveIntensity: 0.04,
            envMap: this.envTexture,
            envMapIntensity: 1.38,
          })
        );
        dome.position.z = 2.0;
        dome.castShadow = true;

        const ringTube = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(7, bmp.radius * 0.96), 0.9, 12, 40),
          new THREE.MeshBasicMaterial({
            color: hw.collarHex,
            transparent: true,
            opacity: 0.3,
          })
        );
        ringTube.position.z = 4.6;

        const wallWash = this.makeWallWashMesh(hw.collarHex);
        this.scene.add(wallWash);

        group.add(collar, dome, ringTube);
        this.scene.add(group);
        entry = { group, collar, dome, ringTube, wallWash, hardwareStyle: hwId };
        this.bumperMeshes.set(bmp.id, entry);
      }

      if (entry.hardwareStyle !== hwId) {
        const cMat = entry.collar.material as THREE.MeshPhysicalMaterial;
        cMat.color.setHex(hw.railPrimaryHex);
        cMat.map = hwMaps.map;
        cMat.roughnessMap = hwMaps.roughnessMap;
        cMat.bumpMap = hwMaps.bumpMap;
        cMat.metalness = Math.max(0.18, hw.metalness * 0.85);
        cMat.roughness = Math.min(0.88, hw.roughness + 0.25);
        cMat.needsUpdate = true;

        const dMat = entry.dome.material as THREE.MeshPhysicalMaterial;
        dMat.map = hwMaps.map;
        dMat.roughnessMap = hwMaps.roughnessMap;
        dMat.bumpMap = hwMaps.bumpMap;
        dMat.emissive.setHex(hw.collarHex);
        dMat.needsUpdate = true;

        (entry.ringTube.material as THREE.MeshBasicMaterial).color.setHex(hw.collarHex);
        (entry.wallWash.material as THREE.MeshBasicMaterial).color.setHex(hw.collarHex);
        entry.hardwareStyle = hwId;
      }

      const pulse = bmp.pulse ?? 0;
      const bulb = pulse > 0 ? Math.pow(pulse, 0.72) : 0;
      const p = 1 + pulse * 0.08;
      entry.group.position.set(bmp.x, -bmp.y, 0);
      entry.group.scale.set(p, p, 1 - pulse * 0.14);

      const domeMat = entry.dome.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(hw.domeHex);
      this.tmpColorB.setHex(hw.domeLitHex);
      domeMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.85);
      domeMat.emissiveIntensity = 0.04 + bulb * 0.85;

      (entry.ringTube.material as THREE.MeshBasicMaterial).opacity = 0.24 + bulb * 0.56;

      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (bulb > 0.02) {
        entry.wallWash.visible = true;
        entry.wallWash.position.set(bmp.x, -bmp.y, BACKWALL_Z + 0.9);
        const ws = bmp.radius * 9.5 * (0.84 + bulb * 0.2);
        entry.wallWash.scale.set(ws, ws, 1);
        washMat.opacity = bulb * 0.18;

        this.activeLampCandidates.push({
          x: bmp.x,
          y: -bmp.y,
          color: hw.collarHex,
          power: bulb * 1.6,
          radius: 220,
        });
      } else {
        entry.wallWash.visible = false;
      }
    }

    for (const [id, entry] of this.bumperMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.wallWash);
        entry.collar.geometry.dispose();
        (entry.collar.material as THREE.Material).dispose();
        entry.dome.geometry.dispose();
        (entry.dome.material as THREE.Material).dispose();
        entry.ringTube.geometry.dispose();
        (entry.ringTube.material as THREE.Material).dispose();
        (entry.wallWash.material as THREE.Material).dispose();
        this.bumperMeshes.delete(id);
      }
    }
  }

  private syncSplitters(splitters: SplitterPiece[], dt: number): void {
    const hwId = this.activeStyle.hardwareStyle;
    const hw = HARDWARE_STYLE_SPECS[hwId];
    const lensMaps = this.pbrBank.get(hwId === "porcelain_jade" ? "jade" : "crystal");

    const alive = new Set<string>();
    for (const spl of splitters) {
      alive.add(spl.id);
      let entry = this.splitterMeshes.get(spl.id);
      if (!entry) {
        const group = new THREE.Group();
        const geo = buildSmoothPrismLensGeometry(spl.radius);
        const crystal = new THREE.Mesh(
          geo,
          new THREE.MeshPhysicalMaterial({
            color: hw.prismHex,
            map: lensMaps.map,
            roughnessMap: lensMaps.roughnessMap,
            bumpMap: lensMaps.bumpMap,
            bumpScale: 0.1,
            roughness: hwId === "frosted_crystal" ? 0.56 : 0.24,
            metalness: hwId === "obsidian_gold" ? 0.25 : 0.08,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
            iridescence: hwId === "frosted_crystal" ? 0.85 : 0.35,
            emissive: new THREE.Color(hw.prismHex),
            emissiveIntensity: 0.06,
            transparent: hwId !== "obsidian_gold",
            opacity: hwId === "obsidian_gold" ? 0.98 : 0.88,
            envMap: this.envTexture,
            envMapIntensity: 1.48,
          })
        );
        crystal.castShadow = true;

        const wallWash = this.makeWallWashMesh(hw.prismLitHex);
        this.scene.add(wallWash);

        group.add(crystal);
        this.scene.add(group);
        entry = { group, crystal, wallWash, hardwareStyle: hwId };
        this.splitterMeshes.set(spl.id, entry);
      }

      if (entry.hardwareStyle !== hwId) {
        const cMat = entry.crystal.material as THREE.MeshPhysicalMaterial;
        cMat.map = lensMaps.map;
        cMat.roughnessMap = lensMaps.roughnessMap;
        cMat.bumpMap = lensMaps.bumpMap;
        cMat.roughness = hwId === "frosted_crystal" ? 0.56 : 0.24;
        cMat.metalness = hwId === "obsidian_gold" ? 0.25 : 0.08;
        cMat.iridescence = hwId === "frosted_crystal" ? 0.85 : 0.35;
        cMat.emissive.setHex(hw.prismHex);
        cMat.transparent = hwId !== "obsidian_gold";
        cMat.opacity = hwId === "obsidian_gold" ? 0.98 : 0.88;
        cMat.needsUpdate = true;
        (entry.wallWash.material as THREE.MeshBasicMaterial).color.setHex(hw.prismLitHex);
        entry.hardwareStyle = hwId;
      }

      const pulse = spl.pulse ?? 0;
      const bulb = pulse > 0 ? Math.pow(pulse, 0.72) : 0;
      const p = 1 + pulse * 0.1;
      entry.group.position.set(spl.x, -spl.y, 2);
      entry.group.scale.set(p, p, p);
      entry.crystal.rotation.y += dt * 0.65;

      const cMat = entry.crystal.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(hw.prismHex);
      this.tmpColorB.setHex(hw.prismLitHex);
      cMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.8);
      cMat.emissiveIntensity = 0.06 + bulb * 0.78;

      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (bulb > 0.02) {
        entry.wallWash.visible = true;
        entry.wallWash.position.set(spl.x, -spl.y, BACKWALL_Z + 0.9);
        const ws = spl.radius * 9.0 * (0.85 + bulb * 0.2);
        entry.wallWash.scale.set(ws, ws * 0.85, 1);
        washMat.opacity = bulb * 0.18;

        this.activeLampCandidates.push({
          x: spl.x,
          y: -spl.y,
          color: hw.prismLitHex,
          power: bulb * 1.5,
          radius: 220,
        });
      } else {
        entry.wallWash.visible = false;
      }
    }

    for (const [id, entry] of this.splitterMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.wallWash);
        entry.crystal.geometry.dispose();
        (entry.crystal.material as THREE.Material).dispose();
        (entry.wallWash.material as THREE.Material).dispose();
        this.splitterMeshes.delete(id);
      }
    }
  }

  private syncEmitters(emitters: Emitter[], dt: number): void {
    const hwId = this.activeStyle.hardwareStyle;
    const hw = HARDWARE_STYLE_SPECS[hwId];
    const alive = new Set<string>();
    for (const em of emitters) {
      alive.add(em.id);
      let entry = this.emitterMeshes.get(em.id);
      if (!entry) {
        const group = new THREE.Group();
        const bezel = new THREE.Mesh(
          buildSmoothBumperHousingGeometry(14.2),
          this.brassMat
        );
        bezel.castShadow = true;

        const face = new THREE.Mesh(
          new THREE.CylinderGeometry(10.5, 10.5, 10.6, 32),
          new THREE.MeshPhysicalMaterial({
            color: hw.emitterFaceHex,
            roughness: 0.32,
            clearcoat: 0.6,
            envMap: this.envTexture,
            envMapIntensity: 1.1,
          })
        );
        face.rotation.x = Math.PI * 0.5;

        const spinRing = new THREE.Mesh(
          new THREE.TorusGeometry(18.5, 0.8, 10, 48, Math.PI * 1.35),
          new THREE.MeshBasicMaterial({
            color: hw.collarHex,
            transparent: true,
            opacity: 0.52,
          })
        );
        spinRing.position.z = 3;

        const core = new THREE.Mesh(
          new THREE.SphereGeometry(4.2, 22, 16),
          new THREE.MeshPhysicalMaterial({
            color: hw.domeLitHex,
            roughness: 0.16,
            clearcoat: 0.9,
            emissive: new THREE.Color(hw.collarHex),
            emissiveIntensity: 0.24,
            envMap: this.envTexture,
            envMapIntensity: 1.35,
          })
        );
        core.position.z = 5.2;

        group.add(bezel, face, spinRing, core);
        this.scene.add(group);
        entry = { group, bezel, face, spinRing, core, hardwareStyle: hwId };
        this.emitterMeshes.set(em.id, entry);
      }

      if (entry.hardwareStyle !== hwId) {
        (entry.face.material as THREE.MeshPhysicalMaterial).color.setHex(hw.emitterFaceHex);
        (entry.spinRing.material as THREE.MeshBasicMaterial).color.setHex(hw.collarHex);
        const coreMat = entry.core.material as THREE.MeshPhysicalMaterial;
        coreMat.color.setHex(hw.domeLitHex);
        coreMat.emissive.setHex(hw.collarHex);
        entry.hardwareStyle = hwId;
      }

      const pulse = em.pulse ?? 0;
      const p = 1 + pulse * 0.08;
      entry.group.position.set(em.x, -em.y, 2);
      entry.group.scale.set(p, p, 1);
      entry.spinRing.rotation.z -= dt * (0.95 + pulse * 3.8);
      (entry.core.material as THREE.MeshPhysicalMaterial).emissiveIntensity =
        0.2 + pulse * 0.9;
    }

    for (const [id, entry] of this.emitterMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        entry.bezel.geometry.dispose();
        entry.face.geometry.dispose();
        (entry.face.material as THREE.Material).dispose();
        entry.spinRing.geometry.dispose();
        (entry.spinRing.material as THREE.Material).dispose();
        entry.core.geometry.dispose();
        (entry.core.material as THREE.Material).dispose();
        this.emitterMeshes.delete(id);
      }
    }
  }

  private syncRings(rings: ResonanceRing[]): void {
    const hw = HARDWARE_STYLE_SPECS[this.activeStyle.hardwareStyle];
    const alive = new Set<string>();
    for (const r of rings) {
      alive.add(r.id);
      let entry = this.ringMeshes.get(r.id);
      if (!entry) {
        const group = new THREE.Group();
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(r.radius, 3.0, 16, 48),
          new THREE.MeshPhysicalMaterial({
            color: hw.collarHex,
            roughness: 0.28,
            metalness: 0.78,
            clearcoat: 0.4,
            emissive: new THREE.Color(hw.collarHex),
            emissiveIntensity: 0.04,
            envMap: this.envTexture,
            envMapIntensity: 1.35,
          })
        );
        torus.castShadow = true;
        const core = new THREE.Mesh(
          new THREE.CircleGeometry(r.radius - 3, 36),
          new THREE.MeshBasicMaterial({
            color: hw.domeLitHex,
            transparent: true,
            opacity: 0.06,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const wallWash = this.makeWallWashMesh(hw.domeLitHex);
        this.scene.add(wallWash);
        group.add(torus, core);
        this.scene.add(group);
        entry = { group, torus, core, wallWash };
        this.ringMeshes.set(r.id, entry);
      }
      entry.group.position.set(r.x, -r.y, 0);
      const charge = Math.max(0, Math.min(1, r.charge));
      const tMat = entry.torus.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(hw.collarHex);
      this.tmpColorB.setHex(hw.domeLitHex);
      tMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, charge * 0.85);
      tMat.emissive.setHex(hw.collarHex);
      tMat.emissiveIntensity = 0.04 + charge * 0.85;
      (entry.core.material as THREE.MeshBasicMaterial).opacity = 0.05 + charge * 0.22;

      if (charge > 0.04) {
        entry.wallWash.visible = true;
        entry.wallWash.position.set(r.x, -r.y, BACKWALL_Z + 0.9);
        const ws = r.radius * 6.0;
        entry.wallWash.scale.set(ws, ws, 1);
        (entry.wallWash.material as THREE.MeshBasicMaterial).opacity = charge * 0.18;

        this.activeLampCandidates.push({
          x: r.x,
          y: -r.y,
          color: hw.domeLitHex,
          power: charge * 1.5,
          radius: 220,
        });
      } else {
        entry.wallWash.visible = false;
      }
    }

    for (const [id, entry] of this.ringMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.wallWash);
        entry.torus.geometry.dispose();
        (entry.torus.material as THREE.Material).dispose();
        entry.core.geometry.dispose();
        (entry.core.material as THREE.Material).dispose();
        (entry.wallWash.material as THREE.Material).dispose();
        this.ringMeshes.delete(id);
      }
    }
  }

  private configureMarbleSubparts(entry: MarbleMeshEntry, style: BallStyleId): void {
    const isChrome = style === "obsidian_chrome";
    const isMurano = style === "murano_orb";
    const isKintsugi = style === "kintsugi_pearl";
    const isGold = style === "brushed_gold";
    const isOpal = style === "celestial_opal";

    entry.seamRing.visible = isChrome || isKintsugi || isGold;
    entry.coreMedallion.visible = isChrome;
    entry.coreBezel.visible = isChrome;
    entry.coreBezelBack.visible = isChrome;
    for (const dot of entry.inlayDots) dot.visible = isChrome;
    entry.innerPearl.visible = isMurano;
    entry.haloRing.visible = isOpal;

    const rimMat = entry.rimSprite.material as THREE.SpriteMaterial;
    rimMat.color.setHex(
      isMurano
        ? 0xffe4b2
        : isKintsugi
          ? 0xf0c874
          : isGold
            ? 0xffe8a8
            : style === "jade_marble"
              ? 0x9cf0cc
              : isOpal
                ? 0xe8d8ff
                : 0xd6dfff
    );
    entry.ballStyle = style;
  }

  /**
   * Multi-craft Physical Percussion Ball & Motion Trail — supports all 6 BallStyleIds
   * and all 5 TrailStyleIds seamlessly in real time.
   */
  private syncMarbles(marbles: Marble[], alpha: number, dt: number): void {
    const ballStyle = this.activeStyle.ballStyle;
    const trailStyle = this.activeStyle.trailStyle;

    const alive = new Set<number>();
    for (const m of marbles) {
      alive.add(m.id);
      let entry = this.marbleMeshes.get(m.id);
      if (!entry) {
        const group = new THREE.Group();
        const bodySpin = new THREE.Group();

        const sphere = new THREE.Mesh(this.sharedMarbleGeo, this.marbleMat);
        sphere.castShadow = true;
        sphere.receiveShadow = true;

        const seamRing = new THREE.Mesh(this.sharedMarbleSeamGeo, this.marbleSeamMat);
        seamRing.rotation.x = Math.PI * 0.5;

        const coreMedallion = new THREE.Mesh(
          this.sharedMarbleCoreGeo,
          this.marbleCoreMat.clone()
        );
        coreMedallion.rotation.x = Math.PI * 0.5;

        const coreBezel = new THREE.Mesh(this.sharedMarbleBezelGeo, this.collarBrassMat);
        coreBezel.position.z = 8.15;
        const coreBezelBack = new THREE.Mesh(this.sharedMarbleBezelGeo, this.collarBrassMat);
        coreBezelBack.position.z = -8.15;

        const inlayDots: THREE.Mesh[] = [];
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          const dot = new THREE.Mesh(this.sharedMarbleInlayGeo, this.marbleInlayMat);
          dot.position.set(Math.cos(ang) * 8.55, Math.sin(ang) * 8.55, 0);
          inlayDots.push(dot);
          bodySpin.add(dot);
        }

        // Luminous warm amber inner pearl for Murano Dew Orb
        const innerPearl = new THREE.Mesh(
          this.sharedMarbleInnerPearlGeo,
          new THREE.MeshPhysicalMaterial({
            color: 0xffdf9e,
            emissive: new THREE.Color(0xf5a942),
            emissiveIntensity: 0.65,
            roughness: 0.14,
            metalness: 0.15,
            clearcoat: 1.0,
            envMap: this.envTexture,
            envMapIntensity: 1.2,
          })
        );
        innerPearl.visible = false;

        // Smooth golden floating orbital halo for Moonstone Opal
        const haloRing = new THREE.Mesh(this.sharedMarbleHaloGeo, this.marbleHaloMat);
        haloRing.rotation.x = 1.08;
        haloRing.visible = false;

        bodySpin.add(sphere, seamRing, coreMedallion, coreBezel, coreBezelBack, innerPearl);

        const rimSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.softDot,
            color: 0xd6dfff,
            transparent: true,
            opacity: 0.16,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        rimSprite.scale.set(22, 22, 1);

        // Ribbon trail buffer (accommodates single or twin parallel wake: up to 13 segs * 2 ribbons * 6 verts)
        const maxVerts = 13 * 2 * 6;
        const posArr = new Float32Array(maxVerts * 3);
        const colArr = new Float32Array(maxVerts * 3);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
        trailGeo.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
        const trailMesh = new THREE.Mesh(
          trailGeo,
          new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        trailMesh.frustumCulled = false;
        this.scene.add(trailMesh);

        // Soft glowing stardust droplets trail (for stardust_mist)
        const dotGeo = new THREE.BufferGeometry();
        dotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(14 * 3), 3));
        dotGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(14 * 3), 3));
        const trailDots = new THREE.Points(
          dotGeo,
          new THREE.PointsMaterial({
            map: this.softDot,
            vertexColors: true,
            size: 11.5,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        trailDots.frustumCulled = false;
        trailDots.visible = false;
        this.scene.add(trailDots);

        group.add(bodySpin, haloRing, rimSprite);
        this.scene.add(group);
        entry = {
          group,
          bodySpin,
          sphere,
          seamRing,
          coreMedallion,
          coreBezel,
          coreBezelBack,
          inlayDots,
          innerPearl,
          haloRing,
          rimSprite,
          trailMesh,
          trailDots,
          ballStyle,
        };
        this.configureMarbleSubparts(entry, ballStyle);
        this.marbleMeshes.set(m.id, entry);
      }

      if (entry.ballStyle !== ballStyle) {
        this.configureMarbleSubparts(entry, ballStyle);
      }

      const ix = m.prevX + (m.x - m.prevX) * alpha;
      const iy = m.prevY + (m.y - m.prevY) * alpha;
      entry.group.position.set(ix, -iy, 2.5);

      const sScale = m.radius / 8;
      const pulse = Math.max(0, Math.min(1, m.squash ?? 0));
      entry.bodySpin.scale.setScalar(sScale);
      entry.bodySpin.rotation.z -= (m.vx * dt) / Math.max(4, m.radius);
      entry.bodySpin.rotation.x += (m.vy * dt * 0.22) / Math.max(4, m.radius);

      if (entry.haloRing.visible) {
        entry.haloRing.scale.setScalar(sScale);
        entry.haloRing.rotation.z += dt * 1.65;
        entry.haloRing.rotation.y = Math.sin(this.clock * 1.4 + m.id) * 0.35;
      }

      if (entry.innerPearl.visible) {
        const pMat = entry.innerPearl.material as THREE.MeshPhysicalMaterial;
        pMat.emissiveIntensity = 0.55 + pulse * 0.8;
      }

      const coreMat = entry.coreMedallion.material as THREE.MeshPhysicalMaterial;
      coreMat.emissiveIntensity = 0.16 + pulse * 0.65;
      entry.rimSprite.scale.setScalar(sScale * (21 + pulse * 6));
      (entry.rimSprite.material as THREE.SpriteMaterial).opacity = 0.14 + pulse * 0.24;

      // Update motion trail according to active TrailStyleId
      const pts = m.trail;
      const maxPts = 14;
      const sampleCount = Math.min(maxPts, pts.length + 1);
      if (sampleCount >= 2) {
        const startIdx = Math.max(0, pts.length - (maxPts - 1));
        const sampled: Array<{ x: number; y: number }> = [];
        for (let i = 0; i < sampleCount; i++) {
          const isHead = i === sampleCount - 1;
          const p = isHead ? { x: ix, y: iy } : pts[startIdx + i];
          sampled.push({ x: p.x, y: -p.y });
        }

        if (trailStyle === "stardust_mist") {
          entry.trailMesh.visible = false;
          entry.trailDots.visible = true;
          const dPos = entry.trailDots.geometry.getAttribute("position") as THREE.BufferAttribute;
          const dCol = entry.trailDots.geometry.getAttribute("color") as THREE.BufferAttribute;
          for (let i = 0; i < sampleCount; i++) {
            const f = i / Math.max(1, sampleCount - 1);
            const jitter = Math.sin(i * 2.7 + m.id) * (1 - f) * 3.0;
            dPos.setXYZ(i, sampled[i].x + jitter, sampled[i].y, 1.5);
            const glow = f * f;
            dCol.setXYZ(i, 1.0 * glow, 0.92 * glow, 0.78 * glow);
          }
          entry.trailDots.geometry.setDrawRange(0, sampleCount);
          dPos.needsUpdate = true;
          dCol.needsUpdate = true;
        } else {
          entry.trailDots.visible = false;
          entry.trailMesh.visible = true;
          const tMat = entry.trailMesh.material as THREE.MeshBasicMaterial;
          tMat.opacity =
            trailStyle === "minimal_pure"
              ? 0.24
              : trailStyle === "gold_calligraphy"
                ? 0.52
                : 0.44;

          const posAttr = entry.trailMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
          const colAttr = entry.trailMesh.geometry.getAttribute("color") as THREE.BufferAttribute;
          const segCount = sampleCount - 1;
          let vIdx = 0;

          const pushRibbon = (
            lateralOffset: number,
            widthScale: number,
            rgbTail: [number, number, number],
            rgbHead: [number, number, number]
          ) => {
            for (let i = 0; i < segCount; i++) {
              const p0 = sampled[i];
              const p1 = sampled[i + 1];
              const ddx = p1.x - p0.x;
              const ddy = p1.y - p0.y;
              const dlen = Math.max(0.001, Math.hypot(ddx, ddy));
              const nx = -ddy / dlen;
              const ny = ddx / dlen;

              const f0 = i / segCount;
              const f1 = (i + 1) / segCount;
              const w0 =
                trailStyle === "gold_calligraphy"
                  ? (0.5 + Math.sin(f0 * Math.PI * 0.88) * 5.6) * widthScale
                  : (0.45 + f0 * f0 * 5.0) * widthScale;
              const w1 =
                trailStyle === "gold_calligraphy"
                  ? (0.5 + Math.sin(f1 * Math.PI * 0.88) * 5.6) * widthScale
                  : (0.45 + f1 * f1 * 5.0) * widthScale;

              const a0 = f0 * f0 * 0.92;
              const a1 = f1 * f1 * 0.92;
              const r0 = (rgbTail[0] + (rgbHead[0] - rgbTail[0]) * f0) * a0;
              const g0 = (rgbTail[1] + (rgbHead[1] - rgbTail[1]) * f0) * a0;
              const b0 = (rgbTail[2] + (rgbHead[2] - rgbTail[2]) * f0) * a0;
              const r1 = (rgbTail[0] + (rgbHead[0] - rgbTail[0]) * f1) * a1;
              const g1 = (rgbTail[1] + (rgbHead[1] - rgbTail[1]) * f1) * a1;
              const b1 = (rgbTail[2] + (rgbHead[2] - rgbTail[2]) * f1) * a1;

              const ox0 = p0.x + nx * lateralOffset * f0;
              const oy0 = p0.y + ny * lateralOffset * f0;
              const ox1 = p1.x + nx * lateralOffset * f1;
              const oy1 = p1.y + ny * lateralOffset * f1;

              const ax = ox0 + nx * w0;
              const ay = oy0 + ny * w0;
              const bx = ox0 - nx * w0;
              const by = oy0 - ny * w0;
              const cx = ox1 + nx * w1;
              const cy = oy1 + ny * w1;
              const dx2 = ox1 - nx * w1;
              const dy2 = oy1 - ny * w1;

              posAttr.setXYZ(vIdx, ax, ay, 1.4);
              colAttr.setXYZ(vIdx, r0, g0, b0);
              vIdx++;
              posAttr.setXYZ(vIdx, bx, by, 1.4);
              colAttr.setXYZ(vIdx, r0, g0, b0);
              vIdx++;
              posAttr.setXYZ(vIdx, cx, cy, 1.4);
              colAttr.setXYZ(vIdx, r1, g1, b1);
              vIdx++;

              posAttr.setXYZ(vIdx, bx, by, 1.4);
              colAttr.setXYZ(vIdx, r0, g0, b0);
              vIdx++;
              posAttr.setXYZ(vIdx, dx2, dy2, 1.4);
              colAttr.setXYZ(vIdx, r1, g1, b1);
              vIdx++;
              posAttr.setXYZ(vIdx, cx, cy, 1.4);
              colAttr.setXYZ(vIdx, r1, g1, b1);
              vIdx++;
            }
          };

          if (trailStyle === "prism_wake") {
            pushRibbon(3.6, 0.34, [0.52, 0.82, 1.0], [0.82, 0.96, 1.0]);
            pushRibbon(-3.6, 0.34, [0.82, 0.64, 1.0], [0.96, 0.86, 1.0]);
          } else if (trailStyle === "gold_calligraphy") {
            pushRibbon(0, 1.05, [0.82, 0.62, 0.28], [1.0, 0.92, 0.72]);
          } else if (trailStyle === "minimal_pure") {
            pushRibbon(0, 0.36, [0.76, 0.82, 0.92], [0.95, 0.97, 1.0]);
          } else {
            // silk_ribbon
            pushRibbon(0, 1.0, [0.68, 0.74, 1.0], [0.84, 0.88, 1.0]);
          }

          entry.trailMesh.geometry.setDrawRange(0, vIdx);
          posAttr.needsUpdate = true;
          colAttr.needsUpdate = true;
        }
      } else {
        entry.trailMesh.visible = false;
        entry.trailDots.visible = false;
      }
    }

    for (const [id, entry] of this.marbleMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.trailMesh);
        this.scene.remove(entry.trailDots);
        (entry.coreMedallion.material as THREE.Material).dispose();
        (entry.innerPearl.material as THREE.Material).dispose();
        (entry.rimSprite.material as THREE.Material).dispose();
        entry.trailMesh.geometry.dispose();
        (entry.trailMesh.material as THREE.Material).dispose();
        entry.trailDots.geometry.dispose();
        (entry.trailDots.material as THREE.Material).dispose();
        this.marbleMeshes.delete(id);
      }
    }
  }

  private syncLampLights(): void {
    if (this.activeLampCandidates.length > this.LAMP_LIGHT_COUNT) {
      this.activeLampCandidates.sort((a, b) => b.power - a.power);
    }
    for (let i = 0; i < this.LAMP_LIGHT_COUNT; i++) {
      const pl = this.lampLights[i];
      const cand = this.activeLampCandidates[i];
      if (cand && cand.power > 0.03) {
        pl.color.setHex(cand.color);
        pl.intensity = cand.power;
        pl.distance = cand.radius;
        pl.position.set(cand.x, cand.y, 18);
      } else {
        pl.intensity = 0;
      }
    }
  }

  private applyThemeState3D(
    state: ThemeTransitionState,
    dt: number,
    fx: number,
    fyThree: number,
    reactive?: WorldReactiveState
  ): void {
    const { fromTheme, toTheme, blend, isTransitioning, quality } = state;

    // 1. Mount / swap active 3D miniature world diorama & apply quality changes
    if (toTheme.id !== this.activeDiorama.id || quality !== this.activeQuality) {
      if (this.outgoingDiorama) {
        this.worldContainer.remove(this.outgoingDiorama.group);
        this.outgoingDiorama.dispose();
        this.outgoingDiorama = null;
      }
      if (quality !== this.activeQuality || !isTransitioning) {
        this.worldContainer.remove(this.activeDiorama.group);
        this.activeDiorama.dispose();
        this.outgoingDiorama = null;
      } else {
        this.outgoingDiorama = this.activeDiorama;
      }
      this.activeQuality = quality;
      this.renderer.setPixelRatio(
        this.isSoftwareGl || quality === "low"
          ? 1
          : Math.min(window.devicePixelRatio || 1, 2)
      );
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality === "high";
      this.activeDiorama = buildDioramaForWorld(toTheme.id, quality);
      this.worldContainer.add(this.activeDiorama.group);
    }

    // 2. Crossfade sky shaders and 3D world diorama opacities, disposing completed outgoing worlds
    if (this.outgoingDiorama && isTransitioning) {
      this.skyPlaneFrom.material = this.outgoingDiorama.backdropMaterial;
      this.outgoingDiorama.backdropMaterial.uniforms.uOpacity.value = 1;
      this.skyPlaneTo.material = this.activeDiorama.backdropMaterial;
      this.activeDiorama.backdropMaterial.uniforms.uOpacity.value = blend;
      this.skyPlaneTo.visible = true;
      this.outgoingDiorama.setOpacity(1 - blend);
      this.activeDiorama.setOpacity(blend);
      this.outgoingDiorama.update(dt, this.clock, fx, fyThree, this.audioEnergy, reactive);
    } else {
      if (this.outgoingDiorama) {
        this.worldContainer.remove(this.outgoingDiorama.group);
        this.outgoingDiorama.dispose();
        this.outgoingDiorama = null;
      }
      this.skyPlaneFrom.material = this.activeDiorama.backdropMaterial;
      this.activeDiorama.backdropMaterial.uniforms.uOpacity.value = 1;
      this.skyPlaneTo.visible = false;
      this.activeDiorama.setOpacity(1);
    }
    this.activeDiorama.update(dt, this.clock, fx, fyThree, this.audioEnergy, reactive);

    // 3. Smoothly interpolate 3D lighting rig, exposure, and marble readability
    const fl = fromTheme.lighting;
    const tl = toTheme.lighting;
    const lerpNum = (a: number, b: number) => a + (b - a) * blend;
    const lerpColor = (target: THREE.Color, aHex: number, bHex: number) => {
      this.tmpColorA.setHex(aHex);
      this.tmpColorB.setHex(bHex);
      target.copy(this.tmpColorA).lerp(this.tmpColorB, blend);
    };

    lerpColor(this.hemiLight.color, fl.hemiSkyHex, tl.hemiSkyHex);
    lerpColor(this.hemiLight.groundColor, fl.hemiGroundHex, tl.hemiGroundHex);
    this.hemiLight.intensity = lerpNum(fl.hemiIntensity, tl.hemiIntensity);

    lerpColor(this.sunLight.color, fl.sunHex, tl.sunHex);
    this.sunLight.intensity = lerpNum(fl.sunIntensity, tl.sunIntensity);

    lerpColor(this.rimLight.color, fl.rimHex, tl.rimHex);
    this.rimLight.intensity = lerpNum(fl.rimIntensity, tl.rimIntensity);

    lerpColor(this.warmLight.color, fl.warmHex, tl.warmHex);
    this.warmLight.intensity = lerpNum(fl.warmIntensity, tl.warmIntensity);

    const shMat = this.shadowPlane.material as THREE.ShadowMaterial;
    lerpColor(shMat.color, fl.shadowHex, tl.shadowHex);
    shMat.opacity = lerpNum(fl.shadowOpacity, tl.shadowOpacity);
    this.renderer.toneMappingExposure = lerpNum(fl.exposure, tl.exposure);

    // Preserve subtle brightness adaptation ONLY for default Obsidian Chrome ball style
    if (this.activeStyle.ballStyle === "obsidian_chrome") {
      const isBright = toTheme.readability.luminance === "bright";
      this.tmpColorA.setHex(isBright ? 0x626b7e : 0xcad2df);
      this.marbleMat.color.lerp(this.tmpColorA, 0.25);
    }
  }

  /* -------------------------------------------------------------- */
  /*  Curved Dual-Support Rails                                     */
  /* -------------------------------------------------------------- */

  private syncRails(rails: TransferRailPiece[], selectedId: string | null): void {
    const hwId = this.activeStyle.hardwareStyle;
    const hw = HARDWARE_STYLE_SPECS[hwId];
    const alive = new Set<string>();
    for (const rail of rails) {
      alive.add(rail.id);
      const rSpacing = Math.max(9, Math.min(14.5, rail.railSpacing || 12.8));
      const bSpacing = Math.max(24, Math.min(96, rail.bridgeSpacing || 52));
      const sig = `${hwId}_${rail.variant}_${rail.armLength.toFixed(1)}_${rail.openingAngle.toFixed(1)}_${rail.curvature.toFixed(2)}_${rail.slopeBias.toFixed(2)}_${rSpacing.toFixed(1)}_${bSpacing.toFixed(0)}_${rail.flipped ? 1 : 0}`;
      let entry = this.railMeshes.get(rail.id);

      if (!entry || entry.sig !== sig) {
        if (entry) {
          this.scene.remove(entry.group);
          this.scene.remove(entry.wallWash);
          entry.frontMesh.geometry.dispose();
          entry.backMesh.geometry.dispose();
          entry.frontStrip.geometry.dispose();
          entry.backStrip.geometry.dispose();
          (entry.frontMesh.material as THREE.Material).dispose();
          (entry.frontStrip.material as THREE.Material).dispose();
          (entry.backStrip.material as THREE.Material).dispose();
          (entry.frontContactSprite.material as THREE.Material).dispose();
          (entry.backContactSprite.material as THREE.Material).dispose();
          (entry.wallWash.material as THREE.Material).dispose();
        }

        const localRail: TransferRailPiece = {
          ...rail,
          x: 0,
          y: 0,
          rotation: 0,
        };
        const localGeom = buildRailGeometry(localRail);
        const worldGeom = buildRailGeometry(rail);
        const rodR = localGeom.rodRadius;
        const halfS = localGeom.railSpacing * 0.5;

        const group = new THREE.Group();
        const wallMat = this.railGraphiteMat.clone();
        const frontMesh = new THREE.Mesh(
          buildDualRodTube(localGeom.centerPoints, halfS, rodR),
          wallMat
        );
        frontMesh.castShadow = true;
        frontMesh.receiveShadow = true;

        const backMesh = new THREE.Mesh(
          buildDualRodTube(localGeom.centerPoints, -halfS, rodR),
          wallMat
        );
        backMesh.castShadow = true;
        backMesh.receiveShadow = true;

        const capPoints = [
          localGeom.centerPoints[0],
          localGeom.centerPoints[localGeom.centerPoints.length - 1],
        ];
        const caps: THREE.Mesh[] = [];
        for (const zOff of [halfS, -halfS]) {
          for (const pt of capPoints) {
            const cap = new THREE.Mesh(this.sharedRailCapGeo, this.railChampagneMat);
            cap.position.set(pt.x, -pt.y, zOff);
            cap.scale.setScalar(rodR * 0.99);
            cap.castShadow = true;
            cap.receiveShadow = true;
            caps.push(cap);
          }
        }

        const bridges: THREE.Mesh[] = [];
        for (const br of localGeom.bridges) {
          const bridge = new THREE.Mesh(this.sharedBridgeGeo, this.railChampagneMat);
          bridge.rotation.x = Math.PI * 0.5;
          bridge.scale.set(1.85, localGeom.railSpacing, 1.85);
          bridge.position.set(
            br.point.x - br.upNormal.x * 1.65,
            -(br.point.y - br.upNormal.y * 1.65),
            0
          );
          bridge.castShadow = true;
          bridge.receiveShadow = true;
          bridges.push(bridge);
        }

        const standoffs: THREE.Mesh[] = [];
        for (const st of localGeom.standoffs) {
          const post = new THREE.Mesh(this.sharedBridgeGeo, this.railChampagneMat);
          post.rotation.x = Math.PI * 0.5;
          post.scale.set(1.95, 6.2, 1.95);
          post.position.set(
            st.point.x - st.upNormal.x * 1.0,
            -(st.point.y - st.upNormal.y * 1.0),
            -halfS - 3.2
          );
          post.castShadow = true;
          post.receiveShadow = true;
          standoffs.push(post);
        }

        const stripMatFront = new THREE.MeshBasicMaterial({
          color: 0xc5a77c,
          transparent: true,
          opacity: 0.24,
        });
        const stripMatBack = stripMatFront.clone();

        const frontStrip = new THREE.Mesh(
          buildDualStripTube(
            localGeom.centerPoints,
            localGeom.upNormals,
            rodR * 0.72,
            halfS + rodR * 0.55
          ),
          stripMatFront
        );
        const backStrip = new THREE.Mesh(
          buildDualStripTube(
            localGeom.centerPoints,
            localGeom.upNormals,
            rodR * 0.72,
            -(halfS + rodR * 0.55)
          ),
          stripMatBack
        );

        const makeContactSprite = () => {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this.softDot,
              color: 0xe6ddd0,
              transparent: true,
              opacity: 0,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          sp.scale.set(12, 12, 1);
          return sp;
        };
        const frontContactSprite = makeContactSprite();
        const backContactSprite = makeContactSprite();

        const wallWash = this.makeWallWashMesh(0xc5a77c);
        this.scene.add(wallWash);

        group.add(
          backMesh,
          frontMesh,
          ...caps,
          ...bridges,
          ...standoffs,
          backStrip,
          frontStrip,
          backContactSprite,
          frontContactSprite
        );
        this.scene.add(group);

        entry = {
          group,
          frontMesh,
          backMesh,
          frontStrip,
          backStrip,
          frontContactSprite,
          backContactSprite,
          wallWash,
          sig,
          geom: worldGeom,
        };
        this.railMeshes.set(rail.id, entry);
      }

      entry.geom = buildRailGeometry(rail);
      entry.group.position.set(rail.x, -rail.y, RAIL_CENTER_Z);
      entry.group.rotation.z = -rail.rotation;

      const glow = rail.activeGlow ?? 0;
      const bulb = glow > 0 ? Math.pow(glow, 0.72) : 0;
      const isSel = selectedId === rail.id;
      const wallMat = entry.frontMesh.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(hw.railPrimaryHex);
      this.tmpColorB.setHex(hw.railTrimHex);
      wallMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.55);
      wallMat.emissive.setHex(isSel ? hw.collarHex : hw.railTrimHex);
      wallMat.emissiveIntensity = isSel ? Math.max(0.28, bulb * 0.55) : 0.02 + bulb * 0.55;

      const stripOp = 0.24 + bulb * 0.44;
      (entry.frontStrip.material as THREE.MeshBasicMaterial).opacity = stripOp;
      (entry.backStrip.material as THREE.MeshBasicMaterial).opacity = stripOp;

      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (bulb > 0.04) {
        const localGeom = buildRailGeometry({ ...rail, x: 0, y: 0, rotation: 0 });
        const pose = sampleRailPose(localGeom, rail.pulseT ?? 0.5);
        const cx = pose.point.x + pose.upNormal.x * (localGeom.rodRadius * 0.7);
        const cy = -(pose.point.y + pose.upNormal.y * (localGeom.rodRadius * 0.7));
        const zOff = localGeom.railSpacing * 0.5;
        entry.frontContactSprite.visible = true;
        entry.frontContactSprite.position.set(cx, cy, zOff);
        (entry.frontContactSprite.material as THREE.SpriteMaterial).opacity = bulb * 0.46;
        entry.backContactSprite.visible = true;
        entry.backContactSprite.position.set(cx, cy, -zOff);
        (entry.backContactSprite.material as THREE.SpriteMaterial).opacity = bulb * 0.46;

        // Subtle warm champagne backwall wash behind active Dual-Support Rail
        const wPose = sampleRailPose(entry.geom, 0.5);
        entry.wallWash.visible = true;
        entry.wallWash.position.set(wPose.point.x, -wPose.point.y, BACKWALL_Z + 0.9);
        entry.wallWash.rotation.z = -rail.rotation;
        const span = Math.max(145, entry.geom.totalLength * 1.65);
        entry.wallWash.scale.set(span, Math.max(115, span * 0.62), 1);
        washMat.opacity = bulb * 0.16;

        this.activeLampCandidates.push({
          x: wPose.point.x,
          y: -wPose.point.y,
          color: 0xc5a77c,
          power: bulb * 1.4,
          radius: 220,
        });
      } else {
        entry.frontContactSprite.visible = false;
        entry.backContactSprite.visible = false;
        entry.wallWash.visible = false;
      }
    }

    for (const [id, entry] of this.railMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.wallWash);
        entry.frontMesh.geometry.dispose();
        entry.backMesh.geometry.dispose();
        entry.frontStrip.geometry.dispose();
        entry.backStrip.geometry.dispose();
        (entry.frontMesh.material as THREE.Material).dispose();
        (entry.frontStrip.material as THREE.Material).dispose();
        (entry.backStrip.material as THREE.Material).dispose();
        (entry.frontContactSprite.material as THREE.Material).dispose();
        (entry.backContactSprite.material as THREE.Material).dispose();
        (entry.wallWash.material as THREE.Material).dispose();
        this.railMeshes.delete(id);
      }
    }
  }

  public render(
    world: WorldState,
    cameraState: CameraState,
    alpha: number,
    selectedId: string | null,
    reactive?: WorldReactiveState
  ): void {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.clock += dt;
    this.activeLampCandidates.length = 0;

    let peak = 0;
    for (const b of world.bars) peak = Math.max(peak, b.glow ?? 0);
    for (const bmp of world.bumpers) peak = Math.max(peak, bmp.pulse ?? 0);
    this.audioEnergy = peak;

    this.currentThemeState = backgroundThemeManager.getFrameState(now);
    this.syncInstrumentStyle();
    this.updateCamera(cameraState);
    this.applyThemeState3D(
      this.currentThemeState,
      dt,
      cameraState.focusX,
      -cameraState.focusY,
      reactive
    );
    this.syncRails(world.rails ?? [], selectedId);
    this.syncBars(world.bars, selectedId, dt);
    this.syncBumpers(world.bumpers);
    this.syncSplitters(world.splitters, dt);
    this.syncEmitters(world.emitters, dt);
    this.syncRings(world.rings);
    this.syncMarbles(world.marbles, alpha, dt);
    this.syncLampLights();
    this.renderer.clear();
    this.renderer.render(this.skyScene, this.skyCamera);
    this.renderer.clearDepth();
    this.renderer.render(this.scene, this.camera);
  }

  public renderOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    world: WorldState,
    opts: RenderOptions
  ): void {
    ctx.clearRect(0, 0, viewW, viewH);

    const activeReadability: BackgroundThemeConfig["readability"] =
      this.currentThemeState.blend >= 0.5
        ? this.currentThemeState.toTheme.readability
        : this.currentThemeState.fromTheme.readability;

    // 1. Ghost prediction ribbons
    if (opts.showGhost && opts.ghostBranches.length > 0) {
      for (const branch of opts.ghostBranches) {
        if (branch.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = activeReadability.ghostDotRgba;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        let started = false;
        for (const pt of branch.points) {
          const p = this.projectToScreen(pt.x, pt.y, 2, viewW, viewH);
          if (!p.visible) continue;
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Calm collision light pulse & expanding harmonic rings (synchronized to impact)
    for (const rip of world.ripples) {
      const p = this.projectToScreen(rip.x, rip.y, 4, viewW, viewH);
      if (!p.visible) continue;
      const t = Math.max(0, Math.min(1, rip.age / Math.max(0.05, rip.duration)));
      const easeOut = 1 - Math.pow(1 - t, 3);
      const fade = Math.pow(1 - t, 1.6);

      ctx.save();
      const pulseR = 12 + easeOut * 12;
      const pg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, pulseR);
      pg.addColorStop(0, `rgba(212, 206, 209, ${(fade * 0.3).toFixed(3)})`);
      pg.addColorStop(0.6, `rgba(197, 167, 124, ${(fade * 0.12).toFixed(3)})`);
      pg.addColorStop(1, "rgba(212, 206, 209, 0)");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pulseR, 0, Math.PI * 2);
      ctx.fill();

      const ringR = 5 + easeOut * (rip.maxRadius * 0.8);
      ctx.strokeStyle = rip.color;
      ctx.globalAlpha = fade * 0.44;
      ctx.lineWidth = 1.5 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
      ctx.stroke();

      if (rip.doubleRing && t < 0.85) {
        ctx.globalAlpha = fade * 0.24;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR * 0.64, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Note labels & selection handles
    for (const bar of world.bars) {
      const isSel = opts.selectedId === bar.id;
      const mx = (bar.ax + bar.bx) * 0.5;
      const topY = Math.min(bar.ay, bar.by) - (isSel ? 22 : 14);
      const labelPos = this.projectToScreen(mx, topY, 12, viewW, viewH);

      if (isSel) {
        const pa = this.projectToScreen(bar.ax, bar.ay, 10, viewW, viewH);
        const pb = this.projectToScreen(bar.bx, bar.by, 10, viewW, viewH);
        [pa, pb].forEach((pt) => {
          if (!pt.visible) return;
          ctx.fillStyle = "#191E30";
          ctx.strokeStyle = "#C5A77C";
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        if (labelPos.visible) {
          const len = Math.hypot(bar.bx - bar.ax, bar.by - bar.ay);
          const text = bar.noteLabel ?? lengthToNote(len, world.scaleId, bar.material).noteName;
          ctx.font = `600 12px ${FONTS.mono}`;
          const lw = ctx.measureText(text).width + 14;
          ctx.fillStyle = "rgba(25, 30, 48, 0.92)";
          ctx.strokeStyle = "rgba(197, 167, 124, 0.62)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(labelPos.x - lw * 0.5, labelPos.y - 10, lw, 20, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#EAE6EC";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(text, labelPos.x, labelPos.y);
        }
      } else if (bar.noteLabel && labelPos.visible) {
        const bulb = Math.max(bar.glow ?? 0, Math.min(1, Math.abs(bar.flexOffset ?? 0) * 0.14));
        const variantCss = getStyledBarTone(
          bar.id,
          bar.material,
          this.activeStyle.barStyle
        ).css;
        ctx.font = `600 10px ${FONTS.mono}`;
        ctx.fillStyle =
          bulb > 0.06
            ? activeReadability.labelLitOverrideCss ?? variantCss
            : activeReadability.labelRestCss;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(bar.noteLabel, labelPos.x, labelPos.y - bulb * 3);
      }
    }

    // 3.5. Selected Dual-Support Rail handles & direction markers
    for (const rail of world.rails ?? []) {
      if (opts.selectedId !== rail.id) continue;
      const geom = buildRailGeometry(rail);
      const pEntry = this.projectToScreen(geom.entryPoint.x, geom.entryPoint.y, 10, viewW, viewH);
      const pExit = this.projectToScreen(geom.exitPoint.x, geom.exitPoint.y, 10, viewW, viewH);
      const pCenter = this.projectToScreen(rail.x, rail.y, 10, viewW, viewH);
      [
        { pt: pEntry, label: "IN", col: "#C5A77C" },
        { pt: pExit, label: "OUT", col: "#89819F" },
      ].forEach(({ pt, label, col }) => {
        if (!pt.visible) return;
        ctx.fillStyle = "#191E30";
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = `700 9px ${FONTS.mono}`;
        ctx.fillStyle = col;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, pt.x, pt.y - 14);
      });
      if (pCenter.visible) {
        ctx.strokeStyle = "rgba(197, 167, 124, 0.7)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pCenter.x, pCenter.y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4. Draft bar preview
    if (opts.draftBar) {
      const db = opts.draftBar;
      const pa = this.projectToScreen(db.ax, db.ay, 6, viewW, viewH);
      const pb = this.projectToScreen(db.bx, db.by, 6, viewW, viewH);
      ctx.save();
      ctx.strokeStyle = getStyledBarTone(
        "draft_preview",
        db.material,
        this.activeStyle.barStyle
      ).css;
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Note popups
    for (const pop of world.popups) {
      const p = this.projectToScreen(pop.x, pop.y, 14, viewW, viewH);
      if (!p.visible) continue;
      const t = Math.min(1, pop.age / pop.duration);
      const pop01 = t < 0.18 ? 0.85 + (t / 0.18) * 0.25 : 1.1 - Math.min(0.1, (t - 0.18) * 0.3);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.font = `700 ${Math.round(13 * pop01)}px ${FONTS.mono}`;
      ctx.fillStyle = pop.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pop.text, p.x, p.y - t * 22);
      ctx.restore();
    }

    // Layer 5: Gentle soft vignette matching current theme palette
    const ts = this.currentThemeState;
    const innerRatio =
      ts.fromTheme.vignette.innerRadiusRatio +
      (ts.toTheme.vignette.innerRadiusRatio - ts.fromTheme.vignette.innerRadiusRatio) * ts.blend;
    const lerpRgba = (a: string, b: string, t: number): string => {
      const p = (s: string): [number, number, number, number] => {
        const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1] : [10, 12, 22, 0.38];
      };
      const pa = p(a);
      const pb = p(b);
      return `rgba(${Math.round(pa[0] + (pb[0] - pa[0]) * t)}, ${Math.round(pa[1] + (pb[1] - pa[1]) * t)}, ${Math.round(pa[2] + (pb[2] - pa[2]) * t)}, ${(pa[3] + (pb[3] - pa[3]) * t).toFixed(3)})`;
    };
    const vg = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.48,
      Math.min(viewW, viewH) * innerRatio,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.78
    );
    vg.addColorStop(0, "rgba(0, 0, 0, 0)");
    vg.addColorStop(
      0.62,
      ts.isTransitioning
        ? lerpRgba(ts.fromTheme.vignette.midRgba, ts.toTheme.vignette.midRgba, ts.blend)
        : ts.toTheme.vignette.midRgba
    );
    vg.addColorStop(
      1,
      ts.isTransitioning
        ? lerpRgba(ts.fromTheme.vignette.edgeRgba, ts.toTheme.vignette.edgeRgba, ts.blend)
        : ts.toTheme.vignette.edgeRgba
    );
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  public dispose(): void {
    for (const geo of this.barGeoCache.values()) geo.dispose();
    for (const geo of this.coreGeoCache.values()) geo.dispose();
    this.barGeoCache.clear();
    this.coreGeoCache.clear();
    this.sharedMarbleGeo.dispose();
    this.sharedMarbleSeamGeo.dispose();
    this.sharedMarbleCoreGeo.dispose();
    this.sharedMarbleBezelGeo.dispose();
    this.sharedMarbleInlayGeo.dispose();
    this.sharedMarbleInnerPearlGeo.dispose();
    this.sharedMarbleHaloGeo.dispose();
    this.sharedCollarGeo.dispose();
    this.sharedFinialGeo.dispose();
    this.sharedCharmRingGeo.dispose();
    this.sharedCharmPrismGeo.dispose();
    this.sharedNodePinGeo.dispose();
    this.sharedPearlTipGeo.dispose();
    this.sharedImpactRingGeo.dispose();
    this.sharedRailCapGeo.dispose();
    this.sharedBridgeGeo.dispose();
    this.sharedWashPlaneGeo.dispose();
    this.marbleMat.dispose();
    this.marbleSeamMat.dispose();
    this.marbleCoreMat.dispose();
    this.marbleInlayMat.dispose();
    this.marbleHaloMat.dispose();
    this.brassMat.dispose();
    this.collarBrassMat.dispose();
    this.collarRoseMat.dispose();
    this.collarSilverMat.dispose();
    this.silentMaterial.dispose();
    this.railGraphiteMat.dispose();
    this.railChampagneMat.dispose();
    for (const entry of this.barMeshes.values()) {
      this.disposeBarEntry(entry);
    }
    for (const entry of this.railMeshes.values()) {
      entry.frontMesh.geometry.dispose();
      entry.backMesh.geometry.dispose();
      entry.frontStrip.geometry.dispose();
      entry.backStrip.geometry.dispose();
      (entry.frontMesh.material as THREE.Material).dispose();
      (entry.frontStrip.material as THREE.Material).dispose();
      (entry.backStrip.material as THREE.Material).dispose();
      (entry.frontContactSprite.material as THREE.Material).dispose();
      (entry.backContactSprite.material as THREE.Material).dispose();
      (entry.wallWash.material as THREE.Material).dispose();
    }
    for (const entry of this.marbleMeshes.values()) {
      (entry.coreMedallion.material as THREE.Material).dispose();
      (entry.innerPearl.material as THREE.Material).dispose();
      (entry.rimSprite.material as THREE.Material).dispose();
      entry.trailMesh.geometry.dispose();
      (entry.trailMesh.material as THREE.Material).dispose();
      entry.trailDots.geometry.dispose();
      (entry.trailDots.material as THREE.Material).dispose();
    }
    this.activeDiorama.dispose();
    if (this.outgoingDiorama) {
      this.outgoingDiorama.dispose();
      this.outgoingDiorama = null;
    }
    this.skyQuadGeo.dispose();
    this.shadowPlane.geometry.dispose();
    (this.shadowPlane.material as THREE.Material).dispose();
    this.wallWashTex.dispose();
    this.pbrBank.dispose();
    this.envTexture.dispose();
    this.softDot.dispose();
    this.impactStarTex.dispose();
    this.renderer.dispose();
  }
}

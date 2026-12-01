import * as THREE from "three";
import { lengthToNote } from "../audio/scales.ts";
import {
  backgroundThemeManager,
  type ThemeTransitionState,
} from "../theme/BackgroundThemeManager.ts";
import {
  type BackdropDensityMode,
  type BackgroundThemeConfig,
  type GraphicsQuality,
} from "../theme/backgroundThemes.ts";
import {
  BAR_STYLE_SPECS,
  HARDWARE_STYLE_SPECS,
  getStyledBarTone,
  instrumentStyleManager,
  type BallStyleId,
  type BarShapeId,
  type BarStyleId,
  type HardwareStyleId,
  type InstrumentStyleSelection,
  type StyledBarTone,
} from "../theme/instrumentStyles.ts";
import {
  buildDioramaForWorld,
  type WorldDiorama3D,
} from "../theme/worlds/worldDioramas3d.ts";
import {
  computeFocusStageParams,
  createWorldFocusWashMaterial,
  getWorldFocusWashHex,
} from "../theme/worlds/worldComposition.ts";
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
  buildSmoothBumperDomeGeometry,
  buildSmoothBumperHousingGeometry,
  buildSmoothCabochonGeometry,
  buildSmoothDewdropGeometry,
  buildSmoothPrismLensGeometry,
  buildTurnedFerruleGeometry,
} from "./smoothInstrumentGeometry.ts";
import {
  buildBarShapeGeometry,
  buildPaddleRimBezelGeometry,
  buildSideClampGeometry,
  createBarRecoilSpring,
  getBarShapeDimensions,
  impulseBarRecoil,
  stepBarRecoilSpring,
  type BarRecoilSpring,
} from "./barShapeGeometry.ts";
import {
  applyConductorMetalShader,
  applyTonewoodShader,
} from "./craftPbrShaders.ts";
import { getWorldAtmosphereSpec } from "../theme/worlds/worldAtmosphereConfig.ts";
import { createCrepuscularSkyRaysShader } from "../theme/worlds/worldAtmosphereShaders3d.ts";
import type { CameraState, RenderOptions } from "./renderer.ts";

/* ------------------------------------------------------------------ */
/*  Sculpted Crystal & Percussion Instrument Bar State                 */
/* ------------------------------------------------------------------ */

const RAIL_CENTER_Z = 2;
const BACKWALL_Z = -66;

interface BarImpactState {
  age: number;
  hitX: number;
  hitY: number;
  intensity: number;
  seq: number;
}

/* ------------------------------------------------------------------ */
/*  Mesh bookkeeping                                                   */
/* ------------------------------------------------------------------ */

interface BarMeshEntry {
  group: THREE.Group;
  wallSocketGroup: THREE.Group;
  cantileverPivot: THREE.Group;
  cantileverOffset: THREE.Group;
  body: THREE.Mesh;
  core: THREE.Mesh;
  collarA: THREE.Mesh;
  collarB: THREE.Mesh;
  finialA: THREE.Mesh;
  finialB: THREE.Mesh;
  accentGroup: THREE.Group;
  ledMat: THREE.MeshPhysicalMaterial | null;
  pendantA: THREE.Group | null;
  pendantB: THREE.Group | null;
  impactFlash: THREE.Sprite;
  impactRippleA: THREE.Mesh;
  impactRippleB: THREE.Mesh;
  impactRippleC: THREE.Mesh;
  impactSparkles: THREE.Points;
  sparkleSeeds: Array<{ vx: number; vy: number; vz: number }>;
  wallWash: THREE.Mesh;
  bgBloomWash: THREE.Mesh;
  dropShadow: THREE.Mesh;
  recoil: BarRecoilSpring;
  lastRecoilSeq: number;
  material: MaterialType;
  barStyle: BarStyleId;
  barShape: BarShapeId;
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
  grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
  grad.addColorStop(0.24, "rgba(255, 255, 255, 0.72)");
  grad.addColorStop(0.55, "rgba(255, 255, 255, 0.28)");
  grad.addColorStop(0.82, "rgba(255, 255, 255, 0.07)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft feathered rounded-rectangle shadow sprite texture projected onto the
 * backdrop wall plane so every bar casts an unmistakable grounded shadow even
 * in Lite / software-WebGL rendering paths.
 */
function makeDropShadowTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, w, h);

  // Layered feathered pill-rectangle shadow with soft umbra core + penumbra edge
  const layers = [
    { padX: 6, padY: 4, alpha: 0.09, r: 18 },
    { padX: 12, padY: 9, alpha: 0.14, r: 14 },
    { padX: 18, padY: 14, alpha: 0.22, r: 10 },
    { padX: 24, padY: 19, alpha: 0.34, r: 7 },
    { padX: 28, padY: 22, alpha: 0.42, r: 5 },
  ];
  for (const l of layers) {
    g.fillStyle = `rgba(0, 0, 0, ${l.alpha})`;
    g.beginPath();
    g.roundRect(l.padX, l.padY, w - l.padX * 2, h - l.padY * 2, l.r);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDualRodTube(pts: Vec2[], z: number, radius: number): THREE.TubeGeometry {
  const vecs = pts.map((p) => new THREE.Vector3(p.x, -p.y, z));
  const curve = new THREE.CatmullRomCurve3(vecs);
  return new THREE.TubeGeometry(curve, 64, radius, 16, false);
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
  return new THREE.TubeGeometry(curve, 56, 0.62, 8, false);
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
  private canvas: HTMLCanvasElement;
  private onContextLostCallback?: () => void;
  private contextLost = false;
  private reducedMotion = false;
  private lastResizeW = 0;
  private lastResizeH = 0;
  private lastResizeDpr = 0;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private sceneFog: THREE.FogExp2;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private warmLight: THREE.DirectionalLight;
  private shadowPlane: THREE.Mesh;
  private backdropLightCatcher: THREE.Mesh;
  private wallWashTex: THREE.CanvasTexture;
  private dropShadowTex: THREE.CanvasTexture;
  private impactSeqCounter = 1;
  private worldContainer = new THREE.Group();
  private activeDiorama: WorldDiorama3D;
  private outgoingDiorama: WorldDiorama3D | null = null;
  private activeQuality: GraphicsQuality = "high";
  private activeBackdropMode: BackdropDensityMode = "focus";
  private audioBreath = 0;
  private tmpDrawBufSize = new THREE.Vector2();
  private skyScene: THREE.Scene;
  private skyCamera: THREE.OrthographicCamera;
  private skyQuadGeo = new THREE.PlaneGeometry(2, 2);
  private skyPlaneFrom: THREE.Mesh;
  private skyPlaneTo: THREE.Mesh;
  private skyOverlayMesh: THREE.Mesh;
  private focusWashMaterial!: THREE.ShaderMaterial;
  private focusWashMesh!: THREE.Mesh;
  private focusWashTarget = new THREE.Vector3();
  private focusWashColorA = new THREE.Color();
  private focusWashColorB = new THREE.Color();
  private skyRaysMat: THREE.ShaderMaterial;
  private skyRaysMesh: THREE.Mesh;
  private envTexture: THREE.Texture;
  private pbrBank: ProceduralPbrBank;
  private softDot: THREE.CanvasTexture;
  private impactStarTex: THREE.CanvasTexture;

  private activeStyleVersion = -1;
  private activeStyle: InstrumentStyleSelection = instrumentStyleManager.getActiveSelection();
  private isBrightWorld = false;

  // Lightweight pool of soft local lights for rich dynamic musical spill
  private readonly LAMP_LIGHT_COUNT = 6;
  private lampLights: THREE.PointLight[] = [];
  private activeLampCandidates: ActiveLampLight[] = [];
  private baseWarmIntensity = 0.22;
  private baseWarmColor = new THREE.Color(0xc5a77c);

  private barGeoCache = new Map<string, THREE.BufferGeometry>();
  private rimGeoCache = new Map<string, THREE.BufferGeometry>();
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
  private sharedCharmRingGeo = new THREE.TorusGeometry(1.75, 0.34, 12, 24);
  private sharedCharmPrismGeo = buildSmoothDewdropGeometry();
  private sharedNodePinGeo = new THREE.CylinderGeometry(1.45, 1.45, 1.8, 20);
  private sharedPearlTipGeo = new THREE.SphereGeometry(2.5, 22, 18);
  private sharedImpactRingGeo = new THREE.RingGeometry(0.89, 1.0, 48);
  private sharedRailCapGeo = new THREE.SphereGeometry(1, 16, 12);
  private sharedBridgeGeo = new THREE.CylinderGeometry(1, 1, 1, 18);
  private sharedWashPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private sharedWallFlangeGeo = new THREE.CylinderGeometry(1, 1.12, 1, 24);
  private sharedWallTrimGeo = new THREE.TorusGeometry(4.2, 0.52, 10, 24);
  private sharedPinCapGeo = new THREE.CylinderGeometry(2.35, 2.55, 0.85, 20);

  private marbleMat: THREE.MeshPhysicalMaterial;
  private marbleSeamMat: THREE.MeshPhysicalMaterial;
  private marbleCoreMat: THREE.MeshPhysicalMaterial;
  private marbleInlayMat: THREE.MeshBasicMaterial;
  private marbleHaloMat: THREE.MeshPhysicalMaterial;
  private silentMaterial: THREE.MeshPhysicalMaterial;
  private boomDarkMat: THREE.MeshPhysicalMaterial;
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
  private tmpNdc2 = new THREE.Vector2();
  private tmpHitVec3 = new THREE.Vector3();
  private tmpProjVec3 = new THREE.Vector3();
  private activeSunDir = new THREE.Vector3(-0.22, 0.34, 0.91).normalize();
  private tmpSunDirA = new THREE.Vector3();
  private tmpSunDirB = new THREE.Vector3();
  private tmpSunWorld = new THREE.Vector3();
  private tmpCamForward = new THREE.Vector3();
  private handleContextLost: (e: Event) => void;
  private handleContextRestored: () => void;

  constructor(canvas: HTMLCanvasElement, onContextLost?: () => void) {
    this.canvas = canvas;
    this.onContextLostCallback = onContextLost;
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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;

    this.handleContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.onContextLostCallback?.();
    };
    this.handleContextRestored = () => {
      this.contextLost = false;
      this.lastTime = performance.now();
    };
    this.canvas.addEventListener("webglcontextlost", this.handleContextLost, false);
    this.canvas.addEventListener("webglcontextrestored", this.handleContextRestored, false);

    this.scene = new THREE.Scene();
    const initAtmo = getWorldAtmosphereSpec(this.currentThemeState.toTheme.id);
    this.sceneFog = new THREE.FogExp2(initAtmo.fogHex, initAtmo.fogDensity);
    this.scene.fog = this.sceneFog;
    this.activeSunDir.set(...initAtmo.sunDirection).normalize();

    this.skyScene = new THREE.Scene();
    this.skyCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.softDot = makeSoftDotTexture();
    this.impactStarTex = makeImpactStarburstTexture();
    this.wallWashTex = makeWallWashTexture();
    this.dropShadowTex = makeDropShadowTexture();

    // High-contrast dark HDR studio environment + coupled procedural PBR texture bank
    this.envTexture = createStudioPbrEnvironment(this.renderer);
    this.scene.environment = this.envTexture;
    this.pbrBank = new ProceduralPbrBank(this.renderer.capabilities.getMaxAnisotropy());

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 10, 6000);
    this.scene.add(this.camera);
    this.focusWashMaterial = createWorldFocusWashMaterial();
    this.focusWashMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.focusWashMaterial);
    this.focusWashMesh.frustumCulled = false;
    this.focusWashMesh.renderOrder = -3;
    this.focusWashMesh.position.set(500, -340, BACKWALL_Z - 6);
    this.scene.add(this.focusWashMesh);

    // Build initial 3D Miniature World diorama + custom backdrop sky shader
    this.activeBackdropMode = this.currentThemeState.backdropMode;
    this.activeDiorama = buildDioramaForWorld(
      this.currentThemeState.toTheme.id,
      this.activeQuality,
      this.activeBackdropMode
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

    // Optional full-frame volumetric sky overlay (e.g. Abyssal Bloom underwater god rays)
    this.skyOverlayMesh = new THREE.Mesh(
      this.skyQuadGeo,
      this.activeDiorama.skyOverlayMaterial ?? this.activeDiorama.backdropMaterial
    );
    this.skyOverlayMesh.position.set(0, 0, -0.1);
    this.skyOverlayMesh.frustumCulled = false;
    this.skyOverlayMesh.visible = Boolean(this.activeDiorama.skyOverlayMaterial);

    // Screen-space crepuscular sky rays pass driven by each world's unified sun direction
    this.skyRaysMat = createCrepuscularSkyRaysShader();
    this.skyRaysMesh = new THREE.Mesh(this.skyQuadGeo, this.skyRaysMat);
    this.skyRaysMesh.position.set(0, 0, -0.05);
    this.skyRaysMesh.frustumCulled = false;
    this.skyRaysMesh.visible = false;

    this.skyScene.add(
      this.skyPlaneFrom,
      this.skyPlaneTo,
      this.skyOverlayMesh,
      this.skyRaysMesh
    );

    // Soft diffused lighting rig (driven smoothly by current world theme)
    this.hemiLight = new THREE.HemisphereLight(0x89819f, 0x151928, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xdcd6e2, 0.86);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 100;
    this.sunLight.shadow.camera.far = 1750;
    const d = 560;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.radius = 4.5;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x71849a, 0.38);
    this.rimLight.position.set(600, -500, 320);
    this.scene.add(this.rimLight);

    this.warmLight = new THREE.DirectionalLight(0xc5a77c, 0.22);
    this.warmLight.position.set(-480, 420, 260);
    this.scene.add(this.warmLight);

    // Dynamic local point light pool illuminating bars, brackets, balls, and backdrop wall
    for (let i = 0; i < this.LAMP_LIGHT_COUNT; i++) {
      const pl = new THREE.PointLight(0xffffff, 0, 460, 1.15);
      pl.castShadow = false;
      this.scene.add(pl);
      this.lampLights.push(pl);
    }

    // World-blended translucent light-catching backdrop plane (lets 3D worlds shine through
    // while catching real colored PointLight spill from struck music bars)
    this.backdropLightCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 14000),
      new THREE.MeshStandardMaterial({
        color: 0x182032,
        roughness: 0.88,
        metalness: 0.04,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      })
    );
    this.backdropLightCatcher.position.set(500, -3000, BACKWALL_Z - 0.15);
    this.backdropLightCatcher.receiveShadow = true;
    this.backdropLightCatcher.renderOrder = -2;
    this.scene.add(this.backdropLightCatcher);

    // Real-time PCFSoftShadowMap receiver sitting flush on the architectural wall depth plane
    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 14000),
      new THREE.ShadowMaterial({ color: 0x060914, opacity: 0.44, depthWrite: false })
    );
    this.shadowPlane.position.set(500, -3000, BACKWALL_Z + 0.1);
    this.shadowPlane.receiveShadow = true;
    this.shadowPlane.renderOrder = -1;
    this.scene.add(this.shadowPlane);

    const metalMaps = this.pbrBank.get("brushed_metal");

    // Shared brushed metallic fittings (explicitly binding studio envMap & fog:false for crisp foreground clarity)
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
      fog: false,
    });

    // True physical conductor collars (metalness = 1.0, zero clearcoat, procedural anisotropy & wear)
    this.collarBrassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfb972,
      roughness: 0.22,
      metalness: 1.0,
      clearcoat: 0.0,
      envMap: this.envTexture,
      envMapIntensity: 1.15,
      fog: false,
    });
    applyConductorMetalShader(this.collarBrassMat, {
      f0Hex: 0xdfb972,
      baseRoughness: 0.22,
      brushedStrength: 0.86,
      seed: 2.41,
    });

    this.collarRoseMat = new THREE.MeshPhysicalMaterial({
      color: 0xe3a182,
      roughness: 0.22,
      metalness: 1.0,
      clearcoat: 0.0,
      envMap: this.envTexture,
      envMapIntensity: 1.12,
      fog: false,
    });
    applyConductorMetalShader(this.collarRoseMat, {
      f0Hex: 0xe3a182,
      baseRoughness: 0.22,
      brushedStrength: 0.84,
      seed: 3.77,
    });

    this.collarSilverMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6dfec,
      roughness: 0.19,
      metalness: 1.0,
      clearcoat: 0.0,
      envMap: this.envTexture,
      envMapIntensity: 1.18,
      fog: false,
    });
    applyConductorMetalShader(this.collarSilverMat, {
      f0Hex: 0xd6dfec,
      baseRoughness: 0.19,
      brushedStrength: 0.78,
      seed: 4.91,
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
      fog: false,
    });

    this.boomDarkMat = new THREE.MeshPhysicalMaterial({
      color: 0x2c3344,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.14,
      roughness: 0.32,
      metalness: 0.78,
      clearcoat: 0.4,
      clearcoatRoughness: 0.18,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
      fog: false,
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
      fog: false,
    });
    this.marbleSeamMat = new THREE.MeshPhysicalMaterial({
      color: 0x262d42,
      roughness: 0.42,
      metalness: 0.86,
      envMap: this.envTexture,
      envMapIntensity: 1.1,
      fog: false,
    });
    this.marbleCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0xd99654,
      emissive: new THREE.Color(0xb87638),
      emissiveIntensity: 0.32,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.72,
      envMap: this.envTexture,
      envMapIntensity: 1.35,
      fog: false,
    });
    this.marbleInlayMat = new THREE.MeshBasicMaterial({
      color: 0xfff0d4,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    this.marbleHaloMat = new THREE.MeshPhysicalMaterial({
      color: 0xe8c684,
      emissive: new THREE.Color(0xc89a4a),
      emissiveIntensity: 0.36,
      roughness: 0.22,
      metalness: 0.94,
      clearcoat: 0.5,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
      fog: false,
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
      fog: false,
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
      fog: false,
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

  private makeWallWashMesh(colorHex: number, zOffset = 0.9): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      map: this.wallWashTex,
      color: colorHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(this.sharedWashPlaneGeo, mat);
    mesh.position.z = BACKWALL_Z + zOffset;
    mesh.renderOrder = 0;
    return mesh;
  }

  private makeDropShadowMesh(): THREE.Mesh {
    const mat = new THREE.MeshBasicMaterial({
      map: this.dropShadowTex,
      color: 0x050812,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(this.sharedWashPlaneGeo, mat);
    mesh.position.z = BACKWALL_Z + 0.35;
    mesh.renderOrder = -1;
    return mesh;
  }

  /* -------------------------------------------------------------- */
  /*  Camera & coordinate helpers                                   */
  /* -------------------------------------------------------------- */

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public resetClock(): void {
    this.lastTime = performance.now();
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    const dpr =
      this.isSoftwareGl || this.activeQuality === "low"
        ? 1
        : Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.lastResizeW && h === this.lastResizeH && dpr === this.lastResizeDpr) {
      return;
    }
    this.lastResizeW = w;
    this.lastResizeH = h;
    this.lastResizeDpr = dpr;
    this.renderer.setPixelRatio(dpr);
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
      this.camera.position.set(fx, fy + dist * 0.04, dist * 0.998);
      this.camera.lookAt(fx, fy, 0);
    } else {
      this.camera.position.set(fx + dist * 0.43, fy + dist * 0.25, dist * 0.87);
      this.camera.lookAt(fx, fy, -14);
    }
    this.camera.updateMatrixWorld();

    // Synchronize directional key sun & backdrop shadow receiver with active camera focus
    this.sunLight.position.set(
      fx + this.activeSunDir.x * 840,
      fy + this.activeSunDir.y * 840,
      Math.max(420, this.activeSunDir.z * 840)
    );
    this.sunLight.target.position.set(fx, fy, 0);
    this.sunLight.target.updateMatrixWorld();

    this.shadowPlane.position.set(fx, fy, BACKWALL_Z + 0.1);
    this.backdropLightCatcher.position.set(fx, fy, BACKWALL_Z - 0.15);
  }

  public screenToStage(clientX: number, clientY: number, rect: DOMRect): Vec2 | null {
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.tmpNdc2.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.tmpNdc2, this.camera);
    const ok = this.raycaster.ray.intersectPlane(this.stagePlane, this.tmpHitVec3);
    if (!ok) return null;
    return { x: this.tmpHitVec3.x, y: -this.tmpHitVec3.y };
  }

  public projectToScreen(
    stageX: number,
    stageY: number,
    stageZ: number,
    viewW: number,
    viewH: number
  ): { x: number; y: number; visible: boolean } {
    this.tmpProjVec3.set(stageX, -stageY, stageZ).project(this.camera);
    const x = (this.tmpProjVec3.x * 0.5 + 0.5) * viewW;
    const y = (-this.tmpProjVec3.y * 0.5 + 0.5) * viewH;
    return { x, y, visible: this.tmpProjVec3.z >= -1 && this.tmpProjVec3.z <= 1 };
  }

  /* -------------------------------------------------------------- */
  /*  Geometry caches                                               */
  /* -------------------------------------------------------------- */

  /**
   * Records a real physical ball-vs-bar collision event so ONLY that specific
   * music bar triggers its localized impact illumination, acoustic ripples, and sparkles.
   */
  public onBarCollision(barId: string, hitX: number, hitY: number, speed: number): void {
    const intensity = Math.max(0.48, Math.min(1.24, 0.58 + speed / 480));
    this.barImpactStates.set(barId, {
      age: 0,
      hitX,
      hitY,
      intensity,
      seq: this.impactSeqCounter++,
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

    const hwId = this.activeStyle.hardwareStyle;
    this.boomDarkMat.color.setHex(
      hwId === "obsidian_gold"
        ? 0x161922
        : hwId === "porcelain_jade"
          ? 0x1f2828
          : hwId === "frosted_crystal"
            ? 0x222938
            : 0x1a1d28
    );
    this.boomDarkMat.map = maps.map;
    this.boomDarkMat.roughnessMap = maps.roughnessMap;
    this.boomDarkMat.bumpMap = maps.bumpMap;
    this.boomDarkMat.envMap = this.envTexture;
    this.boomDarkMat.needsUpdate = true;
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
      mat.anisotropy = 0;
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
      mat.anisotropy = 0;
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
      mat.bumpScale = 0.18;
      mat.roughness = 0.25;
      mat.metalness = 1.0;
      mat.anisotropy = 0.82;
      mat.clearcoat = 0.0;
      mat.clearcoatRoughness = 0.16;
      mat.envMapIntensity = 1.18;
      this.marbleSeamMat.color.setHex(0x9a7230);
      this.marbleSeamMat.metalness = 1.0;
      this.marbleSeamMat.roughness = 0.3;
    } else if (style === "jade_marble") {
      const maps = this.pbrBank.get("jade");
      mat.color.setHex(0x42ad88);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.bumpMap = maps.bumpMap;
      mat.bumpScale = 0.18;
      mat.roughness = 0.46;
      mat.metalness = 0.04;
      mat.anisotropy = 0;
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
      mat.anisotropy = 0;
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
      mat.roughness = 0.24;
      mat.metalness = 0.92;
      mat.anisotropy = 0.55;
      mat.clearcoat = 0.18;
      mat.clearcoatRoughness = 0.06;
      mat.envMapIntensity = 1.32;
      this.marbleSeamMat.color.setHex(0x262d42);
      this.marbleSeamMat.metalness = 0.9;
      this.marbleSeamMat.roughness = 0.36;
    }

    mat.needsUpdate = true;
    this.marbleSeamMat.needsUpdate = true;
  }

  private createStyledBarMaterial(
    barStyle: BarStyleId,
    tone: StyledBarTone,
    seed = 1.37
  ): THREE.MeshPhysicalMaterial {
    const spec = BAR_STYLE_SPECS[barStyle];
    const maps = this.pbrBank.get(spec.textureKind);

    if (barStyle === "sculpted_brass") {
      const metalMat = new THREE.MeshPhysicalMaterial({
        color: tone.baseHex,
        emissive: new THREE.Color(tone.emissiveHex),
        emissiveIntensity: 0,
        roughness: 0.23,
        metalness: 1.0,
        clearcoat: 0.0,
        anisotropy: 0.82,
        envMap: this.envTexture,
        envMapIntensity: 1.24,
        fog: false,
      });
      applyConductorMetalShader(metalMat, {
        f0Hex: tone.baseHex,
        baseRoughness: 0.23,
        brushedStrength: 0.88,
        seed,
      });
      return metalMat;
    }

    if (barStyle === "artisan_marimba") {
      const darkCol = new THREE.Color(tone.baseHex).multiplyScalar(0.74);
      const woodMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(tone.emissiveHex),
        emissiveIntensity: 0,
        roughness: 0.46,
        metalness: 0.0,
        ior: 1.44,
        specularIntensity: 0.72,
        clearcoat: 0.24,
        clearcoatRoughness: 0.34,
        envMap: this.envTexture,
        envMapIntensity: 1.08,
        fog: false,
      });
      applyTonewoodShader(woodMat, {
        paleHex: tone.litHex,
        darkHex: darkCol.getHex(),
        baseRoughness: 0.46,
        seed,
      });
      return woodMat;
    }

    // Calibrate roughness multiplier with each procedural roughnessMap so surfaces look organic, never plastic
    const roughMul =
      barStyle === "kintsugi_stone"
        ? 0.94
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
      specularIntensity: 0.95,
      specularColor: new THREE.Color(tone.litHex),
      transparent: spec.opacity < 0.98,
      opacity: spec.opacity,
      depthWrite: true,
      envMap: this.envTexture,
      envMapIntensity: spec.envMapIntensity,
      fog: false,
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
    shape: BarShapeId,
    style: BarStyleId,
    isStructuralWall = false
  ): THREE.BufferGeometry {
    const qLen = Math.round(halfLen * 2);
    const qThick = Math.round(halfThick * 2);
    const wallTag = isStructuralWall ? "W" : "K";
    const key = `${qLen}_${qThick}_${depth}_${shape}_${shape === "slender_bar" ? style : "arch"}_${wallTag}`;
    const existing = this.barGeoCache.get(key);
    if (existing) return existing;

    const geo = buildBarShapeGeometry(
      qLen * 0.5,
      qThick * 0.5,
      depth,
      shape,
      style,
      isStructuralWall
    );
    this.barGeoCache.set(key, geo);
    return geo;
  }

  private getCoreGeometry(
    halfLen: number,
    halfThick: number,
    shape: BarShapeId,
    isStructuralWall = false
  ): THREE.BufferGeometry {
    const qLen = Math.max(12, Math.round(halfLen * 2));
    const dim = getBarShapeDimensions(halfThick, 17, shape, halfLen, isStructuralWall);
    const coreW = Math.max(8, dim.widthX * 0.64);
    const coreD = Math.max(16, dim.lengthZ * 0.72);
    const midZ = (dim.frontZ + dim.backZ) * 0.5;
    const key = `core_shelf_${qLen}_${shape}_${isStructuralWall ? "W" : "K"}`;
    const existing = this.coreGeoCache.get(key);
    if (existing) return existing;
    const geo = new THREE.BoxGeometry(coreW, 0.95, coreD);
    geo.translate(0, 0, midZ);
    this.coreGeoCache.set(key, geo);
    return geo;
  }

  private getRimBezelGeometry(
    halfLen: number,
    halfThick: number,
    shape: BarShapeId,
    isStructuralWall = false
  ): THREE.BufferGeometry {
    const qLen = Math.round(halfLen * 2);
    const qThick = Math.round(halfThick * 2);
    const key = `rim_${qLen}_${qThick}_${shape}_${isStructuralWall ? "W" : "K"}`;
    const existing = this.rimGeoCache.get(key);
    if (existing) return existing;
    const geo = buildPaddleRimBezelGeometry(qLen * 0.5, qThick * 0.5, shape, isStructuralWall);
    geo.userData.__cachedRim = true;
    this.rimGeoCache.set(key, geo);
    return geo;
  }

  private disposeGroupSafely(targetGroup: THREE.Group): void {
    const disposedMats = new Set<THREE.Material>();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    for (const child of [...targetGroup.children]) {
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (
            !disposedGeos.has(m.geometry) &&
            !m.geometry.userData.__cachedRim &&
            m.geometry !== this.sharedCharmRingGeo &&
            m.geometry !== this.sharedCharmPrismGeo &&
            m.geometry !== this.sharedCollarGeo &&
            m.geometry !== this.sharedNodePinGeo &&
            m.geometry !== this.sharedPearlTipGeo &&
            m.geometry !== this.sharedBridgeGeo &&
            m.geometry !== this.sharedRailCapGeo &&
            m.geometry !== this.sharedWallFlangeGeo &&
            m.geometry !== this.sharedWallTrimGeo &&
            m.geometry !== this.sharedPinCapGeo
          ) {
            disposedGeos.add(m.geometry);
            m.geometry.dispose();
          }
          const mat = m.material as THREE.Material;
          if (
            !disposedMats.has(mat) &&
            mat !== this.collarBrassMat &&
            mat !== this.collarRoseMat &&
            mat !== this.collarSilverMat &&
            mat !== this.marbleSeamMat &&
            mat !== this.brassMat &&
            mat !== this.boomDarkMat &&
            mat !== this.railGraphiteMat &&
            mat !== this.railChampagneMat
          ) {
            disposedMats.add(mat);
            mat.dispose();
          }
        }
      });
      targetGroup.remove(child);
    }
  }

  private createBarLedDiffuserMat(tone: StyledBarTone): THREE.MeshPhysicalMaterial {
    return new THREE.MeshPhysicalMaterial({
      color: tone.emissiveHex,
      emissive: new THREE.Color(tone.emissiveHex),
      emissiveIntensity: 0.68,
      roughness: 0.22,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      envMap: this.envTexture,
      envMapIntensity: 1.0,
      fog: false,
    });
  }

  private rebuildBarAccents(
    entry: BarMeshEntry,
    barShape: BarShapeId,
    barStyle: BarStyleId,
    tone: StyledBarTone,
    halfLen: number,
    halfThick: number,
    depth: number,
    silent: boolean,
    isStructuralWall: boolean
  ): void {
    this.disposeGroupSafely(entry.accentGroup);
    this.disposeGroupSafely(entry.wallSocketGroup);
    entry.pendantA = null;
    entry.pendantB = null;
    entry.ledMat = null;

    const spec = BAR_STYLE_SPECS[barStyle];
    const collarMat = this.getCollarMaterialForTone(tone);
    const dim = getBarShapeDimensions(halfThick, depth, barShape, halfLen, isStructuralWall);
    const ledMat = silent ? null : this.createBarLedDiffuserMat(tone);
    entry.ledMat = ledMat;

    // Slim Cantilever Wire-Rod Under-Bracket running along the LONG Z shelf axis
    const midZ = (dim.frontZ + dim.backZ) * 0.5;
    const rodY = dim.bottomY - 11.2;
    const zStart = BACKWALL_Z + 1.4;
    const zRear = dim.backZ + Math.min(18, dim.lengthZ * 0.16);
    const zFront = dim.frontZ - Math.min(20, dim.lengthZ * 0.18);
    const zEnd = zFront + 1.4;

    // 1. Stationary Compact Dark Wall-Socket Plug (flush on BACKWALL_Z)
    const wallFlange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
    wallFlange.rotation.x = Math.PI * 0.5;
    wallFlange.scale.set(3.6, 1.5, 3.6);
    wallFlange.position.set(0, rodY, BACKWALL_Z + 0.75);
    wallFlange.castShadow = true;
    wallFlange.receiveShadow = true;
    entry.wallSocketGroup.add(wallFlange);

    const wallTrimRing = new THREE.Mesh(this.sharedWallTrimGeo, collarMat);
    wallTrimRing.scale.setScalar(0.65);
    wallTrimRing.position.set(0, rodY, BACKWALL_Z + 1.35);
    entry.wallSocketGroup.add(wallTrimRing);

    const ballJointHub = new THREE.Mesh(this.sharedRailCapGeo, this.boomDarkMat);
    ballJointHub.scale.setScalar(1.95);
    ballJointHub.position.set(0, rodY, zStart);
    ballJointHub.castShadow = true;
    entry.wallSocketGroup.add(ballJointHub);

    // 2. Slim Dark Horizontal Cantilever Rod shooting straight forward from wall (-Z -> +Z)
    const boomLen = Math.max(20, zEnd - zStart);
    const supportBoom = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
    supportBoom.rotation.x = Math.PI * 0.5;
    supportBoom.scale.set(1.28, boomLen, 1.28);
    supportBoom.position.set(0, rodY, (zStart + zEnd) * 0.5);
    supportBoom.castShadow = true;
    supportBoom.receiveShadow = true;
    entry.accentGroup.add(supportBoom);

    const boomTipCap = new THREE.Mesh(this.sharedRailCapGeo, this.boomDarkMat);
    boomTipCap.scale.setScalar(1.32);
    boomTipCap.position.set(0, rodY, zEnd);
    boomTipCap.castShadow = true;
    entry.accentGroup.add(boomTipCap);

    // 3. Two Slim Vertical Riser Posts + Two Crisp Flush Top Pin Dots (along Z centerline)
    const riserBot = rodY;
    const riserTop = dim.bottomY + 0.35;
    const riserH = Math.max(4, riserTop - riserBot);
    const pinMat = barShape === "wall_shelf" ? this.boomDarkMat : collarMat;
    for (const zPos of [zRear, zFront]) {
      const riser = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
      riser.scale.set(1.08, riserH, 1.08);
      riser.position.set(0, (riserBot + riserTop) * 0.5, zPos);
      riser.castShadow = true;
      riser.receiveShadow = true;
      entry.accentGroup.add(riser);

      const tCollar = new THREE.Mesh(this.sharedCollarGeo, this.boomDarkMat);
      tCollar.scale.set(1.5, 1.0, 1.5);
      tCollar.position.set(0, rodY + 0.8, zPos);
      entry.accentGroup.add(tCollar);

      const pinCap = new THREE.Mesh(this.sharedPinCapGeo, pinMat);
      pinCap.scale.setScalar(0.76);
      pinCap.position.set(0, dim.topY + 0.13, zPos);
      pinCap.castShadow = true;
      entry.accentGroup.add(pinCap);
    }

    // 4. Per-Shape Signature Architectural Accents aligned along the LONG Z shelf
    if (barShape === "wall_shelf") {
      // Clean uninterrupted rounded shelf silhouette with a subtle underside luminous diffuser
      if (ledMat) {
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(10, dim.widthX * 0.62), 0.58, Math.max(24, dim.lengthZ * 0.66)),
          ledMat
        );
        led.position.set(0, dim.bottomY - 0.18, midZ);
        entry.accentGroup.add(led);
      }
      return;
    }

    if (barShape === "piano_key") {
      const keybedMat = new THREE.MeshStandardMaterial({
        color: 0x161926,
        roughness: 0.52,
        metalness: 0.34,
        envMap: this.envTexture,
        envMapIntensity: 0.78,
      });
      const keybedCollar = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(12, dim.widthX + 1.0), 1.6, 3.4),
        keybedMat
      );
      keybedCollar.position.set(0, dim.topY + 0.36, dim.backZ + 1.8);
      keybedCollar.castShadow = true;
      entry.accentGroup.add(keybedCollar);

      if (ledMat) {
        const frontRim = new THREE.Mesh(
          this.getRimBezelGeometry(halfLen, halfThick, barShape, isStructuralWall),
          ledMat
        );
        frontRim.position.set(0, (dim.topY + dim.bottomY) * 0.5, dim.frontZ - 0.32);
        entry.accentGroup.add(frontRim);
      }
      return;
    }

    if (barShape === "neon_plinth") {
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x1a1f30,
        roughness: 0.42,
        metalness: 0.62,
        envMap: this.envTexture,
        envMapIntensity: 1.0,
      });
      const boxH = dim.topY - dim.bottomY;
      const railGeo = new THREE.BoxGeometry(1.6, boxH + 0.55, Math.max(24, dim.lengthZ * 0.86));
      for (const side of [-1, 1]) {
        const sideRail = new THREE.Mesh(railGeo, frameMat);
        sideRail.position.set(side * Math.max(6, dim.halfX - 0.65), (dim.topY + dim.bottomY) * 0.5, midZ);
        sideRail.castShadow = true;
        entry.accentGroup.add(sideRail);
      }
      if (ledMat) {
        const topChannel = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(8, dim.widthX * 0.46), 0.38, Math.max(24, dim.lengthZ * 0.78)),
          ledMat
        );
        topChannel.position.set(0, dim.topY + 0.08, midZ);
        entry.accentGroup.add(topChannel);
      }
      return;
    }

    if (barShape === "resonator_xylo") {
      // Three graded metallic resonator pipes lined up neatly along the Z cantilever
      const zFracs = [-0.28, 0.04, 0.32];
      const ringMat = ledMat ?? collarMat;
      const sideOffX = Math.min(6.4, dim.halfX * 0.38);
      for (let i = 0; i < zFracs.length; i++) {
        const pz = midZ + zFracs[i] * dim.lengthZ;
        const frac = i / (zFracs.length - 1);
        const pLen = 6.2 + (1 - frac * 0.38) * 4.4;
        for (const side of [-1, 1]) {
          const pipe = new THREE.Mesh(
            new THREE.CylinderGeometry(1.1, 1.1, pLen, 14),
            collarMat
          );
          pipe.position.set(side * sideOffX, dim.bottomY - 0.4 - pLen * 0.5, pz);
          pipe.castShadow = true;
          entry.accentGroup.add(pipe);

          const tip = new THREE.Mesh(
            new THREE.CylinderGeometry(1.24, 1.24, 0.75, 14),
            ringMat
          );
          tip.position.set(side * sideOffX, dim.bottomY - 0.4 - pLen + 0.4, pz);
          entry.accentGroup.add(tip);
        }
      }
      return;
    }

    if (barShape === "crystal_prism") {
      const clampGeo = buildSideClampGeometry(dim.topY, dim.bottomY, dim.frontZ, dim.backZ);
      const clampX = Math.max(6, dim.halfX - 0.8);
      for (const side of [-1, 1]) {
        const clamp = new THREE.Mesh(clampGeo, collarMat);
        clamp.position.set(side * clampX, 0, midZ);
        clamp.castShadow = true;
        entry.accentGroup.add(clamp);
      }
      if (ledMat) {
        const spine = new THREE.Mesh(
          new THREE.BoxGeometry(2.0, 0.65, Math.max(24, dim.lengthZ * 0.72)),
          ledMat
        );
        spine.position.set(0, dim.bottomY - 0.18, midZ);
        entry.accentGroup.add(spine);
      }
      return;
    }

    // 6. "slender_bar": Delicate dewdrop charm suspended beneath the protruding front tip
    if (silent) return;
    if (spec.hasDewdropCharm) {
      const crystalMaps = this.pbrBank.get("crystal");
      const dewMat = new THREE.MeshPhysicalMaterial({
        color: tone.litHex,
        map: crystalMaps.map,
        roughnessMap: crystalMaps.roughnessMap,
        emissive: new THREE.Color(tone.emissiveHex),
        emissiveIntensity: 0.28,
        roughness: barStyle === "aurora_ribbon" ? 0.58 : 0.24,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        iridescence: barStyle === "aurora_ribbon" ? 0.85 : 0.28,
        transparent: true,
        opacity: 0.92,
        envMap: this.envTexture,
        envMapIntensity: 1.5,
        fog: false,
      });

      const makeTipDew = (px: number): THREE.Group => {
        const g = new THREE.Group();
        g.position.set(px, dim.bottomY - 0.25, dim.frontZ - 5.2);
        const link = new THREE.Mesh(this.sharedCharmRingGeo, collarMat);
        link.position.y = -1.2;
        const drop = new THREE.Mesh(this.sharedCharmPrismGeo, dewMat);
        drop.position.y = -6.8;
        g.add(link, drop);
        return g;
      };

      entry.pendantA = makeTipDew(-Math.min(5.5, dim.halfX * 0.36));
      entry.pendantB = makeTipDew(Math.min(5.5, dim.halfX * 0.36));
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
    const activeBarShape = this.activeStyle.barShape;
    const activeImpactStyle = this.activeStyle.impactStyle;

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
      const bulbEase = rawGlow > 0.01 ? Math.pow(Math.min(1, rawGlow), 0.66) : 0;
      const qLen = Math.round(len);
      const isStructuralWall = Boolean(bar.silent || (bar.locked && halfLen > 95));

      let entry = this.barMeshes.get(bar.id);
      if (!entry) {
        const group = new THREE.Group();
        const barSeed = hashPhase(bar.id);
        const baseMat = bar.silent
          ? this.silentMaterial.clone()
          : this.createStyledBarMaterial(activeBarStyle, tone, barSeed);
        const body = new THREE.Mesh(
          this.getBarGeometry(halfLen, halfThick, depth, activeBarShape, activeBarStyle, isStructuralWall),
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
          fog: false,
        });
        const core = new THREE.Mesh(
          this.getCoreGeometry(halfLen, halfThick, activeBarShape, isStructuralWall),
          coreMat
        );

        const collarMat = this.getCollarMaterialForTone(tone);
        const collarA = new THREE.Mesh(this.sharedCollarGeo, collarMat);
        const collarB = new THREE.Mesh(this.sharedCollarGeo, collarMat);

        const finialMat = new THREE.MeshPhysicalMaterial({
          color: tone.litHex,
          emissive: new THREE.Color(tone.emissiveHex),
          emissiveIntensity: 0.24,
          roughness: 0.14,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          envMap: this.envTexture,
          envMapIntensity: 1.45,
          fog: false,
        });
        const finialA = new THREE.Mesh(this.sharedFinialGeo, finialMat);
        const finialB = new THREE.Mesh(this.sharedFinialGeo, finialMat);

        const accentGroup = new THREE.Group();

        const impactFlash = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.impactStarTex,
            color: tone.emissiveHex,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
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
              fog: false,
            })
          );
          m.rotation.x = Math.PI * 0.38;
          m.visible = false;
          return m;
        };
        const impactRippleA = makeRippleMesh(tone.emissiveHex);
        const impactRippleB = makeRippleMesh(tone.litHex);
        const impactRippleC = makeRippleMesh(tone.emissiveHex);

        const sparkleCount = 14;
        const spPos = new Float32Array(sparkleCount * 3);
        const spGeo = new THREE.BufferGeometry();
        spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
        const spMat = new THREE.PointsMaterial({
          map: this.impactStarTex,
          color: tone.emissiveHex,
          size: 11.5,
          sizeAttenuation: true,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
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

        const wallWash = this.makeWallWashMesh(tone.emissiveHex, 1.0);
        const bgBloomWash = this.makeWallWashMesh(tone.emissiveHex, 0.7);
        const dropShadow = this.makeDropShadowMesh();
        this.scene.add(wallWash, bgBloomWash, dropShadow);

        const wallSocketGroup = new THREE.Group();
        const pivotY = -12.8;
        const cantileverPivot = new THREE.Group();
        cantileverPivot.position.set(0, pivotY, BACKWALL_Z + 1.4);
        const cantileverOffset = new THREE.Group();
        cantileverOffset.position.set(0, -pivotY, -(BACKWALL_Z + 1.4));
        cantileverPivot.add(cantileverOffset);

        cantileverOffset.add(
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
        group.add(wallSocketGroup, cantileverPivot);
        this.scene.add(group);
        entry = {
          group,
          wallSocketGroup,
          cantileverPivot,
          cantileverOffset,
          body,
          core,
          collarA,
          collarB,
          finialA,
          finialB,
          accentGroup,
          ledMat: null,
          pendantA: null,
          pendantB: null,
          impactFlash,
          impactRippleA,
          impactRippleB,
          impactRippleC,
          impactSparkles,
          sparkleSeeds,
          wallWash,
          bgBloomWash,
          dropShadow,
          recoil: createBarRecoilSpring(),
          lastRecoilSeq: 0,
          material: bar.material,
          barStyle: activeBarStyle,
          barShape: activeBarShape,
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
        entry.barShape !== activeBarShape ||
        entry.toneId !== tone.id ||
        entry.silent !== !!bar.silent;

      if (needsRebuild) {
        entry.body.geometry = this.getBarGeometry(
          halfLen,
          halfThick,
          depth,
          activeBarShape,
          activeBarStyle,
          isStructuralWall
        );
        entry.core.geometry = this.getCoreGeometry(
          halfLen,
          halfThick,
          activeBarShape,
          isStructuralWall
        );

        // Side ferrules omitted in Z-cantilevered shelf layout
        entry.collarA.visible = false;
        entry.collarB.visible = false;
        entry.finialA.visible = false;
        entry.finialB.visible = false;

        const nextMat = bar.silent
          ? this.silentMaterial.clone()
          : this.createStyledBarMaterial(activeBarStyle, tone, entry.phase);
        (entry.body.material as THREE.Material).dispose();
        entry.body.material = nextMat;
        (entry.core.material as THREE.MeshBasicMaterial).color.setHex(tone.coreHex);
        const fMat = entry.finialA.material as THREE.MeshPhysicalMaterial;
        fMat.color.setHex(tone.litHex);
        fMat.emissive.setHex(tone.emissiveHex);
        (entry.wallWash.material as THREE.MeshBasicMaterial).color.setHex(tone.emissiveHex);
        (entry.bgBloomWash.material as THREE.MeshBasicMaterial).color.setHex(tone.emissiveHex);

        this.rebuildBarAccents(
          entry,
          activeBarShape,
          activeBarStyle,
          tone,
          halfLen,
          halfThick,
          depth,
          !!bar.silent,
          isStructuralWall
        );

        entry.cachedLen = qLen;
        entry.material = bar.material;
        entry.barStyle = activeBarStyle;
        entry.barShape = activeBarShape;
        entry.toneId = tone.id;
        entry.silent = !!bar.silent;
      }

      // Trigger per-bar damped spring impulse once per physical collision
      if (impactState && impactState.seq !== entry.lastRecoilSeq) {
        entry.lastRecoilSeq = impactState.seq;
        const projX = computeLocalHitX(
          bar.ax,
          bar.ay,
          bar.bx,
          bar.by,
          impactState.hitX,
          impactState.hitY
        );
        const hitXLocal = flippedDir ? -projX : projX;
        entry.lastLocalHitX = hitXLocal;
        const normHitX = halfLen > 1 ? hitXLocal / halfLen : 0;
        impulseBarRecoil(
          entry.recoil,
          impactState.intensity,
          normHitX,
          activeBarShape,
          this.reducedMotion
        );
      }
      stepBarRecoilSpring(entry.recoil, dt);

      const isSel = selectedId === bar.id;
      const bodyMat = entry.body.material as THREE.MeshPhysicalMaterial;
      const finialMat = entry.finialA.material as THREE.MeshPhysicalMaterial;
      const shapeDim = getBarShapeDimensions(
        halfThick,
        depth,
        activeBarShape,
        halfLen,
        isStructuralWall
      );

      // Idle paddles stay crisp & luminous; struck paddles surge with pure saturated color (never chalky white washout!)
      if (!bar.silent) {
        const brightAtten = this.isBrightWorld ? 0.88 : 1.0;
        const litBlend = (activeImpactStyle === "zen_whisper" ? bulbEase * 0.28 : bulbEase * 0.42) * brightAtten;
        if (activeBarStyle === "artisan_marimba") {
          this.tmpColorA.setHex(0xffffff);
          this.tmpColorB.setHex(tone.litHex);
          bodyMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, litBlend * 0.65);
        } else if (activeBarStyle === "sculpted_brass") {
          this.tmpColorA.setHex(tone.baseHex);
          this.tmpColorB.setHex(tone.litHex);
          this.tmpColorA.lerp(this.tmpColorB, litBlend * 0.45);
          bodyMat.color.setRGB(
            Math.min(1, Math.max(0.22, this.tmpColorA.r)),
            Math.min(1, Math.max(0.22, this.tmpColorA.g)),
            Math.min(1, Math.max(0.22, this.tmpColorA.b)),
            THREE.LinearSRGBColorSpace
          );
        } else {
          this.tmpColorA.setHex(tone.baseHex);
          this.tmpColorB.setHex(tone.litHex);
          bodyMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, litBlend);
        }

        // Preserve vibrant chroma under AgX tone mapping: anchor emissive on tone.emissiveHex,
        // tinting only slightly toward tone.litHex on peak impact instead of washing out to pure white.
        this.tmpColorA.setHex(tone.emissiveHex);
        this.tmpColorB.setHex(tone.litHex);
        bodyMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, bulbEase * 0.14 + pulseEnv.contactPeak * 0.18);
        const emissiveMul =
          (activeImpactStyle === "kintsugi_bloom"
            ? 2.35
            : activeImpactStyle === "zen_whisper"
              ? 1.55
              : 2.15) * brightAtten;
        const restEmissive = this.isBrightWorld ? 0.36 : 0.72;
        bodyMat.emissiveIntensity = isSel
          ? Math.max(0.95, restEmissive + bulbEase * emissiveMul)
          : restEmissive + bulbEase * emissiveMul;
        finialMat.emissiveIntensity = (0.24 + bulbEase * 1.15) * brightAtten;

        if (entry.ledMat) {
          this.tmpColorA.setHex(tone.emissiveHex);
          this.tmpColorB.setHex(tone.litHex);
          entry.ledMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, pulseEnv.contactPeak * 0.18);
          entry.ledMat.emissiveIntensity =
            (activeBarShape === "neon_plinth" ? 0.82 : 0.62) +
            bulbEase * (activeBarShape === "neon_plinth" ? 2.25 : 1.85) * brightAtten;
        }
      } else {
        bodyMat.emissive.setHex(0xc5a77c);
        bodyMat.emissiveIntensity = isSel ? 0.18 : 0;
        finialMat.emissiveIntensity = 0;
      }

      const coreMat = entry.core.material as THREE.MeshBasicMaterial;
      const showCore = activeBarShape === "slender_bar" || activeBarShape === "crystal_prism";
      const coreStrength = activeImpactStyle === "kintsugi_bloom" ? 0.78 : 0.65;
      coreMat.opacity =
        !showCore || bar.silent ? 0 : bulbEase > 0.01 ? bulbEase * coreStrength * (this.isBrightWorld ? 0.8 : 1.0) : 0;

      if (entry.pendantA && entry.pendantB) {
        const sway =
          Math.sin(this.clock * 1.6 + entry.phase) * 0.05 +
          Math.sin(this.clock * 14 + entry.phase) * bulbEase * 0.24;
        entry.pendantA.rotation.z = sway;
        entry.pendantB.rotation.z = -sway * 0.92;
      }

      // Localized Impact-Point Contact Highlight (clamped cleanly onto visible shelf width)
      if (!bar.silent && (pulseEnv.active || bulbEase > 0.03)) {
        const hitXLocal = THREE.MathUtils.clamp(
          entry.lastLocalHitX,
          -shapeDim.halfX * 0.82,
          shapeDim.halfX * 0.82
        );
        const strikeY = shapeDim.topY + 0.9;
        const brightScale = this.isBrightWorld ? 0.84 : 1.0;

        // 1. Vibrant colored contact starburst flare matching the struck bar
        const flashPower = Math.max(pulseEnv.contactPeak, bulbEase * 0.55);
        const flashMat = entry.impactFlash.material as THREE.SpriteMaterial;
        flashMat.color.setHex(
          activeImpactStyle === "kintsugi_bloom"
            ? 0xffc842
            : activeImpactStyle === "zen_whisper"
              ? tone.litHex
              : tone.emissiveHex
        );
        const flashGain = (activeImpactStyle === "zen_whisper" ? 0.52 : 0.78) * brightScale;
        entry.impactFlash.visible = flashPower > 0.02;
        entry.impactFlash.position.set(hitXLocal, strikeY + 0.8, 2.5);
        const flashScale =
          (activeImpactStyle === "zen_whisper" ? 16 : 22) + flashPower * 26;
        entry.impactFlash.scale.set(flashScale * 1.38, flashScale * 0.92, 1);
        flashMat.opacity = Math.min(0.84, flashPower * flashGain);

        // 2. Crisp colored acoustic contact rings matching the bar's vivid palette
        const ripProg = pulseEnv.active ? pulseEnv.rippleProgress : 1 - bulbEase;
        const ripAlpha = (pulseEnv.active ? pulseEnv.rippleAlpha : bulbEase * 0.55) * 0.72;
        const matA = entry.impactRippleA.material as THREE.MeshBasicMaterial;
        const matB = entry.impactRippleB.material as THREE.MeshBasicMaterial;
        const matC = entry.impactRippleC.material as THREE.MeshBasicMaterial;

        if (activeImpactStyle === "water_caustic") {
          matA.color.setHex(tone.emissiveHex);
          matB.color.setHex(tone.litHex);
          matC.color.setHex(tone.emissiveHex);
        } else if (activeImpactStyle === "kintsugi_bloom") {
          matA.color.setHex(0xffc438);
          matB.color.setHex(tone.emissiveHex);
          matC.color.setHex(0xff9a28);
        } else if (activeImpactStyle === "zen_whisper") {
          matA.color.setHex(tone.litHex);
        } else {
          matA.color.setHex(tone.emissiveHex);
          matB.color.setHex(tone.litHex);
          matC.color.setHex(tone.emissiveHex);
        }

        if (ripAlpha > 0.02) {
          const ringReach = activeImpactStyle === "water_caustic" ? 42 : 36;
          entry.impactRippleA.visible = true;
          entry.impactRippleA.position.set(hitXLocal, strikeY + 1.0, 2.5);
          const rA = 9 + ripProg * ringReach;
          entry.impactRippleA.scale.set(rA, rA, 1);
          matA.opacity = Math.min(0.92, ripAlpha * (activeImpactStyle === "zen_whisper" ? 0.72 : 0.92));

          const multiRing = activeImpactStyle !== "zen_whisper";
          entry.impactRippleB.visible = multiRing && ripProg > 0.06;
          entry.impactRippleB.position.set(hitXLocal, strikeY + 1.4, 2.8);
          const rB = 6 + Math.max(0, ripProg - 0.06) * (ringReach * 0.72);
          entry.impactRippleB.scale.set(rB, rB, 1);
          matB.opacity = Math.min(0.75, ripAlpha * 0.68);

          entry.impactRippleC.visible = false;
        } else {
          entry.impactRippleA.visible = false;
          entry.impactRippleB.visible = false;
          entry.impactRippleC.visible = false;
        }

        // 3. Rising colored impact sparkles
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
            activeImpactStyle === "kintsugi_bloom" ? 0xffc642 : tone.emissiveHex
          );
          for (let i = 0; i < entry.sparkleSeeds.length; i++) {
            const sd = entry.sparkleSeeds[i];
            const ease = 1 - Math.exp(-tSec * 3.4);
            posAttr.setXYZ(
              i,
              hitXLocal + sd.vx * ease * 1.15,
              strikeY + sd.vy * ease * 1.1,
              sd.vz * ease + 2.5
            );
          }
          posAttr.needsUpdate = true;
          spMat.opacity = Math.min(0.95, pulseEnv.sparkleAlpha * 0.95);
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

      // Grounded directional cast drop-shadow on backdrop wall (scaled for protruding shelf at BACKWALL_Z = -66)
      const shadowMat = entry.dropShadow.material as THREE.MeshBasicMaterial;
      const sunOffX = THREE.MathUtils.clamp(-this.activeSunDir.x * 40, -48, 48);
      const sunOffY = THREE.MathUtils.clamp(-this.activeSunDir.y * 40 - 10, -52, -12);
      const shapeShadowW = shapeDim.widthX * 1.2 + 16;
      const shapeShadowH = 26 + shapeDim.lengthZ * 0.34;
      const shapeShadowDropY = activeBarShape === "resonator_xylo" ? -5 : -2;
      entry.dropShadow.visible = true;
      entry.dropShadow.position.set(
        midX + sunOffX,
        -midY + sunOffY + shapeShadowDropY + entry.recoil.dispY * 0.45,
        BACKWALL_Z + 0.35
      );
      entry.dropShadow.rotation.z = -angle + entry.recoil.tiltZ * 0.6;
      entry.dropShadow.scale.set(shapeShadowW, shapeShadowH, 1);
      const shadowBaseOp = this.renderer.shadowMap.enabled ? 0.3 : 0.48;
      shadowMat.opacity = shadowBaseOp * (1 - bulbEase * 0.2);

      // Vibrant Dual-Layer Colored Illumination behind each bar (lively halo on strike + subtle idle aura)
      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      const bloomMat = entry.bgBloomWash.material as THREE.MeshBasicMaterial;
      if (!bar.silent) {
        const brightGuard = this.isBrightWorld ? 0.66 : 1.0;
        const spillGain =
          (activeImpactStyle === "zen_whisper"
            ? 0.85
            : activeBarShape === "neon_plinth"
              ? 1.25
              : 1.12) * brightGuard;
        const idleHalo = this.isBrightWorld ? 0.08 : 0.15;

        entry.wallWash.visible = true;
        entry.wallWash.position.set(midX, -midY - 4 + entry.recoil.dispY * 0.4, BACKWALL_Z + 0.9);
        entry.wallWash.rotation.z = -angle + entry.recoil.tiltZ * 0.5;
        const wx = Math.max(155, shapeDim.lengthZ * 1.72) * (0.9 + bulbEase * 0.22);
        const wy = Math.max(130, shapeDim.lengthZ * 1.38) * (0.9 + bulbEase * 0.22);
        entry.wallWash.scale.set(wx, wy, 1);
        washMat.opacity = Math.min(0.64, (idleHalo + bulbEase * 0.54) * spillGain);

        if (bulbEase > 0.02) {
          entry.bgBloomWash.visible = true;
          entry.bgBloomWash.position.set(midX, -midY - 3, BACKWALL_Z + 0.65);
          entry.bgBloomWash.rotation.z = 0;
          const bloomSize = Math.max(300, shapeDim.lengthZ * 2.75) * (0.88 + bulbEase * 0.22);
          entry.bgBloomWash.scale.set(bloomSize * 1.14, bloomSize * 0.94, 1);
          bloomMat.opacity = Math.min(0.4, bulbEase * 0.34 * spillGain);

          this.activeLampCandidates.push({
            x: midX,
            y: -midY - 4,
            color: tone.emissiveHex,
            power: bulbEase * (this.isBrightWorld ? 3.2 : 5.2),
            radius: 380,
          });
        } else {
          entry.bgBloomWash.visible = false;
        }
      } else {
        entry.wallWash.visible = false;
        entry.bgBloomWash.visible = false;
      }

      // Stationary wall-socket anchor + hinged cantilevered boom & protruding shelf
      const selOffsetZ = isSel ? 4 : 0;
      const pivotY = -12.8;
      entry.group.position.set(midX, -midY, selOffsetZ);
      entry.group.rotation.set(0, 0, -angle);
      entry.wallSocketGroup.position.set(0, 0, -selOffsetZ);
      entry.cantileverPivot.rotation.set(entry.recoil.pitchX * 0.34, 0, entry.recoil.tiltZ);
      entry.cantileverOffset.position.set(
        0,
        -pivotY + entry.recoil.dispY * 0.35 - flex * 0.25,
        -(BACKWALL_Z + 1.4)
      );
      entry.cantileverOffset.scale.set(1 + flexGlow * 0.015, 1 - flexGlow * 0.05, 1 + bulbEase * 0.02);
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
    this.scene.remove(entry.bgBloomWash);
    this.scene.remove(entry.dropShadow);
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
    (entry.bgBloomWash.material as THREE.Material).dispose();
    (entry.dropShadow.material as THREE.Material).dispose();
    this.disposeGroupSafely(entry.wallSocketGroup);
    this.disposeGroupSafely(entry.accentGroup);
    entry.ledMat = null;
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

        // Cantilever stem & round wall socket anchoring bumper back to BACKWALL_Z
        const stemLen = Math.max(8, Math.abs(BACKWALL_Z));
        const stem = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
        stem.rotation.x = Math.PI * 0.5;
        stem.scale.set(2.1, stemLen, 2.1);
        stem.position.set(0, 0, BACKWALL_Z * 0.5);
        stem.castShadow = true;

        const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
        flange.rotation.x = Math.PI * 0.5;
        flange.scale.set(5.2, 2.0, 5.2);
        flange.position.set(0, 0, BACKWALL_Z + 1.0);
        flange.castShadow = true;

        group.add(flange, stem, collar, dome, ringTube);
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
      entry.collar.scale.set(p, p, 1 - pulse * 0.14);
      entry.dome.scale.set(p, p, 1 - pulse * 0.14);
      entry.ringTube.scale.set(p, p, 1);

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

        // Cantilever stem & round wall socket anchoring emitter back to BACKWALL_Z
        const stemZStart = BACKWALL_Z - 2 + 1.0;
        const stemLen = Math.max(8, Math.abs(stemZStart));
        const stem = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
        stem.rotation.x = Math.PI * 0.5;
        stem.scale.set(2.4, stemLen, 2.4);
        stem.position.set(0, 0, stemZStart * 0.5);
        stem.castShadow = true;

        const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
        flange.rotation.x = Math.PI * 0.5;
        flange.scale.set(6.0, 2.2, 6.0);
        flange.position.set(0, 0, stemZStart);
        flange.castShadow = true;

        group.add(flange, stem, bezel, face, spinRing, core);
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
    let leadColor = 0;
    let leadPower = 0;
    for (let i = 0; i < this.LAMP_LIGHT_COUNT; i++) {
      const pl = this.lampLights[i];
      const cand = this.activeLampCandidates[i];
      if (cand && cand.power > 0.03) {
        pl.color.setHex(cand.color);
        pl.intensity = cand.power;
        pl.distance = cand.radius;
        pl.position.set(cand.x, cand.y, 24);
        if (i === 0) {
          leadColor = cand.color;
          leadPower = Math.min(1, cand.power / 6.0);
        }
      } else {
        pl.intensity = 0;
      }
    }

    // Gentle scene-wide ambient fill tint from strongest struck note (non-glaring)
    if (leadPower > 0.02) {
      this.tmpColorA.setHex(leadColor);
      const fillAmt = this.isBrightWorld ? 0.16 : 0.34;
      this.warmLight.color.copy(this.baseWarmColor).lerp(this.tmpColorA, leadPower * fillAmt);
      this.warmLight.intensity = this.baseWarmIntensity + leadPower * (this.isBrightWorld ? 0.08 : 0.18);
    } else {
      this.warmLight.color.copy(this.baseWarmColor);
      this.warmLight.intensity = this.baseWarmIntensity;
    }
  }

  private applyThemeState3D(
    state: ThemeTransitionState,
    dt: number,
    fx: number,
    fyThree: number,
    reactive?: WorldReactiveState
  ): void {
    const { fromTheme, toTheme, blend, isTransitioning, quality, backdropMode, focusBlend } = state;
    const lerpNum = (a: number, b: number) => a + (b - a) * blend;
    const blendFocus = (scenicVal: number, focusVal: number) =>
      scenicVal + (focusVal - scenicVal) * focusBlend;

    const fromFocus = computeFocusStageParams(fromTheme.id, "focus");
    const fromScenic = computeFocusStageParams(fromTheme.id, "scenic");
    const toFocus = computeFocusStageParams(toTheme.id, "focus");
    const toScenic = computeFocusStageParams(toTheme.id, "scenic");

    const veilOpacity = lerpNum(
      blendFocus(fromScenic.veilOpacity, fromFocus.veilOpacity),
      blendFocus(toScenic.veilOpacity, toFocus.veilOpacity)
    );
    const focusRadius = lerpNum(fromFocus.focusRadius, toFocus.focusRadius);
    const dioramaPushZ = lerpNum(
      blendFocus(fromScenic.dioramaPushZ, fromFocus.dioramaPushZ),
      blendFocus(toScenic.dioramaPushZ, toFocus.dioramaPushZ)
    );
    const dioramaExpandXY = lerpNum(
      blendFocus(fromScenic.dioramaExpandXY, fromFocus.dioramaExpandXY),
      blendFocus(toScenic.dioramaExpandXY, toFocus.dioramaExpandXY)
    );
    const fogMultiplier = lerpNum(
      blendFocus(fromScenic.fogMultiplier, fromFocus.fogMultiplier),
      blendFocus(toScenic.fogMultiplier, toFocus.fogMultiplier)
    );
    const desaturation = lerpNum(
      blendFocus(fromScenic.desaturation, fromFocus.desaturation),
      blendFocus(toScenic.desaturation, toFocus.desaturation)
    );
    const vignetteStrength = lerpNum(
      blendFocus(fromScenic.vignetteStrength, fromFocus.vignetteStrength),
      blendFocus(toScenic.vignetteStrength, toFocus.vignetteStrength)
    );
    const skyRayScale = lerpNum(
      blendFocus(fromScenic.skyRayScale, fromFocus.skyRayScale),
      blendFocus(toScenic.skyRayScale, toFocus.skyRayScale)
    );
    const skyOverlayScale = lerpNum(
      blendFocus(fromScenic.skyOverlayScale, fromFocus.skyOverlayScale),
      blendFocus(toScenic.skyOverlayScale, toFocus.skyOverlayScale)
    );

    // Slow-smoothed audio breath (ambient horizon pulse, never strobing)
    const targetBreath = Math.min(1, Math.max(this.audioEnergy, reactive?.energy ?? 0) * 0.9);
    const breathRate = targetBreath > this.audioBreath ? 2.2 : 0.85;
    this.audioBreath += (targetBreath - this.audioBreath) * Math.min(1, dt * breathRate);

    this.focusWashColorA.setHex(getWorldFocusWashHex(fromTheme.id));
    this.focusWashColorB.setHex(getWorldFocusWashHex(toTheme.id));
    this.focusWashMaterial.uniforms.uColor.value
      .copy(this.focusWashColorA)
      .lerp(this.focusWashColorB, blend);
    this.focusWashMaterial.uniforms.uOpacity.value = veilOpacity;
    this.focusWashMaterial.uniforms.uRadius.value = focusRadius;
    this.focusWashMaterial.uniforms.uAspect.value = this.camera.aspect;
    this.focusWashMaterial.uniforms.uFocusAmount.value = focusBlend;
    this.focusWashMaterial.uniforms.uAudioBreath.value = this.audioBreath;

    // Push & expand background 3D diorama outward around the camera focus so the center stays uncluttered
    this.worldContainer.scale.set(dioramaExpandXY, dioramaExpandXY, 1);
    this.worldContainer.position.set(
      fx * (1 - dioramaExpandXY),
      fyThree * (1 - dioramaExpandXY),
      dioramaPushZ
    );

    // 1. Mount / swap active 3D miniature world diorama & apply quality/backdrop mode changes
    if (
      toTheme.id !== this.activeDiorama.id ||
      quality !== this.activeQuality ||
      backdropMode !== this.activeBackdropMode
    ) {
      if (this.outgoingDiorama) {
        this.worldContainer.remove(this.outgoingDiorama.group);
        this.outgoingDiorama.dispose();
        this.outgoingDiorama = null;
      }
      if (
        quality !== this.activeQuality ||
        backdropMode !== this.activeBackdropMode ||
        !isTransitioning
      ) {
        this.worldContainer.remove(this.activeDiorama.group);
        this.activeDiorama.dispose();
        this.outgoingDiorama = null;
      } else {
        this.outgoingDiorama = this.activeDiorama;
      }
      this.activeQuality = quality;
      this.activeBackdropMode = backdropMode;
      this.renderer.setPixelRatio(
        this.isSoftwareGl || quality === "low"
          ? 1
          : Math.min(window.devicePixelRatio || 1, 2)
      );
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality === "high";
      this.activeDiorama = buildDioramaForWorld(toTheme.id, quality, backdropMode);
      this.worldContainer.add(this.activeDiorama.group);
    }

    const syncSkyFocusUniforms = (mat: THREE.ShaderMaterial) => {
      if (mat.uniforms.uFocusAmount) mat.uniforms.uFocusAmount.value = focusBlend;
      if (mat.uniforms.uDesaturation) mat.uniforms.uDesaturation.value = desaturation;
      if (mat.uniforms.uVignette) mat.uniforms.uVignette.value = vignetteStrength;
      if (mat.uniforms.uAudioBreath) mat.uniforms.uAudioBreath.value = this.audioBreath;
    };
    syncSkyFocusUniforms(this.activeDiorama.backdropMaterial);
    if (this.outgoingDiorama) {
      syncSkyFocusUniforms(this.outgoingDiorama.backdropMaterial);
    }

    // 2. Crossfade sky shaders, volumetric overlays, and 3D world diorama opacities
    if (this.outgoingDiorama && isTransitioning) {
      this.skyPlaneFrom.material = this.outgoingDiorama.backdropMaterial;
      this.outgoingDiorama.backdropMaterial.uniforms.uOpacity.value = 1;
      this.skyPlaneTo.material = this.activeDiorama.backdropMaterial;
      this.activeDiorama.backdropMaterial.uniforms.uOpacity.value = blend;
      this.skyPlaneTo.visible = true;
      this.outgoingDiorama.setOpacity(1 - blend);
      this.activeDiorama.setOpacity(blend);
      this.updateDiorama(
        this.outgoingDiorama,
        dt,
        this.clock,
        fx,
        fyThree,
        reactive
      );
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
    this.updateDiorama(this.activeDiorama, dt, this.clock, fx, fyThree, reactive);

    // Optional volumetric sky overlay pass (e.g. Abyssal Bloom underwater volumetric god rays)
    if (this.activeDiorama.skyOverlayMaterial) {
      this.skyOverlayMesh.material = this.activeDiorama.skyOverlayMaterial;
      this.activeDiorama.skyOverlayMaterial.uniforms.uOpacity.value =
        (isTransitioning ? blend : 1.0) * skyOverlayScale;
      this.skyOverlayMesh.visible = true;
    } else if (this.outgoingDiorama?.skyOverlayMaterial && isTransitioning) {
      this.skyOverlayMesh.material = this.outgoingDiorama.skyOverlayMaterial;
      this.outgoingDiorama.skyOverlayMaterial.uniforms.uOpacity.value =
        (1 - blend) * skyOverlayScale;
      this.skyOverlayMesh.visible = true;
    } else {
      this.skyOverlayMesh.visible = false;
    }

    // 3. Smoothly interpolate 3D lighting rig, unified sun direction, FogExp2, AgX exposure, and crepuscular sky rays
    const fl = fromTheme.lighting;
    const tl = toTheme.lighting;
    const fromAtmo = getWorldAtmosphereSpec(fromTheme.id);
    const toAtmo = getWorldAtmosphereSpec(toTheme.id);
    const lerpColor = (target: THREE.Color, aHex: number, bHex: number) => {
      this.tmpColorA.setHex(aHex);
      this.tmpColorB.setHex(bHex);
      target.copy(this.tmpColorA).lerp(this.tmpColorB, blend);
    };

    // Unified sun direction interpolated per world
    this.tmpSunDirA.set(...fromAtmo.sunDirection).normalize();
    this.tmpSunDirB.set(...toAtmo.sunDirection).normalize();
    this.activeSunDir.copy(this.tmpSunDirA).lerp(this.tmpSunDirB, blend).normalize();
    this.sunLight.position.set(
      fx + this.activeSunDir.x * 920,
      fyThree + this.activeSunDir.y * 920,
      Math.max(360, this.activeSunDir.z * 920)
    );
    this.sunLight.target.position.set(fx, fyThree, 0);
    this.sunLight.target.updateMatrixWorld();

    // Subtle aerial perspective fog matched to world horizon (amplified in Focus mode so distant props fade softly)
    lerpColor(this.sceneFog.color, fromAtmo.fogHex, toAtmo.fogHex);
    this.sceneFog.density = lerpNum(fromAtmo.fogDensity, toAtmo.fogDensity) * fogMultiplier;

    // Crepuscular sky rays pass projected from unified world sun direction (tamed in Focus mode)
    const raysFrom = fromAtmo.skyRays;
    const raysTo = toAtmo.skyRays;
    const rayIntensity = lerpNum(raysFrom?.intensity ?? 0, raysTo?.intensity ?? 0) * skyRayScale;
    if (rayIntensity > 0.01 && !this.skyOverlayMesh.visible) {
      this.skyRaysMesh.visible = true;
      // Anchor distant sky sun coherently in the upper sky dome relative to camera view
      this.camera.getWorldDirection(this.tmpCamForward);
      this.tmpSunWorld
        .copy(this.camera.position)
        .addScaledVector(this.tmpCamForward, 1600);
      this.tmpSunWorld.x += this.activeSunDir.x * 760;
      this.tmpSunWorld.y += Math.max(0.14, this.activeSunDir.y * 0.52) * 760;
      const toSun = this.tmpSunDirA.copy(this.tmpSunWorld).sub(this.camera.position).normalize();
      const inFront = toSun.dot(this.tmpCamForward) > 0.05;
      this.tmpSunWorld.project(this.camera);
      const sunU = this.tmpSunWorld.x * 0.5 + 0.5;
      const sunV = this.tmpSunWorld.y * 0.5 + 0.5;
      const offDist = Math.max(
        0,
        Math.max(-sunU, sunU - 1),
        Math.max(-sunV, sunV - 1)
      );
      const vis = inFront ? Math.max(0, 1 - offDist / 0.72) : 0;

      this.skyRaysMat.uniforms.uTime.value = this.clock;
      this.skyRaysMat.uniforms.uOpacity.value = 1.0;
      this.skyRaysMat.uniforms.uSunUv.value.set(sunU, sunV);
      this.skyRaysMat.uniforms.uSunVisible.value = vis;
      this.skyRaysMat.uniforms.uAspect.value = this.camera.aspect;
      this.skyRaysMat.uniforms.uIntensity.value = rayIntensity * 1.42;
      this.skyRaysMat.uniforms.uDensity.value = lerpNum(
        raysFrom?.density ?? raysTo?.density ?? 0.92,
        raysTo?.density ?? raysFrom?.density ?? 0.92
      );
      this.skyRaysMat.uniforms.uDecay.value = lerpNum(
        raysFrom?.decay ?? raysTo?.decay ?? 0.95,
        raysTo?.decay ?? raysFrom?.decay ?? 0.95
      );
      lerpColor(
        this.skyRaysMat.uniforms.uColor.value,
        raysFrom?.colorHex ?? raysTo?.colorHex ?? 0xffe2a8,
        raysTo?.colorHex ?? raysFrom?.colorHex ?? 0xffe2a8
      );
    } else {
      this.skyRaysMesh.visible = false;
    }

    lerpColor(this.hemiLight.color, fl.hemiSkyHex, tl.hemiSkyHex);
    lerpColor(this.hemiLight.groundColor, fl.hemiGroundHex, tl.hemiGroundHex);
    this.hemiLight.intensity = lerpNum(fl.hemiIntensity, tl.hemiIntensity);

    lerpColor(this.sunLight.color, fl.sunHex, tl.sunHex);
    this.sunLight.intensity = lerpNum(fl.sunIntensity, tl.sunIntensity);

    lerpColor(this.rimLight.color, fl.rimHex, tl.rimHex);
    this.rimLight.intensity = lerpNum(fl.rimIntensity, tl.rimIntensity);

    lerpColor(this.baseWarmColor, fl.warmHex, tl.warmHex);
    this.baseWarmIntensity = lerpNum(fl.warmIntensity, tl.warmIntensity);
    this.warmLight.color.copy(this.baseWarmColor);
    this.warmLight.intensity = this.baseWarmIntensity;

    const shMat = this.shadowPlane.material as THREE.ShadowMaterial;
    lerpColor(shMat.color, fl.shadowHex, tl.shadowHex);
    shMat.opacity = Math.min(0.62, lerpNum(fl.shadowOpacity, tl.shadowOpacity) * 1.48);

    this.isBrightWorld = toTheme.readability.luminance === "bright";
    const wallMat = this.backdropLightCatcher.material as THREE.MeshStandardMaterial;
    lerpColor(wallMat.color, fromAtmo.fogHex, toAtmo.fogHex);
    wallMat.opacity = this.isBrightWorld ? 0.1 : 0.18;

    const agxScale = lerpNum(fromAtmo.agxExposureScale, toAtmo.agxExposureScale);
    this.renderer.toneMappingExposure = lerpNum(fl.exposure, tl.exposure) * agxScale;

    // Preserve subtle brightness adaptation ONLY for default Obsidian Chrome ball style
    if (this.activeStyle.ballStyle === "obsidian_chrome") {
      const isBright = toTheme.readability.luminance === "bright";
      this.tmpColorA.setHex(isBright ? 0x626b7e : 0xcad2df);
      this.marbleMat.color.lerp(this.tmpColorA, 0.25);
    }
  }

  private updateDiorama(
    diorama: WorldDiorama3D,
    dt: number,
    clock: number,
    fx: number,
    fyThree: number,
    reactive?: WorldReactiveState
  ): void {
    const params = computeFocusStageParams(diorama.id, this.activeBackdropMode);
    const scaledReactive = reactive
      ? { ...reactive, energy: reactive.energy * params.audioResponse }
      : undefined;
    diorama.update(
      dt * params.motionScale,
      clock * params.motionScale,
      fx,
      fyThree,
      this.audioEnergy * params.audioResponse,
      scaledReactive,
      this.camera
    );
  }

  private updateFocusWashGeometry(fx: number, fyThree: number): void {
    // Keep the atmospheric depth veil strictly in world space behind BACKWALL_Z (-20)
    // so it gently veils 3D world dioramas without ever intersecting bars in 3/4 Persp view.
    this.focusWashTarget.set(fx, fyThree, BACKWALL_Z - 6);
    const dist = Math.max(120, this.camera.position.distanceTo(this.focusWashTarget));
    const visH = 2 * dist * Math.tan((this.camera.fov * Math.PI) / 360);
    const visW = visH * this.camera.aspect;
    this.focusWashMesh.position.set(fx, fyThree, BACKWALL_Z - 6);
    this.focusWashMesh.scale.set(visW * 2.8, visH * 2.4, 1);
    this.renderer.getDrawingBufferSize(this.tmpDrawBufSize);
    this.focusWashMaterial.uniforms.uResolution.value.copy(this.tmpDrawBufSize);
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
      const bSpacing = Math.max(12, Math.min(96, rail.bridgeSpacing || 22));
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
          bridge.scale.set(1.65, localGeom.railSpacing + rodR * 1.2, 1.65);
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
        const zWallLocal = BACKWALL_Z - RAIL_CENTER_Z;
        const postLen = Math.max(8, -halfS - zWallLocal);
        for (const st of localGeom.standoffs) {
          const sx = st.point.x - st.upNormal.x * 1.0;
          const sy = -(st.point.y - st.upNormal.y * 1.0);
          const post = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
          post.rotation.x = Math.PI * 0.5;
          post.scale.set(1.75, postLen, 1.75);
          post.position.set(sx, sy, zWallLocal + postLen * 0.5);
          post.castShadow = true;
          post.receiveShadow = true;
          standoffs.push(post);

          const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
          flange.rotation.x = Math.PI * 0.5;
          flange.scale.set(4.4, 1.8, 4.4);
          flange.position.set(sx, sy, zWallLocal + 0.9);
          flange.castShadow = true;
          standoffs.push(flange);
        }

        const stripMatFront = new THREE.MeshBasicMaterial({
          color: 0xd9be94,
          transparent: true,
          opacity: 0.28,
          fog: false,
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
              fog: false,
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
    if (this.contextLost) return;
    const now = performance.now();
    const dt = Math.min(1 / 30, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    const ambientDt = this.reducedMotion ? 0 : dt;
    this.clock += ambientDt;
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
      ambientDt,
      cameraState.focusX,
      -cameraState.focusY,
      reactive
    );
    this.updateFocusWashGeometry(cameraState.focusX, -cameraState.focusY);
    this.syncRails(world.rails ?? [], selectedId);
    this.syncBars(world.bars, selectedId, dt);
    this.syncBumpers(world.bumpers);
    this.syncSplitters(world.splitters, ambientDt);
    this.syncEmitters(world.emitters, ambientDt);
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
      const labelPos = this.projectToScreen(mx, topY, 6, viewW, viewH);

      if (isSel) {
        const pa = this.projectToScreen(bar.ax, bar.ay, 2.5, viewW, viewH);
        const pb = this.projectToScreen(bar.bx, bar.by, 2.5, viewW, viewH);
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
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost, false);
    this.canvas.removeEventListener("webglcontextrestored", this.handleContextRestored, false);
    this.focusWashMesh.geometry.dispose();
    this.focusWashMaterial.dispose();
    for (const geo of this.barGeoCache.values()) geo.dispose();
    for (const geo of this.rimGeoCache.values()) geo.dispose();
    for (const geo of this.coreGeoCache.values()) geo.dispose();
    this.barGeoCache.clear();
    this.rimGeoCache.clear();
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
    this.sharedWallFlangeGeo.dispose();
    this.sharedWallTrimGeo.dispose();
    this.sharedPinCapGeo.dispose();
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
    this.boomDarkMat.dispose();
    this.railGraphiteMat.dispose();
    this.railChampagneMat.dispose();
    for (const entry of this.barMeshes.values()) {
      this.disposeBarEntry(entry);
    }
    this.barMeshes.clear();
    for (const entry of this.bumperMeshes.values()) {
      entry.collar.geometry.dispose();
      (entry.collar.material as THREE.Material).dispose();
      entry.dome.geometry.dispose();
      (entry.dome.material as THREE.Material).dispose();
      entry.ringTube.geometry.dispose();
      (entry.ringTube.material as THREE.Material).dispose();
      (entry.wallWash.material as THREE.Material).dispose();
    }
    this.bumperMeshes.clear();
    for (const entry of this.splitterMeshes.values()) {
      entry.crystal.geometry.dispose();
      (entry.crystal.material as THREE.Material).dispose();
      (entry.wallWash.material as THREE.Material).dispose();
    }
    this.splitterMeshes.clear();
    for (const entry of this.emitterMeshes.values()) {
      entry.bezel.geometry.dispose();
      entry.face.geometry.dispose();
      (entry.face.material as THREE.Material).dispose();
      entry.spinRing.geometry.dispose();
      (entry.spinRing.material as THREE.Material).dispose();
      entry.core.geometry.dispose();
      (entry.core.material as THREE.Material).dispose();
    }
    this.emitterMeshes.clear();
    for (const entry of this.ringMeshes.values()) {
      entry.torus.geometry.dispose();
      (entry.torus.material as THREE.Material).dispose();
      entry.core.geometry.dispose();
      (entry.core.material as THREE.Material).dispose();
      (entry.wallWash.material as THREE.Material).dispose();
    }
    this.ringMeshes.clear();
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
    this.railMeshes.clear();
    for (const entry of this.marbleMeshes.values()) {
      (entry.coreMedallion.material as THREE.Material).dispose();
      (entry.innerPearl.material as THREE.Material).dispose();
      (entry.rimSprite.material as THREE.Material).dispose();
      entry.trailMesh.geometry.dispose();
      (entry.trailMesh.material as THREE.Material).dispose();
      entry.trailDots.geometry.dispose();
      (entry.trailDots.material as THREE.Material).dispose();
    }
    this.marbleMeshes.clear();
    this.activeDiorama.dispose();
    if (this.outgoingDiorama) {
      this.outgoingDiorama.dispose();
      this.outgoingDiorama = null;
    }
    this.skyRaysMat.dispose();
    this.skyQuadGeo.dispose();
    this.shadowPlane.geometry.dispose();
    (this.shadowPlane.material as THREE.Material).dispose();
    this.backdropLightCatcher.geometry.dispose();
    (this.backdropLightCatcher.material as THREE.Material).dispose();
    this.wallWashTex.dispose();
    this.dropShadowTex.dispose();
    this.pbrBank.dispose();
    this.envTexture.dispose();
    this.softDot.dispose();
    this.impactStarTex.dispose();
    this.renderer.dispose();
  }
}

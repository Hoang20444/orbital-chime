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
  buildAcousticGrommetGeometry,
  buildEmitterNozzleGeometry,
  buildFacetedPrismGeometry,
  buildMachinedFastenerCapGeometry,
  buildMachinedWallEscutcheonGeometry,
  buildSmoothBumperDomeGeometry,
  buildSmoothBumperHousingGeometry,
  buildSmoothCabochonGeometry,
  buildSmoothDewdropGeometry,
  buildTurnedFerruleGeometry,
} from "./smoothInstrumentGeometry.ts";
import {
  buildBarShapeGeometry,
  buildPaddleRimBezelGeometry,
  buildSideClampGeometry,
  createBarRecoilSpring,
  getBarShapeDimensions,
  impulseBarRecoil,
  pickAcousticInstrumentKind,
  stepBarRecoilSpring,
  type AcousticInstrumentKind,
  type BarRecoilSpring,
} from "./barShapeGeometry.ts";
import {
  MAX_REFLECTED_MARBLES,
  applyConductorMetalShader,
  applyGlassSwirlMarbleShader,
  applyGlossyMarbleShader,
  applyMarbleReflectionShader,
  applyTonewoodShader,
  createGlossyMarbleUniforms,
  createMarbleReflectionUniforms,
  type GlossyMarbleUniforms,
  type MarbleReflectionUniforms,
} from "./craftPbrShaders.ts";
import { StudioFaceplateBank, pickStudioMotif } from "./studioFaceplates.ts";
import { StudioPostFx } from "./studioPostFx.ts";
import { getWorldAtmosphereSpec } from "../theme/worlds/worldAtmosphereConfig.ts";
import { createCrepuscularSkyRaysShader } from "../theme/worlds/worldAtmosphereShaders3d.ts";
import type { CameraState, RenderOptions } from "./renderer.ts";

/* ------------------------------------------------------------------ */
/*  Sculpted Crystal & Percussion Instrument Bar State                 */
/* ------------------------------------------------------------------ */

const RAIL_CENTER_Z = 2.5;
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
  bulbHalo: THREE.Sprite;
  accentGroup: THREE.Group;
  ledMat: THREE.MeshPhysicalMaterial | null;
  faceplateMat: THREE.MeshPhysicalMaterial | null;
  pendantA: THREE.Group | null;
  pendantB: THREE.Group | null;
  dropShadow: THREE.Mesh;
  recoil: BarRecoilSpring;
  lastRecoilSeq: number;
  material: MaterialType;
  barStyle: BarStyleId;
  barShape: BarShapeId;
  hardwareStyle: HardwareStyleId;
  acousticKind: AcousticInstrumentKind;
  toneId: string;
  silent: boolean;
  cachedLen: number;
  cachedLaneZ: number;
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
  localGeom: RailGeometry;
  lastX: number;
  lastY: number;
  lastRot: number;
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
  innerGlowSprite: THREE.Sprite;
  haloRing: THREE.Mesh;
  contrastRim: THREE.Mesh;
  rimSprite: THREE.Sprite;
  trailMesh: THREE.Mesh;
  trailDots: THREE.Points;
  ballStyle: BallStyleId;
  prevVx: number;
  prevVy: number;
  dustCarry: number;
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

  // Tight optical specular pinpoint core (avoids blown-out white cloud haze)
  const core = g.createRadialGradient(cx, cy, 0, cx, cy, size * 0.36);
  core.addColorStop(0, "rgba(255, 255, 252, 0.96)");
  core.addColorStop(0.14, "rgba(255, 246, 220, 0.68)");
  core.addColorStop(0.38, "rgba(255, 224, 168, 0.18)");
  core.addColorStop(0.72, "rgba(255, 210, 148, 0.03)");
  core.addColorStop(1, "rgba(255, 210, 148, 0)");
  g.fillStyle = core;
  g.fillRect(0, 0, size, size);

  // Delicate photographic lens-glint crosshairs
  g.save();
  g.translate(cx, cy);
  const drawRay = (len: number, thick: number, angle: number, alpha: number) => {
    g.save();
    g.rotate(angle);
    const rg = g.createLinearGradient(-len, 0, len, 0);
    rg.addColorStop(0, "rgba(255,246,226,0)");
    rg.addColorStop(0.44, `rgba(255,250,236,${(alpha * 0.48).toFixed(2)})`);
    rg.addColorStop(0.5, `rgba(255,255,255,${alpha.toFixed(2)})`);
    rg.addColorStop(0.56, `rgba(255,250,236,${(alpha * 0.48).toFixed(2)})`);
    rg.addColorStop(1, "rgba(255,246,226,0)");
    g.fillStyle = rg;
    g.fillRect(-len, -thick * 0.5, len * 2, thick);
    g.restore();
  };
  drawRay(size * 0.44, 2.0, 0, 0.85);
  drawRay(size * 0.34, 1.8, Math.PI * 0.5, 0.72);
  drawRay(size * 0.22, 1.2, Math.PI * 0.25, 0.4);
  drawRay(size * 0.22, 1.2, -Math.PI * 0.25, 0.4);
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
  const w = 256;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const img = g.createImageData(w, h);
  const data = img.data;

  // Smooth analytical rounded-rectangle SDF with dual Gaussian umbra + penumbra falloff
  // (zero banding or concentric stair-steps even at 300%+ close-up zoom)
  const cx = w * 0.5;
  const cy = h * 0.5;
  const bx = w * 0.27;
  const by = h * 0.16;
  const cornerR = 14;
  const invSigmaCore = 1 / 16;
  const invSigmaSoft = 1 / 34;

  for (let py = 0; py < h; py++) {
    const dy = Math.abs(py + 0.5 - cy) - (by - cornerR);
    for (let px = 0; px < w; px++) {
      const dx = Math.abs(px + 0.5 - cx) - (bx - cornerR);
      const qx = Math.max(dx, 0);
      const qy = Math.max(dy, 0);
      const sd = Math.hypot(qx, qy) + Math.min(Math.max(dx, dy), 0) - cornerR;

      const dPos = Math.max(0, sd);
      const core = Math.exp(-(dPos * invSigmaCore) * (dPos * invSigmaCore));
      const soft = Math.exp(-(dPos * invSigmaSoft) * (dPos * invSigmaSoft));
      // Smooth edge fade to guaranteed 0 alpha at texture borders so no rectangle seam ever appears
      const edgeX = Math.min(1, Math.min(px, w - 1 - px) / 14);
      const edgeY = Math.min(1, Math.min(py, h - 1 - py) / 12);
      const edgeFade = edgeX * edgeX * (3 - 2 * edgeX) * (edgeY * edgeY * (3 - 2 * edgeY));

      const alpha = Math.min(1, (core * 0.52 + soft * 0.34) * edgeFade);
      const idx = (py * w + px) * 4;
      data[idx] = 0;
      data[idx + 1] = 0;
      data[idx + 2] = 0;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  g.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function buildDualRodTube(
  pts: Vec2[],
  z: number,
  radius: number,
  upNormals?: Vec2[],
  upOffset = 0
): THREE.TubeGeometry {
  const vecs = pts.map((p, i) => {
    const n = upNormals ? upNormals[i] : undefined;
    const ox = n ? n.x * upOffset : 0;
    const oy = n ? n.y * upOffset : 0;
    return new THREE.Vector3(p.x + ox, -(p.y + oy), z);
  });
  const curve = new THREE.CatmullRomCurve3(vecs);
  return new THREE.TubeGeometry(curve, 96, radius, 20, false);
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
  return new THREE.TubeGeometry(curve, 84, 0.62, 12, false);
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
  private faceplateBank = new StudioFaceplateBank();
  private studioPostFx: StudioPostFx | null = null;
  private studioOpticsEnabled = true;
  private isStudioWall = false;
  private isGalleryWall = false;
  private softDot: THREE.CanvasTexture;
  private impactStarTex: THREE.CanvasTexture;

  private activeStyleVersion = -1;
  private activeStyle: InstrumentStyleSelection = instrumentStyleManager.getActiveSelection();
  private isBrightWorld = false;

  // Lightweight pool of soft local lights for rich dynamic musical spill
  private readonly LAMP_LIGHT_COUNT = 5;
  private lampLights: THREE.PointLight[] = [];
  private activeLampCandidates: ActiveLampLight[] = [];
  private overlayHadContent = true;
  private marbleReflectUniforms: MarbleReflectionUniforms = createMarbleReflectionUniforms();
  private marbleGlossUniforms: GlossyMarbleUniforms = createGlossyMarbleUniforms();
  private trailRawX = new Float32Array(32);
  private trailRawY = new Float32Array(32);
  private trailSmoothX = new Float32Array(64);
  private trailSmoothY = new Float32Array(64);

  // Pooled single-draw-call glowing particle dust matching the active background theme color
  private readonly MAX_TRAIL_DUST = 240;
  private trailDustGeo!: THREE.BufferGeometry;
  private trailDustMat!: THREE.ShaderMaterial;
  private trailDustPoints!: THREE.Points;
  private dustPosAttr!: THREE.BufferAttribute;
  private dustColAttr!: THREE.BufferAttribute;
  private dustAlphaAttr!: THREE.BufferAttribute;
  private dustSizeAttr!: THREE.BufferAttribute;
  private dustPhaseAttr!: THREE.BufferAttribute;
  private dustVx = new Float32Array(240);
  private dustVy = new Float32Array(240);
  private dustVz = new Float32Array(240);
  private dustAge = new Float32Array(240);
  private dustLife = new Float32Array(240);
  private dustBaseSize = new Float32Array(240);
  private dustColorMix = new Float32Array(240);
  private dustCursor = 0;
  private dustSeed = 1337;
  private dustWasVisible = false;
  private dustFromThemeId = "";
  private dustToThemeId = "";
  private dustFromPrimary = new THREE.Color(0xf0b264);
  private dustToPrimary = new THREE.Color(0xf0b264);
  private dustFromSecondary = new THREE.Color(0xffd89c);
  private dustToSecondary = new THREE.Color(0xffd89c);
  private themeDustPrimary = new THREE.Color(0xf0b264);
  private themeDustSecondary = new THREE.Color(0xffd89c);
  private themeDustCore = new THREE.Color(0xfff6e5);
  private tmpDustHsl = { h: 0, s: 0, l: 0 };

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

  private sharedMarbleGeo = new THREE.SphereGeometry(8.8, 48, 36);
  private sharedMarbleSeamGeo = new THREE.TorusGeometry(8.86, 0.36, 16, 56);
  private sharedMarbleCoreGeo = new THREE.CylinderGeometry(3.3, 3.4, 17.3, 32);
  private sharedMarbleBezelGeo = new THREE.TorusGeometry(3.7, 0.42, 16, 36);
  private sharedMarbleInlayGeo = new THREE.SphereGeometry(0.68, 12, 10);
  private sharedMarbleInnerPearlGeo = new THREE.SphereGeometry(4.95, 32, 24);
  private sharedMarbleHaloGeo = new THREE.TorusGeometry(11.3, 0.44, 16, 64);
  private sharedCollarGeo = buildTurnedFerruleGeometry();
  private sharedFinialGeo = buildSmoothCabochonGeometry();
  private sharedCharmRingGeo = new THREE.TorusGeometry(1.75, 0.34, 14, 32);
  private sharedCharmPrismGeo = buildSmoothDewdropGeometry();
  private sharedNodePinGeo = new THREE.CylinderGeometry(1.45, 1.45, 1.8, 24);
  private sharedPearlTipGeo = new THREE.SphereGeometry(2.5, 28, 22);
  private sharedImpactRingGeo = new THREE.RingGeometry(0.935, 1.0, 64);
  private sharedRailCapGeo = new THREE.SphereGeometry(1, 24, 18);
  private sharedBridgeGeo = new THREE.CylinderGeometry(1, 1, 1, 24);
  private sharedWashPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private sharedWallFlangeGeo = buildMachinedWallEscutcheonGeometry();
  private sharedWallTrimGeo = new THREE.TorusGeometry(4.2, 0.52, 14, 36);
  private sharedPinCapGeo = buildMachinedFastenerCapGeometry();
  private sharedGrommetGeo = buildAcousticGrommetGeometry();
  private sharedRivetGeo = new THREE.SphereGeometry(0.95, 12, 10);

  private marbleMat: THREE.MeshPhysicalMaterial;
  private glassSwirlMarbleMat: THREE.MeshPhysicalMaterial;
  private glassSwirlEmeraldMat: THREE.MeshPhysicalMaterial;
  private glassSwirlCobaltMat: THREE.MeshPhysicalMaterial;
  private glassSwirlCoralMat: THREE.MeshPhysicalMaterial;
  private vocalCoralMarbleMat: THREE.MeshPhysicalMaterial;
  private marbleSeamMat: THREE.MeshPhysicalMaterial;
  private marbleCoreMat: THREE.MeshPhysicalMaterial;
  private marbleInlayMat: THREE.MeshBasicMaterial;
  private marbleHaloMat: THREE.MeshPhysicalMaterial;
  private barContrastRimMat: THREE.ShaderMaterial;
  private marbleContrastRimMat: THREE.ShaderMaterial;
  private silentMaterial: THREE.MeshPhysicalMaterial;
  private boomDarkMat: THREE.MeshPhysicalMaterial;
  private rubberGrommetMat: THREE.MeshStandardMaterial;
  private collarBrassMat: THREE.MeshPhysicalMaterial;
  private collarRoseMat: THREE.MeshPhysicalMaterial;
  private collarSilverMat: THREE.MeshPhysicalMaterial;
  private studioPinMat: THREE.MeshStandardMaterial;
  private brassMat: THREE.MeshPhysicalMaterial;
  private railGraphiteMat: THREE.MeshPhysicalMaterial;
  private railChampagneMat: THREE.MeshPhysicalMaterial;
  private cameraViewMode: "perspective" | "front" = "perspective";
  private cinematicCamEnabled = false;
  private cinematicPhaseSec = 0;
  private cineLat = 0.43;
  private cineVert = 0.25;
  private cineZ = 0.87;
  private cineZoomMul = 1.0;
  private cineFovOffset = 0;
  private baseFov = 34;
  private mutedChannels: ReadonlySet<string> | null = null;
  private focusChannels: ReadonlySet<string> | null = null;
  private duetChannelOrder: string[] = [];
  private duetDepthSeparation = false;
  private wallWatermarkText = "";
  private wallWatermarkBright = false;
  private wallWatermarkGroup: THREE.Group | null = null;
  private wallWatermarkMeshes: THREE.Mesh[] = [];
  private wallWatermarkMat: THREE.MeshBasicMaterial | null = null;
  private wallWatermarkGeo: THREE.PlaneGeometry | null = null;
  private wallWatermarkTex: THREE.CanvasTexture | null = null;
  private wallWatermarkLayoutKey = "";
  private climaxFxEnabled = true;
  private recentHitTimes: number[] = [];
  private readonly MAX_CLIMAX_EMBERS = 96;
  private climaxGeo: THREE.BufferGeometry | null = null;
  private climaxMat: THREE.PointsMaterial | null = null;
  private climaxPoints: THREE.Points | null = null;
  private climaxPosAttr: THREE.BufferAttribute | null = null;
  private climaxColAttr: THREE.BufferAttribute | null = null;
  private climaxVx = new Float32Array(96);
  private climaxVy = new Float32Array(96);
  private climaxVz = new Float32Array(96);
  private climaxAge = new Float32Array(96);
  private climaxLife = new Float32Array(96);
  private climaxCursor = 0;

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
    this.renderer.setPixelRatio(this.getTargetDpr(this.activeQuality));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.activeQuality === "high";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.92;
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
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.dropShadowTex.anisotropy = Math.min(16, maxAniso);

    // High-contrast dark HDR studio environment + coupled procedural PBR texture bank
    this.envTexture = createStudioPbrEnvironment(this.renderer);
    this.scene.environment = this.envTexture;
    this.pbrBank = new ProceduralPbrBank(maxAniso);

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 10, 12000);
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
    this.sunLight.shadow.mapSize.set(
      this.activeQuality === "high" && !this.isSoftwareGl ? 2048 : 1024,
      this.activeQuality === "high" && !this.isSoftwareGl ? 2048 : 1024
    );
    this.sunLight.shadow.camera.near = 100;
    this.sunLight.shadow.camera.far = 1750;
    const d = 340;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 3.2;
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

    // Pooled world-space glowing particle dust system matching the active background theme color
    this.initTrailDustSystem();

    const metalMaps = this.pbrBank.get("brushed_metal");

    // Shared brushed metallic fittings with tangent-space normal maps & photographic studio envMap
    this.brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9b472,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.42,
      metalness: 0.94,
      anisotropy: 0.55,
      clearcoat: 0.14,
      clearcoatRoughness: 0.22,
      envMap: this.envTexture,
      envMapIntensity: 1.48,
      fog: false,
    });

    // True physical conductor collars (metalness = 1.0, zero clearcoat, procedural anisotropy & wear)
    this.collarBrassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfb972,
      roughness: 0.22,
      metalness: 1.0,
      clearcoat: 0.0,
      envMap: this.envTexture,
      envMapIntensity: 1.32,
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
      envMapIntensity: 1.28,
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
      envMapIntensity: 1.35,
      fog: false,
    });
    applyConductorMetalShader(this.collarSilverMat, {
      f0Hex: 0xd6dfec,
      baseRoughness: 0.19,
      brushedStrength: 0.78,
      seed: 4.91,
    });

    // Satin brushed stainless steel for Twin Chrome pins & studs: crisp metallic sheen
    // without triggering HDR white-dot specular spikes in selective UnrealBloomPass
    this.studioPinMat = new THREE.MeshStandardMaterial({
      color: 0xc2cbd6,
      roughness: 0.44,
      metalness: 0.68,
      envMap: this.envTexture,
      envMapIntensity: 0.52,
      fog: false,
    });

    this.silentMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x363a52,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.58,
      metalness: 0.32,
      clearcoat: 0.14,
      transparent: true,
      opacity: 0.88,
      envMap: this.envTexture,
      envMapIntensity: 0.95,
      fog: false,
    });

    // Precision satin-anodized gunmetal mounting hardware (booms, stems, wall escutcheons)
    this.boomDarkMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a3040,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.38,
      metalness: 0.82,
      anisotropy: 0.38,
      clearcoat: 0.16,
      clearcoatRoughness: 0.26,
      envMap: this.envTexture,
      envMapIntensity: 1.5,
      fog: false,
    });

    // Matte vulcanized neoprene/rubber material for acoustic isolation grommets & bumper dampers
    this.rubberGrommetMat = new THREE.MeshStandardMaterial({
      color: 0x1c1f27,
      roughness: 0.88,
      metalness: 0.04,
      envMap: this.envTexture,
      envMapIntensity: 0.45,
      fog: false,
    });

    // Dynamic Ball PBR materials (reconfigured live per active BallStyleId)
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xf08c0c,
      roughness: 0.1,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      ior: 1.62,
      specularIntensity: 1.0,
      specularColor: new THREE.Color(0xffffff),
      envMap: this.envTexture,
      envMapIntensity: 0.9,
      fog: false,
    });
    applyGlossyMarbleShader(this.marbleMat, this.marbleGlossUniforms);
    this.marbleSeamMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd268,
      emissive: new THREE.Color(0xffb438),
      emissiveIntensity: 0.35,
      roughness: 0.24,
      metalness: 0.9,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
      fog: false,
    });
    this.marbleCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe49e,
      emissive: new THREE.Color(0xffb432),
      emissiveIntensity: 1.05,
      roughness: 0.14,
      metalness: 0.45,
      clearcoat: 1.0,
      envMap: this.envTexture,
      envMapIntensity: 1.65,
      fog: false,
    });
    this.marbleInlayMat = new THREE.MeshBasicMaterial({
      color: 0xfff0d4,
      transparent: true,
      opacity: 0.9,
      fog: false,
    });
    // Kept as zero-opacity placeholders so no cel-shaded cartoon ink outlines ever paint over realistic PBR surfaces
    this.barContrastRimMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x232a3e) },
        uOpacity: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          gl_FragColor = vec4(uColor, uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.marbleContrastRimMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x1b2134) },
        uOpacity: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          gl_FragColor = vec4(uColor, uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.marbleHaloMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe08a,
      emissive: new THREE.Color(0xffbd42),
      emissiveIntensity: 0.85,
      roughness: 0.16,
      metalness: 0.88,
      clearcoat: 0.8,
      envMap: this.envTexture,
      envMapIntensity: 1.7,
      fog: false,
    });
    this.glassSwirlMarbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      ior: 1.52,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
      fog: false,
    });
    applyGlassSwirlMarbleShader(this.glassSwirlMarbleMat, "magenta_cyan");

    this.glassSwirlEmeraldMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.035,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      ior: 1.52,
      envMap: this.envTexture,
      envMapIntensity: 1.25,
      fog: false,
    });
    applyGlassSwirlMarbleShader(this.glassSwirlEmeraldMat, "emerald_gold");

    this.glassSwirlCobaltMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.035,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      ior: 1.52,
      envMap: this.envTexture,
      envMapIntensity: 1.25,
      fog: false,
    });
    applyGlassSwirlMarbleShader(this.glassSwirlCobaltMat, "cobalt_teal");

    this.glassSwirlCoralMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.032,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      ior: 1.54,
      envMap: this.envTexture,
      envMapIntensity: 1.38,
      fog: false,
    });
    applyGlassSwirlMarbleShader(this.glassSwirlCoralMat, "coral_ember");

    this.vocalCoralMarbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xff5436,
      emissive: 0xff3b1f,
      emissiveIntensity: 0.22,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMap: this.envTexture,
      envMapIntensity: 1.45,
      fog: false,
    });

    this.initClimaxFlameSystem();

    // Sculptural brushed Dual-Support Rail materials (dynamically styled by HardwareStyleId)
    this.railGraphiteMat = new THREE.MeshPhysicalMaterial({
      color: 0x3b4054,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.36,
      metalness: 0.88,
      anisotropy: 0.52,
      clearcoat: 0.18,
      clearcoatRoughness: 0.22,
      envMap: this.envTexture,
      envMapIntensity: 1.48,
      fog: false,
    });

    this.railChampagneMat = new THREE.MeshPhysicalMaterial({
      color: 0xd6b276,
      map: metalMaps.map,
      roughnessMap: metalMaps.roughnessMap,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.28,
      metalness: 0.95,
      anisotropy: 0.6,
      clearcoat: 0.12,
      clearcoatRoughness: 0.2,
      envMap: this.envTexture,
      envMapIntensity: 1.52,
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

  private getTargetDpr(quality: GraphicsQuality): number {
    if (this.isSoftwareGl) return 1;
    const rawDpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    // Keep both Lite and High razor-sharp on HiDPI displays; never downgrade desktop split-pane previews to 1x
    if (quality === "low") return Math.min(Math.max(rawDpr, 1.25), 1.5);
    const isNarrowTouchMobile =
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      window.innerWidth <= 600 &&
      navigator.maxTouchPoints > 0;
    const minHighDpr = isNarrowTouchMobile ? rawDpr : 1.5;
    return Math.min(Math.max(rawDpr, minHighDpr), isNarrowTouchMobile ? 1.75 : 2);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    const dpr = this.getTargetDpr(this.activeQuality);
    if (w === this.lastResizeW && h === this.lastResizeH && dpr === this.lastResizeDpr) {
      return;
    }
    this.lastResizeW = w;
    this.lastResizeH = h;
    this.lastResizeDpr = dpr;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    if (this.studioPostFx) {
      this.studioPostFx.resize(w, h, dpr);
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  public setStudioOpticsEnabled(enabled: boolean): void {
    this.studioOpticsEnabled = enabled;
  }

  public setCameraViewMode(mode: "perspective" | "front"): void {
    this.cameraViewMode = mode;
  }

  public setCinematicCamEnabled(enabled: boolean): void {
    const wasEnabled = this.cinematicCamEnabled;
    this.cinematicCamEnabled = enabled;
    if (enabled && !wasEnabled) {
      this.cinematicPhaseSec = 0;
    }
  }

  public setMutedChannels(channels: ReadonlySet<string> | null): void {
    this.mutedChannels = channels && channels.size > 0 ? channels : null;
  }

  public setFocusChannels(
    channels: ReadonlySet<string> | null,
    duetDepthSeparation = false
  ): void {
    this.focusChannels = channels && channels.size > 0 ? channels : null;
    this.duetDepthSeparation = Boolean(
      duetDepthSeparation && channels && channels.size === 2
    );
    if (this.duetDepthSeparation && channels) {
      this.duetChannelOrder = Array.from(channels);
    } else {
      this.duetChannelOrder = [];
    }
  }

  public setFocusChannelOnly(channel: string | null): void {
    this.focusChannels = channel ? new Set([channel]) : null;
    this.duetDepthSeparation = false;
    this.duetChannelOrder = [];
  }

  private getLaneZOffset(_trackChannel?: string, explicitZPlane?: number): number {
    // 100% locked to the object's real physical 3D zPlane (+25 front/outer, -25 back/inner, 0 single-plane)
    return explicitZPlane ?? 0;
  }

  private isChannelHidden(trackChannel?: string): boolean {
    if (!this.focusChannels || !trackChannel) return false;
    return !this.focusChannels.has(trackChannel);
  }

  public setClimaxFxEnabled(enabled: boolean): void {
    this.climaxFxEnabled = enabled;
    if (!enabled && this.climaxPoints) {
      this.climaxPoints.visible = false;
    }
  }

  public setWallWatermark(text: string): void {
    const clean = text.trim().slice(0, 32);
    if (clean === this.wallWatermarkText) return;
    this.wallWatermarkText = clean;
    this.wallWatermarkLayoutKey = "";
    if (!clean) {
      if (this.wallWatermarkGroup) {
        this.wallWatermarkGroup.visible = false;
      }
      return;
    }
    this.rebuildWallWatermarkTexture();
  }

  private rebuildWallWatermarkTexture(): void {
    if (!this.wallWatermarkText) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Auto-fit font size smoothly if user enters a longer custom handle
    let fontSize = 100;
    ctx.font = `italic 700 ${fontSize}px "Segoe Script", "Brush Script MT", Georgia, serif`;
    const measured = ctx.measureText(this.wallWatermarkText).width;
    if (measured > 912) {
      fontSize = Math.max(48, Math.floor((fontSize * 912) / measured));
      ctx.font = `italic 700 ${fontSize}px "Segoe Script", "Brush Script MT", Georgia, serif`;
    }
    this.wallWatermarkBright = this.isBrightWorld;
    ctx.fillStyle = this.isBrightWorld
      ? "rgba(30, 26, 22, 0.64)"
      : "rgba(226, 236, 250, 0.36)";
    ctx.fillText(this.wallWatermarkText, 512, 132);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;

    if (!this.wallWatermarkGroup) {
      this.wallWatermarkGroup = new THREE.Group();
      this.wallWatermarkGeo = new THREE.PlaneGeometry(152, 38);
      this.wallWatermarkMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        fog: false,
      });
      this.scene.add(this.wallWatermarkGroup);
    } else if (this.wallWatermarkMat) {
      if (this.wallWatermarkTex) this.wallWatermarkTex.dispose();
      this.wallWatermarkMat.map = tex;
      this.wallWatermarkMat.needsUpdate = true;
    }
    this.wallWatermarkTex = tex;
    this.wallWatermarkGroup.visible = true;
  }

  private syncWallWatermarks(world: WorldState): void {
    if (!this.wallWatermarkText || !this.wallWatermarkGroup || !this.wallWatermarkGeo || !this.wallWatermarkMat) {
      return;
    }

    const focusKey = this.focusChannels ? Array.from(this.focusChannels).sort().join(",") : "all";
    const bars = world.bars;
    const rails = world.rails ?? [];
    const emitters = world.emitters;
    const firstBar = bars[0];
    const midBar = bars[bars.length >> 1];
    const lastBar = bars[bars.length - 1];
    const firstEm = emitters[0];
    const lastEm = emitters[emitters.length - 1];
    const layoutKey =
      `${this.wallWatermarkText}|${focusKey}|b${bars.length}|r${rails.length}|e${emitters.length}|` +
      `${firstBar ? `${Math.round(firstBar.ax)},${Math.round(firstBar.ay)}` : ""}|` +
      `${midBar ? `${Math.round(midBar.ax)},${Math.round(midBar.ay)}` : ""}|` +
      `${lastBar ? `${Math.round(lastBar.ax)},${Math.round(lastBar.ay)}` : ""}|` +
      `${firstEm ? `${Math.round(firstEm.x)},${Math.round(firstEm.y)}` : ""}|` +
      `${lastEm ? `${Math.round(lastEm.x)},${Math.round(lastEm.y)}` : ""}`;

    if (layoutKey === this.wallWatermarkLayoutKey) return;
    this.wallWatermarkLayoutKey = layoutKey;

    // Collect padded world-space obstacle AABBs for all currently visible bars, rails, emitters & pieces
    interface ObstacleBox {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    }
    const obstacles: ObstacleBox[] = [];
    let globalMinX = Infinity;
    let globalMaxX = -Infinity;
    let globalMinY = Infinity;
    let globalMaxY = -Infinity;

    const pushBox = (minX: number, maxX: number, minY: number, maxY: number) => {
      obstacles.push({ minX, maxX, minY, maxY });
      if (minX < globalMinX) globalMinX = minX;
      if (maxX > globalMaxX) globalMaxX = maxX;
      if (minY < globalMinY) globalMinY = minY;
      if (maxY > globalMaxY) globalMaxY = maxY;
    };

    for (const b of bars) {
      if (this.isChannelHidden(b.trackChannel)) continue;
      // Extra bottom padding accounts for the soft wall shadow cast below bars
      pushBox(
        Math.min(b.ax, b.bx) - 18,
        Math.max(b.ax, b.bx) + 18,
        Math.min(b.ay, b.by) - 18,
        Math.max(b.ay, b.by) + 24
      );
    }
    for (const r of rails) {
      if (this.isChannelHidden(r.trackChannel)) continue;
      const geom = buildRailGeometry(r);
      const samples = 9;
      for (let i = 0; i <= samples; i++) {
        const pose = sampleRailPose(geom, i / samples);
        pushBox(
          pose.point.x - 26,
          pose.point.x + 26,
          pose.point.y - 26,
          pose.point.y + 30
        );
      }
    }
    for (const e of emitters) {
      if (this.isChannelHidden(e.trackChannel)) continue;
      pushBox(e.x - 42, e.x + 42, e.y - 42, e.y + 42);
    }
    for (const bmp of world.bumpers) {
      const pad = bmp.radius + 20;
      pushBox(bmp.x - pad, bmp.x + pad, bmp.y - pad, bmp.y + pad);
    }
    for (const spl of world.splitters) {
      const pad = spl.radius + 20;
      pushBox(spl.x - pad, spl.x + pad, spl.y - pad, spl.y + pad);
    }
    for (const rg of world.rings) {
      const pad = rg.radius + 20;
      pushBox(rg.x - pad, rg.x + pad, rg.y - pad, rg.y + pad);
    }

    const placements: Array<{ x: number; y: number; scale: number }> = [];
    const halfW = 74;
    const halfH = 19;

    // Signed box-to-box clearance (>0 = completely clear, <0 = overlap depth)
    const rectClearance = (cx: number, cy: number, box: ObstacleBox): number => {
      const dx = Math.max(box.minX - (cx + halfW), (cx - halfW) - box.maxX);
      const dy = Math.max(box.minY - (cy + halfH), (cy - halfH) - box.maxY);
      if (dx >= 0 || dy >= 0) {
        return Math.max(dx, dy);
      }
      return Math.max(dx, dy);
    };

    if (obstacles.length === 0) {
      // Empty sandbox fallback: center inside the main stage
      for (let k = 0; k < 6; k++) {
        placements.push({ x: 500, y: 240 + k * 360, scale: 1 });
      }
    } else {
      const startY = globalMinY + 95;
      const endY = Math.max(startY + 80, globalMaxY - 35);
      const bandStepY = 330;
      const yOffsets = [0, -48, 48, -96, 96];

      let bandIndex = 0;
      for (let bandY = startY; bandY <= endY; bandY += bandStepY, bandIndex++) {
        // Gather obstacles near this vertical band to find the local bar corridor
        const nearObs: ObstacleBox[] = [];
        let sliceMinX = Infinity;
        let sliceMaxX = -Infinity;
        for (const box of obstacles) {
          if (box.maxY >= bandY - 260 && box.minY <= bandY + 260) {
            nearObs.push(box);
            if (box.minX < sliceMinX) sliceMinX = box.minX;
            if (box.maxX > sliceMaxX) sliceMaxX = box.maxX;
          }
        }
        if (nearObs.length === 0) {
          sliceMinX = globalMinX;
          sliceMaxX = globalMaxX;
        }

        const sliceSpan = sliceMaxX - sliceMinX;
        const sliceMidX = (sliceMinX + sliceMaxX) * 0.5;
        // Keep candidate X strictly inside the active bar corridor (on narrow 1-lane solo corridors,
        // search slightly across the zigzag envelope so signs tuck cleanly beside each bend)
        let searchMinX = sliceMinX + 34;
        let searchMaxX = sliceMaxX - 34;
        if (sliceSpan < 260 || searchMaxX - searchMinX < 120) {
          searchMinX = sliceMidX - 125;
          searchMaxX = sliceMidX + 125;
        }

        // Subtle alternating bias near the center so signs sit naturally inside interior pockets
        const sway = sliceSpan > 320 ? Math.min(58, sliceSpan * 0.14) : 20;
        const biasX = sliceMidX + (bandIndex % 2 === 0 ? -sway : sway);

        const xSamples = 13;
        let bestX = sliceMidX;
        let bestY = bandY;
        let bestClearance = -Infinity;
        let bestScore = -Infinity;

        for (const dy of yOffsets) {
          const cy = bandY + dy;
          if (cy < globalMinY + 55 || cy > globalMaxY + 25) continue;
          // Keep clean vertical spacing from the previous sign
          if (placements.length > 0) {
            const prev = placements[placements.length - 1];
            if (Math.hypot(sliceMidX - prev.x, cy - prev.y) < 200 && cy - prev.y < 210) {
              continue;
            }
          }

          for (let xi = 0; xi < xSamples; xi++) {
            const u = xi / (xSamples - 1);
            const cx = searchMinX + u * (searchMaxX - searchMinX);

            // Prevent crowding the previous placed sign
            if (placements.length > 0) {
              const prev = placements[placements.length - 1];
              if (Math.hypot(cx - prev.x, cy - prev.y) < 220) continue;
            }

            let minClear = Infinity;
            for (const box of nearObs) {
              const c = rectClearance(cx, cy, box);
              if (c < minClear) {
                minClear = c;
                if (minClear < -28) break;
              }
            }
            if (minClear === Infinity) minClear = 60;

            // Strongly prefer completely unobstructed pockets inside the bar corridor,
            // with tie-breaking favoring centered pockets so zoomed-in views always see the sign.
            const clearReward = minClear >= 0 ? Math.min(minClear, 48) * 2.6 + 60 : minClear * 4.5;
            const centerPenalty = Math.abs(cx - biasX) * 0.18 + Math.abs(cx - sliceMidX) * 0.12;
            const bandPenalty = Math.abs(dy) * 0.12;
            const score = clearReward - centerPenalty - bandPenalty;

            if (score > bestScore) {
              bestScore = score;
              bestClearance = minClear;
              bestX = cx;
              bestY = cy;
            }
          }
        }

        // Only place if we found a genuinely open pocket (or a snug pocket that fits cleanly at 0.85x scale)
        if (bestClearance >= -14) {
          const scale = bestClearance >= 4 ? 1.0 : bestClearance >= -5 ? 0.9 : 0.82;
          placements.push({ x: bestX, y: bestY, scale });
        }
      }
    }

    // Grow pooled meshes if needed, then position active signs and hide unused ones
    while (this.wallWatermarkMeshes.length < placements.length) {
      const decal = new THREE.Mesh(this.wallWatermarkGeo, this.wallWatermarkMat);
      decal.renderOrder = -1.5;
      this.wallWatermarkGroup.add(decal);
      this.wallWatermarkMeshes.push(decal);
    }

    for (let i = 0; i < this.wallWatermarkMeshes.length; i++) {
      const mesh = this.wallWatermarkMeshes[i];
      if (i < placements.length) {
        const slot = placements[i];
        mesh.visible = true;
        mesh.position.set(slot.x, -slot.y, BACKWALL_Z + 0.03);
        mesh.scale.set(slot.scale, slot.scale, 1);
      } else {
        mesh.visible = false;
      }
    }
    this.wallWatermarkGroup.visible = placements.length > 0;
  }

  private initClimaxFlameSystem(): void {
    const count = this.MAX_CLIMAX_EMBERS;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 2] = -9999;
      this.climaxLife[i] = 0;
      this.climaxAge[i] = 0;
    }
    this.climaxGeo = new THREE.BufferGeometry();
    this.climaxPosAttr = new THREE.BufferAttribute(positions, 3);
    this.climaxColAttr = new THREE.BufferAttribute(colors, 3);
    this.climaxGeo.setAttribute("position", this.climaxPosAttr);
    this.climaxGeo.setAttribute("color", this.climaxColAttr);
    this.climaxMat = new THREE.PointsMaterial({
      size: 22,
      map: this.softDot,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      fog: false,
    });
    this.climaxPoints = new THREE.Points(this.climaxGeo, this.climaxMat);
    this.climaxPoints.frustumCulled = false;
    this.climaxPoints.visible = false;
    this.climaxPoints.renderOrder = 4;
    this.scene.add(this.climaxPoints);
  }

  private spawnClimaxFlameBurst(wx: number, wyThree: number, intensity: number): void {
    if (!this.climaxFxEnabled || !this.climaxPosAttr || !this.climaxColAttr) return;
    const n = Math.min(14, Math.max(6, Math.round(8 * intensity)));
    for (let k = 0; k < n; k++) {
      const idx = this.climaxCursor;
      this.climaxCursor = (this.climaxCursor + 1) % this.MAX_CLIMAX_EMBERS;
      const spreadX = (Math.random() - 0.5) * 26;
      const spreadY = (Math.random() - 0.5) * 10;
      this.climaxPosAttr.setXYZ(idx, wx + spreadX, wyThree + spreadY, 8 + Math.random() * 14);
      this.climaxVx[idx] = (Math.random() - 0.5) * 44;
      this.climaxVy[idx] = 85 + Math.random() * 125; // buoyant rising flame plume
      this.climaxVz[idx] = (Math.random() - 0.5) * 20;
      this.climaxAge[idx] = 0;
      this.climaxLife[idx] = 0.28 + Math.random() * 0.34;
      // Hot yellow-white core to warm orange ember
      const hot = Math.random();
      this.climaxColAttr.setXYZ(idx, 1.0, 0.45 + hot * 0.5, 0.06 + hot * 0.28);
    }
    this.climaxPosAttr.needsUpdate = true;
    this.climaxColAttr.needsUpdate = true;
  }

  private updateClimaxFlames(dt: number): void {
    if (!this.climaxPoints || !this.climaxPosAttr || !this.climaxColAttr) return;
    let alive = 0;
    for (let i = 0; i < this.MAX_CLIMAX_EMBERS; i++) {
      const life = this.climaxLife[i];
      if (life <= 0) continue;
      const age = this.climaxAge[i] + dt;
      this.climaxAge[i] = age;
      if (age >= life) {
        this.climaxLife[i] = 0;
        this.climaxPosAttr.setXYZ(i, 0, 0, -9999);
        continue;
      }
      const t = age / life;
      const flutter = Math.sin(this.clock * 22 + i * 2.1) * 34;
      const px = this.climaxPosAttr.getX(i) + (this.climaxVx[i] + flutter) * dt;
      const py = this.climaxPosAttr.getY(i) + this.climaxVy[i] * dt;
      const pz = this.climaxPosAttr.getZ(i) + this.climaxVz[i] * dt;
      this.climaxVy[i] *= 1 - Math.min(0.4, dt * 1.4);
      this.climaxPosAttr.setXYZ(i, px, py, pz);
      const fade = Math.pow(1 - t, 1.5);
      this.climaxColAttr.setXYZ(i, fade, fade * (0.78 - t * 0.48), fade * Math.max(0, 0.25 - t * 0.25));
      alive++;
    }
    this.climaxPoints.visible = alive > 0;
    if (alive > 0) {
      this.climaxPosAttr.needsUpdate = true;
      this.climaxColAttr.needsUpdate = true;
    }
  }

  public updateCamera(
    cameraState: CameraState,
    dt = 0.016,
    bpm = 110,
    isPlaying = false
  ): void {
    const isNarrowPortrait = this.camera.aspect < 0.85;
    const isDuetPortrait =
      isNarrowPortrait && this.duetDepthSeparation && this.duetChannelOrder.length === 2;
    const isStudioLook =
      this.isStudioWall ||
      this.activeStyle.barStyle === "studio_obsidian" ||
      this.activeStyle.barStyle === "acoustic_sculpture" ||
      this.activeStyle.hardwareStyle === "twin_chrome" ||
      this.activeStyle.hardwareStyle === "kinetic_wire";
    let targetLat =
      this.cameraViewMode === "front"
        ? 0
        : isDuetPortrait
          ? isStudioLook
            ? -0.23
            : 0.23
          : isStudioLook
            ? isNarrowPortrait
              ? -0.24
              : -0.32
            : isNarrowPortrait
              ? 0.22
              : 0.43;
    let targetVert =
      this.cameraViewMode === "front"
        ? 0.04
        : isDuetPortrait
          ? isStudioLook
            ? -0.10
            : 0.13
          : isStudioLook
            ? isNarrowPortrait
              ? -0.14
              : -0.13
            : isNarrowPortrait
              ? 0.18
              : 0.25;
    let targetZ =
      this.cameraViewMode === "front"
        ? 0.998
        : isDuetPortrait
          ? 0.96
          : isStudioLook
            ? isNarrowPortrait
              ? 0.95
              : 0.92
            : isNarrowPortrait
              ? 0.94
              : 0.87;
    let targetZoomMul = isDuetPortrait
      ? isStudioLook
        ? 1.22
        : 1.18
      : isStudioLook
        ? isNarrowPortrait
          ? 3.65
          : 1.38
        : isNarrowPortrait
          ? 2.65
          : 1.1;
    let targetFovOffset = isStudioLook ? -5.5 : 0;

    const baseZoomMul = targetZoomMul;
    const baseFovOffset = targetFovOffset;

    if (this.cinematicCamEnabled) {
      const motionScale = this.reducedMotion ? 0.55 : 1.0;
      this.cinematicPhaseSec += isPlaying ? dt : dt * 0.45;
      // Beat-synced 4-shot cinema cycle (every ~6 beats, clamped 3.2..5.4s so camera visibly moves right away)
      const phraseSec = Math.max(3.2, Math.min(5.4, (6 * 60) / Math.max(60, bpm)));
      const shotIdx = Math.floor(this.cinematicPhaseSec / phraseSec) % 4;
      const sway =
        Math.sin(this.cinematicPhaseSec * 0.85) *
        (isNarrowPortrait ? 0.065 : 0.095) *
        motionScale;
      const craneWave =
        Math.cos(this.cinematicPhaseSec * 0.62) *
        (isNarrowPortrait ? 0.035 : 0.05) *
        motionScale;

      if (shotIdx === 0) {
        // Dramatic sweeping 3/4 right hero orbit (distinct from default studio left angle)
        targetLat = (isNarrowPortrait ? 0.30 : 0.46) * motionScale + sway;
        targetVert = (isNarrowPortrait ? 0.22 : 0.28) * motionScale + craneWave;
        targetZ = isNarrowPortrait ? 0.91 : 0.84;
        targetZoomMul = baseZoomMul * 1.06;
      } else if (shotIdx === 1) {
        // Intimate front dolly close-up
        targetLat = sway * 0.7;
        targetVert = -0.05 * motionScale + craneWave * 0.5;
        targetZ = 0.985;
        targetZoomMul = baseZoomMul * (isNarrowPortrait ? 1.15 : 1.18);
      } else if (shotIdx === 2) {
        // Sweeping 3/4 counter-orbit left
        targetLat = (isNarrowPortrait ? -0.32 : -0.46) * motionScale + sway;
        targetVert = (isNarrowPortrait ? 0.16 : 0.22) * motionScale - craneWave;
        targetZ = isNarrowPortrait ? 0.91 : 0.84;
        targetZoomMul = baseZoomMul * 1.04;
      } else {
        // Elevated wide crane reveal
        targetLat = (isNarrowPortrait ? 0.14 : 0.22) * motionScale + sway;
        targetVert = (isNarrowPortrait ? 0.30 : 0.38) * motionScale + craneWave;
        targetZ = isNarrowPortrait ? 0.92 : 0.87;
        targetZoomMul = baseZoomMul * 0.88;
      }
      targetFovOffset = baseFovOffset - Math.min(2.2, this.audioEnergy * 1.75);
    }

    const dampLambda = this.cinematicCamEnabled ? 2.1 : 4.2;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.cineLat = THREE.MathUtils.damp(this.cineLat, targetLat, dampLambda, safeDt);
    this.cineVert = THREE.MathUtils.damp(this.cineVert, targetVert, dampLambda, safeDt);
    this.cineZ = THREE.MathUtils.damp(this.cineZ, targetZ, dampLambda, safeDt);
    this.cineZoomMul = THREE.MathUtils.damp(this.cineZoomMul, targetZoomMul, dampLambda, safeDt);
    this.cineFovOffset = THREE.MathUtils.damp(this.cineFovOffset, targetFovOffset, 4.5, safeDt);

    const desiredFov = this.baseFov + this.cineFovOffset;
    if (Math.abs(this.camera.fov - desiredFov) > 0.02) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    const zoom = Math.max(0.28, Math.min(14.0, cameraState.zoom * this.cineZoomMul));
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const baseDist = (STAGE_H * 1.32) / (2 * Math.tan(fovRad * 0.5));
    const aspectScale =
      this.camera.aspect < 1.18 ? Math.max(0.34, this.camera.aspect / 1.18) : 1;
    const dist = baseDist / (zoom * aspectScale);

    const fx = cameraState.focusX;
    const fy = -cameraState.focusY;
    const lookZ =
      !this.cinematicCamEnabled && this.cameraViewMode === "front" ? 0 : -14 * Math.min(1, Math.abs(this.cineLat) * 2.5);

    this.camera.position.set(
      fx + dist * this.cineLat,
      fy + dist * this.cineVert,
      dist * this.cineZ
    );
    this.camera.lookAt(fx, fy, lookZ);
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
    this.brassMat.normalMap = maps.normalMap;
    this.brassMat.roughness = Math.min(0.76, hw.roughness + 0.18);
    this.brassMat.metalness = Math.max(0.45, hw.metalness);
    this.brassMat.clearcoat = Math.min(0.28, hw.clearcoat);
    this.brassMat.envMap = this.envTexture;
    this.brassMat.needsUpdate = true;

    this.railGraphiteMat.color.setHex(hw.railPrimaryHex);
    this.railGraphiteMat.map = maps.map;
    this.railGraphiteMat.roughnessMap = maps.roughnessMap;
    this.railGraphiteMat.normalMap = maps.normalMap;
    this.railGraphiteMat.metalness = Math.max(0.25, hw.metalness * 0.92);
    this.railGraphiteMat.roughness = Math.min(0.78, hw.roughness + 0.2);
    this.railGraphiteMat.clearcoat = Math.min(0.32, hw.clearcoat);
    this.railGraphiteMat.envMap = this.envTexture;
    this.railGraphiteMat.needsUpdate = true;

    this.railChampagneMat.color.setHex(hw.railTrimHex);
    this.railChampagneMat.map = maps.map;
    this.railChampagneMat.roughnessMap = maps.roughnessMap;
    this.railChampagneMat.normalMap = maps.normalMap;
    this.railChampagneMat.metalness = Math.max(0.55, hw.metalness);
    this.railChampagneMat.roughness = Math.min(0.72, hw.roughness + 0.14);
    this.railChampagneMat.envMap = this.envTexture;
    this.railChampagneMat.needsUpdate = true;

    const hwId = this.activeStyle.hardwareStyle;
    this.boomDarkMat.color.setHex(
      hwId === "obsidian_gold"
        ? 0x1b1f2a
        : hwId === "porcelain_jade"
          ? 0x243030
          : hwId === "frosted_crystal"
            ? 0x283142
            : 0x262c3b
    );
    this.boomDarkMat.map = maps.map;
    this.boomDarkMat.roughnessMap = maps.roughnessMap;
    this.boomDarkMat.normalMap = maps.normalMap;
    this.boomDarkMat.envMap = this.envTexture;
    this.boomDarkMat.needsUpdate = true;
  }

  private applyBallStyleMaterials(): void {
    const style = this.activeStyle.ballStyle;
    const mat = this.marbleMat;
    const u = this.marbleGlossUniforms;

    mat.envMap = this.envTexture;
    mat.transparent = false;
    mat.depthWrite = true;
    mat.opacity = 1.0;
    mat.map = null;
    mat.roughnessMap = null;
    mat.normalMap = null;
    mat.normalScale.set(0.12, 0.12);
    mat.iridescence = 0;
    mat.iridescenceIOR = 1.42;
    mat.ior = 1.64;
    mat.anisotropy = 0;
    mat.specularIntensity = 1.0;
    mat.specularColor.setHex(0xffffff);
    mat.clearcoat = 1.0;
    mat.clearcoatRoughness = 0.012;
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
    this.marbleSeamMat.emissive.setHex(0x000000);
    this.marbleSeamMat.emissiveIntensity = 0;

    if (style === "murano_orb") {
      // Mirror-gloss solar-amber blown glass sphere matching the piano-lacquer bar quality
      mat.color.setHex(0xf28d0c);
      mat.roughness = 0.1;
      mat.metalness = 0.02;
      mat.iridescence = 0.32;
      mat.emissive.setHex(0xc85400);
      mat.emissiveIntensity = 0.14;
      mat.envMapIntensity = 0.88;
      u.uOrbCoreColor.value.setHex(0xffe060);
      u.uOrbShadowColor.value.setHex(0x5c1800);
      u.uOrbRimColor.value.setHex(0xfff6d8);
      u.uOrbGlossStrength.value = 1.14;
      u.uOrbCausticStrength.value = 0.96;
    } else if (style === "kintsugi_pearl") {
      // Mirror-glazed royal indigo porcelain sphere traced with glowing molten-gold seams
      const maps = this.pbrBank.get("kintsugi");
      mat.color.setHex(0x223c8c);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.normalMap = maps.normalMap;
      mat.normalScale.set(0.24, 0.24);
      mat.roughness = 0.12;
      mat.metalness = 0.14;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.014;
      mat.emissive.setHex(0x14245a);
      mat.emissiveIntensity = 0.1;
      mat.envMapIntensity = 1.08;
      u.uOrbCoreColor.value.setHex(0x5282f5);
      u.uOrbShadowColor.value.setHex(0x0a1230);
      u.uOrbRimColor.value.setHex(0xe2eeff);
      u.uOrbGlossStrength.value = 1.12;
      u.uOrbCausticStrength.value = 0.56;
      this.marbleSeamMat.color.setHex(0xffe07a);
      this.marbleSeamMat.emissive.setHex(0xffbe32);
      this.marbleSeamMat.emissiveIntensity = 1.1;
      this.marbleSeamMat.metalness = 0.92;
      this.marbleSeamMat.roughness = 0.12;
    } else if (style === "brushed_gold") {
      // Mirror-polished 24k sunlit gold orb with crisp studio softbox gleam
      const maps = this.pbrBank.get("brushed_metal");
      mat.color.setHex(0xf6ba28);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.normalMap = maps.normalMap;
      mat.normalScale.set(0.14, 0.14);
      mat.roughness = 0.14;
      mat.metalness = 0.76;
      mat.anisotropy = 0.55;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.016;
      mat.emissive.setHex(0x9a5800);
      mat.emissiveIntensity = 0.12;
      mat.envMapIntensity = 1.25;
      u.uOrbCoreColor.value.setHex(0xffeb88);
      u.uOrbShadowColor.value.setHex(0x522800);
      u.uOrbRimColor.value.setHex(0xfff6ca);
      u.uOrbGlossStrength.value = 1.1;
      u.uOrbCausticStrength.value = 0.65;
      this.marbleSeamMat.color.setHex(0xfff0b0);
      this.marbleSeamMat.emissive.setHex(0xffc84a);
      this.marbleSeamMat.emissiveIntensity = 0.55;
      this.marbleSeamMat.metalness = 0.9;
      this.marbleSeamMat.roughness = 0.14;
    } else if (style === "jade_marble") {
      // Mirror-gloss imperial emerald-jade glass orb with internal mint-green caustic glow
      mat.color.setHex(0x04b874);
      mat.roughness = 0.1;
      mat.metalness = 0.02;
      mat.iridescence = 0.22;
      mat.emissive.setHex(0x008a52);
      mat.emissiveIntensity = 0.12;
      mat.envMapIntensity = 0.88;
      u.uOrbCoreColor.value.setHex(0x5cffc8);
      u.uOrbShadowColor.value.setHex(0x023822);
      u.uOrbRimColor.value.setHex(0xd8fff2);
      u.uOrbGlossStrength.value = 1.14;
      u.uOrbCausticStrength.value = 0.92;
    } else if (style === "celestial_opal") {
      // Mirror-gloss iridescent violet-moonstone pearl with bright crystalline rim
      mat.color.setHex(0x885cf6);
      mat.roughness = 0.09;
      mat.metalness = 0.04;
      mat.iridescence = 0.92;
      mat.iridescenceIOR = 1.44;
      mat.emissive.setHex(0x562ec4);
      mat.emissiveIntensity = 0.14;
      mat.envMapIntensity = 0.95;
      u.uOrbCoreColor.value.setHex(0xf2dcff);
      u.uOrbShadowColor.value.setHex(0x281062);
      u.uOrbRimColor.value.setHex(0xffffff);
      u.uOrbGlossStrength.value = 1.16;
      u.uOrbCausticStrength.value = 0.9;
    } else {
      // obsidian_chrome -> Mirror-polished liquid starlight silver-cobalt orb with golden core medallion
      const maps = this.pbrBank.get("brushed_metal");
      mat.color.setHex(0x98b4e6);
      mat.map = maps.map;
      mat.roughnessMap = maps.roughnessMap;
      mat.normalMap = maps.normalMap;
      mat.normalScale.set(0.1, 0.1);
      mat.roughness = 0.09;
      mat.metalness = 0.72;
      mat.anisotropy = 0.42;
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.012;
      mat.emissive.setHex(0x24365c);
      mat.emissiveIntensity = 0.1;
      mat.envMapIntensity = 1.32;
      u.uOrbCoreColor.value.setHex(0xe8f2ff);
      u.uOrbShadowColor.value.setHex(0x16223c);
      u.uOrbRimColor.value.setHex(0xffffff);
      u.uOrbGlossStrength.value = 1.16;
      u.uOrbCausticStrength.value = 0.58;
      this.marbleSeamMat.color.setHex(0xffd878);
      this.marbleSeamMat.emissive.setHex(0xffb838);
      this.marbleSeamMat.emissiveIntensity = 0.68;
      this.marbleSeamMat.metalness = 0.88;
      this.marbleSeamMat.roughness = 0.14;
    }

    mat.needsUpdate = true;
    this.marbleSeamMat.needsUpdate = true;
  }

  private createStyledBarMaterial(
    barStyle: BarStyleId,
    tone: StyledBarTone,
    seed = 1.37,
    acousticKind: AcousticInstrumentKind = "piano_key"
  ): THREE.MeshPhysicalMaterial {
    const spec = BAR_STYLE_SPECS[barStyle];
    const maps = this.pbrBank.get(spec.textureKind);

    // Real Acoustic Sculptures: authentic daylight physical materials per instrument (zero neon)
    if (barStyle === "acoustic_sculpture") {
      const metalMaps = this.pbrBank.get("brushed_metal");
      if (acousticKind === "piano_key") {
        return new THREE.MeshPhysicalMaterial({
          color: 0xece9e2,
          roughness: 0.22,
          metalness: 0.02,
          clearcoat: 0.58,
          clearcoatRoughness: 0.14,
          ior: 1.5,
          envMap: this.envTexture,
          envMapIntensity: 0.62,
          fog: false,
        });
      }
      if (acousticKind === "rosewood_marimba") {
        const roseMat = new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.36,
          metalness: 0.0,
          ior: 1.52,
          clearcoat: 0.22,
          clearcoatRoughness: 0.28,
          envMap: this.envTexture,
          envMapIntensity: 0.52,
          fog: false,
        });
        applyTonewoodShader(roseMat, {
          paleHex: 0xa26640,
          darkHex: 0x522d19,
          baseRoughness: 0.38,
          seed,
        });
        return roseMat;
      }
      if (acousticKind === "silver_vibraphone") {
        return new THREE.MeshPhysicalMaterial({
          color: 0xc6cbd2,
          map: metalMaps.map,
          roughnessMap: metalMaps.roughnessMap,
          normalMap: metalMaps.normalMap,
          normalScale: new THREE.Vector2(0.28, 0.28),
          roughness: 0.32,
          metalness: 0.76,
          clearcoat: 0.08,
          envMap: this.envTexture,
          envMapIntensity: 0.68,
          fog: false,
        });
      }
      if (acousticKind === "hammered_cymbal") {
        return new THREE.MeshPhysicalMaterial({
          color: 0xc89a56,
          map: metalMaps.map,
          roughnessMap: metalMaps.roughnessMap,
          normalMap: metalMaps.normalMap,
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughness: 0.34,
          metalness: 0.84,
          clearcoat: 0.05,
          envMap: this.envTexture,
          envMapIntensity: 0.72,
          fog: false,
        });
      }
      if (acousticKind === "boomwhacker_tube") {
        return new THREE.MeshPhysicalMaterial({
          color: tone.baseHex,
          roughness: 0.42,
          metalness: 0.02,
          clearcoat: 0.14,
          clearcoatRoughness: 0.32,
          envMap: this.envTexture,
          envMapIntensity: 0.44,
          fog: false,
        });
      }
      // rainbow_xylophone: crisp satin-gloss vivid metal bar
      return new THREE.MeshPhysicalMaterial({
        color: tone.baseHex,
        roughness: 0.24,
        metalness: 0.12,
        clearcoat: 0.52,
        clearcoatRoughness: 0.14,
        envMap: this.envTexture,
        envMapIntensity: 0.58,
        fog: false,
      });
    }

    if (barStyle === "sculpted_brass") {
      const metalMat = new THREE.MeshPhysicalMaterial({
        color: tone.baseHex,
        emissive: new THREE.Color(tone.emissiveHex),
        emissiveIntensity: 0,
        roughness: 0.16,
        metalness: 1.0,
        clearcoat: 0.0,
        anisotropy: 0.82,
        envMap: this.envTexture,
        envMapIntensity: 1.65,
        fog: false,
      });
      applyConductorMetalShader(metalMat, {
        f0Hex: tone.baseHex,
        baseRoughness: 0.16,
        brushedStrength: 0.82,
        seed,
      });
      applyMarbleReflectionShader(metalMat, this.marbleReflectUniforms, {
        strength: 1.05,
        roughness: 0.16,
      });
      return metalMat;
    }

    if (barStyle === "artisan_marimba") {
      const darkCol = new THREE.Color(tone.baseHex).multiplyScalar(0.76);
      const woodMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(tone.emissiveHex),
        emissiveIntensity: 0,
        roughness: 0.28,
        metalness: 0.0,
        ior: 1.54,
        specularIntensity: 1.0,
        specularColor: new THREE.Color(0xffffff),
        clearcoat: 0.46,
        clearcoatRoughness: 0.14,
        envMap: this.envTexture,
        envMapIntensity: 1.42,
        fog: false,
      });
      applyTonewoodShader(woodMat, {
        paleHex: tone.litHex,
        darkHex: darkCol.getHex(),
        baseRoughness: 0.28,
        seed,
      });
      applyMarbleReflectionShader(woodMat, this.marbleReflectUniforms, {
        strength: 0.78,
        roughness: 0.26,
      });
      return woodMat;
    }

    // Studio Obsidian: dark satin beveled charcoal blocks at rest that ignite with neon glow on impact
    if (barStyle === "studio_obsidian") {
      const obsMat = new THREE.MeshPhysicalMaterial({
        color: 0x161922,
        roughness: 0.32,
        metalness: 0.14,
        clearcoat: 0.52,
        clearcoatRoughness: 0.14,
        ior: 1.52,
        specularIntensity: 0.72,
        emissive: new THREE.Color(tone.emissiveHex),
        emissiveIntensity: 0.0,
        envMap: this.envTexture,
        envMapIntensity: 1.05,
        fog: false,
      });
      return obsMat;
    }

    // Rich jewel / ceramic / honed-stone PBR finish (tinted specular avoids AgX milky washout)
    const isCrystal = barStyle === "murano_crystal" || barStyle === "aurora_ribbon";
    const isStone = barStyle === "kintsugi_stone";
    const isPorcelain = barStyle === "celadon_porcelain";

    const roughMul = isStone
      ? 0.48
      : isPorcelain
        ? 0.14
        : barStyle === "aurora_ribbon"
          ? 0.085
          : 0.095;

    const normalAmt = isStone ? 0.45 : isPorcelain ? 0.16 : 0.11;
    const metalAmt =
      barStyle === "aurora_ribbon"
        ? 0.42
        : barStyle === "murano_crystal"
          ? 0.34
          : isPorcelain
            ? 0.08
            : spec.metalness;
    const coatAmt = isStone ? 0.18 : isPorcelain ? 0.86 : 0.82;
    const coatRough = isStone ? 0.28 : isPorcelain ? 0.03 : 0.024;
    const envMul = isCrystal ? 1.68 : isPorcelain ? 1.38 : 1.05;
    const specCol = new THREE.Color(tone.litHex).lerp(
      new THREE.Color(0xffffff),
      isCrystal ? 0.24 : isPorcelain ? 0.42 : 0.5
    );

    const mat = new THREE.MeshPhysicalMaterial({
      color: tone.baseHex,
      map: isCrystal ? null : maps.map,
      roughnessMap: maps.roughnessMap,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(normalAmt, normalAmt),
      emissive: new THREE.Color(tone.emissiveHex),
      emissiveIntensity: 0,
      roughness: roughMul,
      metalness: metalAmt,
      clearcoat: coatAmt,
      clearcoatRoughness: coatRough,
      iridescence: barStyle === "aurora_ribbon" ? spec.iridescence : isCrystal ? 0.22 : 0.04,
      iridescenceIOR: 1.54,
      ior: isCrystal ? 1.68 : spec.ior,
      specularIntensity: isStone ? 0.52 : 0.92,
      specularColor: specCol,
      transparent: false,
      opacity: 1.0,
      depthWrite: true,
      envMap: this.envTexture,
      envMapIntensity: envMul,
      fog: false,
    });

    const reflOpts =
      barStyle === "murano_crystal"
        ? { strength: 1.35, roughness: 0.045 }
        : barStyle === "celadon_porcelain"
          ? { strength: 1.22, roughness: 0.08 }
          : barStyle === "aurora_ribbon"
            ? { strength: 1.2, roughness: 0.09 }
            : { strength: 0.9, roughness: 0.2 }; // kintsugi_stone
    applyMarbleReflectionShader(mat, this.marbleReflectUniforms, reflOpts);

    return mat;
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
    isStructuralWall = false,
    acousticKind?: AcousticInstrumentKind,
    duetHalfDepth = false
  ): THREE.BufferGeometry {
    const qLen = Math.round(halfLen * 2);
    const qThick = Math.round(halfThick * 2);
    const wallTag = isStructuralWall ? "W" : "K";
    const depthTag = duetHalfDepth ? "D2" : "D1";
    const styleTag =
      shape === "instrument_auto" && style !== "studio_obsidian" && acousticKind
        ? `ac_${acousticKind}`
        : style === "studio_obsidian"
          ? "studio"
          : shape === "slender_bar"
            ? style
            : "arch";
    const key = `${qLen}_${qThick}_${depth}_${shape}_${styleTag}_${wallTag}_${depthTag}`;
    const existing = this.barGeoCache.get(key);
    if (existing) return existing;

    const geo = buildBarShapeGeometry(
      qLen * 0.5,
      qThick * 0.5,
      depth,
      shape,
      style,
      isStructuralWall,
      acousticKind,
      duetHalfDepth
    );
    this.barGeoCache.set(key, geo);
    return geo;
  }

  private getCoreGeometry(
    halfLen: number,
    halfThick: number,
    shape: BarShapeId,
    isStructuralWall = false,
    duetHalfDepth = false
  ): THREE.BufferGeometry {
    const qLen = Math.max(12, Math.round(halfLen * 2));
    const dim = getBarShapeDimensions(halfThick, 17, shape, halfLen, isStructuralWall, false, duetHalfDepth);
    const coreW = Math.max(8, dim.widthX * 0.64);
    const coreD = Math.max(14, dim.lengthZ * 0.72);
    const midZ = (dim.frontZ + dim.backZ) * 0.5;
    const key = `core_shelf_${qLen}_${shape}_${isStructuralWall ? "W" : "K"}_${duetHalfDepth ? "D2" : "D1"}`;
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
            m.geometry !== this.sharedPinCapGeo &&
            m.geometry !== this.sharedGrommetGeo &&
            m.geometry !== this.sharedRivetGeo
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
            mat !== this.rubberGrommetMat &&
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
    isStructuralWall: boolean,
    acousticKind: AcousticInstrumentKind = "piano_key",
    laneZ = 0
  ): void {
    this.disposeGroupSafely(entry.accentGroup);
    this.disposeGroupSafely(entry.wallSocketGroup);
    entry.pendantA = null;
    entry.pendantB = null;
    entry.ledMat = null;
    entry.faceplateMat = null;

    const spec = BAR_STYLE_SPECS[barStyle];
    const collarMat = this.getCollarMaterialForTone(tone);
    const isStudioBlock = barStyle === "studio_obsidian" && !isStructuralWall;
    const duetHalfDepth = Math.abs(laneZ) > 1 && !isStructuralWall;
    const localWallZ = BACKWALL_Z - laneZ;
    const dim = getBarShapeDimensions(halfThick, depth, barShape, halfLen, isStructuralWall, isStudioBlock, duetHalfDepth);
    const ledMat = silent ? null : this.createBarLedDiffuserMat(tone);
    entry.ledMat = ledMat;

    // Acoustic Sculpture authentic per-instrument physical surface details (active in Real Instrument Shapes mode)
    if (barShape === "instrument_auto" && barStyle !== "studio_obsidian" && !silent && !isStructuralWall) {
      if (acousticKind === "piano_key") {
        // Crisp dark key-split seam groove across top of piano key
        const seamMat = new THREE.MeshStandardMaterial({
          color: barStyle === "acoustic_sculpture" ? 0x3b3833 : 0x161a24,
          roughness: 0.72,
          metalness: 0.05,
          fog: false,
        });
        const seam = new THREE.Mesh(
          new THREE.BoxGeometry(dim.widthX * 0.94, 0.28, 0.85),
          seamMat
        );
        seam.position.set(0, 2.86, dim.backZ + dim.lengthZ * 0.46);
        entry.accentGroup.add(seam);
      } else if (acousticKind === "rainbow_xylophone") {
        // Two authentic recessed metallic mounting rivets on top of xylophone bar
        for (const frac of [0.26, 0.74]) {
          const rivet = new THREE.Mesh(this.sharedPinCapGeo, this.studioPinMat);
          rivet.scale.set(1.55, 1.15, 1.55);
          rivet.position.set(0, 2.15, dim.backZ + dim.lengthZ * frac);
          entry.accentGroup.add(rivet);
        }
      }
    }

    // Studio Obsidian graphic faceplate (piano keys / EQ / ECG / LED grid / star shield)
    if (barStyle === "studio_obsidian" && !silent) {
      const motif = pickStudioMotif(tone.id, Math.floor(entry.phase * 10));
      const tex = this.faceplateBank.get(motif, tone.css, this.renderer.capabilities.getMaxAnisotropy());
      const fpMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: tex.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: tex.emissiveMap,
        emissiveIntensity: 0.14,
        roughness: 0.24,
        metalness: 0.06,
        clearcoat: 0.68,
        clearcoatRoughness: 0.1,
        envMap: this.envTexture,
        envMapIntensity: 0.95,
        fog: false,
      });
      entry.faceplateMat = fpMat;

      // Wide front face graphic plate (+Z, directly facing viewer like ref Cycles blocks)
      const faceW = Math.max(18, dim.widthX * 0.90);
      const faceH = Math.max(9, (dim.topY - dim.bottomY) * 0.84);
      const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(faceW, faceH), fpMat);
      frontPlate.position.set(0, (dim.topY + dim.bottomY) * 0.5, dim.frontZ + 0.18);
      entry.accentGroup.add(frontPlate);
    }

    // Kinetic Wire T-Frame Hardware (Gallery Daylight Museum look: under-bar chrome crossbar + slender pins + wall studs)
    if (this.activeStyle.hardwareStyle === "kinetic_wire") {
      const aoCol = this.isGalleryWall ? 0x453e35 : 0x0c1420;
      const aoOp = this.isGalleryWall ? 0.28 : 0.42;

      if (barShape === "instrument_auto" && barStyle !== "studio_obsidian" && acousticKind === "hammered_cymbal" && !isStructuralWall) {
        // Single slender center cymbal stem + angled arm back to spherical wall stud
        const stemY = -7.5;
        const cymZ = duetHalfDepth ? 0 : 12;
        const stem = new THREE.Mesh(this.sharedBridgeGeo, this.studioPinMat);
        stem.scale.set(0.92, 9.2, 0.92);
        stem.position.set(0, -3.5, cymZ);
        stem.castShadow = true;
        entry.accentGroup.add(stem);

        const pinStartZ = localWallZ + 1.0;
        const pinEndZ = cymZ + 0.2;
        const pinLen = Math.max(12, pinEndZ - pinStartZ);
        const arm = new THREE.Mesh(this.sharedBridgeGeo, this.studioPinMat);
        arm.rotation.x = Math.PI * 0.5;
        arm.scale.set(0.95, pinLen, 0.95);
        arm.position.set(0, stemY, (pinStartZ + pinEndZ) * 0.5);
        arm.castShadow = true;
        entry.accentGroup.add(arm);

        const stud = new THREE.Mesh(this.sharedRailCapGeo, this.studioPinMat);
        stud.scale.setScalar(2.25);
        stud.position.set(0, stemY, BACKWALL_Z + 1.1);
        stud.castShadow = true;
        entry.wallSocketGroup.add(stud);

        const aoDisc = new THREE.Mesh(
          this.sharedWashPlaneGeo,
          new THREE.MeshBasicMaterial({
            map: this.dropShadowTex,
            color: aoCol,
            transparent: true,
            opacity: aoOp,
            depthWrite: false,
            fog: false,
          })
        );
        aoDisc.scale.set(8.5, 8.5, 1);
        aoDisc.position.set(0.7, stemY - 0.8, BACKWALL_Z + 0.16);
        entry.wallSocketGroup.add(aoDisc);
        return;
      }

      // Under-bar T-frame crossbar + twin vertical risers + long slender wall pin(s)
      const isTube = barShape === "instrument_auto" && barStyle !== "studio_obsidian" && acousticKind === "boomwhacker_tube";
      const barBotY = isTube ? -13.2 : barShape === "instrument_auto" && barStyle !== "studio_obsidian" ? -3.1 : dim.bottomY;
      const railY = barBotY - 4.8;
      const zRear = dim.backZ + dim.lengthZ * 0.22;
      const zFront = dim.frontZ - dim.lengthZ * 0.24;

      if (!isStudioBlock) {
        // Two short vertical support pegs under the bar
        for (const zPeg of [zRear, zFront]) {
          const peg = new THREE.Mesh(this.sharedBridgeGeo, this.studioPinMat);
          peg.scale.set(0.76, 5.2, 0.76);
          peg.position.set(0, barBotY - 2.4, zPeg);
          peg.castShadow = true;
          entry.accentGroup.add(peg);
        }
        // Sleek horizontal crossbar linking the pegs
        const crossLen = Math.max(18, zFront - zRear + 4);
        const crossbar = new THREE.Mesh(this.sharedBridgeGeo, this.studioPinMat);
        crossbar.rotation.x = Math.PI * 0.5;
        crossbar.scale.set(0.84, crossLen, 0.84);
        crossbar.position.set(0, railY, (zRear + zFront) * 0.5);
        crossbar.castShadow = true;
        entry.accentGroup.add(crossbar);
      }

      // Long slender chrome mounting rod(s) straight to spherical wall stud(s)
      const pinOffsets = isStudioBlock
        ? [-Math.min(Math.max(8, dim.widthX * 0.30), 22), Math.min(Math.max(8, dim.widthX * 0.30), 22)]
        : [0];
      const pinStartZ = localWallZ + 1.0;
      const pinEndZ = isStudioBlock ? dim.backZ + 2.5 : zRear + 1.0;
      const pinLen = Math.max(10, pinEndZ - pinStartZ);
      const pinMidZ = (pinStartZ + pinEndZ) * 0.5;
      const pinY = isStudioBlock ? (dim.topY + dim.bottomY) * 0.5 : railY;

      for (const px of pinOffsets) {
        const stud = new THREE.Mesh(this.sharedRailCapGeo, this.studioPinMat);
        stud.scale.setScalar(2.2);
        stud.position.set(px, pinY, BACKWALL_Z + 1.1);
        stud.castShadow = true;
        stud.receiveShadow = true;
        entry.wallSocketGroup.add(stud);

        const aoDisc = new THREE.Mesh(
          this.sharedWashPlaneGeo,
          new THREE.MeshBasicMaterial({
            map: this.dropShadowTex,
            color: aoCol,
            transparent: true,
            opacity: aoOp,
            depthWrite: false,
            fog: false,
          })
        );
        aoDisc.scale.set(8.5, 8.5, 1);
        aoDisc.position.set(px + 0.7, pinY - 0.8, BACKWALL_Z + 0.16);
        entry.wallSocketGroup.add(aoDisc);

        const rod = new THREE.Mesh(this.sharedBridgeGeo, this.studioPinMat);
        rod.rotation.x = Math.PI * 0.5;
        rod.scale.set(0.92, pinLen, 0.92);
        rod.position.set(px, pinY, pinMidZ);
        rod.castShadow = true;
        rod.receiveShadow = true;
        entry.accentGroup.add(rod);
      }
      return;
    }

    // Twin Chrome Studio Pins: clean long twin brushed stainless steel rods + spherical wall sockets
    if (this.activeStyle.hardwareStyle === "twin_chrome") {
      const pinOffsetX = Math.min(Math.max(8, dim.widthX * 0.30), 22);
      const pinY = (dim.topY + dim.bottomY) * 0.5;
      const pinStartZ = localWallZ - 4.0;
      const pinEndZ = dim.backZ + 2.5;
      const pinLen = Math.max(10, pinEndZ - pinStartZ);
      const pinMidZ = (pinStartZ + pinEndZ) * 0.5;

      for (const side of [-1, 1]) {
        const px = side * pinOffsetX;
        // Satin brushed stainless wall socket stud flush against the studio wall
        const stud = new THREE.Mesh(this.sharedRailCapGeo, this.studioPinMat);
        stud.scale.setScalar(2.2);
        stud.position.set(px, pinY, BACKWALL_Z + 1.1);
        stud.castShadow = true;
        stud.receiveShadow = true;
        entry.wallSocketGroup.add(stud);

        // Subtle contact AO disc hugging the wall socket
        const aoMat = new THREE.MeshBasicMaterial({
          map: this.dropShadowTex,
          color: 0x0c1420,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
          fog: false,
        });
        const aoDisc = new THREE.Mesh(this.sharedWashPlaneGeo, aoMat);
        aoDisc.scale.set(9.0, 9.0, 1);
        aoDisc.position.set(px + 0.8, pinY - 0.9, BACKWALL_Z + 0.16);
        entry.wallSocketGroup.add(aoDisc);

        // Sleek stainless steel cantilever pin connecting wall stud straight into bar rear
        const rod = new THREE.Mesh(this.sharedBridgeGeo, this.studioPinMat);
        rod.rotation.x = Math.PI * 0.5;
        rod.scale.set(1.15, pinLen, 1.15);
        rod.position.set(px, pinY, pinMidZ);
        rod.castShadow = true;
        rod.receiveShadow = true;
        entry.accentGroup.add(rod);
      }
      return;
    }

    // Precision Machined Cantilever Acoustic Bracket Assembly running along the LONG Z shelf axis
    const midZ = (dim.frontZ + dim.backZ) * 0.5;
    const rodY = dim.bottomY - 11.4;
    const zStart = BACKWALL_Z + 1.8;
    const zRear = dim.backZ + Math.min(20, dim.lengthZ * 0.19);
    const zFront = dim.frontZ - Math.min(22, dim.lengthZ * 0.21);
    const zEnd = zFront + 2.4;

    // 1. Stationary Stepped CNC Wall Escutcheon Rosette + Brass Bezel Ring + Swivel Knuckle
    const wallFlange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
    wallFlange.rotation.x = Math.PI * 0.5;
    wallFlange.scale.set(4.8, 3.2, 4.8);
    wallFlange.position.set(0, rodY, BACKWALL_Z + 0.1);
    wallFlange.castShadow = true;
    wallFlange.receiveShadow = true;
    entry.wallSocketGroup.add(wallFlange);

    const wallTrimRing = new THREE.Mesh(this.sharedWallTrimGeo, collarMat);
    wallTrimRing.scale.setScalar(0.98);
    wallTrimRing.position.set(0, rodY, BACKWALL_Z + 1.45);
    entry.wallSocketGroup.add(wallTrimRing);

    const swivelCollar = new THREE.Mesh(this.sharedCollarGeo, collarMat);
    swivelCollar.rotation.x = Math.PI * 0.5;
    swivelCollar.scale.set(2.55, 2.8, 2.55);
    swivelCollar.position.set(0, rodY, BACKWALL_Z + 3.2);
    swivelCollar.castShadow = true;
    entry.wallSocketGroup.add(swivelCollar);

    const ballJointHub = new THREE.Mesh(this.sharedRailCapGeo, this.boomDarkMat);
    ballJointHub.scale.setScalar(2.45);
    ballJointHub.position.set(0, rodY, zStart + 1.2);
    ballJointHub.castShadow = true;
    entry.wallSocketGroup.add(ballJointHub);

    // 2. Substantial Machined Gunmetal Acoustic Boom Arm + Turned Brass End-Ferrule
    const boomStartZ = localWallZ - 4.0;
    const boomLen = Math.max(12, zEnd - boomStartZ);
    const supportBoom = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
    supportBoom.rotation.x = Math.PI * 0.5;
    supportBoom.scale.set(1.78, boomLen, 1.78);
    supportBoom.position.set(0, rodY, (boomStartZ + zEnd) * 0.5);
    supportBoom.castShadow = true;
    supportBoom.receiveShadow = true;
    entry.accentGroup.add(supportBoom);

    const boomEndSleeve = new THREE.Mesh(this.sharedCollarGeo, collarMat);
    boomEndSleeve.rotation.x = Math.PI * 0.5;
    boomEndSleeve.scale.set(2.05, 2.6, 2.05);
    boomEndSleeve.position.set(0, rodY, zEnd - 0.6);
    boomEndSleeve.castShadow = true;
    entry.accentGroup.add(boomEndSleeve);

    const boomTipCap = new THREE.Mesh(this.sharedRailCapGeo, collarMat);
    boomTipCap.scale.setScalar(1.88);
    boomTipCap.position.set(0, rodY, zEnd + 0.45);
    boomTipCap.castShadow = true;
    entry.accentGroup.add(boomTipCap);

    // 3. Acoustic Nodal Suspension Posts + Neoprene Isolation Grommets + Turned Top Cap Fasteners
    const riserBot = rodY;
    const riserTop = dim.bottomY - 0.55;
    const riserH = Math.max(4, riserTop - riserBot);
    for (const zPos of [zRear, zFront]) {
      // Turned brass sleeve clamping the boom around each riser T-junction
      const boomClamp = new THREE.Mesh(this.sharedCollarGeo, collarMat);
      boomClamp.rotation.x = Math.PI * 0.5;
      boomClamp.scale.set(2.22, 3.2, 2.22);
      boomClamp.position.set(0, rodY, zPos);
      boomClamp.castShadow = true;
      entry.accentGroup.add(boomClamp);

      // Vertical machined steel pedestal post
      const riser = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
      riser.scale.set(1.38, riserH, 1.38);
      riser.position.set(0, (riserBot + riserTop) * 0.5, zPos);
      riser.castShadow = true;
      riser.receiveShadow = true;
      entry.accentGroup.add(riser);

      // Matte black vulcanized neoprene acoustic isolation grommet cradling the bar underside
      const grommet = new THREE.Mesh(this.sharedGrommetGeo, this.rubberGrommetMat);
      grommet.scale.set(1.12, 1.15, 1.12);
      grommet.position.set(0, dim.bottomY - 0.95, zPos);
      grommet.castShadow = true;
      grommet.receiveShadow = true;
      entry.accentGroup.add(grommet);

      // Turned brass acoustic saddle washer seating the neoprene grommet onto the pedestal post
      const grommetSaddle = new THREE.Mesh(this.sharedCollarGeo, collarMat);
      grommetSaddle.scale.set(2.85, 0.95, 2.85);
      grommetSaddle.position.set(0, dim.bottomY - 1.55, zPos);
      grommetSaddle.castShadow = true;
      grommetSaddle.receiveShadow = true;
      entry.accentGroup.add(grommetSaddle);

      // Precision turned countersunk brass/steel nodal fastener cap seated cleanly on the top striking face
      const pinCap = new THREE.Mesh(this.sharedPinCapGeo, collarMat);
      pinCap.scale.setScalar(0.92);
      pinCap.position.set(0, dim.topY + 0.02, zPos);
      pinCap.castShadow = true;
      pinCap.receiveShadow = true;
      entry.accentGroup.add(pinCap);
    }

    // 4. Per-Shape Signature Architectural Accents aligned along the LONG Z shelf
    if (barShape === "wall_shelf") {
      if (ledMat) {
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.42, Math.max(18, Math.abs(zFront - zRear) * 0.86)),
          ledMat
        );
        led.position.set(0, rodY + 1.82, midZ);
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

  private syncBars(
    bars: BarPiece[],
    selectedId: string | null,
    dt: number,
    camFocusY: number,
    camZoom: number
  ): void {
    for (const [id, st] of this.barImpactStates.entries()) {
      st.age += dt;
      if (st.age >= BAR_IMPACT_DURATION) {
        this.barImpactStates.delete(id);
      }
    }

    const activeBarStyle = this.activeStyle.barStyle;
    const activeBarShape = this.activeStyle.barShape;
    const activeImpactStyle = this.activeStyle.impactStyle;
    const isLite = this.activeQuality === "low";
    const cullHalfH = Math.max(760, 740 / Math.max(0.32, camZoom));

    const alive = new Set<string>();
    for (const bar of bars) {
      alive.add(bar.id);
      const midX = (bar.ax + bar.bx) * 0.5;
      const midY = (bar.ay + bar.by) * 0.5;
      const isSel = selectedId === bar.id;
      let entry = this.barMeshes.get(bar.id);

      // Hero / Duet channel filter (keeps backing harmony audio playing while hiding unselected lanes)
      if (this.isChannelHidden(bar.trackChannel) && !isSel) {
        if (entry) {
          entry.group.visible = false;
          entry.dropShadow.visible = false;
        }
        continue;
      }

      // Vertical frustum culling: skip off-screen bars far above/below camera focus
      if (Math.abs(midY - camFocusY) > cullHalfH && !isSel) {
        if (entry) {
          entry.group.visible = false;
          entry.dropShadow.visible = false;
        }
        continue;
      }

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
      const acousticKind = pickAcousticInstrumentKind(bar);
      const laneZ = this.getLaneZOffset(bar.trackChannel, bar.zPlane);
      const duetHalfDepth = Math.abs(laneZ) > 1 && !isStructuralWall;

      if (!entry) {
        const group = new THREE.Group();
        const barSeed = hashPhase(bar.id);
        const baseMat = bar.silent
          ? this.silentMaterial.clone()
          : this.createStyledBarMaterial(activeBarStyle, tone, barSeed, acousticKind);
        const body = new THREE.Mesh(
          this.getBarGeometry(halfLen, halfThick, depth, activeBarShape, activeBarStyle, isStructuralWall, acousticKind, duetHalfDepth),
          baseMat
        );
        body.castShadow = !isLite;
        body.receiveShadow = !isLite;

        const coreMat = new THREE.MeshBasicMaterial({
          color: tone.coreHex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        });
        const core = new THREE.Mesh(
          this.getCoreGeometry(halfLen, halfThick, activeBarShape, isStructuralWall, duetHalfDepth),
          coreMat
        );
        core.visible = false;

        const bulbHaloMat = new THREE.SpriteMaterial({
          map: this.softDot,
          color: tone.litHex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: true,
          fog: false,
        });
        const bulbHalo = new THREE.Sprite(bulbHaloMat);
        bulbHalo.position.set(0, 0, depth * 0.45);
        bulbHalo.visible = false;

        const accentGroup = new THREE.Group();
        const phase = hashPhase(bar.id);
        const dropShadow = this.makeDropShadowMesh();
        this.scene.add(dropShadow);

        const wallSocketGroup = new THREE.Group();
        const pivotY = -12.8;
        const cantileverPivot = new THREE.Group();
        cantileverPivot.position.set(0, pivotY, BACKWALL_Z + 1.4);
        const cantileverOffset = new THREE.Group();
        cantileverOffset.position.set(0, -pivotY, -(BACKWALL_Z + 1.4));
        cantileverPivot.add(cantileverOffset);

        cantileverOffset.add(body, core, bulbHalo, accentGroup);
        group.add(wallSocketGroup, cantileverPivot);
        this.scene.add(group);
        entry = {
          group,
          wallSocketGroup,
          cantileverPivot,
          cantileverOffset,
          body,
          core,
          bulbHalo,
          accentGroup,
          ledMat: null,
          faceplateMat: null,
          pendantA: null,
          pendantB: null,
          dropShadow,
          recoil: createBarRecoilSpring(),
          lastRecoilSeq: 0,
          material: bar.material,
          barStyle: activeBarStyle,
          barShape: activeBarShape,
          hardwareStyle: this.activeStyle.hardwareStyle,
          acousticKind,
          toneId: tone.id,
          silent: !!bar.silent,
          cachedLen: -1,
          cachedLaneZ: Number.NaN,
          phase,
          lastLocalHitX: 0,
        };
        this.barMeshes.set(bar.id, entry);
      }

      entry.group.visible = true;
      entry.body.castShadow = !isLite;
      entry.body.receiveShadow = !isLite;

      const needsRebuild =
        entry.cachedLen !== qLen ||
        entry.cachedLaneZ !== laneZ ||
        entry.material !== bar.material ||
        entry.barStyle !== activeBarStyle ||
        entry.barShape !== activeBarShape ||
        entry.hardwareStyle !== this.activeStyle.hardwareStyle ||
        entry.acousticKind !== acousticKind ||
        entry.toneId !== tone.id ||
        entry.silent !== !!bar.silent;

      if (needsRebuild) {
        entry.body.geometry = this.getBarGeometry(
          halfLen,
          halfThick,
          depth,
          activeBarShape,
          activeBarStyle,
          isStructuralWall,
          acousticKind,
          duetHalfDepth
        );
        entry.core.geometry = this.getCoreGeometry(
          halfLen,
          halfThick,
          activeBarShape,
          isStructuralWall,
          duetHalfDepth
        );

        const nextMat = bar.silent
          ? this.silentMaterial.clone()
          : this.createStyledBarMaterial(activeBarStyle, tone, entry.phase, acousticKind);
        (entry.body.material as THREE.Material).dispose();
        entry.body.material = nextMat;
        (entry.core.material as THREE.MeshBasicMaterial).color.setHex(tone.coreHex);

        this.rebuildBarAccents(
          entry,
          activeBarShape,
          activeBarStyle,
          tone,
          halfLen,
          halfThick,
          depth,
          !!bar.silent,
          isStructuralWall,
          acousticKind,
          laneZ
        );

        entry.cachedLen = qLen;
        entry.cachedLaneZ = laneZ;
        entry.material = bar.material;
        entry.barStyle = activeBarStyle;
        entry.barShape = activeBarShape;
        entry.hardwareStyle = this.activeStyle.hardwareStyle;
        entry.acousticKind = acousticKind;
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
        // Track rapid hit cadence and fire warm physical climax ember/flame burst on high-speed streaks
        if (this.climaxFxEnabled && !this.reducedMotion) {
          const tNow = this.clock;
          this.recentHitTimes.push(tNow);
          while (this.recentHitTimes.length > 0 && tNow - this.recentHitTimes[0] > 0.65) {
            this.recentHitTimes.shift();
          }
          if (this.recentHitTimes.length >= 5) {
            this.spawnClimaxFlameBurst(impactState.hitX, -impactState.hitY, impactState.intensity);
          }
        }
      }
      stepBarRecoilSpring(entry.recoil, dt);

      const bodyMat = entry.body.material as THREE.MeshPhysicalMaterial;
      const shapeDim = getBarShapeDimensions(
        halfThick,
        depth,
        activeBarShape,
        halfLen,
        isStructuralWall,
        activeBarStyle === "studio_obsidian" && !isStructuralWall
      );

      const isMutedBar = Boolean(
        this.mutedChannels && bar.trackChannel && this.mutedChannels.has(bar.trackChannel)
      );
      const isVocalCeramicBar =
        bar.material === "ceramic" &&
        (bar.trackChannel ?? "").toLowerCase().includes("vocal");
      if (!bar.silent) {
        const brightScale = this.isBrightWorld ? 0.84 : 1.12;
        const bulbFlash = Math.min(1.4, bulbEase * 1.05 + pulseEnv.contactPeak * 0.6);
        // Resolve the bar's authentic self-illumination color so every instrument ONLY brightens
        // in its own natural tone (never shifting into garish rainbow colors!)
        let lampGlowHex = tone.litHex;
        let lampCoreHex = tone.coreHex;

        if (activeBarStyle === "acoustic_sculpture") {
          // Preserve 100% of each real instrument's authentic material color (ivory piano, rosewood
          // marimba, satin silver vibraphone, hammered bronze cymbal) — NEVER overwrite bodyMat.color!
          if (acousticKind === "piano_key") {
            lampGlowHex = 0xfff5dc;
            lampCoreHex = 0xfffcf2;
          } else if (acousticKind === "rosewood_marimba") {
            lampGlowHex = 0xffc67a;
            lampCoreHex = 0xfff0d4;
          } else if (acousticKind === "silver_vibraphone") {
            lampGlowHex = 0xdff0ff;
            lampCoreHex = 0xf4faff;
          } else if (acousticKind === "hammered_cymbal") {
            lampGlowHex = 0xffda86;
            lampCoreHex = 0xfff5d6;
          } else {
            lampGlowHex = tone.litHex;
            lampCoreHex = tone.coreHex;
          }
          this.tmpColorA.setHex(lampGlowHex);
          this.tmpColorB.setHex(0xfffcf0);
          bodyMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, pulseEnv.contactPeak * 0.42);
          bodyMat.emissiveIntensity = isSel
            ? Math.max(0.28, bulbEase * 1.55 + pulseEnv.contactPeak * 0.95)
            : bulbEase * 1.55 + pulseEnv.contactPeak * 0.95;
        } else if (activeBarStyle === "studio_obsidian") {
          // Matte obsidian idle -> cohesive glowing cyan-sky lightbulb burst on impact
          this.tmpColorA.setHex(0x161922);
          this.tmpColorB.setHex(tone.litHex);
          bodyMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, Math.min(0.62, bulbEase * 0.56));
          this.tmpColorA.setHex(tone.emissiveHex);
          this.tmpColorB.setHex(0xf2fdff);
          bodyMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, pulseEnv.contactPeak * 0.36);
          bodyMat.emissiveIntensity = isSel
            ? Math.max(0.34, bulbEase * 2.35 + pulseEnv.contactPeak * 1.35)
            : bulbEase * 2.35 + pulseEnv.contactPeak * 1.35;
          if (entry.faceplateMat) {
            entry.faceplateMat.emissiveIntensity =
              0.15 + bulbEase * 3.8 + pulseEnv.contactPeak * 1.15;
          }
        } else {
          // Keep each craft style's resting base material tone authentic — ONLY lift brightness slightly on impact
          const subtleLift = Math.min(0.32, bulbEase * 0.22 + pulseEnv.contactPeak * 0.14);
          if (activeBarStyle === "artisan_marimba") {
            this.tmpColorA.setHex(this.isBrightWorld ? 0xfaf4ea : 0xffffff);
            this.tmpColorB.setHex(tone.litHex);
            bodyMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, subtleLift * 0.4);
          } else if (activeBarStyle === "sculpted_brass") {
            this.tmpColorA.setHex(tone.baseHex);
            this.tmpColorB.setHex(tone.litHex);
            this.tmpColorA.lerp(this.tmpColorB, subtleLift * 0.5);
            bodyMat.color.setRGB(
              Math.min(1, Math.max(0.22, this.tmpColorA.r)),
              Math.min(1, Math.max(0.22, this.tmpColorA.g)),
              Math.min(1, Math.max(0.22, this.tmpColorA.b)),
              THREE.LinearSRGBColorSpace
            );
          } else {
            this.tmpColorA.setHex(tone.baseHex);
            this.tmpColorB.setHex(tone.litHex);
            bodyMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, subtleLift);
          }

          this.tmpColorA.setHex(tone.emissiveHex);
          this.tmpColorB.setHex(0xfffcf0);
          bodyMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, Math.min(0.45, pulseEnv.contactPeak * 0.36));
          const emissiveMul =
            (activeImpactStyle === "kintsugi_bloom"
              ? 2.15
              : activeImpactStyle === "zen_whisper"
                ? 1.55
                : 1.85) * brightScale;
          const isJewelStyle =
            activeBarStyle === "murano_crystal" || activeBarStyle === "aurora_ribbon";
          const isCraftStyle =
            activeBarStyle === "celadon_porcelain" || activeBarStyle === "kintsugi_stone";
          const restEmissive = this.isBrightWorld
            ? isJewelStyle
              ? 0.05
              : isCraftStyle
                ? 0.02
                : 0.0
            : isJewelStyle
              ? 0.14
              : isCraftStyle
                ? 0.06
                : 0.03;
          const peakKick = pulseEnv.contactPeak * 1.05 * brightScale;
          bodyMat.emissiveIntensity = isSel
            ? Math.max(0.36, restEmissive + bulbEase * emissiveMul + peakKick)
            : restEmissive + bulbEase * emissiveMul + peakKick;
        }

        if (isVocalCeramicBar && !isMutedBar) {
          this.tmpColorB.setHex(0xffffff);
          bodyMat.emissive.lerp(this.tmpColorB, Math.min(0.85, 0.35 + pulseEnv.contactPeak * 0.5));
          bodyMat.emissiveIntensity = Math.max(
            0.06,
            bodyMat.emissiveIntensity * 1.48 + pulseEnv.contactPeak * 0.45
          );
          lampGlowHex = 0xfff8f2;
          lampCoreHex = 0xffffff;
        }

        if (entry.ledMat) {
          this.tmpColorA.setHex(lampGlowHex);
          this.tmpColorB.setHex(0xffffff);
          entry.ledMat.emissive.copy(this.tmpColorA).lerp(this.tmpColorB, pulseEnv.contactPeak * 0.38);
          entry.ledMat.emissiveIntensity =
            (this.isBrightWorld ? 0.4 : activeBarShape === "neon_plinth" ? 0.78 : 0.52) +
            bulbEase * 2.2 * brightScale +
            pulseEnv.contactPeak * 1.15;
        }

        if (isMutedBar) {
          bodyMat.color.multiplyScalar(0.38);
          bodyMat.emissiveIntensity *= 0.14;
          if (isVocalCeramicBar && !isMutedBar) {
          this.tmpColorB.setHex(0xffffff);
          bodyMat.emissive.lerp(this.tmpColorB, Math.min(0.85, 0.35 + pulseEnv.contactPeak * 0.5));
          bodyMat.emissiveIntensity = Math.max(
            0.06,
            bodyMat.emissiveIntensity * 1.48 + pulseEnv.contactPeak * 0.45
          );
          lampGlowHex = 0xfff8f2;
          lampCoreHex = 0xffffff;
        }

        if (entry.ledMat) {
            entry.ledMat.emissiveIntensity *= 0.12;
          }
        } else if (bulbEase > 0.03) {
          // Cast real soft lamp light matching the bar's own authentic tone
          this.activeLampCandidates.push({
            x: midX,
            y: -midY,
            color: lampGlowHex,
            power: (this.isBrightWorld ? 2.8 : 5.2) * bulbEase + pulseEnv.contactPeak * 2.8,
            radius: 250,
          });
        }

        // Refined lightbulb halo blooming softly around the struck bar in its own tone
        const haloMat = entry.bulbHalo.material as THREE.SpriteMaterial;
        const haloOp = isMutedBar
          ? 0
          : bulbEase > 0.015
            ? Math.min(0.74, bulbEase * (this.isBrightWorld ? 0.38 : 0.64) + pulseEnv.contactPeak * 0.24)
            : 0;
        if (haloOp > 0.01) {
          entry.bulbHalo.visible = true;
          this.tmpColorA.setHex(lampGlowHex);
          this.tmpColorB.setHex(0xfffdf2);
          haloMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, pulseEnv.contactPeak * 0.3);
          haloMat.opacity = haloOp;
          const haloW = len * (1.55 + bulbFlash * 0.24) + 38;
          const haloH = 44 + bulbFlash * 34;
          entry.bulbHalo.scale.set(haloW, haloH, 1);
          entry.bulbHalo.position.set(0, 0, depth * 0.55);
        } else {
          entry.bulbHalo.visible = false;
        }

        // Crisp inner filament glow core in the bar's own authentic tone
        const coreMat = entry.core.material as THREE.MeshBasicMaterial;
        const coreOp =
          isMutedBar
            ? 0
            : bulbEase > 0.01
              ? Math.min(0.84, bulbEase * (this.isBrightWorld ? 0.44 : 0.66) + pulseEnv.contactPeak * 0.32)
              : 0;
        if (coreOp > 0.01) {
          this.tmpColorA.setHex(lampCoreHex);
          this.tmpColorB.setHex(0xffffff);
          coreMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, pulseEnv.contactPeak * 0.4);
          coreMat.opacity = coreOp;
          entry.core.visible = true;
        } else {
          coreMat.opacity = 0;
          entry.core.visible = false;
        }
      } else {
        bodyMat.emissive.setHex(0xc5a77c);
        bodyMat.emissiveIntensity = isSel ? 0.18 : 0;
        entry.bulbHalo.visible = false;
        (entry.core.material as THREE.MeshBasicMaterial).opacity = 0;
        entry.core.visible = false;
      }

      if (entry.pendantA && entry.pendantB && !isLite) {
        const sway =
          Math.sin(this.clock * 1.6 + entry.phase) * 0.05 +
          Math.sin(this.clock * 14 + entry.phase) * bulbEase * 0.24;
        entry.pendantA.rotation.z = sway;
        entry.pendantB.rotation.z = -sway * 0.92;
      }

      // Grounded directional cast drop-shadow on backdrop wall (use crisp 2K PCF shadows on Studio Wall!)
      if (this.isStudioWall && this.renderer.shadowMap.enabled) {
        entry.dropShadow.visible = false;
      } else {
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
        const shadowBaseOp = (this.renderer.shadowMap.enabled ? 0.34 : 0.5) * (this.isBrightWorld ? 1.24 : 1.0);
        shadowMat.opacity = Math.min(0.64, shadowBaseOp);
      }

      // Stationary wall-socket anchor + hinged cantilevered boom & protruding shelf
      const selOffsetZ = isSel ? 4 : 0;
      const totalZ = laneZ + selOffsetZ;
      const pivotY = -12.8;
      const pivotWallZ = BACKWALL_Z - laneZ + 1.4;
      entry.group.position.set(midX, -midY, totalZ);
      entry.group.rotation.set(0, 0, -angle);
      entry.wallSocketGroup.position.set(0, 0, -totalZ);
      entry.cantileverPivot.position.set(0, pivotY, pivotWallZ);
      entry.cantileverPivot.rotation.set(entry.recoil.pitchX * 0.34, 0, entry.recoil.tiltZ);
      entry.cantileverOffset.position.set(
        0,
        -pivotY + entry.recoil.dispY * 0.35 - flex * 0.25,
        -pivotWallZ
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
    this.scene.remove(entry.dropShadow);
    (entry.body.material as THREE.Material).dispose();
    (entry.core.material as THREE.Material).dispose();
    (entry.bulbHalo.material as THREE.Material).dispose();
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
      if (this.isChannelHidden(bmp.trackChannel)) {
        if (entry) {
          entry.group.visible = false;
          entry.wallWash.visible = false;
        }
        continue;
      }
      if (!entry) {
        const group = new THREE.Group();
        const collar = new THREE.Mesh(
          buildSmoothBumperHousingGeometry(bmp.radius),
          new THREE.MeshPhysicalMaterial({
            color: hw.railPrimaryHex,
            map: hwMaps.map,
            roughnessMap: hwMaps.roughnessMap,
            normalMap: hwMaps.normalMap,
            normalScale: new THREE.Vector2(0.42, 0.42),
            roughness: Math.min(0.76, hw.roughness + 0.16),
            metalness: Math.max(0.32, hw.metalness * 0.92),
            anisotropy: 0.48,
            clearcoat: Math.min(0.32, hw.clearcoat),
            envMap: this.envTexture,
            envMapIntensity: 1.48,
            fog: false,
          })
        );
        collar.castShadow = true;
        collar.receiveShadow = true;

        // Matte vulcanized rubber shock-absorber gasket separating outer metallic bezel from cushion dome
        const rubberGasket = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(6, bmp.radius * 0.93), 1.45, 12, 36),
          this.rubberGrommetMat
        );
        rubberGasket.position.z = 3.4;
        rubberGasket.castShadow = true;

        // Turned brass outer bevel trim ring + 6 precision perimeter micro-rivets
        const brassOuterRim = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(7, bmp.radius * 1.04), 0.72, 10, 36),
          this.brassMat
        );
        brassOuterRim.position.z = 1.6;
        const rivetR = Math.max(6.5, bmp.radius * 0.99);
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2;
          const rivet = new THREE.Mesh(this.sharedRivetGeo, this.collarBrassMat);
          rivet.scale.set(0.85, 0.85, 0.55);
          rivet.position.set(Math.cos(ang) * rivetR, Math.sin(ang) * rivetR, 4.4);
          group.add(rivet);
        }

        const dome = new THREE.Mesh(
          buildSmoothBumperDomeGeometry(bmp.radius * 0.88),
          new THREE.MeshPhysicalMaterial({
            color: hw.domeHex,
            map: hwMaps.map,
            roughnessMap: hwMaps.roughnessMap,
            normalMap: hwMaps.normalMap,
            normalScale: new THREE.Vector2(0.28, 0.28),
            roughness: 0.34,
            metalness: hwId === "atelier_brass" ? 0.16 : 0.1,
            clearcoat: 0.82,
            clearcoatRoughness: 0.1,
            emissive: new THREE.Color(hw.collarHex),
            emissiveIntensity: 0.03,
            envMap: this.envTexture,
            envMapIntensity: 1.5,
            fog: false,
          })
        );
        dome.position.z = 2.2;
        dome.castShadow = true;
        dome.receiveShadow = true;

        const ringTube = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(6.5, bmp.radius * 0.86), 0.65, 12, 40),
          new THREE.MeshBasicMaterial({
            color: hw.collarHex,
            transparent: true,
            opacity: 0.34,
            fog: false,
          })
        );
        ringTube.position.z = 5.0;

        const wallWash = this.makeWallWashMesh(hw.collarHex);
        this.scene.add(wallWash);

        // Stepped CNC wall escutcheon + brass collar + machined gunmetal cantilever stem
        const stemLen = Math.max(8, Math.abs(BACKWALL_Z));
        const stem = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
        stem.rotation.x = Math.PI * 0.5;
        stem.scale.set(2.4, stemLen, 2.4);
        stem.position.set(0, 0, BACKWALL_Z * 0.5);
        stem.castShadow = true;
        stem.receiveShadow = true;

        const stemCollar = new THREE.Mesh(this.sharedCollarGeo, this.collarBrassMat);
        stemCollar.rotation.x = Math.PI * 0.5;
        stemCollar.scale.set(3.0, 3.2, 3.0);
        stemCollar.position.set(0, 0, BACKWALL_Z + 3.2);

        const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
        flange.rotation.x = Math.PI * 0.5;
        flange.scale.set(5.8, 3.4, 5.8);
        flange.position.set(0, 0, BACKWALL_Z + 0.1);
        flange.castShadow = true;

        group.add(flange, stemCollar, stem, collar, brassOuterRim, rubberGasket, dome, ringTube);
        this.scene.add(group);
        entry = { group, collar, dome, ringTube, wallWash, hardwareStyle: hwId };
        this.bumperMeshes.set(bmp.id, entry);
      }

      if (entry.hardwareStyle !== hwId) {
        const cMat = entry.collar.material as THREE.MeshPhysicalMaterial;
        cMat.color.setHex(hw.railPrimaryHex);
        cMat.map = hwMaps.map;
        cMat.roughnessMap = hwMaps.roughnessMap;
        cMat.normalMap = hwMaps.normalMap;
        cMat.metalness = Math.max(0.32, hw.metalness * 0.92);
        cMat.roughness = Math.min(0.76, hw.roughness + 0.16);
        cMat.needsUpdate = true;

        const dMat = entry.dome.material as THREE.MeshPhysicalMaterial;
        dMat.map = hwMaps.map;
        dMat.roughnessMap = hwMaps.roughnessMap;
        dMat.normalMap = hwMaps.normalMap;
        dMat.emissive.setHex(hw.collarHex);
        dMat.needsUpdate = true;

        (entry.ringTube.material as THREE.MeshBasicMaterial).color.setHex(hw.collarHex);
        (entry.wallWash.material as THREE.MeshBasicMaterial).color.setHex(hw.collarHex);
        entry.hardwareStyle = hwId;
      }

      const pulse = bmp.pulse ?? 0;
      const bulb = pulse > 0 ? Math.pow(pulse, 0.72) : 0;
      const p = 1 + pulse * 0.08;
      const bmpZ = this.getLaneZOffset(bmp.trackChannel, bmp.zPlane);
      entry.group.position.set(bmp.x, -bmp.y, bmpZ);
      entry.collar.scale.set(p, p, 1 - pulse * 0.12);
      entry.dome.scale.set(p, p, 1 - pulse * 0.16);
      entry.ringTube.scale.set(p, p, 1);

      const domeMat = entry.dome.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(hw.domeHex);
      this.tmpColorB.setHex(hw.domeLitHex);
      domeMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.75);
      domeMat.emissiveIntensity = 0.03 + bulb * (this.isBrightWorld ? 0.45 : 0.78);

      (entry.ringTube.material as THREE.MeshBasicMaterial).opacity = 0.24 + bulb * 0.5;

      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (bulb > 0.02 && !this.isBrightWorld) {
        entry.wallWash.visible = true;
        entry.wallWash.position.set(bmp.x, -bmp.y, BACKWALL_Z + 0.9);
        const ws = bmp.radius * 8.2 * (0.84 + bulb * 0.18);
        entry.wallWash.scale.set(ws, ws, 1);
        washMat.opacity = bulb * 0.14;

        this.activeLampCandidates.push({
          x: bmp.x,
          y: -bmp.y,
          color: hw.collarHex,
          power: bulb * 1.4,
          radius: 210,
        });
      } else {
        entry.wallWash.visible = false;
      }
    }

    for (const [id, entry] of this.bumperMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.wallWash);
        this.disposeGroupSafely(entry.group);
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
        const geo = buildFacetedPrismGeometry(spl.radius);
        const crystal = new THREE.Mesh(
          geo,
          new THREE.MeshPhysicalMaterial({
            color: hw.prismHex,
            map: lensMaps.map,
            roughnessMap: lensMaps.roughnessMap,
            normalMap: lensMaps.normalMap,
            normalScale: new THREE.Vector2(0.22, 0.22),
            roughness: hwId === "frosted_crystal" ? 0.36 : 0.12,
            metalness: hwId === "obsidian_gold" ? 0.28 : 0.08,
            ior: 1.72,
            clearcoat: 1.0,
            clearcoatRoughness: 0.02,
            iridescence: hwId === "frosted_crystal" ? 0.85 : 0.55,
            iridescenceIOR: 1.44,
            emissive: new THREE.Color(hw.prismHex),
            emissiveIntensity: 0.04,
            transparent: hwId !== "obsidian_gold",
            opacity: hwId === "obsidian_gold" ? 0.98 : 0.9,
            envMap: this.envTexture,
            envMapIntensity: 1.75,
            fog: false,
          })
        );
        crystal.castShadow = true;

        // Precision brass gimbal pivot caps + curved gunmetal cradle yoke + wall standoff
        const capOffsetY = spl.radius * 0.98;
        const topPivotCap = new THREE.Mesh(this.sharedCollarGeo, this.collarBrassMat);
        topPivotCap.scale.set(2.8, 3.0, 2.8);
        topPivotCap.position.set(0, capOffsetY, 0);
        const botPivotCap = new THREE.Mesh(this.sharedCollarGeo, this.collarBrassMat);
        botPivotCap.scale.set(2.8, 3.0, 2.8);
        botPivotCap.position.set(0, -capOffsetY, 0);

        const yokeArc = new THREE.Mesh(
          new THREE.TorusGeometry(spl.radius * 1.18, 1.35, 10, 28, Math.PI),
          this.boomDarkMat
        );
        yokeArc.rotation.y = Math.PI * 0.5;
        yokeArc.rotation.z = Math.PI * 0.5;
        yokeArc.position.z = -1.8;
        yokeArc.castShadow = true;

        const zWallLocal = BACKWALL_Z - 2;
        const stemLen = Math.max(8, -spl.radius * 1.18 - zWallLocal);
        const stem = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
        stem.rotation.x = Math.PI * 0.5;
        stem.scale.set(1.85, stemLen, 1.85);
        stem.position.set(0, 0, zWallLocal + stemLen * 0.5);
        stem.castShadow = true;

        const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
        flange.rotation.x = Math.PI * 0.5;
        flange.scale.set(4.6, 3.0, 4.6);
        flange.position.set(0, 0, zWallLocal + 0.1);
        flange.castShadow = true;

        const wallWash = this.makeWallWashMesh(hw.prismLitHex);
        this.scene.add(wallWash);

        group.add(flange, stem, yokeArc, topPivotCap, botPivotCap, crystal);
        this.scene.add(group);
        entry = { group, crystal, wallWash, hardwareStyle: hwId };
        this.splitterMeshes.set(spl.id, entry);
      }

      if (entry.hardwareStyle !== hwId) {
        const cMat = entry.crystal.material as THREE.MeshPhysicalMaterial;
        cMat.map = lensMaps.map;
        cMat.roughnessMap = lensMaps.roughnessMap;
        cMat.normalMap = lensMaps.normalMap;
        cMat.roughness = hwId === "frosted_crystal" ? 0.36 : 0.12;
        cMat.metalness = hwId === "obsidian_gold" ? 0.28 : 0.08;
        cMat.iridescence = hwId === "frosted_crystal" ? 0.85 : 0.55;
        cMat.emissive.setHex(hw.prismHex);
        cMat.transparent = hwId !== "obsidian_gold";
        cMat.opacity = hwId === "obsidian_gold" ? 0.98 : 0.9;
        cMat.needsUpdate = true;
        (entry.wallWash.material as THREE.MeshBasicMaterial).color.setHex(hw.prismLitHex);
        entry.hardwareStyle = hwId;
      }

      const pulse = spl.pulse ?? 0;
      const bulb = pulse > 0 ? Math.pow(pulse, 0.72) : 0;
      const p = 1 + pulse * 0.1;
      entry.group.position.set(spl.x, -spl.y, 2);
      entry.crystal.scale.set(p, p, p);
      entry.crystal.rotation.y += dt * 0.65;

      const cMat = entry.crystal.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(hw.prismHex);
      this.tmpColorB.setHex(hw.prismLitHex);
      cMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.75);
      cMat.emissiveIntensity = 0.04 + bulb * (this.isBrightWorld ? 0.42 : 0.72);

      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (bulb > 0.02 && !this.isBrightWorld) {
        entry.wallWash.visible = true;
        entry.wallWash.position.set(spl.x, -spl.y, BACKWALL_Z + 0.9);
        const ws = spl.radius * 8.0 * (0.85 + bulb * 0.18);
        entry.wallWash.scale.set(ws, ws * 0.85, 1);
        washMat.opacity = bulb * 0.14;

        this.activeLampCandidates.push({
          x: spl.x,
          y: -spl.y,
          color: hw.prismLitHex,
          power: bulb * 1.35,
          radius: 210,
        });
      } else {
        entry.wallWash.visible = false;
      }
    }

    for (const [id, entry] of this.splitterMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.wallWash);
        this.disposeGroupSafely(entry.group);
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
      if (this.isChannelHidden(em.trackChannel)) {
        if (entry) entry.group.visible = false;
        continue;
      }
      if (entry) entry.group.visible = true;
      if (!entry) {
        const group = new THREE.Group();
        // Lathe-turned clockwork brass aperture chute with recessed bore
        const bezel = new THREE.Mesh(
          buildEmitterNozzleGeometry(15.2),
          this.brassMat
        );
        bezel.castShadow = true;
        bezel.receiveShadow = true;

        // Matte dark recessed bore chamber inside aperture nozzle
        const face = new THREE.Mesh(
          new THREE.CylinderGeometry(10.2, 10.2, 5.2, 32),
          new THREE.MeshPhysicalMaterial({
            color: hw.emitterFaceHex,
            roughness: 0.68,
            metalness: 0.25,
            clearcoat: 0.18,
            envMap: this.envTexture,
            envMapIntensity: 0.75,
            fog: false,
          })
        );
        face.rotation.x = Math.PI * 0.5;
        face.position.z = -0.8;

        // 4 machined brass indexing lugs on the aperture flange face
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
          const stud = new THREE.Mesh(this.sharedRivetGeo, this.boomDarkMat);
          stud.scale.set(1.05, 1.05, 0.7);
          stud.position.set(Math.cos(ang) * 14.0, Math.sin(ang) * 14.0, 5.3);
          group.add(stud);
        }

        // Precision brushed brass rotating escapement index arc
        const spinRing = new THREE.Mesh(
          new THREE.TorusGeometry(18.6, 0.9, 12, 48, Math.PI * 1.35),
          new THREE.MeshPhysicalMaterial({
            color: hw.collarHex,
            roughness: 0.28,
            metalness: 0.92,
            transparent: true,
            opacity: 0.76,
            envMap: this.envTexture,
            envMapIntensity: 1.4,
            fog: false,
          })
        );
        spinRing.position.z = 3.2;

        // Optical inner jewel sensor recessed inside the dark nozzle bore
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(3.8, 22, 16),
          new THREE.MeshPhysicalMaterial({
            color: hw.domeLitHex,
            roughness: 0.14,
            clearcoat: 1.0,
            emissive: new THREE.Color(hw.collarHex),
            emissiveIntensity: 0.24,
            envMap: this.envTexture,
            envMapIntensity: 1.45,
            fog: false,
          })
        );
        core.position.z = 2.4;

        // Stepped CNC wall escutcheon + brass collar + substantial gunmetal stem anchoring back to BACKWALL_Z
        const initLaneZ = this.getLaneZOffset(em.trackChannel, em.zPlane);
        const localWallZ = BACKWALL_Z - (2 + initLaneZ);
        const stemZStart = localWallZ - 4;
        const stemLen = Math.max(8, Math.abs(stemZStart));
        const stem = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
        stem.rotation.x = Math.PI * 0.5;
        stem.scale.set(2.8, stemLen, 2.8);
        stem.position.set(0, 0, stemZStart * 0.5);
        stem.castShadow = true;

        const wallCollar = new THREE.Mesh(this.sharedCollarGeo, this.collarBrassMat);
        wallCollar.rotation.x = Math.PI * 0.5;
        wallCollar.scale.set(3.4, 3.6, 3.4);
        wallCollar.position.set(0, 0, localWallZ + 1.4);

        const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
        flange.rotation.x = Math.PI * 0.5;
        flange.scale.set(6.4, 3.6, 6.4);
        flange.position.set(0, 0, localWallZ - 1.9);
        flange.castShadow = true;

        group.add(flange, wallCollar, stem, bezel, face, spinRing, core);
        this.scene.add(group);
        entry = { group, bezel, face, spinRing, core, hardwareStyle: hwId };
        this.emitterMeshes.set(em.id, entry);
      }

      if (entry.hardwareStyle !== hwId) {
        (entry.face.material as THREE.MeshPhysicalMaterial).color.setHex(hw.emitterFaceHex);
        (entry.spinRing.material as THREE.MeshPhysicalMaterial).color.setHex(hw.collarHex);
        const coreMat = entry.core.material as THREE.MeshPhysicalMaterial;
        coreMat.color.setHex(hw.domeLitHex);
        coreMat.emissive.setHex(hw.collarHex);
        entry.hardwareStyle = hwId;
      }

      const pulse = em.pulse ?? 0;
      const p = 1 + pulse * 0.08;
      const laneZ = this.getLaneZOffset(em.trackChannel, em.zPlane);
      entry.group.position.set(em.x, -em.y, 2 + laneZ);
      entry.group.scale.set(p, p, 1);
      entry.spinRing.rotation.z -= dt * (0.95 + pulse * 3.8);
      (entry.core.material as THREE.MeshPhysicalMaterial).emissiveIntensity =
        0.2 + pulse * 0.9;
    }

    for (const [id, entry] of this.emitterMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.disposeGroupSafely(entry.group);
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
          new THREE.TorusGeometry(r.radius, 3.0, 18, 52),
          new THREE.MeshPhysicalMaterial({
            color: hw.collarHex,
            roughness: 0.24,
            metalness: 0.92,
            clearcoat: 0.25,
            emissive: new THREE.Color(hw.collarHex),
            emissiveIntensity: 0.04,
            envMap: this.envTexture,
            envMapIntensity: 1.5,
            fog: false,
          })
        );
        torus.castShadow = true;

        // Inner dark anodized machined bezel ring + 4 cardinal tuning lugs + top wall anchor stem
        const innerRing = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(8, r.radius - 2.6), 1.0, 12, 48),
          this.boomDarkMat
        );
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          const lug = new THREE.Mesh(this.sharedCollarGeo, this.boomDarkMat);
          lug.scale.set(2.4, 2.8, 2.4);
          lug.rotation.z = ang + Math.PI * 0.5;
          lug.position.set(Math.cos(ang) * r.radius, Math.sin(ang) * r.radius, 0);
          group.add(lug);
        }
        const stemLen = Math.max(8, Math.abs(BACKWALL_Z));
        const stem = new THREE.Mesh(this.sharedBridgeGeo, this.boomDarkMat);
        stem.rotation.x = Math.PI * 0.5;
        stem.scale.set(1.65, stemLen, 1.65);
        stem.position.set(0, r.radius, BACKWALL_Z * 0.5);
        const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
        flange.rotation.x = Math.PI * 0.5;
        flange.scale.set(4.2, 2.6, 4.2);
        flange.position.set(0, r.radius, BACKWALL_Z + 0.1);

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
        group.add(flange, stem, torus, innerRing, core);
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
        this.disposeGroupSafely(entry.group);
        (entry.wallWash.material as THREE.Material).dispose();
        this.ringMeshes.delete(id);
      }
    }
  }

  private configureMarbleSubparts(entry: MarbleMeshEntry, style: BallStyleId): void {
    const isGlassSwirl = style === "glass_swirl";
    const isChrome = style === "obsidian_chrome";
    const isMurano = style === "murano_orb";
    const isKintsugi = style === "kintsugi_pearl";
    const isGold = style === "brushed_gold";
    const isJade = style === "jade_marble";
    const isOpal = style === "celestial_opal";

    entry.sphere.material = isGlassSwirl ? this.glassSwirlMarbleMat : this.marbleMat;
    entry.seamRing.visible = isChrome || isKintsugi || isGold;
    entry.coreMedallion.visible = isChrome;
    entry.coreBezel.visible = isChrome;
    entry.coreBezelBack.visible = isChrome;
    for (const dot of entry.inlayDots) dot.visible = isChrome;
    // Solid optical-gloss sphere renders internal caustic belly cleanly via applyGlossyMarbleShader
    entry.innerPearl.visible = false;
    entry.haloRing.visible = isOpal;
    entry.sphere.renderOrder = 2;

    // Never draw an opaque billboard sprite over the front of the glossy 3D sphere
    entry.innerGlowSprite.visible = false;

    const rimMat = entry.rimSprite.material as THREE.SpriteMaterial;
    const auraHex = isGlassSwirl
      ? 0x76b8ff
      : isMurano
        ? this.isBrightWorld ? 0xffa824 : 0xffcb48
        : isKintsugi
          ? 0x5688ff
          : isGold
            ? 0xffc838
            : isJade
              ? 0x1ce89c
              : isOpal
                ? 0xb682ff
                : 0xa6ccff;

    rimMat.color.setHex(auraHex);
    entry.ballStyle = style;
  }

  /**
   * Multi-craft Mirror-Gloss Percussion Orb & Sculptural Motion Trails —
   * supports all 6 BallStyleIds and all 7 TrailStyleIds seamlessly in real time.
   */
  private syncMarbles(marbles: Marble[], alpha: number, dt: number): void {
    const ballStyle = this.activeStyle.ballStyle;
    const trailStyle = this.activeStyle.trailStyle;

    // Style-matched luminous orb reflection hue for glossy musical bars
    const orbReflHex =
      ballStyle === "jade_marble"
        ? 0x2cffae
        : ballStyle === "celestial_opal"
          ? 0xc89eff
          : ballStyle === "kintsugi_pearl"
            ? 0x70a2ff
            : ballStyle === "brushed_gold"
              ? 0xffcf40
              : ballStyle === "obsidian_chrome"
                ? 0xc4e0ff
                : 0xffc83c; // murano_orb rich solar-amber crystal orb

    // Style-matched comet ribbon palette [tailRGB, midRGB, coreRGB]
    let silkTail: [number, number, number] = [1.0, 0.42, 0.08];
    let silkHead: [number, number, number] = [1.0, 0.84, 0.24];
    let silkCore: [number, number, number] = [1.0, 0.98, 0.82];
    if (ballStyle === "jade_marble") {
      silkTail = [0.02, 0.68, 0.44];
      silkHead = [0.22, 0.98, 0.72];
      silkCore = [0.86, 1.0, 0.95];
    } else if (ballStyle === "celestial_opal") {
      silkTail = [0.46, 0.24, 0.94];
      silkHead = [0.92, 0.48, 1.0];
      silkCore = [0.99, 0.94, 1.0];
    } else if (ballStyle === "kintsugi_pearl") {
      silkTail = [0.14, 0.34, 0.88];
      silkHead = [1.0, 0.78, 0.28];
      silkCore = [1.0, 0.96, 0.82];
    } else if (ballStyle === "brushed_gold") {
      silkTail = [0.88, 0.46, 0.06];
      silkHead = [1.0, 0.82, 0.22];
      silkCore = [1.0, 0.97, 0.78];
    } else if (ballStyle === "obsidian_chrome") {
      silkTail = [0.26, 0.56, 0.96];
      silkHead = [0.76, 0.9, 1.0];
      silkCore = [1.0, 0.96, 0.88];
    }

    let reflCount = 0;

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

        const innerPearl = new THREE.Mesh(
          this.sharedMarbleInnerPearlGeo,
          new THREE.MeshPhysicalMaterial({
            color: 0xfff8dc,
            emissive: new THREE.Color(0xffb830),
            emissiveIntensity: 1.4,
            roughness: 0.08,
            metalness: 0.05,
            clearcoat: 1.0,
            fog: false,
          })
        );
        innerPearl.visible = false;

        // Smooth luminous golden floating orbital halo for Moonstone Opal
        const haloRing = new THREE.Mesh(this.sharedMarbleHaloGeo, this.marbleHaloMat);
        haloRing.rotation.x = 1.08;
        haloRing.visible = false;

        bodySpin.add(sphere, seamRing, coreMedallion, coreBezel, coreBezelBack, innerPearl);

        // Disabled front sprite (kept on entry for clean disposal)
        const innerGlowSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.softDot,
            color: 0xffe89c,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
            fog: false,
          })
        );
        innerGlowSprite.visible = false;

        // Subtle back-only aura glow strictly BEHIND the glossy 3D sphere so specular highlights stay razor crisp
        const rimSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.softDot,
            color: 0xffc848,
            transparent: true,
            opacity: 0.28,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          })
        );
        rimSprite.position.set(0, 0, -5.2);
        rimSprite.scale.set(25, 25, 1);
        rimSprite.renderOrder = -2;

        // Multi-layer RGBA ribbon trail buffer: up to 51 segs * 3 simultaneous ribbons * 6 verts = 918 verts
        const maxVerts = 51 * 3 * 6;
        const posArr = new Float32Array(maxVerts * 3);
        const colArr = new Float32Array(maxVerts * 4);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
        trailGeo.setAttribute("color", new THREE.BufferAttribute(colArr, 4));
        const trailMesh = new THREE.Mesh(
          trailGeo,
          new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.86,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending,
            depthWrite: false,
            fog: false,
          })
        );
        trailMesh.renderOrder = -1;
        trailMesh.frustumCulled = false;
        this.scene.add(trailMesh);

        // Shimmering RGBA star-mote trail particles (used standalone in stardust_mist & paired with comet/helix/gold ribbons)
        const maxDots = 48;
        const dotGeo = new THREE.BufferGeometry();
        dotGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(maxDots * 3), 3));
        dotGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(maxDots * 4), 4));
        const trailDots = new THREE.Points(
          dotGeo,
          new THREE.PointsMaterial({
            map: this.impactStarTex,
            vertexColors: true,
            size: 13.5,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0.92,
            blending: THREE.NormalBlending,
            depthWrite: false,
            fog: false,
          })
        );
        trailDots.renderOrder = 0;
        trailDots.frustumCulled = false;
        trailDots.visible = false;
        this.scene.add(trailDots);

        const contrastRim = new THREE.Mesh(this.sharedMarbleGeo, this.marbleContrastRimMat);
        contrastRim.visible = false;
        contrastRim.renderOrder = -1;

        group.add(rimSprite, bodySpin, innerGlowSprite, contrastRim, haloRing);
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
          innerGlowSprite,
          haloRing,
          contrastRim,
          rimSprite,
          trailMesh,
          trailDots,
          ballStyle,
          prevVx: m.vx,
          prevVy: m.vy,
          dustCarry: 0,
        };
        this.configureMarbleSubparts(entry, ballStyle);
        this.marbleMeshes.set(m.id, entry);
      }

      if (entry.ballStyle !== ballStyle) {
        this.configureMarbleSubparts(entry, ballStyle);
      }

      if (this.isChannelHidden(m.trackChannel)) {
        entry.group.visible = false;
        entry.trailMesh.visible = false;
        entry.trailDots.visible = false;
        continue;
      }
      entry.group.visible = true;

      const chLower = (m.trackChannel ?? "").toLowerCase();
      const isVocalMarble = chLower.includes("vocal");

      // Coral-ember hero marble for Vocal/Lyric; dual-color glass swirls for backing lanes
      if (isVocalMarble) {
        const targetVocalMat =
          ballStyle === "glass_swirl" ? this.glassSwirlCoralMat : this.vocalCoralMarbleMat;
        if (entry.sphere.material !== targetVocalMat) {
          entry.sphere.material = targetVocalMat;
        }
      } else if (ballStyle === "glass_swirl") {
        const useClassicNeonSwirl = this.activeStyle.barStyle === "studio_obsidian";
        if (useClassicNeonSwirl) {
          if (entry.sphere.material !== this.glassSwirlMarbleMat) {
            entry.sphere.material = this.glassSwirlMarbleMat;
          }
        } else {
          const isSecondLane =
            chLower === "bass" ||
            chLower === "harmony" ||
            chLower === "chords" ||
            chLower === "perc" ||
            (!chLower && m.id % 2 === 1);
          const targetSwirlMat = isSecondLane
            ? this.glassSwirlCobaltMat
            : this.glassSwirlEmeraldMat;
          if (entry.sphere.material !== targetSwirlMat) {
            entry.sphere.material = targetSwirlMat;
          }
        }
      } else if (entry.sphere.material !== this.marbleMat) {
        entry.sphere.material = this.marbleMat;
      }

      const ix = m.prevX + (m.x - m.prevX) * alpha;
      const iy = m.prevY + (m.y - m.prevY) * alpha;
      const laneZ = this.getLaneZOffset(m.trackChannel, m.zPlane);
      entry.group.position.set(ix, -iy, 2.5 + laneZ);
      entry.trailMesh.position.z = laneZ;
      entry.trailDots.position.z = laneZ;

      const sScale = m.radius / 8;
      const pulse = Math.max(0, Math.min(1, m.squash ?? 0));
      const breathe = 0.5 + 0.5 * Math.sin(this.clock * 4.2 + m.id * 1.7);

      // Feed live orb position & radiant glow into every glossy bar's reflection shader (zero allocations)
      if (reflCount < MAX_REFLECTED_MARBLES) {
        this.marbleReflectUniforms.uMarblePos.value[reflCount].set(ix, -iy, 2.5 + laneZ);
        const reflGain = (this.isBrightWorld ? 1.18 : 1.4) + breathe * 0.14 + pulse * 0.65;
        this.marbleReflectUniforms.uMarbleColor.value[reflCount]
          .setHex(isVocalMarble ? 0xff6842 : orbReflHex)
          .multiplyScalar(reflGain);
        this.marbleReflectUniforms.uMarbleRadius.value[reflCount] = m.radius * 1.12;
        reflCount++;

        // Gentle moving point light for up to 2 leading marbles so brass arms & bevels also catch orb light
        if (reflCount <= 2) {
          this.activeLampCandidates.push({
            x: ix,
            y: -iy,
            color: orbReflHex,
            power: (this.isBrightWorld ? 1.65 : 2.35) + pulse * 1.4,
            radius: 175,
          });
        }
      }

      const heroScaleMul = ballStyle === "glass_swirl" ? 1.32 : 1.16;
      entry.bodySpin.scale.setScalar(sScale * heroScaleMul);
      entry.bodySpin.rotation.z -= (m.vx * dt) / Math.max(4, m.radius);
      entry.bodySpin.rotation.x += (m.vy * dt * 0.22) / Math.max(4, m.radius);

      if (entry.haloRing.visible) {
        entry.haloRing.scale.setScalar(sScale * heroScaleMul);
        entry.haloRing.rotation.z += dt * 1.65;
        entry.haloRing.rotation.y = Math.sin(this.clock * 1.4 + m.id) * 0.35;
      }

      entry.contrastRim.visible = false;
      entry.innerGlowSprite.visible = false;

      const coreMat = entry.coreMedallion.material as THREE.MeshPhysicalMaterial;
      coreMat.emissiveIntensity = 1.05 + breathe * 0.18 + pulse * 0.85;

      // Subtle back-only luminous aura (disabled completely for pure physical glass_swirl marble)
      const rimMat = entry.rimSprite.material as THREE.SpriteMaterial;
      const targetAuraBlend = this.isBrightWorld ? THREE.NormalBlending : THREE.AdditiveBlending;
      if (rimMat.blending !== targetAuraBlend) {
        rimMat.blending = targetAuraBlend;
        this.configureMarbleSubparts(entry, ballStyle);
        rimMat.needsUpdate = true;
      }
      if (ballStyle === "glass_swirl") {
        entry.rimSprite.visible = false;
      } else {
        entry.rimSprite.visible = true;
        entry.rimSprite.position.set(0, 0, -5.2);
        entry.rimSprite.scale.setScalar(
          sScale * ((this.isBrightWorld ? 24.5 : 27.5) + breathe * 1.6 + pulse * 5.0)
        );
        rimMat.opacity = this.isBrightWorld
          ? 0.24 + pulse * 0.12
          : 0.32 + pulse * 0.16;
      }

      // Pure Physical mode: hide cartoon ribbons, dots & particle dust completely
      if (trailStyle === "none") {
        entry.trailMesh.visible = false;
        entry.trailDots.visible = false;
        entry.prevVx = m.vx;
        entry.prevVy = m.vy;
        continue;
      }

      // Build spline-smoothed trajectory points (Chaikin subdivision, zero GC allocations)
      const pts = m.trail;
      const isLiteTrail = this.activeQuality === "low";
      const maxRaw = isLiteTrail ? 15 : 27;
      const rawCount = Math.min(maxRaw, pts.length + 1);
      if (rawCount >= 2) {
        const startIdx = Math.max(0, pts.length - (maxRaw - 1));
        for (let i = 0; i < rawCount; i++) {
          if (i === rawCount - 1) {
            this.trailRawX[i] = ix;
            this.trailRawY[i] = -iy;
          } else {
            const p = pts[startIdx + i];
            this.trailRawX[i] = p.x;
            this.trailRawY[i] = -p.y;
          }
        }

        let sampleCount = 0;
        if (rawCount <= 3) {
          for (let i = 0; i < rawCount; i++) {
            this.trailSmoothX[i] = this.trailRawX[i];
            this.trailSmoothY[i] = this.trailRawY[i];
          }
          sampleCount = rawCount;
        } else {
          // 1-pass Chaikin corner-cutting smooth curve capped cleanly at 52 points
          this.trailSmoothX[sampleCount] = this.trailRawX[0];
          this.trailSmoothY[sampleCount] = this.trailRawY[0];
          sampleCount++;
          for (let i = 0; i < rawCount - 1 && sampleCount < 50; i++) {
            const x0 = this.trailRawX[i];
            const y0 = this.trailRawY[i];
            const x1 = this.trailRawX[i + 1];
            const y1 = this.trailRawY[i + 1];
            this.trailSmoothX[sampleCount] = x0 * 0.75 + x1 * 0.25;
            this.trailSmoothY[sampleCount] = y0 * 0.75 + y1 * 0.25;
            sampleCount++;
            if (sampleCount < 51) {
              this.trailSmoothX[sampleCount] = x0 * 0.25 + x1 * 0.75;
              this.trailSmoothY[sampleCount] = y0 * 0.25 + y1 * 0.75;
              sampleCount++;
            }
          }
          this.trailSmoothX[sampleCount] = this.trailRawX[rawCount - 1];
          this.trailSmoothY[sampleCount] = this.trailRawY[rawCount - 1];
          sampleCount++;
        }

        const segCount = sampleCount - 1;
        const speedNorm = Math.min(1.35, Math.max(0.65, Math.hypot(m.vx, m.vy) / 520));
        const tMat = entry.trailMesh.material as THREE.MeshBasicMaterial;
        const dMat = entry.trailDots.material as THREE.PointsMaterial;
        const targetBlend = this.isBrightWorld ? THREE.NormalBlending : THREE.AdditiveBlending;
        if (tMat.blending !== targetBlend) {
          tMat.blending = targetBlend;
          tMat.needsUpdate = true;
        }
        if (dMat.blending !== targetBlend) {
          dMat.blending = targetBlend;
          dMat.needsUpdate = true;
        }

        const posAttr = entry.trailMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
        const colAttr = entry.trailMesh.geometry.getAttribute("color") as THREE.BufferAttribute;
        const dPos = entry.trailDots.geometry.getAttribute("position") as THREE.BufferAttribute;
        const dCol = entry.trailDots.geometry.getAttribute("color") as THREE.BufferAttribute;

        let vIdx = 0;
        let dotCount = 0;
        const clk = this.clock;
        const brightBoost = this.isBrightWorld ? 0.92 : 1.0;

        // Smooth HSV-like rainbow helper (pure vivid spectral colors, zero allocations)
        const evalAuroraRgb = (tHue: number, out: [number, number, number]): void => {
          const h = (((tHue % 1) + 1) % 1) * 6;
          const x = 1 - Math.abs((h % 2) - 1);
          let r = 0, g = 0, b = 0;
          if (h < 1) { r = 1; g = x; b = 0.08; }
          else if (h < 2) { r = x; g = 1; b = 0.24; }
          else if (h < 3) { r = 0.06; g = 0.94; b = 0.55 + x * 0.45; }
          else if (h < 4) { r = 0.14; g = x * 0.92; b = 1; }
          else if (h < 5) { r = 0.52 + x * 0.48; g = 0.18; b = 1; }
          else { r = 1; g = 0.18; b = 0.45 + x * 0.55; }
          out[0] = r;
          out[1] = g;
          out[2] = b;
        };
        const tmpRgb0: [number, number, number] = [1, 1, 1];
        const tmpRgb1: [number, number, number] = [1, 1, 1];

        const pushCustomRibbon = (
          widthFn: (f: number) => number,
          offsetFn: (f: number) => number,
          zFn: (f: number) => number,
          colorFn: (f: number, out: [number, number, number]) => void,
          alphaFn: (f: number) => number
        ) => {
          let prevNx = 0;
          let prevNy = 1;
          for (let i = 0; i < segCount; i++) {
            const x0 = this.trailSmoothX[i];
            const y0 = this.trailSmoothY[i];
            const x1 = this.trailSmoothX[i + 1];
            const y1 = this.trailSmoothY[i + 1];
            const ddx = x1 - x0;
            const ddy = y1 - y0;
            const dlen = Math.hypot(ddx, ddy);
            const nx = dlen > 0.01 ? -ddy / dlen : prevNx;
            const ny = dlen > 0.01 ? ddx / dlen : prevNy;
            prevNx = nx;
            prevNy = ny;

            const f0 = i / segCount;
            const f1 = (i + 1) / segCount;
            const w0 = widthFn(f0);
            const w1 = widthFn(f1);
            const off0 = offsetFn(f0);
            const off1 = offsetFn(f1);
            const z0 = zFn(f0);
            const z1 = zFn(f1);
            const a0 = Math.max(0, Math.min(1, alphaFn(f0)));
            const a1 = Math.max(0, Math.min(1, alphaFn(f1)));

            colorFn(f0, tmpRgb0);
            colorFn(f1, tmpRgb1);

            const ox0 = x0 + nx * off0;
            const oy0 = y0 + ny * off0;
            const ox1 = x1 + nx * off1;
            const oy1 = y1 + ny * off1;

            const ax = ox0 + nx * w0;
            const ay = oy0 + ny * w0;
            const bx = ox0 - nx * w0;
            const by = oy0 - ny * w0;
            const cx = ox1 + nx * w1;
            const cy = oy1 + ny * w1;
            const dx2 = ox1 - nx * w1;
            const dy2 = oy1 - ny * w1;

            posAttr.setXYZ(vIdx, ax, ay, z0);
            colAttr.setXYZW(vIdx, tmpRgb0[0], tmpRgb0[1], tmpRgb0[2], a0);
            vIdx++;
            posAttr.setXYZ(vIdx, bx, by, z0);
            colAttr.setXYZW(vIdx, tmpRgb0[0], tmpRgb0[1], tmpRgb0[2], a0);
            vIdx++;
            posAttr.setXYZ(vIdx, cx, cy, z1);
            colAttr.setXYZW(vIdx, tmpRgb1[0], tmpRgb1[1], tmpRgb1[2], a1);
            vIdx++;

            posAttr.setXYZ(vIdx, bx, by, z0);
            colAttr.setXYZW(vIdx, tmpRgb0[0], tmpRgb0[1], tmpRgb0[2], a0);
            vIdx++;
            posAttr.setXYZ(vIdx, dx2, dy2, z1);
            colAttr.setXYZW(vIdx, tmpRgb1[0], tmpRgb1[1], tmpRgb1[2], a1);
            vIdx++;
            posAttr.setXYZ(vIdx, cx, cy, z1);
            colAttr.setXYZW(vIdx, tmpRgb1[0], tmpRgb1[1], tmpRgb1[2], a1);
            vIdx++;
          }
        };

        const tdR = this.themeDustPrimary.r;
        const tdG = this.themeDustPrimary.g;
        const tdB = this.themeDustPrimary.b;
        const tcR = this.themeDustCore.r;
        const tcG = this.themeDustCore.g;
        const tcB = this.themeDustCore.b;

        const addTrailSparkles = (
          count: number,
          spread: number,
          colorPicker: (f: number, idx: number, out: [number, number, number]) => void,
          alphaGain: number,
          themeTint = 0.56
        ) => {
          const scaledCount = isLiteTrail ? Math.max(4, Math.round(count * 0.44)) : count;
          const usable = Math.min(48 - dotCount, scaledCount);
          const invTint = 1 - themeTint;
          for (let k = 0; k < usable; k++) {
            const frac = (k + 0.5) / Math.max(1, usable);
            const f = 0.08 + frac * 0.88;
            const idxF = f * (sampleCount - 1);
            const i0 = Math.min(sampleCount - 2, Math.floor(idxF));
            const t = idxF - i0;
            const px = this.trailSmoothX[i0] + (this.trailSmoothX[i0 + 1] - this.trailSmoothX[i0]) * t;
            const py = this.trailSmoothY[i0] + (this.trailSmoothY[i0 + 1] - this.trailSmoothY[i0]) * t;
            const dx = this.trailSmoothX[i0 + 1] - this.trailSmoothX[i0];
            const dy = this.trailSmoothY[i0 + 1] - this.trailSmoothY[i0];
            const dl = Math.max(0.01, Math.hypot(dx, dy));
            const nx = -dy / dl;
            const ny = dx / dl;

            const drift = Math.sin(k * 3.17 + m.id * 2.3 + clk * 2.6) * spread * (1.12 - f * 0.65);
            const twinkle = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(clk * 7.8 + k * 2.41 + m.id), 2.0);
            colorPicker(f, k, tmpRgb0);
            const useCore = k % 3 === 0 ? 0.42 : 0.14;
            const tr = tdR * (1 - useCore) + tcR * useCore;
            const tg = tdG * (1 - useCore) + tcG * useCore;
            const tb = tdB * (1 - useCore) + tcB * useCore;
            const rr = Math.min(1, tmpRgb0[0] * invTint + tr * themeTint);
            const gg = Math.min(1, tmpRgb0[1] * invTint + tg * themeTint);
            const bb = Math.min(1, tmpRgb0[2] * invTint + tb * themeTint);
            const a = Math.min(1, Math.pow(f, 0.92) * twinkle * alphaGain);
            dPos.setXYZ(dotCount, px + nx * drift, py + ny * drift, 1.85);
            dCol.setXYZW(dotCount, rr, gg, bb, a);
            dotCount++;
          }
        };

        if (trailStyle === "aurora_comet") {
          // 1. Wide flowing rainbow aurora veil
          pushCustomRibbon(
            (f) => (0.35 + Math.pow(f, 1.3) * 7.2) * sScale,
            (f) => Math.sin(f * 10.5 - clk * 6.2 + m.id) * 2.2 * (1.0 - f * 0.72),
            () => 1.25,
            (f, out) => evalAuroraRgb(0.54 + f * 0.52 - clk * 0.28 + m.id * 0.13, out),
            (f) => Math.pow(f, 1.45) * 0.76 * brightBoost
          );
          // 2. Crisp luminous inner prism ribbon
          pushCustomRibbon(
            (f) => (0.15 + Math.pow(f, 1.55) * 2.65) * sScale,
            (f) => Math.sin(f * 10.5 - clk * 6.2 + m.id) * 0.7 * (1.0 - f * 0.72),
            () => 1.5,
            (f, out) => {
              evalAuroraRgb(0.54 + f * 0.52 - clk * 0.28 + m.id * 0.13, out);
              out[0] = out[0] * 0.42 + 0.58;
              out[1] = out[1] * 0.42 + 0.58;
              out[2] = out[2] * 0.42 + 0.58;
            },
            (f) => Math.pow(f, 1.75) * 0.92
          );
          // 3. Prismatic star flecks harmonized with theme dust
          addTrailSparkles(
            24,
            9.5 * sScale,
            (f, _k, out) => {
              evalAuroraRgb(0.54 + f * 0.52 - clk * 0.28 + m.id * 0.13, out);
              out[0] = Math.min(1, out[0] * 0.75 + 0.25);
              out[1] = Math.min(1, out[1] * 0.75 + 0.25);
              out[2] = Math.min(1, out[2] * 0.75 + 0.25);
            },
            0.96,
            0.46
          );
          tMat.opacity = this.isBrightWorld ? 0.84 : 0.92;
          dMat.size = 13.5 * sScale;
          dMat.opacity = 0.92;
        } else if (trailStyle === "helix_ribbon") {
          // Twin intertwining 3D DNA light ribbons + crisp crystal spine
          pushCustomRibbon(
            (f) => (0.35 + Math.pow(f, 1.15) * 2.5) * sScale,
            (f) => Math.sin(f * 15.5 - clk * 9.0 + m.id) * (3.2 + (1 - f) * 4.4) * sScale,
            (f) => 1.45 + Math.cos(f * 15.5 - clk * 9.0 + m.id) * 1.1,
            (f, out) => {
              out[0] = 0.06 + f * 0.24;
              out[1] = 0.84 + f * 0.16;
              out[2] = 0.72 + f * 0.24;
            },
            (f) => Math.pow(f, 1.25) * 0.88 * brightBoost
          );
          pushCustomRibbon(
            (f) => (0.35 + Math.pow(f, 1.15) * 2.5) * sScale,
            (f) => -Math.sin(f * 15.5 - clk * 9.0 + m.id) * (3.2 + (1 - f) * 4.4) * sScale,
            (f) => 1.45 - Math.cos(f * 15.5 - clk * 9.0 + m.id) * 1.1,
            (f, out) => {
              out[0] = 0.96;
              out[1] = 0.26 + f * 0.42;
              out[2] = 0.68 + f * 0.24;
            },
            (f) => Math.pow(f, 1.25) * 0.88 * brightBoost
          );
          pushCustomRibbon(
            (f) => (0.14 + Math.pow(f, 1.4) * 1.85) * sScale,
            () => 0,
            () => 1.45,
            (_f, out) => {
              out[0] = 1.0;
              out[1] = 0.95;
              out[2] = 0.78;
            },
            (f) => Math.pow(f, 1.55) * 0.78
          );
          addTrailSparkles(
            18,
            7.0 * sScale,
            (_f, k, out) => {
              if (k % 2 === 0) {
                out[0] = 0.35; out[1] = 1.0; out[2] = 0.88;
              } else {
                out[0] = 1.0; out[1] = 0.56; out[2] = 0.86;
              }
            },
            0.9,
            0.55
          );
          tMat.opacity = this.isBrightWorld ? 0.86 : 0.94;
          dMat.size = 12.2 * sScale;
          dMat.opacity = 0.9;
        } else if (trailStyle === "stardust_mist") {
          // Subtle luminous gossamer thread + dense 44-star constellation wake matched to theme
          pushCustomRibbon(
            (f) => (0.2 + Math.pow(f, 1.4) * 3.1) * sScale,
            () => 0,
            () => 1.2,
            (f, out) => {
              out[0] = (silkTail[0] + (silkHead[0] - silkTail[0]) * f) * 0.42 + tdR * 0.58;
              out[1] = (silkTail[1] + (silkHead[1] - silkTail[1]) * f) * 0.42 + tdG * 0.58;
              out[2] = (silkTail[2] + (silkHead[2] - silkTail[2]) * f) * 0.42 + tdB * 0.58;
            },
            (f) => Math.pow(f, 1.8) * 0.36
          );
          addTrailSparkles(
            44,
            12.8 * sScale,
            (_f, k, out) => {
              const band = k % 3;
              if (band === 0) {
                out[0] = tdR; out[1] = tdG; out[2] = tdB;
              } else if (band === 1) {
                out[0] = tcR; out[1] = tcG; out[2] = tcB;
              } else {
                out[0] = this.themeDustSecondary.r;
                out[1] = this.themeDustSecondary.g;
                out[2] = this.themeDustSecondary.b;
              }
            },
            1.0,
            0.78
          );
          tMat.opacity = 0.62;
          dMat.size = 16.0 * sScale;
          dMat.opacity = 0.96;
        } else if (trailStyle === "gold_calligraphy") {
          // Expressive speed-reactive molten-gold ink stroke + glowing core + theme-kissed ember flecks
          pushCustomRibbon(
            (f) => (0.4 + Math.sin(f * Math.PI * 0.92) * 6.8 * speedNorm) * sScale,
            () => 0,
            () => 1.25,
            (f, out) => {
              out[0] = 0.84 + f * 0.16;
              out[1] = 0.44 + f * 0.38;
              out[2] = 0.06 + f * 0.2;
            },
            (f) => Math.pow(f, 1.3) * 0.84 * brightBoost
          );
          pushCustomRibbon(
            (f) => (0.15 + Math.sin(f * Math.PI * 0.9) * 2.5 * speedNorm) * sScale,
            () => 0,
            () => 1.5,
            (f, out) => {
              out[0] = 1.0;
              out[1] = 0.86 + f * 0.12;
              out[2] = 0.42 + f * 0.44;
            },
            (f) => Math.pow(f, 1.6) * 0.92
          );
          addTrailSparkles(
            20,
            8.8 * sScale,
            (_f, _k, out) => {
              out[0] = 1.0; out[1] = 0.82; out[2] = 0.32;
            },
            0.92,
            0.52
          );
          tMat.opacity = this.isBrightWorld ? 0.86 : 0.92;
          dMat.size = 12.2 * sScale;
          dMat.opacity = 0.9;
        } else if (trailStyle === "prism_wake") {
          // Three vibrating parallel chromatic acoustic filaments + theme dust glints
          pushCustomRibbon(
            (f) => (0.25 + Math.pow(f, 1.2) * 1.95) * sScale,
            (f) => (4.2 + Math.sin(f * 18.0 - clk * 11.0 + m.id) * 1.35) * f * sScale,
            () => 1.35,
            (f, out) => {
              out[0] = 0.1 + f * 0.35;
              out[1] = 0.78 + f * 0.2;
              out[2] = 1.0;
            },
            (f) => Math.pow(f, 1.35) * 0.82 * brightBoost
          );
          pushCustomRibbon(
            (f) => (0.2 + Math.pow(f, 1.35) * 2.15) * sScale,
            (f) => Math.sin(f * 14.0 - clk * 9.5 + m.id) * 0.65 * sScale,
            () => 1.5,
            (_f, out) => {
              out[0] = 1.0;
              out[1] = 0.92;
              out[2] = 0.68;
            },
            (f) => Math.pow(f, 1.45) * 0.86
          );
          pushCustomRibbon(
            (f) => (0.25 + Math.pow(f, 1.2) * 1.95) * sScale,
            (f) => (-4.2 - Math.sin(f * 18.0 - clk * 11.0 + m.id) * 1.35) * f * sScale,
            () => 1.35,
            (f, out) => {
              out[0] = 0.68 + f * 0.28;
              out[1] = 0.28 + f * 0.38;
              out[2] = 1.0;
            },
            (f) => Math.pow(f, 1.35) * 0.82 * brightBoost
          );
          addTrailSparkles(
            16,
            8.5 * sScale,
            (_f, _k, out) => {
              out[0] = tdR; out[1] = tdG; out[2] = tdB;
            },
            0.84,
            0.85
          );
          tMat.opacity = this.isBrightWorld ? 0.84 : 0.9;
          dMat.size = 11.4 * sScale;
          dMat.opacity = 0.86;
        } else if (trailStyle === "minimal_pure") {
          // Ultra-sleek translucent crystalline glass filament + subtle theme-tinted micro-dust
          pushCustomRibbon(
            (f) => (0.14 + Math.pow(f, 1.45) * 2.1) * sScale,
            () => 0,
            () => 1.4,
            (f, out) => {
              const baseR = this.isBrightWorld ? 0.34 + f * 0.28 : 0.78 + f * 0.2;
              const baseG = this.isBrightWorld ? 0.42 + f * 0.28 : 0.84 + f * 0.14;
              const baseB = this.isBrightWorld ? 0.6 + f * 0.24 : 0.96;
              out[0] = baseR * 0.68 + tdR * 0.32;
              out[1] = baseG * 0.68 + tdG * 0.32;
              out[2] = baseB * 0.68 + tdB * 0.32;
            },
            (f) => Math.pow(f, 1.65) * (this.isBrightWorld ? 0.56 : 0.52)
          );
          addTrailSparkles(
            10,
            5.6 * sScale,
            (_f, _k, out) => {
              out[0] = tcR; out[1] = tcG; out[2] = tcB;
            },
            0.66,
            0.82
          );
          tMat.opacity = 0.72;
          dMat.size = 9.2 * sScale;
          dMat.opacity = 0.76;
        } else {
          // Default: silk_ribbon — Dual-layer Luminous Comet Silk matched to orb + theme-glowing dust sparkles
          pushCustomRibbon(
            (f) => (0.35 + Math.pow(f, 1.28) * 6.8 * (0.88 + speedNorm * 0.16)) * sScale,
            () => 0,
            () => 1.25,
            (f, out) => {
              const r0 = silkTail[0] + (silkHead[0] - silkTail[0]) * f;
              const g0 = silkTail[1] + (silkHead[1] - silkTail[1]) * f;
              const b0 = silkTail[2] + (silkHead[2] - silkTail[2]) * f;
              out[0] = r0 * 0.66 + tdR * 0.34;
              out[1] = g0 * 0.66 + tdG * 0.34;
              out[2] = b0 * 0.66 + tdB * 0.34;
            },
            (f) => Math.pow(f, 1.48) * 0.78 * brightBoost
          );
          pushCustomRibbon(
            (f) => (0.16 + Math.pow(f, 1.55) * 2.75) * sScale,
            () => 0,
            () => 1.52,
            (f, out) => {
              out[0] = silkHead[0] + (silkCore[0] - silkHead[0]) * f;
              out[1] = silkHead[1] + (silkCore[1] - silkHead[1]) * f;
              out[2] = silkHead[2] + (silkCore[2] - silkHead[2]) * f;
            },
            (f) => Math.pow(f, 1.72) * 0.92
          );
          addTrailSparkles(
            24,
            8.8 * sScale,
            (f, _k, out) => {
              out[0] = silkHead[0] * (1 - f * 0.35) + silkCore[0] * (f * 0.35);
              out[1] = silkHead[1] * (1 - f * 0.35) + silkCore[1] * (f * 0.35);
              out[2] = silkHead[2] * (1 - f * 0.35) + silkCore[2] * (f * 0.35);
            },
            0.94,
            0.72
          );
          tMat.opacity = this.isBrightWorld ? 0.84 : 0.92;
          dMat.size = 13.0 * sScale;
          dMat.opacity = 0.92;
        }

        // Emit physics-driven drifting glowing dust particles matching the active background theme
        const spd = Math.hypot(m.vx, m.vy);
        const dv = Math.hypot(m.vx - entry.prevVx, m.vy - entry.prevVy);
        if (spd > 18 && dt > 0) {
          const styleRate =
            trailStyle === "stardust_mist"
              ? 1.5
              : trailStyle === "minimal_pure"
                ? 0.55
                : trailStyle === "aurora_comet" || trailStyle === "silk_ribbon"
                  ? 1.18
                  : 1.0;
          const qualityScale = this.reducedMotion ? 0.38 : isLiteTrail ? 0.46 : 1.0;
          entry.dustCarry += dt * (20 + Math.min(54, spd * 0.095)) * styleRate * qualityScale;
          const emitCount = Math.min(4, Math.floor(entry.dustCarry));
          if (emitCount > 0) {
            entry.dustCarry -= emitCount;
            const invSpd = 1 / Math.max(1, spd);
            const dirX = m.vx * invSpd;
            const dirY = -m.vy * invSpd;
            for (let e = 0; e < emitCount; e++) {
              this.spawnTrailDustParticle(
                ix - dirX * m.radius * (0.55 + e * 0.16),
                -iy - dirY * m.radius * (0.55 + e * 0.16),
                dirX,
                dirY,
                spd,
                sScale,
                false
              );
            }
          }
          // Extra glowing dust burst on sharp bounce / bar strike
          if (dv > 175 || (pulse > 0.62 && dv > 55)) {
            const burstCount = this.reducedMotion ? 2 : isLiteTrail ? 3 : 6;
            const invSpd = 1 / Math.max(1, spd);
            const dirX = m.vx * invSpd;
            const dirY = -m.vy * invSpd;
            for (let b = 0; b < burstCount; b++) {
              this.spawnTrailDustParticle(
                ix - dirX * m.radius * 0.35,
                -iy - dirY * m.radius * 0.35,
                dirX,
                dirY,
                spd,
                sScale,
                true
              );
            }
          }
        }
        entry.prevVx = m.vx;
        entry.prevVy = m.vy;

        entry.trailMesh.visible = vIdx > 0;
        if (vIdx > 0) {
          entry.trailMesh.geometry.setDrawRange(0, vIdx);
          posAttr.needsUpdate = true;
          colAttr.needsUpdate = true;
        }

        entry.trailDots.visible = dotCount > 0;
        if (dotCount > 0) {
          entry.trailDots.geometry.setDrawRange(0, dotCount);
          dPos.needsUpdate = true;
          dCol.needsUpdate = true;
        }
      } else {
        entry.prevVx = m.vx;
        entry.prevVy = m.vy;
        entry.trailMesh.visible = false;
        entry.trailDots.visible = false;
      }
    }

    this.marbleReflectUniforms.uMarbleCount.value = reflCount;

    for (const [id, entry] of this.marbleMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.trailMesh);
        this.scene.remove(entry.trailDots);
        (entry.coreMedallion.material as THREE.Material).dispose();
        (entry.innerPearl.material as THREE.Material).dispose();
        (entry.innerGlowSprite.material as THREE.Material).dispose();
        (entry.rimSprite.material as THREE.Material).dispose();
        entry.trailMesh.geometry.dispose();
        (entry.trailMesh.material as THREE.Material).dispose();
        entry.trailDots.geometry.dispose();
        (entry.trailDots.material as THREE.Material).dispose();
        this.marbleMeshes.delete(id);
      }
    }
  }

  private initTrailDustSystem(): void {
    const N = this.MAX_TRAIL_DUST;
    this.trailDustGeo = new THREE.BufferGeometry();
    this.dustPosAttr = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
    this.dustColAttr = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
    this.dustAlphaAttr = new THREE.BufferAttribute(new Float32Array(N), 1);
    this.dustSizeAttr = new THREE.BufferAttribute(new Float32Array(N), 1);
    this.dustPhaseAttr = new THREE.BufferAttribute(new Float32Array(N), 1);

    this.dustPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustColAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustSizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.dustPhaseAttr.setUsage(THREE.DynamicDrawUsage);

    this.trailDustGeo.setAttribute("position", this.dustPosAttr);
    this.trailDustGeo.setAttribute("aColor", this.dustColAttr);
    this.trailDustGeo.setAttribute("aAlpha", this.dustAlphaAttr);
    this.trailDustGeo.setAttribute("aSize", this.dustSizeAttr);
    this.trailDustGeo.setAttribute("aPhase", this.dustPhaseAttr);

    this.trailDustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uBrightWorld: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aAlpha;
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vPhase;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vPhase = aPhase;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float persp = 560.0 / max(120.0, -mvPosition.z);
          gl_PointSize = clamp(aSize * uPixelRatio * persp, 1.5, 52.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vPhase;
        uniform float uTime;
        uniform float uBrightWorld;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float r2 = dot(uv, uv) * 4.0;
          if (r2 > 1.0) discard;
          float halo = exp(-r2 * 4.0) * (1.0 - r2);
          float core = exp(-r2 * 22.0);
          float ang = vPhase * 6.28318 + uTime * 0.65;
          float cs = cos(ang);
          float sn = sin(ang);
          vec2 ruv = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
          float crossGlint = exp(-abs(ruv.x) * 30.0) * exp(-abs(ruv.y) * 7.5)
                           + exp(-abs(ruv.y) * 30.0) * exp(-abs(ruv.x) * 7.5);
          float twinkle = 0.62 + 0.38 * sin(uTime * 7.4 + vPhase * 25.132);
          float starBoost = crossGlint * 0.30 * twinkle * (1.0 - r2);
          vec3 darkCol = mix(vColor * 1.18, vec3(1.0, 0.99, 0.96), clamp(core * 0.72 + starBoost * 0.45, 0.0, 1.0));
          vec3 brightCol = mix(vColor * 0.86, min(vec3(1.0), vColor * 1.24 + vec3(0.22)), core * 0.65);
          vec3 finalCol = mix(darkCol, brightCol, uBrightWorld);
          float intensity = halo * 0.82 + core * 0.94 + starBoost;
          float alpha = clamp(intensity * vAlpha * (0.78 + 0.22 * twinkle), 0.0, 1.0);
          if (alpha <= 0.004) discard;
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.trailDustPoints = new THREE.Points(this.trailDustGeo, this.trailDustMat);
    this.trailDustPoints.renderOrder = 1;
    this.trailDustPoints.frustumCulled = false;
    this.trailDustPoints.visible = false;
    this.scene.add(this.trailDustPoints);
  }

  private nextDustRand(): number {
    // Fast deterministic LCG PRNG (zero Math.random GC overhead)
    this.dustSeed = (this.dustSeed * 1664525 + 1013904223) >>> 0;
    return this.dustSeed / 4294967296;
  }

  private spawnTrailDustParticle(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    speed: number,
    sScale: number,
    isBurst: boolean
  ): void {
    const cap = this.reducedMotion ? 64 : this.activeQuality === "low" ? 96 : this.MAX_TRAIL_DUST;
    const idx = this.dustCursor % cap;
    this.dustCursor = (idx + 1) % cap;

    const r1 = this.nextDustRand();
    const r2 = this.nextDustRand();
    const r3 = this.nextDustRand();
    const r4 = this.nextDustRand();

    const nx = -dirY;
    const ny = dirX;
    const spread = (isBurst ? 7.5 : 4.8) * sScale;
    const lateral = (r1 - 0.5) * 2.0 * spread;
    const backJitter = (r2 - 0.2) * (isBurst ? 6.0 : 4.5) * sScale;

    this.dustPosAttr.setXYZ(
      idx,
      x + nx * lateral - dirX * backJitter,
      y + ny * lateral - dirY * backJitter,
      1.1 + r3 * 2.6
    );

    const driftSide = (r1 - 0.5) * (isBurst ? 92 : 44);
    const wakeDrag = Math.min(115, speed * (isBurst ? 0.16 : 0.11));
    this.dustVx[idx] = -dirX * wakeDrag * (0.4 + r2 * 0.75) + nx * driftSide;
    this.dustVy[idx] = -dirY * wakeDrag * (0.4 + r2 * 0.75) + ny * driftSide + (isBurst ? 22 : 12);
    this.dustVz[idx] = (r3 - 0.5) * (isBurst ? 18 : 9);

    this.dustAge[idx] = 0.001;
    this.dustLife[idx] = (isBurst ? 0.62 : 0.52) + r4 * (isBurst ? 0.78 : 0.68);
    this.dustBaseSize[idx] = ((isBurst ? 5.8 : 3.6) + r3 * (isBurst ? 9.5 : 7.8)) * sScale;
    this.dustColorMix[idx] = r4;
    this.dustPhaseAttr.setX(idx, r2);
  }

  private updateTrailDust(dt: number): void {
    const targetBlend = this.isBrightWorld ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (this.trailDustMat.blending !== targetBlend) {
      this.trailDustMat.blending = targetBlend;
      this.trailDustMat.needsUpdate = true;
    }
    this.trailDustMat.uniforms.uTime.value = this.clock;
    this.trailDustMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.trailDustMat.uniforms.uBrightWorld.value = this.isBrightWorld ? 1.0 : 0.0;

    const pR = this.themeDustPrimary.r;
    const pG = this.themeDustPrimary.g;
    const pB = this.themeDustPrimary.b;
    const sR = this.themeDustSecondary.r;
    const sG = this.themeDustSecondary.g;
    const sB = this.themeDustSecondary.b;
    const cR = this.themeDustCore.r;
    const cG = this.themeDustCore.g;
    const cB = this.themeDustCore.b;

    const drag = Math.exp(-dt * 2.35);
    const cap = this.reducedMotion ? 64 : this.activeQuality === "low" ? 96 : this.MAX_TRAIL_DUST;
    let aliveCount = 0;

    for (let i = 0; i < this.MAX_TRAIL_DUST; i++) {
      const life = this.dustLife[i];
      if (i >= cap || life <= 0 || this.dustAge[i] >= life) {
        if (this.dustAlphaAttr.getX(i) > 0) {
          this.dustAlphaAttr.setX(i, 0);
          this.dustLife[i] = 0;
        }
        continue;
      }

      const age = this.dustAge[i] + dt;
      this.dustAge[i] = age;
      if (age >= life) {
        this.dustAlphaAttr.setX(i, 0);
        this.dustLife[i] = 0;
        continue;
      }

      const t = age / life;
      const phase = this.dustPhaseAttr.getX(i);
      const swirl = Math.sin(this.clock * 2.6 + phase * 18.84) * 18;
      const swirlY = Math.cos(this.clock * 2.1 + phase * 15.7) * 12;

      const vx = this.dustVx[i] * drag + swirl * dt;
      const vy = this.dustVy[i] * drag + (14 + swirlY) * dt;
      const vz = this.dustVz[i] * drag;
      this.dustVx[i] = vx;
      this.dustVy[i] = vy;
      this.dustVz[i] = vz;

      const px = this.dustPosAttr.getX(i) + vx * dt;
      const py = this.dustPosAttr.getY(i) + vy * dt;
      const pz = this.dustPosAttr.getZ(i) + vz * dt;
      this.dustPosAttr.setXYZ(i, px, py, pz);

      // Smooth fade-in then graceful glowing tail decay
      const fadeIn = Math.min(1, t * 7.5);
      const fadeOut = Math.pow(1 - t, 1.65);
      const alpha = fadeIn * fadeOut * (this.isBrightWorld ? 0.86 : 0.94);
      this.dustAlphaAttr.setX(i, alpha);

      // Slight bloom expand on birth, gentle taper as dust dissolves
      const sizeScale = 0.68 + fadeIn * 0.36 * (1 - t * 0.42);
      this.dustSizeAttr.setX(i, this.dustBaseSize[i] * sizeScale);

      // Live theme-matched luminous tinting (shifts seamlessly when user switches worlds)
      const mixVal = this.dustColorMix[i];
      let cr: number;
      let cg: number;
      let cb: number;
      if (mixVal < 0.62) {
        const m = mixVal / 0.62;
        cr = pR + (sR - pR) * m;
        cg = pG + (sG - pG) * m;
        cb = pB + (sB - pB) * m;
      } else {
        const m = (mixVal - 0.62) / 0.38;
        cr = pR + (cR - pR) * m;
        cg = pG + (cG - pG) * m;
        cb = pB + (cB - pB) * m;
      }
      this.dustColAttr.setXYZ(i, cr, cg, cb);
      aliveCount++;
    }

    const visibleNow = aliveCount > 0;
    this.trailDustPoints.visible = visibleNow;
    if (visibleNow || this.dustWasVisible) {
      this.dustPosAttr.needsUpdate = true;
      this.dustColAttr.needsUpdate = true;
      this.dustAlphaAttr.needsUpdate = true;
      this.dustSizeAttr.needsUpdate = true;
      this.dustPhaseAttr.needsUpdate = true;
    }
    this.dustWasVisible = visibleNow;
  }

  private syncLampLights(): void {
    const activeBudget = this.activeQuality === "low" ? 1 : this.LAMP_LIGHT_COUNT;
    if (this.activeLampCandidates.length > activeBudget) {
      this.activeLampCandidates.sort((a, b) => b.power - a.power);
    }
    let leadColor = 0;
    let leadPower = 0;
    for (let i = 0; i < this.LAMP_LIGHT_COUNT; i++) {
      const pl = this.lampLights[i];
      const cand = i < activeBudget ? this.activeLampCandidates[i] : undefined;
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
      this.lastResizeDpr = 0; // force next resize() to apply new pixel ratio cleanly
      this.renderer.setPixelRatio(this.getTargetDpr(quality));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality === "high";
      this.activeDiorama = buildDioramaForWorld(toTheme.id, quality, backdropMode);
      this.worldContainer.add(this.activeDiorama.group);
    }

    const isLiteMode = quality === "low";
    this.shadowPlane.visible = this.renderer.shadowMap.enabled;
    this.backdropLightCatcher.visible = !isLiteMode;
    this.focusWashMesh.visible = !isLiteMode;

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

    // Optional volumetric sky overlay pass (skipped in Lite mode to eliminate extra full-screen shader overdraw)
    if (!isLiteMode && this.activeDiorama.skyOverlayMaterial) {
      this.skyOverlayMesh.material = this.activeDiorama.skyOverlayMaterial;
      this.activeDiorama.skyOverlayMaterial.uniforms.uOpacity.value =
        (isTransitioning ? blend : 1.0) * skyOverlayScale;
      this.skyOverlayMesh.visible = true;
    } else if (!isLiteMode && this.outgoingDiorama?.skyOverlayMaterial && isTransitioning) {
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

    // Subtle aerial perspective fog matched to world horizon
    lerpColor(this.sceneFog.color, fromAtmo.fogHex, toAtmo.fogHex);
    this.sceneFog.density = lerpNum(fromAtmo.fogDensity, toAtmo.fogDensity) * fogMultiplier;

    // Crepuscular sky rays pass (skipped in Lite mode for big fill-rate savings)
    const raysFrom = fromAtmo.skyRays;
    const raysTo = toAtmo.skyRays;
    const rayIntensity = lerpNum(raysFrom?.intensity ?? 0, raysTo?.intensity ?? 0) * skyRayScale;
    if (!isLiteMode && rayIntensity > 0.01 && !this.skyOverlayMesh.visible) {
      this.skyRaysMesh.visible = true;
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
    if (this.wallWatermarkText && this.wallWatermarkBright !== this.isBrightWorld) {
      this.rebuildWallWatermarkTexture();
    }
    this.isGalleryWall = toTheme.id === "gallery_warm_plaster";
    this.isStudioWall = toTheme.id === "studio_slate_wall" || this.isGalleryWall;
    const wallMat = this.backdropLightCatcher.material as THREE.MeshStandardMaterial;
    if (this.isGalleryWall) {
      // Warm ivory-greige matte museum plaster catching smooth gallery daylight shadows
      wallMat.color.setHex(0xc8c3b9);
      wallMat.roughness = 0.96;
      wallMat.metalness = 0.01;
      wallMat.opacity = 0.98;
      shMat.opacity = 0.24;
      this.sunLight.shadow.radius = 2.8;
    } else if (this.isStudioWall) {
      // Solid matte architectural slate plaster wall catching real 2K soft shadows & colored bar light spill
      wallMat.color.setHex(0x6d7f96);
      wallMat.roughness = 0.93;
      wallMat.metalness = 0.02;
      wallMat.opacity = 0.96;
      shMat.opacity = 0.34;
      this.sunLight.shadow.radius = 3.2;
    } else {
      lerpColor(wallMat.color, fromAtmo.fogHex, toAtmo.fogHex);
      wallMat.roughness = 0.88;
      wallMat.metalness = 0.04;
      wallMat.opacity = this.isBrightWorld ? 0.1 : 0.18;
      this.sunLight.shadow.radius = 3.2;
    }

    // Live-interpolated glowing particle dust palette matched to the active background theme
    if (fromTheme.id !== this.dustFromThemeId || toTheme.id !== this.dustToThemeId) {
      this.dustFromThemeId = fromTheme.id;
      this.dustToThemeId = toTheme.id;
      this.dustFromPrimary.set(fromTheme.accentHex);
      this.dustToPrimary.set(toTheme.accentHex);
      this.dustFromSecondary.set(fromTheme.swatches[2] || fromTheme.transitionColorHex);
      this.dustToSecondary.set(toTheme.swatches[2] || toTheme.transitionColorHex);
    }
    this.themeDustPrimary.copy(this.dustFromPrimary).lerp(this.dustToPrimary, blend);
    this.themeDustSecondary.copy(this.dustFromSecondary).lerp(this.dustToSecondary, blend);
    // Keep dust hues luminous and readable on both dark starry worlds and bright pastel worlds
    this.themeDustPrimary.getHSL(this.tmpDustHsl);
    if (this.isBrightWorld) {
      this.themeDustPrimary.setHSL(
        this.tmpDustHsl.h,
        Math.min(1, Math.max(0.52, this.tmpDustHsl.s * 1.15)),
        Math.min(0.56, Math.max(0.36, this.tmpDustHsl.l))
      );
    } else {
      this.themeDustPrimary.setHSL(
        this.tmpDustHsl.h,
        Math.min(1, Math.max(0.58, this.tmpDustHsl.s * 1.12)),
        Math.min(0.76, Math.max(0.56, this.tmpDustHsl.l))
      );
    }
    this.themeDustSecondary.getHSL(this.tmpDustHsl);
    this.themeDustSecondary.setHSL(
      this.tmpDustHsl.h,
      Math.min(1, Math.max(0.48, this.tmpDustHsl.s * 1.1)),
      this.isBrightWorld
        ? Math.min(0.6, Math.max(0.38, this.tmpDustHsl.l))
        : Math.min(0.82, Math.max(0.6, this.tmpDustHsl.l))
    );
    this.themeDustCore
      .copy(this.themeDustPrimary)
      .lerp(this.tmpColorA.setHex(0xffffff), this.isBrightWorld ? 0.28 : 0.56);

    const agxScale = lerpNum(fromAtmo.agxExposureScale, toAtmo.agxExposureScale);
    // NeutralToneMapping runs brighter than AgX at the same exposure, so scale by 0.9 to prevent clipping on pastel worlds
    this.renderer.toneMappingExposure = lerpNum(fl.exposure, tl.exposure) * agxScale * 0.9;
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

  private syncRails(
    rails: TransferRailPiece[],
    selectedId: string | null,
    camFocusY: number,
    camZoom: number
  ): void {
    const hwId = this.activeStyle.hardwareStyle;
    const hw = HARDWARE_STYLE_SPECS[hwId];
    const cullHalfH = Math.max(820, 780 / Math.max(0.32, camZoom));
    const alive = new Set<string>();
    for (const rail of rails) {
      alive.add(rail.id);
      const rSpacing = Math.max(9, Math.min(14.5, rail.railSpacing || 12.8));
      const bSpacing = Math.max(12, Math.min(96, rail.bridgeSpacing || 22));
      const laneZ = this.getLaneZOffset(rail.trackChannel, rail.zPlane);
      const ballStyleTag = this.activeStyle.ballStyle === "glass_swirl" ? "swirl" : "std";
      const sig = `${hwId}_${ballStyleTag}_${laneZ}_${rail.variant}_${rail.armLength.toFixed(1)}_${rail.openingAngle.toFixed(1)}_${rail.curvature.toFixed(2)}_${rail.slopeBias.toFixed(2)}_${rSpacing.toFixed(1)}_${bSpacing.toFixed(0)}_${rail.flipped ? 1 : 0}`;
      let entry = this.railMeshes.get(rail.id);

      if (
        (this.isChannelHidden(rail.trackChannel) && selectedId !== rail.id) ||
        (Math.abs(rail.y - camFocusY) > cullHalfH && selectedId !== rail.id)
      ) {
        if (entry) {
          entry.group.visible = false;
          entry.wallWash.visible = false;
        }
        continue;
      }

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
        // Exact 3D Pythagorean tangent cradle for the live visual marble radius (zero sinking/clipping!)
        const isKineticWire = hwId === "kinetic_wire";
        const isTwinChrome = hwId === "twin_chrome" || isKineticWire;
        const visR = rodR * (isKineticWire ? 0.42 : isTwinChrome ? 0.50 : 0.68);
        const rVis = 8.8 * (this.activeStyle.ballStyle === "glass_swirl" ? 1.32 : 1.16);
        const visHalfS = Math.min(
          rVis + visR - 1.2,
          Math.max(halfS, rVis * 0.70)
        );
        const visSupportH = Math.sqrt(
          Math.max(1, (rVis + visR) * (rVis + visR) - visHalfS * visHalfS)
        );
        // Shift visual rods along upNormal so distance from marble center (at +supportHeight) to rods === rVis + visR exactly
        const visUp = localGeom.supportHeight - visSupportH;
        // Clearance drop for cross-bridges so rungs always pass cleanly beneath the lowest belly of the marble
        const rungDrop = Math.max(2.2, rVis - localGeom.supportHeight + 1.45);

        const group = new THREE.Group();
        const wallMat = isTwinChrome
          ? this.studioPinMat.clone()
          : this.railGraphiteMat.clone();
        const frontMesh = new THREE.Mesh(
          buildDualRodTube(localGeom.centerPoints, visHalfS, visR, localGeom.upNormals, visUp),
          wallMat
        );
        frontMesh.castShadow = true;
        frontMesh.receiveShadow = true;

        const backMesh = new THREE.Mesh(
          buildDualRodTube(localGeom.centerPoints, -visHalfS, visR, localGeom.upNormals, visUp),
          wallMat
        );
        backMesh.castShadow = true;
        backMesh.receiveShadow = true;

        const capEndpoints = [
          {
            pt: localGeom.centerPoints[0],
            n: localGeom.upNormals[0] ?? { x: 0, y: -1 },
          },
          {
            pt: localGeom.centerPoints[localGeom.centerPoints.length - 1],
            n: localGeom.upNormals[localGeom.upNormals.length - 1] ?? { x: 0, y: -1 },
          },
        ];
        const caps: THREE.Mesh[] = [];
        for (const zOff of [visHalfS, -visHalfS]) {
          for (const { pt, n } of capEndpoints) {
            const cap = new THREE.Mesh(
              this.sharedRailCapGeo,
              isTwinChrome ? this.studioPinMat : this.railChampagneMat
            );
            cap.position.set(pt.x + n.x * visUp, -(pt.y + n.y * visUp), zOff);
            cap.scale.setScalar(visR * 1.12);
            cap.castShadow = true;
            cap.receiveShadow = true;
            caps.push(cap);
          }
        }

        const bridges: THREE.Mesh[] = [];
        for (const br of localGeom.bridges) {
          const bx = br.point.x - br.upNormal.x * rungDrop;
          const by = -(br.point.y - br.upNormal.y * rungDrop);
          const bridge = new THREE.Mesh(
            this.sharedBridgeGeo,
            isTwinChrome ? this.studioPinMat : this.railChampagneMat
          );
          bridge.rotation.x = Math.PI * 0.5;
          const rungThick = isKineticWire ? 0.52 : isTwinChrome ? 0.85 : 1.22;
          bridge.scale.set(rungThick, visHalfS * 2 + visR * 2.2, rungThick);
          bridge.position.set(bx, by, 0);
          bridge.castShadow = true;
          bridge.receiveShadow = true;
          bridges.push(bridge);

          // Skip chunky clamps on ultra-delicate kinetic wire-ladder rails
          if (!isKineticWire) {
            for (const zClamp of [visHalfS, -visHalfS]) {
              const clamp = new THREE.Mesh(this.sharedCollarGeo, this.railChampagneMat);
              clamp.rotation.x = Math.PI * 0.5;
              clamp.scale.set(visR * 1.24, 2.2, visR * 1.24);
              clamp.position.set(
                br.point.x + br.upNormal.x * visUp,
                -(br.point.y + br.upNormal.y * visUp),
                zClamp
              );
              clamp.castShadow = true;
              bridges.push(clamp);
            }
          }
        }

        const standoffs: THREE.Mesh[] = [];
        const zWallLocal = BACKWALL_Z - (RAIL_CENTER_Z + laneZ);
        const postLen = Math.max(8, -visHalfS - zWallLocal);
        for (const st of localGeom.standoffs) {
          const sx = st.point.x + st.upNormal.x * visUp;
          const sy = -(st.point.y + st.upNormal.y * visUp);
          const post = new THREE.Mesh(
            this.sharedBridgeGeo,
            isTwinChrome ? this.studioPinMat : this.boomDarkMat
          );
          post.rotation.x = Math.PI * 0.5;
          post.scale.set(isTwinChrome ? 0.95 : 1.45, postLen, isTwinChrome ? 0.95 : 1.45);
          post.position.set(sx, sy, zWallLocal + postLen * 0.5);
          post.castShadow = true;
          post.receiveShadow = true;
          standoffs.push(post);

          if (isTwinChrome) {
            const stud = new THREE.Mesh(this.sharedRailCapGeo, this.studioPinMat);
            stud.scale.setScalar(2.05);
            stud.position.set(sx, sy, zWallLocal + 1.1);
            stud.castShadow = true;
            standoffs.push(stud);
          } else {
            const collar = new THREE.Mesh(this.sharedCollarGeo, this.railChampagneMat);
            collar.rotation.x = Math.PI * 0.5;
            collar.scale.set(1.95, 2.2, 1.95);
            collar.position.set(sx, sy, zWallLocal + 2.8);
            standoffs.push(collar);

            const flange = new THREE.Mesh(this.sharedWallFlangeGeo, this.boomDarkMat);
            flange.rotation.x = Math.PI * 0.5;
            flange.scale.set(3.7, 2.6, 3.7);
            flange.position.set(sx, sy, zWallLocal + 0.1);
            flange.castShadow = true;
            standoffs.push(flange);
          }
        }

        const stripMatFront = new THREE.MeshBasicMaterial({
          color: 0xe6d2b0,
          transparent: true,
          opacity: 0.18,
          fog: false,
        });
        const stripMatBack = stripMatFront.clone();

        const frontStrip = new THREE.Mesh(
          buildDualStripTube(
            localGeom.centerPoints,
            localGeom.upNormals,
            visUp + visR * 0.72,
            visHalfS + visR * 0.55
          ),
          stripMatFront
        );
        const backStrip = new THREE.Mesh(
          buildDualStripTube(
            localGeom.centerPoints,
            localGeom.upNormals,
            visUp + visR * 0.72,
            -(visHalfS + visR * 0.55)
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
          sp.scale.set(10, 10, 1);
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
          localGeom,
          lastX: rail.x,
          lastY: rail.y,
          lastRot: rail.rotation,
        };
        this.railMeshes.set(rail.id, entry);
      }

      entry.group.visible = true;
      if (
        entry.lastX !== rail.x ||
        entry.lastY !== rail.y ||
        entry.lastRot !== rail.rotation
      ) {
        entry.geom = buildRailGeometry(rail);
        entry.lastX = rail.x;
        entry.lastY = rail.y;
        entry.lastRot = rail.rotation;
      }
      entry.group.position.set(rail.x, -rail.y, RAIL_CENTER_Z + laneZ);
      entry.group.rotation.z = -rail.rotation;

      const glow = rail.activeGlow ?? 0;
      const bulb = glow > 0 ? Math.pow(glow, 0.72) : 0;
      const isSel = selectedId === rail.id;
      const wallMat = entry.frontMesh.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(hw.railPrimaryHex);
      this.tmpColorB.setHex(hw.railTrimHex);
      wallMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.42);
      wallMat.emissive.setHex(isSel ? hw.collarHex : hw.railTrimHex);
      wallMat.emissiveIntensity = isSel ? Math.max(0.24, bulb * 0.4) : 0.01 + bulb * 0.35;

      const stripOp = 0.14 + bulb * 0.28;
      (entry.frontStrip.material as THREE.MeshBasicMaterial).opacity = stripOp;
      (entry.backStrip.material as THREE.MeshBasicMaterial).opacity = stripOp;

      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (bulb > 0.04) {
        const localGeom = entry.localGeom;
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
    reactive?: WorldReactiveState,
    isPlaying = false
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
    this.updateCamera(cameraState, dt, world.bpm || 110, isPlaying);
    this.applyThemeState3D(
      this.currentThemeState,
      ambientDt,
      cameraState.focusX,
      -cameraState.focusY,
      reactive
    );
    this.updateFocusWashGeometry(cameraState.focusX, -cameraState.focusY);
    this.syncWallWatermarks(world);
    this.syncRails(world.rails ?? [], selectedId, cameraState.focusY, cameraState.zoom);
    this.syncBars(world.bars, selectedId, dt, cameraState.focusY, cameraState.zoom);
    this.syncBumpers(world.bumpers);
    this.syncSplitters(world.splitters, ambientDt);
    this.syncEmitters(world.emitters, ambientDt);
    this.syncRings(world.rings);
    this.syncMarbles(world.marbles, alpha, dt);
    this.updateTrailDust(dt);
    this.updateClimaxFlames(dt);
    this.syncLampLights();

    const usePostFx =
      this.studioOpticsEnabled &&
      !this.isSoftwareGl &&
      this.activeQuality === "high" &&
      this.lastResizeW > 0 &&
      this.lastResizeH > 0;

    if (usePostFx) {
      if (!this.studioPostFx) {
        this.studioPostFx = new StudioPostFx(
          this.renderer,
          this.skyScene,
          this.skyCamera,
          this.scene,
          this.camera,
          this.lastResizeW,
          this.lastResizeH
        );
      }
      const isObs = this.activeStyle.barStyle === "studio_obsidian";
      const isAcoustic = this.activeStyle.barStyle === "acoustic_sculpture";
      this.studioPostFx.setParams({
        bloomStrength: isAcoustic ? 0.0 : isObs ? 0.38 : 0.24,
        bloomThreshold: isObs ? 1.48 : 1.50,
        dofStrength: isAcoustic || this.isStudioWall || isObs ? 0.58 : 0.24,
        focusY: 0.49,
      });
      this.studioPostFx.render();
    } else {
      this.renderer.clear();
      this.renderer.render(this.skyScene, this.skyCamera);
      this.renderer.clearDepth();
      this.renderer.render(this.scene, this.camera);
    }
  }

  public renderOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    world: WorldState,
    opts: RenderOptions
  ): void {
    const isPureStudio =
      (this.activeStyle.barStyle === "studio_obsidian" ||
        this.activeStyle.barStyle === "acoustic_sculpture") &&
      this.activeStyle.trailStyle === "none";
    const hasGhost = opts.showGhost && opts.ghostBranches.length > 0;
    const hasRipples = !isPureStudio && world.ripples.length > 0;
    const hasDraft = Boolean(opts.draftBar);
    const hasSel = opts.selectedId !== null;
    const drawRestLabels = !isPureStudio && this.activeQuality === "high";

    // Zero-cost fast exit when nothing needs painting on the 2D overlay canvas
    if (!hasGhost && !hasRipples && !hasDraft && !hasSel && !drawRestLabels) {
      if (this.overlayHadContent) {
        ctx.clearRect(0, 0, viewW, viewH);
        this.overlayHadContent = false;
      }
      return;
    }

    ctx.clearRect(0, 0, viewW, viewH);
    this.overlayHadContent = true;

    const activeReadability: BackgroundThemeConfig["readability"] =
      this.currentThemeState.blend >= 0.5
        ? this.currentThemeState.toTheme.readability
        : this.currentThemeState.fromTheme.readability;

    // 1. Ghost prediction ribbons
    if (hasGhost) {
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
    if (hasRipples) {
      for (const rip of world.ripples) {
        const p = this.projectToScreen(rip.x, rip.y, 4, viewW, viewH);
        if (!p.visible || p.x < -60 || p.x > viewW + 60 || p.y < -60 || p.y > viewH + 60) continue;
        const t = Math.max(0, Math.min(1, rip.age / Math.max(0.05, rip.duration)));
        const easeOut = 1 - Math.pow(1 - t, 3);
        const fade = Math.pow(1 - t, 1.6);

        ctx.save();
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
    }

    // 3. Note labels & selection handles (viewport-culled)
    if (hasSel || drawRestLabels) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const bar of world.bars) {
        const isSel = opts.selectedId === bar.id;
        if (!isSel && (!drawRestLabels || !bar.noteLabel)) continue;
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
            ctx.fillText(text, labelPos.x, labelPos.y);
          }
        } else if (
          bar.noteLabel &&
          labelPos.visible &&
          labelPos.x >= -30 &&
          labelPos.x <= viewW + 30 &&
          labelPos.y >= -20 &&
          labelPos.y <= viewH + 20
        ) {
          ctx.font = `600 10px ${FONTS.mono}`;
          ctx.fillStyle = activeReadability.labelRestCss;
          ctx.fillText(bar.noteLabel, labelPos.x, labelPos.y);
        }
      }
    }

    // 3.5. Selected Dual-Support Rail handles & direction markers
    if (hasSel) {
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
    this.sharedGrommetGeo.dispose();
    this.sharedRivetGeo.dispose();
    this.marbleMat.dispose();
    this.glassSwirlMarbleMat.dispose();
    this.glassSwirlEmeraldMat.dispose();
    this.glassSwirlCobaltMat.dispose();
    this.glassSwirlCoralMat.dispose();
    this.vocalCoralMarbleMat.dispose();
    if (this.wallWatermarkTex) this.wallWatermarkTex.dispose();
    if (this.wallWatermarkGeo) this.wallWatermarkGeo.dispose();
    if (this.wallWatermarkMat) this.wallWatermarkMat.dispose();
    this.wallWatermarkMeshes.length = 0;
    this.wallWatermarkLayoutKey = "";
    if (this.wallWatermarkGroup) {
      this.scene.remove(this.wallWatermarkGroup);
      this.wallWatermarkGroup = null;
    }
    if (this.climaxGeo) this.climaxGeo.dispose();
    if (this.climaxMat) this.climaxMat.dispose();
    this.faceplateBank.dispose();
    if (this.studioPostFx) {
      this.studioPostFx.dispose();
      this.studioPostFx = null;
    }
    this.marbleSeamMat.dispose();
    this.marbleCoreMat.dispose();
    this.marbleInlayMat.dispose();
    this.marbleHaloMat.dispose();
    this.barContrastRimMat.dispose();
    this.marbleContrastRimMat.dispose();
    this.brassMat.dispose();
    this.collarBrassMat.dispose();
    this.collarRoseMat.dispose();
    this.collarSilverMat.dispose();
    this.studioPinMat.dispose();
    this.silentMaterial.dispose();
    this.boomDarkMat.dispose();
    this.rubberGrommetMat.dispose();
    this.railGraphiteMat.dispose();
    this.railChampagneMat.dispose();
    for (const entry of this.barMeshes.values()) {
      this.disposeBarEntry(entry);
    }
    this.barMeshes.clear();
    for (const entry of this.bumperMeshes.values()) {
      this.disposeGroupSafely(entry.group);
      (entry.wallWash.material as THREE.Material).dispose();
    }
    this.bumperMeshes.clear();
    for (const entry of this.splitterMeshes.values()) {
      this.disposeGroupSafely(entry.group);
      (entry.wallWash.material as THREE.Material).dispose();
    }
    this.splitterMeshes.clear();
    for (const entry of this.emitterMeshes.values()) {
      this.disposeGroupSafely(entry.group);
    }
    this.emitterMeshes.clear();
    for (const entry of this.ringMeshes.values()) {
      this.disposeGroupSafely(entry.group);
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
      (entry.innerGlowSprite.material as THREE.Material).dispose();
      (entry.rimSprite.material as THREE.Material).dispose();
      entry.trailMesh.geometry.dispose();
      (entry.trailMesh.material as THREE.Material).dispose();
      entry.trailDots.geometry.dispose();
      (entry.trailDots.material as THREE.Material).dispose();
    }
    this.marbleMeshes.clear();
    this.trailDustGeo.dispose();
    this.trailDustMat.dispose();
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

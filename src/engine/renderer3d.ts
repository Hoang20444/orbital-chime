import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { lengthToNote } from "../audio/scales.ts";
import {
  backgroundThemeManager,
  type ThemeTransitionState,
} from "../theme/BackgroundThemeManager.ts";
import {
  BACKGROUND_THEMES,
  type BackgroundThemeConfig,
  type BackgroundThemeId,
} from "../theme/backgroundThemes.ts";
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
import type { CameraState, RenderOptions } from "./renderer.ts";

/* ------------------------------------------------------------------ */
/*  Dreamy Midnight Palette — Refined Sculptural & Moonlight States    */
/* ------------------------------------------------------------------ */

const BAR_REST_COLORS: Record<MaterialType, number> = {
  marimba: 0x7c5d46, // Subtle Warm Bronze
  brass: 0x9c825e,   // Brushed Champagne Metal
  ceramic: 0x6d6588, // Translucent Lavender Glass
  bass: 0x4c5d72,    // Dusty Blue & Muted Silver
};

const BAR_LIT_COLORS: Record<MaterialType, number> = {
  marimba: 0xd8ba98,
  brass: 0xe8d4b4,
  ceramic: 0xd4cbe6,
  bass: 0xaec0d4,
};

const BAR_EMISSIVE_COLORS: Record<MaterialType, number> = {
  marimba: 0xb38d6a,
  brass: 0xc5a77c,
  ceramic: 0x89819f,
  bass: 0x71849a,
};

const BAR_WALL_LIGHT_COLORS: Record<MaterialType, number> = {
  marimba: 0xc5a77c,
  brass: 0xd8be98,
  ceramic: 0x89819f,
  bass: 0x71849a,
};

const CORE_COLORS: Record<MaterialType, number> = {
  marimba: 0xead8c4,
  brass: 0xf0e4d0,
  ceramic: 0xe4ddf0,
  bass: 0xd4ced1,
};

const LABEL_LIT_CSS: Record<MaterialType, string> = {
  marimba: "#E6D2BE",
  brass: "#EFE2CE",
  ceramic: "#E6E1F0",
  bass: "#D4CED1",
};

const RAIL_CENTER_Z = 2;
const BACKWALL_Z = -12;

/* ------------------------------------------------------------------ */
/*  Mesh bookkeeping                                                   */
/* ------------------------------------------------------------------ */

interface BarMeshEntry {
  group: THREE.Group;
  body: THREE.Mesh;
  core: THREE.Mesh;
  waveSprite: THREE.Sprite;
  wallWash: THREE.Mesh;
  pinA: THREE.Mesh;
  pinB: THREE.Mesh;
  material: MaterialType;
  silent: boolean;
  cachedLen: number;
  phase: number;
}

interface BumperMeshEntry {
  group: THREE.Group;
  collar: THREE.Mesh;
  dome: THREE.Mesh;
  ringTube: THREE.Mesh;
  wallWash: THREE.Mesh;
}

interface SplitterMeshEntry {
  group: THREE.Group;
  crystal: THREE.Mesh;
  wallWash: THREE.Mesh;
}

interface EmitterMeshEntry {
  group: THREE.Group;
  spinRing: THREE.Mesh;
  core: THREE.Mesh;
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
  sphere: THREE.Mesh;
  innerCore: THREE.Mesh;
  specDot: THREE.Mesh;
  rimSprite: THREE.Sprite;
  trailLine: THREE.Line;
}

interface ActiveLampLight {
  x: number;
  y: number;
  color: number;
  power: number;
  radius: number;
}

/* ------------------------------------------------------------------ */
/*  Helpers & Procedural Architectural Textures                        */
/* ------------------------------------------------------------------ */

function makePillShape(halfLen: number, halfThick: number): THREE.Shape {
  const s = new THREE.Shape();
  const hl = Math.max(8, halfLen);
  const ht = Math.max(3, halfThick);
  const endR = Math.min(hl * 0.42, ht * 1.24);
  const pinX = Math.max(2, hl - endR);
  const waistY = ht * 0.88;
  const ctrlX = pinX * 0.46;

  s.moveTo(-pinX, -endR);
  s.bezierCurveTo(-ctrlX, -waistY, ctrlX, -waistY, pinX, -endR);
  s.absarc(pinX, 0, endR, -Math.PI / 2, Math.PI / 2, false);
  s.bezierCurveTo(ctrlX, waistY, -ctrlX, waistY, -pinX, endR);
  s.absarc(-pinX, 0, endR, Math.PI / 2, (Math.PI * 3) / 2, false);
  return s;
}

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

function makeDreamCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  const data = img.data;
  const half = size * 0.5;
  for (let y = 0; y < size; y++) {
    const dy = (y + 0.5 - half) / half;
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - half) / half;
      const r2 = dx * dx + dy * dy;
      const w = r2 >= 1 ? 0 : Math.pow(1 - r2, 3);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(w * 255);
    }
  }
  g.putImageData(img, 0, 0);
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

export class OrbitalRenderer3D {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private warmLight: THREE.DirectionalLight;
  private shadowPlane: THREE.Mesh;
  private dreamCloudTex: THREE.CanvasTexture;
  private wallWashTex: THREE.CanvasTexture;
  private atmosphereGroup: THREE.Group;
  private skyPlaneFrom: THREE.Mesh;
  private skyPlaneTo: THREE.Mesh;
  private backdropCache = new Map<BackgroundThemeId, THREE.CanvasTexture>();
  private envTexture: THREE.Texture;
  private softDot: THREE.CanvasTexture;

  // Lightweight pool of soft local lights for gentle musical glow
  private readonly LAMP_LIGHT_COUNT = 6;
  private lampLights: THREE.PointLight[] = [];
  private activeLampCandidates: ActiveLampLight[] = [];

  private barGeoCache = new Map<string, THREE.ExtrudeGeometry>();
  private coreGeoCache = new Map<string, THREE.BoxGeometry>();

  private barMeshes = new Map<string, BarMeshEntry>();
  private bumperMeshes = new Map<string, BumperMeshEntry>();
  private splitterMeshes = new Map<string, SplitterMeshEntry>();
  private emitterMeshes = new Map<string, EmitterMeshEntry>();
  private ringMeshes = new Map<string, RingMeshEntry>();
  private railMeshes = new Map<string, RailMeshEntry>();
  private marbleMeshes = new Map<number, MarbleMeshEntry>();

  private sharedMarbleGeo = new THREE.SphereGeometry(8, 32, 24);
  private marbleCoreGeo = new THREE.SphereGeometry(4.1, 18, 14);
  private marbleSpecGeo = new THREE.SphereGeometry(1.45, 12, 10);
  private sharedPinGeo = new THREE.CylinderGeometry(2.1, 2.3, 4.5, 14);
  private sharedRailCapGeo = new THREE.SphereGeometry(1, 14, 10);
  private sharedBridgeGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
  private sharedWashPlaneGeo = new THREE.PlaneGeometry(1, 1);

  private marbleMat: THREE.MeshPhysicalMaterial;
  private marbleCoreMat: THREE.MeshBasicMaterial;
  private marbleSpecMat: THREE.MeshBasicMaterial;
  private barMaterials: Record<MaterialType, THREE.MeshPhysicalMaterial>;
  private silentMaterial: THREE.MeshPhysicalMaterial;
  private pinMaterial: THREE.MeshPhysicalMaterial;
  private brassMat: THREE.MeshPhysicalMaterial;
  private railGraphiteMat: THREE.MeshPhysicalMaterial;
  private railChampagneMat: THREE.MeshPhysicalMaterial;
  private cameraViewMode: "perspective" | "front" = "perspective";

  // Layer 4: Sparse independent floating particles & optional subtle rain streaks
  private readonly MAX_DUST_COUNT = 54;
  private dustPoints: THREE.Points;
  private dustPos: Float32Array;
  private dustJitter: Float32Array;
  private readonly RAIN_COUNT = 48;
  private rainLines: THREE.LineSegments;
  private rainPos: Float32Array;
  private rainBasePos: Float32Array;
  private rainMat: THREE.LineBasicMaterial;
  private cloudPhases: number[] = [];
  private currentThemeState: ThemeTransitionState = backgroundThemeManager.getFrameState();

  private raycaster = new THREE.Raycaster();
  private stagePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private lastTime = performance.now();
  private clock = 0;
  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = true;

    this.scene = new THREE.Scene();
    this.softDot = makeSoftDotTexture();
    this.dreamCloudTex = makeDreamCloudTexture();
    this.wallWashTex = makeWallWashTexture();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.05).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 10, 6000);
    this.scene.add(this.camera);

    // Camera-locked crossfading sky planes rendered strictly behind every scene object
    const initTex = this.getBackdropTexture(this.currentThemeState.toTheme.id);
    this.skyPlaneFrom = new THREE.Mesh(
      this.sharedWashPlaneGeo,
      new THREE.MeshBasicMaterial({
        map: initTex,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.skyPlaneFrom.position.set(0, 0, -2400);
    this.skyPlaneFrom.renderOrder = -1000;
    this.skyPlaneFrom.frustumCulled = false;

    this.skyPlaneTo = new THREE.Mesh(
      this.sharedWashPlaneGeo,
      new THREE.MeshBasicMaterial({
        map: initTex,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
    );
    this.skyPlaneTo.position.set(0, 0, -2395);
    this.skyPlaneTo.renderOrder = -999;
    this.skyPlaneTo.frustumCulled = false;
    this.skyPlaneTo.visible = false;
    this.camera.add(this.skyPlaneFrom, this.skyPlaneTo);
    this.updateSkyPlaneScale();

    // Soft diffused moonlight lighting rig (driven smoothly by current background theme)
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
      new THREE.ShadowMaterial({ color: 0x0b0e1a, opacity: 0.24 })
    );
    this.shadowPlane.position.set(500, -4000, BACKWALL_Z);
    this.shadowPlane.receiveShadow = true;
    this.scene.add(this.shadowPlane);

    // Layer 2 & 3: Layered dreamy ambient light & depth mist veils (zero dense fog)
    this.atmosphereGroup = new THREE.Group();
    this.buildDreamscapeAtmosphere();
    this.scene.add(this.atmosphereGroup);

    // Resting instrument materials — refined sculptural bronze, champagne, lavender glass & dusty blue
    this.barMaterials = {
      marimba: new THREE.MeshPhysicalMaterial({
        color: BAR_REST_COLORS.marimba,
        roughness: 0.38,
        metalness: 0.38,
        clearcoat: 0.32,
        clearcoatRoughness: 0.24,
        envMapIntensity: 0.48,
      }),
      brass: new THREE.MeshPhysicalMaterial({
        color: BAR_REST_COLORS.brass,
        roughness: 0.3,
        metalness: 0.72,
        clearcoat: 0.35,
        clearcoatRoughness: 0.22,
        envMapIntensity: 0.58,
      }),
      ceramic: new THREE.MeshPhysicalMaterial({
        color: BAR_REST_COLORS.ceramic,
        roughness: 0.16,
        metalness: 0.06,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        sheen: 0.75,
        sheenColor: new THREE.Color(0xd4ced1),
        transparent: true,
        opacity: 0.88,
        envMapIntensity: 0.55,
      }),
      bass: new THREE.MeshPhysicalMaterial({
        color: BAR_REST_COLORS.bass,
        roughness: 0.32,
        metalness: 0.54,
        clearcoat: 0.42,
        clearcoatRoughness: 0.2,
        envMapIntensity: 0.52,
      }),
    };

    this.brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc5a77c,
      roughness: 0.32,
      metalness: 0.72,
      clearcoat: 0.34,
      envMapIntensity: 0.58,
    });

    this.silentMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x363a52,
      roughness: 0.45,
      metalness: 0.25,
      clearcoat: 0.28,
      transparent: true,
      opacity: 0.84,
    });

    this.pinMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xb5b0bd,
      roughness: 0.3,
      metalness: 0.75,
      envMapIntensity: 0.58,
    });

    // Dream Marble: Deep midnight-blue & smoky violet translucent glass with soft lavender sheen
    this.marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x524b7a,
      emissive: new THREE.Color(0x3a355e),
      emissiveIntensity: 0.42,
      roughness: 0.09,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      sheen: 0.9,
      sheenColor: new THREE.Color(0xd4ced1),
      transparent: true,
      opacity: 0.84,
      depthWrite: true,
      envMapIntensity: 0.92,
    });
    this.marbleCoreMat = new THREE.MeshBasicMaterial({
      color: 0xe6dfd8,
      transparent: true,
      opacity: 0.62,
    });
    this.marbleSpecMat = new THREE.MeshBasicMaterial({
      color: 0xf7f2ee,
      transparent: true,
      opacity: 0.92,
    });

    // Sculptural soft brushed graphite-pewter & brushed champagne Dual-Support Rail materials
    this.railGraphiteMat = new THREE.MeshPhysicalMaterial({
      color: 0x43465a,
      roughness: 0.36,
      metalness: 0.64,
      clearcoat: 0.32,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.52,
    });

    this.railChampagneMat = new THREE.MeshPhysicalMaterial({
      color: 0xbda382,
      roughness: 0.34,
      metalness: 0.68,
      clearcoat: 0.3,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.55,
    });

    // Layer 4: Sparse, slow-drifting floating particles + gentle rain streak lines
    this.dustPos = new Float32Array(this.MAX_DUST_COUNT * 3);
    this.dustJitter = new Float32Array(this.MAX_DUST_COUNT * 2);
    for (let i = 0; i < this.MAX_DUST_COUNT; i++) {
      this.dustPos[i * 3] = (Math.random() - 0.5) * 1450;
      this.dustPos[i * 3 + 1] = (Math.random() - 0.5) * 1050;
      this.dustPos[i * 3 + 2] = -10 + Math.random() * 55;
      this.dustJitter[i * 2] = Math.random();
      this.dustJitter[i * 2 + 1] = 0.65 + Math.random() * 0.7;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute("position", new THREE.BufferAttribute(this.dustPos, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0xd4ced1,
        size: 2.6,
        map: this.softDot,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);

    // Subtle rain streak segments for Rainy Reverie
    this.rainPos = new Float32Array(this.RAIN_COUNT * 6);
    this.rainBasePos = new Float32Array(this.RAIN_COUNT * 3);
    for (let i = 0; i < this.RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 1500;
      const ry = (Math.random() - 0.5) * 1100;
      const rz = -9 + Math.random() * 44;
      this.rainBasePos[i * 3] = rx;
      this.rainBasePos[i * 3 + 1] = ry;
      this.rainBasePos[i * 3 + 2] = rz;
      this.rainPos[i * 6] = rx;
      this.rainPos[i * 6 + 1] = ry;
      this.rainPos[i * 6 + 2] = rz;
      this.rainPos[i * 6 + 3] = rx - 4.5;
      this.rainPos[i * 6 + 4] = ry - 16;
      this.rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0x9fb4c8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private getBackdropTexture(id: BackgroundThemeId): THREE.CanvasTexture {
    const existing = this.backdropCache.get(id);
    if (existing) return existing;
    const canvas = backgroundThemeManager.getBackdropCanvas3D(id);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.backdropCache.set(id, tex);
    return tex;
  }

  private updateSkyPlaneScale(): void {
    const h = 2 * 2400 * Math.tan((this.camera.fov * Math.PI) / 360);
    const w = h * Math.max(0.5, this.camera.aspect);
    this.skyPlaneFrom.scale.set(w * 1.05, h * 1.05, 1);
    this.skyPlaneTo.scale.set(w * 1.05, h * 1.05, 1);
  }

  /**
   * Builds reusable atmospheric depth veil planes driven by whichever theme is active.
   */
  private buildDreamscapeAtmosphere(): void {
    const veils = BACKGROUND_THEMES[0].veils3d;
    this.cloudPhases = [];
    for (let i = 0; i < veils.length; i++) {
      const v = veils[i];
      const mat = new THREE.MeshBasicMaterial({
        map: this.dreamCloudTex,
        color: v.colorHex,
        transparent: true,
        opacity: v.opacity,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedWashPlaneGeo, mat);
      mesh.position.set(v.x, v.y, v.z);
      mesh.scale.set(v.w, v.h, 1);
      this.atmosphereGroup.add(mesh);
      this.cloudPhases.push(i * 1.15);
    }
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
    this.updateSkyPlaneScale();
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

    this.dustPoints.position.set(fx, fy, 0);
    this.rainLines.position.set(fx, fy, 0);
    this.atmosphereGroup.position.set(fx * 0.9, fy * 0.9, 0);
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

  private getBarGeometry(halfLen: number, halfThick: number, depth: number): THREE.ExtrudeGeometry {
    const qLen = Math.round(halfLen * 2);
    const qThick = Math.round(halfThick * 2);
    const key = `${qLen}_${qThick}_${depth}`;
    const existing = this.barGeoCache.get(key);
    if (existing) return existing;

    const shape = makePillShape(qLen * 0.5, qThick * 0.5);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 1.8,
      bevelThickness: 2.4,
      curveSegments: 12,
    });
    geo.translate(0, 0, -depth * 0.5);
    this.barGeoCache.set(key, geo);
    return geo;
  }

  private getCoreGeometry(halfLen: number): THREE.BoxGeometry {
    const qLen = Math.max(10, Math.round(halfLen * 1.24));
    const key = `core_${qLen}`;
    const existing = this.coreGeoCache.get(key);
    if (existing) return existing;
    const geo = new THREE.BoxGeometry(qLen, 2.5, 1.4);
    this.coreGeoCache.set(key, geo);
    return geo;
  }

  /* -------------------------------------------------------------- */
  /*  Scene sync                                                    */
  /* -------------------------------------------------------------- */

  private syncBars(bars: BarPiece[], selectedId: string | null): void {
    const alive = new Set<string>();
    for (const bar of bars) {
      alive.add(bar.id);
      const dx = bar.bx - bar.ax;
      const dy = bar.by - bar.ay;
      const len = Math.max(16, Math.hypot(dx, dy));
      const halfLen = len * 0.5;
      const spec = MATERIALS[bar.material];
      const halfThick = spec.thickness * 0.5;
      const depth = bar.material === "bass" ? 20 : 15;
      const angle = Math.atan2(dy, dx);
      const midX = (bar.ax + bar.bx) * 0.5;
      const midY = (bar.ay + bar.by) * 0.5;
      const flex = bar.flexOffset ?? 0;

      const rawGlow = bar.glow ?? 0;
      const flexGlow = Math.min(1, Math.abs(flex) * 0.14);
      const bulb = bar.silent ? 0 : Math.max(rawGlow, flexGlow);
      const bulbEase = bulb > 0 ? Math.pow(bulb, 0.66) : 0;
      const qLen = Math.round(len);

      let entry = this.barMeshes.get(bar.id);
      if (!entry) {
        const group = new THREE.Group();
        const baseMat = (bar.silent ? this.silentMaterial : this.barMaterials[bar.material]).clone();
        const body = new THREE.Mesh(this.getBarGeometry(halfLen, halfThick, depth), baseMat);
        body.castShadow = true;
        body.receiveShadow = true;

        const coreMat = new THREE.MeshBasicMaterial({
          color: CORE_COLORS[bar.material],
          transparent: true,
          opacity: bar.silent ? 0 : 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const core = new THREE.Mesh(this.getCoreGeometry(halfLen), coreMat);
        core.position.set(0, 0, depth * 0.5 + 2.6);

        const waveSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.softDot,
            color: 0xeae4e8,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        waveSprite.position.set(0, 0, depth * 0.5 + 3.2);
        waveSprite.scale.set(22, 16, 1);

        const wallWash = this.makeWallWashMesh(BAR_WALL_LIGHT_COLORS[bar.material]);
        this.scene.add(wallWash);

        const pinA = new THREE.Mesh(this.sharedPinGeo, this.pinMaterial);
        pinA.rotation.x = Math.PI * 0.5;
        const pinB = new THREE.Mesh(this.sharedPinGeo, this.pinMaterial);
        pinB.rotation.x = Math.PI * 0.5;

        group.add(body, core, waveSprite, pinA, pinB);
        this.scene.add(group);
        entry = {
          group,
          body,
          core,
          waveSprite,
          wallWash,
          pinA,
          pinB,
          material: bar.material,
          silent: !!bar.silent,
          cachedLen: -1,
          phase: hashPhase(bar.id),
        };
        this.barMeshes.set(bar.id, entry);
      }

      if (entry.cachedLen !== qLen || entry.material !== bar.material || entry.silent !== !!bar.silent) {
        entry.body.geometry = this.getBarGeometry(halfLen, halfThick, depth);
        entry.core.geometry = this.getCoreGeometry(halfLen);
        entry.core.position.z = depth * 0.5 + 2.6;
        entry.waveSprite.position.z = depth * 0.5 + 3.2;
        const pinX = Math.max(4, halfLen - 8);
        entry.pinA.position.set(-pinX, 0, depth * 0.5 + 2.2);
        entry.pinB.position.set(pinX, 0, depth * 0.5 + 2.2);
        if (entry.material !== bar.material || entry.silent !== !!bar.silent) {
          const srcMat = bar.silent ? this.silentMaterial : this.barMaterials[bar.material];
          (entry.body.material as THREE.MeshPhysicalMaterial).copy(srcMat);
          (entry.core.material as THREE.MeshBasicMaterial).color.setHex(CORE_COLORS[bar.material]);
          (entry.wallWash.material as THREE.MeshBasicMaterial).color.setHex(
            BAR_WALL_LIGHT_COLORS[bar.material]
          );
        }
        entry.cachedLen = qLen;
        entry.material = bar.material;
        entry.silent = !!bar.silent;
      }

      const isSel = selectedId === bar.id;
      const bodyMat = entry.body.material as THREE.MeshPhysicalMaterial;
      if (!bar.silent) {
        this.tmpColorA.setHex(BAR_REST_COLORS[bar.material]);
        this.tmpColorB.setHex(BAR_LIT_COLORS[bar.material]);
        bodyMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulbEase * 0.78);

        bodyMat.emissive.setHex(BAR_EMISSIVE_COLORS[bar.material]);
        bodyMat.emissiveIntensity = isSel
          ? Math.max(0.32, 0.04 + bulbEase * 0.85)
          : 0.03 + bulbEase * 0.85;
      } else {
        bodyMat.emissive.setHex(0xc5a77c);
        bodyMat.emissiveIntensity = isSel ? 0.25 : 0.02;
      }

      const coreMat = entry.core.material as THREE.MeshBasicMaterial;
      coreMat.opacity = bar.silent ? 0 : 0.14 + bulbEase * 0.44;

      // Soft pearl highlight gliding gently along the bar surface on musical activation
      const waveMat = entry.waveSprite.material as THREE.SpriteMaterial;
      if (!bar.silent && bulbEase > 0.02) {
        entry.waveSprite.visible = true;
        const travel = 1 - Math.min(1, rawGlow);
        entry.waveSprite.position.x = (-0.75 + travel * 1.5) * halfLen * 0.85;
        waveMat.opacity = Math.sin(Math.min(1, bulbEase) * Math.PI) * 0.56;
      } else {
        entry.waveSprite.visible = false;
      }

      // Soft, restrained backwall glow (zero blinding spotlights)
      const washMat = entry.wallWash.material as THREE.MeshBasicMaterial;
      if (!bar.silent && bulbEase > 0.02) {
        entry.wallWash.visible = true;
        entry.wallWash.position.set(midX, -midY, BACKWALL_Z + 0.9);
        entry.wallWash.rotation.z = -angle;
        const wx = Math.max(150, len * 2.4) * (0.85 + bulbEase * 0.2);
        const wy = Math.max(120, len * 1.8) * (0.85 + bulbEase * 0.2);
        entry.wallWash.scale.set(wx, wy, 1);
        washMat.opacity = bulbEase * 0.2;

        this.activeLampCandidates.push({
          x: midX,
          y: -midY,
          color: BAR_WALL_LIGHT_COLORS[bar.material],
          power: bulbEase * 1.8,
          radius: 260,
        });
      } else {
        entry.wallWash.visible = false;
      }

      const bob = Math.sin(this.clock * 1.3 + entry.phase) * 0.9;
      entry.group.position.set(midX, -midY - flex * 0.55, (isSel ? 5 : 0) + bob);
      entry.group.rotation.z = -angle;
      entry.group.scale.set(1 + flexGlow * 0.025, 1 - flexGlow * 0.14, 1 + bulbEase * 0.04);
    }

    for (const [id, entry] of this.barMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.wallWash);
        (entry.body.material as THREE.Material).dispose();
        (entry.core.material as THREE.Material).dispose();
        (entry.waveSprite.material as THREE.Material).dispose();
        (entry.wallWash.material as THREE.Material).dispose();
        this.barMeshes.delete(id);
      }
    }
  }

  private syncBumpers(bumpers: BumperPiece[]): void {
    const alive = new Set<string>();
    for (const bmp of bumpers) {
      alive.add(bmp.id);
      let entry = this.bumperMeshes.get(bmp.id);
      if (!entry) {
        const group = new THREE.Group();
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(bmp.radius, bmp.radius * 1.05, 14, 32),
          new THREE.MeshPhysicalMaterial({
            color: 0x32364a,
            roughness: 0.34,
            metalness: 0.62,
            clearcoat: 0.36,
          })
        );
        collar.rotation.x = Math.PI * 0.5;
        collar.castShadow = true;

        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(Math.max(6, bmp.radius - 3.4), 28, 18),
          new THREE.MeshPhysicalMaterial({
            color: 0x5c506d,
            roughness: 0.24,
            clearcoat: 0.85,
            clearcoatRoughness: 0.1,
            emissive: new THREE.Color(0xc5a77c),
            emissiveIntensity: 0.04,
          })
        );
        dome.position.z = 5;
        dome.scale.set(1, 1, 0.58);
        dome.castShadow = true;

        const ringTube = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(7, bmp.radius - 1.8), 1.0, 10, 36),
          new THREE.MeshBasicMaterial({
            color: 0xc5a77c,
            transparent: true,
            opacity: 0.28,
          })
        );
        ringTube.position.z = 6.2;

        const wallWash = this.makeWallWashMesh(0xc5a77c);
        this.scene.add(wallWash);

        group.add(collar, dome, ringTube);
        this.scene.add(group);
        entry = { group, collar, dome, ringTube, wallWash };
        this.bumperMeshes.set(bmp.id, entry);
      }

      const pulse = bmp.pulse ?? 0;
      const bulb = pulse > 0 ? Math.pow(pulse, 0.72) : 0;
      const p = 1 + pulse * 0.08;
      entry.group.position.set(bmp.x, -bmp.y, 0);
      entry.group.scale.set(p, p, 1 - pulse * 0.14);

      const domeMat = entry.dome.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(0x5c506d);
      this.tmpColorB.setHex(0xd8be98);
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
          color: 0xc5a77c,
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
    const alive = new Set<string>();
    for (const spl of splitters) {
      alive.add(spl.id);
      let entry = this.splitterMeshes.get(spl.id);
      if (!entry) {
        const group = new THREE.Group();
        const geo = new THREE.OctahedronGeometry(spl.radius * 0.95, 0);
        geo.scale(1.3, 0.72, 0.85);
        const crystal = new THREE.Mesh(
          geo,
          new THREE.MeshPhysicalMaterial({
            color: 0x89819f,
            roughness: 0.1,
            metalness: 0.08,
            clearcoat: 0.95,
            sheen: 0.8,
            sheenColor: new THREE.Color(0xd4ced1),
            emissive: new THREE.Color(0x89819f),
            emissiveIntensity: 0.06,
            transparent: true,
            opacity: 0.86,
          })
        );
        crystal.castShadow = true;

        const wallWash = this.makeWallWashMesh(0xb5b0bd);
        this.scene.add(wallWash);

        group.add(crystal);
        this.scene.add(group);
        entry = { group, crystal, wallWash };
        this.splitterMeshes.set(spl.id, entry);
      }
      const pulse = spl.pulse ?? 0;
      const bulb = pulse > 0 ? Math.pow(pulse, 0.72) : 0;
      const p = 1 + pulse * 0.1;
      entry.group.position.set(spl.x, -spl.y, 2);
      entry.group.scale.set(p, p, p);
      entry.crystal.rotation.y += dt * 0.75;

      const cMat = entry.crystal.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(0x89819f);
      this.tmpColorB.setHex(0xd4ced1);
      cMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.8);
      cMat.emissiveIntensity = 0.06 + bulb * 0.75;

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
          color: 0xb5b0bd,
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
    const alive = new Set<string>();
    for (const em of emitters) {
      alive.add(em.id);
      let entry = this.emitterMeshes.get(em.id);
      if (!entry) {
        const group = new THREE.Group();
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(14, 15, 10, 32), this.brassMat);
        bezel.rotation.x = Math.PI * 0.5;
        bezel.castShadow = true;

        const face = new THREE.Mesh(
          new THREE.CylinderGeometry(10.5, 10.5, 11.2, 32),
          new THREE.MeshPhysicalMaterial({ color: 0x191e30, roughness: 0.35, clearcoat: 0.5 })
        );
        face.rotation.x = Math.PI * 0.5;

        const spinRing = new THREE.Mesh(
          new THREE.TorusGeometry(18.5, 0.85, 8, 48, Math.PI * 1.35),
          new THREE.MeshBasicMaterial({
            color: 0xc5a77c,
            transparent: true,
            opacity: 0.5,
          })
        );
        spinRing.position.z = 3;

        const core = new THREE.Mesh(
          new THREE.SphereGeometry(4, 18, 12),
          new THREE.MeshPhysicalMaterial({
            color: 0xd4ced1,
            roughness: 0.2,
            emissive: new THREE.Color(0xc5a77c),
            emissiveIntensity: 0.22,
          })
        );
        core.position.z = 5.6;

        group.add(bezel, face, spinRing, core);
        this.scene.add(group);
        entry = { group, spinRing, core };
        this.emitterMeshes.set(em.id, entry);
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
        this.emitterMeshes.delete(id);
      }
    }
  }

  private syncRings(rings: ResonanceRing[]): void {
    const alive = new Set<string>();
    for (const r of rings) {
      alive.add(r.id);
      let entry = this.ringMeshes.get(r.id);
      if (!entry) {
        const group = new THREE.Group();
        const torus = new THREE.Mesh(
          new THREE.TorusGeometry(r.radius, 3.0, 14, 48),
          new THREE.MeshPhysicalMaterial({
            color: 0x8f785b,
            roughness: 0.3,
            metalness: 0.72,
            emissive: new THREE.Color(0xc5a77c),
            emissiveIntensity: 0.04,
          })
        );
        torus.castShadow = true;
        const core = new THREE.Mesh(
          new THREE.CircleGeometry(r.radius - 3, 36),
          new THREE.MeshBasicMaterial({
            color: 0xd4ced1,
            transparent: true,
            opacity: 0.06,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const wallWash = this.makeWallWashMesh(0xd4ced1);
        this.scene.add(wallWash);
        group.add(torus, core);
        this.scene.add(group);
        entry = { group, torus, core, wallWash };
        this.ringMeshes.set(r.id, entry);
      }
      entry.group.position.set(r.x, -r.y, 0);
      const charge = Math.max(0, Math.min(1, r.charge));
      const tMat = entry.torus.material as THREE.MeshPhysicalMaterial;
      this.tmpColorA.setHex(0x8f785b);
      this.tmpColorB.setHex(0xd4ced1);
      tMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, charge * 0.85);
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
          color: 0xd4ced1,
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

  /**
   * Dream Marble — Deep midnight-blue & smoky violet glass with soft lavender reflections,
   * small warm pearl highlight, gentle internal illumination & restrained motion trail.
   */
  private syncMarbles(marbles: Marble[], alpha: number, dt: number): void {
    const alive = new Set<number>();
    for (const m of marbles) {
      alive.add(m.id);
      let entry = this.marbleMeshes.get(m.id);
      if (!entry) {
        const group = new THREE.Group();
        const sphere = new THREE.Mesh(this.sharedMarbleGeo, this.marbleMat);
        sphere.castShadow = true;
        sphere.receiveShadow = true;

        const innerCore = new THREE.Mesh(this.marbleCoreGeo, this.marbleCoreMat.clone());
        innerCore.position.set(1.1, -1.1, 0);

        const specDot = new THREE.Mesh(this.marbleSpecGeo, this.marbleSpecMat);
        specDot.position.set(-2.6, 2.7, 5.2);

        const rimSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.softDot,
            color: 0xb5b0bd,
            transparent: true,
            opacity: 0.22,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        rimSprite.scale.set(22, 22, 1);

        // Restrained motion trail line (up to 9 points)
        const maxPts = 9;
        const posArr = new Float32Array(maxPts * 3);
        const colArr = new Float32Array(maxPts * 3);
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
        trailGeo.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
        const trailLine = new THREE.Line(
          trailGeo,
          new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        trailLine.frustumCulled = false;
        this.scene.add(trailLine);

        group.add(innerCore, sphere, specDot, rimSprite);
        this.scene.add(group);
        entry = { group, sphere, innerCore, specDot, rimSprite, trailLine };
        this.marbleMeshes.set(m.id, entry);
      }

      const ix = m.prevX + (m.x - m.prevX) * alpha;
      const iy = m.prevY + (m.y - m.prevY) * alpha;
      entry.group.position.set(ix, -iy, 2);

      const sScale = m.radius / 8;
      const pulse = Math.max(0, Math.min(1, m.squash ?? 0));
      entry.sphere.scale.setScalar(sScale);
      entry.sphere.rotation.z -= (m.vx * dt) / Math.max(4, m.radius);
      entry.innerCore.scale.setScalar(sScale * (1 + pulse * 0.08));
      (entry.innerCore.material as THREE.MeshBasicMaterial).opacity = 0.54 + pulse * 0.28;
      entry.specDot.scale.setScalar(sScale);
      entry.rimSprite.scale.setScalar(sScale * (21 + pulse * 5));
      (entry.rimSprite.material as THREE.SpriteMaterial).opacity = 0.2 + pulse * 0.22;

      // Update restrained motion trail
      const pts = m.trail;
      const count = Math.min(9, pts.length + 1);
      const posAttr = entry.trailLine.geometry.getAttribute("position") as THREE.BufferAttribute;
      const colAttr = entry.trailLine.geometry.getAttribute("color") as THREE.BufferAttribute;
      if (count >= 2) {
        entry.trailLine.visible = true;
        const startIdx = Math.max(0, pts.length - 8);
        for (let i = 0; i < count; i++) {
          const isHead = i === count - 1;
          const p = isHead ? { x: ix, y: iy } : pts[startIdx + i];
          const frac = i / Math.max(1, count - 1);
          posAttr.setXYZ(i, p.x, -p.y, 1.5);
          // Fade from dark midnight -> Moon Lavender #89819F -> Soft Pearl #D4CED1
          const rCol = (0.12 + frac * 0.72) * frac;
          const gCol = (0.13 + frac * 0.68) * frac;
          const bCol = (0.22 + frac * 0.62) * frac;
          colAttr.setXYZ(i, rCol, gCol, bCol);
        }
        entry.trailLine.geometry.setDrawRange(0, count);
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      } else {
        entry.trailLine.visible = false;
      }
    }

    for (const [id, entry] of this.marbleMeshes.entries()) {
      if (!alive.has(id)) {
        this.scene.remove(entry.group);
        this.scene.remove(entry.trailLine);
        (entry.innerCore.material as THREE.Material).dispose();
        (entry.rimSprite.material as THREE.Material).dispose();
        entry.trailLine.geometry.dispose();
        (entry.trailLine.material as THREE.Material).dispose();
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

  private applyThemeState3D(state: ThemeTransitionState, dt: number): void {
    const { fromTheme, toTheme, blend, isTransitioning } = state;

    // 1. Crossfade camera-locked sky backdrop planes
    const fromMat = this.skyPlaneFrom.material as THREE.MeshBasicMaterial;
    const toMat = this.skyPlaneTo.material as THREE.MeshBasicMaterial;
    const texFrom = this.getBackdropTexture(fromTheme.id);
    if (fromMat.map !== texFrom) {
      fromMat.map = texFrom;
      fromMat.needsUpdate = true;
    }
    if (isTransitioning) {
      const texTo = this.getBackdropTexture(toTheme.id);
      if (toMat.map !== texTo) {
        toMat.map = texTo;
        toMat.needsUpdate = true;
      }
      this.skyPlaneTo.visible = true;
      toMat.opacity = blend;
    } else {
      this.skyPlaneTo.visible = false;
      toMat.opacity = 0;
    }

    // 2. Smoothly interpolate 3D lighting rig & exposure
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

    // 3. Interpolate & gently animate Layer 2/3 atmospheric veils
    const driftSpeed = lerpNum(fromTheme.driftSpeed, toTheme.driftSpeed);
    const driftAmp = lerpNum(fromTheme.driftAmpMultiplier, toTheme.driftAmpMultiplier);
    const clouds = this.atmosphereGroup.children;
    for (let i = 0; i < clouds.length; i++) {
      const fv = fromTheme.veils3d[i];
      const tv = toTheme.veils3d[i];
      const mesh = clouds[i] as THREE.Mesh;
      if (!fv || !tv) continue;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      lerpColor(mat.color, fv.colorHex, tv.colorHex);
      mat.opacity = lerpNum(fv.opacity, tv.opacity);
      const bx = lerpNum(fv.x, tv.x);
      const by = lerpNum(fv.y, tv.y);
      const bw = lerpNum(fv.w, tv.w);
      const bh = lerpNum(fv.h, tv.h);
      const phase = this.cloudPhases[i] ?? i;
      const ampX = (16 + (i % 3) * 8) * driftAmp;
      const ampY = (10 + (i % 2) * 8) * driftAmp;
      mesh.position.set(
        bx + Math.sin(this.clock * 0.09 * driftSpeed + phase) * ampX,
        by + Math.cos(this.clock * 0.07 * driftSpeed + phase) * ampY,
        lerpNum(fv.z, tv.z)
      );
      mesh.scale.set(bw, bh, 1);
    }

    // 4. Update Layer 4 independent floating particles or subtle rain streaks
    const activeTheme: BackgroundThemeConfig = blend >= 0.5 ? toTheme : fromTheme;
    const fp = fromTheme.particles;
    const tp = toTheme.particles;
    const dustMat = this.dustPoints.material as THREE.PointsMaterial;
    lerpColor(dustMat.color, fp.primaryHex, tp.primaryHex);
    dustMat.size = lerpNum(fp.size3d, tp.size3d);

    const rainWeight =
      (fp.mode === "rain" ? 1 - blend : 0) + (tp.mode === "rain" ? blend : 0);
    const dustWeight = 1 - rainWeight * 0.7;

    dustMat.opacity = lerpNum(fp.opacity3d, tp.opacity3d) * dustWeight;
    const activeCount = Math.min(
      this.MAX_DUST_COUNT,
      Math.max(1, Math.round(lerpNum(fp.count3d, tp.count3d)))
    );
    (this.dustPoints.geometry as THREE.BufferGeometry).setDrawRange(0, activeCount);

    const vxMin = lerpNum(fp.velX[0], tp.velX[0]);
    const vxMax = lerpNum(fp.velX[1], tp.velX[1]);
    const vyMin = lerpNum(fp.velY[0], tp.velY[0]);
    const vyMax = lerpNum(fp.velY[1], tp.velY[1]);
    const pMode = activeTheme.particles.mode;

    for (let i = 0; i < activeCount; i++) {
      const ix = i * 3;
      const j0 = this.dustJitter[i * 2];
      const j1 = this.dustJitter[i * 2 + 1];
      let vx = vxMin + (vxMax - vxMin) * j0;
      let vy = (vyMin + (vyMax - vyMin) * (1 - j0)) * j1;
      if (pMode === "bubbles" || pMode === "fireflies") {
        vx += Math.sin(this.clock * 0.65 + i) * 2.8;
      } else if (pMode !== "rain") {
        vx += Math.sin(this.clock * 0.4 + i) * 1.2;
      }
      this.dustPos[ix] += vx * dt;
      this.dustPos[ix + 1] += vy * dt;
      if (this.dustPos[ix + 1] > 525) this.dustPos[ix + 1] = -525;
      if (this.dustPos[ix + 1] < -525) this.dustPos[ix + 1] = 525;
      if (this.dustPos[ix] > 725) this.dustPos[ix] = -725;
      if (this.dustPos[ix] < -725) this.dustPos[ix] = 725;
    }
    (this.dustPoints.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;

    if (rainWeight > 0.02) {
      this.rainLines.visible = true;
      this.rainMat.opacity = rainWeight * 0.14;
      for (let i = 0; i < this.RAIN_COUNT; i++) {
        const bx = this.rainBasePos[i * 3] - dt * 36;
        const by = this.rainBasePos[i * 3 + 1] - dt * 128;
        const bz = this.rainBasePos[i * 3 + 2];
        const nx = bx < -750 ? bx + 1500 : bx;
        const ny = by < -550 ? by + 1100 : by;
        this.rainBasePos[i * 3] = nx;
        this.rainBasePos[i * 3 + 1] = ny;
        this.rainPos[i * 6] = nx;
        this.rainPos[i * 6 + 1] = ny;
        this.rainPos[i * 6 + 2] = bz;
        this.rainPos[i * 6 + 3] = nx - 4.8;
        this.rainPos[i * 6 + 4] = ny - 17;
        this.rainPos[i * 6 + 5] = bz;
      }
      (this.rainLines.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }
  }

  /* -------------------------------------------------------------- */
  /*  Curved Dual-Support Rails                                     */
  /* -------------------------------------------------------------- */

  private syncRails(rails: TransferRailPiece[], selectedId: string | null): void {
    const alive = new Set<string>();
    for (const rail of rails) {
      alive.add(rail.id);
      const rSpacing = Math.max(9, Math.min(14.5, rail.railSpacing || 12.8));
      const bSpacing = Math.max(24, Math.min(96, rail.bridgeSpacing || 52));
      const sig = `${rail.variant}_${rail.armLength.toFixed(1)}_${rail.openingAngle.toFixed(1)}_${rail.curvature.toFixed(2)}_${rail.slopeBias.toFixed(2)}_${rSpacing.toFixed(1)}_${bSpacing.toFixed(0)}_${rail.flipped ? 1 : 0}`;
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
      this.tmpColorA.setHex(0x43465a);
      this.tmpColorB.setHex(0x7c748d);
      wallMat.color.copy(this.tmpColorA).lerp(this.tmpColorB, bulb * 0.72);
      wallMat.emissive.setHex(isSel ? 0xc5a77c : 0x89819f);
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
    selectedId: string | null
  ): void {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.clock += dt;
    this.activeLampCandidates.length = 0;

    this.currentThemeState = backgroundThemeManager.getFrameState(now);
    this.updateCamera(cameraState);
    this.applyThemeState3D(this.currentThemeState, dt);
    this.syncRails(world.rails ?? [], selectedId);
    this.syncBars(world.bars, selectedId);
    this.syncBumpers(world.bumpers);
    this.syncSplitters(world.splitters, dt);
    this.syncEmitters(world.emitters, dt);
    this.syncRings(world.rings);
    this.syncMarbles(world.marbles, alpha, dt);
    this.syncLampLights();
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

    // 1. Ghost prediction ribbons
    if (opts.showGhost && opts.ghostBranches.length > 0) {
      for (const branch of opts.ghostBranches) {
        if (branch.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = "rgba(181, 176, 189, 0.28)";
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
        ctx.font = `600 10px ${FONTS.mono}`;
        ctx.fillStyle =
          bulb > 0.06
            ? LABEL_LIT_CSS[bar.material]
            : "rgba(181, 176, 189, 0.52)";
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
      ctx.strokeStyle = LABEL_LIT_CSS[db.material];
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
    this.marbleCoreGeo.dispose();
    this.marbleSpecGeo.dispose();
    this.sharedPinGeo.dispose();
    this.sharedRailCapGeo.dispose();
    this.sharedBridgeGeo.dispose();
    this.sharedWashPlaneGeo.dispose();
    this.marbleMat.dispose();
    this.marbleCoreMat.dispose();
    this.marbleSpecMat.dispose();
    this.brassMat.dispose();
    this.silentMaterial.dispose();
    this.pinMaterial.dispose();
    this.railGraphiteMat.dispose();
    this.railChampagneMat.dispose();
    Object.values(this.barMaterials).forEach((m) => m.dispose());
    for (const entry of this.barMeshes.values()) {
      (entry.body.material as THREE.Material).dispose();
      (entry.core.material as THREE.Material).dispose();
      (entry.waveSprite.material as THREE.Material).dispose();
      (entry.wallWash.material as THREE.Material).dispose();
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
      (entry.innerCore.material as THREE.Material).dispose();
      (entry.rimSprite.material as THREE.Material).dispose();
      entry.trailLine.geometry.dispose();
      (entry.trailLine.material as THREE.Material).dispose();
    }
    this.atmosphereGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        (obj.material as THREE.Material).dispose();
      }
    });
    this.dustPoints.geometry.dispose();
    (this.dustPoints.material as THREE.Material).dispose();
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    (this.skyPlaneFrom.material as THREE.Material).dispose();
    (this.skyPlaneTo.material as THREE.Material).dispose();
    for (const tex of this.backdropCache.values()) tex.dispose();
    this.backdropCache.clear();
    this.shadowPlane.geometry.dispose();
    (this.shadowPlane.material as THREE.Material).dispose();
    this.dreamCloudTex.dispose();
    this.wallWashTex.dispose();
    this.envTexture.dispose();
    this.softDot.dispose();
    this.renderer.dispose();
  }
}

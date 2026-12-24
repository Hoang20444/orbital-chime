import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MelodicInstrumentId } from "./audio/instruments/types.ts";
import { lengthToNote } from "./audio/scales.ts";
import { synthEngine } from "./audio/synthEngine.ts";
import { rhythmEngine } from "./music/rhythm/rhythmSingleton.ts";
import { BarInspectorPill } from "./components/BarInspectorPill.tsx";
import { DockBar } from "./components/DockBar.tsx";
import { RailInspectorPill } from "./components/RailInspectorPill.tsx";
import { SongStudioModal } from "./components/SongStudioModal.tsx";
import { BackgroundGalleryModal } from "./components/BackgroundGalleryModal.tsx";
import { InstrumentStyleModal } from "./components/InstrumentStyleModal.tsx";
import {
  StemMixerSheet,
  type StemChannelInfo,
  type StemChannelState,
} from "./components/StemMixerSheet.tsx";
import { CommunityLaunchModal } from "./components/CommunityLaunchModal.tsx";
import { ShowcaseOverlay } from "./components/ShowcaseOverlay.tsx";
import { TopBar } from "./components/TopBar.tsx";
import { backgroundThemeManager } from "./theme/BackgroundThemeManager.ts";
import {
  isValidBackgroundThemeId,
  type BackgroundThemeId,
} from "./theme/backgroundThemes.ts";
import {
  createWorldReactiveState,
  decayWorldReactiveState,
  getWorldMechanic,
  recordWorldReactiveHit,
} from "./theme/worldMechanics.ts";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  auth,
  formatAuthError,
  resolveGoogleRedirectResult,
  signInWithGoogle,
  signOutUser,
} from "./firebase.ts";
import {
  getCreatorPersonalSongById,
  isVerifiedCreatorEmail,
} from "./data/creatorPersonalSongs.ts";
import {
  deleteUserSongCloud,
  ensureUserWorkspaceAndCreatorPack,
  fetchUserSongsCloud,
  upsertUserSongCloud,
  type UserSongSource,
} from "./music/userSongsCloud.ts";
import {
  deleteCustomSong,
  draftToMarbleSongDef,
  loadCustomSongs,
  saveCustomSong,
  type CustomSongDraft,
} from "./music/customSongsStore.ts";
import { MARBLE_SONGS } from "./data/marbleSongs.ts";
import { SANDBOX_PRESETS } from "./data/presets.ts";
import {
  computeSongOneLoopTicks,
  sculptMarbleSong,
  SONG_LEAD_IN_TICKS,
} from "./music/MarbleSongSculptor.ts";
import {
  deleteOriginalAudioLocal,
  getBundledOriginalAudioMode,
  getCachedOriginalAudio,
  loadOriginalAudioLocal,
  updateOriginalAudioModeLocal,
  type LoadedOriginalAudio,
  type OriginalAudioMode,
} from "./music/originalAudioStore.ts";
import {
  cancelActiveSongSculpt,
  sculptMarbleSongAsync,
} from "./music/sculptAsync.ts";
import {
  DEFAULT_BAR_SPACING_SCALE,
  DEFAULT_FALL_SPEED_SCALE,
  getSongMotionSettings,
  MAX_BAR_SPACING_SCALE,
  MAX_FALL_SPEED_SCALE,
  MIN_BAR_SPACING_SCALE,
  MIN_FALL_SPEED_SCALE,
  resetSongMotionSettings,
  setSongMotionSettings,
  subscribeSongMotion,
  type SongMotionSettings,
} from "./engine/physicsTuning.ts";
import {
  barLength,
  closestPointOnSegment,
  distSq,
  FIXED_DT,
  simulateGhostPath,
  stepFixed,
} from "./engine/physics.ts";
import {
  instrumentStyleManager,
  parseStyleSelectionFromHash,
} from "./theme/instrumentStyles.ts";
import {
  computeViewport,
  renderWorld,
  screenToWorld,
  type CameraState,
  type ViewportTransform,
} from "./engine/renderer.ts";
import { OrbitalRenderer3D } from "./engine/renderer3d.ts";
import {
  applyEditableSnapshot,
  cloneEditableSnapshot,
  decodeSandboxShareHash,
  encodeSandboxShareHash,
  type EditableSnapshot,
} from "./engine/serializer.ts";
import { buildRailGeometry } from "./engine/railGeometry.ts";
import type {
  BarPiece,
  MaterialType,
  ScaleId,
  ToolType,
  TransferRailPiece,
  WorldState,
} from "./engine/types.ts";
import { createWorldFromPreset } from "./engine/worldFactory.ts";
import { I18N, type Locale } from "./i18n.ts";
import { STAGE_H, STAGE_W, TOKENS } from "./theme/tokens.ts";

function isMaterialTool(tool: ToolType): tool is MaterialType {
  return (
    tool === "marimba" ||
    tool === "brass" ||
    tool === "ceramic" ||
    tool === "bass"
  );
}

type DragState =
  | { kind: "none" }
  | {
    kind: "draw_bar";
    ax: number;
    ay: number;
    bx: number;
    by: number;
    material: MaterialType;
    lastDegree: number;
  }
  | {
    kind: "move_bar";
    id: string;
    startWorldX: number;
    startWorldY: number;
    origAx: number;
    origAy: number;
    origBx: number;
    origBy: number;
    snapshotBefore: EditableSnapshot;
  }
  | {
    kind: "drag_end";
    id: string;
    end: "a" | "b";
    lastDegree: number;
    snapshotBefore: EditableSnapshot;
  }
  | {
    kind: "move_circle";
    targetType: "bumper" | "splitter" | "emitter";
    id: string;
    snapshotBefore: EditableSnapshot;
  }
  | {
    kind: "move_rail";
    id: string;
    startWorldX: number;
    startWorldY: number;
    origX: number;
    origY: number;
    snapshotBefore: EditableSnapshot;
  }
  | {
    kind: "drag_rail_handle";
    id: string;
    end: "entry" | "exit";
    origRot: number;
    origStartAngle: number;
    snapshotBefore: EditableSnapshot;
  }
  | {
    kind: "pan_camera";
    startClientX: number;
    startClientY: number;
    origFocusX: number;
    origFocusY: number;
  };

function clampToWorkspace(
  x: number,
  y: number,
  vp: ViewportTransform,
  pad = 20
): { x: number; y: number } {
  const minX = vp.worldMinX + pad;
  const maxX = vp.worldMaxX - pad;
  const minY = vp.worldMinY + pad;
  const maxY = vp.worldMaxY - pad;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

const DEFAULT_SONG = MARBLE_SONGS[0];
const SONG_AUTO_ZOOM_DESKTOP = 1.40;
const SONG_AUTO_ZOOM_MOBILE = 1.56;
const SONG_AUTO_ZOOM_DUET_PORTRAIT = 1.36;
const getSongAutoZoom = (mobile: boolean, duetPortrait = false): number =>
  duetPortrait
    ? SONG_AUTO_ZOOM_DUET_PORTRAIT
    : mobile
      ? SONG_AUTO_ZOOM_MOBILE
      : SONG_AUTO_ZOOM_DESKTOP;

export const App: React.FC = () => {
  const [locale, setLocale] = useState<Locale>("en");
  const [mode, setMode] = useState<"songs" | "create">(() =>
    window.location.hash.startsWith("#s=") ||
      window.location.hash.startsWith("#preset=") ||
      window.location.hash.startsWith("#studio=")
      ? "create"
      : "songs"
  );
  const [presetId, setPresetId] = useState(SANDBOX_PRESETS[0].id);
  const [activeSongId, setActiveSongId] = useState<string | null>(() =>
    window.location.hash.startsWith("#s=") ||
      window.location.hash.startsWith("#preset=") ||
      window.location.hash.startsWith("#studio=")
      ? null
      : DEFAULT_SONG.id
  );
  const activeSongIdRef = useRef<string | null>(null);
  activeSongIdRef.current = activeSongId;
  const [activeSongTimbre, setActiveSongTimbre] = useState<
    MelodicInstrumentId | undefined
  >(undefined);
  const activeSongTimbreRef = useRef<MelodicInstrumentId | undefined>(undefined);
  activeSongTimbreRef.current = activeSongTimbre;
  const [activeBackingMode, setActiveBackingMode] =
    useState<OriginalAudioMode | null>(null);
  const activeBackingModeRef = useRef<OriginalAudioMode | null>(null);
  activeBackingModeRef.current = activeBackingMode;
  const backingRestartFlagRef = useRef<boolean>(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const authUserRef = useRef<User | null>(null);
  authUserRef.current = authUser;
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [customSongs, setCustomSongs] = useState<CustomSongDraft[]>(() =>
    loadCustomSongs()
  );
  const customSongsRef = useRef(customSongs);
  customSongsRef.current = customSongs;
  const [songMotion, setSongMotion] = useState<SongMotionSettings>(() =>
    getSongMotionSettings()
  );
  const [motionPanelOpen, setMotionPanelOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(() =>
    window.location.hash.startsWith("#studio=")
  );
  const [studioDraft, setStudioDraft] = useState<CustomSongDraft | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(() => {
    if (window.location.hash.length > 1 && !window.location.hash.startsWith("#s=")) {
      return new URLSearchParams(window.location.hash.slice(1)).get("gallery") === "1";
    }
    return false;
  });
  const galleryOpenRef = useRef(galleryOpen);
  galleryOpenRef.current = galleryOpen;
  const [styleModalOpen, setStyleModalOpen] = useState(() => {
    if (window.location.hash.length > 1 && !window.location.hash.startsWith("#s=")) {
      return new URLSearchParams(window.location.hash.slice(1)).get("styleModal") === "1";
    }
    return false;
  });
  const styleModalOpenRef = useRef(styleModalOpen);
  styleModalOpenRef.current = styleModalOpen;
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const shareModalOpenRef = useRef(shareModalOpen);
  shareModalOpenRef.current = shareModalOpen;
  const [activeStyleAccentHex, setActiveStyleAccentHex] = useState(() =>
    instrumentStyleManager.getActiveAccentHex()
  );
  const [activeBarStyle, setActiveBarStyle] = useState(
    () => instrumentStyleManager.getActiveSelection().barStyle
  );
  const [activeBgAccentHex, setActiveBgAccentHex] = useState(
    () => backgroundThemeManager.getEffectiveTheme().accentHex
  );
  const [activeWorldId, setActiveWorldId] = useState<BackgroundThemeId>(
    () => backgroundThemeManager.getEffectiveTheme().id
  );
  const activeWorldIdRef = useRef<BackgroundThemeId>(activeWorldId);
  activeWorldIdRef.current = activeWorldId;
  const [worldPhysicsEnabled, setWorldPhysicsEnabled] = useState<boolean>(() => {
    if (window.location.hash.length > 1 && !window.location.hash.startsWith("#s=")) {
      const wf = new URLSearchParams(window.location.hash.slice(1)).get("worldfx");
      if (wf === "1") return true;
      if (wf === "0") return false;
    }
    if (window.location.hash.startsWith("#song=")) {
      return false;
    }
    return (
      window.location.hash.startsWith("#s=") ||
      window.location.hash.startsWith("#preset=") ||
      window.location.hash.startsWith("#studio=")
    );
  });
  const worldPhysicsEnabledRef = useRef(worldPhysicsEnabled);
  worldPhysicsEnabledRef.current = worldPhysicsEnabled;
  const worldReactiveRef = useRef(createWorldReactiveState());
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolType>("marimba");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [showTip, setShowTip] = useState(true);
  const [scaleId, setScaleId] = useState<ScaleId>(DEFAULT_SONG.scaleId);
  const [bpm, setBpm] = useState(DEFAULT_SONG.bpm);
  const [followBall, setFollowBall] = useState(true);
  const [followMode, setFollowMode] = useState<"center" | "single">("center");
  const [autoFollowCycle, setAutoFollowCycle] = useState(false);
  const [cinematicCam, setCinematicCam] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [heroLaneMode, setHeroLaneMode] = useState<"solo" | "duet" | "full">(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      if (p.get("solo") === "1") return "solo";
      if (p.get("solo") === "0") return "full";
      if (p.get("duet") === "1") return "duet";
    }
    return "duet";
  });
  const [wallSignature, setWallSignature] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const sign = p.get("sign");
      if (sign) return sign.slice(0, 32);
    }
    return "";
  });
  const [climaxFxEnabled, setClimaxFxEnabled] = useState<boolean>(true);
  const [shortsFrameMode, setShortsFrameMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      return p.get("shorts") === "1";
    }
    return false;
  });
  const [rec16x9Mode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      return p.get("rec16x9") === "1";
    }
    return false;
  });
  const [hudIdleHidden, setHudIdleHidden] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem("orbital_chime_favorites_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === "string");
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [autoNext, setAutoNext] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("orbital_chime_autonext_v1") === "1";
    } catch {
      return false;
    }
  });
  const [loopSong, setLoopSong] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem("orbital_chime_loop_song_v1");
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const [stemMixerOpen, setStemMixerOpen] = useState(false);
  const [stemStates, setStemStates] = useState<Record<string, StemChannelState>>({});
  const [reverbAmount, setReverbAmount] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem("orbital_chime_space_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.reverb === "number") return Math.max(0, Math.min(1.5, parsed.reverb));
      }
    } catch {
      // Ignore storage errors
    }
    return 1.0;
  });
  const [delayAmount, setDelayAmount] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem("orbital_chime_space_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.delay === "number") return Math.max(0, Math.min(1.5, parsed.delay));
      }
    } catch {
      // Ignore storage errors
    }
    return 0.9;
  });
  const [graphicsQuality, setGraphicsQuality] = useState<"low" | "high">(() =>
    backgroundThemeManager.getQuality()
  );
  const graphicsQualityRef = useRef<"low" | "high">(graphicsQuality);
  graphicsQualityRef.current = graphicsQuality;
  const userForcedHighQualityRef = useRef(false);

  const [simSpeed, setSimSpeed] = useState<0.55 | 0.7 | 0.85 | 1>(1);
  const [zoomPct, setZoomPct] = useState(() => {
    const mobileInit = typeof window !== "undefined" ? window.innerWidth <= 768 : false;
    return Math.round(getSongAutoZoom(mobileInit) * 100);
  });
  const [, setUiTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3dRef = useRef<HTMLCanvasElement | null>(null);
  const renderer3dRef = useRef<OrbitalRenderer3D | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const songTimeTextRef = useRef<HTMLSpanElement | null>(null);
  const lastTimeReadoutKeyRef = useRef<string>("");
  const songElapsedTicksRef = useRef<number>(0);
  const songTotalTicksRef = useRef<number>(
    computeSongOneLoopTicks(DEFAULT_SONG.loopBeats, DEFAULT_SONG.bpm)
  );
  const autoNextTriggeringRef = useRef<boolean>(false);

  const [is3d, setIs3d] = useState(true);
  const is3dRef = useRef(is3d);
  is3dRef.current = is3d;
  const reducedMotionRef = useRef<boolean>(
    typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [cameraViewMode, setCameraViewMode] = useState<"perspective" | "front">("perspective");
  const cameraViewModeRef = useRef(cameraViewMode);
  cameraViewModeRef.current = cameraViewMode;
  const cinematicCamRef = useRef(cinematicCam);
  cinematicCamRef.current = cinematicCam;
  const favoriteIdsRef = useRef(favoriteIds);
  favoriteIdsRef.current = favoriteIds;
  const songFinishedRef = useRef<boolean>(false);
  const autoNextRef = useRef(autoNext);
  autoNextRef.current = autoNext;
  const loopSongRef = useRef(loopSong);
  loopSongRef.current = loopSong;
  const stemStatesRef = useRef(stemStates);
  stemStatesRef.current = stemStates;
  const cinemaModeRef = useRef(cinemaMode);
  cinemaModeRef.current = cinemaMode;
  const heroLaneModeRef = useRef(heroLaneMode);
  heroLaneModeRef.current = heroLaneMode;
  const wallSignatureRef = useRef(wallSignature);
  wallSignatureRef.current = wallSignature;
  const climaxFxEnabledRef = useRef(climaxFxEnabled);
  climaxFxEnabledRef.current = climaxFxEnabled;
  const shortsFrameModeRef = useRef(shortsFrameMode);
  shortsFrameModeRef.current = shortsFrameMode;
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth <= 768 : false
  );
  const [mobileEditTools, setMobileEditTools] = useState(false);
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;
  const mobileEditToolsRef = useRef(mobileEditTools);
  mobileEditToolsRef.current = mobileEditTools;
  const touchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    startFocusX: number;
    startFocusY: number;
  } | null>(null);
  const [initialWorld] = useState<WorldState>(() =>
    sculptMarbleSong(DEFAULT_SONG, { compactDuet: heroLaneMode === "duet" })
  );
  const worldRef = useRef<WorldState>(initialWorld);
  const sculptReqIdRef = useRef(0);
  const motionDebounceRef = useRef<number | null>(null);
  const bpmDebounceRef = useRef<number | null>(null);
  const undoStackRef = useRef<EditableSnapshot[]>([]);
  const redoStackRef = useRef<EditableSnapshot[]>([]);
  const dragRef = useRef<DragState>({ kind: "none" });
  const hoveredIdRef = useRef<string | null>(null);
  const vpRef = useRef<ViewportTransform>(computeViewport(1280, 720, 58, 78));
  const initialEms = worldRef.current.emitters;
  const initialFocusX =
    initialEms.length > 0 ? initialEms[0].x : STAGE_W * 0.5;
  const initialFocusY =
    initialEms.length > 0 ? initialEms[0].y + 115 : 220;
  const initialDuetPortrait =
    heroLaneMode === "duet" && (shortsFrameMode || isMobile);
  const cameraRef = useRef<CameraState>({
    zoom: getSongAutoZoom(isMobile, initialDuetPortrait),
    focusX: initialFocusX,
    focusY: initialFocusY,
  });
  const userZoomOverrideRef = useRef<boolean>(false);
  const lastAutoZoomPctRef = useRef<number>(
    Math.round(getSongAutoZoom(isMobile, initialDuetPortrait) * 100)
  );
  const followBallRef = useRef(followBall);
  const followModeRef = useRef(followMode);
  followModeRef.current = followMode;
  const singleFollowLaneIdxRef = useRef(0);
  const autoFollowCycleRef = useRef(autoFollowCycle);
  autoFollowCycleRef.current = autoFollowCycle;
  const autoFollowTimerRef = useRef(0);
  const autoFollowLaneIdxRef = useRef(0);
  const simSpeedRef = useRef(simSpeed);
  simSpeedRef.current = simSpeed;
  const followedMarbleIdRef = useRef<number | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const modeRef = useRef(mode);
  const selectedIdRef = useRef(selectedId);
  const studioOpenRef = useRef(studioOpen);

  followBallRef.current = followBall;
  isPlayingRef.current = isPlaying;
  modeRef.current = mode;
  selectedIdRef.current = selectedId;
  studioOpenRef.current = studioOpen;

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 768px)");
    const sync = () => {
      setIsMobile(mq.matches);
      if (!mq.matches) setMobileEditTools(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const t = I18N[locale];

  const syncUi = useCallback(() => {
    setUiTick((n) => n + 1);
  }, []);

  // Sync RhythmEngine BPM into current world
  useEffect(() => {
    rhythmEngine.setBpm(DEFAULT_SONG.bpm);
    const u1 = rhythmEngine.transport.subscribe((snap, reason) => {
      if (reason === "bpm") {
        worldRef.current.bpm = snap.bpm;
        synthEngine.setBpm(snap.bpm);
        setBpm(snap.bpm);
      }
    });
    return () => {
      u1();
    };
  }, []);

  useEffect(() => {
    return backgroundThemeManager.subscribe(() => {
      const eff = backgroundThemeManager.getEffectiveTheme();
      setActiveBgAccentHex(eff.accentHex);
      setActiveWorldId(eff.id);
      const nextQ = backgroundThemeManager.getQuality();
      graphicsQualityRef.current = nextQ;
      setGraphicsQuality(nextQ);
    });
  }, []);

  useEffect(() => {
    return instrumentStyleManager.subscribe(() => {
      setActiveStyleAccentHex(instrumentStyleManager.getActiveAccentHex());
      setActiveBarStyle(instrumentStyleManager.getActiveSelection().barStyle);
    });
  }, []);

  // Subscribe to OS prefers-reduced-motion preference and propagate to 3D renderer
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncReduced = () => {
      reducedMotionRef.current = mq.matches;
      renderer3dRef.current?.setReducedMotion(mq.matches);
    };
    syncReduced();
    mq.addEventListener?.("change", syncReduced);
    return () => {
      mq.removeEventListener?.("change", syncReduced);
    };
  }, []);

  // Load Create Studio or Marble Song hash if present on initial mount
  useEffect(() => {
    if (window.location.hash.startsWith("#studio=")) {
      const base = createWorldFromPreset(SANDBOX_PRESETS[0]);
      worldRef.current = base;
      synthEngine.setBpm(base.bpm);
      rhythmEngine.setBpm(base.bpm);
      setBpm(base.bpm);
      setScaleId(base.scaleId);
      setActiveSongId(null);
      setMode("create");
      cameraRef.current = { zoom: 1, focusX: STAGE_W * 0.5, focusY: STAGE_H * 0.5 };
      setZoomPct(100);
      setFollowBall(false);
      setShowTip(false);
      syncUi();
    } else if (window.location.hash.startsWith("#preset=")) {
      const hashBody = window.location.hash.slice(1);
      const params = new URLSearchParams(hashBody);
      const pid = (params.get("preset") ?? "").trim();
      const preset = SANDBOX_PRESETS.find((p) => p.id === pid);
      if (preset) {
        const w = createWorldFromPreset(preset);
        worldRef.current = w;
        setActiveSongId(null);
        setPresetId(preset.id);
        setMode("create");
        synthEngine.setBpm(w.bpm);
        rhythmEngine.setBpm(w.bpm);
        setBpm(w.bpm);
        setScaleId(w.scaleId);
        const viewParam = params.get("view");
        if (viewParam === "2d") {
          setIs3d(false);
        } else if (viewParam === "front") {
          setIs3d(true);
          setCameraViewMode("front");
        } else if (viewParam === "perspective") {
          setIs3d(true);
          setCameraViewMode("perspective");
        }
        const zRaw = params.get("zoom");
        const fxRaw = params.get("fx");
        const fyRaw = params.get("fy");
        const zParam = zRaw !== null && zRaw !== "" ? Number(zRaw) : NaN;
        const fxParam = fxRaw !== null && fxRaw !== "" ? Number(fxRaw) : NaN;
        const fyParam = fyRaw !== null && fyRaw !== "" ? Number(fyRaw) : NaN;
        cameraRef.current = {
          zoom: Number.isFinite(zParam) && zParam > 0.3 && zParam <= 3.0 ? zParam : 1,
          focusX: Number.isFinite(fxParam) ? fxParam : STAGE_W * 0.5,
          focusY: Number.isFinite(fyParam) ? fyParam : STAGE_H * 0.5,
        };
        setZoomPct(Math.round(cameraRef.current.zoom * 100));
        const bgParamEarly = params.get("bg");
        const resolvedBgId: BackgroundThemeId =
          bgParamEarly && isValidBackgroundThemeId(bgParamEarly)
            ? bgParamEarly
            : activeWorldIdRef.current;
        if (bgParamEarly && isValidBackgroundThemeId(bgParamEarly)) {
          backgroundThemeManager.applyTheme(bgParamEarly, true);
        }
        const wfParam = params.get("worldfx");
        const useWorldFx = wfParam === "0" ? false : true;
        setWorldPhysicsEnabled(useWorldFx);
        worldPhysicsEnabledRef.current = useWorldFx;

        const warmupRaw = params.get("warmup");
        const warmupSec = warmupRaw !== null && warmupRaw !== "" ? Number(warmupRaw) : NaN;
        if (Number.isFinite(warmupSec) && warmupSec > 0 && warmupSec <= 15) {
          const steps = Math.round(warmupSec / FIXED_DT);
          for (let i = 0; i < steps; i++) {
            const evs = stepFixed(w, true, {
              worldId: resolvedBgId,
              worldPhysicsEnabled: useWorldFx,
              worldPulseEnergy: worldReactiveRef.current.energy,
            });
            decayWorldReactiveState(worldReactiveRef.current, FIXED_DT);
            for (const ev of evs) {
              if (ev.type === "bar_hit" && !ev.silentCue) {
                recordWorldReactiveHit(
                  worldReactiveRef.current,
                  ev.x,
                  ev.y,
                  Math.max(0, Math.min(1, 1 - (ev.length - 48) / 260)),
                  Math.min(1, ev.speed / 440)
                );
              }
            }
          }
        }
        setIsPlaying(true);
        setFollowBall(false);
        setShowTip(false);
        syncUi();
      }
    } else if (
      window.location.hash.startsWith("#song=") ||
      new URLSearchParams(window.location.search).has("song")
    ) {
      const hashBody = window.location.hash.startsWith("#song=")
        ? window.location.hash.slice(1)
        : window.location.search.slice(1);
      const params = new URLSearchParams(hashBody);
      const isCaptureMode =
        new URLSearchParams(window.location.search).get("capture") === "1";
      const songId = (params.get("song") ?? "").trim();
      const song =
        MARBLE_SONGS.find((s) => s.id === songId) ??
        (isCaptureMode ? getCreatorPersonalSongById(songId) : undefined);
      if (song) {
        if (params.get("duet") === "1") {
          heroLaneModeRef.current = "duet";
          setHeroLaneMode("duet");
        }
        if (params.get("shorts") === "1") {
          shortsFrameModeRef.current = true;
          setShortsFrameMode(true);
        }
        const rawTimbre = (params.get("timbre") ?? "").trim();
        const validTimbre: MelodicInstrumentId | undefined =
          rawTimbre === "piano" ||
          rawTimbre === "marimba" ||
          rawTimbre === "musicBox" ||
          rawTimbre === "brass" ||
          rawTimbre === "ceramic" ||
          rawTimbre === "harp" ||
          rawTimbre === "bass" ||
          rawTimbre === "kalimba"
            ? rawTimbre
            : undefined;
        const w = sculptMarbleSong(song, {
          compactDuet: heroLaneModeRef.current === "duet",
          timbreOverride: validTimbre,
        });
        worldRef.current = w;
        activeSongIdRef.current = song.id;
        activeSongTimbreRef.current = validTimbre;
        setActiveSongTimbre(validTimbre);
        setActiveSongId(song.id);
        setMode("songs");
        const bootBundledMode = getBundledOriginalAudioMode(song.id);
        activeBackingModeRef.current = bootBundledMode;
        setActiveBackingMode(bootBundledMode);
        void loadOriginalAudioLocal(
          song.id,
          synthEngine.manager.contextManager.getContext()
        ).then((loaded) => {
          if (!loaded || activeSongIdRef.current !== song.id || modeRef.current !== "songs") {
            return;
          }
          synthEngine.setBackingTrack(loaded);
          activeBackingModeRef.current = loaded.mode;
          setActiveBackingMode(loaded.mode);
          backingRestartFlagRef.current = true;
        });
        songTotalTicksRef.current = computeSongOneLoopTicks(song.loopBeats, w.bpm);
        songElapsedTicksRef.current = 0;
        const wfParam = params.get("worldfx");
        const songWf = wfParam === "1";
        setWorldPhysicsEnabled(songWf);
        worldPhysicsEnabledRef.current = songWf;
        synthEngine.setBpm(w.bpm);
        rhythmEngine.setBpm(w.bpm);
        setBpm(w.bpm);
        setScaleId(w.scaleId);
        const viewParam = params.get("view");
        if (viewParam === "2d") {
          setIs3d(false);
        } else if (viewParam === "front") {
          setIs3d(true);
          setCameraViewMode("front");
        } else if (viewParam === "perspective") {
          setIs3d(true);
          setCameraViewMode("perspective");
        }
        const zRaw = params.get("zoom");
        const fxRaw = params.get("fx");
        const fyRaw = params.get("fy");
        const zParam = zRaw !== null && zRaw !== "" ? Number(zRaw) : NaN;
        const fxParam = fxRaw !== null && fxRaw !== "" ? Number(fxRaw) : NaN;
        const fyParam = fyRaw !== null && fyRaw !== "" ? Number(fyRaw) : NaN;
        const hasManualView =
          Boolean(viewParam) || Number.isFinite(zParam) || Number.isFinite(fxParam);
        const hashAutoZoom = getSongAutoZoom(isMobileRef.current);
        const hashEms = w.emitters;
        cameraRef.current = {
          zoom: Number.isFinite(zParam) && zParam > 0.3 && zParam <= 3.0 ? zParam : hashAutoZoom,
          focusX: Number.isFinite(fxParam)
            ? fxParam
            : hashEms.length > 0
              ? hashEms[0].x
              : STAGE_W * 0.5,
          focusY: Number.isFinite(fyParam)
            ? fyParam
            : hashEms.length > 0
              ? hashEms[0].y + 115
              : 220,
        };
        setZoomPct(Math.round(cameraRef.current.zoom * 100));
        const warmupRaw = params.get("warmup");
        const warmupSec = warmupRaw !== null && warmupRaw !== "" ? Number(warmupRaw) : NaN;
        if (Number.isFinite(warmupSec) && warmupSec > 0 && warmupSec <= 20) {
          const steps = Math.round(warmupSec / FIXED_DT);
          for (let i = 0; i < steps; i++) stepFixed(w, true);
        }
        setIsPlaying(true);
        setFollowBall(!hasManualView);
        setAutoFollowCycle(false);
        followedMarbleIdRef.current = null;
        setShowTip(false);
        syncUi();
      }
    } else if (window.location.hash.startsWith("#s=")) {
      const decoded = decodeSandboxShareHash(window.location.hash);
      if (decoded) {
        const base = createWorldFromPreset(SANDBOX_PRESETS[0]);
        if (decoded.bpm) base.bpm = decoded.bpm;
        if (decoded.gravity) base.gravity = decoded.gravity;
        if (decoded.scaleId) base.scaleId = decoded.scaleId;
        if (decoded.bars) base.bars = decoded.bars;
        if (decoded.bumpers) base.bumpers = decoded.bumpers;
        if (decoded.splitters) base.splitters = decoded.splitters;
        if (decoded.rails) base.rails = decoded.rails;
        if (decoded.emitters && decoded.emitters.length > 0) {
          base.emitters = decoded.emitters;
        }
        worldRef.current = base;
        setActiveSongId(null);
        setMode("create");
        cameraRef.current = { zoom: 1, focusX: STAGE_W * 0.5, focusY: STAGE_H * 0.5 };
        setZoomPct(100);
        setFollowBall(false);
        synthEngine.setBpm(base.bpm);
        rhythmEngine.setBpm(base.bpm);
        setBpm(base.bpm);
        setScaleId(base.scaleId);
        setShowTip(false);
        syncUi();
      }
    } else {
      // Preload default song's instrument samples cleanly on initial open
      const usedVoices = new Set<MelodicInstrumentId>();
      for (const bar of worldRef.current.bars) {
        if (bar.silent || bar.drumOverride) continue;
        usedVoices.add(bar.instrumentOverride ?? bar.material);
      }
      synthEngine.preloadVoices(usedVoices);
    }

    if (window.location.hash.length > 1 && !window.location.hash.startsWith("#s=")) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const bgParam = params.get("bg");
      if (bgParam && isValidBackgroundThemeId(bgParam)) {
        backgroundThemeManager.applyTheme(bgParam, true);
      }
      const previewBgParam = params.get("previewBg");
      if (previewBgParam && isValidBackgroundThemeId(previewBgParam)) {
        backgroundThemeManager.previewTheme(previewBgParam, true);
      }
      if (params.get("gallery") === "1") {
        setGalleryOpen(true);
      }
      if (params.get("styleModal") === "1") {
        setStyleModalOpen(true);
      }
      if (
        params.has("style") ||
        params.has("barStyle") ||
        params.has("ballStyle") ||
        params.has("trailStyle") ||
        params.has("impactStyle") ||
        params.has("hardwareStyle")
      ) {
        const parsedStyle = parseStyleSelectionFromHash(
          window.location.hash,
          instrumentStyleManager.getApplied()
        );
        instrumentStyleManager.applySelection(parsedStyle);
      }
    }
  }, [syncUi]);

  const loadCreatePreset = useCallback(
    (id: string) => {
      sculptReqIdRef.current++;
      cancelActiveSongSculpt();
      synthEngine.setBackingTrack(null);
      activeBackingModeRef.current = null;
      setActiveBackingMode(null);
      setActiveSongId(null);
      activeSongIdRef.current = null;
      const preset =
        SANDBOX_PRESETS.find((p) => p.id === id) ?? SANDBOX_PRESETS[0];
      worldRef.current = createWorldFromPreset(preset);
      undoStackRef.current = [];
      redoStackRef.current = [];
      setPresetId(preset.id);
      setScaleId(preset.scaleId);
      synthEngine.setBpm(preset.bpm);
      rhythmEngine.setBpm(preset.bpm);
      setBpm(preset.bpm);
      setIsPlaying(false);
      setFollowBall(false);
      followedMarbleIdRef.current = null;
      cameraRef.current = { zoom: 1, focusX: STAGE_W * 0.5, focusY: STAGE_H * 0.5 };
      setZoomPct(100);
      setSelectedId(null);
      setActiveTool("marimba");
      syncUi();
    },
    [syncUi]
  );

  const attachBackingTrackForSong = useCallback(
    (songId: string, preloaded?: LoadedOriginalAudio | null) => {
      if (preloaded && preloaded.songId === songId) {
        synthEngine.setBackingTrack(preloaded);
        activeBackingModeRef.current = preloaded.mode;
        setActiveBackingMode(preloaded.mode);
        backingRestartFlagRef.current = true;
        return;
      }

      const cached = getCachedOriginalAudio(songId);
      if (cached) {
        synthEngine.setBackingTrack(cached);
        activeBackingModeRef.current = cached.mode;
        setActiveBackingMode(cached.mode);
        backingRestartFlagRef.current = true;
        return;
      }

      const bundledMode = getBundledOriginalAudioMode(songId);
      synthEngine.setBackingTrack(null);
      activeBackingModeRef.current = bundledMode;
      setActiveBackingMode(bundledMode);

      void loadOriginalAudioLocal(
        songId,
        synthEngine.manager.contextManager.getContext()
      ).then((loaded) => {
        if (
          !loaded ||
          activeSongIdRef.current !== songId ||
          modeRef.current !== "songs"
        ) {
          return;
        }
        synthEngine.setBackingTrack(loaded);
        activeBackingModeRef.current = loaded.mode;
        setActiveBackingMode(loaded.mode);
        backingRestartFlagRef.current = true;
      });
    },
    []
  );

  const handleLoadSongWorld = useCallback(
    (
      newWorld: WorldState,
      songId: string,
      timbre?: MelodicInstrumentId,
      autoPlay = true,
      preloadedOriginalAudio?: LoadedOriginalAudio | null
    ) => {
      sculptReqIdRef.current++;
      rhythmEngine.stop();
      worldRef.current = newWorld;
      undoStackRef.current = [];
      redoStackRef.current = [];
      setMode("songs");
      // Sculpted songs use bit-exact ballistics calibrated with world forces disabled
      setWorldPhysicsEnabled(false);
      worldPhysicsEnabledRef.current = false;
      activeSongIdRef.current = songId;
      activeSongTimbreRef.current = timbre;
      setActiveSongTimbre(timbre);
      setActiveSongId(songId);
      attachBackingTrackForSong(songId, preloadedOriginalAudio);
      // Preload studio-recorded sample banks for all melodic voices used in this song
      const usedVoices = new Set<MelodicInstrumentId>();
      if (timbre) usedVoices.add(timbre);
      for (const bar of newWorld.bars) {
        if (bar.silent || bar.drumOverride) continue;
        usedVoices.add(bar.instrumentOverride ?? bar.material);
      }
      synthEngine.preloadVoices(usedVoices);
      setScaleId(newWorld.scaleId);
      synthEngine.setBpm(newWorld.bpm);
      rhythmEngine.setBpm(newWorld.bpm);
      setBpm(newWorld.bpm);
      setIsPlaying(autoPlay);
      setFollowBall(true);
      setAutoFollowCycle(false);
      followedMarbleIdRef.current = null;
      autoFollowTimerRef.current = 0;
      autoFollowLaneIdxRef.current = 0;
      setStemStates({});
      songElapsedTicksRef.current = 0;
      songFinishedRef.current = false;
      autoNextTriggeringRef.current = false;
      const matchedBuiltIn = MARBLE_SONGS.find((s) => s.id === songId);
      const matchedCustom = matchedBuiltIn
        ? null
        : customSongsRef.current.find((c) => c.id === songId);
      const loopBeats = matchedBuiltIn
        ? matchedBuiltIn.loopBeats
        : matchedCustom
          ? draftToMarbleSongDef(matchedCustom).loopBeats
          : 32;
      songTotalTicksRef.current = computeSongOneLoopTicks(loopBeats, newWorld.bpm);
      const totalSecInit = Math.max(1, Math.round(songTotalTicksRef.current * FIXED_DT));
      lastTimeReadoutKeyRef.current = `0/${totalSecInit}`;
      if (songTimeTextRef.current) {
        const tm = Math.floor(totalSecInit / 60);
        const ts = totalSecInit % 60;
        songTimeTextRef.current.textContent = `0:00 / ${tm}:${String(ts).padStart(2, "0")}`;
      }
      const ems = newWorld.emitters;
      const laneModeNow = heroLaneModeRef.current;
      const takeEms =
        laneModeNow === "solo"
          ? ems.slice(0, 1)
          : laneModeNow === "duet"
            ? ems.slice(0, Math.min(2, ems.length))
            : ems;
      const isDuetNow = laneModeNow === "duet" && ems.length >= 2;
      const isPortraitNow = shortsFrameModeRef.current || isMobileRef.current;
      const targetZoom = getSongAutoZoom(isMobileRef.current, isDuetNow && isPortraitNow);
      let songFocusX = STAGE_W * 0.5;
      let songFocusY = 220;
      if (takeEms.length > 0) {
        let minEx = Infinity;
        let maxEx = -Infinity;
        let sumEy = 0;
        for (const e of takeEms) {
          if (e.x < minEx) minEx = e.x;
          if (e.x > maxEx) maxEx = e.x;
          sumEy += e.y;
        }
        songFocusX = (minEx + maxEx) * 0.5;
        songFocusY = sumEy / takeEms.length + 115;
      }
      userZoomOverrideRef.current = false;
      cameraRef.current = { zoom: targetZoom, focusX: songFocusX, focusY: songFocusY };
      lastAutoZoomPctRef.current = Math.round(targetZoom * 100);
      setZoomPct(lastAutoZoomPctRef.current);
      setSelectedId(null);
      setShowTip(false);
      syncUi();
    },
    [attachBackingTrackForSong, syncUi]
  );

  const loadSongById = useCallback(
    (songId: string, autoPlay = true) => {
      const compactDuet = heroLaneModeRef.current === "duet";
      const custom = customSongsRef.current.find((c) => c.id === songId);
      const songDef = custom
        ? draftToMarbleSongDef(custom)
        : (MARBLE_SONGS.find((s) => s.id === songId) ?? DEFAULT_SONG);
      const targetId = custom ? custom.id : songDef.id;
      const timbre = custom
        ? (activeSongTimbreRef.current ?? custom.leadVoice)
        : activeSongTimbreRef.current;

      const reqId = ++sculptReqIdRef.current;
      // Reflect selected song immediately in the UI so Next/Prev feels instantaneous
      activeSongIdRef.current = targetId;
      setActiveSongId(targetId);

      const { immediate, promise } = sculptMarbleSongAsync(songDef, {
        timbreOverride: timbre,
        compactDuet,
      });
      if (immediate) {
        handleLoadSongWorld(immediate, targetId, timbre, autoPlay);
        return;
      }
      void promise.then((w) => {
        if (!w || sculptReqIdRef.current !== reqId || modeRef.current !== "songs") {
          return;
        }
        handleLoadSongWorld(w, targetId, timbre, autoPlay);
      });
    },
    [handleLoadSongWorld]
  );

  const handleSelectRelativeSong = useCallback(
    (delta: -1 | 1) => {
      synthEngine.unlock();
      synthEngine.playUiTick();
      const playlistIds = [
        ...customSongsRef.current.map((c) => c.id),
        ...MARBLE_SONGS.map((s) => s.id),
      ];
      if (playlistIds.length === 0) return;
      const curIdx = playlistIds.indexOf(activeSongIdRef.current ?? "");
      const startIdx = curIdx >= 0 ? curIdx : 0;
      const nextIdx = (startIdx + delta + playlistIds.length) % playlistIds.length;
      loadSongById(playlistIds[nextIdx], true);
    },
    [loadSongById]
  );

  const resculptActiveSong = useCallback(
    (overrideBpm?: number) => {
      const id = activeSongIdRef.current;
      if (!id) return;
      const builtIn = MARBLE_SONGS.find((s) => s.id === id);
      const custom = builtIn ? null : customSongsRef.current.find((c) => c.id === id);
      const baseDef = builtIn ?? (custom ? draftToMarbleSongDef(custom) : null);
      if (!baseDef) return;

      const targetBpm = overrideBpm ?? worldRef.current.bpm ?? baseDef.bpm;
      const songDef =
        targetBpm !== baseDef.bpm ? { ...baseDef, bpm: targetBpm } : baseDef;
      const compactDuet = heroLaneModeRef.current === "duet";
      const reqId = ++sculptReqIdRef.current;

      const applyRebuilt = (rebuilt: WorldState) => {
        rebuilt.scaleId = worldRef.current.scaleId;
        worldRef.current = rebuilt;
        followedMarbleIdRef.current = null;
        autoFollowTimerRef.current = 0;
        autoFollowLaneIdxRef.current = 0;
        songElapsedTicksRef.current = 0;
        songFinishedRef.current = false;
        songTotalTicksRef.current = computeSongOneLoopTicks(songDef.loopBeats, rebuilt.bpm);
        synthEngine.stopBackingTrack();
        backingRestartFlagRef.current = true;
        setWorldPhysicsEnabled(false);
        worldPhysicsEnabledRef.current = false;
        const ems = rebuilt.emitters;
        if (ems.length > 0) {
          cameraRef.current.focusX = ems[0].x;
          cameraRef.current.focusY = ems[0].y + 115;
        }
        synthEngine.setBpm(rebuilt.bpm);
        rhythmEngine.setBpm(rebuilt.bpm);
        setBpm(rebuilt.bpm);
        syncUi();
      };

      const { immediate, promise } = sculptMarbleSongAsync(songDef, {
        timbreOverride: activeSongTimbreRef.current ?? custom?.leadVoice,
        compactDuet,
      });
      if (immediate) {
        applyRebuilt(immediate);
        return;
      }
      void promise.then((rebuilt) => {
        if (
          !rebuilt ||
          sculptReqIdRef.current !== reqId ||
          modeRef.current !== "songs" ||
          activeSongIdRef.current !== id
        ) {
          return;
        }
        applyRebuilt(rebuilt);
      });
    },
    [syncUi]
  );

  // Re-sculpt automatically whenever switching into or out of compact Duet mode in Songs
  const prevHeroLaneModeRef = useRef(heroLaneMode);
  useEffect(() => {
    const prev = prevHeroLaneModeRef.current;
    prevHeroLaneModeRef.current = heroLaneMode;
    if ((prev === "duet") !== (heroLaneMode === "duet") && modeRef.current === "songs" && activeSongIdRef.current) {
      resculptActiveSong();
    }
    userZoomOverrideRef.current = false;
    if (heroLaneMode === "duet" && (shortsFrameModeRef.current || isMobileRef.current) && followBallRef.current) {
      const duetZoom = getSongAutoZoom(isMobileRef.current, true);
      cameraRef.current.zoom = duetZoom;
      lastAutoZoomPctRef.current = Math.round(duetZoom * 100);
      setZoomPct(lastAutoZoomPctRef.current);
    }
  }, [heroLaneMode, resculptActiveSong]);

  // Calibrate auto zoom smoothly when toggling 9:16 Shorts frame (while unlocking manual zoom afterwards)
  useEffect(() => {
    userZoomOverrideRef.current = false;
    if (
      shortsFrameMode &&
      modeRef.current === "songs" &&
      heroLaneModeRef.current === "duet" &&
      followBallRef.current
    ) {
      const duetZoom = getSongAutoZoom(isMobileRef.current, true);
      cameraRef.current.zoom = duetZoom;
      lastAutoZoomPctRef.current = Math.round(duetZoom * 100);
      setZoomPct(lastAutoZoomPctRef.current);
    }
  }, [shortsFrameMode]);

  // Persist favorites, auto-next, space effects, and record aspect ratio
  useEffect(() => {
    try {
      window.localStorage.setItem("orbital_chime_favorites_v1", JSON.stringify(favoriteIds));
    } catch {
      // Ignore storage errors
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem("orbital_chime_autonext_v1", autoNext ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
  }, [autoNext]);

  useEffect(() => {
    try {
      window.localStorage.setItem("orbital_chime_loop_song_v1", loopSong ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
  }, [loopSong]);

  useEffect(() => {
    synthEngine.setReverbAmount(reverbAmount);
    synthEngine.setDelayAmount(delayAmount);
    try {
      window.localStorage.setItem(
        "orbital_chime_space_v1",
        JSON.stringify({ reverb: reverbAmount, delay: delayAmount })
      );
    } catch {
      // Ignore storage errors
    }
  }, [reverbAmount, delayAmount]);

  const localeRef = useRef(locale);
  localeRef.current = locale;

  // Private per-user Firebase Auth & Firestore personal song library sync
  useEffect(() => {
    let active = true;
    void resolveGoogleRedirectResult().catch((err) => {
      if (!active) return;
      const friendly = formatAuthError(err, localeRef.current);
      if (friendly) setAuthError(friendly);
    });
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      setAuthUser(user);
      setAuthError(null);
      if (!user || !user.emailVerified) {
        setCloudSyncBusy(false);
        setCustomSongs(loadCustomSongs());
        return;
      }
      setCloudSyncBusy(true);
      void (async () => {
        try {
          await ensureUserWorkspaceAndCreatorPack(user);
          const cloudSongs = await fetchUserSongsCloud(user.uid);
          if (!active) return;
          setCustomSongs(cloudSongs);
        } catch (err) {
          if (!active) return;
          const msg = err instanceof Error ? err.message : String(err);
          setAuthError(
            msg.includes("Quota exceeded")
              ? "Cloud quota reached for today; resets tomorrow."
              : "Could not sync personal songs right now."
          );
        } finally {
          if (active) setCloudSyncBusy(false);
        }
      })();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleSignInGoogle = useCallback(() => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    setAuthError(null);
    setCloudSyncBusy(true);
    void signInWithGoogle()
      .catch((err) => {
        const friendly = formatAuthError(err, locale);
        if (friendly) {
          setAuthError(friendly);
        }
      })
      .finally(() => {
        setCloudSyncBusy(false);
      });
  }, [locale]);

  const handleSignOutGoogle = useCallback(() => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    setAuthError(null);
    void signOutUser().then(() => {
      const localSongs = loadCustomSongs();
      setCustomSongs(localSongs);
      const curId = activeSongIdRef.current;
      if (
        curId &&
        !MARBLE_SONGS.some((s) => s.id === curId) &&
        !localSongs.some((c) => c.id === curId)
      ) {
        loadSongById(DEFAULT_SONG.id, false);
      }
    });
  }, [loadSongById]);

  const persistPersonalSong = useCallback(
    (draft: CustomSongDraft, source: UserSongSource = "custom") => {
      const user = authUserRef.current;
      if (user && user.emailVerified) {
        setCustomSongs((prev) => {
          const exists = prev.some((s) => s.id === draft.id);
          return exists
            ? prev.map((s) => (s.id === draft.id ? draft : s))
            : [draft, ...prev];
        });
        setCloudSyncBusy(true);
        setAuthError(null);
        void upsertUserSongCloud(user, draft, source)
          .then((saved) => {
            setCustomSongs((prev) => {
              const exists = prev.some((s) => s.id === saved.id);
              return exists
                ? prev.map((s) => (s.id === saved.id ? saved : s))
                : [saved, ...prev];
            });
          })
          .catch(() => {
            setAuthError(
              locale === "vi"
                ? "Không thể lưu bài lên đám mây."
                : "Could not save song to cloud."
            );
          })
          .finally(() => setCloudSyncBusy(false));
        return;
      }
      setCustomSongs(saveCustomSong(draft));
    },
    [locale]
  );

  const handleDeletePersonalSong = useCallback(
    (id: string) => {
      void deleteOriginalAudioLocal(id);
      const user = authUserRef.current;
      if (user && user.emailVerified) {
        const remaining = customSongsRef.current.filter((s) => s.id !== id);
        setCustomSongs(remaining);
        if (activeSongIdRef.current === id) {
          loadSongById(remaining[0]?.id ?? DEFAULT_SONG.id, false);
        }
        setCloudSyncBusy(true);
        void deleteUserSongCloud(user.uid, id)
          .catch(() => {
            setAuthError(
              locale === "vi"
                ? "Không thể xóa bài trên đám mây."
                : "Could not delete cloud song."
            );
          })
          .finally(() => setCloudSyncBusy(false));
        return;
      }
      const next = deleteCustomSong(id);
      setCustomSongs(next);
      if (activeSongIdRef.current === id) {
        loadSongById(next[0]?.id ?? DEFAULT_SONG.id, false);
      }
    },
    [loadSongById, locale]
  );

  const handleImportPersonalSongs = useCallback(
    (drafts: CustomSongDraft[]) => {
      const user = authUserRef.current;
      if (user && user.emailVerified) {
        setCloudSyncBusy(true);
        setAuthError(null);
        void (async () => {
          try {
            const savedList: CustomSongDraft[] = [];
            for (const d of drafts.slice(0, 30)) {
              savedList.push(await upsertUserSongCloud(user, d, "imported"));
            }
            const refreshed = await fetchUserSongsCloud(user.uid);
            setCustomSongs(refreshed.length > 0 ? refreshed : savedList);
          } catch {
            setAuthError(
              locale === "vi"
                ? "Nhập bài lên đám mây chưa hoàn tất."
                : "Could not import songs to cloud."
            );
          } finally {
            setCloudSyncBusy(false);
          }
        })();
        return;
      }
      let next = customSongsRef.current;
      for (const d of drafts) {
        next = saveCustomSong(d);
      }
      setCustomSongs(next);
    },
    [locale]
  );

  const authSummary = useMemo(
    () =>
      authUser && authUser.emailVerified
        ? {
            uid: authUser.uid,
            displayName: authUser.displayName ?? "",
            isCreator: isVerifiedCreatorEmail(authUser.email, authUser.emailVerified),
          }
        : null,
    [authUser]
  );

  const handleToggleFavorite = useCallback((songId: string) => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    setFavoriteIds((prev) =>
      prev.includes(songId) ? prev.filter((id) => id !== songId) : [...prev, songId]
    );
  }, []);

  const advanceAutoNextSong = useCallback(() => {
    const allIds = [
      ...customSongsRef.current.map((c) => c.id),
      ...MARBLE_SONGS.map((s) => s.id),
    ];
    if (allIds.length <= 1) return;
    const curId = activeSongIdRef.current ?? "";
    const favs = favoriteIdsRef.current.filter((id) => allIds.includes(id));
    const queue = favs.length >= 2 && favs.includes(curId) ? favs : allIds;
    const curIdx = queue.indexOf(curId);
    const nextId = queue[(curIdx + 1 + queue.length) % queue.length];
    loadSongById(nextId, true);
  }, [loadSongById]);

  const advanceAutoNextRef = useRef(advanceAutoNextSong);
  advanceAutoNextRef.current = advanceAutoNextSong;

  // Auto-hide HUD after 3.5s of inactivity while playing in Songs mode
  useEffect(() => {
    const lockedVisible =
      !isPlaying ||
      mode !== "songs" ||
      studioOpen ||
      galleryOpen ||
      styleModalOpen ||
      shareModalOpen ||
      stemMixerOpen ||
      motionPanelOpen ||
      selectedId !== null;

    if (lockedVisible) {
      setHudIdleHidden(false);
      return;
    }

    let idleTimer: number | null = null;
    const scheduleHide = () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        setHudIdleHidden(true);
      }, 3500);
    };

    const wakeHud = () => {
      setHudIdleHidden(false);
      scheduleHide();
    };

    scheduleHide();
    window.addEventListener("pointermove", wakeHud, { passive: true });
    window.addEventListener("pointerdown", wakeHud, { passive: true });
    window.addEventListener("keydown", wakeHud);

    return () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      window.removeEventListener("pointermove", wakeHud);
      window.removeEventListener("pointerdown", wakeHud);
      window.removeEventListener("keydown", wakeHud);
    };
  }, [
    galleryOpen,
    isPlaying,
    mode,
    motionPanelOpen,
    selectedId,
    shareModalOpen,
    stemMixerOpen,
    studioOpen,
    styleModalOpen,
  ]);

  useEffect(() => {
    const unsub = subscribeSongMotion((next) => {
      setSongMotion(next);
      if (motionDebounceRef.current !== null) {
        window.clearTimeout(motionDebounceRef.current);
      }
      motionDebounceRef.current = window.setTimeout(() => {
        motionDebounceRef.current = null;
        resculptActiveSong();
      }, 140);
    });
    return () => {
      unsub();
      if (motionDebounceRef.current !== null) {
        window.clearTimeout(motionDebounceRef.current);
        motionDebounceRef.current = null;
      }
      if (bpmDebounceRef.current !== null) {
        window.clearTimeout(bpmDebounceRef.current);
        bpmDebounceRef.current = null;
      }
    };
  }, [resculptActiveSong]);

  const handleChangeMode = useCallback(
    (nextMode: "songs" | "create") => {
      if (nextMode === modeRef.current) return;
      synthEngine.unlock();
      synthEngine.playUiTick();
      setMode(nextMode);
      setWorldPhysicsEnabled(nextMode === "create");
      if (nextMode === "songs") {
        const targetId =
          activeSongIdRef.current ??
          customSongsRef.current[0]?.id ??
          DEFAULT_SONG.id;
        loadSongById(targetId, false);
      } else {
        loadCreatePreset(presetId);
      }
    },
    [loadCreatePreset, loadSongById, presetId]
  );

  const pushUndo = useCallback(() => {
    const stack = undoStackRef.current;
    stack.push(cloneEditableSnapshot(worldRef.current));
    if (stack.length > 40) stack.shift();
    redoStackRef.current = [];
  }, []);

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    synthEngine.unlock();
    synthEngine.playUiTick();
    redoStackRef.current.push(cloneEditableSnapshot(worldRef.current));
    if (redoStackRef.current.length > 40) redoStackRef.current.shift();
    applyEditableSnapshot(worldRef.current, prev);
    setSelectedId(null);
    syncUi();
  }, [syncUi]);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    synthEngine.unlock();
    synthEngine.playUiTick();
    undoStackRef.current.push(cloneEditableSnapshot(worldRef.current));
    if (undoStackRef.current.length > 40) undoStackRef.current.shift();
    applyEditableSnapshot(worldRef.current, next);
    setSelectedId(null);
    syncUi();
  }, [syncUi]);

  const handleDeleteSelected = useCallback(() => {
    const id = selectedIdRef.current;
    if (!id) return;
    const world = worldRef.current;
    const bIdx = world.bars.findIndex((b) => b.id === id && !b.locked);
    const bmpIdx = world.bumpers.findIndex((b) => b.id === id && !b.locked);
    const splIdx = world.splitters.findIndex((s) => s.id === id && !s.locked);
    const railIdx = (world.rails ?? []).findIndex((r) => r.id === id && !r.locked);
    const emIdx =
      world.emitters.length > 1
        ? world.emitters.findIndex((e) => e.id === id && !e.locked)
        : -1;

    if (bIdx < 0 && bmpIdx < 0 && splIdx < 0 && railIdx < 0 && emIdx < 0) return;
    pushUndo();
    if (bIdx >= 0) world.bars.splice(bIdx, 1);
    if (bmpIdx >= 0) world.bumpers.splice(bmpIdx, 1);
    if (splIdx >= 0) world.splitters.splice(splIdx, 1);
    if (railIdx >= 0) world.rails.splice(railIdx, 1);
    if (emIdx >= 0) world.emitters.splice(emIdx, 1);
    synthEngine.playUiTick();
    setSelectedId(null);
    syncUi();
  }, [pushUndo, syncUi]);

  const handleTogglePlay = useCallback(() => {
    synthEngine.unlock();
    const next = !isPlayingRef.current;
    if (!next) {
      worldRef.current.marbles = [];
      worldRef.current.beatClock = 0;
      worldRef.current.allChargedTimer = 0;
      worldRef.current.emitters.forEach((e) => {
        e.nextEmitBeat = e.phaseOffset;
      });
      worldRef.current.rings.forEach((r) => {
        r.charge = 0;
      });
      songElapsedTicksRef.current = 0;
      songFinishedRef.current = false;
      synthEngine.stopBackingTrack();
    } else {
      if (songFinishedRef.current) {
        worldRef.current.marbles = [];
        worldRef.current.beatClock = 0;
        worldRef.current.allChargedTimer = 0;
        worldRef.current.emitters.forEach((e) => {
          e.nextEmitBeat = e.phaseOffset;
        });
        worldRef.current.rings.forEach((r) => {
          r.charge = 0;
        });
        songElapsedTicksRef.current = 0;
        songFinishedRef.current = false;
        followedMarbleIdRef.current = null;
      }
      setShowTip(false);
      backingRestartFlagRef.current = true;
    }
    setIsPlaying(next);
  }, []);

  const handleResetOrClear = useCallback(() => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    if (modeRef.current === "songs" && activeSongIdRef.current) {
      resculptActiveSong();
      setSelectedId(null);
      return;
    }
    pushUndo();
    const w = worldRef.current;
    w.bars = [];
    w.bumpers = [];
    w.splitters = [];
    w.rails = [];
    w.marbles = [];
    w.emitters = [
      {
        id: `em_${Date.now()}`,
        x: 500,
        y: 95,
        vx: 0,
        vy: 0,
        beatInterval: 2,
        phaseOffset: 0,
        nextEmitBeat: 0,
      },
    ];
    setIsPlaying(false);
    setSelectedId(null);
    syncUi();
  }, [pushUndo, resculptActiveSong, syncUi]);

  const handleShareLink = useCallback(async () => {
    const hash = encodeSandboxShareHash(worldRef.current);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, "", hash);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback if clipboard denied
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  }, []);

  const handleSelectFollowMode = useCallback(
    (nextMode: "center" | "single") => {
      synthEngine.unlock();
      synthEngine.playUiTick();
      setFollowBall(true);
      setAutoFollowCycle(false);
      setFollowMode(nextMode);
      followModeRef.current = nextMode;
      autoFollowTimerRef.current = 0;
      if (nextMode === "center") {
        followedMarbleIdRef.current = null;
        userZoomOverrideRef.current = false;
      } else {
        const marbles = worldRef.current.marbles;
        if (marbles.length > 0) {
          const ordered = [...marbles].sort((a, b) => a.id - b.id);
          const idx = singleFollowLaneIdxRef.current % ordered.length;
          followedMarbleIdRef.current = ordered[idx].id;
        } else {
          followedMarbleIdRef.current = null;
        }
        if (!userZoomOverrideRef.current && cameraRef.current.zoom < 1.15) {
          const targetZoom = getSongAutoZoom(isMobileRef.current);
          cameraRef.current.zoom = targetZoom;
          const pct = Math.round(targetZoom * 100);
          lastAutoZoomPctRef.current = pct;
          setZoomPct(pct);
        }
      }
      syncUi();
    },
    [syncUi]
  );

  const handleCycleMarble = useCallback(() => {
    const world = worldRef.current;
    const marbles = world.marbles;
    autoFollowTimerRef.current = 0;
    setFollowBall(true);
    setAutoFollowCycle(false);
    setFollowMode("single");
    followModeRef.current = "single";

    let maxPieceY = STAGE_H;
    for (const b of world.bars) {
      if (b.ay > maxPieceY) maxPieceY = b.ay;
      if (b.by > maxPieceY) maxPieceY = b.by;
    }
    for (const r of world.rails) {
      if (r.y > maxPieceY) maxPieceY = r.y;
    }
    const activeMarbles = marbles.filter((m) => m.y <= maxPieceY + 75);
    const pool = activeMarbles.length > 0 ? activeMarbles : marbles;
    if (pool.length === 0) {
      followedMarbleIdRef.current = null;
      syncUi();
      return;
    }
    const lead = pool[pool.length - 1];
    const orderedWave = pool
      .filter((m) => Math.abs(m.y - lead.y) <= 460)
      .sort((a, b) => a.id - b.id);
    if (orderedWave.length === 0) {
      followedMarbleIdRef.current = null;
    } else {
      const curIdx = orderedWave.findIndex((m) => m.id === followedMarbleIdRef.current);
      const nextIdx = curIdx >= 0 ? (curIdx + 1) % orderedWave.length : 0;
      followedMarbleIdRef.current = orderedWave[nextIdx].id;
      singleFollowLaneIdxRef.current = nextIdx;
      autoFollowLaneIdxRef.current = nextIdx;
    }
    syncUi();
  }, [syncUi]);

  // Keyboard shortcuts: Space, 1-4, Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z, Delete, R, H
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        studioOpenRef.current ||
        galleryOpenRef.current ||
        styleModalOpenRef.current ||
        shareModalOpenRef.current
      )
        return;
      if (
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      synthEngine.unlock();

      if (e.code === "Space") {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        handleDeleteSelected();
      } else if (e.key.toLowerCase() === "r") {
        handleResetOrClear();
      } else if (e.key.toLowerCase() === "f") {
        setFollowBall((v) => !v);
      } else if (e.key.toLowerCase() === "a") {
        setAutoFollowCycle((prev) => {
          const next = !prev;
          if (next) {
            setFollowBall(true);
            autoFollowTimerRef.current = 0;
            autoFollowLaneIdxRef.current = 0;
            if (cameraRef.current.zoom < 1.05) {
              const targetZoom = getSongAutoZoom(isMobileRef.current);
              cameraRef.current.zoom = targetZoom;
              setZoomPct(Math.round(targetZoom * 100));
            }
          } else {
            followedMarbleIdRef.current = null;
            if (modeRef.current === "songs" && cameraRef.current.zoom > 0.9) {
              cameraRef.current.zoom = 0.72;
              setZoomPct(72);
            }
          }
          return next;
        });
      } else if (e.key.toLowerCase() === "c") {
        setCinemaMode((v) => !v);
      } else if (e.key.toLowerCase() === "k") {
        setCinematicCam((v) => !v);
      } else if (e.key.toLowerCase() === "h") {
        setHeroLaneMode((m) => (m === "solo" ? "duet" : m === "duet" ? "full" : "solo"));
      } else if (e.key.toLowerCase() === "v") {
        setShortsFrameMode((v) => !v);
      } else if (e.key === "Escape") {
        if (cinemaModeRef.current) setCinemaMode(false);
        setStemMixerOpen(false);
      } else if (e.key === "=" || e.key === "+") {
        userZoomOverrideRef.current = true;
        const nextZoom = Math.max(0.28, Math.min(5.0, cameraRef.current.zoom * 1.18));
        cameraRef.current.zoom = nextZoom;
        const pct = Math.round(nextZoom * 100);
        lastAutoZoomPctRef.current = pct;
        setZoomPct(pct);
      } else if (e.key === "-" || e.key === "_") {
        userZoomOverrideRef.current = true;
        const nextZoom = Math.max(0.28, Math.min(5.0, cameraRef.current.zoom / 1.18));
        cameraRef.current.zoom = nextZoom;
        const pct = Math.round(nextZoom * 100);
        lastAutoZoomPctRef.current = pct;
        setZoomPct(pct);
      } else if (e.key === "0") {
        userZoomOverrideRef.current = false;
        if (modeRef.current === "songs") {
          setFollowBall(true);
          setAutoFollowCycle(false);
          followedMarbleIdRef.current = null;
        } else {
          setFollowBall(false);
          setAutoFollowCycle(false);
          setCinematicCam(false);
          followedMarbleIdRef.current = null;
          cameraRef.current = { zoom: 1, focusX: STAGE_W * 0.5, focusY: STAGE_H * 0.5 };
          lastAutoZoomPctRef.current = 100;
          setZoomPct(100);
        }
      } else if (e.key === "Tab" && followBallRef.current) {
        const marbles = worldRef.current.marbles;
        if (marbles.length > 1 || followedMarbleIdRef.current !== null) {
          e.preventDefault();
          handleCycleMarble();
        }
      } else if (e.key === "1") {
        setActiveTool("marimba");
      } else if (e.key === "2") {
        setActiveTool("brass");
      } else if (e.key === "3") {
        setActiveTool("ceramic");
      } else if (e.key === "4") {
        setActiveTool("bass");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleCycleMarble,
    handleDeleteSelected,
    handleRedo,
    handleResetOrClear,
    handleTogglePlay,
    handleUndo,
  ]);

  // Main 120Hz Physics + HiDPI Render Loop (with visibility pause & clock reset)
  useEffect(() => {
    let cancelNextFrame: (() => void) | null = null;
    let disposed = false;
    let pausedByHidden = typeof document !== "undefined" && document.hidden;
    let lastTime = performance.now();
    let accumulator = 0;
    let contextLostFallbackTimer: number | null = null;
    let cachedGhostKey = "";
    let cachedGhostBranches: ReturnType<typeof simulateGhostPath> = [];
    let avgFrameMs = 16.6;
    let slowDurationSec = 0;

    const isCaptureMode =
      new URLSearchParams(window.location.search).get("capture") === "1";
    if (isCaptureMode) {
      userForcedHighQualityRef.current = true;
      backgroundThemeManager.setQuality("high");
    }
    let captureCompCanvas: HTMLCanvasElement | null = null;

    const scheduleNext = () => {
      if (disposed || pausedByHidden || isCaptureMode) return;
      const activeR3d = is3dRef.current ? renderer3dRef.current : null;
      if (activeR3d && activeR3d.isSoftwareGl) {
        cancelNextFrame = activeR3d.afterDraw(() => frameLoop(performance.now()));
      } else {
        const rafId = requestAnimationFrame(frameLoop);
        cancelNextFrame = () => cancelAnimationFrame(rafId);
      }
    };

    type CaptureHitRecord = {
      tick: number;
      timeSec: number;
      midi?: number;
      drum?: string;
      material: string;
      instrument?: string;
      trackChannel: string;
      speed: number;
      x: number;
    };

    const frameLoop = (now: number, forcedStepTicks?: number): CaptureHitRecord[] => {
      const capturedHits: CaptureHitRecord[] = [];
      if (disposed || pausedByHidden) return capturedHits;
      const isForcedStep = forcedStepTicks !== undefined;
      const frameDeltaMs = isForcedStep
        ? forcedStepTicks * FIXED_DT * 1000
        : Math.min(120, Math.max(0, now - lastTime));
      const rawDt = isForcedStep
        ? forcedStepTicks * FIXED_DT
        : Math.min(1 / 30, frameDeltaMs / 1000);
      lastTime = now;
      if (isForcedStep) {
        accumulator = forcedStepTicks * FIXED_DT + 1e-6;
      } else {
        accumulator += rawDt * simSpeedRef.current;
      }

      // Adaptive FPS Watchdog: automatically switch to Lite graphics on weak PCs if FPS drops below ~27fps
      if (
        !isCaptureMode &&
        isPlayingRef.current &&
        is3dRef.current &&
        graphicsQualityRef.current === "high" &&
        !userForcedHighQualityRef.current
      ) {
        avgFrameMs = avgFrameMs * 0.92 + frameDeltaMs * 0.08;
        if (avgFrameMs > 36) {
          slowDurationSec += rawDt;
          if (slowDurationSec >= 2.4) {
            slowDurationSec = 0;
            backgroundThemeManager.setQuality("low");
          }
        } else {
          slowDurationSec = Math.max(0, slowDurationSec - rawDt * 0.6);
        }
      } else {
        slowDurationSec = 0;
      }

      const world = worldRef.current;
      const reactive = worldReactiveRef.current;
      const currentWorldId = activeWorldIdRef.current;
      const useWorldFx = worldPhysicsEnabledRef.current;
      decayWorldReactiveState(reactive, rawDt);

      const baseAudioTime = synthEngine.getCurrentTime();
      let tickStep = 0;
      let loopedBackToZero = false;

      while (accumulator >= FIXED_DT) {
        const allowRepeatEmit =
          modeRef.current !== "songs" ||
          activeSongIdRef.current === null ||
          loopSongRef.current ||
          autoNextRef.current;
        const events = stepFixed(world, isPlayingRef.current, {
          worldId: currentWorldId,
          worldPhysicsEnabled: useWorldFx,
          worldPulseEnergy: reactive.energy,
          allowRepeatEmit,
        });
        const eventWhen =
          baseAudioTime > 0 ? baseAudioTime + tickStep * FIXED_DT : undefined;
        tickStep++;
        accumulator -= FIXED_DT;

        let stoppedAtSongEnd = false;
        if (isPlayingRef.current && activeSongIdRef.current !== null && modeRef.current === "songs") {
          songElapsedTicksRef.current += 1;
          const totalTicks = Math.max(120, songTotalTicksRef.current);
          if (songElapsedTicksRef.current >= totalTicks) {
            if (
              autoNextRef.current &&
              !autoNextTriggeringRef.current
            ) {
              autoNextTriggeringRef.current = true;
              songElapsedTicksRef.current = 0;
              synthEngine.stopBackingTrack();
              window.setTimeout(() => {
                advanceAutoNextRef.current();
              }, 0);
            } else if (!loopSongRef.current) {
              // Let all marbles finish hitting the final bars and fall cleanly off the bottom
              // before resetting back to the top emitters ready for the next Play.
              const drained =
                world.marbles.length === 0 ||
                songElapsedTicksRef.current >= totalTicks + 720;
              if (drained) {
                world.marbles = [];
                world.beatClock = 0;
                world.allChargedTimer = 0;
                world.emitters.forEach((e) => {
                  e.nextEmitBeat = e.phaseOffset;
                });
                world.rings.forEach((r) => {
                  r.charge = 0;
                });
                songElapsedTicksRef.current = 0;
                songFinishedRef.current = false;
                followedMarbleIdRef.current = null;
                autoFollowTimerRef.current = 0;
                if (!followBallRef.current) {
                  followBallRef.current = true;
                  setFollowBall(true);
                }
                isPlayingRef.current = false;
                setIsPlaying(false);
                synthEngine.stopBackingTrack();
                stoppedAtSongEnd = true;
              }
            } else {
              songElapsedTicksRef.current = songElapsedTicksRef.current % totalTicks;
              loopedBackToZero = true;
            }
          }
        }
        if (stoppedAtSongEnd) {
          accumulator = 0;
          break;
        }

        const currentStems = stemStatesRef.current;
        const anyStemSolo = Object.values(currentStems).some((s) => s.solo);
        const backingModeNow =
          modeRef.current === "songs" ? activeBackingModeRef.current : null;
        const isOriginalOnlyAudio = backingModeNow === "original_only";
        const isOriginalAsmrAudio = backingModeNow === "original_asmr";

        for (const ev of events) {
          if (ev.type === "bar_hit") {
            if (!ev.silentCue) {
              const hitBar = world.bars.find((b) => b.id === ev.barId);
              const chId = hitBar?.trackChannel ?? "default";
              const st = currentStems[chId];
              const isStemMuted =
                (st?.muted ?? false) || (anyStemSolo && !(st?.solo ?? false));
              const stemVol = isStemMuted ? 0 : st?.volume ?? 1;

              if (stemVol > 0.001) {
                renderer3dRef.current?.onBarCollision(ev.barId, ev.x, ev.y, ev.speed);
                if (isForcedStep) {
                  capturedHits.push({
                    tick: songElapsedTicksRef.current,
                    timeSec: songElapsedTicksRef.current * FIXED_DT,
                    midi: ev.fixedMidi,
                    drum: ev.drumOverride,
                    material: ev.material,
                    instrument: ev.instrumentOverride,
                    trackChannel: chId,
                    speed: ev.speed,
                    x: ev.x,
                  });
                } else if (!isOriginalOnlyAudio) {
                  const effectiveVol = isOriginalAsmrAudio
                    ? stemVol * 0.22
                    : stemVol;
                  synthEngine.playBarHit(
                    ev.material,
                    ev.length,
                    world.scaleId,
                    ev.x,
                    ev.speed,
                    eventWhen,
                    {
                      fixedMidi: ev.fixedMidi,
                      instrumentOverride: ev.instrumentOverride,
                      drumOverride: ev.drumOverride,
                      noteLabel: ev.noteLabel,
                      volumeScale: effectiveVol,
                    }
                  );
                }
                const pitch01 = Math.max(0, Math.min(1, 1 - (ev.length - 48) / 260));
                recordWorldReactiveHit(
                  reactive,
                  ev.x,
                  ev.y,
                  pitch01,
                  Math.min(1, ev.speed / 440)
                );
                if (
                  !isOriginalOnlyAudio &&
                  !isOriginalAsmrAudio &&
                  !ev.drumOverride &&
                  !activeSongTimbreRef.current &&
                  !ev.instrumentOverride
                ) {
                  synthEngine.playWorldAccents(
                    currentWorldId,
                    ev.material,
                    ev.length,
                    world.scaleId,
                    ev.x,
                    ev.speed,
                    reactive.hitSerial,
                    eventWhen,
                    ev.fixedMidi
                  );
                }
              }
            }
          } else if (ev.type === "bumper_hit") {
            if (!ev.silentCue) {
              if (!isOriginalOnlyAudio) {
                synthEngine.playBumperHit(ev.x, ev.speed, eventWhen);
              }
              recordWorldReactiveHit(
                reactive,
                ev.x,
                ev.y,
                0.72,
                Math.min(1, ev.speed / 420)
              );
            }
            world.ripples.push({
              x: ev.x,
              y: ev.y,
              color: TOKENS.accent,
              age: 0,
              duration: 0.42,
              maxRadius: 42,
              doubleRing: true,
            });
          } else if (ev.type === "splitter_hit") {
            if (!isOriginalOnlyAudio) {
              synthEngine.playSplitterChime(ev.x, eventWhen);
            }
            recordWorldReactiveHit(reactive, ev.x, ev.y, 0.85, 0.68);
            world.ripples.push({
              x: ev.x,
              y: ev.y,
              color: TOKENS.ink,
              age: 0,
              duration: 0.36,
              maxRadius: 30,
              doubleRing: false,
            });
          } else if (ev.type === "rail_exit") {
            world.ripples.push({
              x: ev.x,
              y: ev.y,
              color: "#C5A77C",
              age: 0,
              duration: 0.42,
              maxRadius: 34,
              doubleRing: false,
            });
          } else if (ev.type === "ring_hit") {
            synthEngine.playRingCharge(
              ev.x,
              ev.ringIndex,
              world.scaleId,
              eventWhen
            );
            recordWorldReactiveHit(reactive, ev.x, ev.y, 0.9, 0.82);
            world.ripples.push({
              x: ev.x,
              y: ev.y,
              color: TOKENS.ringActive,
              age: 0,
              duration: 0.55,
              maxRadius: 46,
              doubleRing: true,
            });
          }
        }
      }

      if (!isForcedStep) {
        const forceRestart = backingRestartFlagRef.current || loopedBackToZero;
        backingRestartFlagRef.current = false;
        synthEngine.syncBackingTrack({
          isPlaying:
            isPlayingRef.current &&
            modeRef.current === "songs" &&
            activeSongIdRef.current !== null,
          songElapsedSec: songElapsedTicksRef.current * FIXED_DT,
          leadInSec: SONG_LEAD_IN_TICKS * FIXED_DT,
          simSpeed: simSpeedRef.current,
          forceRestart,
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const rawDpr = window.devicePixelRatio || 1;
        const dpr = Math.min(
          rawDpr,
          graphicsQualityRef.current === "low" ? 1.5 : 2
        );
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.round(rect.width * dpr);
        const targetH = Math.round(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const topMargin = rect.width < 760 ? 102 : 56;
        const bottomMargin = rect.width < 760 ? 114 : 78;

        // Follow-ball camera tracking:
        // 1) Auto-Alternating mode: smoothly pans between active marbles on musical phrase intervals
        // 2) Single-locked mode: tracks a manually chosen marble
        // 3) Ensemble Parallel mode (default): frames all active parallel marbles together
        const cam = cameraRef.current;
        const laneMode = heroLaneModeRef.current;
        let focusChannelSet: Set<string> | null = null;
        if (modeRef.current === "songs" && laneMode !== "full") {
          const orderedCh: string[] = [];
          for (const em of world.emitters) {
            const ch = em.trackChannel;
            if (ch && !orderedCh.includes(ch)) orderedCh.push(ch);
          }
          if (orderedCh.length === 0) orderedCh.push("melody");
          const vocalChs = orderedCh.filter((ch) => ch.toLowerCase().includes("vocal"));
          const nonVocalChs = orderedCh.filter((ch) => !ch.toLowerCase().includes("vocal"));
          if (vocalChs.length > 0) {
            focusChannelSet =
              laneMode === "solo"
                ? new Set(vocalChs)
                : new Set([...vocalChs, ...(nonVocalChs.length > 0 ? [nonVocalChs[0]] : [])]);
          } else {
            const takeCount = laneMode === "solo" ? 1 : Math.min(2, orderedCh.length);
            focusChannelSet = new Set(orderedCh.slice(0, takeCount));
          }
        }
        if (followBallRef.current) {
          const allMarbles = world.marbles;
          const heroFiltered = focusChannelSet
            ? allMarbles.filter((m) => !m.trackChannel || focusChannelSet!.has(m.trackChannel))
            : allMarbles;
          const marbles = heroFiltered.length > 0 ? heroFiltered : allMarbles;
          const alpha = isPlayingRef.current ? accumulator / FIXED_DT : 1;

          if (marbles.length > 0) {
            let maxPieceY = STAGE_H;
            for (const b of world.bars) {
              if (b.ay > maxPieceY) maxPieceY = b.ay;
              if (b.by > maxPieceY) maxPieceY = b.by;
            }
            for (const r of world.rails) {
              if (r.y > maxPieceY) maxPieceY = r.y;
            }
            const activeMarbles = marbles.filter((m) => m.y <= maxPieceY + 75);
            const pool = activeMarbles.length > 0 ? activeMarbles : marbles;
            const lead = pool[pool.length - 1];
            const waveMarbles = pool.filter((m) => Math.abs(m.y - lead.y) <= 460);

            const isDuetSongActive =
              modeRef.current === "songs" &&
              laneMode === "duet" &&
              focusChannelSet !== null &&
              focusChannelSet.size === 2;

            const orderedWave = [...waveMarbles].sort((a, b) => a.id - b.id);
            const isVocalMarble = (m: { trackChannel?: string }) =>
              (m.trackChannel ?? "").toLowerCase().includes("vocal");
            const vocalWave = orderedWave.filter(isVocalMarble);
            let singleTarget: typeof waveMarbles[number] | null = null;
            let useEnsembleRowFrame = false;

            if (autoFollowCycleRef.current) {
              const switchSec = Math.max(
                6.0,
                Math.min(8.0, (12 * 60) / Math.max(60, world.bpm || 110))
              );
              if (vocalWave.length > 0) {
                // Prioritize locking onto the active coral Vocal/Lyric marble whenever singing is active
                singleTarget =
                  followedMarbleIdRef.current !== null
                    ? vocalWave.find((m) => m.id === followedMarbleIdRef.current) ?? vocalWave[0]
                    : vocalWave[0];
                followedMarbleIdRef.current = singleTarget.id;
                autoFollowTimerRef.current = 0;
              } else {
                singleTarget =
                  followedMarbleIdRef.current !== null
                    ? orderedWave.find((m) => m.id === followedMarbleIdRef.current) ?? null
                    : null;

                if (!singleTarget && orderedWave.length > 0) {
                  const idx = isDuetSongActive
                    ? 0
                    : autoFollowLaneIdxRef.current % orderedWave.length;
                  singleTarget = orderedWave[idx];
                  followedMarbleIdRef.current = singleTarget.id;
                  autoFollowTimerRef.current = 0;
                } else if (
                  singleTarget &&
                  !isDuetSongActive &&
                  orderedWave.length > 1 &&
                  isPlayingRef.current
                ) {
                  autoFollowTimerRef.current += rawDt;
                  if (autoFollowTimerRef.current >= switchSec) {
                    const curIdx = orderedWave.findIndex((m) => m.id === singleTarget!.id);
                    const nextIdx = (curIdx + 1) % orderedWave.length;
                    singleTarget = orderedWave[nextIdx];
                    followedMarbleIdRef.current = singleTarget.id;
                    autoFollowLaneIdxRef.current = nextIdx;
                    autoFollowTimerRef.current = 0;
                  }
                }
              }
            } else if (followModeRef.current === "single") {
              // Single-Ball Follow mode: prioritize active Vocal/Lyric marble; otherwise lock onto ONE marble
              if (vocalWave.length > 0) {
                singleTarget =
                  followedMarbleIdRef.current !== null
                    ? vocalWave.find((m) => m.id === followedMarbleIdRef.current) ?? vocalWave[0]
                    : vocalWave[0];
                followedMarbleIdRef.current = singleTarget.id;
              } else {
                let lockedTarget =
                  followedMarbleIdRef.current !== null
                    ? marbles.find((m) => m.id === followedMarbleIdRef.current) ?? null
                    : null;
                if (!lockedTarget && orderedWave.length > 0) {
                  const idx = singleFollowLaneIdxRef.current % orderedWave.length;
                  lockedTarget = orderedWave[idx];
                  followedMarbleIdRef.current = lockedTarget.id;
                }
                if (lockedTarget) {
                  singleTarget = lockedTarget;
                } else {
                  useEnsembleRowFrame = true;
                }
              }
            } else {
              // Center Frame mode: keep camera horizontally centered across all active parallel marbles
              followedMarbleIdRef.current = null;
              useEnsembleRowFrame = true;
            }

            if (useEnsembleRowFrame && orderedWave.length > 0) {
              let minX = Infinity;
              let maxX = -Infinity;
              let sumY = 0;
              let sumVy = 0;
              for (const m of orderedWave) {
                const mx = m.prevX + (m.x - m.prevX) * alpha;
                const my = m.prevY + (m.y - m.prevY) * alpha;
                if (mx < minX) minX = mx;
                if (mx > maxX) maxX = mx;
                sumY += my;
                sumVy += m.vy;
              }
              const avgY = sumY / orderedWave.length;
              const avgVy = sumVy / orderedWave.length;

              // Include active emitters in horizontal corridor bounds so camera zoom
              // stays rock-steady instead of pumping in/out as balls zigzag left/right
              let corridorMinX = minX;
              let corridorMaxX = maxX;
              for (const em of world.emitters) {
                if (focusChannelSet && em.trackChannel && !focusChannelSet.has(em.trackChannel)) {
                  continue;
                }
                if (em.x < corridorMinX) corridorMinX = em.x;
                if (em.x > corridorMaxX) corridorMaxX = em.x;
              }

              const liveMidX = (minX + maxX) * 0.5;
              const corridorMidX = (corridorMinX + corridorMaxX) * 0.5;
              const tx = orderedWave.length > 1
                ? liveMidX * 0.65 + corridorMidX * 0.35
                : liveMidX;
              const rawTy = avgY + Math.max(-10, Math.min(20, avgVy * 0.04));
              const ty = Math.min(rawTy, maxPieceY + 45);
              const kx = 1 - Math.exp(-6.0 * rawDt);
              const ky = 1 - Math.exp(-8.5 * rawDt);
              cam.focusX += (tx - cam.focusX) * kx;
              cam.focusY += (ty - cam.focusY) * ky;

              // Auto-fit zoom when 2+ parallel marbles are active ONLY if the user hasn't manually zoomed.
              // Once the user scrolls/pinches/clicks +/- to zoom closer (in 16:9 or 9:16), respect their zoom!
              if (
                !userZoomOverrideRef.current &&
                orderedWave.length >= 2 &&
                rect.width > 0 &&
                rect.height > 0
              ) {
                const padWorldX = orderedWave.length >= 3 ? 72 : 86;
                const requiredWorldW = Math.max(
                  300,
                  Math.max(maxX - minX, corridorMaxX - corridorMinX) + padWorldX * 2
                );
                const availW = Math.max(200, rect.width - (rect.width < 720 ? 16 : 24));
                const availH = Math.max(200, rect.height - topMargin - bottomMargin);
                const isShortsCrop = shortsFrameModeRef.current && !isMobileRef.current;
                let fitZoom: number;
                if (is3dRef.current) {
                  const canvasAspect = rect.width / Math.max(1, rect.height);
                  const aspectScale =
                    canvasAspect < 1.18 ? Math.max(0.34, canvasAspect / 1.18) : 1;
                  const effectiveAspect = isShortsCrop
                    ? Math.min(canvasAspect, 9 / 16)
                    : canvasAspect;
                  const visibleWAtZoom1 = (STAGE_H * 1.32 * effectiveAspect) / aspectScale;
                  fitZoom = visibleWAtZoom1 / requiredWorldW;
                } else {
                  const baseScale = Math.min(availW / STAGE_W, availH / STAGE_H);
                  const effectiveFrameW = isShortsCrop
                    ? Math.min(availW, Math.round(rect.height * (9 / 16)))
                    : availW;
                  fitZoom = effectiveFrameW / (baseScale * requiredWorldW);
                }
                const targetFitZoom = Math.max(0.32, Math.min(2.25, fitZoom));
                const kz = 1 - Math.exp(-4.2 * rawDt);
                cam.zoom += (targetFitZoom - cam.zoom) * kz;
                const roundedPct = Math.round(cam.zoom * 100);
                if (Math.abs(roundedPct - lastAutoZoomPctRef.current) >= 2) {
                  lastAutoZoomPctRef.current = roundedPct;
                  setZoomPct(roundedPct);
                }
              }
            } else if (singleTarget) {
              // Single-marble focus (Auto-cycle or manually clicked ball)
              const tx = singleTarget.prevX + (singleTarget.x - singleTarget.prevX) * alpha;
              const rawTy =
                singleTarget.prevY +
                (singleTarget.y - singleTarget.prevY) * alpha +
                Math.max(-10, Math.min(20, singleTarget.vy * 0.04));
              const ty = Math.min(rawTy, maxPieceY + 45);
              const kx = 1 - Math.exp(-7.5 * rawDt);
              const ky = 1 - Math.exp(-8.5 * rawDt);
              cam.focusX += (tx - cam.focusX) * kx;
              cam.focusY += (ty - cam.focusY) * ky;
            }
          } else {
            followedMarbleIdRef.current = null;
            autoFollowTimerRef.current = 0;
            const activeEms = focusChannelSet
              ? world.emitters.filter((e) => !e.trackChannel || focusChannelSet!.has(e.trackChannel))
              : world.emitters;
            const ems = activeEms.length > 0 ? activeEms : world.emitters;
            let fallbackX = STAGE_W * 0.5;
            let fallbackY = STAGE_H * 0.5;
            if (ems.length > 0) {
              let minEx = Infinity;
              let maxEx = -Infinity;
              let sumEy = 0;
              for (const e of ems) {
                if (e.x < minEx) minEx = e.x;
                if (e.x > maxEx) maxEx = e.x;
                sumEy += e.y;
              }
              fallbackX = (minEx + maxEx) * 0.5;
              fallbackY = sumEy / ems.length + 115;
            }
            const k = 1 - Math.exp(-6.0 * rawDt);
            cam.focusX += (fallbackX - cam.focusX) * k;
            cam.focusY += (fallbackY - cam.focusY) * k;
          }
        }

        const vp = computeViewport(
          rect.width,
          rect.height,
          topMargin,
          bottomMargin,
          cam
        );
        vpRef.current = vp;

        const interpAlpha = isPlayingRef.current ? accumulator / FIXED_DT : 1;
        const drag = dragRef.current;
        const draftBar =
          drag.kind === "draw_bar"
            ? {
              ax: drag.ax,
              ay: drag.ay,
              bx: drag.bx,
              by: drag.by,
              material: drag.material,
            }
            : null;

        const showGhost =
          !isPlayingRef.current || drag.kind !== "none" || selectedIdRef.current !== null;
        let ghostBranches: ReturnType<typeof simulateGhostPath> = [];
        const ghostOpts = {
          worldId: currentWorldId,
          worldPhysicsEnabled: useWorldFx,
        };
        if (showGhost) {
          const isActivelyEditing = drag.kind !== "none";
          const firstBar = world.bars[0];
          const firstEm = world.emitters[0];
          const ghostKey = `${world.bars.length}_${world.rails.length}_${world.bumpers.length}_${world.emitters.length}_${world.gravity}_${currentWorldId}_${useWorldFx ? 1 : 0}_${firstBar ? `${Math.round(firstBar.ax)},${Math.round(firstBar.ay)}` : ""}_${firstEm ? `${Math.round(firstEm.x)},${Math.round(firstEm.y)}` : ""}_${activeSongIdRef.current ?? "c"}`;
          if (isActivelyEditing) {
            cachedGhostKey = "";
            if (draftBar && barLength(draftBar) >= 48) {
              world.bars.push({ id: "__draft__", ...draftBar });
              ghostBranches = simulateGhostPath(world, 150, ghostOpts);
              world.bars.pop();
            } else {
              ghostBranches = simulateGhostPath(world, 150, ghostOpts);
            }
          } else if (ghostKey === cachedGhostKey) {
            ghostBranches = cachedGhostBranches;
          } else {
            cachedGhostKey = ghostKey;
            cachedGhostBranches = simulateGhostPath(world, 150, ghostOpts);
            ghostBranches = cachedGhostBranches;
          }
        }

        // Update lead marble position for reactive dioramas
        reactive.marbleCount = world.marbles.length;
        if (world.marbles.length > 0) {
          reactive.leadMarbleX = world.marbles[0].x;
          reactive.leadMarbleY = world.marbles[0].y;
        }

        const renderOpts = {
          mode: modeRef.current,
          selectedId: selectedIdRef.current,
          hoveredId: hoveredIdRef.current,
          showGhost,
          ghostBranches,
          hintOverlay: null,
          draftBar,
          interpAlpha,
          followedMarbleId: followBallRef.current
            ? followedMarbleIdRef.current
            : null,
        };

        if (is3dRef.current && canvas3dRef.current) {
          if (!renderer3dRef.current) {
            try {
              renderer3dRef.current = new OrbitalRenderer3D(canvas3dRef.current, () => {
                // Gracefully fall back to 2D canvas if WebGL context does not auto-restore
                if (contextLostFallbackTimer !== null) {
                  window.clearTimeout(contextLostFallbackTimer);
                }
                contextLostFallbackTimer = window.setTimeout(() => {
                  if (!disposed && is3dRef.current) {
                    is3dRef.current = false;
                    setIs3d(false);
                  }
                }, 1500);
              });
              renderer3dRef.current.setReducedMotion(reducedMotionRef.current);
            } catch {
              is3dRef.current = false;
              setIs3d(false);
            }
          }
          const r3d = renderer3dRef.current;
          if (r3d) {
            r3d.setReducedMotion(reducedMotionRef.current);
            r3d.setCameraViewMode(cameraViewModeRef.current);
            r3d.setCinematicCamEnabled(cinematicCamRef.current);
            r3d.setFocusChannels(
              focusChannelSet,
              modeRef.current === "songs" && laneMode === "duet"
            );
            r3d.setWallWatermark(wallSignatureRef.current);
            r3d.setClimaxFxEnabled(climaxFxEnabledRef.current);
            // Compute muted stem set for gentle 3D bar visual dimming
            const stMap = stemStatesRef.current;
            const stKeys = Object.keys(stMap);
            if (stKeys.length > 0) {
              const anySolo = stKeys.some((k) => stMap[k]?.solo);
              const mutedSet = new Set<string>();
              for (const b of world.bars) {
                if (b.silent || !b.trackChannel) continue;
                const st = stMap[b.trackChannel];
                if (st?.muted || (anySolo && !st?.solo)) {
                  mutedSet.add(b.trackChannel);
                }
              }
              r3d.setMutedChannels(mutedSet.size > 0 ? mutedSet : null);
            } else {
              r3d.setMutedChannels(null);
            }
            r3d.resize(rect.width, rect.height);
            r3d.render(
              world,
              cam,
              interpAlpha,
              selectedIdRef.current,
              reactive,
              isPlayingRef.current
            );
            const ctx = canvas.getContext("2d");
            if (ctx) {
              ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
              r3d.renderOverlay(ctx, rect.width, rect.height, world, renderOpts);
            }
          }
        } else {
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            renderWorld(ctx, vp, world, renderOpts);
          }
        }

        // Update hairline song progress bar & clock text directly on DOM (zero React re-renders!)
        if (activeSongIdRef.current !== null && modeRef.current === "songs") {
          const totalTicks = Math.max(120, songTotalTicksRef.current);
          const clampedTicks = Math.min(songElapsedTicksRef.current, totalTicks);
          const ratio = Math.max(0, Math.min(1, clampedTicks / totalTicks));
          if (progressFillRef.current) {
            progressFillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
          }
          if (songTimeTextRef.current) {
            const elapsedSec = Math.max(0, Math.floor(clampedTicks * FIXED_DT));
            const totalSec = Math.max(1, Math.round(totalTicks * FIXED_DT));
            const key = `${elapsedSec}/${totalSec}`;
            if (key !== lastTimeReadoutKeyRef.current) {
              lastTimeReadoutKeyRef.current = key;
              const em = Math.floor(elapsedSec / 60);
              const es = elapsedSec % 60;
              const tm = Math.floor(totalSec / 60);
              const ts = totalSec % 60;
              songTimeTextRef.current.textContent = `${em}:${String(es).padStart(2, "0")} / ${tm}:${String(ts).padStart(2, "0")}`;
            }
          }
        }
      }

      scheduleNext();
      return capturedHits;
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        pausedByHidden = true;
        cancelNextFrame?.();
        cancelNextFrame = null;
      } else {
        pausedByHidden = false;
        lastTime = performance.now();
        accumulator = 0;
        renderer3dRef.current?.resetClock();
        scheduleNext();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    if (isCaptureMode) {
      const wAny = window as unknown as Record<string, unknown>;
      wAny.__orbitalCapture = {
        stepAndGrabFrame: (
          ticks: number,
          outW = 720,
          outH = 1280,
          headline = "Orbital Chime",
          subtitle = "Astronomia · EDM",
          accentHex = "#58D5FF"
        ) => {
          const hits = frameLoop(performance.now(), ticks);
          if (!captureCompCanvas || captureCompCanvas.width !== outW || captureCompCanvas.height !== outH) {
            captureCompCanvas = document.createElement("canvas");
            captureCompCanvas.width = outW;
            captureCompCanvas.height = outH;
          }
          const cCtx = captureCompCanvas.getContext("2d");
          let dataUrl = "";
          if (cCtx) {
            cCtx.fillStyle = "#0d1118";
            cCtx.fillRect(0, 0, outW, outH);
            const c3d = canvas3dRef.current;
            const c2d = canvasRef.current;
            if (c3d && c3d.style.display !== "none" && c3d.width > 0 && c3d.height > 0) {
              cCtx.drawImage(c3d, 0, 0, outW, outH);
            }
            if (c2d && c2d.width > 0 && c2d.height > 0) {
              cCtx.drawImage(c2d, 0, 0, outW, outH);
            }
            // Crisp vertical TikTok / YouTube Shorts header inside top-safe-zone
            const topY = Math.round(outH * 0.145);
            cCtx.save();
            cCtx.textAlign = "center";
            cCtx.textBaseline = "middle";
            cCtx.shadowColor = "rgba(6, 10, 18, 0.78)";
            cCtx.shadowBlur = 16;
            cCtx.shadowOffsetY = 3;
            if (headline) {
              cCtx.font = `800 ${Math.round(outW * 0.058)}px "Inter", system-ui, sans-serif`;
              cCtx.fillStyle = "#FFFFFF";
              cCtx.fillText(headline, outW * 0.5, topY);
            }
            if (subtitle) {
              cCtx.font = `800 ${Math.round(outW * 0.042)}px "Inter", system-ui, sans-serif`;
              cCtx.fillStyle = accentHex;
              cCtx.fillText(subtitle, outW * 0.5, topY + Math.round(outW * 0.068));
            }
            cCtx.restore();
            dataUrl = captureCompCanvas.toDataURL("image/jpeg", 0.93);
          }
          return {
            dataUrl,
            hits,
            tick: songElapsedTicksRef.current,
            totalTicks: songTotalTicksRef.current,
          };
        },
        getInfo: () => ({
          songId: activeSongIdRef.current,
          totalTicks: songTotalTicksRef.current,
          bpm: worldRef.current.bpm,
          is3d: is3dRef.current,
          barsCount: worldRef.current.bars.length,
        }),
      };
    } else if (!pausedByHidden) {
      const initialRaf = requestAnimationFrame(frameLoop);
      cancelNextFrame = () => cancelAnimationFrame(initialRaf);
    }

    return () => {
      disposed = true;
      if (isCaptureMode) {
        delete (window as unknown as Record<string, unknown>).__orbitalCapture;
      }
      document.removeEventListener("visibilitychange", onVisibilityChange);
      cancelNextFrame?.();
      if (contextLostFallbackTimer !== null) {
        window.clearTimeout(contextLostFallbackTimer);
      }
      if (renderer3dRef.current) {
        renderer3dRef.current.dispose();
        renderer3dRef.current = null;
      }
    };
  }, []);

  // Hit-testing in logical stage coordinates
  const hitTestWorld = useCallback((wx: number, wy: number) => {
    const world = worldRef.current;

    for (let i = world.bars.length - 1; i >= 0; i--) {
      const b = world.bars[i];
      if (b.locked) continue;
      if (distSq(wx, wy, b.ax, b.ay) <= 18 * 18) {
        return { kind: "bar_end" as const, bar: b, end: "a" as const };
      }
      if (distSq(wx, wy, b.bx, b.by) <= 18 * 18) {
        return { kind: "bar_end" as const, bar: b, end: "b" as const };
      }
    }

    for (let i = world.bumpers.length - 1; i >= 0; i--) {
      const bmp = world.bumpers[i];
      if (bmp.locked) continue;
      if (distSq(wx, wy, bmp.x, bmp.y) <= (bmp.radius + 8) ** 2) {
        return { kind: "bumper" as const, item: bmp };
      }
    }

    for (let i = world.splitters.length - 1; i >= 0; i--) {
      const spl = world.splitters[i];
      if (spl.locked) continue;
      if (distSq(wx, wy, spl.x, spl.y) <= (spl.radius + 8) ** 2) {
        return { kind: "splitter" as const, item: spl };
      }
    }

    for (let i = world.emitters.length - 1; i >= 0; i--) {
      const em = world.emitters[i];
      if (em.locked) continue;
      if (distSq(wx, wy, em.x, em.y) <= 24 * 24) {
        return { kind: "emitter" as const, item: em };
      }
    }

    for (let i = (world.rails ?? []).length - 1; i >= 0; i--) {
      const r = world.rails[i];
      if (r.locked) continue;
      const geom = buildRailGeometry(r);
      if (distSq(wx, wy, geom.entryPoint.x, geom.entryPoint.y) <= 18 * 18) {
        return { kind: "rail_handle" as const, rail: r, end: "entry" as const };
      }
      if (distSq(wx, wy, geom.exitPoint.x, geom.exitPoint.y) <= 18 * 18) {
        return { kind: "rail_handle" as const, rail: r, end: "exit" as const };
      }
      const pts = geom.centerPoints;
      for (let j = 0; j < pts.length - 1; j++) {
        const { cx, cy } = closestPointOnSegment(
          wx,
          wy,
          pts[j].x,
          pts[j].y,
          pts[j + 1].x,
          pts[j + 1].y
        );
        const up = geom.upNormals[j];
        const hitBody = distSq(wx, wy, cx, cy) <= 18 * 18;
        const hitTop =
          distSq(wx, wy, cx + up.x * geom.supportHeight, cy + up.y * geom.supportHeight) <=
          14 * 14;
        if (hitBody || hitTop) {
          return { kind: "rail_body" as const, rail: r };
        }
      }
    }

    for (let i = world.bars.length - 1; i >= 0; i--) {
      const b = world.bars[i];
      if (b.locked) continue;
      const { cx, cy } = closestPointOnSegment(wx, wy, b.ax, b.ay, b.bx, b.by);
      if (distSq(wx, wy, cx, cy) <= 16 * 16) {
        return { kind: "bar_body" as const, bar: b };
      }
    }

    return null;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    synthEngine.unlock();
    if (cinemaModeRef.current) {
      setCinemaMode(false);
      setHudIdleHidden(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    // Track multi-touch pointers for smooth 2-finger pinch-to-zoom & pan on mobile
    if (e.pointerType === "touch") {
      touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
      if (touchPointersRef.current.size === 2) {
        const pts = Array.from(touchPointersRef.current.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        pinchStateRef.current = {
          startDist: dist,
          startZoom: cameraRef.current.zoom,
          startMidX: midX,
          startMidY: midY,
          startFocusX: cameraRef.current.focusX,
          startFocusY: cameraRef.current.focusY,
        };
        dragRef.current = { kind: "none" };
        userZoomOverrideRef.current = true;
        return;
      }
    }

    const pt =
      (is3dRef.current && renderer3dRef.current
        ? renderer3dRef.current.screenToStage(e.clientX, e.clientY, rect)
        : null) ?? screenToWorld(vpRef.current, e.clientX - rect.left, e.clientY - rect.top);

    // Clicking a marble while Follow mode is active locks camera onto that marble
    if (followBallRef.current && e.button === 0) {
      const clickedMarble = worldRef.current.marbles.find(
        (m) => distSq(pt.x, pt.y, m.x, m.y) <= (m.radius + 14) ** 2
      );
      if (clickedMarble) {
        setAutoFollowCycle(false);
        setFollowMode("single");
        followModeRef.current = "single";
        followedMarbleIdRef.current = clickedMarble.id;
        syncUi();
        return;
      }
    }

    const hit = hitTestWorld(pt.x, pt.y);

    // On mobile in Songs viewing mode (when edit tools are closed), 1-finger touch drag pans camera
    if (
      e.pointerType === "touch" &&
      modeRef.current === "songs" &&
      !mobileEditToolsRef.current &&
      !hit
    ) {
      if (followBallRef.current) setFollowBall(false);
      dragRef.current = {
        kind: "pan_camera",
        startClientX: e.clientX,
        startClientY: e.clientY,
        origFocusX: cameraRef.current.focusX,
        origFocusY: cameraRef.current.focusY,
      };
      return;
    }

    if (e.button === 1 || (e.button === 2 && !hit)) {
      if (followBallRef.current) setFollowBall(false);
      canvas.setPointerCapture(e.pointerId);
      dragRef.current = {
        kind: "pan_camera",
        startClientX: e.clientX,
        startClientY: e.clientY,
        origFocusX: cameraRef.current.focusX,
        origFocusY: cameraRef.current.focusY,
      };
      return;
    }

    if (e.button === 2) {
      if (hit) {
        const id =
          hit.kind === "bar_end" || hit.kind === "bar_body"
            ? hit.bar.id
            : hit.kind === "rail_handle" || hit.kind === "rail_body"
              ? hit.rail.id
              : hit.item.id;
        setSelectedId(id);
        selectedIdRef.current = id;
        handleDeleteSelected();
      }
      return;
    }

    setShowTip(false);
    canvas.setPointerCapture(e.pointerId);

    if (hit) {
      const snap = cloneEditableSnapshot(worldRef.current);
      if (hit.kind === "bar_end") {
        setSelectedId(hit.bar.id);
        const note = lengthToNote(
          barLength(hit.bar),
          worldRef.current.scaleId,
          hit.bar.material
        );
        dragRef.current = {
          kind: "drag_end",
          id: hit.bar.id,
          end: hit.end,
          lastDegree: note.degree,
          snapshotBefore: snap,
        };
      } else if (hit.kind === "bar_body") {
        setSelectedId(hit.bar.id);
        dragRef.current = {
          kind: "move_bar",
          id: hit.bar.id,
          startWorldX: pt.x,
          startWorldY: pt.y,
          origAx: hit.bar.ax,
          origAy: hit.bar.ay,
          origBx: hit.bar.bx,
          origBy: hit.bar.by,
          snapshotBefore: snap,
        };
      } else if (hit.kind === "rail_handle") {
        setSelectedId(hit.rail.id);
        dragRef.current = {
          kind: "drag_rail_handle",
          id: hit.rail.id,
          end: hit.end,
          origRot: hit.rail.rotation,
          origStartAngle: Math.atan2(pt.y - hit.rail.y, pt.x - hit.rail.x),
          snapshotBefore: snap,
        };
      } else if (hit.kind === "rail_body") {
        setSelectedId(hit.rail.id);
        dragRef.current = {
          kind: "move_rail",
          id: hit.rail.id,
          startWorldX: pt.x,
          startWorldY: pt.y,
          origX: hit.rail.x,
          origY: hit.rail.y,
          snapshotBefore: snap,
        };
      } else {
        setSelectedId(hit.item.id);
        dragRef.current = {
          kind: "move_circle",
          targetType: hit.kind,
          id: hit.item.id,
          snapshotBefore: snap,
        };
      }
      return;
    }

    setSelectedId(null);
    const clamped = clampToWorkspace(pt.x, pt.y, vpRef.current);

    if (isMaterialTool(activeTool)) {
      dragRef.current = {
        kind: "draw_bar",
        ax: clamped.x,
        ay: clamped.y,
        bx: clamped.x,
        by: clamped.y,
        material: activeTool,
        lastDegree: -1,
      };
    } else {
      pushUndo();
      const w = worldRef.current;
      const newId = `${activeTool}_${Date.now()}`;
      if (activeTool === "bumper") {
        w.bumpers.push({ id: newId, x: clamped.x, y: clamped.y, radius: 22 });
        synthEngine.playBumperHit(clamped.x, 300);
      } else if (activeTool === "splitter") {
        w.splitters.push({ id: newId, x: clamped.x, y: clamped.y, radius: 20 });
        synthEngine.playSplitterChime(clamped.x);
      } else if (activeTool === "rail") {
        const newRail: TransferRailPiece = {
          id: newId,
          variant: "u",
          x: clamped.x,
          y: clamped.y,
          rotation: 0.14,
          armLength: 118,
          openingAngle: 80,
          curvature: 0.8,
          slopeBias: 0.12,
          railSpacing: 12.8,
          bridgeSpacing: 18,
          boost: 0.38,
        };
        if (!w.rails) w.rails = [];
        w.rails.push(newRail);
        synthEngine.playUiTick();
      } else if (activeTool === "emitter") {
        w.emitters.push({
          id: newId,
          x: clamped.x,
          y: clamped.y,
          vx: 0,
          vy: 0,
          beatInterval: 2,
          phaseOffset: 0,
          nextEmitBeat: Math.ceil(w.beatClock),
        });
        synthEngine.playUiTick();
      }
      setSelectedId(newId);
      syncUi();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (e.pointerType === "touch" && touchPointersRef.current.has(e.pointerId)) {
      touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPointersRef.current.size === 2 && pinchStateRef.current) {
        const pts = Array.from(touchPointersRef.current.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        const ps = pinchStateRef.current;
        const nextZoom = Math.max(
          0.28,
          Math.min(5.0, ps.startZoom * (dist / ps.startDist))
        );
        userZoomOverrideRef.current = true;
        cameraRef.current.zoom = nextZoom;
        if (!followBallRef.current) {
          const s = vpRef.current.scale || 1;
          cameraRef.current.focusX = ps.startFocusX - (midX - ps.startMidX) / s;
          cameraRef.current.focusY = ps.startFocusY - (midY - ps.startMidY) / s;
        }
        const pct = Math.round(nextZoom * 100);
        lastAutoZoomPctRef.current = pct;
        setZoomPct(pct);
        return;
      }
    }
    const rect = canvas.getBoundingClientRect();
    const pt =
      (is3dRef.current && renderer3dRef.current
        ? renderer3dRef.current.screenToStage(e.clientX, e.clientY, rect)
        : null) ?? screenToWorld(vpRef.current, e.clientX - rect.left, e.clientY - rect.top);
    const clamped = clampToWorkspace(pt.x, pt.y, vpRef.current);
    const drag = dragRef.current;

    if (drag.kind === "none") {
      const hit = hitTestWorld(pt.x, pt.y);
      hoveredIdRef.current = hit
        ? hit.kind === "bar_end" || hit.kind === "bar_body"
          ? hit.bar.id
          : hit.kind === "rail_handle" || hit.kind === "rail_body"
            ? hit.rail.id
            : hit.item.id
        : null;
      return;
    }

    if (drag.kind === "pan_camera") {
      const s = vpRef.current.scale || 1;
      cameraRef.current.focusX =
        drag.origFocusX - (e.clientX - drag.startClientX) / s;
      cameraRef.current.focusY =
        drag.origFocusY - (e.clientY - drag.startClientY) / s;
      return;
    }

    if (drag.kind === "draw_bar") {
      drag.bx = clamped.x;
      drag.by = clamped.y;
      const len = Math.hypot(drag.bx - drag.ax, drag.by - drag.ay);
      if (len >= 48) {
        const note = lengthToNote(len, worldRef.current.scaleId, drag.material);
        if (note.degree !== drag.lastDegree) {
          drag.lastDegree = note.degree;
          synthEngine.playNotePreviewTick(
            len,
            worldRef.current.scaleId,
            drag.material,
            (drag.ax + drag.bx) * 0.5
          );
        }
      }
    } else if (drag.kind === "move_bar") {
      const bar = worldRef.current.bars.find((b) => b.id === drag.id);
      if (!bar) return;
      const dx = pt.x - drag.startWorldX;
      const dy = pt.y - drag.startWorldY;
      bar.ax = drag.origAx + dx;
      bar.ay = drag.origAy + dy;
      bar.bx = drag.origBx + dx;
      bar.by = drag.origBy + dy;
    } else if (drag.kind === "drag_end") {
      const bar = worldRef.current.bars.find((b) => b.id === drag.id);
      if (!bar) return;
      const otherX = drag.end === "a" ? bar.bx : bar.ax;
      const otherY = drag.end === "a" ? bar.by : bar.ay;
      const dist = Math.hypot(clamped.x - otherX, clamped.y - otherY);
      if (dist >= 44) {
        if (drag.end === "a") {
          bar.ax = clamped.x;
          bar.ay = clamped.y;
        } else {
          bar.bx = clamped.x;
          bar.by = clamped.y;
        }
        const len = barLength(bar);
        const note = lengthToNote(len, worldRef.current.scaleId, bar.material);
        if (note.degree !== drag.lastDegree) {
          drag.lastDegree = note.degree;
          synthEngine.playNotePreviewTick(
            len,
            worldRef.current.scaleId,
            bar.material,
            (bar.ax + bar.bx) * 0.5
          );
        }
      }
    } else if (drag.kind === "move_rail") {
      const rail = (worldRef.current.rails ?? []).find((r) => r.id === drag.id);
      if (rail) {
        rail.x = drag.origX + (pt.x - drag.startWorldX);
        rail.y = drag.origY + (pt.y - drag.startWorldY);
      }
    } else if (drag.kind === "drag_rail_handle") {
      const rail = (worldRef.current.rails ?? []).find((r) => r.id === drag.id);
      if (rail) {
        const curAng = Math.atan2(pt.y - rail.y, pt.x - rail.x);
        rail.rotation = drag.origRot + (curAng - drag.origStartAngle);
        const dist = Math.hypot(pt.x - rail.x, pt.y - rail.y);
        rail.armLength = Math.max(65, Math.min(210, dist));
        syncUi();
      }
    } else if (drag.kind === "move_circle") {
      const w = worldRef.current;
      const arr =
        drag.targetType === "bumper"
          ? w.bumpers
          : drag.targetType === "splitter"
            ? w.splitters
            : w.emitters;
      const item = arr.find((i) => i.id === drag.id);
      if (item) {
        item.x = clamped.x;
        item.y = clamped.y;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "touch") {
      touchPointersRef.current.delete(e.pointerId);
      if (touchPointersRef.current.size < 2) {
        pinchStateRef.current = null;
      }
    }
    const drag = dragRef.current;
    if (drag.kind === "pan_camera") {
      dragRef.current = { kind: "none" };
      return;
    }

    if (drag.kind === "draw_bar") {
      const len = Math.hypot(drag.bx - drag.ax, drag.by - drag.ay);
      if (len >= 48) {
        pushUndo();
        const newBar: BarPiece = {
          id: `bar_${Date.now()}`,
          ax: drag.ax,
          ay: drag.ay,
          bx: drag.bx,
          by: drag.by,
          material: drag.material,
        };
        worldRef.current.bars.push(newBar);
        setSelectedId(newBar.id);
        synthEngine.playBarHit(
          newBar.material,
          len,
          worldRef.current.scaleId,
          (newBar.ax + newBar.bx) * 0.5,
          360
        );
        syncUi();
      }
    } else if (
      drag.kind === "move_bar" ||
      drag.kind === "drag_end" ||
      drag.kind === "move_circle" ||
      drag.kind === "move_rail" ||
      drag.kind === "drag_rail_handle"
    ) {
      undoStackRef.current.push(drag.snapshotBefore);
      if (undoStackRef.current.length > 40) undoStackRef.current.shift();
      redoStackRef.current = [];
      syncUi();
    }
    dragRef.current = { kind: "none" };
  };

  const hasSelection = useMemo(() => {
    if (!selectedId) return false;
    const w = worldRef.current;
    return (
      w.bars.some((b) => b.id === selectedId && !b.locked) ||
      w.bumpers.some((b) => b.id === selectedId && !b.locked) ||
      w.splitters.some((s) => s.id === selectedId && !s.locked) ||
      (w.rails ?? []).some((r) => r.id === selectedId && !r.locked) ||
      (w.emitters.length > 1 &&
        w.emitters.some((e) => e.id === selectedId && !e.locked))
    );
  }, [selectedId, mode]);

  const stepManualZoom = (factor: number) => {
    const cam = cameraRef.current;
    const nextZoom = Math.max(0.28, Math.min(5.0, cam.zoom * factor));
    userZoomOverrideRef.current = true;
    cam.zoom = nextZoom;
    const pct = Math.round(nextZoom * 100);
    lastAutoZoomPctRef.current = pct;
    setZoomPct(pct);
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    const vp = vpRef.current;
    const cam = cameraRef.current;
    const factor = Math.exp(-e.deltaY * 0.00115);
    const nextZoom = Math.max(0.28, Math.min(5.0, cam.zoom * factor));
    userZoomOverrideRef.current = true;

    if (!followBallRef.current) {
      const wx = (localX - vp.offsetX) / vp.scale;
      const wy = (localY - vp.offsetY) / vp.scale;
      const nextScale = vp.baseScale * nextZoom;
      const topMargin = rect.width < 760 ? 102 : 56;
      const bottomMargin = rect.width < 760 ? 114 : 78;
      const availH = Math.max(200, rect.height - topMargin - bottomMargin);
      const centerX = rect.width * 0.5;
      const centerY = topMargin + availH * 0.5;
      const nextOffsetX = localX - wx * nextScale;
      const nextOffsetY = localY - wy * nextScale;
      cam.focusX = (centerX - nextOffsetX) / nextScale;
      cam.focusY = (centerY - nextOffsetY) / nextScale;
    }
    cam.zoom = nextZoom;
    const pct = Math.round(nextZoom * 100);
    lastAutoZoomPctRef.current = pct;
    setZoomPct(pct);
  };

  const activeMechanic = getWorldMechanic(activeWorldId);
  const activeWorldTheme = backgroundThemeManager.getEffectiveTheme();

  const hasOpenOverlay =
    studioOpen ||
    galleryOpen ||
    styleModalOpen ||
    stemMixerOpen ||
    motionPanelOpen ||
    selectedId !== null;
  const isHudHidden =
    (cinemaMode && !hasOpenOverlay) ||
    (hudIdleHidden && !hasOpenOverlay && mode === "songs");

  const stemRank = (id: string): number => {
    const k = id.toLowerCase();
    if (k.includes("melody") || k.includes("lead") || k === "main") return 0;
    if (k.includes("counter")) return 1;
    if (k.includes("harm") || k.includes("chord") || k.includes("arp") || k.includes("accomp")) return 2;
    if (k.includes("bass") || k.includes("sub")) return 3;
    if (k.includes("drum") || k.includes("perc") || k.includes("rhythm")) return 4;
    if (k === "default") return 5;
    return 6;
  };
  const stemCounts = new Map<string, number>();
  for (const bar of worldRef.current.bars) {
    if (bar.silent) continue;
    const ch = bar.trackChannel ?? "default";
    stemCounts.set(ch, (stemCounts.get(ch) ?? 0) + 1);
  }
  const activeStemChannels: StemChannelInfo[] = Array.from(stemCounts.entries())
    .map(([id, barCount]) => ({ id, barCount }))
    .sort((a, b) => stemRank(a.id) - stemRank(b.id) || a.id.localeCompare(b.id));

  const hasActiveStemEdit =
    Object.values(stemStates).some(
      (st) => st.muted || st.solo || Math.abs(st.volume - 1) > 0.02
    ) ||
    Math.abs(reverbAmount - 1.0) > 0.03 ||
    Math.abs(delayAmount - 0.9) > 0.03;

  const handleOpenStemMixerToggle = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    setGalleryOpen(false);
    setStyleModalOpen(false);
    setMotionPanelOpen(false);
    setCinemaMode(false);
    setStemMixerOpen((v) => !v);
  };

  const handleToggleCinematicCam = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    setCinematicCam((prev) => {
      const next = !prev;
      if (next && !is3dRef.current) {
        setIs3d(true);
      }
      return next;
    });
  };

  const handleToggleCinemaMode = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    setCinemaMode((v) => !v);
  };

  const handleToggleGraphicsQuality = () => {
    synthEngine.unlock();
    synthEngine.playUiTick();
    const next = graphicsQuality === "low" ? "high" : "low";
    userForcedHighQualityRef.current = next === "high";
    backgroundThemeManager.setQuality(next);
  };

  const activeSongDisplayTitle = (() => {
    if (!activeSongId) return mode === "create" ? (locale === "vi" ? "Sáng tạo" : "Sandbox") : "";
    const builtIn = MARBLE_SONGS.find((s) => s.id === activeSongId);
    if (builtIn) return locale === "vi" ? builtIn.titleVi : builtIn.titleEn;
    const custom = customSongs.find((c) => c.id === activeSongId);
    if (custom) return custom.title;
    return "";
  })();

  return (
    <div
      data-active-world={activeWorldId}
      data-bar-style={activeBarStyle}
      data-world-fx={worldPhysicsEnabled ? "on" : "off"}
      onWheel={(e) => {
        if (shortsFrameMode && e.target === e.currentTarget) {
          handleCanvasWheel(e);
        }
      }}
      style={{
        position: "relative",
        width: "100%",
        height: "100dvh",
        backgroundColor: shortsFrameMode ? "#0d1118" : undefined,
        display: shortsFrameMode ? "flex" : undefined,
        alignItems: shortsFrameMode ? "center" : undefined,
        justifyContent: shortsFrameMode ? "center" : undefined,
        overflow: "hidden",
      }}
    >
      <TopBar
        t={t}
        locale={locale}
        onToggleLocale={() =>
          setLocale((prev) => (prev === "en" ? "vi" : "en"))
        }
        mode={mode}
        onChangeMode={handleChangeMode}
        presetId={presetId}
        onSelectPreset={loadCreatePreset}
        scaleId={scaleId}
        onChangeScale={(nextScale) => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          worldRef.current.scaleId = nextScale;
          setScaleId(nextScale);
        }}
        bpm={bpm}
        onChangeBpm={(nextBpm) => {
          if (activeSongIdRef.current) {
            setBpm(nextBpm);
            if (bpmDebounceRef.current !== null) {
              window.clearTimeout(bpmDebounceRef.current);
            }
            bpmDebounceRef.current = window.setTimeout(() => {
              bpmDebounceRef.current = null;
              resculptActiveSong(nextBpm);
            }, 140);
          } else {
            worldRef.current.bpm = nextBpm;
            synthEngine.setBpm(nextBpm);
            rhythmEngine.setBpm(nextBpm);
            setBpm(nextBpm);
          }
        }}
        muted={muted}
        onToggleMute={() => {
          synthEngine.unlock();
          const next = !muted;
          synthEngine.setMuted(next);
          setMuted(next);
        }}
        activeSongId={activeSongId}
        activeSongTimbre={activeSongTimbre}
        isPlaying={isPlaying}
        customSongs={customSongs}
        authUser={authSummary}
        cloudSyncBusy={cloudSyncBusy}
        authError={authError}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onImportCustomSongs={handleImportPersonalSongs}
        onSelectRelativeSong={handleSelectRelativeSong}
        onLoadSongWorld={handleLoadSongWorld}
        compactDuet={heroLaneMode === "duet"}
        onOpenStudio={(draft) => {
          setStudioDraft(draft ?? null);
          setStudioOpen(true);
        }}
        onDeleteCustomSong={handleDeletePersonalSong}
        galleryOpen={galleryOpen}
        onOpenGallery={() => {
          setStyleModalOpen(false);
          setStemMixerOpen(false);
          setGalleryOpen((v) => !v);
        }}
        activeBgAccentHex={activeBgAccentHex}
        styleModalOpen={styleModalOpen}
        onOpenStyleModal={() => {
          setGalleryOpen(false);
          setStemMixerOpen(false);
          setStyleModalOpen((v) => !v);
        }}
        activeStyleAccentHex={activeStyleAccentHex}
        isMobile={isMobile}
        is3d={is3d}
        onToggle3d={() => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setIs3d((v) => !v);
        }}
        simSpeed={simSpeed}
        onCycleSimSpeed={() => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setSimSpeed((s) =>
            s === 0.7 ? 0.55 : s === 0.55 ? 1 : s === 1 ? 0.85 : 0.7
          );
        }}
        zoomPct={zoomPct}
        onResetZoom={() => {
          userZoomOverrideRef.current = false;
          const defaultZoom =
            mode === "songs"
              ? getSongAutoZoom(
                  isMobileRef.current,
                  heroLaneModeRef.current === "duet" &&
                    (shortsFrameModeRef.current || isMobileRef.current)
                )
              : 1;
          const ems = worldRef.current.emitters;
          const fx =
            ems.length > 0
              ? autoFollowCycle
                ? ems[0].x
                : (Math.min(...ems.map((e) => e.x)) + Math.max(...ems.map((e) => e.x))) * 0.5
              : STAGE_W * 0.5;
          cameraRef.current = {
            zoom: defaultZoom,
            focusX: fx,
            focusY:
              mode === "songs"
                ? ems.length > 0
                  ? autoFollowCycle
                    ? ems[0].y + 115
                    : Math.min(...ems.map((e) => e.y)) + 135
                  : 220
                : STAGE_H * 0.5,
          };
          const pct = Math.round(defaultZoom * 100);
          lastAutoZoomPctRef.current = pct;
          setZoomPct(pct);
        }}
        motionPanelOpen={motionPanelOpen}
        onToggleMotionPanel={() => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setMotionPanelOpen((v) => !v);
        }}
        hasCustomMotion={
          Math.abs(songMotion.fallSpeedScale - DEFAULT_FALL_SPEED_SCALE) > 0.01 ||
          Math.abs(songMotion.barSpacingScale - DEFAULT_BAR_SPACING_SCALE) > 0.01
        }
        hudHidden={isHudHidden}
        favoriteIds={favoriteIds}
        onToggleFavorite={handleToggleFavorite}
        autoNext={autoNext}
        onToggleAutoNext={() => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setAutoNext((v) => !v);
        }}
        cinematicCam={cinematicCam}
        onToggleCinematicCam={handleToggleCinematicCam}
        stemMixerOpen={stemMixerOpen}
        hasActiveStemEdit={hasActiveStemEdit}
        onOpenStemMixer={handleOpenStemMixerToggle}
        cinemaMode={cinemaMode}
        onToggleCinemaMode={handleToggleCinemaMode}
        graphicsQuality={graphicsQuality}
        onToggleGraphicsQuality={handleToggleGraphicsQuality}
        shareModalOpen={shareModalOpen}
        onOpenShareModal={() => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setGalleryOpen(false);
          setStyleModalOpen(false);
          setStemMixerOpen(false);
          setShareModalOpen((v) => !v);
        }}
      />

      <BackgroundGalleryModal
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        t={t}
        locale={locale}
      />

      <InstrumentStyleModal
        open={styleModalOpen}
        onClose={() => setStyleModalOpen(false)}
        t={t}
        locale={locale}
      />

      {shareModalOpen && (() => {
        const publicSong = MARBLE_SONGS.find((s) => s.id === activeSongId);
        const personalSong = publicSong
          ? null
          : customSongs.find((c) => c.id === activeSongId);
        const resolvedTitle = publicSong
          ? locale === "vi"
            ? publicSong.titleVi
            : publicSong.titleEn
          : personalSong
            ? personalSong.title
            : locale === "vi"
              ? DEFAULT_SONG.titleVi
              : DEFAULT_SONG.titleEn;
        return (
          <CommunityLaunchModal
            locale={locale}
            isMobile={isMobile}
            mode={mode}
            activeSongId={activeSongId}
            activeSongTitle={resolvedTitle}
            activeSongIsPublic={Boolean(publicSong)}
            isCreator={Boolean(
              authUser && isVerifiedCreatorEmail(authUser.email, authUser.emailVerified)
            )}
            onBuildShareUrl={() => {
              const base = `${window.location.origin}${window.location.pathname}`;
              if (mode === "create") {
                return `${base}${encodeSandboxShareHash(worldRef.current)}`;
              }
              if (publicSong) {
                return `${base}?song=${encodeURIComponent(publicSong.id)}`;
              }
              return base;
            }}
            onSignInGoogle={handleSignInGoogle}
            onClose={() => setShareModalOpen(false)}
          />
        );
      })()}

      {studioOpen && (
        <SongStudioModal
          locale={locale}
          initialDraft={studioDraft}
          initialTab={
            window.location.hash === "#studio=mp3" ? "import" : "compose"
          }
          compactDuet={heroLaneMode === "duet"}
          onClose={() => setStudioOpen(false)}
          onSaveDraft={(draft) => {
            persistPersonalSong(draft, "custom");
          }}
          onBuildSongWorld={(world, _song, draft, originalAudio) => {
            persistPersonalSong(draft, "custom");
            handleLoadSongWorld(world, draft.id, draft.leadVoice, true, originalAudio);
          }}
        />
      )}

      {!studioOpen &&
        selectedId &&
        (() => {
          const bar = worldRef.current.bars.find((b) => b.id === selectedId);
          if (bar) {
            return (
              <BarInspectorPill
                locale={locale}
                bar={bar}
                scaleId={scaleId}
                onUpdateBar={(patch) => {
                  pushUndo();
                  Object.assign(bar, patch);
                  syncUi();
                }}
              />
            );
          }
          const rail = (worldRef.current.rails ?? []).find((r) => r.id === selectedId);
          if (rail) {
            return (
              <RailInspectorPill
                locale={locale}
                rail={rail}
                onUpdateRail={(patch) => {
                  pushUndo();
                  Object.assign(rail, patch);
                  syncUi();
                }}
              />
            );
          }
          return null;
        })()}

      <div
        style={
          shortsFrameMode
            ? {
                position: "relative",
                height: "100%",
                aspectRatio: "9 / 16",
                maxWidth: "100vw",
                overflow: "hidden",
                boxShadow: "0 0 64px rgba(0, 0, 0, 0.72)",
                borderLeft: "1px solid rgba(255, 255, 255, 0.12)",
                borderRight: "1px solid rgba(255, 255, 255, 0.12)",
              }
            : {
                position: "relative",
                width: "100%",
                height: "100%",
              }
        }
      >
        <canvas
          ref={canvas3dRef}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            display: is3d ? "block" : "none",
            pointerEvents: "none",
          }}
        />

        <canvas
          ref={canvasRef}
          onContextMenu={(e) => e.preventDefault()}
          onWheel={handleCanvasWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            display: "block",
            touchAction: "none",
            cursor: "crosshair",
          }}
        />

        <ShowcaseOverlay
          locale={locale}
          active={shortsFrameMode || rec16x9Mode}
          shortsFrameMode={shortsFrameMode}
          hudHidden={isHudHidden}
          songTitle={activeSongDisplayTitle}
          accentHex={activeStyleAccentHex}
          canvas3dRef={canvas3dRef}
          canvas2dRef={canvasRef}
          wallSignature={wallSignature}
          onChangeWallSignature={setWallSignature}
          climaxFxEnabled={climaxFxEnabled}
          onToggleClimaxFx={() => setClimaxFxEnabled((v) => !v)}
          defaultNoTitle={rec16x9Mode}
          default1080p={rec16x9Mode}
          alwaysShowControls={rec16x9Mode}
          autoStopSec={rec16x9Mode ? 14 : undefined}
          onRestartSongFromZero={() => {
            if (modeRef.current === "songs" && activeSongIdRef.current) {
              resculptActiveSong();
              setIsPlaying(true);
            } else {
              handleResetOrClear();
              setIsPlaying(true);
            }
          }}
          onExitShowcase={() => setShortsFrameMode(false)}
        />
      </div>

      {/* Signature World Mechanic HUD Pill (bottom-left above DockBar, zero TopBar overlap) */}
      {activeMechanic.isSignature && (
        <div
          className={`hud-world-pill hud-auto-bottom ${isHudHidden ? "is-hud-hidden" : ""}`}
          style={{
            border: `1px solid ${activeMechanic.pulseColorHex}77`,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: activeMechanic.pulseColorHex,
              boxShadow: `0 0 8px ${activeMechanic.pulseColorHex}`,
              flexShrink: 0,
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "#F5F5F7",
                letterSpacing: "0.01em",
              }}
            >
              {locale === "vi" ? activeWorldTheme.nameVi : activeWorldTheme.nameEn}
            </span>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 600,
                color: activeMechanic.pulseColorHex,
              }}
            >
              {locale === "vi" ? activeMechanic.badgeVi : activeMechanic.badgeEn}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              setWorldPhysicsEnabled((v) => !v);
            }}
            className={`hw-btn ${worldPhysicsEnabled ? "is-selected" : ""}`}
            style={{
              padding: "3px 8px",
              fontSize: 10.5,
              fontFamily: "var(--font-mono), monospace",
              fontWeight: 700,
              color: worldPhysicsEnabled ? activeMechanic.pulseColorHex : "#9898A0",
              borderColor: worldPhysicsEnabled
                ? `${activeMechanic.pulseColorHex}88`
                : undefined,
            }}
            title={
              locale === "vi"
                ? activeMechanic.physicsSummaryVi
                : activeMechanic.physicsSummaryEn
            }
          >
            {locale === "vi" ? "Vật lý" : "FX"}: {worldPhysicsEnabled ? "ON" : "OFF"}
          </button>
        </div>
      )}

      {/* Desktop Camera HUD: on mobile these controls live inside TopBar drawer + Bottom Dock */}
      {!isMobile && (
      <div className={`hud-camera-bar hud-auto-right ${isHudHidden ? "is-hud-hidden" : ""}`}>
        <button
          type="button"
          onClick={() => {
            synthEngine.unlock();
            synthEngine.playUiTick();
            setIs3d((v) => !v);
          }}
          className={`hw-btn ${is3d ? "is-selected" : ""}`}
          style={{
            padding: "4px 8px",
            fontSize: 11.5,
            fontFamily: "var(--font-mono), monospace",
            fontWeight: 700,
          }}
          title={locale === "vi" ? "Chuyển 3D / 2D (2D cực nhẹ cho máy yếu)" : "Toggle 3D / 2D (2D is ultra-light)"}
        >
          {is3d ? "3D" : "2D"}
        </button>

        {is3d && (
          <button
            type="button"
            onClick={handleToggleGraphicsQuality}
            className={`hw-btn ${graphicsQuality === "low" ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11,
              fontWeight: 700,
              color: graphicsQuality === "low" ? "#8CE5B8" : "#D4CED1",
            }}
            title={
              locale === "vi"
                ? graphicsQuality === "low"
                  ? "Đang bật chế độ Mượt (tối ưu cho máy yếu) · Bấm để chuyển đồ họa Cao"
                  : "Đang bật đồ họa Cao · Bấm để chuyển chế độ Mượt giúp giảm lag"
                : graphicsQuality === "low"
                  ? "Lite performance mode active · Click for High graphics"
                  : "High graphics active · Click for Lite performance mode"
            }
          >
            {graphicsQuality === "low"
              ? locale === "vi"
                ? "Mượt"
                : "Lite"
              : locale === "vi"
                ? "Cao"
                : "High"}
          </button>
        )}

        {is3d && (
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              setCameraViewMode((m) => (m === "perspective" ? "front" : "perspective"));
            }}
            className="hw-btn"
            style={{
              padding: "4px 7px",
              fontSize: 11,
              fontFamily: "var(--font-mono), monospace",
              fontWeight: 600,
              color: "#D4D4D8",
            }}
            title={
              locale === "vi"
                ? "Chuyển góc nhìn Phối cảnh 3D / Chính diện"
                : "Toggle 3D Perspective / Front view"
            }
          >
            {cameraViewMode === "perspective"
              ? locale === "vi"
                ? "Góc 3D"
                : "Persp"
              : locale === "vi"
                ? "Trước"
                : "Front"}
          </button>
        )}

        <span
          aria-hidden="true"
          style={{
            width: 1,
            height: 15,
            backgroundColor: "rgba(255, 255, 255, 0.09)",
            margin: "0 2px",
            flexShrink: 0,
          }}
        />

        {is3d && (
          <button
            type="button"
            onClick={handleToggleCinematicCam}
            className={`hw-btn ${cinematicCam ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11,
              fontWeight: 600,
              color: cinematicCam ? "#E8CFA4" : undefined,
            }}
            title={
              locale === "vi"
                ? "Camera điện ảnh tự chuyển góc theo nhịp nhạc (Phím K)"
                : "Beat-synced cinematic camera shots (Key K)"
            }
          >
            {locale === "vi" ? "Điện ảnh" : "CineCam"}
          </button>
        )}

        <div style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
          <button
            type="button"
            onClick={() => handleSelectFollowMode("center")}
            className={`hw-btn ${followBall && followMode === "center" ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11.5,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 4,
              color: followBall && followMode === "center" ? "#E8CFA4" : undefined,
            }}
            title={
              locale === "vi"
                ? "Căn camera chính giữa màn hình, nhìn tất cả các bóng chạy song song"
                : "Center camera across all parallel marbles on screen"
            }
          >
            <span>{locale === "vi" ? "Căn giữa" : "Center"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFollowMode("single")}
            className={`hw-btn ${followBall && followMode === "single" ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11.5,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              gap: 4,
              color: followBall && followMode === "single" ? "#E8CFA4" : undefined,
            }}
            title={
              locale === "vi"
                ? "Khóa camera bám theo duy nhất 1 quả bóng (bấm ↻ hoặc nhấn vào bóng để đổi)"
                : "Lock camera to follow a single marble (click ↻ or any marble to switch)"
            }
          >
            <span>{locale === "vi" ? "Theo 1 bóng" : "1 Ball"}</span>
          </button>

          {followBall &&
            followMode === "single" &&
            (worldRef.current.emitters.length > 1 ||
              worldRef.current.marbles.length > 1) && (
              <button
                type="button"
                onClick={handleCycleMarble}
                className="hw-btn"
                style={{ padding: "4px 7px", fontSize: 11.5, fontWeight: 600 }}
                title={
                  locale === "vi"
                    ? "Đổi sang theo dõi quả bóng khác (Tab)"
                    : "Switch to another marble (Tab)"
                }
              >
                ↻
              </button>
            )}
        </div>

        <span
          aria-hidden="true"
          style={{
            width: 1,
            height: 15,
            backgroundColor: "rgba(255, 255, 255, 0.09)",
            margin: "0 2px",
            flexShrink: 0,
          }}
        />

        <button
          type="button"
          onClick={() => {
            synthEngine.unlock();
            synthEngine.playUiTick();
            setSimSpeed((s) =>
              s === 0.7 ? 0.55 : s === 0.55 ? 1 : s === 1 ? 0.85 : 0.7
            );
          }}
          className="hw-btn"
          style={{
            padding: "4px 7px",
            fontSize: 11.5,
            fontFamily: "var(--font-mono), monospace",
            fontWeight: 600,
            color: simSpeed < 1 ? "#DFC18D" : "var(--ink)",
          }}
          title={locale === "vi" ? "Tốc độ (0.55x / 0.7x / 0.85x / 1.0x)" : "Speed (0.55x / 0.7x / 0.85x / 1.0x)"}
        >
          {simSpeed === 1 ? "1.0x" : `${simSpeed}x`}
        </button>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              stepManualZoom(1 / 1.18);
            }}
            className="hw-btn"
            style={{
              padding: "4px 6px",
              fontSize: 12,
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
              color: "var(--ink)",
            }}
            title={locale === "vi" ? "Thu nhỏ (Phím -)" : "Zoom out (Key -)"}
            aria-label={locale === "vi" ? "Thu nhỏ" : "Zoom out"}
          >
            −
          </button>
          <button
            type="button"
            onClick={() => {
              userZoomOverrideRef.current = false;
              if (mode === "songs") {
                setFollowBall(true);
                setAutoFollowCycle(false);
                followedMarbleIdRef.current = null;
              } else {
                setFollowBall(false);
                setAutoFollowCycle(false);
                followedMarbleIdRef.current = null;
                cameraRef.current = { zoom: 1, focusX: STAGE_W * 0.5, focusY: STAGE_H * 0.5 };
                lastAutoZoomPctRef.current = 100;
                setZoomPct(100);
              }
            }}
            className="hw-btn"
            style={{
              padding: "4px 7px",
              fontSize: 11.5,
              fontFamily: "var(--font-mono)",
              fontWeight: 600,
              color: userZoomOverrideRef.current ? "#DFC18D" : "var(--slate)",
            }}
            title={
              locale === "vi"
                ? "Cuộn chuột hoặc bấm +/- để zoom tới 500% · Bấm để đặt lại tự động vừa khung (Phím 0)"
                : "Scroll or click +/- to zoom up to 500% · Click to reset auto-fit (Key 0)"
            }
          >
            {zoomPct}%
          </button>
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              stepManualZoom(1.18);
            }}
            className="hw-btn"
            style={{
              padding: "4px 6px",
              fontSize: 12,
              fontFamily: "var(--font-mono)",
              fontWeight: 700,
              color: "var(--ink)",
            }}
            title={locale === "vi" ? "Phóng to gần hơn (Phím +)" : "Zoom in closer (Key +)"}
            aria-label={locale === "vi" ? "Phóng to" : "Zoom in"}
          >
            +
          </button>
        </div>

        {activeSongId !== null && (
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              setMotionPanelOpen((v) => !v);
            }}
            className={`hw-btn ${motionPanelOpen ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11,
              fontWeight: 600,
              color:
                motionPanelOpen ||
                Math.abs(songMotion.fallSpeedScale - DEFAULT_FALL_SPEED_SCALE) > 0.01 ||
                Math.abs(songMotion.barSpacingScale - DEFAULT_BAR_SPACING_SCALE) > 0.01
                  ? "#DFC18D"
                  : "var(--ink)",
            }}
            title={
              locale === "vi"
                ? "Điều chỉnh tốc độ rơi bóng & khoảng cách thanh nhạc (giữ nguyên BPM)"
                : "Adjust ball fall speed & bar spacing (keeps BPM constant)"
            }
          >
            {locale === "vi" ? "Quỹ đạo" : "Arc"}
          </button>
        )}

        {mode === "songs" && activeSongId !== null && (
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              setHeroLaneMode((m) => (m === "solo" ? "duet" : m === "duet" ? "full" : "solo"));
            }}
            className={`hw-btn ${heroLaneMode !== "full" ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11,
              fontWeight: 600,
              color:
                heroLaneMode === "duet"
                  ? "#F0B96A"
                  : heroLaneMode === "solo"
                    ? "#62E8FF"
                    : undefined,
            }}
            title={
              locale === "vi"
                ? "Chuyển chế độ 1 Bi (Solo) · 2 Bi (Song tấu Duet) · Tất cả (Phím H)"
                : "Cycle marble focus: Solo (1) · Duet (2) · Full (Key H)"
            }
          >
            {heroLaneMode === "solo"
              ? locale === "vi"
                ? "1 Bi"
                : "Solo"
              : heroLaneMode === "duet"
                ? locale === "vi"
                  ? "2 Bi"
                  : "Duet"
                : locale === "vi"
                  ? "Full"
                  : "Full"}
          </button>
        )}

        {mode === "songs" && activeBackingMode !== null && (
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              const order: OriginalAudioMode[] = [
                "original_only",
                "original_asmr",
                "synth_only",
              ];
              const nextMode =
                order[(order.indexOf(activeBackingMode) + 1) % order.length];
              activeBackingModeRef.current = nextMode;
              setActiveBackingMode(nextMode);
              synthEngine.setBackingTrackMode(nextMode);
              if (nextMode !== "synth_only") {
                backingRestartFlagRef.current = true;
              }
              if (activeSongIdRef.current) {
                void updateOriginalAudioModeLocal(activeSongIdRef.current, nextMode);
              }
            }}
            className={`hw-btn ${activeBackingMode !== "synth_only" ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11,
              fontWeight: 600,
              color:
                activeBackingMode === "original_only"
                  ? "#F3D39B"
                  : activeBackingMode === "original_asmr"
                    ? "#9AE6B4"
                    : undefined,
            }}
            title={
              locale === "vi"
                ? "Đổi chế độ tiếng cho bài nhập gốc: Chỉ nhạc gốc -> Nhạc gốc + gõ nhẹ -> Chỉ nhạc cụ game"
                : "Cycle audio mode for imported track: Original Only -> Original + Soft Tap -> Game Synth"
            }
          >
            {activeBackingMode === "original_only"
              ? locale === "vi"
                ? "Nhạc gốc"
                : "Orig Audio"
              : activeBackingMode === "original_asmr"
                ? locale === "vi"
                  ? "Gốc + Gõ"
                  : "Orig + Tap"
                : locale === "vi"
                  ? "Nhạc game"
                  : "Game Synth"}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            synthEngine.unlock();
            synthEngine.playUiTick();
            setShortsFrameMode((v) => !v);
          }}
          className={`hw-btn ${shortsFrameMode ? "is-selected" : ""}`}
          style={{
            padding: "4px 8px",
            fontSize: 11,
            fontWeight: 600,
            color: shortsFrameMode ? "#62E8FF" : undefined,
          }}
          title={
            locale === "vi"
              ? "Khung dọc 9:16 chuẩn TikTok/Shorts kèm nút quay video 1 chạm (Phím V)"
              : "9:16 Vertical Shorts/TikTok frame & 1-click video recorder (Key V)"
          }
        >
          9:16
        </button>

        <button
          type="button"
          onClick={handleToggleCinemaMode}
          className={`hw-btn ${cinemaMode ? "is-selected" : ""}`}
          style={{
            padding: "4px 8px",
            fontSize: 11,
            fontWeight: 600,
            color: cinemaMode ? "#E8CFA4" : undefined,
          }}
          title={
            locale === "vi"
              ? "Chế độ Cinema ẩn toàn bộ HUD (Phím C)"
              : "Cinema mode hides all HUD controls (Key C)"
          }
        >
          {locale === "vi" ? "Ẩn HUD" : "Cinema"}
        </button>

        {mode === "songs" && activeSongId !== null && (
          <button
            type="button"
            onClick={() => {
              synthEngine.unlock();
              synthEngine.playUiTick();
              setLoopSong((v) => !v);
            }}
            className={`hw-btn ${loopSong ? "is-selected" : ""}`}
            style={{
              padding: "4px 8px",
              fontSize: 11,
              fontWeight: 600,
              color: loopSong ? "#E8CFA4" : "#A1A1AA",
            }}
            title={
              locale === "vi"
                ? loopSong
                  ? "Đang bật tự động phát lại khi hết bài · Bấm để tắt Replay"
                  : "Đã tắt tự động phát lại · Hết bài sẽ tự dừng"
                : loopSong
                  ? "Auto-replay enabled · Click to stop at end of song"
                  : "Auto-replay disabled · Stops cleanly when song finishes"
            }
          >
            {locale === "vi"
              ? loopSong
                ? "Lặp: Bật"
                : "Lặp: Tắt"
              : loopSong
                ? "Replay: On"
                : "Replay: Off"}
          </button>
        )}

        {mode === "songs" && activeSongId !== null && (
          <span
            ref={songTimeTextRef}
            style={{
              padding: "2px 6px",
              fontSize: 10.5,
              fontFamily: "var(--font-mono), monospace",
              fontVariantNumeric: "tabular-nums",
              color: "#A1A1AA",
              letterSpacing: "0.02em",
              userSelect: "none",
            }}
            title={locale === "vi" ? "Tiến độ bài nhạc hiện tại" : "Current song loop progress"}
          >
            0:00 / 0:00
          </span>
        )}
      </div>
      )}

      {activeSongId !== null && motionPanelOpen && (
        <div
          className="hud-surface"
          style={{
            position: "fixed",
            top: isMobile
              ? "calc(var(--topbar-height, 54px) + 8px)"
              : "calc(var(--topbar-height, 64px) + 46px)",
            right: isMobile ? 8 : 12,
            zIndex: 42,
            width: isMobile ? "min(290px, calc(100vw - 16px))" : 248,
            padding: "11px 12px",
            borderRadius: 10,
            display: "flex",
            flexDirection: "column",
            gap: 9,
            pointerEvents: "auto",
            boxShadow: "0 14px 36px rgba(0, 0, 0, 0.56)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--ink)" }}>
              {locale === "vi" ? "Quỹ đạo & Khoảng cách" : "Fall & Bar Spacing"}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              {(Math.abs(songMotion.fallSpeedScale - DEFAULT_FALL_SPEED_SCALE) > 0.01 ||
                Math.abs(songMotion.barSpacingScale - DEFAULT_BAR_SPACING_SCALE) > 0.01) && (
                <button
                  type="button"
                  onClick={() => {
                    synthEngine.unlock();
                    synthEngine.playUiTick();
                    resetSongMotionSettings();
                  }}
                  className="hw-btn"
                  style={{ padding: "2px 6px", fontSize: 10, fontWeight: 600 }}
                >
                  {locale === "vi" ? "Mặc định" : "Reset"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setMotionPanelOpen(false)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "var(--slate)",
                  cursor: "pointer",
                  fontSize: 13,
                  lineHeight: 1,
                  padding: "2px 4px",
                }}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
              <span style={{ color: "var(--ink)", fontWeight: 600 }}>
                {locale === "vi" ? "Tốc độ rơi bóng" : "Ball Fall Speed"}
              </span>
              <span style={{ fontFamily: "var(--font-mono)", color: "#DFC18D", fontWeight: 600 }}>
                {Math.round(songMotion.fallSpeedScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={MIN_FALL_SPEED_SCALE}
              max={MAX_FALL_SPEED_SCALE}
              step={0.05}
              value={songMotion.fallSpeedScale}
              onChange={(e) =>
                setSongMotionSettings({ fallSpeedScale: Number(e.target.value) })
              }
              style={{ width: "100%", accentColor: "#DFC18D", cursor: "pointer" }}
            />
            <span style={{ fontSize: 10, color: "var(--slate)" }}>
              {locale === "vi"
                ? "Nhịp nhạc (BPM) không đổi"
                : "Music BPM remains constant"}
            </span>
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
              <span style={{ color: "var(--ink)", fontWeight: 600 }}>
                {locale === "vi" ? "Khoảng cách thanh" : "Bar Spacing"}
              </span>
              <span style={{ fontFamily: "var(--font-mono)", color: "#DFC18D", fontWeight: 600 }}>
                {Math.round(songMotion.barSpacingScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={MIN_BAR_SPACING_SCALE}
              max={MAX_BAR_SPACING_SCALE}
              step={0.05}
              value={songMotion.barSpacingScale}
              onChange={(e) =>
                setSongMotionSettings({ barSpacingScale: Number(e.target.value) })
              }
              style={{ width: "100%", accentColor: "#DFC18D", cursor: "pointer" }}
            />
          </label>
        </div>
      )}

      <DockBar
        t={t}
        locale={locale}
        isMobile={isMobile}
        mode={mode}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        activeTool={activeTool}
        onSelectTool={(tool) => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setActiveTool(tool);
        }}
        hasSelection={hasSelection}
        onDeleteSelected={handleDeleteSelected}
        canUndo={undoStackRef.current.length > 0}
        canRedo={redoStackRef.current.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onResetOrClear={handleResetOrClear}
        onShareLink={handleShareLink}
        shareCopied={shareCopied}
        showTip={showTip && mode === "create"}
        followBall={followBall}
        followMode={followMode}
        onSetFollowMode={handleSelectFollowMode}
        canCycleMarble={
          worldRef.current.emitters.length > 1 ||
          worldRef.current.marbles.length > 1 ||
          followedMarbleIdRef.current !== null
        }
        onCycleMarble={handleCycleMarble}
        loopSong={loopSong}
        onToggleLoopSong={() => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setLoopSong((v) => !v);
        }}
        onOpenGallery={() => {
          setStyleModalOpen(false);
          setGalleryOpen((v) => !v);
        }}
        activeBgAccentHex={activeBgAccentHex}
        onOpenStyleModal={() => {
          setGalleryOpen(false);
          setStyleModalOpen((v) => !v);
        }}
        activeStyleAccentHex={activeStyleAccentHex}
        mobileEditTools={mobileEditTools}
        onToggleMobileEditTools={() => {
          synthEngine.unlock();
          synthEngine.playUiTick();
          setMobileEditTools((v) => !v);
        }}
        hudHidden={isHudHidden}
        cinematicCam={cinematicCam}
        onToggleCinematicCam={handleToggleCinematicCam}
      />

      {/* Persistent 3px Hairline Bottom Song Progress Bar */}
      {mode === "songs" && activeSongId !== null && (
        <div className="cinema-progress-track" aria-hidden="true">
          <div
            ref={progressFillRef}
            className="cinema-progress-fill"
            style={{ transform: "scaleX(0)" }}
          />
        </div>
      )}

      {/* Stem Mixer & Acoustic Space Sheet */}
      {stemMixerOpen && (
        <StemMixerSheet
          locale={locale}
          isMobile={isMobile}
          channels={activeStemChannels}
          stemStates={stemStates}
          onToggleMute={(channelId) => {
            synthEngine.unlock();
            synthEngine.playUiTick();
            setStemStates((prev) => {
              const cur = prev[channelId] ?? { muted: false, solo: false, volume: 1 };
              return {
                ...prev,
                [channelId]: { ...cur, muted: !cur.muted, solo: !cur.muted ? false : cur.solo },
              };
            });
          }}
          onToggleSolo={(channelId) => {
            synthEngine.unlock();
            synthEngine.playUiTick();
            setStemStates((prev) => {
              const cur = prev[channelId] ?? { muted: false, solo: false, volume: 1 };
              return {
                ...prev,
                [channelId]: { ...cur, solo: !cur.solo, muted: !cur.solo ? false : cur.muted },
              };
            });
          }}
          onChangeVolume={(channelId, volume) => {
            setStemStates((prev) => {
              const cur = prev[channelId] ?? { muted: false, solo: false, volume: 1 };
              return {
                ...prev,
                [channelId]: { ...cur, volume },
              };
            });
          }}
          onResetStems={() => {
            synthEngine.unlock();
            synthEngine.playUiTick();
            setStemStates({});
            setReverbAmount(1.0);
            setDelayAmount(0.9);
          }}
          reverbAmount={reverbAmount}
          delayAmount={delayAmount}
          onChangeReverbAmount={setReverbAmount}
          onChangeDelayAmount={setDelayAmount}
          onClose={() => setStemMixerOpen(false)}
        />
      )}
    </div>
  );
};

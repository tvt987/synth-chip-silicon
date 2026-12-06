import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  THERMAL_GRID_SIZE,
  type BspdnPowerSignoffResult,
  type CoolingModeId,
  type ElmoreStaTimingResult,
  type HighNaWarpageResult,
  type ThermalGridResult,
  type TopologyId,
  type WaferYieldAnalysis,
  temperatureToRgb,
} from '../engines/siliconEngine';
import {
  CLEANROOM_ACTIVITY_PHASES,
  createCleanroomDirectorState,
  evaluateCleanroomChoreography,
  selectCleanroomPhase,
  stepCleanroomDirector,
  toggleCleanroomAutoCycle,
  type CleanroomActivityPhaseId,
  type CleanroomDirectorState,
} from '../engines/cleanroomActivityDirector';
import {
  GUIDED_TOUR_STOPS,
  createGuidedTourState,
  evaluateGuidedTourCamera,
  getGuidedTourStop,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
  type GuidedTourState,
} from '../engines/cleanroomGuidedTour';
import {
  createSiliconAudioFoley,
  type SiliconAudioFoleyHandle,
} from '../engines/siliconAudioFoley';
import {
  CleanroomAmberPMREM,
  EuvMetrologyPMREM,
  HoverCalloutManager,
  StudioStageRuntime,
  clampDeltaTime,
  createBrushedMetalPbr,
  createCleanroomChamberMaterial,
  createClockTreeSpineMaterial,
  createColdplateSectionMaterial,
  createCopperPcbPbr,
  createLivingCleanroomActors,
  createOpticalBreadboardPbr,
  createSiliconThermalWarpageMaterial,
  createWaferDiffractionMaterial,
  dampValue,
  type CalloutAnchor,
  type RenderTier,
} from '../graphics';
import type { EdaTranslations, Locale } from '../i18n/translations';

export type StageCameraPresetId = 'cowos_iso' | 'die_top' | 'coldplate_cutaway' | 'interposer_side';
export type StageInspectionModeId = 'floorplan' | 'euv_litho' | 'thermal_ir';

export interface SelectedStageTarget {
  readonly id: string;
  readonly kind: 'chiplet' | 'hbm4' | 'ucie' | 'wafer';
  readonly label: string;
  readonly dieIndex?: number;
  readonly cellCoord?: readonly [number, number];
}

export interface SiliconCleanroomStage3DProps {
  thermal: ThermalGridResult;
  wafer: WaferYieldAnalysis;
  powerSignoff: BspdnPowerSignoffResult;
  highNa: HighNaWarpageResult;
  staTiming: ElmoreStaTimingResult;
  topologyId: TopologyId;
  coolingMode: CoolingModeId;
  inspectionMode: StageInspectionModeId;
  cameraPreset: StageCameraPresetId;
  coldplateCutaway: boolean;
  powerVirusActive: boolean;
  selectedTarget: SelectedStageTarget;
  paused: boolean;
  resetSignal: number;
  onChangeInspectionMode: (mode: StageInspectionModeId) => void;
  onChangeCameraPreset: (preset: StageCameraPresetId) => void;
  onToggleColdplateCutaway: () => void;
  onTogglePowerVirus: () => void;
  onSelectTarget: (target: SelectedStageTarget) => void;
  onTogglePause: () => void;
  onResetCamera: () => void;
  locale?: Locale;
  t: EdaTranslations;
}

interface OrbitSpec {
  theta: number;
  phi: number;
  radius: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

const CAMERA_PRESETS: Record<StageCameraPresetId, OrbitSpec> = {
  cowos_iso: {
    theta: 0.28,
    phi: 0.97,
    radius: 35.6,
    targetX: 0,
    targetY: 1.0,
    targetZ: 0,
  },
  die_top: {
    theta: 0.02,
    phi: 0.18,
    radius: 21.8,
    targetX: 0,
    targetY: 0.25,
    targetZ: 0,
  },
  coldplate_cutaway: {
    theta: 1.08,
    phi: 1.06,
    radius: 19.6,
    targetX: 0,
    targetY: 1.15,
    targetZ: 0,
  },
  interposer_side: {
    theta: 0.42,
    phi: 1.34,
    radius: 18.2,
    targetX: 0,
    targetY: 0.25,
    targetZ: 0,
  },
};

interface UciePulseRecord {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  phase: number;
  speed: number;
}

interface HbmCapHandle {
  id: string;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  worldPos: readonly [number, number, number];
}

interface ChipletMeta {
  id: string;
  dieIndex: number;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  r0: number;
  r1: number;
  c0: number;
  c1: number;
  centerCell: readonly [number, number];
}

function disposeGroupMeshes(group: THREE.Group): void {
  group.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments
    ) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        // Keep shared ShaderMaterials managed by scene owner intact
        if (m.userData?.sharedManaged === true) continue;
        m.dispose();
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

/**
 * Updates the 16x16 RGBA Float/Byte DataTexture directly from the latest
 * Gauss-Seidel thermal grid with zero allocations.
 */
function writeThermalDataTexture(
  thermal: ThermalGridResult,
  buffer: Uint8Array<ArrayBuffer>,
  texture: THREE.DataTexture
): void {
  const grid = thermal.temperature_grid_c;
  const pGrid = thermal.power_grid_w;
  const zGrid = thermal.zone_grid;
  let maxCellP = 1.0;
  for (let r = 0; r < THERMAL_GRID_SIZE; r++) {
    for (let c = 0; c < THERMAL_GRID_SIZE; c++) {
      if (pGrid[r][c] > maxCellP) maxCellP = pGrid[r][c];
    }
  }

  for (let r = 0; r < THERMAL_GRID_SIZE; r++) {
    for (let c = 0; c < THERMAL_GRID_SIZE; c++) {
      // Flip V so row 0 maps to North (-Z) cleanly matching world coordinates
      const texRow = THERMAL_GRID_SIZE - 1 - r;
      const idx = (texRow * THERMAL_GRID_SIZE + c) * 4;
      const normT = Math.max(0, Math.min(1, (grid[r][c] - 32.0) / 108.0));
      const normP = Math.max(0, Math.min(1, pGrid[r][c] / maxCellP));
      const zCode =
        zGrid[r][c] === 'COMPUTE'
          ? 245
          : zGrid[r][c] === 'HBM4'
            ? 185
            : zGrid[r][c] === 'UCIE_BRIDGE'
              ? 135
              : 60;
      buffer[idx] = Math.round(normT * 255);
      buffer[idx + 1] = Math.round(normP * 255);
      buffer[idx + 2] = zCode;
      buffer[idx + 3] = 255;
    }
  }
  texture.needsUpdate = true;
}

export const SiliconCleanroomStage3D: React.FC<SiliconCleanroomStage3DProps> = ({
  thermal,
  wafer,
  powerSignoff,
  highNa,
  staTiming,
  topologyId,
  coolingMode,
  inspectionMode,
  cameraPreset,
  coldplateCutaway,
  powerVirusActive,
  selectedTarget,
  paused,
  resetSignal,
  onChangeInspectionMode,
  onChangeCameraPreset,
  onToggleColdplateCutaway,
  onTogglePowerVirus,
  onSelectTarget,
  onTogglePause,
  onResetCamera,
  locale = 'en',
  t,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const fpsPillRef = useRef<HTMLSpanElement | null>(null);
  const calloutCardRef = useRef<HTMLDivElement | null>(null);
  const calloutTitleRef = useRef<HTMLDivElement | null>(null);
  const calloutSubRef = useRef<HTMLDivElement | null>(null);
  const calloutBadgeRef = useRef<HTMLSpanElement | null>(null);
  const [webglFallback, setWebglFallback] = useState<boolean>(false);
  const [livingPhaseId, setLivingPhaseId] = useState<CleanroomActivityPhaseId>('foup_load');
  const [livingAutoCycle, setLivingAutoCycle] = useState<boolean>(true);
  const [tourActive, setTourActive] = useState<boolean>(false);
  const [tourStopIndex, setTourStopIndex] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const directorRef = useRef<CleanroomDirectorState>(
    createCleanroomDirectorState('foup_load', true)
  );
  const tourRef = useRef<GuidedTourState>(createGuidedTourState());
  const audioRef = useRef<SiliconAudioFoleyHandle | null>(null);

  // Live reactive refs read inside rAF & syncStateToScene (ZERO setState in rAF!)
  const propsRef = useRef({
    thermal,
    wafer,
    powerSignoff,
    highNa,
    staTiming,
    topologyId,
    coolingMode,
    inspectionMode,
    coldplateCutaway,
    powerVirusActive,
    selectedTarget,
    paused,
  });
  propsRef.current = {
    thermal,
    wafer,
    powerSignoff,
    highNa,
    staTiming,
    topologyId,
    coolingMode,
    inspectionMode,
    coldplateCutaway,
    powerVirusActive,
    selectedTarget,
    paused,
  };

  const onSelectTargetRef = useRef(onSelectTarget);
  onSelectTargetRef.current = onSelectTarget;

  const targetOrbitRef = useRef<OrbitSpec>({ ...CAMERA_PRESETS[cameraPreset] });
  const autoRotateRef = useRef<boolean>(false);
  const syncSceneRef = useRef<(() => void) | null>(null);
  const rebuildTopologyRef = useRef<((topo: TopologyId) => void) | null>(null);
  const runtimeRef = useRef<StudioStageRuntime | null>(null);

  // Initialize opt-in cleanroom foley controller (strictly muted by default, 0 AudioContext at T=0)
  useEffect(() => {
    const foley = createSiliconAudioFoley();
    audioRef.current = foley;
    return () => {
      foley.dispose();
      audioRef.current = null;
    };
  }, []);

  // Sync camera preset changes cleanly (manual preset yields guided tour)
  useEffect(() => {
    if (tourRef.current.active) {
      tourRef.current = stopGuidedTour(tourRef.current);
      setTourActive(false);
    }
    const cfg = CAMERA_PRESETS[cameraPreset];
    targetOrbitRef.current = { ...cfg };
    syncSceneRef.current?.();
  }, [cameraPreset]);

  useEffect(() => {
    if (resetSignal > 0) {
      if (tourRef.current.active) {
        tourRef.current = stopGuidedTour(tourRef.current);
        setTourActive(false);
      }
      targetOrbitRef.current = { ...CAMERA_PRESETS.cowos_iso };
      autoRotateRef.current = false;
      syncSceneRef.current?.();
    }
  }, [resetSignal]);

  useEffect(() => {
    rebuildTopologyRef.current?.(topologyId);
    syncSceneRef.current?.();
  }, [topologyId]);

  useEffect(() => {
    syncSceneRef.current?.();
  }, [
    thermal,
    wafer,
    powerSignoff,
    highNa,
    staTiming,
    coolingMode,
    inspectionMode,
    coldplateCutaway,
    powerVirusActive,
    selectedTarget,
  ]);

  useEffect(() => {
    runtimeRef.current?.setPaused(paused);
    audioRef.current?.setExternalPaused(paused);
    if (paused && fpsPillRef.current) {
      fpsPillRef.current.textContent = 'PAUSED | 0.0ms';
    }
  }, [paused]);

  useEffect(() => {
    if (inspectionMode === 'euv_litho') {
      directorRef.current = selectCleanroomPhase(directorRef.current, 'euv_expose', true);
      setLivingPhaseId('euv_expose');
      setLivingAutoCycle(false);
    }
  }, [inspectionMode]);

  const playPhaseAudioCue = (phaseId: CleanroomActivityPhaseId) => {
    const foley = audioRef.current;
    if (!foley || !foley.isEnabled()) return;
    if (phaseId === 'euv_expose') {
      foley.playEuvChime('euv');
    } else if (phaseId === 'yield_bin') {
      foley.playEuvChime('yield');
    } else {
      foley.playStepperTick('phase');
    }
  };

  const handleSelectLivingPhase = (phaseId: CleanroomActivityPhaseId) => {
    directorRef.current = selectCleanroomPhase(directorRef.current, phaseId, true);
    setLivingPhaseId(phaseId);
    setLivingAutoCycle(false);
    playPhaseAudioCue(phaseId);
    syncSceneRef.current?.();
  };

  const handleToggleLivingAutoCycle = () => {
    const next = toggleCleanroomAutoCycle(directorRef.current);
    directorRef.current = next;
    setLivingAutoCycle(next.autoCycle);
    audioRef.current?.playStepperTick('phase');
  };

  const handleToggleTour = () => {
    const next = toggleGuidedTour(tourRef.current);
    tourRef.current = next;
    setTourActive(next.active);
    setTourStopIndex(next.stopIndex);
    if (next.active) {
      autoRotateRef.current = false;
      const stop0 = getGuidedTourStop(next.stopIndex);
      directorRef.current = selectCleanroomPhase(directorRef.current, stop0.syncedPhase, true);
      setLivingPhaseId(stop0.syncedPhase);
      setLivingAutoCycle(false);
      // Seed target pose immediately so damped orbit begins gliding right away
      targetOrbitRef.current = { ...stop0.pose };
      if (stop0.syncedPhase === 'euv_expose') {
        audioRef.current?.playEuvChime('euv');
      } else {
        audioRef.current?.playStepperTick('tour');
      }
    } else {
      audioRef.current?.playStepperTick('tour');
    }
    syncSceneRef.current?.();
  };

  const handleToggleSound = () => {
    const foley = audioRef.current;
    if (!foley) return;
    const nextOn = foley.toggle();
    setSoundEnabled(nextOn);
    if (nextOn) {
      foley.playStepperTick('target');
    }
  };

  const adjustZoom = (delta: number) => {
    targetOrbitRef.current.radius = Math.max(
      11.5,
      Math.min(46.0, targetOrbitRef.current.radius + delta)
    );
    syncSceneRef.current?.();
  };

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090b12');
    scene.fog = new THREE.FogExp2('#090b12', 0.012);

    const initW = Math.max(container.clientWidth || 920, 300);
    const initH = Math.max(container.clientHeight || 600, 300);
    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.2, 160);

    let runtime: StudioStageRuntime;
    try {
      runtime = new StudioStageRuntime({
        container,
        scene,
        camera,
        hasRaycast: true,
        enablePostBloomOnHighGpu: false,
        swiftshaderMinFrameIntervalMs: 145,
        swiftshaderMaxDpr: 1.0,
        preserveDrawingBuffer: false,
        onHudPerf: (clampedFps: number, cpuMs: number, tier: RenderTier) => {
          const el = fpsPillRef.current;
          if (!el || propsRef.current.paused) return;
          const badge = tier === 'balanced-swiftshader' ? 'SW' : 'GPU';
          el.textContent = `${Math.min(60, Math.round(clampedFps))} FPS · ${cpuMs.toFixed(1)}ms | ${badge}`;
        },
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    setWebglFallback(false);
    runtimeRef.current = runtime;
    const reg = runtime.registry;
    const isSw = runtime.renderTier === 'balanced-swiftshader';

    // ---------------------------------------------------------------------
    // 1. Pre-Baked Dual Cleanroom PMREM IBL (ZERO rebuild in rAF, Rule 10)
    // ---------------------------------------------------------------------
    const amberPmrem = reg.track(new CleanroomAmberPMREM(runtime.renderer));
    const euvPmrem = reg.track(new EuvMetrologyPMREM(runtime.renderer));
    let activePmremMode: 'amber' | 'euv' = 'amber';
    amberPmrem.applyToScene(scene, 1.08);

    // ---------------------------------------------------------------------
    // 2. Cleanroom Lighting Rig (ZERO PointLights for SwiftShader safety!)
    // ---------------------------------------------------------------------
    const hemiLight = new THREE.HemisphereLight('#ffe6c2', '#171d2c', 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#ffdcb0', 2.25);
    keyLight.position.set(16, 26, 13);
    keyLight.castShadow = true;
    const shadowSize = isSw ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 72;
    keyLight.shadow.camera.left = -21;
    keyLight.shadow.camera.right = 21;
    keyLight.shadow.camera.top = 21;
    keyLight.shadow.camera.bottom = -21;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#74b9ff', 1.15);
    rimLight.position.set(-18, 12, -14);
    scene.add(rimLight);

    // ---------------------------------------------------------------------
    // 3. Procedural PBR Texture Foundry (25+ Unique Live PBR Textures!)
    //    All capped at normalStrength <= 0.65 & normalScale <= 0.26 (Rule 2)
    // ---------------------------------------------------------------------
    const pbrSize = isSw ? 256 : 512;
    const copperPcbPbr = createCopperPcbPbr({
      size: pbrSize,
      solderMask: 'obsidian',
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.62,
      registry: reg,
    });
    const breadboardPbr = createOpticalBreadboardPbr({
      size: pbrSize,
      holesPerTile: 6,
      repeatX: 4,
      repeatY: 4,
      normalStrength: 0.58,
      registry: reg,
    });
    const bronzePbr = createBrushedMetalPbr({
      size: pbrSize,
      preset: 'fluted-bronze',
      flutedRibs: 16,
      repeatX: 2,
      repeatY: 1,
      normalStrength: 0.58,
      registry: reg,
    });
    const goldPbr = createBrushedMetalPbr({
      size: pbrSize,
      preset: 'champagne-gold',
      flutedRibs: 0,
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.50,
      registry: reg,
    });
    const titaniumPbr = createBrushedMetalPbr({
      size: pbrSize,
      preset: 'brushed-titanium',
      flutedRibs: 0,
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.52,
      registry: reg,
    });
    const obsidianPbr = createBrushedMetalPbr({
      size: pbrSize,
      preset: 'anodized-obsidian',
      flutedRibs: 0,
      repeatX: 2,
      repeatY: 2,
      normalStrength: 0.48,
      registry: reg,
    });

    const makePbrStdMat = (
      stack: typeof bronzePbr,
      overrides: THREE.MeshStandardMaterialParameters = {}
    ): THREE.MeshStandardMaterial => {
      const m = new THREE.MeshStandardMaterial({
        map: stack.map,
        normalMap: stack.normalMap,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: stack.roughnessMap,
        metalnessMap: stack.metalnessMap,
        emissiveMap: stack.emissiveMap,
        roughness: 0.34,
        metalness: 0.82,
        ...overrides,
      });
      m.userData.sharedManaged = true;
      return reg.track(m);
    };

    const breadboardMat = makePbrStdMat(breadboardPbr, {
      color: '#cdd6e4',
      roughness: 0.52,
      metalness: 0.68,
    });
    const copperSubstrateMat = makePbrStdMat(copperPcbPbr, {
      color: '#e6d8c5',
      emissive: new THREE.Color('#c26a26'),
      emissiveIntensity: 0.28,
      roughness: 0.36,
      metalness: 0.72,
    });
    const bronzeCopperMat = makePbrStdMat(bronzePbr, {
      color: '#f2a45a',
      roughness: 0.26,
      metalness: 0.92,
    });
    const enigGoldMat = makePbrStdMat(goldPbr, {
      color: '#f4ce7c',
      roughness: 0.22,
      metalness: 0.95,
    });
    const titaniumMat = makePbrStdMat(titaniumPbr, {
      color: '#b6c2d4',
      roughness: 0.28,
      metalness: 0.88,
    });
    const obsidianChassisMat = makePbrStdMat(obsidianPbr, {
      color: '#344156',
      roughness: 0.34,
      metalness: 0.78,
    });

    // ---------------------------------------------------------------------
    // 4. Five Custom GLSL Shaders + Live 16x16 Thermal DataTexture
    // ---------------------------------------------------------------------
    const chamberMat = reg.track(createCleanroomChamberMaterial());
    chamberMat.userData.sharedManaged = true;
    const chamberDome = new THREE.Mesh(reg.track(new THREE.SphereGeometry(68, 32, 20)), chamberMat);
    scene.add(chamberDome);

    const thermalBuffer = new Uint8Array(new ArrayBuffer(THERMAL_GRID_SIZE * THERMAL_GRID_SIZE * 4));
    const thermalDataTex = reg.track(
      new THREE.DataTexture(
        thermalBuffer,
        THERMAL_GRID_SIZE,
        THERMAL_GRID_SIZE,
        THREE.RGBAFormat,
        THREE.UnsignedByteType
      )
    );
    thermalDataTex.magFilter = THREE.LinearFilter;
    thermalDataTex.minFilter = THREE.LinearFilter;
    thermalDataTex.wrapS = THREE.ClampToEdgeWrapping;
    thermalDataTex.wrapT = THREE.ClampToEdgeWrapping;
    writeThermalDataTexture(propsRef.current.thermal, thermalBuffer, thermalDataTex);

    const siliconThermalMat = reg.track(
      createSiliconThermalWarpageMaterial(thermalDataTex, {
        packageHalfSpan: 7.4,
        baseTint: '#253247',
      })
    );
    siliconThermalMat.userData.sharedManaged = true;

    const waferDiffractionMat = reg.track(createWaferDiffractionMaterial());
    waferDiffractionMat.userData.sharedManaged = true;

    const clockSpineMat = reg.track(createClockTreeSpineMaterial());
    clockSpineMat.userData.sharedManaged = true;

    const coldplateFlowMat = reg.track(createColdplateSectionMaterial());
    coldplateFlowMat.userData.sharedManaged = true;

    // ---------------------------------------------------------------------
    // 5. ISO-1 Probe-Station Optical Breadboard Bench & 300mm Vacuum Chuck
    // ---------------------------------------------------------------------
    const pickables: THREE.Object3D[] = [];
    const baseGroup = new THREE.Group();
    scene.add(baseGroup);

    // Precision M6 Optical Probe Table
    const benchMesh = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(34, 0.72, 28)),
      breadboardMat
    );
    benchMesh.position.y = -2.02;
    benchMesh.receiveShadow = true;
    baseGroup.add(benchMesh);

    // Chamfered brushed-copper perimeter trim bolted to table
    const benchTrim = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(34.3, 0.14, 28.3)),
      bronzeCopperMat
    );
    benchTrim.position.y = -1.68;
    baseGroup.add(benchTrim);

    // Sculpted 300mm Vacuum Wafer Chuck (LatheGeometry, 96 radial segments)
    const chuckPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(13.4, 0.0),
      new THREE.Vector2(13.4, 0.24),
      new THREE.Vector2(13.05, 0.36),
      new THREE.Vector2(12.88, 0.36),
      new THREE.Vector2(12.88, 0.56),
      new THREE.Vector2(12.55, 0.62),
      new THREE.Vector2(0.0, 0.62),
    ];
    const chuckMesh = new THREE.Mesh(
      reg.track(new THREE.LatheGeometry(chuckPts, 96)),
      titaniumMat
    );
    chuckMesh.position.y = -1.64;
    chuckMesh.receiveShadow = true;
    chuckMesh.castShadow = true;
    baseGroup.add(chuckMesh);

    // Champagne-gold graduated vernier azimuth bezel ring around chuck
    const chuckBezel = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(13.12, 0.09, 14, 96)),
      enigGoldMat
    );
    chuckBezel.rotation.x = Math.PI / 2;
    chuckBezel.position.y = -1.26;
    baseGroup.add(chuckBezel);

    // 4 Bolted Wafer Alignment Clamps around 300mm chuck perimeter (zero floating)
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const clamp = new THREE.Mesh(
        reg.track(new THREE.BoxGeometry(1.15, 0.38, 0.72)),
        bronzeCopperMat
      );
      clamp.position.set(Math.cos(ang) * 13.05, -1.16, Math.sin(ang) * 13.05);
      clamp.rotation.y = -ang;
      clamp.castShadow = true;
      baseGroup.add(clamp);
    }

    // 300mm Iridescent EUV Silicon Wafer (Custom WaferDiffractionGLSL)
    const waferMesh = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(12.6, 12.6, 0.14, 96, 1)),
      waferDiffractionMat
    );
    waferMesh.position.y = -0.95;
    waferMesh.receiveShadow = true;
    waferMesh.userData.pickTarget = {
      id: 'wafer-300mm',
      kind: 'wafer',
      label: '300mm EUV Wafer',
    } as SelectedStageTarget;
    baseGroup.add(waferMesh);
    pickables.push(waferMesh);

    // Raised Machined Thermal Chuck Plinth cleanly seating the CoWoS-L Package
    const plinthMesh = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(16.8, 0.44, 16.8)),
      obsidianChassisMat
    );
    plinthMesh.position.y = -0.66;
    plinthMesh.castShadow = true;
    plinthMesh.receiveShadow = true;
    baseGroup.add(plinthMesh);

    // ---------------------------------------------------------------------
    // 6. 2.5D CoWoS-L Package: ENIG Substrate, C4 Micro-Bumps, TSVs, BEOL Cutaway
    // ---------------------------------------------------------------------
    const substrateMesh = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(16.0, 0.40, 16.0)),
      copperSubstrateMat
    );
    substrateMesh.position.y = -0.24;
    substrateMesh.castShadow = true;
    substrateMesh.receiveShadow = true;
    baseGroup.add(substrateMesh);

    // Chamfered ENIG Gold & Copper Stiffener Frame around package edge
    const frameBars: Array<[number, number, number, number, number]> = [
      [0, -0.02, -7.86, 16.05, 0.36],
      [0, -0.02, 7.86, 16.05, 0.36],
      [-7.86, -0.02, 0, 0.36, 15.38],
      [7.86, -0.02, 0, 0.36, 15.38],
    ];
    for (const [fx, fy, fz, fw, fd] of frameBars) {
      const bar = new THREE.Mesh(
        reg.track(new THREE.BoxGeometry(fw, 0.12, fd)),
        enigGoldMat
      );
      bar.position.set(fx, fy, fz);
      baseGroup.add(bar);
    }

    // Instanced C4 Solder Micro-Bumps (smooth 10x8 spheres, 1 DrawCall, ~28k tris!)
    const c4Geo = reg.track(new THREE.SphereGeometry(0.135, 10, 8));
    const c4Coords: Array<[number, number]> = [];
    for (let i = -7; i <= 7; i++) {
      for (let j = -7; j <= 7; j++) {
        // Place along outer perimeter rings & cutaway front/right edges for visible micro-anatomy
        if (Math.abs(i) >= 6 || Math.abs(j) >= 6) {
          c4Coords.push([i * 1.04, j * 1.04]);
        }
      }
    }
    const c4Instanced = new THREE.InstancedMesh(c4Geo, enigGoldMat, c4Coords.length);
    const dummy = new THREE.Object3D();
    c4Coords.forEach(([bx, bz], idx) => {
      dummy.position.set(bx, -0.45, bz);
      dummy.scale.set(1, 0.78, 1);
      dummy.updateMatrix();
      c4Instanced.setMatrixAt(idx, dummy.matrix);
    });
    c4Instanced.instanceMatrix.needsUpdate = true;
    baseGroup.add(c4Instanced);

    // Instanced Through-Silicon Vias (TSVs) exposed cleanly inside interposer cutaway edge (1 DrawCall)
    const tsvGeo = reg.track(new THREE.CylinderGeometry(0.052, 0.052, 0.34, 8, 1));
    const tsvCoords: Array<[number, number]> = [];
    for (let i = -12; i <= 12; i++) {
      tsvCoords.push([i * 0.56, 7.12]);
      tsvCoords.push([7.12, i * 0.56]);
      tsvCoords.push([i * 0.56, 6.62]);
      tsvCoords.push([6.62, i * 0.56]);
    }
    const tsvInstanced = new THREE.InstancedMesh(tsvGeo, bronzeCopperMat, tsvCoords.length);
    tsvCoords.forEach(([tx, tz], idx) => {
      dummy.position.set(tx, -0.02, tz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tsvInstanced.setMatrixAt(idx, dummy.matrix);
    });
    tsvInstanced.instanceMatrix.needsUpdate = true;
    baseGroup.add(tsvInstanced);

    // Multi-Layer Copper/Cobalt BEOL Interconnect Cutaway Stack (M1-M15 stepped strata along front-right edge)
    const beolGeo = reg.track(new THREE.BoxGeometry(1.0, 0.032, 0.12));
    const beolCount = 64;
    const beolInstanced = new THREE.InstancedMesh(beolGeo, bronzeCopperMat, beolCount);
    for (let layer = 0; layer < 8; layer++) {
      for (let seg = 0; seg < 8; seg++) {
        const idx = layer * 8 + seg;
        const yLayer = -0.14 + layer * 0.044;
        const xOff = -4.2 + seg * 1.2 + (layer % 2) * 0.16;
        dummy.position.set(xOff, yLayer, 7.36 - layer * 0.035);
        dummy.scale.set(0.88, 1, 1);
        dummy.updateMatrix();
        beolInstanced.setMatrixAt(idx, dummy.matrix);
      }
    }
    beolInstanced.instanceMatrix.needsUpdate = true;
    baseGroup.add(beolInstanced);

    // Subdivided 2.5D CoWoS-L Silicon Interposer Plate (SiliconThermalWarpageGLSL!)
    const interposerGeo = reg.track(new THREE.BoxGeometry(14.4, 0.22, 14.4, 24, 1, 24));
    const interposerMesh = new THREE.Mesh(interposerGeo, siliconThermalMat);
    interposerMesh.position.y = 0.08;
    interposerMesh.receiveShadow = true;
    baseGroup.add(interposerMesh);

    // Instanced Perimeter SMD MLCC Decoupling Capacitors around package substrate (1 DrawCall)
    const capGeo = reg.track(new THREE.BoxGeometry(0.42, 0.22, 0.24));
    const capCoords: Array<[number, number, number]> = [];
    for (let i = -5; i <= 5; i++) {
      if (Math.abs(i) <= 1) continue;
      capCoords.push([i * 1.28, 0.09, -7.42]);
      capCoords.push([i * 1.28, 0.09, 7.42]);
    }
    const smdInstanced = new THREE.InstancedMesh(capGeo, titaniumMat, capCoords.length);
    capCoords.forEach(([cx, cy, cz], idx) => {
      dummy.position.set(cx, cy, cz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      smdInstanced.setMatrixAt(idx, dummy.matrix);
    });
    smdInstanced.instanceMatrix.needsUpdate = true;
    baseGroup.add(smdInstanced);

    // ---------------------------------------------------------------------
    // 7. 8x Sculpted HBM4 16-Hi Memory Die Stacks (1 InstancedMesh Tiers + 8 Caps)
    // ---------------------------------------------------------------------
    const hbmRowZ = [-4.95, -2.25, 2.25, 4.95];
    const hbmSides: Array<{ side: 'W' | 'E'; x: number }> = [
      { side: 'W', x: -6.15 },
      { side: 'E', x: 6.15 },
    ];
    const hbmTierGeo = reg.track(new THREE.BoxGeometry(1.64, 0.082, 2.34));
    const hbmTierInst = new THREE.InstancedMesh(hbmTierGeo, obsidianChassisMat, 8 * 8);
    const hbmPhyGeo = reg.track(new THREE.BoxGeometry(1.12, 0.025, 0.05));
    const hbmPhyInst = new THREE.InstancedMesh(hbmPhyGeo, enigGoldMat, 8 * 5);

    const hbmCaps: HbmCapHandle[] = [];
    let tierCursor = 0;
    let phyCursor = 0;
    for (const { side, x } of hbmSides) {
      hbmRowZ.forEach((z, idx) => {
        const stackId = `HBM4_${side}${idx}`;
        for (let tLayer = 0; tLayer < 8; tLayer++) {
          // 8 visible double-die strata representing 16-Hi HBM4 vertical stack
          const inset = 1.0 - tLayer * 0.008;
          dummy.position.set(x, 0.25 + tLayer * 0.102, z);
          dummy.scale.set(inset, 1, inset);
          dummy.updateMatrix();
          hbmTierInst.setMatrixAt(tierCursor++, dummy.matrix);
        }

        // Thermal spreader cap (brushed dark silicon-graphite PBR + subtle live 2x tREFI thermal emissive)
        const capMat = reg.track(
          new THREE.MeshStandardMaterial({
            map: obsidianPbr.map,
            normalMap: obsidianPbr.normalMap,
            normalScale: new THREE.Vector2(0.22, 0.22),
            roughnessMap: obsidianPbr.roughnessMap,
            color: '#344156',
            emissive: new THREE.Color('#0891b2'),
            emissiveIntensity: 0.20,
            metalness: 0.72,
            roughness: 0.34,
          })
        );
        capMat.userData.sharedManaged = true;
        const capMesh = new THREE.Mesh(
          reg.track(new THREE.BoxGeometry(1.62, 0.07, 2.32)),
          capMat
        );
        capMesh.position.set(x, 1.08, z);
        capMesh.castShadow = true;
        capMesh.userData.pickTarget = {
          id: stackId,
          kind: 'hbm4',
          label: stackId,
        } as SelectedStageTarget;
        baseGroup.add(capMesh);
        pickables.push(capMesh);
        hbmCaps.push({ id: stackId, mesh: capMesh, mat: capMat, worldPos: [x, 1.32, z] });

        // Gold PHY micro-interconnect bus to silicon interposer
        const dir = side === 'W' ? 1 : -1;
        for (let p = -2; p <= 2; p++) {
          dummy.position.set(x + dir * 1.32, 0.21, z + p * 0.42);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          hbmPhyInst.setMatrixAt(phyCursor++, dummy.matrix);
        }
      });
    }
    hbmTierInst.instanceMatrix.needsUpdate = true;
    hbmPhyInst.instanceMatrix.needsUpdate = true;
    baseGroup.add(hbmTierInst);
    baseGroup.add(hbmPhyInst);

    // ---------------------------------------------------------------------
    // 8. ISO-1 Probe-Station Gantry, Elevated High-NA 0.55 NA EUV Optics Hood
    //    & Grounded Micrometer Probe Pedestals (ZERO floating parts, Rule 4!)
    // ---------------------------------------------------------------------
    const gantryGroup = new THREE.Group();
    scene.add(gantryGroup);

    for (const sideSign of [-1, 1]) {
      // Bolted vertical anodized gantry tower (anchored cleanly at y = -1.65 breadboard)
      const col = new THREE.Mesh(
        reg.track(new THREE.BoxGeometry(1.15, 9.6, 1.5)),
        titaniumMat
      );
      col.position.set(sideSign * 14.8, 3.15, -5.8);
      col.castShadow = true;
      gantryGroup.add(col);

      // Machined base flange bolted directly onto optical breadboard
      const flange = new THREE.Mesh(
        reg.track(new THREE.BoxGeometry(2.2, 0.36, 2.5)),
        bronzeCopperMat
      );
      flange.position.set(sideSign * 14.8, -1.48, -5.8);
      gantryGroup.add(flange);

      // Grounded micro-probe manipulator pedestal bolted onto optical breadboard outside wafer rim
      const probeBase = new THREE.Mesh(
        reg.track(new THREE.BoxGeometry(1.75, 0.42, 2.2)),
        bronzeCopperMat
      );
      probeBase.position.set(sideSign * 12.6, -1.44, 0.8);
      gantryGroup.add(probeBase);

      const probePost = new THREE.Mesh(
        reg.track(new THREE.CylinderGeometry(0.24, 0.28, 2.65, 16)),
        titaniumMat
      );
      probePost.position.set(sideSign * 12.6, -0.05, 0.8);
      gantryGroup.add(probePost);

      const probeHead = new THREE.Mesh(
        reg.track(new THREE.BoxGeometry(0.95, 0.72, 1.15)),
        obsidianChassisMat
      );
      probeHead.position.set(sideSign * 12.6, 1.28, 0.8);
      gantryGroup.add(probeHead);

      const probeArm = new THREE.Mesh(
        reg.track(new THREE.CylinderGeometry(0.11, 0.14, 3.85, 12)),
        titaniumMat
      );
      probeArm.rotation.z = Math.PI / 2;
      probeArm.position.set(sideSign * 10.65, 1.28, 0.8);
      gantryGroup.add(probeArm);

      // Machined copper ferrule socket joining horizontal arm to angled gold probe needle
      const probeSocket = new THREE.Mesh(
        reg.track(new THREE.CylinderGeometry(0.16, 0.16, 0.28, 14)),
        bronzeCopperMat
      );
      probeSocket.rotation.z = Math.PI / 2;
      probeSocket.position.set(sideSign * 8.75, 1.28, 0.8);
      gantryGroup.add(probeSocket);

      // Angled gold micro-probe needle seated directly inside probeSocket -> interposer pad
      const needleStart = new THREE.Vector3(sideSign * 8.75, 1.28, 0.8);
      const needleEnd = new THREE.Vector3(sideSign * 7.15, 0.24, 0.8);
      const needleVec = new THREE.Vector3().subVectors(needleEnd, needleStart);
      const probeNeedle = new THREE.Mesh(
        reg.track(new THREE.ConeGeometry(0.065, needleVec.length(), 10)),
        enigGoldMat
      );
      probeNeedle.position.copy(needleStart).addScaledVector(needleVec, 0.5);
      probeNeedle.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        needleVec.clone().normalize()
      );
      gantryGroup.add(probeNeedle);
    }

    // Overhead Cross-Beam Bridge spanning both bolted gantry columns
    const crossBeam = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(30.8, 0.85, 1.4)),
      obsidianChassisMat
    );
    crossBeam.position.set(0, 7.85, -5.8);
    crossBeam.castShadow = true;
    gantryGroup.add(crossBeam);

    // High-NA 0.55 NA EUV Zeiss Projection Optics Barrel elevated for unobstructed die silhouette
    const opticsArm = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(2.6, 0.72, 6.8)),
      obsidianChassisMat
    );
    opticsArm.position.set(0, 7.85, -2.6);
    gantryGroup.add(opticsArm);

    const lensPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.45, 0.0),
      new THREE.Vector2(1.95, 0.45),
      new THREE.Vector2(2.05, 1.45),
      new THREE.Vector2(2.35, 1.85),
      new THREE.Vector2(2.35, 2.45),
      new THREE.Vector2(0.0, 2.45),
    ];
    const opticsBarrel = new THREE.Mesh(
      reg.track(new THREE.LatheGeometry(lensPts, 48)),
      titaniumMat
    );
    opticsBarrel.position.set(0, 5.55, 0);
    gantryGroup.add(opticsBarrel);

    const lensCollar = new THREE.Mesh(
      reg.track(new THREE.TorusGeometry(1.52, 0.10, 12, 48)),
      bronzeCopperMat
    );
    lensCollar.rotation.x = Math.PI / 2;
    lensCollar.position.set(0, 5.59, 0);
    gantryGroup.add(lensCollar);

    // Actinic 13.5nm EUV Projection Beam Cone (visible dynamically in EUV Litho mode!)
    const euvBeamMat = reg.track(
      new THREE.MeshBasicMaterial({
        color: '#8b5cf6',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    euvBeamMat.userData.sharedManaged = true;
    const euvBeamCone = new THREE.Mesh(
      reg.track(new THREE.CylinderGeometry(1.38, 4.9, 4.95, 40, 1, true)),
      euvBeamMat
    );
    euvBeamCone.position.set(0, 3.10, 0);
    euvBeamCone.visible = false;
    gantryGroup.add(euvBeamCone);

    // ---------------------------------------------------------------------
    // 9. Toggleable Direct-to-Chip Liquid Coldplate / Immersion Cutaway Hood
    // ---------------------------------------------------------------------
    const coldplateGroup = new THREE.Group();
    coldplateGroup.position.set(0, 0, 0);
    scene.add(coldplateGroup);

    // Half-section copper skived coldplate manifold (covers back/West half so front chiplets stay exposed!)
    const cpShroud = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(10.6, 0.56, 6.2)),
      bronzeCopperMat
    );
    cpShroud.position.set(0, 1.56, -3.4);
    cpShroud.castShadow = true;
    coldplateGroup.add(cpShroud);

    // Machined Titanium Clamp Lid & Cross-Section Faceplate
    const cpClamp = new THREE.Mesh(
      reg.track(new THREE.BoxGeometry(11.1, 0.14, 6.6)),
      titaniumMat
    );
    cpClamp.position.set(0, 1.91, -3.4);
    coldplateGroup.add(cpClamp);

    // Translucent Skived Micro-Channel Coolant Cutaway Visor (Custom ColdplateSectionGLSL!)
    const cpFlowPlane = new THREE.Mesh(
      reg.track(new THREE.PlaneGeometry(10.2, 5.6, 16, 16)),
      coldplateFlowMat
    );
    cpFlowPlane.rotation.x = -Math.PI / 2;
    cpFlowPlane.position.set(0, 1.24, -0.15);
    coldplateGroup.add(cpFlowPlane);

    // Vertical cutaway cross-section coolant window facing the viewer
    const cpSectionWall = new THREE.Mesh(
      reg.track(new THREE.PlaneGeometry(10.2, 0.62, 16, 4)),
      coldplateFlowMat
    );
    cpSectionWall.position.set(0, 1.56, -0.28);
    coldplateGroup.add(cpSectionWall);

    // Twin Coolant Supply / Return Manifold Pipes bolted from Coldplate to Rear Gantry
    const supplyCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.4, 1.95, -4.6),
      new THREE.Vector3(-3.4, 3.15, -5.8),
      new THREE.Vector3(-8.8, 3.45, -5.8),
      new THREE.Vector3(-14.5, 3.45, -5.8),
    ]);
    const returnCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(3.4, 1.95, -4.6),
      new THREE.Vector3(3.4, 3.15, -5.8),
      new THREE.Vector3(8.8, 3.45, -5.8),
      new THREE.Vector3(14.5, 3.45, -5.8),
    ]);
    const supplyPipe = new THREE.Mesh(
      reg.track(new THREE.TubeGeometry(supplyCurve, 28, 0.24, 12, false)),
      titaniumMat
    );
    const returnPipe = new THREE.Mesh(
      reg.track(new THREE.TubeGeometry(returnCurve, 28, 0.24, 12, false)),
      bronzeCopperMat
    );
    coldplateGroup.add(supplyPipe, returnPipe);

    // ---------------------------------------------------------------------
    // 10. Dynamic Compute Chiplets, Clock H-Trees, UCIe 2.0 Bridges & Reticle
    // ---------------------------------------------------------------------
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    // Wave 18 Living Cleanroom Actors (Engineer + Glass Console + FOUP + Wafer Robot + EUV/QC/Yield FX)
    const livingActors = createLivingCleanroomActors(scene, reg, {
      isSwiftShader: isSw,
    });

    // Glowing Selection Reticle Ring in 3D
    const selectionRingMat = reg.track(
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    selectionRingMat.userData.sharedManaged = true;
    const selectionRing = new THREE.Mesh(
      reg.track(new THREE.RingGeometry(1.75, 1.98, 48)),
      selectionRingMat
    );
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.set(-2.65, 0.78, -3.1);
    scene.add(selectionRing);

    let dynamicPickables: THREE.Object3D[] = [];
    let chipletMetas: ChipletMeta[] = [];
    let ucieAnchors: Array<{ id: string; label: string; worldPos: readonly [number, number, number] }> = [];
    let uciePulseInst: THREE.InstancedMesh | null = null;
    let uciePulses: UciePulseRecord[] = [];
    const pulseMat = reg.track(
      new THREE.MeshBasicMaterial({ color: '#ffedd5' })
    );
    pulseMat.userData.sharedManaged = true;

    const rebuildTopology = (topo: TopologyId) => {
      disposeGroupMeshes(dynamicGroup);
      dynamicPickables = [];
      chipletMetas = [];
      ucieAnchors = [];
      uciePulses = [];
      uciePulseInst = null;

      const trimSpecsList: Array<[number, number, number, number, number]> = [];
      const traceSpecsList: Array<[number, number, number, number, number]> = [];

      const addComputeDie = (meta: ChipletMeta) => {
        // Subdivided mirror-finish 2nm/3nm GAA die top using SiliconThermalWarpageGLSL
        const dieGeo = new THREE.BoxGeometry(meta.w, 0.50, meta.d, 16, 1, 16);
        const dieMesh = new THREE.Mesh(dieGeo, siliconThermalMat);
        dieMesh.position.set(meta.x, 0.45, meta.z);
        dieMesh.castShadow = true;
        dieMesh.receiveShadow = true;
        dieMesh.userData.pickTarget = {
          id: meta.id,
          kind: 'chiplet',
          label: meta.label,
          dieIndex: meta.dieIndex,
          cellCoord: meta.centerCell,
        } as SelectedStageTarget;
        dynamicGroup.add(dieMesh);
        dynamicPickables.push(dieMesh);

        // Beveled ENIG Gold perimeter collar around each silicon die (packed into 1 InstancedMesh!)
        const trimT = 0.09;
        const trimY = 0.705;
        trimSpecsList.push(
          [meta.x, trimY, meta.z - meta.d * 0.5 + trimT * 0.5, meta.w, trimT],
          [meta.x, trimY, meta.z + meta.d * 0.5 - trimT * 0.5, meta.w, trimT],
          [meta.x - meta.w * 0.5 + trimT * 0.5, trimY, meta.z, trimT, meta.d],
          [meta.x + meta.w * 0.5 - trimT * 0.5, trimY, meta.z, trimT, meta.d]
        );

        // Fractal Clock-Tree H-Spine Shader Plate hovering 0.02 above silicon surface
        const spinePlane = new THREE.Mesh(
          new THREE.PlaneGeometry(meta.w * 0.90, meta.d * 0.90),
          clockSpineMat
        );
        spinePlane.rotation.x = -Math.PI / 2;
        spinePlane.position.set(meta.x, 0.728, meta.z);
        dynamicGroup.add(spinePlane);

        chipletMetas.push(meta);
      };

      const addUcieBridge = (
        id: string,
        label: string,
        x: number,
        z: number,
        w: number,
        d: number,
        orientation: 'NS' | 'EW',
        lanes: number
      ) => {
        const padMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.10, d), obsidianChassisMat);
        padMesh.position.set(x, 0.22, z);
        padMesh.userData.pickTarget = {
          id,
          kind: 'ucie',
          label,
        } as SelectedStageTarget;
        dynamicGroup.add(padMesh);
        dynamicPickables.push(padMesh);
        ucieAnchors.push({ id, label, worldPos: [x, 0.52, z] });

        for (let i = 0; i < lanes; i++) {
          const frac = lanes === 1 ? 0 : i / (lanes - 1) - 0.5;
          if (orientation === 'NS') {
            const tx = x + frac * (w * 0.82);
            traceSpecsList.push([tx, 0.285, z, 0.055, d + 0.36]);
            uciePulses.push({
              x0: tx,
              x1: tx,
              z0: z - d * 0.52,
              z1: z + d * 0.52,
              y: 0.32,
              phase: (i * 0.27) % 1,
              speed: i % 2 === 0 ? 0.75 : -0.75,
            });
          } else {
            const tz = z + frac * (d * 0.82);
            traceSpecsList.push([x, 0.285, tz, w + 0.36, 0.055]);
            uciePulses.push({
              x0: x - w * 0.52,
              x1: x + w * 0.52,
              z0: tz,
              z1: tz,
              y: 0.32,
              phase: (i * 0.23) % 1,
              speed: i % 2 === 0 ? 0.75 : -0.75,
            });
          }
        }
      };

      if (topo === 'monolithic_814') {
        addComputeDie({
          id: 'chiplet-0',
          dieIndex: 0,
          label: 'MONOLITHIC 814mm2',
          x: 0,
          z: 0,
          w: 7.0,
          d: 8.8,
          r0: 3,
          r1: 12,
          c0: 4,
          c1: 11,
          centerCell: [7, 7],
        });
      } else if (topo === 'dual_410') {
        addComputeDie({
          id: 'chiplet-0',
          dieIndex: 0,
          label: 'CHIPLET-N (410mm2)',
          x: 0,
          z: -3.1,
          w: 7.0,
          d: 4.3,
          r0: 2,
          r1: 6,
          c0: 4,
          c1: 11,
          centerCell: [4, 7],
        });
        addComputeDie({
          id: 'chiplet-1',
          dieIndex: 1,
          label: 'CHIPLET-S (410mm2)',
          x: 0,
          z: 3.1,
          w: 7.0,
          d: 4.3,
          r0: 9,
          r1: 13,
          c0: 4,
          c1: 11,
          centerCell: [11, 7],
        });
        addUcieBridge('ucie-0', 'UCIE-LSI-NS', 0, 0, 6.2, 1.5, 'NS', 10);
      } else {
        addComputeDie({
          id: 'chiplet-0',
          dieIndex: 0,
          label: 'CHIPLET-NW (205mm2)',
          x: -2.65,
          z: -3.1,
          w: 3.42,
          d: 4.3,
          r0: 2,
          r1: 6,
          c0: 3,
          c1: 6,
          centerCell: [4, 4],
        });
        addComputeDie({
          id: 'chiplet-1',
          dieIndex: 1,
          label: 'CHIPLET-NE (205mm2)',
          x: 2.65,
          z: -3.1,
          w: 3.42,
          d: 4.3,
          r0: 2,
          r1: 6,
          c0: 9,
          c1: 12,
          centerCell: [4, 10],
        });
        addComputeDie({
          id: 'chiplet-2',
          dieIndex: 2,
          label: 'CHIPLET-SW (205mm2)',
          x: -2.65,
          z: 3.1,
          w: 3.42,
          d: 4.3,
          r0: 9,
          r1: 13,
          c0: 3,
          c1: 6,
          centerCell: [11, 4],
        });
        addComputeDie({
          id: 'chiplet-3',
          dieIndex: 3,
          label: 'CHIPLET-SE (205mm2)',
          x: 2.65,
          z: 3.1,
          w: 3.42,
          d: 4.3,
          r0: 9,
          r1: 13,
          c0: 9,
          c1: 12,
          centerCell: [11, 10],
        });

        addUcieBridge('ucie-0', 'UCIE-LSI-N', 0, -3.1, 1.52, 3.55, 'EW', 6);
        addUcieBridge('ucie-1', 'UCIE-LSI-S', 0, 3.1, 1.52, 3.55, 'EW', 6);
        addUcieBridge('ucie-2', 'UCIE-LSI-W', -2.65, 0, 2.85, 1.52, 'NS', 5);
        addUcieBridge('ucie-3', 'UCIE-LSI-E', 2.65, 0, 2.85, 1.52, 'NS', 5);
      }

      if (trimSpecsList.length > 0) {
        const trimInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(1, 0.04, 1),
          enigGoldMat,
          trimSpecsList.length
        );
        trimSpecsList.forEach(([tx, ty, tz, tw, td], idx) => {
          dummy.position.set(tx, ty, tz);
          dummy.scale.set(tw, 1, td);
          dummy.updateMatrix();
          trimInst.setMatrixAt(idx, dummy.matrix);
        });
        dummy.scale.set(1, 1, 1);
        trimInst.instanceMatrix.needsUpdate = true;
        dynamicGroup.add(trimInst);
      }

      if (traceSpecsList.length > 0) {
        const traceInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(1, 0.032, 1),
          bronzeCopperMat,
          traceSpecsList.length
        );
        traceSpecsList.forEach(([tx, ty, tz, tw, td], idx) => {
          dummy.position.set(tx, ty, tz);
          dummy.scale.set(tw, 1, td);
          dummy.updateMatrix();
          traceInst.setMatrixAt(idx, dummy.matrix);
        });
        dummy.scale.set(1, 1, 1);
        traceInst.instanceMatrix.needsUpdate = true;
        dynamicGroup.add(traceInst);
      }

      if (uciePulses.length > 0) {
        uciePulseInst = new THREE.InstancedMesh(
          new THREE.BoxGeometry(0.16, 0.06, 0.16),
          pulseMat,
          uciePulses.length
        );
        dynamicGroup.add(uciePulseInst);
      }

      runtime.invalidateShadows();
    };

    rebuildTopologyRef.current = rebuildTopology;
    rebuildTopology(propsRef.current.topologyId);

    // ---------------------------------------------------------------------
    // 11. State Synchronization & Dynamic 3D Callout Manager (Rule 7)
    // ---------------------------------------------------------------------
    const calloutManager = new HoverCalloutManager();
    let calloutAnchors: CalloutAnchor[] = [];
    let currentColdplateAlpha = propsRef.current.coldplateCutaway ? 1 : 0;

    const syncStateToScene = () => {
      const p = propsRef.current;

      // Update live 16x16 Gauss-Seidel DataTexture
      writeThermalDataTexture(p.thermal, thermalBuffer, thermalDataTex);

      // Dirty-checked PMREM environment swap (Rule 10: zero redundant binds!)
      const wantPmrem: 'amber' | 'euv' = p.inspectionMode === 'euv_litho' ? 'euv' : 'amber';
      if (wantPmrem !== activePmremMode) {
        activePmremMode = wantPmrem;
        if (wantPmrem === 'euv') {
          euvPmrem.applyToScene(scene, 1.05);
        } else {
          amberPmrem.applyToScene(scene, 1.08);
        }
      }

      // Inspection mode lighting & shader blends (strong visual contrast >= 10% pixel delta!)
      if (p.inspectionMode === 'euv_litho') {
        chamberMat.uniforms.uModeBlend.value = 1.0;
        keyLight.color.set('#c4d4ff');
        keyLight.intensity = 1.85;
        rimLight.color.set('#a78bfa');
        rimLight.intensity = 1.65;
        hemiLight.color.set('#b8c8ff');
        hemiLight.intensity = 0.72;
        waferDiffractionMat.uniforms.uEuvIntensity.value = 0.95;
        siliconThermalMat.uniforms.uThermalBlend.value = 0.16;
        siliconThermalMat.uniforms.uIrDropBlend.value = 0.0;
        siliconThermalMat.uniforms.uEuvMode.value = 1.0;
        euvBeamCone.visible = false;
        euvBeamMat.opacity = 0.0;
      } else if (p.inspectionMode === 'thermal_ir') {
        chamberMat.uniforms.uModeBlend.value = 2.0;
        keyLight.color.set('#ffd0a6');
        keyLight.intensity = 1.65;
        rimLight.color.set('#fb923c');
        rimLight.intensity = 1.45;
        hemiLight.color.set('#ffcf9e');
        hemiLight.intensity = 0.74;
        waferDiffractionMat.uniforms.uEuvIntensity.value = 0.22;
        siliconThermalMat.uniforms.uThermalBlend.value = 0.95;
        siliconThermalMat.uniforms.uIrDropBlend.value = 0.34;
        siliconThermalMat.uniforms.uEuvMode.value = 0.0;
        euvBeamCone.visible = false;
      } else {
        // Default ISO-1 Amber Cleanroom Die Floorplan
        chamberMat.uniforms.uModeBlend.value = 0.0;
        keyLight.color.set('#ffdcb0');
        keyLight.intensity = 2.25;
        rimLight.color.set('#74b9ff');
        rimLight.intensity = 1.15;
        hemiLight.color.set('#ffe6c2');
        hemiLight.intensity = 0.92;
        waferDiffractionMat.uniforms.uEuvIntensity.value = 0.24;
        siliconThermalMat.uniforms.uThermalBlend.value = p.powerVirusActive ? 0.68 : 0.38;
        siliconThermalMat.uniforms.uIrDropBlend.value = 0.08;
        siliconThermalMat.uniforms.uEuvMode.value = 0.0;
        euvBeamCone.visible = false;
      }

      // Sync physics uniforms to SiliconThermalWarpageGLSL & ClockTreeSpineGLSL & ColdplateSectionGLSL
      const [hotR, hotC] = p.thermal.telemetry.hotspot_cell;
      siliconThermalMat.uniforms.uHotspotUv.value.set(
        (hotC + 0.5) / THERMAL_GRID_SIZE,
        1.0 - (hotR + 0.5) / THERMAL_GRID_SIZE
      );
      siliconThermalMat.uniforms.uWarpageUm.value = p.highNa.warpage_summary.selected_warpage_um;
      siliconThermalMat.uniforms.uIrDropPct.value = p.powerSignoff.selected.total_ir_drop_pct;
      siliconThermalMat.uniforms.uTjMaxC.value = p.thermal.telemetry.tj_max_c;

      const slackHealth = p.staTiming.timing_met
        ? 1.0
        : Math.max(0.0, 1.0 + p.staTiming.wns_ps / 120.0);
      clockSpineMat.uniforms.uTimingHealth.value = slackHealth;
      clockSpineMat.uniforms.uClockFreqScale.value = p.staTiming.clock_freq_ghz / 3.0;

      coldplateFlowMat.uniforms.uImmersionMode.value =
        p.coolingMode === 'two_phase_immersion' ? 1.0 : 0.0;
      coldplateFlowMat.uniforms.uHeatRatio.value = Math.max(
        0,
        Math.min(1, (p.thermal.telemetry.tj_max_c - 40.0) / 85.0)
      );

      // Update HBM4 16-Hi cap thermal emissive telemetry (subtle dark graphite glow, zero blowout)
      const hbmLookup = new Map(p.thermal.hbm4_stacks.map((s) => [s.id, s]));
      for (const cap of hbmCaps) {
        const st = hbmLookup.get(cap.id);
        if (!st) continue;
        const [r, g, b] = temperatureToRgb(st.max_temp_c);
        cap.mat.emissive.setRGB(r, g, b);
        cap.mat.emissiveIntensity = st.refresh_2x_triggered ? 0.48 : 0.20;
      }

      // Rebuild dynamic callout anchors with FRESH telemetry subtitles (Rule 7!)
      const anchors: CalloutAnchor[] = [];
      for (const cm of chipletMetas) {
        let peakT = 0;
        let peakR = cm.centerCell[0];
        let peakC = cm.centerCell[1];
        for (let r = cm.r0; r <= cm.r1; r++) {
          for (let c = cm.c0; c <= cm.c1; c++) {
            const v = p.thermal.temperature_grid_c[r][c];
            if (v > peakT) {
              peakT = v;
              peakR = r;
              peakC = c;
            }
          }
        }
        const shortLabel = cm.label.replace(/\s*\([^)]*\)/, '');
        anchors.push({
          id: cm.id,
          worldPos: [cm.x, 1.05, cm.z],
          title: `${shortLabel} | ${peakT.toFixed(1)}C`,
          subtitle: `Cell (${peakR},${peakC}) | IR ${p.powerSignoff.selected.total_ir_drop_mv.toFixed(1)}mV | WNS ${p.staTiming.wns_ps.toFixed(1)}ps`,
          badge: peakT > 105 ? 'THROTTLE' : p.powerVirusActive && cm.dieIndex === 0 ? '+300W VIRUS' : 'NOMINAL',
          widthPx: 236,
          heightPx: 52,
        });
      }

      for (const cap of hbmCaps) {
        const st = hbmLookup.get(cap.id);
        const maxT = st ? st.max_temp_c : 72.0;
        anchors.push({
          id: cap.id,
          worldPos: cap.worldPos,
          title: `${cap.id} | ${maxT.toFixed(1)}C`,
          subtitle: `16-Hi Stack | 16.38 Tbps | ${st?.refresh_2x_triggered ? '2x tREFI (-8.5% BW)' : '1x tREFI Clear'}`,
          badge: st?.refresh_2x_triggered ? '2x tREFI' : 'SAFE',
          widthPx: 236,
          heightPx: 52,
        });
      }

      for (const ub of ucieAnchors) {
        anchors.push({
          id: ub.id,
          worldPos: ub.worldPos,
          title: `${ub.label} | UCIe 2.0`,
          subtitle: `CoWoS-L LSI Bridge | 25um Pitch | 32 GT/s`,
          badge: 'LSI LINK',
          widthPx: 214,
          heightPx: 52,
        });
      }

      anchors.push({
        id: 'wafer-300mm',
        worldPos: [0, -0.75, 10.6],
        title: `300mm EUV Wafer | ${p.wafer.selected.gross_dies_per_wafer} DPW`,
        subtitle: `NB Yield ${(p.wafer.selected.negative_binomial_yield * 100).toFixed(1)}% | 4x Savings -${p.wafer.quad_disaggregation_savings_pct.toFixed(1)}%`,
        badge: '0.55 NA',
        widthPx: 224,
        heightPx: 54,
      });

      calloutAnchors = anchors;

      // Move 3D selection ring directly to selected target
      const activeAnchor = anchors.find((a) => a.id === p.selectedTarget.id) ?? anchors[0];
      if (activeAnchor) {
        selectionRing.position.set(
          activeAnchor.worldPos[0],
          Math.max(0.75, activeAnchor.worldPos[1] - 0.25),
          activeAnchor.worldPos[2]
        );
        const ringScale = p.selectedTarget.kind === 'wafer' ? 6.5 : p.selectedTarget.kind === 'hbm4' ? 0.72 : 1.05;
        selectionRing.scale.set(ringScale, ringScale, 1);
      }

      runtime.invalidateShadows();
    };

    syncSceneRef.current = syncStateToScene;
    syncStateToScene();

    // ---------------------------------------------------------------------
    // 12. Rule 12 Compliant Orbit Drag, Click Raycast & Modifier-Only Wheel Zoom
    // ---------------------------------------------------------------------
    const currentOrbit: OrbitSpec = { ...targetOrbitRef.current };
    let dragging = false;
    let dragDist = 0;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;

    const canvas = runtime.renderer.domElement;

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      dragging = true;
      dragDist = 0;
      downX = ev.clientX;
      downY = ev.clientY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      autoRotateRef.current = false;
      if (tourRef.current.active) {
        tourRef.current = stopGuidedTour(tourRef.current);
        setTourActive(false);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!dragging) return;
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      dragDist += Math.hypot(dx, dy);
      lastX = ev.clientX;
      lastY = ev.clientY;
      targetOrbitRef.current.theta -= dx * 0.0075;
      targetOrbitRef.current.phi = Math.max(
        0.14,
        Math.min(Math.PI * 0.46, targetOrbitRef.current.phi - dy * 0.0062)
      );
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      // Direct 3D Click-to-Mutate / Raycast Selection if movement < 6px
      if (dragDist < 6 && Math.hypot(ev.clientX - downX, ev.clientY - downY) < 6) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const ndcX = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
          runtime.scratch.vec2A.set(ndcX, ndcY);
          runtime.scratch.raycaster.setFromCamera(runtime.scratch.vec2A, camera);
          const hits = runtime.scratch.raycaster.intersectObjects(
            [...dynamicPickables, ...pickables],
            false
          );
          if (hits.length > 0) {
            const target = hits[0].object.userData.pickTarget as SelectedStageTarget | undefined;
            if (target) {
              audioRef.current?.playStepperTick('target');
              onSelectTargetRef.current(target);
            }
          }
        }
      }
    };

    // RULE 12 CRITICAL: NEVER call preventDefault() on bare wheel events!
    // Bare scroll scrolls the page naturally; ONLY Ctrl/Meta/Alt+Wheel zooms 3D camera.
    const onWheel = (ev: WheelEvent) => {
      if (!(ev.ctrlKey || ev.metaKey || ev.altKey)) {
        return;
      }
      ev.preventDefault();
      targetOrbitRef.current.radius = Math.max(
        11.5,
        Math.min(46.0, targetOrbitRef.current.radius + ev.deltaY * 0.015)
      );
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // ---------------------------------------------------------------------
    // 13. Zero-Allocation Frame Loop (Direct DOM ref updates, 0 setState!)
    // ---------------------------------------------------------------------
    runtime.start((rawDt, elapsedSec, scratch) => {
      const dt = clampDeltaTime(rawDt, 0.05);
      const p = propsRef.current;

      // Wave 19D 4-Stop Guided Cinematic Camera Tour (zero per-frame allocations!)
      if (tourRef.current.active && !dragging) {
        const prevStopIdx = tourRef.current.stopIndex;
        const nextTour = stepGuidedTour(tourRef.current, dt);
        tourRef.current = nextTour;
        const sample = evaluateGuidedTourCamera(nextTour);
        targetOrbitRef.current.theta = sample.theta;
        targetOrbitRef.current.phi = sample.phi;
        targetOrbitRef.current.radius = sample.radius;
        targetOrbitRef.current.targetX = sample.targetX;
        targetOrbitRef.current.targetY = sample.targetY;
        targetOrbitRef.current.targetZ = sample.targetZ;

        if (nextTour.stopIndex !== prevStopIdx) {
          const nextPhaseId = sample.stop.syncedPhase;
          directorRef.current = selectCleanroomPhase(directorRef.current, nextPhaseId, true);
          setTourStopIndex(nextTour.stopIndex);
          setLivingPhaseId(nextPhaseId);
          const foley = audioRef.current;
          if (foley?.isEnabled()) {
            if (nextPhaseId === 'euv_expose') {
              foley.playEuvChime('euv');
            } else if (nextPhaseId === 'yield_bin') {
              foley.playEuvChime('yield');
            } else {
              foley.playStepperTick('tour');
            }
          }
        }
      } else if (autoRotateRef.current && !dragging) {
        targetOrbitRef.current.theta += dt * 0.14;
      }

      // Smooth damped orbital camera with full 3D lookAt glide
      currentOrbit.theta = dampValue(currentOrbit.theta, targetOrbitRef.current.theta, 7.5, dt);
      currentOrbit.phi = dampValue(currentOrbit.phi, targetOrbitRef.current.phi, 7.5, dt);
      currentOrbit.radius = dampValue(currentOrbit.radius, targetOrbitRef.current.radius, 7.5, dt);
      currentOrbit.targetX = dampValue(currentOrbit.targetX, targetOrbitRef.current.targetX, 7.5, dt);
      currentOrbit.targetY = dampValue(currentOrbit.targetY, targetOrbitRef.current.targetY, 7.5, dt);
      currentOrbit.targetZ = dampValue(currentOrbit.targetZ, targetOrbitRef.current.targetZ, 7.5, dt);

      const sinPhi = Math.sin(currentOrbit.phi);
      const aspectComp = camera.aspect < 1.1 ? 1.16 / Math.max(0.62, camera.aspect) : 1.0;
      const effR = currentOrbit.radius * aspectComp;
      camera.position.set(
        currentOrbit.targetX + effR * sinPhi * Math.sin(currentOrbit.theta),
        currentOrbit.targetY + effR * Math.cos(currentOrbit.phi),
        currentOrbit.targetZ + effR * sinPhi * Math.cos(currentOrbit.theta)
      );
      camera.lookAt(currentOrbit.targetX, currentOrbit.targetY, currentOrbit.targetZ);

      // Smoothly lower/retract Liquid Coldplate Cutaway Assembly
      const cpTarget = p.coldplateCutaway ? 1.0 : 0.0;
      currentColdplateAlpha = dampValue(currentColdplateAlpha, cpTarget, 6.5, dt);
      coldplateGroup.visible = currentColdplateAlpha > 0.02;
      if (coldplateGroup.visible) {
        coldplateGroup.position.y = (1.0 - currentColdplateAlpha) * 3.8;
        coldplateFlowMat.uniforms.uOpacity.value = 0.84 * currentColdplateAlpha;
      }

      // Advance custom GLSL shader uniforms (zero allocations)
      siliconThermalMat.uniforms.uTime.value = elapsedSec;
      waferDiffractionMat.uniforms.uTime.value = elapsedSec;
      clockSpineMat.uniforms.uTime.value = elapsedSec;
      coldplateFlowMat.uniforms.uTime.value = elapsedSec;
      chamberMat.uniforms.uTime.value = elapsedSec;

      // Advance Wave 18 Living Cleanroom Choreography (clamped dt, zero per-frame setState!)
      const prevPhase = directorRef.current.phaseId;
      const nextDirector = stepCleanroomDirector(directorRef.current, dt);
      directorRef.current = nextDirector;
      if (nextDirector.phaseId !== prevPhase) {
        setLivingPhaseId(nextDirector.phaseId);
        const foley = audioRef.current;
        if (foley?.isEnabled()) {
          if (nextDirector.phaseId === 'euv_expose') {
            foley.playEuvChime('euv');
          } else if (nextDirector.phaseId === 'yield_bin') {
            foley.playEuvChime('yield');
          } else {
            foley.playStepperTick('phase');
          }
        }
      }
      const livingPose = evaluateCleanroomChoreography(nextDirector, elapsedSec);
      const isEuvActive = p.inspectionMode === 'euv_litho' || livingPose.euvBeamIntensity > 0.05;
      livingActors.update(livingPose, dt, elapsedSec, p.inspectionMode === 'euv_litho');

      // Synchronize silicon wafer & die shader actinic sheen when EUV 13.5nm phase fires
      if (p.inspectionMode !== 'euv_litho') {
        const baseEuvWafer = p.inspectionMode === 'thermal_ir' ? 0.22 : 0.24;
        waferDiffractionMat.uniforms.uEuvIntensity.value =
          baseEuvWafer + livingPose.euvBeamIntensity * 0.70;
        siliconThermalMat.uniforms.uEuvMode.value = isEuvActive
          ? livingPose.euvBeamIntensity * 0.85
          : 0.0;
      }

      // Subtle selection ring breathing pulse
      selectionRingMat.opacity = 0.65 + 0.30 * Math.sin(elapsedSec * 4.2);

      // Animate UCIe 2.0 bidirectional data packets via scratch matrix (0 GC!)
      if (uciePulseInst && uciePulses.length > 0) {
        for (let i = 0; i < uciePulses.length; i++) {
          const rec = uciePulses[i];
          rec.phase = (rec.phase + dt * rec.speed + 1.0) % 1.0;
          const px = rec.x0 + (rec.x1 - rec.x0) * rec.phase;
          const pz = rec.z0 + (rec.z1 - rec.z0) * rec.phase;
          scratch.mat4A.makeTranslation(px, rec.y, pz);
          uciePulseInst.setMatrixAt(i, scratch.mat4A);
        }
        uciePulseInst.instanceMatrix.needsUpdate = true;
      }

      // Project selected 3D callout pin via HoverCalloutManager (direct DOM mutation, 0 setState!)
      const cardEl = calloutCardRef.current;
      if (cardEl && calloutAnchors.length > 0) {
        const vpW = container.clientWidth || 920;
        const vpH = container.clientHeight || 600;
        const pins = calloutManager.projectVisiblePins(
          calloutAnchors,
          { hoveredId: null, selectedId: p.selectedTarget.id },
          camera,
          vpW,
          vpH,
          14
        );
        const pin = pins[0];
        if (pin) {
          const clampedX = Math.max(12, Math.round(pin.cardX));
          const clampedY = Math.max(78, Math.round(pin.cardY));
          cardEl.style.opacity = '1';
          cardEl.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
          if (calloutTitleRef.current && calloutTitleRef.current.textContent !== pin.title) {
            calloutTitleRef.current.textContent = pin.title;
          }
          if (calloutSubRef.current && calloutSubRef.current.textContent !== (pin.subtitle ?? '')) {
            calloutSubRef.current.textContent = pin.subtitle ?? '';
          }
          if (calloutBadgeRef.current && calloutBadgeRef.current.textContent !== (pin.badge ?? '')) {
            calloutBadgeRef.current.textContent = pin.badge ?? '';
          }
        } else {
          cardEl.style.opacity = '0';
        }
      }
    });

    // Render immediate first frame cleanly so T=0 telemetry & canvas pixels are ready
    runtime.renderSingleFrame(0.016);

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      disposeGroupMeshes(dynamicGroup);
      runtime.dispose();
      runtimeRef.current = null;
    };
  }, []);

  const modeBadgeLabel =
    inspectionMode === 'euv_litho'
      ? t.modeEuvLitho
      : inspectionMode === 'thermal_ir'
        ? t.modeThermalIr
        : t.modeFloorplan;

  const livingPhaseLabels: Record<CleanroomActivityPhaseId, string> = {
    foup_load: t.livingPhaseFoup,
    euv_expose: t.livingPhaseEuv,
    metrology_qc: t.livingPhaseQc,
    yield_bin: t.livingPhaseYield,
  };

  const livingPhaseStatuses: Record<CleanroomActivityPhaseId, string> = {
    foup_load: t.livingStatusFoup,
    euv_expose: t.livingStatusEuv,
    metrology_qc: t.livingStatusQc,
    yield_bin: t.livingStatusYield,
  };

  const activeTourStop = getGuidedTourStop(tourStopIndex);
  const tourButtonLabel = tourActive
    ? `${t.hudTourStopPrefix} ${tourStopIndex + 1}/${GUIDED_TOUR_STOPS.length}`
    : t.hudTour;
  const activeStatusNote = tourActive
    ? locale === 'vi'
      ? activeTourStop.captionVi
      : activeTourStop.captionEn
    : livingPhaseStatuses[livingPhaseId];

  return (
    <div
      className="stage-hero-shell"
      data-inspection-mode={inspectionMode}
      data-living-phase={livingPhaseId}
      data-tour-active={tourActive ? 'true' : 'false'}
      data-tour-stop={activeTourStop.id}
    >
      <div
        ref={hostRef}
        className="stage-canvas-host"
        aria-label="Interactive 3D ISO-1 Cleanroom 300mm EUV Wafer and 2.5D CoWoS-L Silicon Package Stage"
      >
        {webglFallback && (
          <div className="webgl-fallback">
            <strong>WEBGL2 UNAVAILABLE // DETERMINISTIC ANALYTICAL TWIN ACTIVE</strong>
            <span>16x16 Gauss-Seidel thermal &amp; Rent/Elmore STA solver running below.</span>
          </div>
        )}
      </div>

      {/* Top HUD Bar: Camera Presets + Inspection Modes + Cutaway + Perf Pill (ZERO!) */}
      <div className="stage-hud-top">
        <div className="hud-cluster" role="group" aria-label="Camera Presets">
          {(
            [
              ['cowos_iso', t.camCowosIso],
              ['die_top', t.camDieTop],
              ['coldplate_cutaway', t.camColdplate],
              ['interposer_side', t.camInterposer],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`cam-${id}`}
              className={`stage-hud-btn ${cameraPreset === id ? 'active-amber' : ''}`}
              onClick={() => onChangeCameraPreset(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hud-cluster" role="group" aria-label="Inspection Modes">
          {(
            [
              ['floorplan', t.modeFloorplan],
              ['euv_litho', t.modeEuvLitho],
              ['thermal_ir', t.modeThermalIr],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`mode-${id}`}
              className={`stage-hud-btn ${inspectionMode === id ? 'active-copper' : ''}`}
              onClick={() => onChangeInspectionMode(id)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            data-testid="toggle-coldplate"
            className={`stage-hud-btn ${coldplateCutaway ? 'active-emerald' : ''}`}
            onClick={onToggleColdplateCutaway}
          >
            {coldplateCutaway ? t.btnCutawayOn : t.btnCutawayOff}
          </button>
          <button
            type="button"
            data-testid="toggle-virus"
            className={`stage-hud-btn ${powerVirusActive ? 'active-crimson' : ''}`}
            onClick={onTogglePowerVirus}
          >
            {powerVirusActive ? t.btnVirusActive : t.btnVirusInject}
          </button>
        </div>

        <div className="hud-cluster">
          <button
            type="button"
            data-testid="toggle-tour"
            aria-pressed={tourActive}
            aria-label={t.hudTourAria}
            className={`stage-hud-btn hud-pill-inline ${tourActive ? 'active-violet' : ''}`}
            onClick={handleToggleTour}
          >
            <span className={`hud-dot ${tourActive ? 'is-violet' : ''}`} aria-hidden="true" />
            <span>{tourButtonLabel}</span>
          </button>
          <button
            type="button"
            data-testid="toggle-sound"
            aria-pressed={soundEnabled}
            aria-label={t.hudSoundAria}
            className={`stage-hud-btn hud-pill-inline ${soundEnabled ? 'active-cyan' : ''}`}
            onClick={handleToggleSound}
          >
            <span className={`hud-dot ${soundEnabled ? 'is-cyan' : ''}`} aria-hidden="true" />
            <span>{soundEnabled ? t.hudSoundOn : t.hudSoundOff}</span>
          </button>
          <button
            type="button"
            className="stage-hud-btn"
            aria-label="Zoom In"
            onClick={() => adjustZoom(-2.4)}
          >
            +
          </button>
          <button
            type="button"
            className="stage-hud-btn"
            aria-label="Zoom Out"
            onClick={() => adjustZoom(2.4)}
          >
            -
          </button>
          <button
            type="button"
            className="stage-hud-btn"
            onClick={onTogglePause}
          >
            {paused ? t.hudResume : t.hudPause}
          </button>
          <button
            type="button"
            className="stage-hud-btn"
            onClick={onResetCamera}
          >
            {t.hudResetCam}
          </button>
          <span
            ref={fpsPillRef}
            className="stage-perf-pill mono"
            data-testid="fps-pill"
          >
            60 FPS · 1.2ms | SW
          </span>
        </div>
      </div>

      {/* Dynamic Projected 3D Callout Pin (direct DOM transform, zero label soup, zero) */}
      <div
        ref={calloutCardRef}
        className="stage-callout-pin"
        style={{ opacity: 0, transform: 'translate3d(24px, 64px, 0)' }}
      >
        <div className="stage-callout-head">
          <div ref={calloutTitleRef} className="stage-callout-title mono">
            {selectedTarget.label}
          </div>
          <span ref={calloutBadgeRef} className="stage-callout-badge mono">
            NOMINAL
          </span>
        </div>
        <div ref={calloutSubRef} className="stage-callout-sub mono">
          Click die, HBM4, UCIe, or wafer to inspect
        </div>
      </div>

      {/* Bottom HUD Stack: Wave 18 Cleanroom Fab Living Sequence Bar + Telemetry Bar */}
      <div className="stage-hud-bottom-stack">
        <div
          className="stage-living-bar mono"
          role="group"
          aria-label="Cleanroom Fab Living Sequence"
          data-testid="living-sequence-bar"
        >
          <span className="living-seq-badge">
            <span className={`living-dot tone-${livingPhaseId}`} />
            <span>{t.livingFabSeqTitle}</span>
          </span>

          <div className="living-phase-group">
            {CLEANROOM_ACTIVITY_PHASES.map((phase) => {
              const active = livingPhaseId === phase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  data-testid={`living-phase-${phase.id}`}
                  aria-pressed={active}
                  className={`stage-hud-btn living-phase-btn ${
                    active ? `active-living-${phase.toneClass}` : ''
                  }`}
                  onClick={() => handleSelectLivingPhase(phase.id)}
                >
                  <span className="living-phase-idx">{phase.code}</span>
                  <span>{livingPhaseLabels[phase.id]}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="living-auto-toggle"
            aria-pressed={livingAutoCycle}
            className={`stage-hud-btn living-auto-btn ${livingAutoCycle ? 'active-emerald' : ''}`}
            onClick={handleToggleLivingAutoCycle}
          >
            {livingAutoCycle ? t.livingAutoOn : t.livingAutoOff}
          </button>

          <span className="living-status-note" data-testid="living-phase-status">
            {activeStatusNote}
          </span>
        </div>

        <div className="stage-hud-bottom">
          <div className="stage-status-chip mono" data-testid="active-mode-status">
            <span className="status-dot" />
            <span>{modeBadgeLabel}</span>
            <span>|</span>
            <span>{selectedTarget.label}</span>
            <span>|</span>
            <span>WARP {highNa.warpage_summary.selected_warpage_um.toFixed(1)}um</span>
          </div>

          <div className="stage-legend-chip mono">
            <span>35C</span>
            <span className="stage-thermal-ramp" />
            <span>120C+</span>
            <span className="legend-sep">|</span>
            <span>{t.hudDragCtrlZoom}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SiliconCleanroomStage3D;

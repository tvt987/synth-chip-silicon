import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  THERMAL_GRID_SIZE,
  TOPOLOGIES,
  type ThermalGridResult,
  type TopologyId,
  temperatureToRgb,
} from '../engines/siliconEngine';
import type { EdaTranslations } from '../i18n/translations';
import {
  clampFrameDelta,
  createFpsWindow,
  expDampAlpha,
  recordFpsFrame,
  shouldRunRenderLoop,
} from '../utils/studioMotion';

export type CameraPresetId = 'isometric' | 'die_top' | 'interposer_side';

interface CowosPackage3DProps {
  thermal: ThermalGridResult;
  topologyId: TopologyId;
  onSelectTopology: (topo: TopologyId) => void;
  paused?: boolean;
  onTogglePause?: () => void;
  resetSignal?: number;
  onResetCamera?: () => void;
  t: EdaTranslations;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { theta: number; phi: number; radius: number; targetY: number; label: string }
> = {
  isometric: {
    theta: Math.PI * 0.24,
    phi: Math.PI * 0.31,
    radius: 21.5,
    targetY: 0.6,
    label: 'ISOMETRIC',
  },
  die_top: {
    theta: 0.001,
    phi: 0.09,
    radius: 20.5,
    targetY: 0.2,
    label: 'DIE TOP',
  },
  interposer_side: {
    theta: Math.PI * 0.04,
    phi: Math.PI * 0.44,
    radius: 19.5,
    targetY: 0.85,
    label: 'INTERPOSER SIDE',
  },
};

interface TracePulse {
  mesh: THREE.Mesh;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  phase: number;
  speed: number;
}

interface PillarRef {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  r: number;
  c: number;
  baseY: number;
}

interface HbmMeshRef {
  id: string;
  bodyMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
}

interface DieMeshRef {
  mat: THREE.MeshStandardMaterial;
  r0: number;
  r1: number;
  c0: number;
  c1: number;
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

export const CowosPackage3D: React.FC<CowosPackage3DProps> = ({
  thermal,
  topologyId,
  onSelectTopology,
  paused = false,
  onTogglePause,
  resetSignal = 0,
  onResetCamera,
  t,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const fpsPillRef = useRef<HTMLSpanElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('isometric');
  const [showThermalPillars, setShowThermalPillars] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<boolean>(false);

  // Refs for reactive Three.js updates without rebuilding the WebGL context
  const thermalRef = useRef<ThermalGridResult>(thermal);
  const showPillarsRef = useRef<boolean>(showThermalPillars);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const pausedRef = useRef<boolean>(paused);
  const labelsRef = useRef({ paused: t.hudPausedGpu, reduced: t.hudReducedGpu });
  const targetOrbitRef = useRef({
    theta: CAMERA_PRESETS.isometric.theta,
    phi: CAMERA_PRESETS.isometric.phi,
    radius: CAMERA_PRESETS.isometric.radius,
    targetY: CAMERA_PRESETS.isometric.targetY,
  });
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const pillarsGroupRef = useRef<THREE.Group | null>(null);
  const pillarRefsRef = useRef<PillarRef[]>([]);
  const hbmRefsRef = useRef<HbmMeshRef[]>([]);
  const dieRefsRef = useRef<DieMeshRef[]>([]);
  const tracePulsesRef = useRef<TracePulse[]>([]);
  const rebuildTopologyFnRef = useRef<((topo: TopologyId) => void) | null>(null);
  const syncLoopRef = useRef<(() => void) | null>(null);
  const renderOnceRef = useRef<(() => void) | null>(null);

  thermalRef.current = thermal;
  showPillarsRef.current = showThermalPillars;
  autoRotateRef.current = autoRotate;
  pausedRef.current = paused;
  labelsRef.current = { paused: t.hudPausedGpu, reduced: t.hudReducedGpu };

  const applyCameraPreset = (preset: CameraPresetId) => {
    setCameraPreset(preset);
    const cfg = CAMERA_PRESETS[preset];
    targetOrbitRef.current = {
      theta: cfg.theta,
      phi: cfg.phi,
      radius: cfg.radius,
      targetY: cfg.targetY,
    };
    if (preset !== 'isometric') {
      setAutoRotate(false);
    }
    renderOnceRef.current?.();
  };

  useEffect(() => {
    if (resetSignal > 0) {
      setCameraPreset('isometric');
      const cfg = CAMERA_PRESETS.isometric;
      targetOrbitRef.current = {
        theta: cfg.theta,
        phi: cfg.phi,
        radius: cfg.radius,
        targetY: cfg.targetY,
      };
      setAutoRotate(true);
      renderOnceRef.current?.();
    }
  }, [resetSignal]);

  useEffect(() => {
    syncLoopRef.current?.();
  }, [paused, t.hudPausedGpu, t.hudReducedGpu]);

  useEffect(() => {
    renderOnceRef.current?.();
  }, [thermal, showThermalPillars]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      const fallback = document.createElement('div');
      fallback.className = 'webgl-fallback';
      const title = document.createElement('div');
      title.textContent = 'WEBGL RENDERER UNAVAILABLE // FALLBACK TELEMETRY MODE';
      title.style.color = '#06B6D4';
      title.style.fontWeight = '700';
      const desc = document.createElement('div');
      desc.textContent =
        '2.5D CoWoS-L 16x16 Gauss-Seidel thermal grid remains active in the analytical contour matrix.';
      fallback.appendChild(title);
      fallback.appendChild(desc);
      container.replaceChildren(fallback);
      return;
    }

    setWebglError(false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 720, container.clientHeight || 500);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07090f, 0.017);

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 720) / (container.clientHeight || 500),
      0.1,
      120
    );

    // Cleanroom Lithography Lighting
    const ambient = new THREE.AmbientLight(0xb8c7e8, 0.72);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    keyLight.position.set(14, 24, 12);
    scene.add(keyLight);

    const euvRimLight = new THREE.PointLight(0x8b5cf6, 1.8, 38);
    euvRimLight.position.set(-13, 9, -11);
    scene.add(euvRimLight);

    const copperFillLight = new THREE.PointLight(0xf97316, 1.15, 32);
    copperFillLight.position.set(13, 6, 11);
    scene.add(copperFillLight);

    // Lithography reference grid floor
    const gridHelper = new THREE.GridHelper(32, 32, 0x222b3f, 0x131b2e);
    gridHelper.position.y = -0.78;
    scene.add(gridHelper);

    // Static CoWoS-L Substrate + Interposer Base Assembly
    const baseGroup = new THREE.Group();
    scene.add(baseGroup);

    // Organic BGA Package Substrate
    const substrateGeo = new THREE.BoxGeometry(16.4, 0.44, 16.4);
    const substrateMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.45,
      roughness: 0.55,
    });
    const substrateMesh = new THREE.Mesh(substrateGeo, substrateMat);
    substrateMesh.position.y = -0.32;
    baseGroup.add(substrateMesh);

    const subEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(substrateGeo),
      new THREE.LineBasicMaterial({ color: 0x2d3b59 })
    );
    subEdges.position.copy(substrateMesh.position);
    baseGroup.add(subEdges);

    // Copper BGA Perimeter Trim
    const copperRingGeo = new THREE.BoxGeometry(16.52, 0.06, 16.52);
    const copperRingMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.25,
    });
    const copperRing = new THREE.Mesh(copperRingGeo, copperRingMat);
    copperRing.position.y = -0.11;
    baseGroup.add(copperRing);

    // 2.5D CoWoS-L Silicon Interposer Plate
    const interposerGeo = new THREE.BoxGeometry(14.8, 0.22, 14.8);
    const interposerMat = new THREE.MeshStandardMaterial({
      color: 0x182238,
      metalness: 0.72,
      roughness: 0.32,
    });
    const interposerMesh = new THREE.Mesh(interposerGeo, interposerMat);
    interposerMesh.position.y = 0.02;
    baseGroup.add(interposerMesh);

    const interposerEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(interposerGeo),
      new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.45 })
    );
    interposerEdges.position.copy(interposerMesh.position);
    baseGroup.add(interposerEdges);

    // 8x HBM4 Memory Stacks (4 West, 4 East)
    const hbmRefs: HbmMeshRef[] = [];
    const hbmRowCenters = [-4.95, -2.25, 2.25, 4.95];
    const hbmSides: Array<{ side: 'W' | 'E'; x: number }> = [
      { side: 'W', x: -6.3 },
      { side: 'E', x: 6.3 },
    ];

    for (const { side, x } of hbmSides) {
      hbmRowCenters.forEach((z, idx) => {
        const stackId = `HBM4_${side}${idx}`;
        const bodyMat = new THREE.MeshStandardMaterial({
          color: 0x13243b,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.22,
          metalness: 0.65,
          roughness: 0.3,
        });
        const capMat = new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.5,
          metalness: 0.5,
          roughness: 0.25,
        });

        // 4 stacked DRAM wafer tiers representing 16-Hi HBM4
        for (let tier = 0; tier < 4; tier++) {
          const tierGeo = new THREE.BoxGeometry(1.62, 0.17, 2.42);
          const tierMesh = new THREE.Mesh(tierGeo, bodyMat);
          tierMesh.position.set(x, 0.23 + tier * 0.205, z);
          baseGroup.add(tierMesh);
        }

        // Top thermal telemetry cap
        const capGeo = new THREE.BoxGeometry(1.66, 0.045, 2.46);
        const capMesh = new THREE.Mesh(capGeo, capMat);
        capMesh.position.set(x, 1.01, z);
        baseGroup.add(capMesh);

        // HBM4-to-Interposer Cyan PHY micro-traces
        for (let t = -2; t <= 2; t++) {
          const traceGeo = new THREE.BoxGeometry(1.15, 0.025, 0.045);
          const traceMat = new THREE.MeshBasicMaterial({
            color: 0x06b6d4,
            transparent: true,
            opacity: 0.55,
          });
          const trace = new THREE.Mesh(traceGeo, traceMat);
          const dir = side === 'W' ? 1 : -1;
          trace.position.set(x + dir * 1.38, 0.145, z + t * 0.42);
          baseGroup.add(trace);
        }

        hbmRefs.push({ id: stackId, bodyMat, capMat });
      });
    }
    hbmRefsRef.current = hbmRefs;

    // Dynamic Compute Chiplets & UCIe Bridges Group
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Live 16x16 Thermal Diffusion Pillars Group
    const pillarsGroup = new THREE.Group();
    scene.add(pillarsGroup);
    pillarsGroupRef.current = pillarsGroup;

    const pillarGeo = new THREE.BoxGeometry(0.46, 1.0, 0.46);
    const pillarRefs: PillarRef[] = [];
    for (let r = 0; r < THERMAL_GRID_SIZE; r++) {
      for (let c = 0; c < THERMAL_GRID_SIZE; c++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x06b6d4,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.42,
          transparent: true,
          opacity: 0.44,
          roughness: 0.25,
          metalness: 0.15,
        });
        const mesh = new THREE.Mesh(pillarGeo, mat);
        const x = (c - 7.5) * 0.9;
        const z = (r - 7.5) * 0.9;
        mesh.position.set(x, 0.5, z);
        pillarsGroup.add(mesh);
        pillarRefs.push({ mesh, material: mat, r, c, baseY: 0.15 });
      }
    }
    pillarRefsRef.current = pillarRefs;

    // Helper to build Compute Dies & UCIe Copper Bridges for active topology
    const rebuildTopology = (topo: TopologyId) => {
      disposeGroup(dynamicGroup);
      const dieRefs: DieMeshRef[] = [];
      const pulses: TracePulse[] = [];

      const addComputeDie = (
        x: number,
        z: number,
        w: number,
        d: number,
        r0: number,
        r1: number,
        c0: number,
        c1: number
      ) => {
        const dieGeo = new THREE.BoxGeometry(w, 0.48, d);
        const dieMat = new THREE.MeshStandardMaterial({
          color: 0x1d2942,
          emissive: 0x8b5cf6,
          emissiveIntensity: 0.28,
          metalness: 0.78,
          roughness: 0.22,
        });
        const dieMesh = new THREE.Mesh(dieGeo, dieMat);
        dieMesh.position.set(x, 0.38, z);
        dynamicGroup.add(dieMesh);

        const edgeLines = new THREE.LineSegments(
          new THREE.EdgesGeometry(dieGeo),
          new THREE.LineBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.85 })
        );
        edgeLines.position.copy(dieMesh.position);
        dynamicGroup.add(edgeLines);

        // Top silicon lithography reticle sub-grid
        const reticleGeo = new THREE.PlaneGeometry(w * 0.92, d * 0.92, 4, 4);
        const reticleMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.18,
        });
        const reticle = new THREE.Mesh(reticleGeo, reticleMat);
        reticle.rotation.x = -Math.PI / 2;
        reticle.position.set(x, 0.625, z);
        dynamicGroup.add(reticle);

        dieRefs.push({ mat: dieMat, r0, r1, c0, c1 });
      };

      const addUcieBridge = (
        x: number,
        z: number,
        w: number,
        d: number,
        orientation: 'NS' | 'EW',
        traceCount: number
      ) => {
        // Embedded LSI Silicon Bridge Pad
        const padGeo = new THREE.BoxGeometry(w, 0.08, d);
        const padMat = new THREE.MeshStandardMaterial({
          color: 0x261d3a,
          emissive: 0xf97316,
          emissiveIntensity: 0.25,
          metalness: 0.7,
          roughness: 0.3,
        });
        const pad = new THREE.Mesh(padGeo, padMat);
        pad.position.set(x, 0.16, z);
        dynamicGroup.add(pad);

        // Glowing Copper UCIe 2.0 Micro-Traces & Animated Data Pulses
        const pulseGeo = new THREE.BoxGeometry(0.14, 0.06, 0.14);
        for (let i = 0; i < traceCount; i++) {
          const frac = traceCount === 1 ? 0 : i / (traceCount - 1) - 0.5;
          const traceMat = new THREE.MeshBasicMaterial({
            color: 0xf97316,
            transparent: true,
            opacity: 0.85,
          });
          const pulseMat = new THREE.MeshBasicMaterial({
            color: 0xffedd5,
          });
          const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);

          if (orientation === 'NS') {
            const tx = x + frac * (w * 0.84);
            const tGeo = new THREE.BoxGeometry(0.055, 0.03, d + 0.35);
            const trace = new THREE.Mesh(tGeo, traceMat);
            trace.position.set(tx, 0.215, z);
            dynamicGroup.add(trace);

            pulseMesh.position.set(tx, 0.24, z);
            dynamicGroup.add(pulseMesh);
            pulses.push({
              mesh: pulseMesh,
              startX: tx,
              endX: tx,
              startZ: z - d * 0.55,
              endZ: z + d * 0.55,
              phase: (i * 0.27) % 1,
              speed: i % 2 === 0 ? 0.65 : -0.65,
            });
          } else {
            const tz = z + frac * (d * 0.84);
            const tGeo = new THREE.BoxGeometry(w + 0.35, 0.03, 0.055);
            const trace = new THREE.Mesh(tGeo, traceMat);
            trace.position.set(x, 0.215, tz);
            dynamicGroup.add(trace);

            pulseMesh.position.set(x, 0.24, tz);
            dynamicGroup.add(pulseMesh);
            pulses.push({
              mesh: pulseMesh,
              startX: x - w * 0.55,
              endX: x + w * 0.55,
              startZ: tz,
              endZ: tz,
              phase: (i * 0.23) % 1,
              speed: i % 2 === 0 ? 0.65 : -0.65,
            });
          }
        }
      };

      if (topo === 'monolithic_814') {
        addComputeDie(0, 0, 7.05, 8.85, 3, 12, 4, 11);
      } else if (topo === 'dual_410') {
        addComputeDie(0, -3.15, 7.05, 4.35, 2, 6, 4, 11);
        addComputeDie(0, 3.15, 7.05, 4.35, 9, 13, 4, 11);
        addUcieBridge(0, 0, 6.4, 1.55, 'NS', 11);
      } else {
        addComputeDie(-2.7, -3.15, 3.45, 4.35, 2, 6, 3, 6);
        addComputeDie(2.7, -3.15, 3.45, 4.35, 2, 6, 9, 12);
        addComputeDie(-2.7, 3.15, 3.45, 4.35, 9, 13, 3, 6);
        addComputeDie(2.7, 3.15, 3.45, 4.35, 9, 13, 9, 12);

        // 4 LSI Silicon Bridges forming 2x2 ring mesh
        addUcieBridge(0, -3.15, 1.55, 3.6, 'EW', 7);
        addUcieBridge(0, 3.15, 1.55, 3.6, 'EW', 7);
        addUcieBridge(-2.7, 0, 2.9, 1.55, 'NS', 6);
        addUcieBridge(2.7, 0, 2.9, 1.55, 'NS', 6);
      }

      dieRefsRef.current = dieRefs;
      tracePulsesRef.current = pulses;
    };

    rebuildTopologyFnRef.current = rebuildTopology;
    rebuildTopology(topologyId);

    // Interactive Pointer Orbit & Zoom Controls
    const currentOrbit = { ...targetOrbitRef.current };
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      dragging = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
      setAutoRotate(false);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!dragging) return;
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      targetOrbitRef.current.theta -= dx * 0.0085;
      targetOrbitRef.current.phi = Math.max(
        0.08,
        Math.min(Math.PI * 0.46, targetOrbitRef.current.phi - dy * 0.0065)
      );
      if (frameId === null) renderFrame(0, false);
    };

    const onPointerUp = () => {
      dragging = false;
    };

    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      targetOrbitRef.current.radius = Math.max(
        13.0,
        Math.min(31.0, targetOrbitRef.current.radius + ev.deltaY * 0.012)
      );
      if (frameId === null) renderFrame(0, false);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (frameId === null) renderFrame(0, false);
    };
    window.addEventListener('resize', onResize);

    // Wave 9: 60Hz/120Hz rAF lifecycle with visibilitychange + IntersectionObserver + reduced-motion
    const reducedMotionQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;
    let isDocHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isInViewport = true;
    let frameId: number | null = null;
    let lastFrameTs: number | null = null;
    let simTime = 0;
    const fpsWindow = createFpsWindow(performance.now());
    let cachedThermalRef: ThermalGridResult | null = null;
    const hbmMap = new Map<string, ThermalGridResult['hbm4_stacks'][number]>();

    const setFpsPillState = (text: string, state: 'live' | 'paused') => {
      const el = fpsPillRef.current;
      if (!el) return;
      el.textContent = text;
      el.dataset.state = state;
    };

    const renderFrame = (dt: number, advanceAnim: boolean) => {
      if (advanceAnim) {
        simTime += dt;
        if (autoRotateRef.current && !dragging) {
          targetOrbitRef.current.theta += dt * 0.18;
        }
      }

      // Frame-rate-independent exponential camera damping (60Hz / 120Hz identical)
      const lerpFactor = advanceAnim ? 1 - Math.exp(-6.5 * dt) : 1;
      currentOrbit.theta += (targetOrbitRef.current.theta - currentOrbit.theta) * lerpFactor;
      currentOrbit.phi += (targetOrbitRef.current.phi - currentOrbit.phi) * lerpFactor;
      currentOrbit.radius += (targetOrbitRef.current.radius - currentOrbit.radius) * lerpFactor;
      currentOrbit.targetY += (targetOrbitRef.current.targetY - currentOrbit.targetY) * lerpFactor;

      const sinPhi = Math.sin(currentOrbit.phi);
      const aspectScale = camera.aspect < 1.15 ? 1.18 / Math.max(0.68, camera.aspect) : 1.0;
      const effectiveRadius = currentOrbit.radius * aspectScale;
      camera.position.set(
        effectiveRadius * sinPhi * Math.sin(currentOrbit.theta),
        effectiveRadius * Math.cos(currentOrbit.phi) + currentOrbit.targetY,
        effectiveRadius * sinPhi * Math.cos(currentOrbit.theta)
      );
      camera.lookAt(0, currentOrbit.targetY, 0);

      // Update live thermal pillars & die/HBM emissive heat response
      const latestThermal = thermalRef.current;
      if (cachedThermalRef !== latestThermal) {
        cachedThermalRef = latestThermal;
        hbmMap.clear();
        for (const s of latestThermal.hbm4_stacks) {
          hbmMap.set(s.id, s);
        }
      }
      const grid = latestThermal.temperature_grid_c;
      const zones = latestThermal.zone_grid;
      const pillarsVisible = showPillarsRef.current;
      if (pillarsGroupRef.current) {
        pillarsGroupRef.current.visible = pillarsVisible;
      }

      const pillarAlpha = advanceAnim ? expDampAlpha(8.0, dt) : 1;
      if (pillarsVisible) {
        for (const p of pillarRefsRef.current) {
          const tempC = grid[p.r][p.c];
          const zone = zones[p.r][p.c];
          if (zone === 'SUBSTRATE') {
            p.mesh.visible = false;
            continue;
          }
          p.mesh.visible = true;
          const baseY = zone === 'HBM4' ? 1.04 : zone === 'COMPUTE' ? 0.64 : 0.16;
          const rawH = Math.max(0.08, (tempC - 30.0) / 46.0);
          const targetH = Math.min(2.75, rawH);

          p.mesh.scale.y += (targetH - p.mesh.scale.y) * pillarAlpha;
          p.mesh.position.y = baseY + p.mesh.scale.y * 0.5;

          const [cr, cg, cb] = temperatureToRgb(tempC);
          p.material.color.setRGB(cr, cg, cb);
          p.material.emissive.setRGB(cr, cg, cb);
          const hotPulse =
            tempC > 105 ? 0.62 + 0.22 * Math.sin(simTime * 6.5 + p.r * 0.4) : 0.34;
          p.material.emissiveIntensity = hotPulse;
          p.material.opacity = zone === 'INTERPOSER' ? 0.22 : 0.44;
        }
      }

      // Emissive thermal feedback on Compute Chiplets
      for (const die of dieRefsRef.current) {
        let sum = 0;
        let cnt = 0;
        for (let r = die.r0; r <= die.r1; r++) {
          for (let c = die.c0; c <= die.c1; c++) {
            sum += grid[r][c];
            cnt += 1;
          }
        }
        const avgT = sum / Math.max(cnt, 1);
        const [dr, dg, db] = temperatureToRgb(avgT);
        die.mat.emissive.setRGB(dr, dg, db);
        die.mat.emissiveIntensity = avgT > 105 ? 0.72 + 0.2 * Math.sin(simTime * 5.0) : 0.34;
      }

      // Emissive thermal coupling on 8x HBM4 Stacks
      for (const hRef of hbmRefsRef.current) {
        const stack = hbmMap.get(hRef.id);
        if (!stack) continue;
        const [hr, hg, hb] = temperatureToRgb(stack.max_temp_c);
        hRef.capMat.color.setRGB(hr, hg, hb);
        hRef.capMat.emissive.setRGB(hr, hg, hb);
        hRef.bodyMat.emissive.setRGB(hr, hg, hb);
        if (stack.refresh_2x_triggered) {
          const pulse = 0.65 + 0.3 * Math.sin(simTime * 7.0);
          hRef.capMat.emissiveIntensity = pulse;
          hRef.bodyMat.emissiveIntensity = 0.35;
        } else {
          hRef.capMat.emissiveIntensity = 0.42;
          hRef.bodyMat.emissiveIntensity = 0.18;
        }
      }

      // Animate UCIe 2.0 copper bridge micro-trace signal pulses
      if (advanceAnim) {
        for (const p of tracePulsesRef.current) {
          p.phase = (p.phase + dt * p.speed + 1) % 1;
          p.mesh.position.x = p.startX + (p.endX - p.startX) * p.phase;
          p.mesh.position.z = p.startZ + (p.endZ - p.startZ) * p.phase;
        }
      }

      renderer.render(scene, camera);
    };

    const animate = (now: number) => {
      if (
        !shouldRunRenderLoop({
          hidden: isDocHidden,
          inViewport: isInViewport,
          userPaused: pausedRef.current,
          reducedMotion: prefersReducedMotion,
        })
      ) {
        frameId = null;
        lastFrameTs = null;
        return;
      }
      frameId = window.requestAnimationFrame(animate);
      const dt = lastFrameTs === null ? 0 : Math.min(clampFrameDelta(now, lastFrameTs, 0.05), 0.05);
      lastFrameTs = now;

      renderFrame(dt, true);

      const fpsText = recordFpsFrame(fpsWindow, now, 500);
      if (fpsText) {
        setFpsPillState(fpsText, 'live');
      }
    };

    const syncLoop = () => {
      const active = shouldRunRenderLoop({
        hidden: isDocHidden,
        inViewport: isInViewport,
        userPaused: pausedRef.current,
        reducedMotion: prefersReducedMotion,
      });
      if (active) {
        if (frameId === null) {
          lastFrameTs = null;
          fpsWindow.frames = 0;
          fpsWindow.windowStartMs = performance.now();
          setFpsPillState(
            `${fpsWindow.lastFps} FPS | ${fpsWindow.lastFrameMs.toFixed(1)} ms`,
            'live'
          );
          frameId = window.requestAnimationFrame(animate);
        }
      } else {
        if (frameId !== null) {
          window.cancelAnimationFrame(frameId);
          frameId = null;
        }
        lastFrameTs = null;
        setFpsPillState(
          prefersReducedMotion ? labelsRef.current.reduced : labelsRef.current.paused,
          'paused'
        );
        if (!isDocHidden && isInViewport) {
          renderFrame(0, false);
        }
      }
    };

    syncLoopRef.current = syncLoop;
    renderOnceRef.current = () => {
      if (frameId === null && !isDocHidden && isInViewport) {
        renderFrame(0, false);
      }
    };

    const onVisibilityChange = () => {
      isDocHidden = document.hidden;
      syncLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          isInViewport = entry.isIntersecting;
          syncLoop();
        },
        { threshold: 0.05 }
      );
      intersectionObserver.observe(container);
    }

    const onReducedMotionChange = (ev: MediaQueryListEvent) => {
      prefersReducedMotion = ev.matches;
      syncLoop();
    };
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange);

    renderFrame(0, false);
    syncLoop();

    return () => {
      syncLoopRef.current = null;
      renderOnceRef.current = null;
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      intersectionObserver?.disconnect();
      reducedMotionQuery?.removeEventListener('change', onReducedMotionChange);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);

      gridHelper.geometry.dispose();
      if (Array.isArray(gridHelper.material)) {
        gridHelper.material.forEach((m) => m.dispose());
      } else {
        gridHelper.material.dispose();
      }
      disposeGroup(baseGroup);
      disposeGroup(dynamicGroup);
      disposeGroup(pillarsGroup);
      renderer.dispose();
      container.replaceChildren();
    };
  }, []);

  // Rebuild compute die + UCIe bridge geometry when floorplan layout changes
  useEffect(() => {
    if (rebuildTopologyFnRef.current) {
      rebuildTopologyFnRef.current(topologyId);
      renderOnceRef.current?.();
    }
  }, [topologyId]);

  return (
    <div className="viewport-3d-shell">
      <div
        ref={hostRef}
        className="viewport-canvas-host"
        aria-label="Interactive 3D 2.5D CoWoS-L Silicon Package and Thermal Diffusion Viewer"
      />

      {!webglError && (
        <>
          <div className="viewport-hud-top">
            <div className="hud-pill-group">
              {(['monolithic_814', 'dual_410', 'quad_205'] as TopologyId[]).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  className={`hud-btn ${topologyId === tid ? 'active' : ''}`}
                  onClick={() => onSelectTopology(tid)}
                >
                  {TOPOLOGIES[tid].label}
                </button>
              ))}
            </div>

            <div className="hud-pill-group">
              {(['isometric', 'die_top', 'interposer_side'] as CameraPresetId[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`hud-btn ${cameraPreset === preset ? 'active-cyan' : ''}`}
                  onClick={() => applyCameraPreset(preset)}
                >
                  {preset === 'isometric'
                    ? t.hudIso
                    : preset === 'die_top'
                      ? t.hudTop
                      : t.hudSide}
                </button>
              ))}
              <button
                type="button"
                className={`hud-btn ${showThermalPillars ? 'active-cyan' : ''}`}
                onClick={() => setShowThermalPillars((v) => !v)}
              >
                {showThermalPillars ? t.hudPillarsOn : t.hudPillarsOff}
              </button>
              <button
                type="button"
                className={`hud-btn ${autoRotate ? 'active-cyan' : ''}`}
                onClick={() => setAutoRotate((v) => !v)}
              >
                {autoRotate ? t.hudOrbitAuto : t.hudOrbitManual}
              </button>
              {onTogglePause && (
                <button
                  type="button"
                  className={`hud-btn ${paused ? 'active' : ''}`}
                  onClick={onTogglePause}
                  aria-pressed={paused}
                  title="Space"
                >
                  {paused ? t.hudResume : t.hudPause}
                </button>
              )}
              <button
                type="button"
                className="hud-btn"
                onClick={() => {
                  applyCameraPreset('isometric');
                  setAutoRotate(true);
                  onResetCamera?.();
                }}
                title="R"
              >
                {t.hudResetCam}
              </button>
              <span
                ref={fpsPillRef}
                className="stage-fps-pill mono"
                data-testid="stage-fps-pill"
                data-state="live"
                aria-live="off"
              >
                60 FPS | 16.7 ms
              </span>
            </div>
          </div>

          <div className="viewport-hud-bottom">
            <div className="thermal-legend">
              <span>35C</span>
              <span className="thermal-bar" />
              <span>120C+</span>
              <span style={{ color: '#8292B2' }}>|</span>
              <span>{t.hudDragZoom}</span>
            </div>

            <div className="thermal-legend">
              <span className="text-euv">{t.hudComputeSilicon}</span>
              <span>/</span>
              <span className="text-copper">{t.hudUcieBridges}</span>
              <span>/</span>
              <span className="text-cyan">{t.hudHbmStacks}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

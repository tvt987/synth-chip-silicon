/**
 * Wave 21A Context-Authentic Cleanroom Robotics Activity Director for SYNTH-CHIP-SILICON.
 * Pure deterministic TypeScript choreography state machine & kinematics solver
 * driving 100% ISO-1 semiconductor fab robotics (ZERO cartoon human figures):
 *   1. Articulated 6-DOF Ceramic-White & Anodized-Gold EFEM Wafer-Handling Robot
 *   2. Motorized Dual-Axis Micro-Probe Metrology Gantry & Sapphire Thermal-IR Scanner
 *   3. 300mm FOUP Cassette Load-Port & Autonomous Yield Telemetry Kiosk
 *   4. 13.5nm High-NA EUV Actinic Beam, Cyan Metrology Grid & Green/Amber KGD Laser Binning
 */

export type CleanroomActivityPhaseId =
  | 'foup_load'
  | 'euv_expose'
  | 'metrology_qc'
  | 'yield_bin';

export interface CleanroomPhaseMeta {
  readonly id: CleanroomActivityPhaseId;
  readonly index: number;
  readonly code: string;
  readonly durationSec: number;
  readonly accentHex: string;
  readonly toneClass: 'amber' | 'violet' | 'cyan' | 'emerald';
  readonly labelEn: string;
  readonly labelVi: string;
  readonly statusEn: string;
  readonly statusVi: string;
}

export const CHIPLET_METROLOGY_TARGETS: readonly {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly binGrade: 'emerald' | 'amber';
}[] = [
  { id: 'DIE-NW', x: -2.65, z: -3.1, binGrade: 'emerald' },
  { id: 'DIE-NE', x: 2.65, z: -3.1, binGrade: 'emerald' },
  { id: 'DIE-SE', x: 2.65, z: 3.1, binGrade: 'amber' },
  { id: 'DIE-SW', x: -2.65, z: 3.1, binGrade: 'emerald' },
] as const;

export const GANTRY_PARKED_HEAD_X = 8.95;
export const GANTRY_MAX_REACH_X = -2.65;

export const CLEANROOM_ACTIVITY_PHASES: readonly CleanroomPhaseMeta[] = [
  {
    id: 'foup_load',
    index: 0,
    code: '01',
    durationSec: 7.5,
    accentHex: '#f59e0b',
    toneClass: 'amber',
    labelEn: 'FOUP Load',
    labelVi: 'N\u1ea1p \u0110\u0129a Wafer 300mm',
    statusEn: '6-DOF EFEM robot glides iridescent 300mm wafer onto vacuum chuck',
    statusVi: 'Tay m\u00e1y EFEM 6 b\u1eadc t\u1ef1 do n\u1ea1p \u0111\u0129a wafer 300mm l\u00ean b\u00e0n ch\u00e2n kh\u00f4ng',
  },
  {
    id: 'euv_expose',
    index: 1,
    code: '02',
    durationSec: 7.0,
    accentHex: '#a78bfa',
    toneClass: 'violet',
    labelEn: 'EUV 13.5nm',
    labelVi: 'Quang Kh\u1eafc EUV',
    statusEn: 'EFEM retracted; 13.5nm High-NA actinic beam sweeps precision reticle',
    statusVi: 'Tay m\u00e1y thu g\u1ecdn; ch\u00f9m tia EUV 13.5nm qu\u00e9t m\u1eb7t n\u1ea1 quang kh\u1eafc',
  },
  {
    id: 'metrology_qc',
    index: 2,
    code: '03',
    durationSec: 7.2,
    accentHex: '#38bdf8',
    toneClass: 'cyan',
    labelEn: 'Metrology QC',
    labelVi: '\u0110o Kim & Qu\u00e9t Sapphire',
    statusEn: 'Dual-axis micro-probes & sapphire IR scanner sweep DIE-NW..SE',
    statusVi: 'Gi\u00e0n kim \u0111o 2 tr\u1ee5c & \u0111\u1ea7u qu\u00e9t sapphire soi nhi\u1ec7t DIE-NW..SE',
  },
  {
    id: 'yield_bin',
    index: 3,
    code: '04',
    durationSec: 7.2,
    accentHex: '#34d399',
    toneClass: 'emerald',
    labelEn: 'Yield Bin',
    labelVi: 'Ph\u00e2n H\u1ea1ng Laser KGD',
    statusEn: 'Metrology laser fires emerald & amber KGD yield-bin markers',
    statusVi: 'Laser \u0111o ki\u1ec3m b\u1eafn d\u1ea5u ph\u00e2n h\u1ea1ng KGD xanh ng\u1ecdc & h\u1ed5 ph\u00e1ch',
  },
] as const;

export const MAX_DIRECTOR_DT_SEC = 0.05;

export interface CleanroomDirectorState {
  readonly phaseId: CleanroomActivityPhaseId;
  readonly phaseElapsedSec: number;
  readonly autoCycle: boolean;
  readonly cycleCount: number;
}

export interface CleanroomChoreographyPose {
  readonly phaseId: CleanroomActivityPhaseId;
  readonly phaseProgress: number;
  // Primary Non-Human Actor: Articulated 6-DOF EFEM Wafer-Handling Robot Arm
  readonly robotBaseYawRad: number;
  readonly robotZLiftY: number;
  readonly robotShoulderPitchRad: number;
  readonly robotElbowYawRad: number;
  readonly robotWristPitchRad: number;
  readonly robotWristYawRad: number;
  readonly robotEndEffectorGlow: number;
  readonly waferTransferAlpha: number;
  readonly foupDoorOpenAlpha: number;
  // 13.5nm EUV Lithography Beam & Reticle Sweep
  readonly euvBeamIntensity: number;
  readonly euvReticleScanX: number;
  readonly euvReticleScanZ: number;
  // Secondary Non-Human Actor: Motorized Dual-Axis Micro-Probe Metrology Gantry & Sapphire IR Scanner
  readonly gantryCarriageZ: number;
  readonly gantryHeadWorldX: number;
  readonly gantryBoomExtension: number;
  readonly probeNeedleDropAlpha: number;
  readonly sapphireHeadOscRad: number;
  readonly metrologyGridIntensity: number;
  readonly metrologyScanOffset: number;
  readonly activeChipletIndex: 0 | 1 | 2 | 3;
  // Yield Binning KGD Laser Marker & Emerald Confirmation Halo
  readonly yieldHaloIntensity: number;
  readonly yieldHaloLift: number;
  readonly yieldMarkerProgress: number;
  // Autonomous Telemetry Kiosk state
  readonly consoleAccentMode: 0 | 1 | 2 | 3;
  readonly consolePulseIntensity: number;
}

export function getCleanroomPhaseMeta(phaseId: CleanroomActivityPhaseId): CleanroomPhaseMeta {
  const found = CLEANROOM_ACTIVITY_PHASES.find((p) => p.id === phaseId);
  return found ?? CLEANROOM_ACTIVITY_PHASES[0];
}

export function getNextCleanroomPhaseId(phaseId: CleanroomActivityPhaseId): CleanroomActivityPhaseId {
  const current = getCleanroomPhaseMeta(phaseId);
  const nextIndex = (current.index + 1) % CLEANROOM_ACTIVITY_PHASES.length;
  return CLEANROOM_ACTIVITY_PHASES[nextIndex].id;
}

export function createCleanroomDirectorState(
  initialPhase: CleanroomActivityPhaseId = 'foup_load',
  autoCycle = true
): CleanroomDirectorState {
  return {
    phaseId: initialPhase,
    phaseElapsedSec: 0,
    autoCycle,
    cycleCount: 0,
  };
}

export function selectCleanroomPhase(
  state: CleanroomDirectorState,
  phaseId: CleanroomActivityPhaseId,
  pauseAutoCycle = true
): CleanroomDirectorState {
  return {
    phaseId,
    phaseElapsedSec: 0,
    autoCycle: pauseAutoCycle ? false : state.autoCycle,
    cycleCount: state.cycleCount,
  };
}

export function toggleCleanroomAutoCycle(state: CleanroomDirectorState): CleanroomDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

export function stepCleanroomDirector(
  state: CleanroomDirectorState,
  rawDtSec: number
): CleanroomDirectorState {
  const dt =
    !Number.isFinite(rawDtSec) || rawDtSec <= 0
      ? 0
      : Math.min(MAX_DIRECTOR_DT_SEC, rawDtSec);
  if (dt === 0) return state;

  const meta = getCleanroomPhaseMeta(state.phaseId);
  const nextElapsed = state.phaseElapsedSec + dt;

  if (state.autoCycle && nextElapsed >= meta.durationSec) {
    const nextPhase = getNextCleanroomPhaseId(state.phaseId);
    const wrappedCycle = nextPhase === 'foup_load' ? state.cycleCount + 1 : state.cycleCount;
    return {
      phaseId: nextPhase,
      phaseElapsedSec: nextElapsed - meta.durationSec,
      autoCycle: state.autoCycle,
      cycleCount: wrappedCycle,
    };
  }

  return {
    ...state,
    phaseElapsedSec: state.autoCycle ? nextElapsed : nextElapsed % meta.durationSec,
  };
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function computeBoomExtension(headWorldX: number): number {
  const span = GANTRY_PARKED_HEAD_X - GANTRY_MAX_REACH_X;
  return Math.max(0, Math.min(1, (GANTRY_PARKED_HEAD_X - headWorldX) / span));
}

function evaluateChipletSweep(phaseProgress: number): {
  readonly activeIndex: 0 | 1 | 2 | 3;
  readonly headX: number;
  readonly carriageZ: number;
  readonly dwellAlpha: number;
} {
  const scaled = Math.max(0, Math.min(3.9999, phaseProgress * 4.0));
  const q = Math.floor(scaled) as 0 | 1 | 2 | 3;
  const localP = scaled - q;
  const target = CHIPLET_METROLOGY_TARGETS[q];
  const prev = q === 0 ? CHIPLET_METROLOGY_TARGETS[1] : CHIPLET_METROLOGY_TARGETS[q - 1];

  const moveT = smoothstep01(localP / 0.26);
  const headX = q === 0 && localP < 0.26
    ? prev.x + (target.x - prev.x) * moveT
    : prev.x + (target.x - prev.x) * moveT;
  const carriageZ = prev.z + (target.z - prev.z) * moveT;

  let dwellAlpha = 0;
  if (localP >= 0.22 && localP <= 0.84) {
    if (localP < 0.34) {
      dwellAlpha = smoothstep01((localP - 0.22) / 0.12);
    } else if (localP > 0.74) {
      dwellAlpha = 1.0 - smoothstep01((localP - 0.74) / 0.10);
    } else {
      dwellAlpha = 1.0;
    }
  }

  return { activeIndex: q, headX, carriageZ, dwellAlpha };
}

/**
 * Evaluates all non-human cleanroom robotics & FX target transforms for the current phase.
 * Pure, deterministic, zero-Three.js allocation helper.
 */
export function evaluateCleanroomChoreography(
  state: CleanroomDirectorState,
  elapsedTotalSec: number
): CleanroomChoreographyPose {
  const meta = getCleanroomPhaseMeta(state.phaseId);
  const t = Number.isFinite(elapsedTotalSec) ? elapsedTotalSec : 0;
  const p = Math.max(0, Math.min(1, state.phaseElapsedSec / Math.max(0.1, meta.durationSec)));

  if (state.phaseId === 'foup_load') {
    // 6-DOF EFEM Wafer Robot extracts & smoothly positions 300mm wafer onto EUV chuck rim.
    // Starts already clear of FOUP slot (0.40) so T=0..2.2s showcases wafer visibly held aloft.
    const glideCurve =
      p < 0.62
        ? 0.40 + 0.56 * smoothstep01(p / 0.62)
        : 0.96 - 0.12 * smoothstep01((p - 0.62) / 0.38);

    const robotBaseYawRad = 0.62 - glideCurve * 1.04;
    const robotShoulderPitchRad = 0.14 - glideCurve * 0.20;
    const robotElbowYawRad = -0.14 - (1.0 - glideCurve) * 0.36;
    const robotZLiftY = 0.24 + 0.54 * Math.sin(glideCurve * Math.PI * 0.85);
    const robotWristPitchRad = -robotShoulderPitchRad;
    const robotWristYawRad = -robotElbowYawRad * 0.68;

    return {
      phaseId: state.phaseId,
      phaseProgress: p,
      robotBaseYawRad,
      robotZLiftY,
      robotShoulderPitchRad,
      robotElbowYawRad,
      robotWristPitchRad,
      robotWristYawRad,
      robotEndEffectorGlow: 0.92 + 0.08 * Math.sin(t * 5.0),
      waferTransferAlpha: glideCurve,
      foupDoorOpenAlpha: 0.88 + 0.12 * smoothstep01(p * 2.5),
      euvBeamIntensity: 0.0,
      euvReticleScanX: 0.0,
      euvReticleScanZ: 0.0,
      // Metrology Gantry cleanly parked in East standby well outside wafer chuck
      gantryCarriageZ: 2.25 + 0.22 * Math.sin(t * 0.9),
      gantryHeadWorldX: GANTRY_PARKED_HEAD_X,
      gantryBoomExtension: 0.0,
      probeNeedleDropAlpha: 0.0,
      sapphireHeadOscRad: 0.06 * Math.sin(t * 1.6),
      metrologyGridIntensity: 0.0,
      metrologyScanOffset: 0.0,
      activeChipletIndex: 0,
      yieldHaloIntensity: 0.0,
      yieldHaloLift: 0.0,
      yieldMarkerProgress: 0.0,
      consoleAccentMode: 0,
      consolePulseIntensity: 0.64 + 0.16 * Math.sin(t * 3.0),
    };
  }

  if (state.phaseId === 'euv_expose') {
    // EFEM Robot & Metrology Gantry cleanly retracted into safe standby; 13.5nm EUV beam fires!
    return {
      phaseId: state.phaseId,
      phaseProgress: p,
      robotBaseYawRad: 1.28,
      robotZLiftY: 0.10,
      robotShoulderPitchRad: 0.22,
      robotElbowYawRad: -1.48,
      robotWristPitchRad: -0.22,
      robotWristYawRad: 0.96,
      robotEndEffectorGlow: 0.26,
      waferTransferAlpha: 0.0,
      foupDoorOpenAlpha: 0.18,
      euvBeamIntensity: 0.88 + 0.12 * Math.sin(t * 6.8),
      euvReticleScanX: Math.sin(t * 1.85) * 3.6,
      euvReticleScanZ: Math.cos(t * 1.15) * 3.2,
      gantryCarriageZ: 3.05,
      gantryHeadWorldX: GANTRY_PARKED_HEAD_X,
      gantryBoomExtension: 0.0,
      probeNeedleDropAlpha: 0.0,
      sapphireHeadOscRad: 0.0,
      metrologyGridIntensity: 0.0,
      metrologyScanOffset: 0.0,
      activeChipletIndex: 0,
      yieldHaloIntensity: 0.0,
      yieldHaloLift: 0.0,
      yieldMarkerProgress: 0.0,
      consoleAccentMode: 1,
      consolePulseIntensity: 0.88 + 0.12 * Math.sin(t * 5.6),
    };
  }

  if (state.phaseId === 'metrology_qc') {
    // Motorized Dual-Axis Micro-Probe Gantry & Sapphire Thermal-IR Scanner sweep all 4 chiplets!
    const sweep = evaluateChipletSweep(p);
    const boomExt = computeBoomExtension(sweep.headX);

    return {
      phaseId: state.phaseId,
      phaseProgress: p,
      robotBaseYawRad: 1.24,
      robotZLiftY: 0.14,
      robotShoulderPitchRad: 0.20,
      robotElbowYawRad: -1.44,
      robotWristPitchRad: -0.20,
      robotWristYawRad: 0.92,
      robotEndEffectorGlow: 0.34,
      waferTransferAlpha: 0.0,
      foupDoorOpenAlpha: 0.15,
      euvBeamIntensity: 0.0,
      euvReticleScanX: 0.0,
      euvReticleScanZ: 0.0,
      gantryCarriageZ: sweep.carriageZ,
      gantryHeadWorldX: sweep.headX,
      gantryBoomExtension: boomExt,
      probeNeedleDropAlpha: 0.22 + 0.78 * sweep.dwellAlpha,
      sapphireHeadOscRad: 0.28 * Math.sin(t * 6.4),
      metrologyGridIntensity: 0.88 + 0.12 * Math.sin(t * 5.2),
      metrologyScanOffset: sweep.headX + 0.85 * Math.sin(t * 3.4),
      activeChipletIndex: sweep.activeIndex,
      yieldHaloIntensity: 0.0,
      yieldHaloLift: 0.0,
      yieldMarkerProgress: 0.0,
      consoleAccentMode: 2,
      consolePulseIntensity: 0.84 + 0.16 * Math.sin(t * 4.4),
    };
  }

  // Phase 4: yield_bin -- Metrology laser sweeps DIE-NW..SE firing emerald & amber KGD markers!
  const sweep = evaluateChipletSweep(p);
  const boomExt = computeBoomExtension(sweep.headX);
  const markerProgress = Math.max(0.28, Math.min(1.0, 0.24 + p * 0.92));

  return {
    phaseId: state.phaseId,
    phaseProgress: p,
    robotBaseYawRad: 0.74 + 0.10 * Math.sin(t * 1.2),
    robotZLiftY: 0.28,
    robotShoulderPitchRad: 0.12,
    robotElbowYawRad: -0.58,
    robotWristPitchRad: -0.12,
    robotWristYawRad: 0.38,
    robotEndEffectorGlow: 0.58,
    waferTransferAlpha: 0.20,
    foupDoorOpenAlpha: 0.68,
    euvBeamIntensity: 0.0,
    euvReticleScanX: 0.0,
    euvReticleScanZ: 0.0,
    gantryCarriageZ: sweep.carriageZ,
    gantryHeadWorldX: sweep.headX,
    gantryBoomExtension: boomExt,
    probeNeedleDropAlpha: 0.0,
    sapphireHeadOscRad: 0.16 * Math.cos(t * 5.2),
    metrologyGridIntensity: 0.0,
    metrologyScanOffset: sweep.headX,
    activeChipletIndex: sweep.activeIndex,
    yieldHaloIntensity: 0.88 + 0.12 * Math.sin(t * 4.2),
    yieldHaloLift: (t * 0.42) % 1.0,
    yieldMarkerProgress: markerProgress,
    consoleAccentMode: 3,
    consolePulseIntensity: 0.90 + 0.10 * Math.sin(t * 4.0),
  };
}

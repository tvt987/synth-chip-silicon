/**
 * Wave 18 Living World Activity Director for SYNTH-CHIP-SILICON.
 * Pure deterministic TypeScript choreography state machine & kinematics solver
 * driving the ISO-1 Cleanroom Engineer, FOUP Wafer-Handling Robot, 13.5nm EUV
 * Exposure Beam, Metrology QC Laser Grid, and Emerald Yield Binning Halo.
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
    statusEn: 'Wafer robot glides iridescent 300mm silicon wafer onto EUV chuck',
    statusVi: 'Tay m\u00e1y n\u1ea1p \u0111\u0129a wafer 300mm \u0111a s\u1eafc l\u00ean b\u00e0n ch\u00e2n kh\u00f4ng EUV',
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
    statusEn: '13.5nm High-NA actinic beam sweeps precision reticle across die grid',
    statusVi: 'Ch\u00f9m tia EUV 13.5nm qu\u00e9t m\u1eb7t n\u1ea1 quang kh\u1eafc tr\u00ean l\u01b0\u1edbi chiplet',
  },
  {
    id: 'metrology_qc',
    index: 2,
    code: '03',
    durationSec: 7.0,
    accentHex: '#38bdf8',
    toneClass: 'cyan',
    labelEn: 'Metrology QC',
    labelVi: 'Soi Khuy\u1ebft T\u1eadt Die',
    statusEn: 'Cyan defect-inspection laser grid scans die columns with tablet zoom',
    statusVi: 'L\u01b0\u1edbi laser xanh qu\u00e9t soi khuy\u1ebft t\u1eadt t\u1eebng c\u1ed9t die tr\u00ean m\u00e1y b\u1ea3ng',
  },
  {
    id: 'yield_bin',
    index: 3,
    code: '04',
    durationSec: 7.0,
    accentHex: '#34d399',
    toneClass: 'emerald',
    labelEn: 'Yield Bin',
    labelVi: 'Ch\u1ed1t T\u1ef7 L\u1ec7 Yield',
    statusEn: 'Emerald KGD yield confirmation halo crowns wafer for tape-out pass',
    statusVi: 'V\u00f2ng xanh ng\u1ecdc x\u00e1c nh\u1eadn t\u1ef7 l\u1ec7 KGD \u0111\u1ea1t chu\u1ea9n k\u00fd duy\u1ec7t tape-out',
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
  // Articulated 300mm FOUP Wafer-Handling Robot Arm kinematics
  readonly robotBaseYawRad: number;
  readonly robotShoulderPitchRad: number;
  readonly robotElbowPitchRad: number;
  readonly robotWristLiftY: number;
  readonly robotEndEffectorGlow: number;
  readonly waferTransferAlpha: number;
  readonly foupDoorOpenAlpha: number;
  // 13.5nm EUV Lithography Beam & Reticle Sweep
  readonly euvBeamIntensity: number;
  readonly euvReticleScanX: number;
  readonly euvReticleScanZ: number;
  // Metrology QC Cyan Laser Inspection Grid
  readonly metrologyGridIntensity: number;
  readonly metrologyScanOffset: number;
  // Yield Binning Emerald Confirmation Halo
  readonly yieldHaloIntensity: number;
  readonly yieldHaloLift: number;
  // Cleanroom Process Engineer expressive posture & gesture kinematics
  readonly engineerHeadYawRad: number;
  readonly engineerHeadPitchRad: number;
  readonly engineerBodySwayRad: number;
  readonly engineerBreathScale: number;
  readonly engineerLeftArmRaiseRad: number;
  readonly engineerRightArmRaiseRad: number;
  readonly engineerTabletTiltRad: number;
  // Console hologram state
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

/**
 * Evaluates all actor & FX target transforms for the current cleanroom phase.
 * Pure, deterministic, zero-Three.js allocation helper.
 */
export function evaluateCleanroomChoreography(
  state: CleanroomDirectorState,
  elapsedTotalSec: number
): CleanroomChoreographyPose {
  const meta = getCleanroomPhaseMeta(state.phaseId);
  const t = Number.isFinite(elapsedTotalSec) ? elapsedTotalSec : 0;
  const p = Math.max(0, Math.min(1, state.phaseElapsedSec / Math.max(0.1, meta.durationSec)));

  // Calm natural human breathing & subtle cleanroom stance weight shift
  const breathScale = 1.0 + 0.015 * Math.sin(t * 2.15);
  const bodySwayRad = 0.028 * Math.sin(t * 0.95);

  if (state.phaseId === 'foup_load') {
    // Smooth FOUP wafer extraction -> glide over EUV chuck staging rim!
    // Starts already clear of FOUP slot (0.36) so T=0..2.2s showcases wafer visibly held & gliding.
    const glideCurve =
      p < 0.62
        ? 0.36 + 0.60 * smoothstep01(p / 0.62)
        : 0.96 - 0.14 * smoothstep01((p - 0.62) / 0.38);

    const robotBaseYawRad = -0.78 + glideCurve * 1.18;
    const robotShoulderPitchRad = 0.18 - glideCurve * 0.24;
    const robotElbowPitchRad = -0.34 + glideCurve * 0.30;
    const robotWristLiftY = 0.22 + 0.58 * Math.sin(glideCurve * Math.PI * 0.85);

    return {
      phaseId: state.phaseId,
      phaseProgress: p,
      robotBaseYawRad,
      robotShoulderPitchRad,
      robotElbowPitchRad,
      robotWristLiftY,
      robotEndEffectorGlow: 0.92 + 0.08 * Math.sin(t * 5.0),
      waferTransferAlpha: glideCurve,
      foupDoorOpenAlpha: 0.88 + 0.12 * smoothstep01(p * 2.5),
      euvBeamIntensity: 0.0,
      euvReticleScanX: 0.0,
      euvReticleScanZ: 0.0,
      metrologyGridIntensity: 0.0,
      metrologyScanOffset: 0.0,
      yieldHaloIntensity: 0.0,
      yieldHaloLift: 0.0,
      engineerHeadYawRad: -0.22 + 0.18 * Math.sin(t * 1.15),
      engineerHeadPitchRad: 0.02 + 0.04 * Math.sin(t * 1.6),
      engineerBodySwayRad: bodySwayRad,
      engineerBreathScale: breathScale,
      engineerLeftArmRaiseRad: 0.48 + 0.04 * Math.sin(t * 1.8),
      engineerRightArmRaiseRad: 0.44 + 0.06 * Math.sin(t * 2.4),
      engineerTabletTiltRad: 0.12 + 0.05 * Math.sin(t * 1.5),
      consoleAccentMode: 0,
      consolePulseIntensity: 0.62 + 0.16 * Math.sin(t * 3.0),
    };
  }

  if (state.phaseId === 'euv_expose') {
    // Wafer robot cleanly retracted into FOUP safe standby; 13.5nm EUV actinic beam fires!
    return {
      phaseId: state.phaseId,
      phaseProgress: p,
      robotBaseYawRad: -0.96,
      robotShoulderPitchRad: 0.28,
      robotElbowPitchRad: -0.58,
      robotWristLiftY: 0.12,
      robotEndEffectorGlow: 0.28,
      waferTransferAlpha: 0.0,
      foupDoorOpenAlpha: 0.25,
      euvBeamIntensity: 0.88 + 0.12 * Math.sin(t * 6.8),
      euvReticleScanX: Math.sin(t * 1.85) * 3.6,
      euvReticleScanZ: Math.cos(t * 1.15) * 3.2,
      metrologyGridIntensity: 0.0,
      metrologyScanOffset: 0.0,
      yieldHaloIntensity: 0.0,
      yieldHaloLift: 0.0,
      engineerHeadYawRad: -0.28 + 0.08 * Math.sin(t * 1.4),
      engineerHeadPitchRad: 0.07 + 0.03 * Math.sin(t * 2.2),
      engineerBodySwayRad: bodySwayRad * 0.85,
      engineerBreathScale: breathScale,
      engineerLeftArmRaiseRad: 0.54 + 0.03 * Math.sin(t * 2.0),
      engineerRightArmRaiseRad: 0.62 + 0.10 * Math.sin(t * 3.6),
      engineerTabletTiltRad: 0.18 + 0.04 * Math.cos(t * 2.0),
      consoleAccentMode: 1,
      consolePulseIntensity: 0.88 + 0.12 * Math.sin(t * 5.6),
    };
  }

  if (state.phaseId === 'metrology_qc') {
    // Cyan defect-inspection laser grid sweeps die columns while engineer zooms tablet!
    return {
      phaseId: state.phaseId,
      phaseProgress: p,
      robotBaseYawRad: -0.92,
      robotShoulderPitchRad: 0.26,
      robotElbowPitchRad: -0.54,
      robotWristLiftY: 0.14,
      robotEndEffectorGlow: 0.34,
      waferTransferAlpha: 0.0,
      foupDoorOpenAlpha: 0.2,
      euvBeamIntensity: 0.0,
      euvReticleScanX: 0.0,
      euvReticleScanZ: 0.0,
      metrologyGridIntensity: 0.88 + 0.12 * Math.sin(t * 5.2),
      metrologyScanOffset: Math.sin(t * 1.6) * 4.8,
      yieldHaloIntensity: 0.0,
      yieldHaloLift: 0.0,
      engineerHeadYawRad: -0.14 + 0.14 * Math.sin(t * 1.5),
      engineerHeadPitchRad: -0.09 + 0.04 * Math.sin(t * 2.0),
      engineerBodySwayRad: bodySwayRad,
      engineerBreathScale: breathScale,
      engineerLeftArmRaiseRad: 0.72 + 0.05 * Math.sin(t * 1.9),
      engineerRightArmRaiseRad: 0.68 + 0.06 * Math.cos(t * 2.6),
      engineerTabletTiltRad: 0.30 + 0.05 * Math.sin(t * 2.1),
      consoleAccentMode: 2,
      consolePulseIntensity: 0.82 + 0.16 * Math.sin(t * 4.4),
    };
  }

  // Phase 4: yield_bin -- Emerald high-yield confirmation halo crowns wafer & console!
  return {
    phaseId: state.phaseId,
    phaseProgress: p,
    robotBaseYawRad: -0.62 + 0.14 * Math.sin(t * 1.2),
    robotShoulderPitchRad: 0.16,
    robotElbowPitchRad: -0.32,
    robotWristLiftY: 0.24,
    robotEndEffectorGlow: 0.55,
    waferTransferAlpha: 0.22,
    foupDoorOpenAlpha: 0.65,
    euvBeamIntensity: 0.0,
    euvReticleScanX: 0.0,
    euvReticleScanZ: 0.0,
    metrologyGridIntensity: 0.0,
    metrologyScanOffset: 0.0,
    yieldHaloIntensity: 0.88 + 0.12 * Math.sin(t * 4.2),
    yieldHaloLift: (t * 0.42) % 1.0,
    engineerHeadYawRad: 0.08 + 0.10 * Math.sin(t * 1.4),
    engineerHeadPitchRad: 0.06 + 0.05 * Math.sin(t * 2.8),
    engineerBodySwayRad: bodySwayRad * 1.15,
    engineerBreathScale: breathScale,
    engineerLeftArmRaiseRad: 0.56 + 0.04 * Math.sin(t * 2.2),
    engineerRightArmRaiseRad: 0.88 + 0.12 * Math.sin(t * 3.4),
    engineerTabletTiltRad: 0.16 + 0.04 * Math.sin(t * 2.2),
    consoleAccentMode: 3,
    consolePulseIntensity: 0.90 + 0.10 * Math.sin(t * 4.0),
  };
}

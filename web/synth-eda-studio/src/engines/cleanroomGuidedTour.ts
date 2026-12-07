/**
 * Wave 21A 4-Stop Guided Cinematic Camera Tour for SYNTH-CHIP-SILICON.
 * Pure deterministic TypeScript camera trajectory & easing state machine
 * (zero Three.js imports, zero rAF allocations) gliding smoothly across:
 *   01. 2nm Silicon Die & EUV Lithography Beam
 *   02. EFEM Wafer Robot & Metrology Probe
 *   03. HBM4 Interposer & KGD Laser Binning
 *   04. Full ISO-1 Automated Fab Stage
 */

import type { CleanroomActivityPhaseId } from './cleanroomActivityDirector';

export type GuidedTourStopId =
  | 'euv_die'
  | 'efem_metrology'
  | 'hbm_interposer'
  | 'full_fab';

export interface GuidedTourOrbitTarget {
  readonly theta: number;
  readonly phi: number;
  readonly radius: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
}

export interface GuidedTourStop {
  readonly id: GuidedTourStopId;
  readonly index: number;
  readonly code: string;
  readonly dwellSec: number;
  readonly transitionSec: number;
  readonly driftThetaRad: number;
  readonly syncedPhase: CleanroomActivityPhaseId;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly shortEn: string;
  readonly shortVi: string;
  readonly captionEn: string;
  readonly captionVi: string;
  readonly pose: GuidedTourOrbitTarget;
}

export const MAX_TOUR_DT_SEC = 0.05;

export const GUIDED_TOUR_STOPS: readonly GuidedTourStop[] = [
  {
    id: 'euv_die',
    index: 0,
    code: '01',
    dwellSec: 5.6,
    transitionSec: 1.05,
    driftThetaRad: 0.11,
    syncedPhase: 'euv_expose',
    labelEn: '2nm Silicon Die & EUV Lithography Beam',
    labelVi: 'Die Silicon 2nm & Tia Quang Kh\u1eafc EUV',
    shortEn: '2nm Die & EUV',
    shortVi: 'Die 2nm & EUV',
    captionEn: 'Tour 1/4: 2nm Die & 13.5nm EUV Beam',
    captionVi: '1/4: Die 2nm & Tia Quang Kh\u1eafc EUV',
    pose: {
      theta: 0.24,
      phi: 1.04,
      radius: 19.2,
      targetX: 0.0,
      targetY: 1.85,
      targetZ: 0.0,
    },
  },
  {
    id: 'efem_metrology',
    index: 1,
    code: '02',
    dwellSec: 5.6,
    transitionSec: 1.2,
    driftThetaRad: 0.09,
    syncedPhase: 'metrology_qc',
    labelEn: 'EFEM Wafer Robot & Metrology Probe',
    labelVi: 'Robot Wafer EFEM & Gi\u00e0n Kim \u0110o Metrology',
    shortEn: 'EFEM & Probe',
    shortVi: 'EFEM & Kim \u0110o',
    captionEn: 'Tour 2/4: EFEM Wafer Robot & Metrology Probe',
    captionVi: '2/4: Robot EFEM & Gi\u00e0n Kim \u0110o 2 Tr\u1ee5c',
    pose: {
      theta: 0.44,
      phi: 1.06,
      radius: 24.4,
      targetX: 1.8,
      targetY: 1.65,
      targetZ: 0.2,
    },
  },
  {
    id: 'hbm_interposer',
    index: 2,
    code: '03',
    dwellSec: 5.6,
    transitionSec: 1.2,
    driftThetaRad: 0.10,
    syncedPhase: 'yield_bin',
    labelEn: 'HBM4 Interposer & KGD Laser Binning',
    labelVi: 'Interposer HBM4 & Laser Ph\u00e2n H\u1ea1ng KGD',
    shortEn: 'HBM4 & KGD',
    shortVi: 'HBM4 & KGD',
    captionEn: 'Tour 3/4: HBM4 Interposer & KGD Yield Laser',
    captionVi: '3/4: Interposer HBM4 & Laser Ph\u00e2n H\u1ea1ng KGD',
    pose: {
      theta: -0.38,
      phi: 1.18,
      radius: 15.2,
      targetX: -1.0,
      targetY: 0.55,
      targetZ: 2.6,
    },
  },
  {
    id: 'full_fab',
    index: 3,
    code: '04',
    dwellSec: 6.0,
    transitionSec: 1.25,
    driftThetaRad: 0.08,
    syncedPhase: 'foup_load',
    labelEn: 'Full ISO-1 Automated Fab Stage',
    labelVi: 'To\u00e0n C\u1ea3nh Bu\u1ed3ng S\u1ea1ch T\u1ef1 \u0110\u1ed9ng ISO-1',
    shortEn: 'ISO-1 Fab',
    shortVi: 'Bu\u1ed3ng S\u1ea1ch ISO-1',
    captionEn: 'Tour 4/4: Full ISO-1 Automated Fab',
    captionVi: '4/4: To\u00e0n C\u1ea3nh Bu\u1ed3ng S\u1ea1ch T\u1ef1 \u0110\u1ed9ng ISO-1',
    pose: {
      theta: 0.28,
      phi: 0.97,
      radius: 35.6,
      targetX: 0.0,
      targetY: 1.0,
      targetZ: 0.0,
    },
  },
] as const;

export interface GuidedTourState {
  readonly active: boolean;
  readonly stopIndex: number;
  readonly fromStopIndex: number;
  readonly stopElapsedSec: number;
  readonly loopCount: number;
}

export interface GuidedTourCameraSample {
  readonly stop: GuidedTourStop;
  readonly theta: number;
  readonly phi: number;
  readonly radius: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
  readonly stopProgress: number;
  readonly isTransitioning: boolean;
}

export function quinticSmoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((((b - a) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}

export function getGuidedTourStop(index: number): GuidedTourStop {
  const len = GUIDED_TOUR_STOPS.length;
  const safeIdx = ((Math.trunc(index) % len) + len) % len;
  return GUIDED_TOUR_STOPS[safeIdx];
}

export function createGuidedTourState(): GuidedTourState {
  return {
    active: false,
    stopIndex: 0,
    fromStopIndex: GUIDED_TOUR_STOPS.length - 1,
    stopElapsedSec: 0,
    loopCount: 0,
  };
}

export function startGuidedTour(fromIndex = 0): GuidedTourState {
  const safe = ((Math.trunc(fromIndex) % GUIDED_TOUR_STOPS.length) + GUIDED_TOUR_STOPS.length) %
    GUIDED_TOUR_STOPS.length;
  const prev = (safe - 1 + GUIDED_TOUR_STOPS.length) % GUIDED_TOUR_STOPS.length;
  return {
    active: true,
    stopIndex: safe,
    fromStopIndex: prev,
    stopElapsedSec: 0,
    loopCount: 0,
  };
}

export function stopGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function toggleGuidedTour(state: GuidedTourState): GuidedTourState {
  return state.active ? stopGuidedTour(state) : startGuidedTour(0);
}

export function selectGuidedTourStop(state: GuidedTourState, targetIndex: number): GuidedTourState {
  const safe =
    ((Math.trunc(targetIndex) % GUIDED_TOUR_STOPS.length) + GUIDED_TOUR_STOPS.length) %
    GUIDED_TOUR_STOPS.length;
  return {
    active: true,
    stopIndex: safe,
    fromStopIndex: state.stopIndex,
    stopElapsedSec: 0,
    loopCount: state.loopCount,
  };
}

export function stepGuidedTour(state: GuidedTourState, rawDtSec: number): GuidedTourState {
  if (!state.active) return state;
  const dt =
    !Number.isFinite(rawDtSec) || rawDtSec <= 0 ? 0 : Math.min(MAX_TOUR_DT_SEC, rawDtSec);
  if (dt === 0) return state;

  const current = getGuidedTourStop(state.stopIndex);
  const nextElapsed = state.stopElapsedSec + dt;
  if (nextElapsed >= current.dwellSec) {
    const nextIdx = (state.stopIndex + 1) % GUIDED_TOUR_STOPS.length;
    return {
      active: true,
      stopIndex: nextIdx,
      fromStopIndex: state.stopIndex,
      stopElapsedSec: nextElapsed - current.dwellSec,
      loopCount: nextIdx === 0 ? state.loopCount + 1 : state.loopCount,
    };
  }

  return {
    ...state,
    stopElapsedSec: nextElapsed,
  };
}

export function evaluateGuidedTourCamera(state: GuidedTourState): GuidedTourCameraSample {
  const fromStop = getGuidedTourStop(state.fromStopIndex);
  const toStop = getGuidedTourStop(state.stopIndex);
  const stopProgress = Math.max(0, Math.min(1, state.stopElapsedSec / Math.max(0.1, toStop.dwellSec)));
  const transT = Math.max(0, Math.min(1, state.stopElapsedSec / Math.max(0.1, toStop.transitionSec)));
  const ease = quinticSmoothstep(transT);

  const dwellDuration = Math.max(0.1, toStop.dwellSec - toStop.transitionSec);
  const dwellFrac = Math.max(0, Math.min(1, (state.stopElapsedSec - toStop.transitionSec) / dwellDuration));
  const subtleDrift = Math.sin(dwellFrac * Math.PI) * toStop.driftThetaRad;

  const fromPose = fromStop.pose;
  const toPose = toStop.pose;

  return {
    stop: toStop,
    theta: lerpAngle(fromPose.theta, toPose.theta, ease) + subtleDrift,
    phi: fromPose.phi + (toPose.phi - fromPose.phi) * ease,
    radius: fromPose.radius + (toPose.radius - fromPose.radius) * ease,
    targetX: fromPose.targetX + (toPose.targetX - fromPose.targetX) * ease,
    targetY: fromPose.targetY + (toPose.targetY - fromPose.targetY) * ease,
    targetZ: fromPose.targetZ + (toPose.targetZ - fromPose.targetZ) * ease,
    stopProgress,
    isTransitioning: transT < 1.0,
  };
}

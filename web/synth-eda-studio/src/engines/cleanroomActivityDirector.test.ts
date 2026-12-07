import { describe, expect, it } from 'vitest';
import livingActorsRaw from '../graphics/livingCleanroomActors.ts?raw';
import directorRaw from './cleanroomActivityDirector.ts?raw';
import {
  CHIPLET_METROLOGY_TARGETS,
  CLEANROOM_ACTIVITY_PHASES,
  GANTRY_PARKED_HEAD_X,
  MAX_DIRECTOR_DT_SEC,
  createCleanroomDirectorState,
  evaluateCleanroomChoreography,
  getCleanroomPhaseMeta,
  getNextCleanroomPhaseId,
  selectCleanroomPhase,
  stepCleanroomDirector,
  toggleCleanroomAutoCycle,
  type CleanroomActivityPhaseId,
} from './cleanroomActivityDirector';
import { TRANSLATIONS } from '../i18n/translations';

describe('Wave 21A Context-Authentic Cleanroom Robotics Activity Director', () => {
  it('defines all 4 ordered ISO-1 cleanroom choreography phases with bilingual EN/VI labels', () => {
    expect(CLEANROOM_ACTIVITY_PHASES).toHaveLength(4);
    expect(CLEANROOM_ACTIVITY_PHASES.map((p) => p.id)).toEqual([
      'foup_load',
      'euv_expose',
      'metrology_qc',
      'yield_bin',
    ]);
    for (const phase of CLEANROOM_ACTIVITY_PHASES) {
      expect(phase.durationSec).toBeGreaterThanOrEqual(6.0);
      expect(phase.labelEn.length).toBeGreaterThan(2);
      expect(phase.labelVi.length).toBeGreaterThan(2);
      expect(phase.statusEn.length).toBeGreaterThan(10);
      expect(phase.statusVi.length).toBeGreaterThan(10);
    }
    expect(TRANSLATIONS.en.livingPhaseFoup).toBe('FOUP Load');
    expect(TRANSLATIONS.en.livingPhaseEuv).toBe('EUV 13.5nm');
    expect(TRANSLATIONS.en.livingPhaseQc).toBe('Metrology QC');
    expect(TRANSLATIONS.en.livingPhaseYield).toBe('Yield Bin');
    expect(TRANSLATIONS.vi.livingPhaseEuv.length).toBeGreaterThan(5);
  });

  it('cycles deterministically through all 4 phases and increments cycleCount on full loop', () => {
    let state = createCleanroomDirectorState('foup_load', true);
    expect(state.phaseId).toBe('foup_load');
    expect(state.autoCycle).toBe(true);
    expect(state.cycleCount).toBe(0);

    const visited: CleanroomActivityPhaseId[] = [state.phaseId];
    // Step with 0.05s increments across ~31 seconds (> sum of all 4 phase durations = 28.9s)
    for (let i = 0; i < 620; i++) {
      const prev = state.phaseId;
      state = stepCleanroomDirector(state, 0.05);
      if (state.phaseId !== prev) {
        visited.push(state.phaseId);
      }
    }

    expect(visited.slice(0, 5)).toEqual([
      'foup_load',
      'euv_expose',
      'metrology_qc',
      'yield_bin',
      'foup_load',
    ]);
    expect(state.cycleCount).toBeGreaterThanOrEqual(1);
  });

  it('clamps large, negative, and NaN delta times strictly to [0, MAX_DIRECTOR_DT_SEC]', () => {
    const base = createCleanroomDirectorState('foup_load', true);
    expect(stepCleanroomDirector(base, -1.0)).toEqual(base);
    expect(stepCleanroomDirector(base, 0)).toEqual(base);
    expect(stepCleanroomDirector(base, Number.NaN)).toEqual(base);

    const huge = stepCleanroomDirector(base, 9.5);
    expect(huge.phaseElapsedSec).toBeCloseTo(MAX_DIRECTOR_DT_SEC, 6);
    expect(huge.phaseId).toBe('foup_load');
  });

  it('supports manual phase selection (pausing auto-cycle) and manual Auto-Cycle toggle', () => {
    let state = createCleanroomDirectorState('foup_load', true);
    state = selectCleanroomPhase(state, 'euv_expose', true);
    expect(state.phaseId).toBe('euv_expose');
    expect(state.phaseElapsedSec).toBe(0);
    expect(state.autoCycle).toBe(false);

    // Stepping 20 seconds while autoCycle is false keeps phase locked on euv_expose
    for (let i = 0; i < 400; i++) {
      state = stepCleanroomDirector(state, 0.05);
    }
    expect(state.phaseId).toBe('euv_expose');

    // Re-enable autoCycle cleanly
    state = toggleCleanroomAutoCycle(state);
    expect(state.autoCycle).toBe(true);
    expect(getNextCleanroomPhaseId('yield_bin')).toBe('foup_load');
    expect(getCleanroomPhaseMeta('metrology_qc').toneClass).toBe('cyan');
  });

  it('drives 6-DOF EFEM robot and Dual-Axis Micro-Probe Metrology Gantry with bounded zero-NaN kinematics', () => {
    const foupPose = evaluateCleanroomChoreography(
      { phaseId: 'foup_load', phaseElapsedSec: 2.2, autoCycle: true, cycleCount: 0 },
      2.2
    );
    expect(foupPose.waferTransferAlpha).toBeGreaterThan(0.5);
    expect(foupPose.foupDoorOpenAlpha).toBeGreaterThan(0.85);
    expect(foupPose.gantryHeadWorldX).toBe(GANTRY_PARKED_HEAD_X);
    expect(foupPose.gantryBoomExtension).toBe(0);
    expect(foupPose.probeNeedleDropAlpha).toBe(0);
    expect(foupPose.euvBeamIntensity).toBe(0);
    expect(foupPose.metrologyGridIntensity).toBe(0);
    expect(foupPose.yieldHaloIntensity).toBe(0);
    expect(foupPose.consoleAccentMode).toBe(0);

    const euvPose = evaluateCleanroomChoreography(
      { phaseId: 'euv_expose', phaseElapsedSec: 1.5, autoCycle: false, cycleCount: 0 },
      5.5
    );
    expect(euvPose.euvBeamIntensity).toBeGreaterThan(0.7);
    expect(euvPose.waferTransferAlpha).toBe(0);
    expect(euvPose.gantryBoomExtension).toBe(0);
    expect(euvPose.probeNeedleDropAlpha).toBe(0);
    expect(euvPose.metrologyGridIntensity).toBe(0);
    expect(euvPose.consoleAccentMode).toBe(1);

    // Metrology QC sweeps over all 4 chiplets DIE-NW..SE with micro-probe needle drop & sapphire oscillation
    const visitedChiplets = new Set<number>();
    for (const frac of [0.12, 0.36, 0.62, 0.88]) {
      const qcPose = evaluateCleanroomChoreography(
        { phaseId: 'metrology_qc', phaseElapsedSec: frac * 7.2, autoCycle: false, cycleCount: 0 },
        9.0 + frac
      );
      visitedChiplets.add(qcPose.activeChipletIndex);
      expect(qcPose.metrologyGridIntensity).toBeGreaterThan(0.7);
      expect(qcPose.gantryBoomExtension).toBeGreaterThan(0.4);
      expect(qcPose.probeNeedleDropAlpha).toBeGreaterThan(0.7);
      expect(qcPose.euvBeamIntensity).toBe(0);
      expect(qcPose.consoleAccentMode).toBe(2);
    }
    expect(visitedChiplets.size).toBe(4);
    expect(CHIPLET_METROLOGY_TARGETS.map((c) => c.binGrade)).toEqual([
      'emerald',
      'emerald',
      'amber',
      'emerald',
    ]);

    const yieldPose = evaluateCleanroomChoreography(
      { phaseId: 'yield_bin', phaseElapsedSec: 4.0, autoCycle: false, cycleCount: 0 },
      12.4
    );
    expect(yieldPose.yieldHaloIntensity).toBeGreaterThan(0.7);
    expect(yieldPose.yieldMarkerProgress).toBeGreaterThan(0.6);
    expect(yieldPose.gantryBoomExtension).toBeGreaterThan(0.4);
    expect(yieldPose.probeNeedleDropAlpha).toBe(0);
    expect(yieldPose.consoleAccentMode).toBe(3);

    for (const pose of [foupPose, euvPose, yieldPose]) {
      for (const value of Object.values(pose)) {
        if (typeof value === 'number') {
          expect(Number.isFinite(value)).toBe(true);
        }
      }
    }
  });

  it('enforces Wave 21A non-human fab robotics invariants: ZERO human meshes, ZERO PointLights, ZERO UI emojis, full disposal', () => {
    expect(livingActorsRaw).not.toMatch(/new\s+THREE\.PointLight\b/);
    expect(livingActorsRaw).toContain('EfemWaferHandlingRobot6DOF');
    expect(livingActorsRaw).toContain('MicroProbeMetrologyGantry');
    expect(livingActorsRaw).toContain('SapphireOpticalMetrologyHead');
    expect(livingActorsRaw).toContain('MicroProbeNeedleCard');
    expect(livingActorsRaw).toContain('reg.track(');

    // Guarantee ZERO cartoon human cleanroom engineer geometry remains
    expect(livingActorsRaw).not.toMatch(/CleanroomProcessEngineer|bunnySuit|hairCap|sclera|visorShield|skinMat/i);
    expect(directorRaw).not.toMatch(/engineerHead|engineerBody|engineerLeftArm|engineerRightArm|engineerTablet/i);

    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emojiRegex.test(livingActorsRaw)).toBe(false);
    expect(emojiRegex.test(directorRaw)).toBe(false);
  });
});

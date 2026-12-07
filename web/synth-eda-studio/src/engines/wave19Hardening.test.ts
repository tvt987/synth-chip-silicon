import { describe, expect, it, vi } from 'vitest';
import viteConfigRaw from '../../vite.config.ts?raw';
import stageRuntimeRaw from '../graphics/studioStageRuntime.ts?raw';
import stage3dRaw from '../components/SiliconCleanroomStage3D.tsx?raw';
import appTsxRaw from '../App.tsx?raw';
import indexCssRaw from '../index.css?raw';
import audioFoleyRaw from './siliconAudioFoley.ts?raw';
import guidedTourRaw from './cleanroomGuidedTour.ts?raw';
import { TRANSLATIONS } from '../i18n/translations';
import {
  GUIDED_TOUR_STOPS,
  MAX_TOUR_DT_SEC,
  createGuidedTourState,
  evaluateGuidedTourCamera,
  getGuidedTourStop,
  lerpAngle,
  quinticSmoothstep,
  selectGuidedTourStop,
  startGuidedTour,
  stepGuidedTour,
  stopGuidedTour,
  toggleGuidedTour,
} from './cleanroomGuidedTour';
import {
  createSiliconAudioFoley,
  fillLaminarHepaBuffer,
} from './siliconAudioFoley';

const FORBIDDEN_EMOJI_OR_DINGBAT_RX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe('Wave 19A Bundle, Preload & Zero-Lag Hardening Hygiene', () => {
  it('converts EffectComposer/UnrealBloomPass to lazy dynamic import() and downscales shadows', () => {
    expect(stageRuntimeRaw).not.toMatch(/^import\s+\{[^}]*EffectComposer/m);
    expect(stageRuntimeRaw).not.toMatch(/^import\s+\{[^}]*UnrealBloomPass/m);
    expect(stageRuntimeRaw).toContain("import('three/examples/jsm/postprocessing/EffectComposer.js')");
    expect(stageRuntimeRaw).toContain("import('three/examples/jsm/postprocessing/UnrealBloomPass.js')");
    expect(stageRuntimeRaw).toContain('THREE.BasicShadowMap');
    expect(stageRuntimeRaw).not.toContain('shadowMapSize: 2048');
    expect(stage3dRaw).not.toContain('2048');
    expect(stage3dRaw).toContain('const shadowSize = isSw ? 512 : 1024');
  });

  it('excludes ProjectDocsDrawer, workbench-deep, and postprocessing from Vite modulePreload', () => {
    expect(viteConfigRaw).toContain('modulePreload');
    expect(viteConfigRaw).toContain('resolveDependencies');
    expect(viteConfigRaw).toContain('ProjectDocsDrawer');
    expect(viteConfigRaw).toContain('workbench-deep');
    expect(viteConfigRaw).toContain('three-postprocessing');
    expect(viteConfigRaw).toContain("'/node_modules/three/examples/jsm/postprocessing/'");
  });

  it('wraps non-urgent solver & slider updates in startTransition and useDeferredValue in App.tsx', () => {
    expect(appTsxRaw).toContain('startTransition');
    expect(appTsxRaw).toContain('useDeferredValue');
    expect(appTsxRaw).toContain('docsChunkMounted');
  });

  it('enforces zero backdrop-filter, zero PointLights, and zero UI emojis across Wave 19 sources', () => {
    const strippedCss = indexCssRaw.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(strippedCss).not.toMatch(/backdrop-filter\s*:(?!\s*none)/i);
    expect(stage3dRaw).not.toMatch(/new\s+THREE\.PointLight\b/);

    for (const [name, src] of [
      ['siliconAudioFoley.ts', audioFoleyRaw],
      ['cleanroomGuidedTour.ts', guidedTourRaw],
      ['SiliconCleanroomStage3D.tsx', stage3dRaw],
      ['App.tsx', appTsxRaw],
      ['index.css', indexCssRaw],
    ] as const) {
      expect(FORBIDDEN_EMOJI_OR_DINGBAT_RX.test(src), `Emoji found in ${name}`).toBe(false);
    }
  });
});

describe('Wave 19D / 21A 4-Stop Guided Cinematic Camera Tour Kinematics', () => {
  it('defines all 4 ordered cleanroom robotics stops with bilingual EN/VI labels and zero human engineer refs', () => {
    expect(GUIDED_TOUR_STOPS).toHaveLength(4);
    expect(GUIDED_TOUR_STOPS.map((s) => s.id)).toEqual([
      'euv_die',
      'efem_metrology',
      'hbm_interposer',
      'full_fab',
    ]);
    expect(GUIDED_TOUR_STOPS.map((s) => s.syncedPhase)).toEqual([
      'euv_expose',
      'metrology_qc',
      'yield_bin',
      'foup_load',
    ]);

    for (const stop of GUIDED_TOUR_STOPS) {
      expect(stop.labelEn.length).toBeGreaterThan(6);
      expect(stop.labelVi.length).toBeGreaterThan(6);
      expect(stop.captionEn.length).toBeGreaterThan(12);
      expect(stop.captionVi.length).toBeGreaterThan(12);
      expect(stop.dwellSec).toBeGreaterThan(stop.transitionSec);
      expect(stop.labelEn).not.toMatch(/engineer/i);
      expect(stop.captionEn).not.toMatch(/engineer/i);
      expect(stop.labelVi).not.toMatch(/k\u1ef9 s\u01b0/i);
      expect(stop.captionVi).not.toMatch(/k\u1ef9 s\u01b0/i);
    }

    // Verify Stop 02 frames EFEM Wafer Robot & Metrology Probe cleanly
    const roboticsStop = getGuidedTourStop(1);
    expect(roboticsStop.id).toBe('efem_metrology');
    expect(roboticsStop.labelEn).toContain('EFEM Wafer Robot');
    expect(roboticsStop.labelEn).toContain('Metrology Probe');
    expect(roboticsStop.pose.radius).toBeGreaterThan(18);
    expect(roboticsStop.pose.radius).toBeLessThan(28);

    // Bilingual HUD labels
    expect(TRANSLATIONS.en.hudTour).toBe('Tour');
    expect(TRANSLATIONS.en.hudSoundOff).toBe('Sound: OFF');
    expect(TRANSLATIONS.en.hudSoundOn).toBe('Sound: ON');
    expect(TRANSLATIONS.vi.hudTour.length).toBeGreaterThan(3);
    expect(TRANSLATIONS.vi.hudSoundOff.length).toBeGreaterThan(3);
  });

  it('glides smoothly across all 4 stops with clamped dt <= 0.05s and wraps loopCount', () => {
    let state = createGuidedTourState();
    expect(state.active).toBe(false);
    expect(stepGuidedTour(state, 0.05)).toEqual(state);

    state = startGuidedTour(0);
    expect(state.active).toBe(true);
    expect(state.stopIndex).toBe(0);

    // Large, negative, and NaN dt are strictly clamped
    expect(stepGuidedTour(state, -0.5)).toEqual(state);
    expect(stepGuidedTour(state, Number.NaN)).toEqual(state);
    const clamped = stepGuidedTour(state, 12.0);
    expect(clamped.stopElapsedSec).toBeCloseTo(MAX_TOUR_DT_SEC, 6);

    // Step across ~26 seconds (sum of dwell times = 23.6s) to traverse all 4 stops & wrap
    const visited: number[] = [state.stopIndex];
    for (let i = 0; i < 520; i++) {
      const prev = state.stopIndex;
      state = stepGuidedTour(state, 0.05);
      const sample = evaluateGuidedTourCamera(state);
      expect(Number.isFinite(sample.theta)).toBe(true);
      expect(Number.isFinite(sample.phi)).toBe(true);
      expect(Number.isFinite(sample.radius)).toBe(true);
      expect(Number.isFinite(sample.targetX)).toBe(true);
      expect(Number.isFinite(sample.targetY)).toBe(true);
      expect(Number.isFinite(sample.targetZ)).toBe(true);
      expect(sample.radius).toBeGreaterThanOrEqual(11.0);
      expect(sample.radius).toBeLessThanOrEqual(40.0);
      if (state.stopIndex !== prev) {
        visited.push(state.stopIndex);
      }
    }

    expect(visited.slice(0, 5)).toEqual([0, 1, 2, 3, 0]);
    expect(state.loopCount).toBeGreaterThanOrEqual(1);

    // Toggle, select, and stop controls behave deterministically
    const jumped = selectGuidedTourStop(state, 2);
    expect(jumped.active).toBe(true);
    expect(jumped.stopIndex).toBe(2);
    expect(jumped.fromStopIndex).toBe(state.stopIndex);

    const stopped = stopGuidedTour(jumped);
    expect(stopped.active).toBe(false);
    expect(toggleGuidedTour(stopped).active).toBe(true);
    expect(quinticSmoothstep(0)).toBe(0);
    expect(quinticSmoothstep(0.5)).toBeCloseTo(0.5, 6);
    expect(quinticSmoothstep(1)).toBe(1);
    expect(lerpAngle(0, Math.PI * 0.5, 0.5)).toBeCloseTo(Math.PI * 0.25, 6);
  });
});

describe('Wave 19D Opt-In Procedural Web Audio Cleanroom Foley & Fallback', () => {
  it('stays muted by default and degrades cleanly with zero throws when AudioContext is unavailable', () => {
    const foley = createSiliconAudioFoley({
      createContext: () => null,
      windowTarget: null,
      documentTarget: null,
    });

    expect(foley.isEnabled()).toBe(false);
    expect(foley.isSilenced()).toBe(true);
    expect(foley.getSnapshot().initialized).toBe(false);

    // Enabling when backend returns null gracefully stays disabled without throwing
    expect(foley.setEnabled(true)).toBe(false);
    expect(foley.toggle()).toBe(false);
    expect(() => foley.playStepperTick('tour')).not.toThrow();
    expect(() => foley.playEuvChime('euv')).not.toThrow();
    expect(() => foley.playEuvChime('yield')).not.toThrow();
    expect(() => foley.setExternalPaused(true)).not.toThrow();
    expect(() => foley.dispose()).not.toThrow();
  });

  it('fills deterministic bounded laminar HEPA noise buffer cleanly', () => {
    const samples = new Float32Array(2048);
    fillLaminarHepaBuffer(samples);
    let maxAbs = 0;
    let sumSq = 0;
    for (let i = 0; i < samples.length; i++) {
      expect(Number.isFinite(samples[i])).toBe(true);
      const a = Math.abs(samples[i]);
      if (a > maxAbs) maxAbs = a;
      sumSq += samples[i] * samples[i];
    }
    expect(maxAbs).toBeGreaterThan(0.01);
    expect(maxAbs).toBeLessThanOrEqual(0.9);
    expect(Math.sqrt(sumSq / samples.length)).toBeGreaterThan(0.005);
  });

  it('synthesizes HEPA bed, ticks & chimes on opt-in and auto-silences on modal pause / hidden / dispose', () => {
    const winListeners = new Map<string, Set<EventListener>>();
    const docListeners = new Map<string, Set<EventListener>>();
    const mockWin = {
      addEventListener(type: string, fn: EventListener) {
        if (!winListeners.has(type)) winListeners.set(type, new Set());
        winListeners.get(type)!.add(fn);
      },
      removeEventListener(type: string, fn: EventListener) {
        winListeners.get(type)?.delete(fn);
      },
    };
    const mockDoc = {
      hidden: false,
      addEventListener(type: string, fn: EventListener) {
        if (!docListeners.has(type)) docListeners.set(type, new Set());
        docListeners.get(type)!.add(fn);
      },
      removeEventListener(type: string, fn: EventListener) {
        docListeners.get(type)?.delete(fn);
      },
    };

    const makeParam = () => ({
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
    });

    const createdOscillators: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];
    const mockCtxState = { value: 'suspended' as AudioContextState };
    const suspendSpy = vi.fn(() => {
      mockCtxState.value = 'suspended';
      return Promise.resolve();
    });
    const resumeSpy = vi.fn(() => {
      mockCtxState.value = 'running';
      return Promise.resolve();
    });
    const closeSpy = vi.fn(() => Promise.resolve());

    const mockCtx = {
      get state() {
        return mockCtxState.value;
      },
      currentTime: 1.0,
      sampleRate: 24000,
      destination: {},
      suspend: suspendSpy,
      resume: resumeSpy,
      close: closeSpy,
      createGain: vi.fn(() => ({
        gain: makeParam(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      })),
      createBiquadFilter: vi.fn(() => ({
        type: 'bandpass',
        frequency: makeParam(),
        Q: makeParam(),
        connect: vi.fn(),
        disconnect: vi.fn(),
      })),
      createBuffer: vi.fn((_ch: number, len: number) => {
        const arr = new Float32Array(len);
        return { getChannelData: () => arr };
      }),
      createBufferSource: vi.fn(() => ({
        buffer: null,
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      })),
      createOscillator: vi.fn(() => {
        const osc = {
          type: 'sine',
          frequency: makeParam(),
          connect: vi.fn(),
          disconnect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        };
        createdOscillators.push(osc);
        return osc;
      }),
    } as unknown as AudioContext;

    const createContext = vi.fn(() => mockCtx);

    const foley = createSiliconAudioFoley({
      createContext,
      windowTarget: mockWin as unknown as Window,
      documentTarget: mockDoc as unknown as Document,
    });

    // Zero AudioContext allocated until explicit user opt-in!
    expect(createContext).not.toHaveBeenCalled();
    expect(foley.isEnabled()).toBe(false);

    // User opts in
    expect(foley.toggle()).toBe(true);
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(foley.isEnabled()).toBe(true);
    expect(foley.isSilenced()).toBe(false);

    // Trigger precision stepper tick + EUV & yield chimes
    const oscBefore = createdOscillators.length;
    foley.playStepperTick('tour');
    foley.playEuvChime('euv');
    foley.playEuvChime('yield');
    expect(createdOscillators.length).toBe(oscBefore + 1 + 2 + 3);

    // ProjectDocsDrawer dispatches tvt:pause-bg-webgl -> auto-silences & suspends AudioContext!
    for (const fn of winListeners.get('tvt:pause-bg-webgl') ?? []) {
      fn({ detail: { paused: true } } as unknown as Event);
    }
    expect(foley.isSilenced()).toBe(true);
    expect(suspendSpy).toHaveBeenCalledTimes(1);

    // Closing Docs resumes cleanly
    for (const fn of winListeners.get('tvt:pause-bg-webgl') ?? []) {
      fn({ detail: { paused: false } } as unknown as Event);
    }
    expect(foley.isSilenced()).toBe(false);
    expect(resumeSpy).toHaveBeenCalledTimes(2);

    // document.hidden silences cleanly
    mockDoc.hidden = true;
    for (const fn of docListeners.get('visibilitychange') ?? []) {
      fn({} as Event);
    }
    expect(foley.isSilenced()).toBe(true);
    expect(suspendSpy).toHaveBeenCalledTimes(2);

    mockDoc.hidden = false;
    for (const fn of docListeners.get('visibilitychange') ?? []) {
      fn({} as Event);
    }
    expect(foley.isSilenced()).toBe(false);

    // Stage Pause button silences cleanly
    foley.setExternalPaused(true);
    expect(foley.isSilenced()).toBe(true);
    foley.setExternalPaused(false);
    expect(foley.isSilenced()).toBe(false);

    // Dispose cleans up listeners & closes AudioContext
    foley.dispose();
    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(winListeners.get('tvt:pause-bg-webgl')?.size ?? 0).toBe(0);
    expect(docListeners.get('visibilitychange')?.size ?? 0).toBe(0);
    expect(foley.isEnabled()).toBe(false);
  });
});

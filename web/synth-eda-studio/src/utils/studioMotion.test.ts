import { describe, expect, it } from 'vitest';
import {
  clampFrameDelta,
  createFpsWindow,
  expDampAlpha,
  isEditableTarget,
  recordFpsFrame,
  resolveStudioShortcut,
  shouldRunRenderLoop,
} from './studioMotion';
import { TRANSLATIONS } from '../i18n/translations';

describe('Wave 9 Studio Motion, 60/120Hz Lifecycle & VIP Shortcuts (SynthChip)', () => {
  it('clamps frame delta to 0.05s and resets cleanly to 0 on resume', () => {
    expect(clampFrameDelta(1000, null)).toBe(0);
    expect(clampFrameDelta(1016.67, 1000)).toBeCloseTo(0.01667, 4);
    expect(clampFrameDelta(1008.33, 1000)).toBeCloseTo(0.00833, 4);
    expect(clampFrameDelta(5000, 1000)).toBe(0.05);
    expect(clampFrameDelta(990, 1000)).toBe(0);
  });

  it('produces identical exponential damping convergence across 60Hz and 120Hz', () => {
    let val60 = 0;
    for (let i = 0; i < 60; i++) {
      val60 += (1 - val60) * expDampAlpha(6.5, 1 / 60);
    }
    let val120 = 0;
    for (let i = 0; i < 120; i++) {
      val120 += (1 - val120) * expDampAlpha(6.5, 1 / 120);
    }
    expect(Math.abs(val60 - val120)).toBeLessThan(1e-6);
  });

  it('pauses rAF lifecycle on hidden tab, off-screen IO, user pause, or reduced motion', () => {
    expect(
      shouldRunRenderLoop({ hidden: false, inViewport: true, userPaused: false, reducedMotion: false })
    ).toBe(true);
    expect(
      shouldRunRenderLoop({ hidden: true, inViewport: true, userPaused: false, reducedMotion: false })
    ).toBe(false);
    expect(
      shouldRunRenderLoop({ hidden: false, inViewport: false, userPaused: false, reducedMotion: false })
    ).toBe(false);
    expect(
      shouldRunRenderLoop({ hidden: false, inViewport: true, userPaused: true, reducedMotion: false })
    ).toBe(false);
    expect(
      shouldRunRenderLoop({ hidden: false, inViewport: true, userPaused: false, reducedMotion: true })
    ).toBe(false);
  });

  it('throttles FPS telemetry formatting to 500ms windows without per-frame churn', () => {
    const win = createFpsWindow(0);
    let lastEmit: string | null = null;
    for (let i = 1; i <= 29; i++) {
      expect(recordFpsFrame(win, i * 16.6667)).toBeNull();
    }
    lastEmit = recordFpsFrame(win, 500);
    expect(lastEmit).toBe('60 FPS | 16.7 ms');
    expect(recordFpsFrame(win, 516.7)).toBeNull();
  });

  it('routes VIP studio keyboard shortcuts and strictly ignores editable form inputs', () => {
    expect(resolveStudioShortcut({ key: '1', target: null }, 5)).toEqual({ type: 'tab', index: 0 });
    expect(resolveStudioShortcut({ key: '5', target: null }, 5)).toEqual({ type: 'tab', index: 4 });
    expect(resolveStudioShortcut({ key: '6', target: null }, 5)).toBeNull();
    expect(resolveStudioShortcut({ key: ' ', code: 'Space', target: null }, 5)).toEqual({
      type: 'togglePlay',
    });
    expect(resolveStudioShortcut({ key: 'r', target: null }, 5)).toEqual({ type: 'resetCamera' });
    expect(resolveStudioShortcut({ key: 'L', target: null }, 5)).toEqual({ type: 'toggleLocale' });
    expect(resolveStudioShortcut({ key: '?', target: null }, 5)).toEqual({ type: 'toggleHelp' });
    expect(resolveStudioShortcut({ key: 'Escape', target: null }, 5)).toEqual({ type: 'closeHelp' });

    expect(isEditableTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: 'SELECT' } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ isContentEditable: true } as unknown as EventTarget)).toBe(true);
    expect(resolveStudioShortcut({ key: 'r', target: { tagName: 'INPUT' } as unknown as EventTarget }, 5)).toBeNull();
    expect(resolveStudioShortcut({ key: 'l', ctrlKey: true, target: null }, 5)).toBeNull();
  });

  it('maintains EN/VI bilingual parity for Wave 9 shortcut & telemetry labels with zero emojis', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const viKeys = Object.keys(TRANSLATIONS.vi).sort();
    expect(enKeys).toEqual(viKeys);
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const val of [...Object.values(TRANSLATIONS.en), ...Object.values(TRANSLATIONS.vi)]) {
      expect(emojiRe.test(val)).toBe(false);
    }
  });
});

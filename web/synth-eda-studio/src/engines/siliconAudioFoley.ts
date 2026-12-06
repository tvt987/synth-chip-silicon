/**
 * Wave 19D Opt-In Procedural Web Audio EUV Cleanroom & Fab Foley Synthesizer.
 *
 * Strictly muted by default (0 AudioContext allocation at T=0 until explicit user opt-in).
 * Synthesizes 100% deterministic in-browser cleanroom acoustics (zero external media files,
 * strict OWASP CSP safe):
 *   1. Ultra-clean ISO-1 laminar HEPA airflow bed (shaped pink/brown noise + soft 60Hz vacuum hum)
 *   2. Crisp precision wafer-stepper piezo tick (phase, tour, and target interaction detents)
 *   3. 13.5nm EUV exposure actinic shimmer & emerald KGD yield confirmation chime
 *
 * Automatically silences and suspends AudioContext on:
 *   - document.hidden (visibilitychange)
 *   - window 'tvt:pause-bg-webgl' event (ProjectDocsDrawer open / modal pause)
 *   - stage simulation pause (setExternalPaused(true))
 */

export type FoleyTickKind = 'phase' | 'tour' | 'target';
export type FoleyChimeMode = 'euv' | 'yield';

export interface SiliconAudioFoleySnapshot {
  readonly supported: boolean;
  readonly enabled: boolean;
  readonly silenced: boolean;
  readonly initialized: boolean;
}

export interface SiliconAudioFoleyOptions {
  /** Optional factory override for deterministic unit testing. */
  readonly createContext?: () => AudioContext | null;
  /** Optional EventTarget overrides for isolated unit tests. */
  readonly windowTarget?: Pick<Window, 'addEventListener' | 'removeEventListener'> | null;
  readonly documentTarget?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'hidden'> | null;
}

export interface SiliconAudioFoleyHandle {
  isSupported(): boolean;
  isEnabled(): boolean;
  isSilenced(): boolean;
  getSnapshot(): SiliconAudioFoleySnapshot;
  setEnabled(enabled: boolean): boolean;
  toggle(): boolean;
  setExternalPaused(paused: boolean): void;
  playStepperTick(kind?: FoleyTickKind): void;
  playEuvChime(mode?: FoleyChimeMode): void;
  dispose(): void;
}

type WebkitAudioWindow = {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

function resolveAudioContextConstructor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as WebkitAudioWindow;
  if (typeof win.AudioContext === 'function') {
    return win.AudioContext;
  }
  if (typeof win.webkitAudioContext === 'function') {
    return win.webkitAudioContext;
  }
  return null;
}

function defaultCreateAudioContext(): AudioContext | null {
  const Ctor = resolveAudioContextConstructor();
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

/**
 * Generates a seamlessly loopable 2-second shaped pink/brown noise buffer for
 * laminar ISO-1 HEPA cleanroom airflow using a deterministic PRNG (zero Math.random drift).
 */
export function fillLaminarHepaBuffer(samples: Float32Array): void {
  let state = 0x51a7c3d9;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  const len = samples.length;

  for (let i = 0; i < len; i++) {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const white = (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2.0 - 1.0;

    // 3-pole Paul Kellet pink/brown filter for warm silk-smooth laminar airflow
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    const shaped = (b0 + b1 + b2 + white * 0.015) * 0.36;
    samples[i] = Math.max(-0.9, Math.min(0.9, shaped));
  }

  // Crossfade last 256 samples into the start so loop seam is mathematically click-free
  const fadeLen = Math.min(256, Math.floor(len / 8));
  for (let i = 0; i < fadeLen; i++) {
    const alpha = i / fadeLen;
    const tailIdx = len - fadeLen + i;
    samples[tailIdx] = samples[tailIdx] * (1 - alpha) + samples[i] * alpha;
  }
}

export function createSiliconAudioFoley(
  options: SiliconAudioFoleyOptions = {}
): SiliconAudioFoleyHandle {
  const winTarget =
    options.windowTarget !== undefined
      ? options.windowTarget
      : typeof window !== 'undefined'
        ? window
        : null;
  const docTarget =
    options.documentTarget !== undefined
      ? options.documentTarget
      : typeof document !== 'undefined'
        ? document
        : null;
  const contextFactory = options.createContext ?? defaultCreateAudioContext;
  const supported =
    options.createContext !== undefined ? true : resolveAudioContextConstructor() !== null;

  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseSource: AudioBufferSourceNode | null = null;
  let humOsc: OscillatorNode | null = null;
  let enabled = false;
  let modalPaused = false;
  let externalPaused = false;
  let documentHidden = Boolean(docTarget?.hidden);
  let disposed = false;

  const isEffectivelySilenced = (): boolean =>
    disposed || !enabled || modalPaused || externalPaused || documentHidden;

  const ensureGraphInitialized = (): boolean => {
    if (disposed || !supported) return false;
    if (ctx && masterGain) return true;

    const created = contextFactory();
    if (!created) return false;

    try {
      ctx = created;
      masterGain = ctx.createGain();
      const now = ctx.currentTime;
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.connect(ctx.destination);

      // 1. Laminar ISO-1 HEPA airflow bed (shaped 2s buffer through dual gentle bandpass filters)
      const sampleRate = Math.max(8000, Math.round(ctx.sampleRate || 44100));
      const buffer = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buffer.getChannelData(0);
      fillLaminarHepaBuffer(data);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.setValueAtTime(340, now);
      bodyFilter.Q.setValueAtTime(0.72, now);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.044, now);

      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(1280, now);
      airFilter.Q.setValueAtTime(1.05, now);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.011, now);

      src.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(masterGain);

      src.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(masterGain);

      src.start(now);
      noiseSource = src;

      // 2. Ultra-subtle 60Hz cleanroom vacuum pump harmonic floor
      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(60, now);

      const humGain = ctx.createGain();
      humGain.gain.setValueAtTime(0.005, now);

      hum.connect(humGain);
      humGain.connect(masterGain);
      hum.start(now);
      humOsc = hum;

      return true;
    } catch {
      ctx = null;
      masterGain = null;
      noiseSource = null;
      humOsc = null;
      return false;
    }
  };

  const applySilenceState = (): void => {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const silenced = isEffectivelySilenced();

    try {
      masterGain.gain.cancelScheduledValues(now);
      if (silenced) {
        masterGain.gain.setTargetAtTime(0.0001, now, 0.035);
        if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
          void Promise.resolve(ctx.suspend()).catch(() => {});
        }
      } else {
        if (ctx.state !== 'running' && typeof ctx.resume === 'function') {
          void Promise.resolve(ctx.resume()).catch(() => {});
        }
        masterGain.gain.setTargetAtTime(0.85, now, 0.06);
      }
    } catch {
      // Defensive guard for mocked or suspended audio backends
    }
  };

  const handleVisibilityChange = (): void => {
    if (!docTarget) return;
    documentHidden = Boolean(docTarget.hidden);
    applySilenceState();
  };

  const handleModalPause = (ev: Event): void => {
    const detail = (ev as CustomEvent<{ paused?: boolean }>).detail;
    modalPaused = Boolean(detail?.paused);
    applySilenceState();
  };

  docTarget?.addEventListener('visibilitychange', handleVisibilityChange);
  winTarget?.addEventListener('tvt:pause-bg-webgl', handleModalPause);

  return {
    isSupported(): boolean {
      return supported;
    },

    isEnabled(): boolean {
      return enabled && !disposed;
    },

    isSilenced(): boolean {
      return isEffectivelySilenced();
    },

    getSnapshot(): SiliconAudioFoleySnapshot {
      return {
        supported,
        enabled: enabled && !disposed,
        silenced: isEffectivelySilenced(),
        initialized: ctx !== null,
      };
    },

    setEnabled(nextEnabled: boolean): boolean {
      if (disposed) return false;
      if (!nextEnabled) {
        enabled = false;
        applySilenceState();
        return false;
      }
      if (!ensureGraphInitialized()) {
        enabled = false;
        return false;
      }
      enabled = true;
      applySilenceState();
      return true;
    },

    toggle(): boolean {
      return this.setEnabled(!enabled);
    },

    setExternalPaused(paused: boolean): void {
      externalPaused = paused;
      applySilenceState();
    },

    playStepperTick(kind: FoleyTickKind = 'phase'): void {
      if (isEffectivelySilenced() || !ctx || !masterGain) return;
      try {
        const now = ctx.currentTime;
        const startHz = kind === 'tour' ? 1980 : kind === 'target' ? 1560 : 1760;
        const endHz = kind === 'tour' ? 1320 : 1180;

        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startHz, now);
        osc.frequency.exponentialRampToValueAtTime(endHz, now + 0.026);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.048, now + 0.0025);
        env.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);

        osc.connect(env);
        env.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.04);
      } catch {
        // Non-fatal audio synthesis guard
      }
    },

    playEuvChime(mode: FoleyChimeMode = 'euv'): void {
      if (isEffectivelySilenced() || !ctx || !masterGain) return;
      try {
        const now = ctx.currentTime;
        const notes: readonly (readonly [number, number, number, number])[] =
          mode === 'yield'
            ? [
                [587.33, 0.0, 0.30, 0.036],
                [880.0, 0.065, 0.34, 0.034],
                [1174.66, 0.13, 0.42, 0.032],
              ]
            : [
                [880.0, 0.0, 0.40, 0.038],
                [1318.51, 0.018, 0.46, 0.024],
              ];

        for (const [freqHz, offsetSec, durSec, peakGain] of notes) {
          const t0 = now + offsetSec;
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freqHz, t0);

          env.gain.setValueAtTime(0.0001, t0);
          env.gain.linearRampToValueAtTime(peakGain, t0 + 0.014);
          env.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);

          osc.connect(env);
          env.connect(masterGain);
          osc.start(t0);
          osc.stop(t0 + durSec + 0.02);
        }
      } catch {
        // Non-fatal audio synthesis guard
      }
    },

    dispose(): void {
      if (disposed) return;
      disposed = true;
      enabled = false;

      docTarget?.removeEventListener('visibilitychange', handleVisibilityChange);
      winTarget?.removeEventListener('tvt:pause-bg-webgl', handleModalPause);

      try {
        noiseSource?.stop();
        noiseSource?.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      try {
        humOsc?.stop();
        humOsc?.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
      try {
        masterGain?.disconnect();
      } catch {
        // Ignore
      }
      if (ctx && typeof ctx.close === 'function') {
        void Promise.resolve(ctx.close()).catch(() => {});
      }

      noiseSource = null;
      humOsc = null;
      masterGain = null;
      ctx = null;
    },
  };
}

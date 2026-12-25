// Shared Web Audio graph for Make it POSSIBLE!
// Routes Foley and Ambience through separate gain buses into a warm DynamicsCompressor
// so overlapping tactile sounds feel rich, crisp, spatial, and never clip.

export type AudioSettings = {
  muted: boolean;
  foleyVolume: number; // 0..1
  ambienceVolume: number; // 0..1
  ambienceTrack: AmbienceTrack;
};

export type AmbienceTrack = 'off' | 'hearth' | 'rain' | 'vinyl';

const SETTINGS_KEY = 'mip2027:audio_settings';

const DEFAULT_SETTINGS: AudioSettings = {
  muted: false,
  foleyVolume: 0.85,
  ambienceVolume: 0.35,
  ambienceTrack: 'off',
};

let audioCtx: AudioContext | null = null;
let foleyBus: GainNode | null = null;
let ambienceBus: GainNode | null = null;
let masterBus: GainNode | null = null;
let unlockAttached = false;
let settings: AudioSettings = readSettings();

const listeners = new Set<(s: AudioSettings) => void>();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

function readSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    const track: AmbienceTrack =
      parsed.ambienceTrack === 'hearth' ||
      parsed.ambienceTrack === 'rain' ||
      parsed.ambienceTrack === 'vinyl' ||
      parsed.ambienceTrack === 'off'
        ? parsed.ambienceTrack
        : 'off';
    return {
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      foleyVolume:
        typeof parsed.foleyVolume === 'number'
          ? clamp01(parsed.foleyVolume)
          : DEFAULT_SETTINGS.foleyVolume,
      ambienceVolume:
        typeof parsed.ambienceVolume === 'number'
          ? clamp01(parsed.ambienceVolume)
          : DEFAULT_SETTINGS.ambienceVolume,
      ambienceTrack: track,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function persistSettings(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage issues in private browsing
  }
}

function applyGainValues(): void {
  if (!audioCtx || !masterBus || !foleyBus || !ambienceBus) return;
  const now = audioCtx.currentTime;
  masterBus.gain.setTargetAtTime(settings.muted ? 0 : 0.92, now, 0.025);
  foleyBus.gain.setTargetAtTime(settings.foleyVolume, now, 0.02);
  ambienceBus.gain.setTargetAtTime(settings.ambienceVolume, now, 0.06);
}

export function getAudioSettings(): AudioSettings {
  return { ...settings };
}

export function subscribeAudioSettings(cb: (s: AudioSettings) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function updateAudioSettings(patch: Partial<AudioSettings>): AudioSettings {
  settings = {
    ...settings,
    ...patch,
    foleyVolume:
      patch.foleyVolume !== undefined ? clamp01(patch.foleyVolume) : settings.foleyVolume,
    ambienceVolume:
      patch.ambienceVolume !== undefined ? clamp01(patch.ambienceVolume) : settings.ambienceVolume,
  };
  persistSettings();
  if (!settings.muted) {
    unlockAudio();
  }
  applyGainValues();
  listeners.forEach((cb) => cb({ ...settings }));
  return { ...settings };
}

export interface AudioGraph {
  ctx: AudioContext;
  foley: AudioNode;
  ambience: AudioNode;
}

export function ensureAudioGraph(): AudioGraph | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  if (!audioCtx) {
    audioCtx = new Ctx();
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.8;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    masterBus = audioCtx.createGain();
    foleyBus = audioCtx.createGain();
    ambienceBus = audioCtx.createGain();

    foleyBus.connect(compressor);
    ambienceBus.connect(compressor);
    compressor.connect(masterBus);
    masterBus.connect(audioCtx.destination);
    applyGainValues();
  }

  if (audioCtx.state === 'suspended' && !settings.muted) {
    void audioCtx.resume().catch(() => {});
  }

  if (!foleyBus || !ambienceBus) return null;
  return { ctx: audioCtx, foley: foleyBus, ambience: ambienceBus };
}

export function getFoleyDestination(panX?: number): { ctx: AudioContext; out: AudioNode } | null {
  if (settings.muted || settings.foleyVolume <= 0.001) return null;
  const g = ensureAudioGraph();
  if (!g) return null;
  const { ctx, foley } = g;

  if (panX !== undefined && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    // Gentle stereo image so things on the left/right feel anchored on the wall without fatiguing headphones
    panner.pan.value = Math.max(-0.55, Math.min(0.55, (panX - 0.5) * 1.1));
    panner.connect(foley);
    return { ctx, out: panner };
  }
  return { ctx, out: foley };
}

export function unlockAudio(): void {
  ensureAudioGraph();
}

export function attachAudioUnlock(): void {
  if (unlockAttached || typeof window === 'undefined') return;
  unlockAttached = true;

  const wake = () => {
    unlockAudio();
    if (audioCtx && audioCtx.state === 'running') {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    }
  };
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake, { passive: true });
}

/** Organic multiplier within [1 - amount, 1 + amount]. */
export function jitter(amount = 0.06): number {
  return 1 + (Math.random() * 2 - 1) * amount;
}

/** Reusable warm pink-ish noise buffer factory (returns normalized mono buffer). */
export function createNoiseBuffer(
  ctx: AudioContext,
  durationSec: number,
  shape: 'pink' | 'crisp' | 'soft' = 'pink',
): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  let b0 = 0;
  let b1 = 0;
  for (let i = 0; i < sampleCount; i++) {
    const white = Math.random() * 2 - 1;
    if (shape === 'pink') {
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      last = (last + 0.35 * white) / 1.35;
      data[i] = (b0 + b1 + last * 0.55) * 0.85;
    } else if (shape === 'crisp') {
      last = (last + 0.25 * white) / 1.25;
      data[i] = white * 0.68 + last * 0.48;
    } else {
      last = (last + 0.14 * white) / 1.14;
      data[i] = last * 1.15;
    }
  }
  return buffer;
}

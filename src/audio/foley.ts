// 24+ procedural tactile Foley sounds for Make it POSSIBLE!
// Every sound carries subtle organic pitch, filter, and gain jitter plus optional stereo pan (panX: 0..1)
// so interacting across the board sounds warm, physical, and never repetitive.

import { createNoiseBuffer, getFoleyDestination, jitter } from './audioEngine';

function scheduleCleanup(node: AudioNode, ctx: AudioContext, atTime: number): void {
  const delayMs = Math.max(60, (atTime - ctx.currentTime) * 1000 + 80);
  window.setTimeout(() => {
    try {
      node.disconnect();
    } catch {
      // Ignore already disconnected nodes
    }
  }, delayMs);
}

function noiseBurst(opts: {
  duration: number;
  freq: number;
  freqEnd?: number;
  q?: number;
  gain: number;
  type?: BiquadFilterType;
  delay?: number;
  shape?: 'pink' | 'crisp' | 'soft';
  panX?: number;
  attack?: number;
}): void {
  const dest = getFoleyDestination(opts.panX);
  if (!dest) return;
  const { ctx, out } = dest;

  const dur = Math.max(0.02, opts.duration * jitter(0.06));
  const start = ctx.currentTime + (opts.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, dur, opts.shape ?? 'crisp');

  const filter = ctx.createBiquadFilter();
  filter.type = opts.type ?? 'bandpass';
  filter.frequency.setValueAtTime(Math.max(60, opts.freq * jitter(0.07)), start);
  if (opts.freqEnd !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.freqEnd * jitter(0.07)), start + dur);
  }
  filter.Q.value = opts.q ?? 1.0;

  const gain = ctx.createGain();
  const peak = opts.gain * jitter(0.1);
  const attack = Math.min(dur * 0.4, opts.attack ?? 0.01);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.start(start);
  src.stop(start + dur + 0.02);
  if (out.context === ctx && 'pan' in out) {
    scheduleCleanup(out, ctx, start + dur + 0.05);
  }
}

function tone(opts: {
  freq: number;
  freqEnd?: number;
  duration: number;
  gain: number;
  type?: OscillatorType;
  delay?: number;
  panX?: number;
  attack?: number;
}): void {
  const dest = getFoleyDestination(opts.panX);
  if (!dest) return;
  const { ctx, out } = dest;

  const dur = Math.max(0.025, opts.duration * jitter(0.04));
  const start = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  osc.type = opts.type ?? 'sine';
  const f0 = Math.max(25, opts.freq * jitter(0.045));
  osc.frequency.setValueAtTime(f0, start);
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd * jitter(0.045)), start + dur);
  }

  const gain = ctx.createGain();
  const peak = opts.gain * jitter(0.09);
  const attack = Math.min(dur * 0.35, opts.attack ?? 0.008);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(gain);
  gain.connect(out);
  osc.start(start);
  osc.stop(start + dur + 0.03);
  if (out.context === ctx && 'pan' in out) {
    scheduleCleanup(out, ctx, start + dur + 0.06);
  }
}

// --- Paper & Prints ---

/** Gentle lift as you pick up a Polaroid or note card. */
export function playPaperLift(panX?: number): void {
  noiseBurst({ duration: 0.09, freq: 1450, freqEnd: 2300, q: 0.9, gain: 0.22, shape: 'crisp', panX });
  tone({ freq: 240, freqEnd: 320, duration: 0.06, gain: 0.06, type: 'triangle', panX });
}

/** Soft cotton card sliding across baize or cork. */
export function playPaperSlide(panX?: number): void {
  noiseBurst({ duration: 0.28, freq: 920, freqEnd: 1750, q: 0.65, gain: 0.3, shape: 'pink', panX });
  noiseBurst({ duration: 0.19, freq: 2100, freqEnd: 1250, q: 1.0, gain: 0.16, delay: 0.08, panX });
}

/** Quiet matte thud when a card settles onto the board. */
export function playPaperSettle(panX?: number): void {
  tone({ freq: 165, freqEnd: 78, duration: 0.085, gain: 0.2, type: 'sine', panX });
  noiseBurst({ duration: 0.065, freq: 1100, freqEnd: 650, q: 0.85, gain: 0.18, shape: 'pink', panX });
}

/** Crisp jagged paper tear when ripping kraft/washi scraps. */
export function playPaperRip(panX?: number): void {
  noiseBurst({ duration: 0.22, freq: 1650, freqEnd: 3400, q: 1.15, gain: 0.34, shape: 'crisp', panX });
  noiseBurst({ duration: 0.16, freq: 2900, freqEnd: 1700, q: 1.4, gain: 0.22, delay: 0.07, shape: 'crisp', panX });
}

/** Snappy matte Polaroid flip over to read/write the back. */
export function playPolaroidFlip(panX?: number): void {
  noiseBurst({ duration: 0.11, freq: 1750, freqEnd: 2950, q: 0.95, gain: 0.34, shape: 'crisp', panX });
  tone({ freq: 265, freqEnd: 150, duration: 0.055, gain: 0.14, type: 'triangle', delay: 0.02, panX });
}

/** Playful soft fanning flutter of pocket slips. */
export function playCardFan(panX?: number): void {
  for (let i = 0; i < 3; i++) {
    noiseBurst({
      duration: 0.07,
      freq: 1500 + i * 320,
      freqEnd: 2400 + i * 250,
      q: 1.1,
      gain: 0.16,
      delay: i * 0.055,
      shape: 'crisp',
      panX,
    });
  }
}

/** Subtle calm selection click for toolbar chips, zones, tabs. */
export function playSoftTap(panX?: number): void {
  noiseBurst({ duration: 0.04, freq: 1700, q: 1.25, gain: 0.16, shape: 'crisp', panX });
  tone({ freq: 360, freqEnd: 220, duration: 0.036, gain: 0.09, type: 'triangle', panX });
}

// --- Fasteners (Pushpins, Brass Tacks, Tape, Paperclip, Wax) ---

/** Pushpin popping snugly into cork or pine baize. */
export function playPinPopIn(panX?: number): void {
  tone({ freq: 215, freqEnd: 88, duration: 0.095, gain: 0.32, type: 'sine', panX });
  tone({ freq: 1280, freqEnd: 740, duration: 0.04, gain: 0.14, type: 'triangle', delay: 0.012, panX });
  noiseBurst({ duration: 0.05, freq: 1400, freqEnd: 620, q: 1.4, gain: 0.24, shape: 'pink', panX });
}

/** Crisp tiny pop when pulling a pushpin out. */
export function playPinPullOut(panX?: number): void {
  tone({ freq: 310, freqEnd: 640, duration: 0.06, gain: 0.16, type: 'triangle', panX });
  noiseBurst({ duration: 0.055, freq: 2200, freqEnd: 3400, q: 1.5, gain: 0.2, shape: 'crisp', panX });
}

/** Subtle adhesive peel of translucent washi tape. */
export function playTapePeel(panX?: number): void {
  noiseBurst({ duration: 0.18, freq: 2400, freqEnd: 3900, q: 1.35, gain: 0.24, shape: 'crisp', panX });
  noiseBurst({ duration: 0.1, freq: 4400, freqEnd: 2900, q: 1.6, gain: 0.13, delay: 0.07, type: 'highpass', panX });
}

/** Quick snip-tear when placing washi tape. */
export function playTapeTear(panX?: number): void {
  noiseBurst({ duration: 0.13, freq: 2600, freqEnd: 4600, q: 1.2, gain: 0.3, shape: 'crisp', panX });
  tone({ freq: 420, freqEnd: 190, duration: 0.045, gain: 0.09, type: 'triangle', delay: 0.05, panX });
}

/** Metallic bright snap of a brass paperclip. */
export function playPaperclipSnap(panX?: number): void {
  tone({ freq: 1580, freqEnd: 920, duration: 0.05, gain: 0.14, type: 'triangle', panX });
  tone({ freq: 2480, freqEnd: 1950, duration: 0.04, gain: 0.09, type: 'sine', delay: 0.014, panX });
  noiseBurst({ duration: 0.032, freq: 3800, q: 2.2, gain: 0.18, shape: 'crisp', panX });
}

/** Molten wax pooling gently while holding to seal. */
export function playWaxPool(panX?: number): void {
  noiseBurst({ duration: 0.48, freq: 460, freqEnd: 740, q: 0.65, gain: 0.22, type: 'lowpass', shape: 'soft', panX });
  tone({ freq: 185, freqEnd: 275, duration: 0.46, gain: 0.09, type: 'sine', panX });
}

/** Brass wax seal stamp settling onto warm wax. */
export function playWaxPress(panX?: number): void {
  noiseBurst({ duration: 0.22, freq: 520, q: 0.65, gain: 0.3, type: 'lowpass', shape: 'soft', panX });
  tone({ freq: 170, freqEnd: 58, duration: 0.17, gain: 0.38, type: 'sine', panX });
  tone({ freq: 340, freqEnd: 460, duration: 0.22, gain: 0.11, type: 'sine', delay: 0.035, panX });
}

/** Crisp snapping crack when breaking a wax seal. */
export function playWaxCrack(panX?: number): void {
  noiseBurst({ duration: 0.095, freq: 3000, q: 1.4, gain: 0.44, shape: 'crisp', panX });
  noiseBurst({ duration: 0.075, freq: 4300, q: 1.6, gain: 0.26, delay: 0.025, type: 'highpass', panX });
  tone({ freq: 185, freqEnd: 58, duration: 0.13, gain: 0.34, type: 'sine', panX });
}

// --- Twine, Tools, Stamp & Doodle ---

/** Musical plucked twine string — longer pixel length plays a warmer, lower pitch. */
export function playTwinePluck(lengthPx = 220, panX?: number): void {
  // Map ~90px..680px cleanly across a calm pentatonic range (G3..A4)
  const notes = [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0];
  const norm = Math.max(0, Math.min(1, 1 - (lengthPx - 90) / 590));
  const idx = Math.min(notes.length - 1, Math.floor(norm * notes.length));
  const base = notes[idx] ?? 293.66;

  tone({ freq: base * 1.03, freqEnd: base, duration: 0.48, gain: 0.2, type: 'triangle', panX });
  tone({ freq: base * 2, freqEnd: base * 1.98, duration: 0.24, gain: 0.075, type: 'sine', panX });
  noiseBurst({ duration: 0.03, freq: 2400, q: 1.6, gain: 0.14, shape: 'crisp', panX });
}

/** Light metallic snip of craft scissors (cutting twine / removing tape). */
export function playScissorsSnip(panX?: number): void {
  noiseBurst({ duration: 0.06, freq: 3800, freqEnd: 6200, q: 2.0, gain: 0.28, shape: 'crisp', panX });
  tone({ freq: 2100, freqEnd: 1120, duration: 0.045, gain: 0.1, type: 'triangle', panX });
}

/** Heavy wooden rubber stamp thumping a 2027 Bingo tile or postmark. */
export function playStampThump(panX?: number): void {
  tone({ freq: 185, freqEnd: 52, duration: 0.15, gain: 0.42, type: 'sine', panX });
  tone({ freq: 420, freqEnd: 140, duration: 0.07, gain: 0.14, type: 'triangle', panX });
  noiseBurst({ duration: 0.085, freq: 760, freqEnd: 420, q: 0.9, gain: 0.3, shape: 'pink', panX });
}

/** Velocity-gated subtle graphite pencil scratch on cotton paper. */
let lastScratchAt = 0;
export function playPencilScratch(speed = 1, panX?: number): void {
  const now = performance.now();
  if (now - lastScratchAt < 58) return;
  lastScratchAt = now;
  const clamped = Math.max(0.2, Math.min(1.8, speed));
  noiseBurst({
    duration: 0.065,
    freq: 1950 + clamped * 520,
    freqEnd: 1650 + clamped * 400,
    q: 1.35,
    gain: Math.min(0.16, 0.06 + clamped * 0.055),
    shape: 'crisp',
    attack: 0.012,
    panX,
  });
}

/** Soft felt-tip swoosh for translucent highlighter. */
let lastHighlighterAt = 0;
export function playHighlighterSwoosh(panX?: number): void {
  const now = performance.now();
  if (now - lastHighlighterAt < 85) return;
  lastHighlighterAt = now;
  noiseBurst({
    duration: 0.095,
    freq: 1100,
    freqEnd: 1500,
    q: 0.7,
    gain: 0.1,
    shape: 'pink',
    attack: 0.02,
    panX,
  });
}

/** Soft matte rubber rub when erasing doodle marks. */
let lastEraseAt = 0;
export function playEraserRub(panX?: number): void {
  const now = performance.now();
  if (now - lastEraseAt < 95) return;
  lastEraseAt = now;
  noiseBurst({
    duration: 0.09,
    freq: 620,
    freqEnd: 460,
    q: 0.9,
    gain: 0.14,
    shape: 'soft',
    panX,
  });
}

// --- Pockets, Time Capsule, Bingo & Board Actions ---

export function playPocketOpen(panX?: number): void {
  noiseBurst({ duration: 0.24, freq: 880, freqEnd: 1850, q: 0.75, gain: 0.3, shape: 'pink', panX });
  playCardFan(panX);
}

export function playSlipPull(panX?: number): void {
  noiseBurst({ duration: 0.16, freq: 1450, freqEnd: 2650, q: 0.95, gain: 0.26, shape: 'crisp', panX });
  tone({ freq: 310, freqEnd: 420, duration: 0.12, gain: 0.07, type: 'sine', delay: 0.05, panX });
}

export function playEnvelopeUnfold(panX?: number): void {
  noiseBurst({ duration: 0.22, freq: 980, freqEnd: 2200, q: 0.65, gain: 0.3, shape: 'pink', panX });
  noiseBurst({ duration: 0.24, freq: 1750, freqEnd: 1120, q: 0.75, gain: 0.24, delay: 0.11, shape: 'crisp', panX });
  tone({ freq: 392, freqEnd: 523.25, duration: 0.28, gain: 0.08, type: 'sine', delay: 0.13, panX });
}

/** Warm calm brass triad chime when completing a 2027 Bingo line. */
export function playBingoChime(): void {
  const chord = [523.25, 659.25, 783.99, 1046.5];
  chord.forEach((f, idx) => {
    tone({ freq: f, duration: 0.85, gain: 0.11, type: 'sine', delay: idx * 0.085 });
    tone({ freq: f * 2, duration: 0.35, gain: 0.03, type: 'triangle', delay: idx * 0.085 });
  });
}

/** Heavy calm felt/cork mat thunk when switching tactile board surfaces. */
export function playSurfaceSwitch(): void {
  tone({ freq: 145, freqEnd: 62, duration: 0.18, gain: 0.32, type: 'sine' });
  noiseBurst({ duration: 0.22, freq: 680, freqEnd: 1200, q: 0.6, gain: 0.24, shape: 'soft' });
}

/** Soft reverse paper whisper on undo/redo. */
export function playUndoRustle(): void {
  noiseBurst({ duration: 0.14, freq: 1850, freqEnd: 920, q: 0.9, gain: 0.2, shape: 'pink' });
  tone({ freq: 390, freqEnd: 290, duration: 0.08, gain: 0.08, type: 'triangle' });
}

/** Gentle vintage camera shutter click when exporting a printable poster PNG. */
export function playShutterClick(): void {
  noiseBurst({ duration: 0.045, freq: 3100, q: 1.5, gain: 0.28, shape: 'crisp' });
  tone({ freq: 640, freqEnd: 220, duration: 0.05, gain: 0.16, type: 'triangle' });
  noiseBurst({ duration: 0.055, freq: 2400, q: 1.3, gain: 0.22, delay: 0.055, shape: 'crisp' });
  tone({ freq: 480, freqEnd: 160, duration: 0.06, gain: 0.12, type: 'triangle', delay: 0.055 });
}

/** Subtle gentle chime for saving snapshots or backups. */
export function playSaveChime(): void {
  tone({ freq: 440, duration: 0.35, gain: 0.08, type: 'sine', delay: 0 });
  tone({ freq: 587.33, duration: 0.45, gain: 0.08, type: 'sine', delay: 0.07 });
}

/** Crisp tactile pull-chain / toggle click for the board string lights. */
export function playLightSwitch(on: boolean): void {
  tone({ freq: on ? 1320 : 880, freqEnd: on ? 620 : 420, duration: 0.045, gain: 0.18, type: 'triangle' });
  noiseBurst({ duration: 0.03, freq: on ? 3200 : 1900, q: 1.8, gain: 0.22, shape: 'crisp' });
  if (on) {
    tone({ freq: 783.99, duration: 0.24, gain: 0.06, type: 'sine', delay: 0.035 });
  }
}

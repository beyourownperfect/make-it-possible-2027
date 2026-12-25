// Gentle procedural ambient soundscapes (Hearth Crackle, Window Rain, Vinyl Warmth).
// 100% Web Audio synthesis — zero external MP3 downloads, smooth fade-in/out.

import {
  type AmbienceTrack,
  createNoiseBuffer,
  ensureAudioGraph,
  getAudioSettings,
} from './audioEngine';

let activeTrack: AmbienceTrack = 'off';
let stopCurrent: (() => void) | null = null;

function startHearth(ctx: AudioContext, out: AudioNode): () => void {
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(0.6, ctx.currentTime + 0.8);
  bus.connect(out);

  // Warm low hearth rumble
  const rumble = ctx.createBufferSource();
  rumble.buffer = createNoiseBuffer(ctx, 4.0, 'soft');
  rumble.loop = true;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 180;
  const rGain = ctx.createGain();
  rGain.gain.value = 0.55;
  rumble.connect(lowpass);
  lowpass.connect(rGain);
  rGain.connect(bus);
  rumble.start();

  // Gentle sporadic wood pops & ember crackles
  const timer = window.setInterval(() => {
    if (ctx.state !== 'running') return;
    const popCount = Math.random() < 0.35 ? 2 : 1;
    for (let i = 0; i < popCount; i++) {
      const delay = i * (0.04 + Math.random() * 0.09);
      const t = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.03 + Math.random() * 0.04, 'crisp');
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1300 + Math.random() * 2400;
      bp.Q.value = 2.1;
      const g = ctx.createGain();
      const peak = 0.06 + Math.random() * 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      src.connect(bp);
      bp.connect(g);
      g.connect(bus);
      src.start(t);
      src.stop(t + 0.06);
    }
  }, 420);

  return () => {
    window.clearInterval(timer);
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0.0001, now, 0.12);
    window.setTimeout(() => {
      try {
        rumble.stop();
        bus.disconnect();
      } catch {
        // Already stopped
      }
    }, 550);
  };
}

function startRain(ctx: AudioContext, out: AudioNode): () => void {
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.9);
  bus.connect(out);

  const bed = ctx.createBufferSource();
  bed.buffer = createNoiseBuffer(ctx, 4.0, 'pink');
  bed.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1150;
  bp.Q.value = 0.48;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3400;
  const g = ctx.createGain();
  g.gain.value = 0.65;
  bed.connect(bp);
  bp.connect(lp);
  lp.connect(g);
  g.connect(bus);
  bed.start();

  // Soft window droplet plinks
  const timer = window.setInterval(() => {
    if (ctx.state !== 'running' || Math.random() > 0.55) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const base = 900 + Math.random() * 1400;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.62, t + 0.055);
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0.0001, t);
    dg.gain.linearRampToValueAtTime(0.025 + Math.random() * 0.03, t + 0.006);
    dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    osc.connect(dg);
    dg.connect(bus);
    osc.start(t);
    osc.stop(t + 0.09);
  }, 560);

  return () => {
    window.clearInterval(timer);
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0.0001, now, 0.14);
    window.setTimeout(() => {
      try {
        bed.stop();
        bus.disconnect();
      } catch {
        // Already stopped
      }
    }, 600);
  };
}

function startVinyl(ctx: AudioContext, out: AudioNode): () => void {
  const bus = ctx.createGain();
  bus.gain.setValueAtTime(0.0001, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(0.45, ctx.currentTime + 0.7);
  bus.connect(out);

  const hiss = ctx.createBufferSource();
  hiss.buffer = createNoiseBuffer(ctx, 3.5, 'pink');
  hiss.loop = true;
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = 2600;
  hp.Q.value = 0.7;
  const hg = ctx.createGain();
  hg.gain.value = 0.18;
  hiss.connect(hp);
  hp.connect(hg);
  hg.connect(bus);
  hiss.start();

  const timer = window.setInterval(() => {
    if (ctx.state !== 'running' || Math.random() > 0.6) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 0.012, 'crisp');
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2800 + Math.random() * 2000;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.linearRampToValueAtTime(0.03 + Math.random() * 0.07, t + 0.002);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
    src.connect(f);
    f.connect(cg);
    cg.connect(bus);
    src.start(t);
    src.stop(t + 0.02);
  }, 260);

  return () => {
    window.clearInterval(timer);
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0.0001, now, 0.12);
    window.setTimeout(() => {
      try {
        hiss.stop();
        bus.disconnect();
      } catch {
        // Already stopped
      }
    }, 550);
  };
}

export function syncAmbience(track: AmbienceTrack = getAudioSettings().ambienceTrack): void {
  const { muted } = getAudioSettings();
  const desired: AmbienceTrack = muted ? 'off' : track;
  if (desired === activeTrack && (desired === 'off' || stopCurrent !== null)) {
    return;
  }
  if (stopCurrent) {
    stopCurrent();
    stopCurrent = null;
  }
  activeTrack = desired;
  if (desired === 'off') return;

  const g = ensureAudioGraph();
  if (!g) return;
  if (desired === 'hearth') stopCurrent = startHearth(g.ctx, g.ambience);
  else if (desired === 'rain') stopCurrent = startRain(g.ctx, g.ambience);
  else if (desired === 'vinyl') stopCurrent = startVinyl(g.ctx, g.ambience);
}

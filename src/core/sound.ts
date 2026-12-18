// Soft synthesized sounds (no audio files): xylophone-like dings from the theme board sketch.
import { settings } from './settings';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!settings().sound) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function ding(freq: number, when = 0, dur = 0.35, gain = 0.18, type: OscillatorType = 'sine') {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + when;
  const vol = gain * settings().volume;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  // A quiet overtone gives the wooden xylophone colour.
  const o2 = a.createOscillator();
  const g2 = a.createGain();
  o2.frequency.setValueAtTime(freq * 3.98, t);
  g2.gain.setValueAtTime(0.0001, t);
  g2.gain.exponentialRampToValueAtTime(vol * 0.25, t + 0.005);
  g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.3);
  osc.connect(g).connect(a.destination);
  o2.connect(g2).connect(a.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
  o2.start(t); o2.stop(t + dur);
}

export const sfx = {
  /** Card placed, cell revealed. */
  tap() { ding(660, 0, 0.12, 0.08, 'triangle'); },
  /** Something good: card to foundation, pair matched. */
  good() { ding(880, 0, 0.3, 0.14); },
  /** A run completed, a row finished. */
  chime() { ding(784, 0, 0.3, 0.13); ding(1175, 0.08, 0.35, 0.11); },
  /** Not allowed / mistake. */
  bad() { ding(220, 0, 0.18, 0.12, 'triangle'); },
  flip() { ding(520, 0, 0.08, 0.06, 'triangle'); },
  /** Big win fanfare. */
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => ding(f, i * 0.09, 0.5, 0.14));
  },
  boom() { ding(110, 0, 0.6, 0.2, 'sawtooth'); ding(82, 0.05, 0.7, 0.18, 'triangle'); },
};

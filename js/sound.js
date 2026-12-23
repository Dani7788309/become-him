// Sounds are generated on the phone, so there are no audio files to load.
import { S } from './store.js';
let ctx;
function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {} // do not stop music or podcasts
    ctx = new AC();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}
// notes: [frequency, start seconds, length seconds, volume]
function play(notes, type = 'sine') {
  if (!S.sound) return;
  const c = audio(); if (!c) return;
  for (const [f, at, len, vol] of notes) {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + 0.01 + at;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + len + 0.02);
  }
}
export const check = () => play([[659, 0, 0.14, 0.2], [988, 0.07, 0.28, 0.22]], 'triangle');
export const dayWon = () => play([[523, 0, 0.2, 0.2], [659, 0.1, 0.22, 0.2], [784, 0.2, 0.5, 0.22]], 'triangle');
export const calm = () => play([[392, 0, 0.9, 0.14], [587, 0.12, 1.1, 0.08]]);
export const full = () => play([
  [262, 0, 1.8, 0.16], [523, 0, 0.5, 0.18], [659, 0.12, 0.5, 0.18], [784, 0.24, 0.6, 0.18],
  [1047, 0.38, 1.6, 0.2], [1319, 0.5, 1.5, 0.1], [1568, 0.62, 1.4, 0.08],
], 'triangle');

/** Short workshop sounds made with Web Audio (no files). */
let ctx = null, muted = false;
try { muted = globalThis.localStorage?.getItem('rocketforge.mute') === '1'; } catch { /* storage unavailable */ }

function audio() {
  if (muted) return null;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  ctx = ctx || new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noise(len, { type = 'bandpass', from = 2000, to = from, q = 1, gain = 0.2, wobble = 0 }) {
  const a = audio(); if (!a) return;
  const n = Math.floor(a.sampleRate * len), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (wobble ? 0.55 + 0.45 * Math.sin(i / a.sampleRate * wobble * 6.28) : 1);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
  src.buffer = buf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(g).connect(a.destination); src.start();
}

function tone(from, to, len, gain = 0.15, type = 'sine') {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(a.destination); o.start(); o.stop(t + len);
}

const SOUNDS = {
  drop: () => { tone(170, 70, 0.12, 0.25); noise(0.09, { from: 900, to: 300, gain: 0.12 }); },
  snap: () => { tone(900, 300, 0.05, 0.2, 'square'); tone(220, 110, 0.12, 0.2); },
  tape: () => noise(0.42, { from: 1500, to: 4200, q: 0.8, gain: 0.16, wobble: 46 }),
  cut: () => noise(1.05, { from: 3200, to: 2300, q: 1.6, gain: 0.16, wobble: 17 }),
  scissors: () => { [0, 0.2, 0.4].forEach(d => setTimeout(() => noise(0.13, { from: 5200, to: 2600, q: 2, gain: 0.14 }), d * 1000)); },
  spray: () => noise(0.6, { type: 'highpass', from: 3600, to: 5200, gain: 0.13 }),
  pour: () => noise(0.8, { from: 500, to: 1300, q: 3, gain: 0.22, wobble: 9 }),
  pump: () => { noise(0.28, { from: 500, to: 1500, q: 1.2, gain: 0.2 }); tone(90, 150, 0.25, 0.12); },
  trash: () => { noise(0.22, { from: 1500, to: 400, gain: 0.16 }); tone(140, 60, 0.18, 0.15); },
  done: () => { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, f, 0.22, 0.12, 'triangle'), i * 90)); },
};

export function playSound(name) { try { SOUNDS[name]?.(); } catch { /* no audio */ } }
export function isMuted() { return muted; }
export function setMuted(v) {
  muted = v;
  try { globalThis.localStorage?.setItem('rocketforge.mute', v ? '1' : '0'); } catch { /* storage unavailable */ }
}

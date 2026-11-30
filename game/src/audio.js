// EMBERVALE — sound effects, synthesised with plain WebAudio.
// No audio files are loaded: every chop, chime and howl is built from
// oscillators and filtered noise at the moment it plays.
let audioCtx = null;
let muted = false;

function context() {
  if (audioCtx) return audioCtx;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  audioCtx = new AudioCtor();
  return audioCtx;
}

/** Call from a user gesture so the browser lets sound start. */
export function unlockAudio() {
  const ctx = context();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

export function setMuted(value) {
  muted = value;
}

function tone(freq, seconds, kind, volume, slideTo) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = kind || 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
  gain.gain.setValueAtTime(volume || 0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

function noiseBurst(seconds, volume, lowpass) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass || 900;
  const gain = ctx.createGain();
  gain.gain.value = volume || 0.18;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

function after(ms, fn) {
  window.setTimeout(() => {
    if (!muted) fn();
  }, ms);
}

export const sfx = {
  click() {
    tone(660, 0.06, 'triangle', 0.08);
  },
  chop() {
    noiseBurst(0.09, 0.22, 700);
    tone(140, 0.09, 'square', 0.06, 70);
  },
  gather() {
    tone(520, 0.1, 'sine', 0.1);
    after(90, () => tone(780, 0.14, 'sine', 0.1));
  },
  eat() {
    tone(300, 0.07, 'sine', 0.1, 180);
    after(110, () => tone(240, 0.08, 'sine', 0.09, 150));
  },
  build() {
    tone(220, 0.08, 'square', 0.07);
    after(90, () => tone(180, 0.08, 'square', 0.07));
    after(180, () => tone(260, 0.12, 'square', 0.06));
  },
  dusk() {
    tone(196, 0.7, 'sawtooth', 0.05, 98);
    after(250, () => tone(147, 0.8, 'sawtooth', 0.04, 82));
  },
  dawn() {
    tone(392, 0.16, 'sine', 0.09);
    after(140, () => tone(523, 0.16, 'sine', 0.09));
    after(280, () => tone(659, 0.28, 'sine', 0.09));
  },
  gameOver() {
    tone(330, 0.3, 'triangle', 0.1, 220);
    after(280, () => tone(220, 0.4, 'triangle', 0.1, 147));
    after(620, () => tone(165, 0.7, 'triangle', 0.09, 98));
  },
};

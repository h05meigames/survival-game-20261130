// All of EMBERVALE's sound is synthesised with WebAudio — short
// oscillator blips, no audio files, nothing fetched. Audio starts on the
// first user gesture, as browsers require.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensure();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** A short tone: `freq` Hz, `dur` seconds, `type` waveform, `gain` volume. */
function blip(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur + 0.02);
}

export const sfx = {
  chop() { blip(190, 0.09, 'triangle', 0.16, 120); },
  gather() { blip(520, 0.12, 'sine', 0.14, 780); },
  build() { blip(240, 0.16, 'square', 0.08, 360); blip(480, 0.1, 'sine', 0.1, 640); },
  eat() { blip(420, 0.08, 'sine', 0.12, 300); },
  hurt() { blip(140, 0.22, 'sawtooth', 0.14, 70); },
  growl() { blip(85, 0.5, 'sawtooth', 0.1, 55); },
  dusk() { blip(330, 0.4, 'sine', 0.1, 165); },
  dawn() { blip(392, 0.3, 'sine', 0.1, 587); },
  gameOver() { blip(220, 0.7, 'triangle', 0.14, 55); },
  click() { blip(660, 0.05, 'sine', 0.08); },
};

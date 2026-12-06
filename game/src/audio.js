// Synthesised WebAudio sounds — no audio assets, everything is an oscillator.
// The context is created lazily on the first user gesture, so the title screen
// and the screenshot scenes stay silent.

let ctx = null;

export function initAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // Audio is decoration; never break the game over it.
  }
}

export const sfx = {
  scan() { tone(880, 0.09, 'sine', 0.12); tone(1318, 0.14, 'sine', 0.12, 0.09); },
  hit() { tone(140, 0.25, 'sawtooth', 0.16, 0, 60); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.12)); },
  over() { [392, 311, 233].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, i * 0.16)); },
  click() { tone(660, 0.06, 'sine', 0.08); },
};

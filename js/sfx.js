// sfx.js — 用 WebAudio 合成的小音效（不需要音檔）
let ac = null, enabled = () => true;
export function setSoundGate(fn) { enabled = fn; }

function tone(freq, dur, type = 'sine', vol = .12, when = 0) {
  if (!enabled()) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .05);
  } catch { /* 無音效環境 */ }
}

export const sfx = {
  ok() { tone(660, .14, 'triangle'); tone(990, .22, 'triangle', .12, .09); },
  bad() { tone(196, .28, 'sawtooth', .06); tone(155, .3, 'sawtooth', .05, .08); },
  build() { tone(523, .08, 'square', .05); tone(784, .14, 'square', .05, .07); },
  claim() { [523, 659, 784, 1047].forEach((f, i) => tone(f, .18, 'triangle', .1, i * .07)); },
  level() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .25, 'triangle', .11, i * .09)); },
  click() { tone(880, .04, 'sine', .05); },
};

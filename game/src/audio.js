// Tiny WebAudio synth: engine hum, UI blips and a finish fanfare. No assets.
let ctx = null, engineOsc = null, engineGain = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function blip(freq, secs, muted) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.06, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + secs);
  o.connect(g).connect(ac.destination);
  o.start(); o.stop(ac.currentTime + secs);
}

export function fanfare(muted) {
  if (muted) return;
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.28, false), i * 140));
}

export function engine(speedPct, muted, running) {
  const ac = ensure(); if (!ac) return;
  if (!engineOsc) {
    engineOsc = ac.createOscillator(); engineGain = ac.createGain();
    engineOsc.type = 'sawtooth'; engineGain.gain.value = 0;
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ac.destination);
    engineOsc.start();
  }
  const target = muted || !running ? 0 : 0.018 + speedPct * 0.03;
  engineGain.gain.setTargetAtTime(target, ac.currentTime, 0.08);
  engineOsc.frequency.setTargetAtTime(55 + speedPct * 165, ac.currentTime, 0.06);
}

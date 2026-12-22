// audio.js — tiny WebAudio synth (no external assets)
let ctx = null;
let master = null;
let musicGain = null;
let sfxGain = null;
let musicTimer = null;
let enabled = { music: true, sfx: true };

export function initAudio(settings) {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.8;
      sfxGain.connect(master);
    } catch (e) {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  applySettings(settings);
}

export function applySettings(settings) {
  enabled.music = settings.music;
  enabled.sfx = settings.sfx;
  if (musicGain) musicGain.gain.value = settings.music ? 0.16 : 0;
  if (sfxGain) sfxGain.gain.value = settings.sfx ? 0.8 : 0;
}

function tone(freq, dur, type, vol, when, glideTo) {
  if (!ctx) return;
  const t0 = when || ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(sfxGain);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, vol, when, lowpass) {
  if (!ctx) return;
  const t0 = when || ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = vol || 0.2;
  let node = src;
  if (lowpass && ctx.createBiquadFilter) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass;
    src.connect(f); node = f;
  }
  node.connect(g); g.connect(sfxGain);
  src.start(t0);
}

export const Sfx = {
  ui() { if (!enabled.sfx) return; tone(660, 0.06, 'triangle', 0.12); },
  switchTo() { if (!enabled.sfx) return; tone(240, 0.32, 'sawtooth', 0.16, undefined, 520); noise(0.18, 0.06, undefined, 1200); },
  switchFrom() { if (!enabled.sfx) return; tone(560, 0.3, 'sawtooth', 0.14, undefined, 260); noise(0.18, 0.05, undefined, 1000); },
  jump() { if (!enabled.sfx) return; tone(320, 0.14, 'sine', 0.14, undefined, 540); },
  land() { if (!enabled.sfx) return; noise(0.08, 0.1, undefined, 600); },
  plate() { if (!enabled.sfx) return; tone(440, 0.1, 'triangle', 0.12); tone(660, 0.12, 'triangle', 0.1, ctx.currentTime + 0.07); },
  door() { if (!enabled.sfx) return; tone(120, 0.4, 'sawtooth', 0.16, undefined, 70); noise(0.3, 0.08, undefined, 400); },
  gem() { if (!enabled.sfx) return; tone(880, 0.1, 'sine', 0.14); tone(1320, 0.18, 'sine', 0.12, ctx.currentTime + 0.08); },
  laser() { if (!enabled.sfx) return; tone(90, 0.4, 'square', 0.06, undefined, 70); },
  fall() { if (!enabled.sfx) return; tone(500, 0.5, 'triangle', 0.14, undefined, 90); },
  death() { if (!enabled.sfx) return; tone(300, 0.4, 'sawtooth', 0.18, undefined, 90); noise(0.3, 0.1, undefined, 900); },
  win() {
    if (!enabled.sfx) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.16, ctx.currentTime + i * 0.12));
    tone(1319, 0.5, 'triangle', 0.14, ctx.currentTime + 0.5);
  },
  start() { if (!enabled.sfx) return; tone(392, 0.12, 'triangle', 0.12); tone(523, 0.2, 'triangle', 0.12, ctx.currentTime + 0.1); },
};

// ambient music pad — two detuned oscillators, long drone
export function startMusic() {
  if (!ctx || musicTimer) return;
  const notes = [110, 110 * 1.5, 220, 110 * 2]; // A minor-ish
  const oscs = [];
  notes.forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * (i % 2 === 0 ? 1 : 1.003);
    const g = ctx.createGain();
    g.gain.value = 0.14 / notes.length;
    o.connect(g); g.connect(musicGain);
    o.start();
    oscs.push(o);
  });
  musicTimer = setInterval(() => {
    if (!ctx || !enabled.music) return;
    // sparse shimmer note
    const t = ctx.currentTime;
    tone(440, 0.8, 'sine', 0.03, t, 440 * (Math.random() > 0.5 ? 1.01 : 0.99));
  }, 2400);
  // keep refs to silence later
  window.__ssMusicOscs = oscs;
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (window.__ssMusicOscs) {
    window.__ssMusicOscs.forEach((o) => { try { o.stop(); } catch (e) {} });
    window.__ssMusicOscs = null;
  }
}

export function haptic(ms) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms || 12);
  } catch (e) {}
}

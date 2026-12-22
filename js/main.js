// main.js — bootstrap
import { Game } from './game.js';
import { UI } from './ui.js';
import { loadSave } from './storage.js';
import { initAudio } from './audio.js';

const canvas = document.getElementById('gl');

let game = null;
let ui = null;

function boot() {
  const save = loadSave();

  // apply persisted layout prefs
  document.body.classList.toggle('lefty', save.settings.leftHanded);
  document.body.classList.toggle('sizeS', save.settings.controlSize === 'S');
  document.body.classList.toggle('sizeL', save.settings.controlSize === 'L');

  // audio unlocks on first user gesture
  const unlockAudio = () => {
    initAudio(save.settings);
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  try {
    game = new Game(canvas, null);
    game.createScene();
    ui = new UI(game);
    game.ui = ui;

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      game.resize(w, h);
    };
    window.addEventListener('resize', resize);
    resize();

    const loop = (now) => {
      game.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } catch (e) {
    console.error(e);
    const t = document.getElementById('errToast');
    t.style.display = 'block';
    t.textContent = 'Could not start 3D: ' + (e && e.message ? e.message : e);
  }
}

if (window.WebGLRenderingContext) {
  boot();
} else {
  const t = document.getElementById('errToast');
  t.style.display = 'block';
  t.textContent = 'WebGL is not available in this browser.';
}

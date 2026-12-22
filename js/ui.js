// ui.js — DOM screens, HUD, touch controls, settings
import { WORLDS } from './levels.js';
import { loadSave, writeSave, resetProgress } from './storage.js';
import {
  calculateStars, getStars, totalStars, worldStars,
  isUnlocked, lastUnlockedLevel, recordResult,
} from './progress.js';
import * as Snd from './audio.js';

const $ = (id) => document.getElementById(id);
const els = {
  hud: $('hud'), gl: $('gl'),
  menu: $('menuScreen'), world: $('worldScreen'), level: $('levelScreen'),
  pause: $('pauseOverlay'), settings: $('settingsOverlay'), complete: $('completeOverlay'),
  continueBtn: $('continueBtn'), worldsBtn: $('worldsBtn'), menuSettingsBtn: $('menuSettingsBtn'),
  worldBack: $('worldBackBtn'), levelBack: $('levelBackBtn'), settingsBack: $('settingsBackBtn'),
  worldGrid: $('worldGrid'), levelGrid: $('levelGrid'), levelTitle: $('levelScreenTitle'),
  settingsList: $('settingsList'),
  pauseBtn: $('pauseBtn'), resumeBtn: $('resumeBtn'), restartBtn: $('restartBtn'),
  pauseSettingsBtn: $('pauseSettingsBtn'), quitBtn: $('quitBtn'),
  nextBtn: $('nextBtn'), againBtn: $('againBtn'), toLevelsBtn: $('toLevelsBtn'),
  completeTitle: $('completeTitle'), completeStars: $('completeStars'),
  cTime: $('cTime'), cGem: $('cGem'),
  lvlChip: $('lvlChip'), gemChip: $('gemChip'), timeChip: $('timeChip'), entChip: $('entChip'),
  gemCount: $('gemCount'), timeLabel: $('timeLabel'), lvlLabel: $('lvlLabel'),
  joyZone: $('joyZone'), joyBase: $('joyBase'), joyKnob: $('joyKnob'),
  jumpBtn: $('jumpBtn'), switchBtn: $('switchBtn'),
  tut: $('tutBanner'), err: $('errToast'),
};

export class UI {
  constructor(game) {
    this.game = game;
    this.save = loadSave();
    this.curWorld = 1;
    this.fade = null;
    this._joystick = { active: false, pointerId: null, ox: 0, oy: 0, x: 0, z: 0 };
    this._bind();
    this._initFade();
    this._showMenu();
  }

  _initFade() {
    const d = document.createElement('div');
    d.id = '_fade';
    d.style.cssText = 'position:absolute;inset:0;background:#050718;z-index:70;pointer-events:none;transition:opacity .4s ease;';
    document.body.appendChild(d);
    this.fade = d;
  }

  setFade(v) {
    if (this.fade) this.fade.style.opacity = String(Math.max(0, Math.min(1, v)));
  }

  // ---------------- helpers ----------------
  starsFor(levelId) { return getStars(this.save, levelId); }
  totalStars() { return totalStars(this.save); }
  worldStars(worldId) { return worldStars(this.save, worldId, this.game.levels); }
  lastUnlockedLevel() { return lastUnlockedLevel(this.save, this.game.levels); }
  isUnlocked(levelId) { return isUnlocked(this.save, this.game.levels, levelId); }

  // ---------------- binding ----------------
  _bind() {
    // menu
    els.continueBtn.addEventListener('click', () => {
      Snd.Sfx.ui();
      this._playLevel(this.lastUnlockedLevel());
    });
    els.worldsBtn.addEventListener('click', () => {
      Snd.Sfx.ui();
      this._showWorlds();
    });
    els.menuSettingsBtn.addEventListener('click', () => {
      Snd.Sfx.ui();
      this._showSettings();
    });

    // world screen
    els.worldBack.addEventListener('click', () => {
      Snd.Sfx.ui();
      this._showMenu();
    });
    els.levelBack.addEventListener('click', () => {
      Snd.Sfx.ui();
      this._showWorlds();
    });

    // settings
    els.settingsBack.addEventListener('click', () => {
      Snd.Sfx.ui();
      this._hideSettings();
    });

    // pause
    els.pauseBtn.addEventListener('click', () => { Snd.Sfx.ui(); this.game.pause(); });
    els.resumeBtn.addEventListener('click', () => { Snd.Sfx.ui(); this.game.resume(); });
    els.restartBtn.addEventListener('click', () => { Snd.Sfx.ui(); this._hidePause(); this.game.restart(); });
    els.pauseSettingsBtn.addEventListener('click', () => { Snd.Sfx.ui(); this._showSettings(); });
    els.quitBtn.addEventListener('click', () => { Snd.Sfx.ui(); this._hidePause(); this._showLevelSelect(this.curWorld); });

    // complete
    els.againBtn.addEventListener('click', () => { Snd.Sfx.ui(); this._hideComplete(); this.game.restart(); });
    els.toLevelsBtn.addEventListener('click', () => { Snd.Sfx.ui(); this._hideComplete(); this._showLevelSelect(this.curWorld); });
    els.nextBtn.addEventListener('click', () => {
      Snd.Sfx.ui();
      const levels = this.game.levels;
      const i = levels.findIndex((x) => x.id === this.game.level.id);
      const next = levels[i + 1];
      this._hideComplete();
      if (next && this.isUnlocked(next.id)) this._playLevel(next.id);
      else this._showLevelSelect(this.curWorld);
    });

    // touch controls
    this._bindJoystick();
    this._bindButton(els.jumpBtn, () => this.game.requestJump());
    this._bindButton(els.switchBtn, () => this.game.requestSwitch());
  }

  _bindButton(btn, fn) {
    const down = (ev) => {
      ev.preventDefault();
      btn.classList.add('pressed');
      fn();
    };
    const up = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  }

  _bindJoystick() {
    const zone = els.joyZone;
    const js = this._joystick;
    const R = 52;

    zone.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (js.active) return;
      js.active = true;
      js.pointerId = ev.pointerId;
      const rect = zone.getBoundingClientRect();
      js.ox = ev.clientX - rect.left;
      js.oy = ev.clientY - rect.top;
      els.joyBase.style.left = js.ox + 'px';
      els.joyBase.style.top = js.oy + 'px';
      els.joyKnob.style.left = js.ox + 'px';
      els.joyKnob.style.top = js.oy + 'px';
      els.joyBase.style.display = 'block';
      els.joyKnob.style.display = 'block';
      zone.setPointerCapture(ev.pointerId);
    });

    zone.addEventListener('pointermove', (ev) => {
      if (!js.active || ev.pointerId !== js.pointerId) return;
      const rect = zone.getBoundingClientRect();
      const dx = ev.clientX - rect.left - js.ox;
      const dy = ev.clientY - rect.top - js.oy;
      const len = Math.hypot(dx, dy);
      const cl = Math.min(len, R);
      const kx = len > 0 ? dx / len : 0;
      const ky = len > 0 ? dy / len : 0;
      els.joyKnob.style.left = (js.ox + kx * cl) + 'px';
      els.joyKnob.style.top = (js.oy + ky * cl) + 'px';
      js.x = (kx * cl) / R;
      js.z = (ky * cl) / R;
      this.game.setMove(js.x, js.z);
    });

    const end = (ev) => {
      if (!js.active || ev.pointerId !== js.pointerId) return;
      js.active = false;
      js.pointerId = null;
      js.x = 0; js.z = 0;
      this.game.setMove(0, 0);
      els.joyBase.style.display = 'none';
      els.joyKnob.style.display = 'none';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  // ---------------- save ----------------
  _persist() { writeSave(this.save); }

  recordResult(level, stars, timeMs, gems) {
    recordResult(this.save, level, stars, timeMs, gems);
    this._persist();
  }

  // ---------------- screens ----------------
  _hideAll() {
    [els.menu, els.world, els.level, els.pause, els.settings, els.complete].forEach((s) => { s.hidden = true; });
    els.hud.classList.remove('on');
  }

  _showMenu() {
    this._hideAll();
    els.menu.hidden = false;
    els.continueBtn.hidden = this.totalStars() === 0 && this.starsFor(this.game.levels[0].id) === 0 ? false : false;
  }

  _showWorlds() {
    this._hideAll();
    els.world.hidden = false;
    els.worldGrid.innerHTML = '';
    const total = this.totalStars();
    for (const w of WORLDS) {
      const unlocked = total >= w.starsRequired;
      const card = document.createElement('div');
      card.className = 'worldCard' + (unlocked ? '' : ' locked');
      const stars = this.worldStars(w.id);
      card.innerHTML = `
        <div class="swatch" style="background:radial-gradient(circle, ${'#' + w.colors.accent.toString(16).padStart(6, '0')}, transparent 70%)"></div>
        ${unlocked ? '' : '<div class="slock">🔒</div>'}
        <h3>World ${w.id} — ${w.name}</h3>
        <p class="wDesc">${w.desc}</p>
        <div class="wMeta">
          <span class="starRow">${'★'.repeat(stars)}<span style="opacity:.35">${'★'.repeat(6 - stars)}</span></span>
          <span>${stars}/6</span>
          ${unlocked ? '' : `<span style="margin-left:auto">Need ${w.starsRequired}★</span>`}
        </div>`;
      if (unlocked) {
        card.addEventListener('click', () => { Snd.Sfx.ui(); this._showLevelSelect(w.id); });
      } else {
        card.style.cursor = 'default';
      }
      els.worldGrid.appendChild(card);
    }
  }

  _showLevelSelect(worldId) {
    this.curWorld = worldId;
    this._hideAll();
    els.level.hidden = false;
    const w = WORLDS[worldId - 1];
    els.levelTitle.textContent = `World ${w.id} — ${w.name}`;
    els.levelGrid.innerHTML = '';
    const levels = this.game.levels.filter((l) => l.world === worldId);
    for (const l of levels) {
      const unlocked = this.isUnlocked(l.id);
      const stars = this.starsFor(l.id);
      const card = document.createElement('div');
      card.className = 'lvlCard' + (unlocked ? '' : ' locked');
      card.innerHTML = `
        <span class="num">${l.id.split('-')[1]}</span>
        <span class="stars">${'★'.repeat(stars)}<span style="opacity:.3">${'★'.repeat(3 - stars)}</span></span>`;
      if (unlocked) {
        card.addEventListener('click', () => {
          Snd.Sfx.ui();
          this._playLevel(l.id);
        });
      }
      els.levelGrid.appendChild(card);
    }
  }

  _playLevel(levelId) {
    Snd.Sfx.ui();
    this._hideAll();
    els.hud.classList.add('on');
    this._showTut(null);
    this.game.loadLevel(levelId);
  }

  _showSettings() {
    els.settings.hidden = false;
    const s = this.save.settings;
    const list = els.settingsList;
    list.innerHTML = '';

    const addToggle = (label, desc, key, extra) => {
      const row = document.createElement('div');
      row.className = 'settingRow';
      const tgl = document.createElement('div');
      tgl.className = 'switchTgl' + (s[key] ? ' on' : '');
      tgl.addEventListener('click', () => {
        s[key] = !s[key];
        tgl.classList.toggle('on', s[key]);
        this._persist();
        Snd.applySettings(s);
        if (extra) extra();
      });
      row.innerHTML = `<div class="sc">${label}<span class="sd">${desc}</span></div>`;
      row.appendChild(tgl);
      list.appendChild(row);
    };

    addToggle('Music', 'Ambient soundtrack', 'music');
    addToggle('Sound effects', 'Gameplay and UI sounds', 'sfx');
    addToggle('Haptics', 'Vibration feedback', 'haptics');
    addToggle('Left-handed', 'Mirror the controls', 'leftHanded', () => {
      document.body.classList.toggle('lefty', s.leftHanded);
    });
    addToggle('Reduced effects', 'Calmer visuals', 'reducedFx');

    // control size
    const sizeRow = document.createElement('div');
    sizeRow.className = 'settingRow';
    sizeRow.innerHTML = `<div class="sc">Control size<span class="sd">Touch button scale</span></div>`;
    const seg = document.createElement('div');
    seg.className = 'segBtns';
    ['S', 'M', 'L'].forEach((sz) => {
      const b = document.createElement('button');
      b.className = 'btn small' + (s.controlSize === sz ? ' sel' : '');
      b.textContent = sz;
      b.addEventListener('click', () => {
        s.controlSize = sz;
        this._persist();
        document.body.classList.toggle('sizeS', sz === 'S');
        document.body.classList.toggle('sizeL', sz === 'L');
        seg.querySelectorAll('.btn').forEach((x) => x.classList.remove('sel'));
        b.classList.add('sel');
      });
      seg.appendChild(b);
    });
    sizeRow.appendChild(seg);
    list.appendChild(sizeRow);

    // reset progress (two-tap confirm; alert/confirm are blocked in embedded views)
    const resetRow = document.createElement('div');
    resetRow.className = 'settingRow';
    resetRow.innerHTML = `<div class="sc">Reset progress<span class="sd">Clear all stars and unlocks</span></div>`;
    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn small';
    resetBtn.textContent = 'Reset';
    resetBtn.style.background = 'linear-gradient(180deg, rgba(140,40,60,.7), rgba(40,8,16,.9))';
    let confirmAt = 0;
    resetBtn.addEventListener('click', () => {
      const now = Date.now();
      if (now - confirmAt < 3000) {
        resetProgress(this.save);
        this.save = loadSave();
        this._showSettings();
        return;
      }
      confirmAt = now;
      resetBtn.textContent = 'Tap again to confirm';
      setTimeout(() => { resetBtn.textContent = 'Reset'; }, 3000);
    });
    resetRow.appendChild(resetBtn);
    list.appendChild(resetRow);
  }

  _hideSettings() {
    els.settings.hidden = true;
  }

  // ---------------- game callbacks ----------------
  onLevelStart(level) {
    els.lvlLabel.textContent = `${level.id} · ${level.name}`;
    this._showTut(level);
  }

  onSwitch(kind) {
    els.entChip.textContent = kind === 'shadow' ? 'Shadow' : 'Character';
    els.entChip.classList.toggle('shadow', kind === 'shadow');
    els.entChip.classList.toggle('char', kind === 'char');
  }

  onPause() { els.pause.hidden = false; }
  onResume() { els.pause.hidden = true; }
  _hidePause() { els.pause.hidden = true; }
  _hideComplete() { els.complete.hidden = true; }

  onDeath(reason) {
    const map = { void: 'You fell into the void!', laser: 'The laser got you!', hazard: 'That was fatal!' };
    this._showTut({ text: map[reason] || map.hazard, isDeath: true });
  }

  updateHud(time, gems, total, kind) {
    els.timeLabel.textContent = time.toFixed(1) + 's';
    els.gemCount.textContent = `${gems}/${total}`;
    if (kind !== this._lastKind) {
      this._lastKind = kind;
      this.onSwitch(kind);
    }
  }

  onComplete(level, time, stars, gems, total) {
    this.recordResult(level, stars, time, gems);
    els.completeTitle.textContent = stars >= 3 ? 'Perfect!' : 'Level Complete!';
    const sts = els.completeStars.querySelectorAll('.st');
    sts.forEach((st, i) => {
      st.classList.toggle('on', i < stars);
      st.style.transitionDelay = (0.15 + i * 0.22) + 's';
    });
    els.cTime.textContent = time.toFixed(1) + 's';
    els.cGem.textContent = `${gems}/${total}`;
    // next button
    const levels = this.game.levels;
    const i = levels.findIndex((x) => x.id === level.id);
    const next = levels[i + 1];
    els.nextBtn.hidden = !(next && this.isUnlocked(next.id));
    els.complete.hidden = false;
  }

  _showTut(level) {
    if (!level) { els.tut.classList.add('hide'); return; }
    if (level.isDeath) {
      els.tut.textContent = level.text;
      els.tut.classList.remove('hide');
      clearTimeout(this._tutT);
      this._tutT = setTimeout(() => els.tut.classList.add('hide'), 1600);
      return;
    }
    const tips = {
      'W01-L01': 'Move with the joystick. Tap ⤒ to jump. Reach the exit portal!',
      'W01-L02': 'This is your shadow. It can press glowing purple plates. Tap ⇄ to switch!',
      'W01-L03': 'Some plates need the character, some need the shadow. Use both!',
      'W01-L04': 'Stand on the switch to keep the door open — then hurry through!',
      'W02-L01': 'Conveyor belts push you — ride them or fight them. Hop on the moving platform.',
      'W02-L02': 'Moving platforms move on a timer. One plate opens the door.',
      'W02-L03': 'Leave your shadow on the switch to keep the door open while you ride.',
      'W03-L01': 'Lasers harm the character only. A timed switch cuts them off — hurry through!',
      'W03-L02': 'The shadow can glide across gaps and through lasers. Use both routes.',
      'W03-L05': 'Everything at once. Plan each step.',
    };
    const tip = tips[level.id];
    if (tip) {
      els.tut.textContent = tip;
      els.tut.classList.remove('hide');
      clearTimeout(this._tutT);
      this._tutT = setTimeout(() => els.tut.classList.add('hide'), 4200);
    }
  }

  showLevelSelect(worldId) { this._showLevelSelect(worldId); }
}

// storage.js — versioned save data (progress + settings)
const SAVE_KEY = 'shadowshift3d_save_v1';
export const SAVE_VERSION = 2;

// migration map v1 level ids -> v2 ids
const LEGACY_ID_MAP = {
  'w1-1': 'W01-L01', 'w1-2': 'W01-L02', 'w1-3': 'W01-L03', 'w1-4': 'W01-L04',
  'w2-1': 'W02-L01', 'w2-2': 'W02-L02',
  'w3-1': 'W03-L01', 'w3-2': 'W03-L05',
};

export const DEFAULT_SETTINGS = {
  music: true,
  sfx: true,
  haptics: true,
  leftHanded: false,
  controlSize: 'M',      // S | M | L
  reducedFx: false,
};

export function defaultSave() {
  return {
    version: SAVE_VERSION,
    // levels: { [levelId]: { stars: 0..3, gem: bool, best: number(seconds) } }
    levels: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

function migrate(save) {
  if (save.version === 1) {
    const migrated = {};
    for (const [k, v] of Object.entries(save.levels || {})) {
      migrated[LEGACY_ID_MAP[k] || k] = v;
    }
    save.levels = migrated;
    save.version = SAVE_VERSION;
  }
  return save;
}

export function loadSave() {
  let data = null;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && typeof parsed.version === 'number') {
        data = parsed;
      }
    }
  } catch (e) {
    console.warn('save load failed', e);
  }
  if (!data) data = defaultSave();
  else data = migrate(data);
  // ensure settings integrity
  data.settings = Object.assign({}, DEFAULT_SETTINGS, data.settings || {});
  data.levels = data.levels || {};
  return data;
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (e) {
    console.warn('save write failed', e);
  }
}

export function resetProgress(save) {
  Object.keys(save.levels).forEach((k) => delete save.levels[k]);
  writeSave(save);
}

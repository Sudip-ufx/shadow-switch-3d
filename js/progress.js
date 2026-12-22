// progress.js — pure progression/star logic (shared by UI and tests)
import { WORLDS } from './levels.js';

// Star rules (LEVEL.md §13):
//   1 star  — complete the level
//   2 stars — complete under target time
//   3 stars — complete under target time AND collect the optional collectible
export function calculateStars(level, timeSeconds, gemsTaken) {
  const underTime = timeSeconds <= level.par;
  const allGems = gemsTaken >= level.gems.length;
  let stars = 1;
  if (underTime) stars += 1;
  if (underTime && allGems) stars += 1;
  return Math.min(3, stars);
}

export function getStars(save, levelId) {
  const lv = save.levels[levelId];
  return lv ? lv.stars : 0;
}

export function totalStars(save) {
  let s = 0;
  for (const k of Object.keys(save.levels)) s += save.levels[k].stars || 0;
  return s;
}

export function worldStars(save, worldId, levels) {
  let s = 0;
  for (const l of levels) {
    if (l.world === worldId) s += getStars(save, l.id);
  }
  return s;
}

// Level unlock: first level of world 1 always open; otherwise previous level
// must be beaten and the world star threshold met (LEVEL.md progression).
export function isUnlocked(save, levels, levelId) {
  const l = levels.find((x) => x.id === levelId);
  if (!l) return false;
  const i = levels.indexOf(l);
  if (i === 0) return true;
  const prev = levels[i - 1];
  if (getStars(save, prev.id) <= 0) return false;
  const req = WORLDS[l.world - 1].starsRequired;
  if (totalStars(save) < req) return false;
  return true;
}

export function lastUnlockedLevel(save, levels) {
  for (let i = 0; i < levels.length; i++) {
    if (!isUnlocked(save, levels, levels[i].id)) return levels[Math.max(0, i - 1)].id;
  }
  return levels[levels.length - 1].id;
}

// Record a finished run. Never reduces previously earned stars.
export function recordResult(save, level, stars, timeSeconds, gemsTaken) {
  const prev = save.levels[level.id] || { stars: 0, gem: false, best: Infinity };
  save.levels[level.id] = {
    stars: Math.max(prev.stars, stars),
    gem: prev.gem || gemsTaken > 0,
    best: Math.min(prev.best === undefined ? Infinity : prev.best, timeSeconds),
  };
  return save.levels[level.id];
}

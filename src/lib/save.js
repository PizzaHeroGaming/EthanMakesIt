// localStorage save/load + offline progress (runs the real engine silently).

import { gs, DEFAULT_G, pushNotification } from './state.svelte.js';
import { BAL } from './data.js';
import { getMealFreshness } from './stall.js';
import { catchUp } from './engine.js';
import { offlineCapHours } from './prestige.js';
import { fmt, fmtMoney } from './helpers.js';

const SAVE_KEY = 'ethanV4';
export const SAVE_VERSION = 5; // v1.0 "Channel Update"

export function saveGame() {
  try {
    const save = {
      v: SAVE_VERSION,
      G: JSON.parse(JSON.stringify(gs.G)),
      savedAt: Date.now(),
      stallEarned: gs.stallTotalEarned,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (e) {}
}

export function exportSave() {
  saveGame();
  try { return btoa(unescape(encodeURIComponent(localStorage.getItem(SAVE_KEY) || ''))); } catch (e) { return ''; }
}

export function importSave(text) {
  try {
    const raw = decodeURIComponent(escape(atob(text.trim())));
    const save = JSON.parse(raw);
    if (!save.G) return false;
    localStorage.setItem(SAVE_KEY, raw);
    return true;
  } catch (e) { return false; }
}

// Fill in anything an older save is missing, and convert old fields.
function migrate(G, v) {
  const fresh = DEFAULT_G();
  for (const k of Object.keys(fresh)) if (G[k] === undefined) G[k] = fresh[k];
  if (!v || v < 5) {
    // v0.x had a single auto-cook and no channel.
    if (G.activeCookId) G.activeCooks = [G.activeCookId];
    delete G.activeCookId;
    G.lifetime = { subs: G.subs || 0, videos: 0, money: 0, time: 0 };
    // Re-derive xpNeeded for the current XP curve (keeps the player's level).
    let need = BAL.xpStart;
    for (let i = 1; i < G.level; i++) need = Math.floor(need * BAL.xpGrowth);
    G.xpNeeded = need;
    G.xp = Math.min(G.xp, need - 1);
  }
  G.mx = { ...fresh.mx, ...(G.mx || {}) };
  return G;
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return 0;
    const save = JSON.parse(raw);
    if (!save.G) return 0;
    const G = migrate(save.G, save.v);
    gs.G = G;

    // Old meal stock without queue entries.
    if (!G.mealQueue) G.mealQueue = [];
    if (G.mealQueue.length === 0 && G.mealStock > 0) {
      const freshness = getMealFreshness();
      for (let i = 0; i < G.mealStock; i++) G.mealQueue.push({ id: ++gs.mealIdCounter, addedAt: Date.now(), maxAge: freshness });
    }
    const now = Date.now();
    const expired = G.mealQueue.filter((m) => m.addedAt !== null && now - m.addedAt >= m.maxAge).length;
    G.mealQueue = G.mealQueue.filter((m) => m.addedAt === null || now - m.addedAt < m.maxAge);
    G.mealStock = G.mealQueue.length;
    G.mealsSpoiled += expired;

    gs.stallTotalEarned = save.stallEarned || 0;
    gs.loadedVersion = save.v || 4;
    return save.savedAt || Date.now();
  } catch (e) {
    return 0;
  }
}

export function applyOfflineProgress(savedAt) {
  const capSecs = offlineCapHours() * 3600;
  const away = (Date.now() - savedAt) / 1000;
  const secs = Math.min(away, capSecs);
  if (secs < 15) return;
  const G = gs.G;
  const before = { money: G.money, subs: G.subs, views: G.views, videos: G.videosPublished, level: G.level };
  catchUp(secs);
  const mins = Math.floor(secs / 60);
  const timeStr = mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + 'm';
  gs.offlineReport = {
    time: timeStr,
    capped: away > capSecs,
    money: Math.max(0, G.money - before.money),
    subs: Math.max(0, G.subs - before.subs),
    views: Math.max(0, G.views - before.views),
    videos: G.videosPublished - before.videos,
    levels: G.level - before.level,
  };
  pushNotification('⏰ Away ' + timeStr + ': +' + fmtMoney(gs.offlineReport.money) + ', +' + fmt(gs.offlineReport.subs) + ' subs', 'blue');
}

export function doReset() {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem('ethanTutDone');
  } catch (e) {}
  location.reload();
}

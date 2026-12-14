// Action rewards, unlock/milestone checks, purchases (levels, upgrades, staff, training).
// Timing lives in engine.js — actions here just say what happens when a cycle completes.

import { gs, MX_DEFAULT, pushNotification, pushFloat, pulseStat, pushAchievement, pushChatMessage } from './state.svelte.js';
import { makeMessage } from './chat.js';
import {
  ACTIONS, UPGRADES_DEF, MILESTONES_DEF, TITLES, COOK_IDS, MAX_MEAL_STOCK, BAL,
  applyMilestoneRewards, actionLevelMultiplier, actionLevelCost, maxAffordableLevels,
  TRAIN_MAX, TRAIN_COST_GROWTH, TRAIN_SPEED,
} from './data.js';
import { SFX } from './audio.js';
import { applyPrestigeMultipliers, getPrestigeTier } from './prestige.js';
import { stallUnlocked, getMealFreshness } from './stall.js';
import { applySkills } from './skills.js';
import { publishVideo, addFootage, boostNewest } from './channel.js';
import { fmt, fmtMoney } from './helpers.js';

const hasDOM = typeof document !== 'undefined';

function meets(r) {
  const G = gs.G;
  if (r.level && G.level < r.level) return false;
  if (r.subs && G.subs < r.subs) return false;
  if (r.money && G.money < r.money) return false;
  if (r.totalCooks && G.totalCooks < r.totalCooks) return false;
  if (r.totalFilmed && G.totalFilmed < r.totalFilmed) return false;
  if (r.totalEdits && G.totalEdits < r.totalEdits) return false;
  return true;
}

// Once unlocked, an action stays unlocked for the run (subs can't drop, but be safe).
export function isActionUnlocked(a) {
  return gs.prevUnlockedActions.has(a.id) || meets(a.unlockAt);
}

export function isUpgradeUnlocked(u) {
  return meets(u.unlockAt);
}

export function spend(amount) {
  gs.G.money -= amount;
  gs.spentAcc = (gs.spentAcc || 0) + amount;
}

// ── Timing ─────────────────────────────────────────────────────────────────

export function trainLevel(id) {
  return (gs.G.training && gs.G.training[id]) || 0;
}

export function getActionSpeed(a) {
  const mx = gs.G.mx;
  const cat = mx[a.cat] || 1;
  return mx.speed * cat * Math.pow(TRAIN_SPEED, trainLevel(a.id));
}

export function getActionDuration(a) {
  return Math.max(400, a.baseTime / getActionSpeed(a));
}

export function isLooping(id) {
  return COOK_IDS.includes(id) ? gs.G.activeCooks.includes(id) : gs.G.managers.includes(id);
}

// ── Levels ─────────────────────────────────────────────────────────────────

export function getActionLevel(id) {
  return gs.G.actionLevels[id] || 1;
}

export function getActionMultiplier(id) {
  return actionLevelMultiplier(getActionLevel(id));
}

export function resolveBuyQty(action, mode) {
  if (mode === 'x1') return 1;
  if (mode === 'x10') return 10;
  if (mode === 'x100') return 100;
  if (mode === 'max') {
    return Math.max(1, maxAffordableLevels(action.baseLevelCost, getActionLevel(action.id), gs.G.money, gs.G.mx.costDisc));
  }
  return 1;
}

export function getBuyCost(action, qty) {
  return actionLevelCost(action.baseLevelCost, getActionLevel(action.id), qty, gs.G.mx.costDisc);
}

export function buyActionLevels(action, mode = gs.buyMode) {
  if (!action.baseLevelCost) return;
  const qty = resolveBuyQty(action, mode);
  if (qty <= 0) return;
  const cost = getBuyCost(action, qty);
  if (gs.G.money < cost) return;
  spend(cost);
  gs.G.actionLevels[action.id] = getActionLevel(action.id) + qty;
  SFX.upgrade();
}

// Sandbox the action's reward fn to compute per-cycle deltas (display only).
export function previewReward(action) {
  const G = gs.G;
  const sandbox = {
    money: G.money, subs: G.subs, views: G.views, level: G.level,
    xp: G.xp, hype: G.hype, totalCooks: G.totalCooks,
    totalFilmed: G.totalFilmed, totalEdits: G.totalEdits,
    mx: { ...G.mx },
  };
  try { action.reward(sandbox); } catch (e) { return null; }
  const mult = getActionMultiplier(action.id);
  return {
    money: Math.max(0, sandbox.money - G.money) * G.mx.money * mult,
    subs: Math.max(0, sandbox.subs - G.subs) * mult,
    views: Math.max(0, sandbox.views - G.views) * G.mx.view * mult,
    xp: Math.max(0, sandbox.xp - G.xp),
    hype: Math.max(0, sandbox.hype - G.hype) * mult,
  };
}

// ── Completing a cycle ─────────────────────────────────────────────────────

// `times` > 1 batches several completions (offline catch-up / fast loops).
export function collectReward(action, times = 1) {
  const G = gs.G;
  const before = { money: G.money, subs: G.subs, views: G.views, xp: G.xp };

  if (action.cat === 'cook') {
    G.totalCooks += times;
    G.lastDish = action.id;
    const addCount = ((action.stock || 1) + (G.extraMeals || 0)) * times;
    if (G.mealQueue.length < MAX_MEAL_STOCK) {
      const freshness = getMealFreshness();
      const canAdd = Math.min(addCount, MAX_MEAL_STOCK - G.mealQueue.length);
      for (let i = 0; i < canAdd; i++) {
        G.mealQueue.push({ id: ++gs.mealIdCounter, addedAt: stallUnlocked() ? Date.now() : null, maxAge: freshness });
      }
      G.mealStock = G.mealQueue.length;
    }
  }
  if (action.id === 'film_clip') G.totalFilmed += times;
  if (action.id === 'edit_video' || action.id === 'thumbnail') G.totalEdits += times;

  // Action level scales money/subs/views/hype. XP stays unscaled so Chef Level remains a pacing gate.
  const pre = { money: G.money, subs: G.subs, views: G.views, hype: G.hype, xp: G.xp };
  action.reward(G);
  const mult = getActionMultiplier(action.id) * times;
  G.money = pre.money + (G.money - pre.money) * G.mx.money * mult;
  G.subs = pre.subs + (G.subs - pre.subs) * mult;
  G.views = pre.views + (G.views - pre.views) * G.mx.view * mult;
  G.hype = Math.min(100, pre.hype + (G.hype - pre.hype) * getActionMultiplier(action.id) * times);
  G.xp = pre.xp + (G.xp - pre.xp) * times;

  // Production-chain hooks.
  for (let i = 0; i < times; i++) {
    switch (action.publish) {
      case 'footage': if (!addFootage()) i = times; break;
      case 'edit':
        if (G.footage.length) publishVideo({ dish: G.footage.shift() });
        else i = times;
        break;
      case 'thumb': G.thumbCharges = Math.min(G.thumbCap, G.thumbCharges + 1); break;
      case 'promote': boostNewest(); break;
      case 'collab': publishVideo({ mult: 2, label: 'COLLAB' }); break;
      case 'viral': publishVideo({ mult: 5, label: 'STUDIO' }); break;
      case 'tv': publishVideo({ mult: 12, label: 'TV SPECIAL' }); break;
      default: i = times;
    }
  }

  if (hasDOM && !gs.silent) {
    const cardEl = document.getElementById('ac-' + action.id);
    if (cardEl) {
      const rect = cardEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let offset = 0;
      const dm = G.money - before.money, ds = G.subs - before.subs, dv = G.views - before.views, dx = G.xp - before.xp;
      if (dm > 0) { pushFloat('+' + fmtMoney(dm), cx, cy + offset, 'green'); offset += 18; pulseStat('money'); }
      if (ds > 0) { pushFloat('+' + fmt(ds) + ' subs', cx, cy + offset, 'blue'); offset += 18; pulseStat('subs'); }
      if (dv > 0) { pushFloat('+' + fmt(dv) + ' views', cx, cy + offset, 'purple'); offset += 18; pulseStat('views'); }
      if (dx > 0) pushFloat('+' + fmt(dx) + ' XP', cx, cy + offset, 'gold');
    }
    const cycleSec = (action.baseTime || 6000) / 1000;
    if (Math.random() < Math.min(0.35, 0.1 + cycleSec / 60)) pushChatMessage(makeMessage(action.id));
    if (action.cat === 'cook') SFX.cook();
    else if (action.id === 'film_clip') SFX.film();
    else SFX.complete();
  }

  checkLevelUp();
  checkUnlocks();
  checkMilestones();
}

export function checkLevelUp() {
  const G = gs.G;
  let leveled = false;
  while (G.xp >= G.xpNeeded) {
    G.xp -= G.xpNeeded;
    G.level++;
    G.xpNeeded = Math.floor(G.xpNeeded * BAL.xpGrowth);
    leveled = true;
  }
  if (leveled) {
    SFX.levelUp();
    pushNotification('LEVEL UP — now Level ' + G.level + '! +1 skill point', '');
    checkUnlocks();
  }
}

export function getTitle() {
  let t = 'Aspiring Cook';
  for (const [lvl, name] of TITLES) if (gs.G.level >= lvl) t = name;
  const p = gs.G.prestiges > 0 ? ' (x' + gs.G.prestiges + ' Viral)' : '';
  return '★ ' + t + p;
}

export function checkUnlocks() {
  let changed = false;
  ACTIONS.forEach((a) => {
    if (!gs.prevUnlockedActions.has(a.id) && meets(a.unlockAt)) {
      gs.prevUnlockedActions.add(a.id);
      changed = true;
      SFX.unlock();
      pushNotification('🔓 Unlocked: ' + a.name, 'blue');
    }
  });
  if (changed) gs.prevUnlockedActions = new Set(gs.prevUnlockedActions);
}

export function checkMilestones() {
  const G = gs.G;
  MILESTONES_DEF.forEach((m) => {
    if (!G.doneMilestones.includes(m.id) && m.check(G)) {
      G.doneMilestones.push(m.id);
      SFX.milestone();
      pushAchievement(m.name, m.reward);
      reapplyUpgrades();
      if (!gs.silent) for (let i = 0; i < 3; i++) {
        setTimeout(() => pushChatMessage(makeMessage('milestone'), { force: true }), 200 + i * 400);
      }
    }
  });
}

// ── Upgrades ───────────────────────────────────────────────────────────────

export function buyUpgrade(id) {
  const G = gs.G;
  const u = UPGRADES_DEF.find((x) => x.id === id);
  if (!u || G.ownedUpgrades.includes(id) || G.money < u.cost || !isUpgradeUnlocked(u)) return false;
  spend(u.cost);
  G.ownedUpgrades.push(id);
  reapplyUpgrades();
  SFX.upgrade();
  pushNotification('✦ Upgrade: ' + u.name, 'green');
  return true;
}

// Upgrades, milestones and skills are written as `G.mx.sub *= 1.5`, but within a stat they
// ADD (+50%) rather than compound — otherwise income outruns prices and growth goes vertical.
// Prestige upgrades and Fame stay truly multiplicative (applied after).
const ADDITIVE_RAW = new Set(['trend', 'thumb']); // already written as +=
const COMPOUND = new Set(['costDisc']); // discounts compound

function collectBonuses(G, apply) {
  const add = {};
  const raw = { trend: 0, thumb: 0, costDisc: 1 };
  const rec = new Proxy({}, {
    get(_, k) { return k in raw ? raw[k] : 1; },
    set(_, k, v) {
      if (ADDITIVE_RAW.has(k) || COMPOUND.has(k)) raw[k] = v;
      else add[k] = (add[k] || 0) + (v - 1);
      return true;
    },
  });
  const fakeG = new Proxy(G, {
    get(t, k) { return k === 'mx' ? rec : t[k]; },
    set(t, k, v) { t[k] = v; return true; },
  });
  apply(fakeG);
  const mx = MX_DEFAULT();
  for (const k of Object.keys(add)) mx[k] = 1 + add[k];
  mx.trend = raw.trend;
  mx.thumb = raw.thumb;
  mx.costDisc = raw.costDisc;
  return mx;
}

export function reapplyUpgrades() {
  const G = gs.G;
  G.cookSlots = 0;
  G.footageCap = BAL.footageCap;
  G.thumbCap = BAL.thumbCap;
  G.extraMeals = 0;
  G.mx = collectBonuses(G, (g) => {
    g.ownedUpgrades.forEach((id) => {
      const u = UPGRADES_DEF.find((x) => x.id === id);
      if (u) u.effect(g);
    });
    g.doneMilestones.forEach((id) => applyMilestoneRewards(g, id));
    applySkills(g);
  });
  applyPrestigeMultipliers();
  if (G.activeCooks.length > G.cookSlots) {
    const drop = G.activeCooks.splice(G.cookSlots);
    drop.forEach((id) => { if (G.actionTimers[id]) G.actionTimers[id].running = false; });
  }
  if (G.footage.length > G.footageCap) G.footage.length = G.footageCap;
}

// ── Clicking, auto-cooks, staff ────────────────────────────────────────────

export function clickAction(id) {
  if (!gs.G.actionTimers[id]) gs.G.actionTimers[id] = { progress: 0, running: false };
  gs.G.actionTimers[id].running = true;
}

export function setActiveCook(id) {
  const G = gs.G;
  const i = G.activeCooks.indexOf(id);
  if (i !== -1) {
    G.activeCooks.splice(i, 1);
    if (G.actionTimers[id]) G.actionTimers[id].running = false;
    return;
  }
  if (G.cookSlots <= 0) return;
  if (G.activeCooks.length >= G.cookSlots) {
    const old = G.activeCooks.shift();
    if (G.actionTimers[old]) G.actionTimers[old].running = false;
  }
  G.activeCooks.push(id);
  clickAction(id);
}

function staffDiscount() {
  const t = getPrestigeTier('pu_manager_disc');
  return t >= 0 ? Math.pow(0.8, t + 1) : 1;
}

export function getManagerCost(a) {
  return Math.floor(a.managerCost * staffDiscount());
}

export function buyManager(id, free = false) {
  const G = gs.G;
  const a = ACTIONS.find((x) => x.id === id);
  if (!a || !a.managerCost || G.managers.includes(id) || COOK_IDS.includes(id)) return false;
  const cost = free ? 0 : getManagerCost(a);
  if (G.money < cost) return false;
  spend(cost);
  G.managers.push(id);
  SFX.manager();
  pushNotification('🤖 Hired: ' + a.managerName, 'green');
  clickAction(id);
  return true;
}

export function trainCost(a) {
  return Math.floor(a.managerCost * staffDiscount() * Math.pow(TRAIN_COST_GROWTH, trainLevel(a.id) + 1));
}

export function trainStaff(id) {
  const G = gs.G;
  const a = ACTIONS.find((x) => x.id === id);
  if (!a || !G.managers.includes(id) || trainLevel(id) >= TRAIN_MAX) return false;
  const cost = trainCost(a);
  if (G.money < cost) return false;
  spend(cost);
  G.training = { ...G.training, [id]: trainLevel(id) + 1 };
  SFX.upgrade();
  pushNotification('🎓 ' + a.managerName + ' trained to Lv ' + trainLevel(id), 'green');
  return true;
}

// Prestige "Assistant" automation: buy upgrades / hire staff when affordable.
export function autoBuy() {
  const t = getPrestigeTier('pu_autobuy');
  if (t < 0) return;
  const G = gs.G;
  const ups = UPGRADES_DEF.filter((u) => !G.ownedUpgrades.includes(u.id) && isUpgradeUnlocked(u) && G.money >= u.cost)
    .sort((a, b) => a.cost - b.cost);
  for (const u of ups) if (G.money >= u.cost) buyUpgrade(u.id);
  if (t >= 1) {
    ACTIONS.filter((a) => a.managerCost && !COOK_IDS.includes(a.id) && !G.managers.includes(a.id) && isActionUnlocked(a))
      .sort((a, b) => a.managerCost - b.managerCost)
      .forEach((a) => { if (G.money >= getManagerCost(a)) buyManager(a.id); });
  }
}

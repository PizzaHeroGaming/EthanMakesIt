// Prestige ("Go Viral"): Clout Points, Fame, permanent upgrades, run reset.

import { gs, DEFAULT_G, pushNotification, stallSpawnTimer, setStallSpawnTimer } from './state.svelte.js';
import { PRESTIGE_UPGRADES, BAL, START_MONEY, START_SUBS, START_LEVEL, OFFLINE_HOURS, ACTIONS, COOK_IDS } from './data.js';
import { SFX } from './audio.js';

export function getPrestigeTier(id) {
  return gs.G.prestigeUpgrades[id] !== undefined ? gs.G.prestigeUpgrades[id] : -1;
}

export function getViralThreshold() {
  return Math.floor(BAL.viralBase * Math.pow(BAL.viralGrowth, gs.G.prestiges));
}

// Uncapped: 12 CP at the threshold, growing with sqrt of how far past it you push.
export function calcCloutEarned() {
  const G = gs.G;
  const ratio = G.subs / getViralThreshold();
  const fromSubs = 12 * Math.sqrt(ratio);
  const fromRun = G.doneMilestones.length * 0.25 + (G.dealsDone || 0) * 0.1;
  const t = getPrestigeTier('pu_clout');
  const mult = t >= 0 ? 1 + 0.15 * (t + 1) : 1;
  return Math.max(5, Math.floor((fromSubs + fromRun) * mult));
}

// Fame: every Clout Point ever earned is a permanent boost.
export function fameMultiplier() {
  return 1 + BAL.fameBonus * (gs.G.totalCloutEarned || 0);
}

export function applyPrestigeMultipliers() {
  const G = gs.G;
  const t = (id) => getPrestigeTier(id);
  const lvl = (id) => t(id) + 1; // 0 when not bought
  G.mx.speed *= Math.pow(1.15, lvl('pu_speed'));
  G.mx.quality *= Math.pow(1.3, lvl('pu_quality'));
  G.mx.xp *= Math.pow(1.25, lvl('pu_xp_gain'));
  G.mx.sub *= Math.pow(1.2, lvl('pu_sub_gain'));
  G.mx.view *= Math.pow(1.2, lvl('pu_view_gain'));
  G.mx.money *= Math.pow(1.3, lvl('pu_money_gain'));
  G.mx.stall *= Math.pow(1.5, lvl('pu_stall_price'));
  G.mx.catalog *= Math.pow(1.5, lvl('pu_catalog'));
  G.mx.trend += lvl('pu_trend');
  if (lvl('pu_burner') > 0) G.cookSlots = Math.max(G.cookSlots, 1) + lvl('pu_burner');
  const fame = fameMultiplier();
  G.mx.sub *= fame;
  G.mx.view *= fame;
  G.mx.money *= fame;
}

export function applyPrestigeStartBonuses() {
  const G = gs.G;
  const m = getPrestigeTier('pu_start_money');
  if (m >= 0) G.money = START_MONEY[m];
  const s = getPrestigeTier('pu_start_subs');
  if (s >= 0) { G.subs = START_SUBS[s]; G.views = START_SUBS[s] * 25; }
  const l = getPrestigeTier('pu_start_level');
  if (l >= 0) {
    while (G.level < START_LEVEL[l]) { G.level++; G.xpNeeded = Math.floor(G.xpNeeded * BAL.xpGrowth); }
  }
  if (getPrestigeTier('pu_burner') >= 0 && !G.ownedUpgrades.includes('ug_autocook')) G.ownedUpgrades.push('ug_autocook');
  const crew = getPrestigeTier('pu_staff');
  if (crew >= 0) {
    const keep = [2, 4, 6, 9][crew];
    ACTIONS.filter((a) => a.managerCost && !COOK_IDS.includes(a.id))
      .sort((a, b) => a.managerCost - b.managerCost)
      .slice(0, keep)
      .forEach((a) => { if (!G.managers.includes(a.id)) G.managers.push(a.id); });
  }
}

export function getHypeDecayRate() {
  const base = 0.03; // per second
  const tier = getPrestigeTier('pu_hype_decay');
  return tier >= 0 ? base * Math.pow(0.8, tier + 1) : base;
}

export function offlineCapHours() {
  const t = getPrestigeTier('pu_offline');
  return t >= 0 ? OFFLINE_HOURS[t] : 8;
}

function nextCost(pu) {
  const next = getPrestigeTier(pu.id) + 1;
  return next < pu.tiers.length ? pu.tiers[next].cost : null;
}

export function buyPrestigeUpgrade(id, reapply) {
  const pu = PRESTIGE_UPGRADES.find((p) => p.id === id);
  if (!pu) return;
  const cost = nextCost(pu);
  if (cost === null || gs.G.cloutPoints < cost) return;
  gs.G.cloutPoints -= cost;
  gs.G.prestigeUpgrades[id] = getPrestigeTier(id) + 1;
  SFX.upgrade();
  pushNotification('✦ Prestige: ' + pu.name + ' — ' + pu.tiers[getPrestigeTier(id)].effect, 'purple');
  if (reapply) reapply();
}

export function showPrestigeConfirm() {
  gs._pmodCloutSnapshot = gs.G.cloutPoints;
  gs._pmodTotalSnapshot = gs.G.totalCloutEarned || 0;
  gs._pmodPUSnapshot = JSON.parse(JSON.stringify(gs.G.prestigeUpgrades));
  gs._pmodCloutEarned = calcCloutEarned();
  gs._pmodPrestiges = gs.G.prestiges + 1;
  gs.G.cloutPoints += gs._pmodCloutEarned;
  gs.prestigeModalOpen = true;
}

export function buyPrestigeUpgradeModal(id) {
  buyPrestigeUpgrade(id);
}

export function cancelPrestigeModal() {
  gs.G.cloutPoints = gs._pmodCloutSnapshot;
  gs.G.prestigeUpgrades = gs._pmodPUSnapshot;
  gs.prestigeModalOpen = false;
}

export function confirmPrestige(scheduleNextSpawn, reapply) {
  gs.prestigeModalOpen = false;
  const prev = gs._pmodPrestiges;
  const keep = {
    prestigeUpgrades: { ...gs.G.prestigeUpgrades },
    cloutPoints: gs.G.cloutPoints,
    totalCloutEarned: (gs._pmodTotalSnapshot || 0) + gs._pmodCloutEarned,
    lifetime: { ...gs.G.lifetime, time: (gs.G.lifetime.time || 0) },
    bestRun: gs.G.bestRun,
  };
  const runTime = gs.G.runTime;

  gs.G = DEFAULT_G();
  gs.G.prestiges = prev;
  Object.assign(gs.G, keep);
  if (!gs.G.bestRun || runTime < gs.G.bestRun) gs.G.bestRun = runTime;

  gs.stallCustomers = [];
  gs.stallTotalEarned = 0;
  gs.custIdCounter = 0;
  if (stallSpawnTimer) { clearTimeout(stallSpawnTimer); setStallSpawnTimer(null); }
  if (scheduleNextSpawn) scheduleNextSpawn();

  gs.prevUnlockedActions = new Set();
  gs.prevUnlockedUpgrades = new Set();
  applyPrestigeStartBonuses();
  if (reapply) reapply();
  gs.G.managers.forEach((id) => { gs.G.actionTimers[id] = { progress: 0, running: true }; });

  SFX.viral();
  pushNotification('★★★ WENT VIRAL! Prestige #' + prev + ' — Fame now ×' + fameMultiplier().toFixed(2), '');
}

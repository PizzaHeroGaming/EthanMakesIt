// One clock for everything. advance(dt) moves the whole game forward by dt seconds:
// action timers, hype, the video library, trends and deals. The live game calls it every
// frame; offline progress and the balance simulator (sim.js) call it in bigger steps.

import { gs } from './state.svelte.js';
import { ACTIONS } from './data.js';
import { collectReward, getActionDuration, isActionUnlocked, isLooping, checkMilestones, checkUnlocks, autoBuy } from './actions.js';
import { tickLibrary, tickTrend, tickDeals } from './channel.js';
import { getHypeDecayRate } from './prestige.js';

let lastG = null;
let lastMoney = 0;
let lastSubs = 0;
let lastViews = 0;
let slowAcc = 0;

function trackRates(h) {
  const G = gs.G;
  if (lastG !== G) { lastG = G; lastMoney = G.money; lastSubs = G.subs; lastViews = G.views; gs.spentAcc = 0; gs.windfallAcc = 0; return; }
  const gain = G.money - lastMoney + (gs.spentAcc || 0);
  const windfall = gs.windfallAcc || 0;
  gs.spentAcc = 0;
  gs.windfallAcc = 0;
  if (gain > 0) { G.runMoney += gain; G.lifetime.money = (G.lifetime.money || 0) + gain; }
  const ds = Math.max(0, G.subs - lastSubs);
  const dv = Math.max(0, G.views - lastViews);
  G.lifetime.subs = (G.lifetime.subs || 0) + ds;
  const a = Math.min(1, h / 15);
  G.incomeRate = G.incomeRate * (1 - a) + (Math.max(0, gain - windfall) / h) * a;
  G.subsRate = G.subsRate * (1 - a) + (ds / h) * a;
  G.viewsRate = G.viewsRate * (1 - a) + (dv / h) * a;
  lastMoney = G.money; lastSubs = G.subs; lastViews = G.views;
}

function step(h) {
  const G = gs.G;
  for (const a of ACTIONS) {
    const st = G.actionTimers[a.id];
    if (!st || !st.running || !isActionUnlocked(a)) continue;
    st.progress += (h * 1000) / getActionDuration(a);
    if (st.progress >= 1) {
      if (isLooping(a.id)) {
        const n = Math.floor(st.progress);
        st.progress -= n;
        collectReward(a, n);
      } else {
        st.progress = 0;
        st.running = false;
        collectReward(a, 1);
      }
    }
  }
  G.hype = Math.max(0, G.hype - getHypeDecayRate() * h);
  if (G.hype > 25 && G.totalEdits > 0) G.subs += (G.hype / 100) * G.mx.sub * 0.2 * h;
  tickLibrary(h);
  tickTrend(h);
  tickDeals(h);
  G.runTime += h;
  G.lifetime.time = (G.lifetime.time || 0) + h;
  trackRates(h);
  slowAcc += h;
  if (slowAcc >= 1) {
    slowAcc = 0;
    autoBuy();
    checkMilestones();
    checkUnlocks();
  }
}

// Advance by dt seconds, sub-stepping so long gaps stay accurate enough.
export function advance(dt, maxStep = 1) {
  let left = dt;
  while (left > 1e-6) {
    const h = Math.min(maxStep, left);
    step(h);
    left -= h;
  }
}

// Silent catch-up for offline time / backgrounded tabs. Returns seconds simulated.
export function catchUp(seconds) {
  if (seconds <= 0) return 0;
  const maxStep = Math.max(1, seconds / 4000);
  gs.silent = true;
  try { advance(seconds, maxStep); } finally { gs.silent = false; }
  return seconds;
}

// Live loop: rAF for smooth bars, plus a 1s interval so background tabs keep ticking.
export function startLoop() {
  let last = Date.now();
  let raf = 0;
  function frame() {
    const now = Date.now();
    const dt = (now - last) / 1000;
    last = now;
    if (dt <= 0) return;
    if (dt > 3) catchUp(dt);
    else advance(dt, 0.25);
  }
  function rafLoop() { frame(); raf = requestAnimationFrame(rafLoop); }
  raf = requestAnimationFrame(rafLoop);
  const iv = setInterval(() => { if (Date.now() - last > 900) frame(); }, 1000);
  return () => { cancelAnimationFrame(raf); clearInterval(iv); };
}

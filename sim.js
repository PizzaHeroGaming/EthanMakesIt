// Balance simulator. Runs the REAL game logic (src/lib/*) headless with a scripted player,
// so tuning numbers here means tuning the actual game.
//
//   node sim.js            # 1 run, active player
//   node sim.js 5          # 5 consecutive runs (prestiging between them)
//   node sim.js 3 idle     # lazier player: re-clicks manual actions every 20s, skips deals/stall

globalThis.$state = (x) => x;
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const { gs } = await import('./src/lib/state.svelte.js');
const D = await import('./src/lib/data.js');
const A = await import('./src/lib/actions.js');
const P = await import('./src/lib/prestige.js');
const S = await import('./src/lib/skills.js');
const C = await import('./src/lib/channel.js');
const { advance } = await import('./src/lib/engine.js');
const { fmt, fmtMoney } = await import('./src/lib/helpers.js');

const RUNS = Number(process.argv[2] || 1);
const IDLE = process.argv[3] === 'idle';
const CLICK_GAP = IDLE ? 20 : 2; // seconds between player re-clicks of manual actions
const MAX_RUN_SECS = 6 * 3600;

gs.silent = true;
const tfmt = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h${String(m).padStart(2, '0')}m` : `${m}m${String(Math.floor(s % 60)).padStart(2, '0')}s`; };

const SKILL_ORDER = ['sk_plating', 'sk_adsense', 'sk_steady', 'sk_jumpcut', 'sk_knife', 'sk_taste', 'sk_story', 'sk_longtail', 'sk_negotiate',
  'sk_clickbait', 'sk_signature', 'sk_hustle', 'sk_luck', 'sk_burner', 'sk_mogul', 'sk_haggle', 'sk_batch', 'sk_stall'];

function player(t, lastClick) {
  const G = gs.G;
  // Upgrades: cheapest affordable first.
  D.UPGRADES_DEF.filter((u) => !G.ownedUpgrades.includes(u.id) && A.isUpgradeUnlocked(u)).sort((a, b) => a.cost - b.cost)
    .forEach((u) => { if (G.money >= u.cost) A.buyUpgrade(u.id); });
  // Staff
  D.ACTIONS.filter((a) => a.managerCost && !D.COOK_IDS.includes(a.id) && !G.managers.includes(a.id) && A.isActionUnlocked(a))
    .sort((a, b) => a.managerCost - b.managerCost)
    .forEach((a) => { if (G.money >= A.getManagerCost(a) * 1.0) A.buyManager(a.id); });
  // Auto-cooks: highest-dish recipes (prefer trending) in the available slots.
  const cooks = D.ACTIONS.filter((a) => a.cat === 'cook' && A.isActionUnlocked(a)).sort((a, b) => b.dish - a.dish);
  if (G.trend && !process.env.NOTREND) { const i = cooks.findIndex((a) => a.id === G.trend.dish); if (i > 0) cooks.unshift(cooks.splice(i, 1)[0]); }
  const want = cooks.slice(0, G.cookSlots).map((a) => a.id);
  if (G.cookSlots > 0 && want.join() !== G.activeCooks.join()) {
    [...G.activeCooks].forEach((id) => { if (!want.includes(id)) A.setActiveCook(id); });
    want.forEach((id) => { if (!G.activeCooks.includes(id)) A.setActiveCook(id); });
  }
  // Manual clicking of everything not automated.
  if (t - lastClick.t >= CLICK_GAP) {
    lastClick.t = t;
    for (const a of D.ACTIONS) {
      if (!A.isActionUnlocked(a) || A.isLooping(a.id)) continue;
      if (a.cat === 'cook' && G.cookSlots > 0 && G.activeCooks.length >= G.cookSlots) continue;
      // With no auto-cook yet, cook the trending/best dish by hand.
      if (a.cat === 'cook' && G.cookSlots === 0 && a.id !== (want[0] || cooks[0]?.id)) continue;
      A.clickAction(a.id);
    }
  }
  // Skills
  for (const id of SKILL_ORDER) { const s = D.SKILLS.find((x) => x.id === id); while (S.canLearn(s)) S.learnSkill(id, A.reapplyUpgrades); }
  // Levels: spend up to 60% of cash on the action with best (reward/cost), max-buy style.
  const budget = G.money * 0.6;
  let best = null, bestScore = 0;
  for (const a of D.ACTIONS) {
    if (!A.isActionUnlocked(a) || !a.baseLevelCost) continue;
    const cost = A.getBuyCost(a, 1);
    if (cost > budget) continue;
    const pr = A.previewReward(a) || {};
    const val = (pr.money || 0) + (pr.subs || 0) * 0.5 + (a.publish ? 5 : 0) + (a.cat === 'cook' ? 2 : 0);
    const score = (val / (A.getActionDuration(a) / 1000)) / cost;
    if (score > bestScore) { bestScore = score; best = a; }
  }
  if (best && !process.env.NOLEVELS) A.buyActionLevels(best, 'max');
  // Staff training when it's cheap relative to cash.
  for (const id of G.managers) { const a = D.ACTIONS.find((x) => x.id === id); if (A.trainCost(a) < G.money * 0.1) A.trainStaff(id); }
  // Deals + stall (active only)
  if (!IDLE && !process.env.NODEALS && !G.activeDeal && G.deals.length) {
    const ok = G.deals.find((d) => d.type !== 'serve') || G.deals[0];
    C.acceptDeal(ok.id);
  }
}

function serveStall(t) {
  const G = gs.G;
  if (IDLE || !G.mealQueue.length) return;
  if (Math.floor(t) % 4 !== 0) return;
  G.mealQueue.shift(); G.mealStock = G.mealQueue.length; G.totalMealsServed++;
  // price formula mirrors stall.js
  const dish = G.lastDish ? D.DISH[G.lastDish].dish : 1;
  G.money += (2 + G.level * 1.8 + dish * 2) * (1 + G.hype / 100 * 0.6) * G.mx.money * G.mx.stall;
  C.dealEvent('serve');
}

for (let run = 1; run <= RUNS; run++) {
  const marks = {}; const mark = (k) => { if (!(k in marks)) marks[k] = gs.G.runTime; };
  const lastClick = { t: -99 };
  A.reapplyUpgrades();
  let t = 0;
  const thr = P.getViralThreshold();
  while (t < MAX_RUN_SECS) {
    player(t, lastClick);
    advance(1, 0.5);
    serveStall(t);
    t += 1;
    const G = gs.G;
    for (const s of [1e3, 1e4, 1e5, 1e6]) if (G.subs >= s) mark('subs ' + fmt(s));
    for (const l of [5, 10, 15, 20, 25]) if (G.level >= l) mark('L' + l);
    if (G.cookSlots > 0) mark('autocook');
    if (process.env.TL && t % Number(process.env.TL) === 0) {
      const q = G.videos.length ? G.videos.slice(0, 5).reduce((a, v) => a + v.q, 0) / Math.min(5, G.videos.length) : 0;
      console.log(`  t=${tfmt(t)} L${G.level} subs ${fmt(G.subs)} $${fmt(G.money)} vids ${G.videosPublished} q~${fmt(q)} lib ${fmt(G.libRate.views)}v/s ${fmt(G.libRate.subs)}s/s act$ ${fmt(G.incomeRate)}/s | mx q${G.mx.quality.toFixed(1)} v${G.mx.view.toFixed(1)} s${G.mx.sub.toFixed(1)} m${G.mx.money.toFixed(1)} spd${G.mx.speed.toFixed(1)} rpm${G.mx.rpm.toFixed(1)} | ups ${G.ownedUpgrades.length}`);
    }
    if (process.env.DUMP && t === Number(process.env.DUMP)) {
      const fs = await import('node:fs');
      fs.writeFileSync(process.env.DUMPFILE || 'save-dump.json', JSON.stringify({ v: 5, G: JSON.parse(JSON.stringify(G)), savedAt: Date.now(), stallEarned: 0 }));
      console.log('  dumped save at ' + tfmt(t));
    }
    if (G.subs >= thr) break;
  }
  const G = gs.G;
  const clout = P.calcCloutEarned();
  console.log(`\n=== RUN ${run} ${IDLE ? '(idle)' : '(active)'} — ${G.subs >= thr ? 'VIRAL' : 'timeout'} at ${tfmt(t)}  (target ${fmt(thr)} subs)`);
  console.log('  marks: ' + Object.entries(marks).map(([k, v]) => `${k}@${tfmt(v)}`).join('  '));
  console.log(`  L${G.level}  money ${fmtMoney(G.money)} (run ${fmtMoney(G.runMoney)})  views ${fmt(G.views)}  videos ${G.videosPublished} (hits ${G.hitVideos}, trend ${G.trendVideos})  deals ${G.dealsDone}`);
  console.log(`  upgrades ${G.ownedUpgrades.length}/${D.UPGRADES_DEF.length}  staff ${G.managers.length}  milestones ${G.doneMilestones.length}/${D.MILESTONES_DEF.length}  skills ${S.skillPointsSpent()}  slots ${G.cookSlots}`);
  console.log(`  library: ${fmt(G.libRate.views)} views/s, ${fmt(G.libRate.subs)} subs/s, ${fmtMoney(G.libRate.money)}/s   income ${fmtMoney(G.incomeRate)}/s   subsRate ${fmt(G.subsRate)}/s`);
  console.log(`  clout earned: ${clout}`);
  if (process.env.BREAK) {
    const rows = D.ACTIONS.filter((a) => A.isActionUnlocked(a) && (A.isLooping(a.id) || a.cat !== 'cook')).map((a) => { const p = A.previewReward(a) || {}; const d = A.getActionDuration(a) / 1000; return [a.id, (p.money || 0) / d, (p.subs || 0) / d, A.getActionLevel(a.id)]; });
    rows.sort((x, y) => y[1] - x[1]);
    console.log('  $/s: ' + rows.slice(0, 6).map((r) => `${r[0]}(L${r[3]}) ${fmtMoney(r[1])}`).join(', '));
    rows.sort((x, y) => y[2] - x[2]);
    console.log('  subs/s: ' + rows.slice(0, 6).map((r) => `${r[0]} ${fmt(r[2])}`).join(', '));
  }
  if (run === RUNS) break;
  // Prestige: spend CP greedily on cheapest tiers.
  P.showPrestigeConfirm();
  for (;;) {
    const opts = D.PRESTIGE_UPGRADES.map((pu) => ({ pu, n: P.getPrestigeTier(pu.id) + 1 }))
      .filter(({ pu, n }) => n < pu.tiers.length && pu.tiers[n].cost <= gs.G.cloutPoints)
      .sort((a, b) => a.pu.tiers[a.n].cost - b.pu.tiers[b.n].cost);
    if (!opts.length) break;
    P.buyPrestigeUpgrade(opts[0].pu.id);
  }
  P.confirmPrestige(null, A.reapplyUpgrades);
  console.log(`  → prestige ${gs.G.prestiges}: fame ×${P.fameMultiplier().toFixed(2)}, CP left ${gs.G.cloutPoints}, tiers ${JSON.stringify(gs.G.prestigeUpgrades)}`);
}
process.exit(0);

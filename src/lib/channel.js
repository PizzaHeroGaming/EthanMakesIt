// The channel: video library (long-tail passive income), trending dishes, brand deals.
// Everything here is pure game logic over gs.G so the simulator can run it headless.

import { gs, pushNotification, pushChatMessage } from './state.svelte.js';
import { BAL, DISH, ACTIONS, COOK_IDS, VIDEO_TITLES, DEAL_BRANDS } from './data.js';
import { makeMessage } from './chat.js';
import { SFX } from './audio.js';
import { fmt, fmtMoney } from './helpers.js';
import { getPrestigeTier } from './prestige.js';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function isUnlockedCook(id) {
  const a = ACTIONS.find((x) => x.id === id);
  return a && gs.G.level >= (a.unlockAt.level || 1);
}

export function unlockedDishes() {
  return COOK_IDS.filter(isUnlockedCook);
}

// ── Video library ──────────────────────────────────────────────────────────

export function catalogFloor() {
  return Math.min(0.5, BAL.catalogFloor * gs.G.mx.catalog);
}

export function trendMultiplier() {
  return BAL.trendMult + gs.G.mx.trend;
}

export function thumbMultiplier(charges) {
  return 1 + charges * (BAL.thumbBonus + gs.G.mx.thumb);
}

// Rough quality preview for the UI (no luck / hit roll).
export function expectedQuality(dishId, mult = 1) {
  const G = gs.G;
  const d = DISH[dishId || G.lastDish || 'cook_eggs'];
  const trend = G.trend && G.trend.dish === d.id ? trendMultiplier() : 1;
  return d.dish * G.mx.quality * thumbMultiplier(G.thumbCharges) * trend * (1 + G.hype / 200) * mult;
}

export function publishVideo(opts = {}) {
  const G = gs.G;
  const dishId = opts.dish || G.lastDish || 'cook_eggs';
  const d = DISH[dishId];
  const charges = G.thumbCharges;
  const trending = !!(G.trend && G.trend.dish === dishId);
  const hit = Math.random() < BAL.hitChance * G.mx.hit;
  const luck = rand(0.7, 1.3);
  const q = d.dish * G.mx.quality * thumbMultiplier(charges) * (trending ? trendMultiplier() : 1)
    * (1 + G.hype / 200) * luck * (hit ? BAL.hitMult : 1) * (opts.mult || 1);
  G.thumbCharges = 0;

  const short = d.name.replace(/^Cook /, '');
  let title = pick(VIDEO_TITLES).replaceAll('{dish}', short);
  if (opts.label) title = opts.label + ': ' + title;
  const v = { id: ++G.videoSeq, title, dish: dishId, q, t: 0, views: 0, hit, trend: trending, thumbs: charges };
  G.videos.unshift(v);
  while (G.videos.length > BAL.libraryMax) {
    const old = G.videos.pop();
    G.catalogQ += old.q;
  }
  G.videosPublished++;
  G.lifetime.videos++;
  if (hit) G.hitVideos++;
  if (trending) G.trendVideos++;

  if (hit) {
    pushNotification('💥 "' + title + '" is blowing up!', 'purple');
    SFX.milestone();
    if (!gs.silent) for (let i = 0; i < 2; i++) setTimeout(() => pushChatMessage(makeMessage('hit'), { force: true }), 300 + i * 500);
  } else if (trending) {
    pushNotification('📈 Trending video published: ' + short, 'gold');
    if (Math.random() < 0.6) pushChatMessage(makeMessage('trend'));
  }
  dealEvent('publish', { dish: dishId, trending });
  return v;
}

// Promote re-boosts the newest video: knocks its age back so fresh views return.
export function boostNewest() {
  const v = gs.G.videos[0];
  if (v) v.t = Math.max(0, v.t - BAL.videoHalfLife * 0.75);
}

export function addFootage() {
  const G = gs.G;
  if (G.footage.length >= G.footageCap) return false;
  G.footage.push(G.lastDish || 'cook_eggs');
  return true;
}

export function videoRate(v, fl = catalogFloor()) {
  return v.q * BAL.videoViewsPerQuality * (fl + (1 - fl) / (1 + v.t / BAL.videoHalfLife));
}

// Advance the library by dt seconds. Returns nothing; writes G and G.libRate.
export function tickLibrary(dt) {
  const G = gs.G;
  const fl = catalogFloor();
  const k = BAL.videoViewsPerQuality;
  let rate = G.catalogQ * k * fl;
  for (const v of G.videos) {
    const r = videoRate(v, fl);
    rate += r;
    v.views += r * dt * G.mx.view;
    v.t += dt;
  }
  const viewsPerSec = rate * G.mx.view;
  const subsPerSec = viewsPerSec * BAL.subsPerView * G.mx.sub;
  const moneyPerSec = (viewsPerSec / 1000) * BAL.rpm * G.mx.rpm * G.mx.money;
  G.views += viewsPerSec * dt;
  G.subs += subsPerSec * dt;
  G.money += moneyPerSec * dt;
  G.libRate = { views: viewsPerSec, subs: subsPerSec, money: moneyPerSec };

  const top = G.videos.reduce((b, v) => (!b || v.views > b.views ? v : b), null);
  if (top && (!G.bestVideo || top.views > G.bestVideo.views)) G.bestVideo = { title: top.title, views: top.views };
}

// ── Trends ─────────────────────────────────────────────────────────────────

export function tickTrend(dt) {
  const G = gs.G;
  if (G.videosPublished < 1) return; // trends start once the channel exists
  if (G.trend) G.trend.left -= dt;
  if (!G.trend || G.trend.left <= 0) {
    const pool = unlockedDishes().filter((id) => !G.trend || id !== G.trend.dish);
    const dish = pick(pool.length ? pool : unlockedDishes());
    G.trend = { dish, left: BAL.trendEvery };
    pushNotification('📈 Trending now: ' + DISH[dish].name + ' — trending videos get ×' + trendMultiplier().toFixed(1) + ' quality', 'gold');
    if (Math.random() < 0.5) pushChatMessage(makeMessage('trend'));
  }
}

// ── Brand deals ────────────────────────────────────────────────────────────
// Offers refresh every few minutes. One active deal at a time.

const DEAL_TYPES = ['publish', 'publishDish', 'trend', 'subs', 'views', 'serve'];

function stallOpen() {
  const tier = getPrestigeTier('pu_stall_unlock');
  const threshold = tier >= 0 ? [5, 2, 1][tier] : 10;
  return gs.G.totalCooks >= threshold;
}

function makeDeal() {
  const G = gs.G;
  let types = DEAL_TYPES.filter((t) => t !== 'serve' || stallOpen());
  if (G.videosPublished < 3) types = types.filter((t) => t === 'publish' || t === 'subs');
  const type = pick(types);
  const time = Math.round(rand(4, 8)) * 60;
  const d = { id: Math.random().toString(36).slice(2, 9), brand: pick(DEAL_BRANDS), type, time };
  const subsRate = Math.max(0.2, G.subsRate || 0);
  const viewsRate = Math.max(2, G.viewsRate || 0);
  if (type === 'publish') d.target = Math.round(rand(3, 7) * Math.max(1, time / 300));
  if (type === 'publishDish') { d.dish = pick(unlockedDishes()); d.target = Math.round(rand(2, 4)); }
  if (type === 'trend') d.target = Math.round(rand(2, 3));
  if (type === 'subs') d.target = Math.max(20, Math.round(subsRate * time * rand(1.2, 1.6)));
  if (type === 'views') d.target = Math.max(200, Math.round(viewsRate * time * rand(1.2, 1.6)));
  if (type === 'serve') d.target = Math.round(rand(8, 16) * time / 300);
  // Harder asks pay more.
  d.weight = { publish: 1, publishDish: 1.3, trend: 1.6, subs: 1.2, views: 1.1, serve: 1 }[type] * rand(0.9, 1.2);
  return d;
}

export function dealText(d) {
  const dish = d.dish ? DISH[d.dish].name : '';
  return {
    publish: `Publish ${d.target} videos`,
    publishDish: `Publish ${d.target} videos featuring ${dish}`,
    trend: `Publish ${d.target} trending videos`,
    subs: `Gain ${fmt(d.target)} subscribers`,
    views: `Get ${fmt(d.target)} views`,
    serve: `Serve ${d.target} stall customers`,
  }[d.type];
}

// Reward scales with how fast you're earning right now, so deals stay relevant all run.
export function dealReward(d) {
  const G = gs.G;
  const base = Math.max(40 + G.level * 15, (G.incomeRate || 0) * d.time * 0.8);
  return base * d.weight * G.mx.deal;
}

export function dealProgress(d) {
  const G = gs.G;
  if (d.type === 'subs') return Math.max(0, G.subs - d.startSubs);
  if (d.type === 'views') return Math.max(0, G.views - d.startViews);
  return d.progress || 0;
}

export function acceptDeal(id) {
  const G = gs.G;
  if (G.activeDeal) return;
  const i = G.deals.findIndex((d) => d.id === id);
  if (i === -1) return;
  const d = G.deals.splice(i, 1)[0];
  G.activeDeal = { ...d, left: d.time, progress: 0, startSubs: G.subs, startViews: G.views, reward: dealReward(d) };
  SFX.upgrade();
  pushNotification('✍️ Signed with ' + d.brand + ': ' + dealText(d), 'blue');
}

export function abandonDeal() {
  if (!gs.G.activeDeal) return;
  pushNotification('Deal dropped — ' + gs.G.activeDeal.brand + ' is disappointed.', '');
  gs.G.activeDeal = null;
}

export function dealEvent(kind, info = {}) {
  const d = gs.G.activeDeal;
  if (!d) return;
  if (kind === 'publish') {
    if (d.type === 'publish') d.progress++;
    if (d.type === 'publishDish' && info.dish === d.dish) d.progress++;
    if (d.type === 'trend' && info.trending) d.progress++;
  }
  if (kind === 'serve' && d.type === 'serve') d.progress++;
}

export function tickDeals(dt) {
  const G = gs.G;
  if (G.videosPublished < 1 && G.dealsDone === 0) return; // first deal offers appear after the first video
  G.dealRefresh -= dt;
  if (G.deals.length === 0 || G.dealRefresh <= 0) {
    G.deals = [makeDeal(), makeDeal(), makeDeal()];
    G.dealRefresh = 300;
  }
  if (!G.activeDeal && getPrestigeTier('pu_autobuy') >= 2 && G.deals.length) acceptDeal(G.deals[0].id);
  const d = G.activeDeal;
  if (!d) return;
  d.left -= dt;
  if (dealProgress(d) >= d.target) {
    G.money += d.reward;
    gs.windfallAcc = (gs.windfallAcc || 0) + d.reward; // excluded from incomeRate (no feedback loop)
    G.hype = Math.min(100, G.hype + 20);
    G.dealsDone++;
    G.activeDeal = null;
    SFX.milestone();
    pushNotification('💰 Deal complete! ' + d.brand + ' paid ' + fmtMoney(d.reward), 'green');
    pushChatMessage(makeMessage('sponsorship'), { force: true });
  } else if (d.left <= 0) {
    G.hype = Math.max(0, G.hype - 10);
    G.activeDeal = null;
    pushNotification('⌛ Deal expired — ' + d.brand + ' walked.', '');
  }
}

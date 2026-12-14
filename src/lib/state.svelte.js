/* global $state */
// Reactive game state using Svelte 5 runes.
// Components that read gs.G.money etc. re-render automatically on change.

export function MX_DEFAULT() {
  return {
    xp: 1, sub: 1, view: 1, speed: 1, money: 1,
    quality: 1, rpm: 1, catalog: 1, trend: 0, thumb: 0, hit: 1, deal: 1, stall: 1,
    cook: 1, film: 1, edit: 1, biz: 1, costDisc: 1,
  };
}

export function DEFAULT_G() {
  return {
    money: 0,
    subs: 0,
    views: 0,
    level: 1,
    xp: 0,
    xpNeeded: 220,
    hype: 0,
    prestiges: 0,
    totalCooks: 0,
    totalFilmed: 0,
    totalEdits: 0,
    totalMealsServed: 0,
    mealStock: 0,
    mealsSpoiled: 0,
    tick: 0,
    mx: MX_DEFAULT(),
    mealQueue: [],
    ownedUpgrades: [],
    doneMilestones: [],
    managers: [],
    prestigeUpgrades: {},
    cloutPoints: 0,
    totalCloutEarned: 0,
    activeCooks: [], // recipe ids on auto-loop (max = cookSlots)
    stallWasUnlocked: false,
    actionTimers: {},
    actionLevels: {}, // action id -> level (default 1)
    // Derived each reapply (not meaningful in saves, but harmless):
    cookSlots: 0,
    footageCap: 5,
    thumbCap: 3,
    extraMeals: 0,
    // Production chain
    lastDish: null, // recipe id of the most recently cooked dish
    footage: [], // recipe ids waiting to be edited
    thumbCharges: 0,
    // Video library
    videos: [], // {id, title, dish, q, t (age secs), views, hit, trend}
    catalogQ: 0, // summed quality of videos merged into the back catalog
    libRate: { views: 0, subs: 0, money: 0 },
    subsRate: 0,
    viewsRate: 0,
    videoSeq: 0,
    videosPublished: 0,
    hitVideos: 0,
    trendVideos: 0,
    bestVideo: null, // {title, views}
    // Trends & deals
    trend: null, // {dish, left}
    deals: [], // offered deals
    activeDeal: null,
    dealRefresh: 0, // secs until offers refresh
    dealsDone: 0,
    // Skills
    skills: {}, // skill id -> rank
    // Staff training: action id -> level
    training: {},
    // Run stats
    runMoney: 0,
    runTime: 0,
    incomeRate: 0, // EMA $/s (engine-tracked)
    lifetime: { subs: 0, videos: 0, money: 0, time: 0 },
  };
}

export const gs = $state({
  G: DEFAULT_G(),

  // Non-persistent UI state
  silent: false,
  offlineReport: null,
  loadedVersion: 5,
  spentAcc: 0,
  windfallAcc: 0,
  _pmodTotalSnapshot: 0, // true during offline catch-up: suppress floats/chat/sfx
  currentTab: 'actions',
  ethanBob: 0,
  ethanBobDir: 1,

  // Unlock tracking
  prevUnlockedActions: new Set(),
  prevUnlockedUpgrades: new Set(),

  // Income tracker
  incomeBaseline: 0,
  incomeBaselineTime: Date.now(),
  smoothedIncome: 0,

  // Stall
  stallCustomers: [],
  custIdCounter: 0,
  stallTotalEarned: 0,
  mealIdCounter: 0,

  // Tutorial
  tutStep: 0,

  // Ticker
  tickIdx: 0,

  // Buy-amount mode for action levels
  buyMode: (() => { try { return localStorage.getItem('ethanBuyMode') || 'x1'; } catch (e) { return 'x1'; } })(),

  // Prestige modal snapshots
  _pmodCloutSnapshot: 0,
  _pmodPUSnapshot: {},
  _pmodPrestiges: 0,
  _pmodCloutEarned: 0,
  prestigeModalOpen: false,

  // Theme
  theme: (() => { try { return localStorage.getItem('ethanTheme') || 'dark'; } catch (e) { return 'dark'; } })(),

  // Menu / overlays
  menuOpen: false,
  menuResetConfirmOpen: false,
  sidebarResetConfirmOpen: false,
  tutorialOpen: true,

  // Notifications & floating numbers
  notifications: [], // {id, msg, cls}
  floats: [], // {id, x, y, text, cls}
  achievements: [], // {id, name, reward} — big center popups for milestones
  pulses: {}, // map of stat key -> timestamp (for counter scale-punch)

  // Live chat feed
  chatMessages: [], // {id, name, color, text, vip}
});

// Animation-frame timers live outside the reactive state.
export const activeTimers = {};
export let stallSpawnTimer = null;
export function setStallSpawnTimer(t) { stallSpawnTimer = t; }
export function getStallSpawnTimer() { return stallSpawnTimer; }

let nextNotifId = 1;
let nextFloatId = 1;

export function pushNotification(msg, cls = '') {
  if (gs.silent) return;
  const id = nextNotifId++;
  gs.notifications.push({ id, msg, cls });
  setTimeout(() => {
    const i = gs.notifications.findIndex((n) => n.id === id);
    if (i !== -1) gs.notifications.splice(i, 1);
  }, 3200);
}

export function pushFloat(text, x, y, cls = 'green') {
  if (gs.silent) return;
  const id = nextFloatId++;
  gs.floats.push({ id, x, y, text, cls });
  setTimeout(() => {
    const i = gs.floats.findIndex((f) => f.id === id);
    if (i !== -1) gs.floats.splice(i, 1);
  }, 1100);
}

export function pulseStat(key) {
  if (gs.silent) return;
  gs.pulses[key] = Date.now();
}

let nextAchId = 1;
export function pushAchievement(name, reward) {
  if (gs.silent) return;
  const id = nextAchId++;
  gs.achievements.push({ id, name, reward });
  setTimeout(() => {
    const i = gs.achievements.findIndex((a) => a.id === id);
    if (i !== -1) gs.achievements.splice(i, 1);
  }, 3600);
}

const MAX_CHAT = 40;
const CHAT_MIN_GAP_MS = 1400; // throttle: at most ~1 message per 1.4s
let lastChatAt = 0;
export function pushChatMessage(msg, opts) {
  if (gs.silent) return;
  const now = Date.now();
  // `force: true` bypasses throttle (used for milestone celebrations).
  if (!(opts && opts.force) && now - lastChatAt < CHAT_MIN_GAP_MS) return;
  lastChatAt = now;
  gs.chatMessages.push(msg);
  while (gs.chatMessages.length > MAX_CHAT) gs.chatMessages.shift();
}

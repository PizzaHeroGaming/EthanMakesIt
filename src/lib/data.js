// Static game data: actions, upgrades, milestones, skills, prestige tree, titles, etc.
// Balance knobs live in BAL so the simulator (sim.js) and the game read the same numbers.

export const BAL = {
  xpStart: 220,
  xpGrowth: 2.0,
  costCurve: 0.9, // upgrades/staff above $1K cost ×(cost/1K)^costCurve more
  // Video library
  videoViewsPerQuality: 1.2, // views/sec for a quality-1 video at publish
  videoHalfLife: 150, // seconds until a video's fresh views halve
  catalogFloor: 0.03, // fraction of launch views/sec a video keeps forever
  subsPerView: 0.0015, // subscriber conversion per view
  rpm: 4, // $ per 1000 views
  libraryMax: 40, // individual videos kept; older ones merge into the back catalog
  hitChance: 0.06, // chance a video "blows up"
  hitMult: 4,
  trendEvery: 180, // seconds between trend rotations
  trendMult: 3,
  footageCap: 5,
  thumbCap: 3,
  thumbBonus: 0.5, // +50% quality per thumbnail charge
  viralBase: 5000000,
  viralGrowth: 1.25,
  fameBonus: 0.04, // permanent +4% subs/views/money per all-time Clout Point
};

export const scaleCost = (c) => (c <= 1000 ? c : Math.round(c * Math.pow(c / 1000, BAL.costCurve)));

// Upgrade/milestone/skill bonuses ADD within a stat (see collectBonuses in actions.js),
// so their text reads "+50%" rather than "×1.5".
export const asAdd = (t) => t.replace(/×(\d+(?:\.\d+)?)/g, (_, x) => '+' + Math.round((parseFloat(x) - 1) * 100) + '%');

// ── Recipes ────────────────────────────────────────────────────────────────
// dish = video-quality value when the recipe is the featured dish of a video.
const RECIPES = [
  { id: 'cook_eggs', name: 'Cook Eggs', icon: '🍳', lvl: 1, time: 6000, xp: 12, hype: 1, dish: 1, stock: 1, cost: 1,
    desc: 'Scramble some eggs. The classic beginner move.' },
  { id: 'cook_pasta', name: 'Pasta Carbonara', icon: '🍝', lvl: 2, time: 9000, xp: 26, hype: 3, dish: 3, stock: 2, cost: 15,
    desc: 'Rich, indulgent, and you nailed it on the third attempt.' },
  { id: 'cook_stirfry', name: 'Beef Stir Fry', icon: '🥩', lvl: 3, time: 12000, xp: 55, hype: 5, dish: 8, stock: 2, cost: 60,
    desc: 'Sizzling wok, bold flavours, confident technique.' },
  { id: 'cook_sushi', name: 'Sushi Rolls', icon: '🍣', lvl: 5, time: 15000, xp: 120, hype: 7, dish: 20, stock: 3, cost: 500,
    desc: 'Precision craft, beautiful presentation. Viewers go wild.' },
  { id: 'cook_wellington', name: 'Beef Wellington', icon: '🥧', lvl: 7, time: 20000, xp: 260, hype: 9, dish: 50, stock: 1, cost: 2500,
    desc: 'Three days of prep, one perfect shot. The ultimate flex.' },
  { id: 'cook_ramen', name: 'Wagyu Ramen', icon: '🍜', lvl: 9, time: 25000, xp: 560, hype: 11, dish: 120, stock: 2, cost: 12000,
    desc: '$200 of ingredients, 6 hours of filming.' },
  { id: 'cook_curry', name: 'Midnight Curry', icon: '🍛', lvl: 12, time: 30000, xp: 1200, hype: 12, dish: 300, stock: 3, cost: 80000,
    desc: '27 spices. One of them is probably illegal somewhere.' },
  { id: 'cook_lobster', name: 'Lobster Thermidor', icon: '🦞', lvl: 15, time: 36000, xp: 2600, hype: 14, dish: 800, stock: 2, cost: 600000,
    desc: 'The lobster had a name. Ethan does not want to talk about it.' },
  { id: 'cook_souffle', name: 'Grand Soufflé', icon: '🍮', lvl: 19, time: 42000, xp: 5600, hype: 16, dish: 2000, stock: 2, cost: 5e6,
    desc: 'If anyone sneezes, it collapses. Nobody sneezes.' },
  { id: 'cook_tasting', name: '12-Course Tasting Menu', icon: '🍽️', lvl: 24, time: 50000, xp: 12000, hype: 18, dish: 5000, stock: 4, cost: 5e7,
    desc: 'Tweezers. So many tweezers.' },
  { id: 'cook_golden', name: '24K Gold Burger', icon: '🍔', lvl: 29, time: 60000, xp: 26000, hype: 22, dish: 13000, stock: 2, cost: 6e8,
    desc: 'Edible gold leaf, wagyu, truffle. The thumbnail writes itself.' },
];

export const COOK_IDS = RECIPES.map((r) => r.id);
export const DISH = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

const cookActions = RECIPES.map((r) => ({
  id: r.id, name: r.name, icon: r.icon, color: 'green', cat: 'cook',
  baseTime: r.time, desc: r.desc, unlockAt: { level: r.lvl }, baseLevelCost: r.cost,
  dish: r.dish, stock: r.stock,
  reward(G) { G.xp += Math.floor(r.xp * G.mx.xp); G.hype = Math.min(100, G.hype + r.hype); },
}));

// ── Content & business actions ─────────────────────────────────────────────
// `publish` hooks are resolved in actions.js (they create videos in the library).
const contentActions = [
  {
    id: 'buy_groceries', name: 'Buy Groceries', icon: '🛒', color: 'gold', cat: 'biz',
    baseTime: 8000, desc: 'Restock the pantry. Better ingredients, better videos.',
    unlockAt: { totalCooks: 3 }, baseLevelCost: 3,
    reward(G) { G.hype = Math.min(100, G.hype + 6); G.xp += Math.floor(5 * G.mx.xp); },
    managerCost: 250, managerName: 'Delivery Service',
  },
  {
    id: 'film_clip', name: 'Film a Clip', icon: '📱', color: 'blue', cat: 'film',
    baseTime: 10000, desc: 'Film your latest dish. Each clip becomes footage for one video.',
    unlockAt: { totalCooks: 5 }, baseLevelCost: 5, publish: 'footage',
    reward(G) { const s = Math.max(1, Math.floor((1 + G.level * 0.2) * G.mx.sub)); G.subs += s; G.views += s * 6; G.xp += Math.floor(8 * G.mx.xp); },
    managerCost: 350, managerName: 'Camera Intern',
  },
  {
    id: 'edit_video', name: 'Edit & Publish', icon: '✂️', color: 'blue', cat: 'edit',
    baseTime: 14000, desc: 'Cut your footage into a video and publish it to the channel.',
    unlockAt: { totalFilmed: 1 }, baseLevelCost: 10, publish: 'edit',
    reward(G) { G.views += 20; G.money += 0.05; G.xp += Math.floor(4 * G.mx.xp); },
    managerCost: 500, managerName: 'Video Editor',
  },
  {
    id: 'promote', name: 'Promote Channel', icon: '📣', color: 'gold', cat: 'biz',
    baseTime: 16000, desc: 'Post to socials. Re-boosts your newest video and grows hype.',
    unlockAt: { subs: 10 }, baseLevelCost: 25, publish: 'promote',
    reward(G) { const s = Math.max(1, Math.floor((2 + G.level * 0.4) * G.mx.sub * (1 + G.hype / 150))); G.subs += s; G.views += s * 5; G.hype = Math.min(100, G.hype + 8); },
    managerCost: 700, managerName: 'Social Manager',
  },
  {
    id: 'thumbnail', name: 'Design Thumbnail', icon: '🎨', color: 'blue', cat: 'edit',
    baseTime: 18000, desc: 'Stores a thumbnail charge: +50% quality on your next video (stacks).',
    unlockAt: { level: 2, totalEdits: 3 }, baseLevelCost: 40, publish: 'thumb',
    reward(G) { G.hype = Math.min(100, G.hype + 6); G.xp += Math.floor(10 * G.mx.xp); },
    managerCost: 800, managerName: 'Design Intern',
  },
  {
    id: 'collab', name: 'Collab with Creator', icon: '🤝', color: 'purple', cat: 'film',
    baseTime: 35000, desc: 'Film with another creator. Publishes a bonus collab video (×2 quality).',
    unlockAt: { subs: 75, level: 3 }, baseLevelCost: 150, publish: 'collab',
    reward(G) { const s = Math.max(8, Math.floor((20 + G.level * 4) * G.mx.sub * (1 + G.hype / 120))); G.subs += s; G.views += s * 10; },
    managerCost: 2000, managerName: 'Collab Coordinator',
  },
  {
    id: 'sponsorship', name: 'Land a Sponsorship', icon: '💼', color: 'gold', cat: 'biz',
    baseTime: 50000, desc: 'Pitch to brands. Pays more the bigger your channel is.',
    unlockAt: { subs: 300, level: 4 }, baseLevelCost: 300,
    reward(G) { G.money += (60 + G.level * 10 + Math.sqrt(G.subs) * 2) * (1 + G.hype / 100); G.hype = Math.min(100, G.hype + 10); G.xp += Math.floor(35 * G.mx.xp); },
    managerCost: 4000, managerName: 'Brand Agent',
  },
  {
    id: 'merch', name: 'Merch Drop', icon: '👕', color: 'gold', cat: 'biz',
    baseTime: 60000, desc: 'Aprons, mugs, Ethan-branded everything.',
    unlockAt: { subs: 1000, level: 6 }, baseLevelCost: 2500,
    reward(G) { G.money += (120 + Math.pow(G.subs, 0.7) * 0.3) * (1 + G.hype / 100); const ms = Math.floor(20 * G.mx.sub); G.subs += ms; G.views += ms * 12; },
    managerCost: 6500, managerName: 'Merch Manager',
  },
  {
    id: 'viral_video', name: 'Chase a Viral Moment', icon: '🔥', color: 'purple', cat: 'film',
    baseTime: 90000, desc: 'Rent a studio, hire a crew. Publishes a ×5 quality showpiece.',
    unlockAt: { subs: 5000, level: 8 }, baseLevelCost: 18000, publish: 'viral',
    reward(G) { const s = Math.max(100, Math.floor((300 + G.level * 20) * G.mx.sub * (1 + G.hype / 100))); G.subs += s; G.views += s * 8; G.hype = Math.min(100, G.hype + 25); },
    managerCost: 15000, managerName: 'Viral Strategist',
  },
  {
    id: 'livestream', name: 'Go Live', icon: '🔴', color: 'purple', cat: 'film',
    baseTime: 75000, desc: 'Cook live. Super Chats pay out based on hype and subscribers.',
    unlockAt: { subs: 25000, level: 11 }, baseLevelCost: 2e5,
    reward(G) { G.money += Math.sqrt(G.subs) * 4 * (1 + G.hype / 50); const s = Math.floor((150 + G.level * 30) * G.mx.sub * (1 + G.hype / 100)); G.subs += s; G.views += s * 15; G.hype = Math.min(100, G.hype + 15); },
    managerCost: 3e5, managerName: 'Stream Producer',
  },
  {
    id: 'cookbook', name: 'Write a Cookbook', icon: '📕', color: 'gold', cat: 'biz',
    baseTime: 120000, desc: 'Every recipe you know, in hardcover. Royalties forever.',
    unlockAt: { subs: 120000, level: 14 }, baseLevelCost: 3e6,
    reward(G) { G.money += Math.pow(G.subs, 0.7) * 8 + G.level * 2000; G.xp += Math.floor(800 * G.mx.xp); },
    managerCost: 4e6, managerName: 'Literary Agent',
  },
  {
    id: 'tv_show', name: 'Host a TV Special', icon: '📺', color: 'purple', cat: 'film',
    baseTime: 150000, desc: 'Prime time. Publishes a ×12 quality special and floods new subs in.',
    unlockAt: { subs: 600000, level: 18 }, baseLevelCost: 4e7, publish: 'tv',
    reward(G) { const s = Math.floor((4000 + G.level * 400) * G.mx.sub); G.subs += s; G.views += s * 20; G.money += Math.pow(G.subs, 0.7) * 6; G.hype = Math.min(100, G.hype + 30); },
    managerCost: 6e7, managerName: 'Showrunner',
  },
  {
    id: 'restaurant', name: 'Run the Restaurant', icon: '🏛️', color: 'gold', cat: 'biz',
    baseTime: 180000, desc: 'ETHAN MAKES IT — the restaurant. Fully booked, every night.',
    unlockAt: { subs: 2000000, level: 22 }, baseLevelCost: 8e8,
    reward(G) { G.money += Math.pow(G.subs, 0.7) * 40 * (1 + G.hype / 100); G.hype = Math.min(100, G.hype + 20); },
    managerCost: 1.2e9, managerName: 'General Manager',
  },
];

// Display order: cooks in the Kitchen column, the rest in Content & Business.
for (const a of contentActions) a.managerCost = scaleCost(a.managerCost);
export const ACTIONS = [...cookActions, ...contentActions];

// ── Upgrades ───────────────────────────────────────────────────────────────
// Effects write to G.mx keys (see MX_DEFAULT in state.svelte.js).
const up = (id, name, icon, cost, desc, unlockAt, effect) => ({ id, name, icon, cost: scaleCost(cost), desc: asAdd(desc), unlockAt, effect });
export const UPGRADES_DEF = [
  up('ug1', 'Better Knife Set', '🔪', 40, 'Cook XP ×1.5', { level: 1 }, (G) => { G.mx.xp *= 1.5; }),
  up('ug2', 'Ring Light', '💡', 80, 'Sub gain ×1.3', { totalFilmed: 1 }, (G) => { G.mx.sub *= 1.3; }),
  up('ug3', 'Lavalier Mic', '🎙️', 150, 'Video quality ×1.5', { level: 2 }, (G) => { G.mx.quality *= 1.5; }),
  up('ug4', 'Faster Cutting Technique', '⚡', 250, 'All speed ×1.3', { level: 2 }, (G) => { G.mx.speed *= 1.3; }),
  up('ug_autocook', 'Auto-Cook Station', '🤖', 350, 'Lets one recipe loop automatically.', { level: 3, totalCooks: 25 }, (G) => { G.cookSlots = Math.max(G.cookSlots, 1); }),
  up('ug5', 'DSLR Camera', '📷', 400, 'Video quality & sub gain ×1.5', { level: 3, subs: 25 }, (G) => { G.mx.sub *= 1.5; G.mx.quality *= 1.5; }),
  up('ug_tripod', 'Tripod', '📐', 450, 'Footage storage +5', { totalFilmed: 5 }, (G) => { G.footageCap += 5; }),
  up('ug7', 'Meal Prep System', '📦', 500, 'Cook XP ×2, cook speed ×1.2', { level: 4 }, (G) => { G.mx.xp *= 2; G.mx.cook *= 1.2; }),
  up('ug6', 'Adobe Premiere Pro', '🎬', 600, 'Edit speed ×1.5, view gain ×1.5', { level: 3, totalEdits: 5 }, (G) => { G.mx.edit *= 1.5; G.mx.view *= 1.5; }),
  up('ug8', 'YouTube SEO Course', '📊', 800, 'Sub gain ×1.5', { level: 4, subs: 100 }, (G) => { G.mx.sub *= 1.5; }),
  up('ug_adsense', 'Monetization Unlocked', '💵', 1000, 'Ad revenue (RPM) ×2', { subs: 150 }, (G) => { G.mx.rpm *= 2; }),
  up('ug9', 'Studio Kitchen Upgrade', '🏗️', 1800, 'XP, subs & views ×1.25', { level: 5 }, (G) => { G.mx.xp *= 1.25; G.mx.sub *= 1.25; G.mx.view *= 1.25; }),
  up('ug10', 'Sponsorship Deck', '📋', 2500, 'Money from actions ×3', { level: 5, subs: 300 }, (G) => { G.mx.money *= 3; }),
  up('ug_softbox', 'Softbox Lighting', '🔆', 3200, 'Video quality ×1.6', { level: 6 }, (G) => { G.mx.quality *= 1.6; }),
  up('ug11', 'Drone Camera', '🚁', 4000, 'View gain ×2', { level: 6, subs: 600 }, (G) => { G.mx.view *= 2; }),
  up('ug12', 'Hired Videographer', '🎥', 6000, 'All speed ×1.6', { level: 7 }, (G) => { G.mx.speed *= 1.6; }),
  up('ug_burner2', 'Second Burner', '🔥', 7500, 'Run 2 auto-cooks at once', { level: 7, totalCooks: 150 }, (G) => { G.cookSlots = Math.max(G.cookSlots, 2); }),
  up('ug13', 'Brand Partnership', '🤝', 9000, 'Sub gain ×1.5, money ×1.5', { level: 7, subs: 1000 }, (G) => { G.mx.sub *= 1.5; G.mx.money *= 1.5; }),
  up('ug_mpn', 'Join a Creator Network', '🌐', 14000, 'RPM ×2', { subs: 2500 }, (G) => { G.mx.rpm *= 2; }),
  up('ug14', 'Food Network Appearance', '📡', 20000, 'XP, subs, views, speed ×1.5', { level: 9, subs: 4000 }, (G) => { G.mx.xp *= 1.5; G.mx.sub *= 1.5; G.mx.view *= 1.5; G.mx.speed *= 1.5; }),
  up('ug_thumbpro', 'Thumbnail Psychology', '😮', 30000, 'Thumbnail charges +2, trend bonus +1×', { level: 9, totalEdits: 60 }, (G) => { G.thumbCap += 2; G.mx.trend += 1; }),
  up('ug_vault', 'Footage Vault', '🗄️', 45000, 'Footage storage +10, edit speed ×1.4', { level: 10 }, (G) => { G.footageCap += 10; G.mx.edit *= 1.4; }),
  up('ug15', 'Netflix Deal', '🎭', 80000, 'Everything ×2', { level: 12, subs: 40000 }, (G) => { G.mx.xp *= 2; G.mx.sub *= 2; G.mx.view *= 2; G.mx.speed *= 2; }),
  up('ug_evergreen', 'Evergreen SEO', '🌲', 1.5e5, 'Back-catalog floor ×2', { level: 12, subs: 60000 }, (G) => { G.mx.catalog *= 2; }),
  up('ug_cinema', 'Cinema Camera', '🎞️', 4e5, 'Video quality ×2', { level: 13 }, (G) => { G.mx.quality *= 2; }),
  up('ug_agency', 'Talent Agency', '🕴️', 9e5, 'Brand deal rewards ×2, RPM ×1.5', { level: 14, subs: 150000 }, (G) => { G.mx.deal *= 2; G.mx.rpm *= 1.5; }),
  up('ug_sous', 'Sous Chef', '👩‍🍳', 2.5e6, 'Run 3 auto-cooks, cook speed ×1.5', { level: 15 }, (G) => { G.cookSlots = Math.max(G.cookSlots, 3); G.mx.cook *= 1.5; }),
  up('ug_studio2', 'Production Studio', '🏢', 7e6, 'All speed ×1.5, quality ×1.5', { level: 16, subs: 400000 }, (G) => { G.mx.speed *= 1.5; G.mx.quality *= 1.5; }),
  up('ug_algo', 'Algorithm Insider', '🧠', 2e7, 'Sub gain ×2, view gain ×2', { level: 17, subs: 800000 }, (G) => { G.mx.sub *= 2; G.mx.view *= 2; }),
  up('ug_foodtruck', 'Food Truck Fleet', '🚚', 5e7, 'Stall meal price ×3, money ×2', { level: 18 }, (G) => { G.mx.stall *= 3; G.mx.money *= 2; }),
  up('ug_imax', 'IMAX Food Doc', '🎦', 1.5e8, 'Video quality ×2.5', { level: 20 }, (G) => { G.mx.quality *= 2.5; }),
  up('ug_global', 'Global Dubbing', '🌍', 5e8, 'View gain ×3, RPM ×2', { level: 21, subs: 2e6 }, (G) => { G.mx.view *= 3; G.mx.rpm *= 2; }),
  up('ug_empire', 'Culinary Empire', '👑', 2e9, 'Everything ×3', { level: 23, subs: 3e6 }, (G) => { G.mx.xp *= 3; G.mx.sub *= 3; G.mx.view *= 3; G.mx.speed *= 1.5; G.mx.money *= 3; }),
  up('ug_hologram', 'Holographic Kitchen', '🛸', 1e10, 'Quality ×3, catalog floor ×2', { level: 26 }, (G) => { G.mx.quality *= 3; G.mx.catalog *= 2; }),
  up('ug_burner4', 'Robot Line Cooks', '🦾', 5e10, 'Run 4 auto-cooks, cook speed ×2', { level: 28 }, (G) => { G.cookSlots = Math.max(G.cookSlots, 4); G.mx.cook *= 2; }),
];

// ── Milestones ─────────────────────────────────────────────────────────────
// `apply` re-runs on every reapplyUpgrades, so rewards must be pure mx edits.
const ms = (id, name, check, reward, apply) => ({ id, name, check, reward: asAdd(reward), apply: apply || (() => {}) });
const all = (k) => (G) => { G.mx.xp *= k; G.mx.sub *= k; G.mx.view *= k; };
export const MILESTONES_DEF = [
  ms('ms1', 'First Meal Cooked', (G) => G.totalCooks >= 1, 'XP ×1.1', (G) => { G.mx.xp *= 1.1; }),
  ms('ms2', 'First Video Filmed', (G) => G.totalFilmed >= 1, 'Speed ×1.05', (G) => { G.mx.speed *= 1.05; }),
  ms('ms3', 'First 10 Subscribers', (G) => G.subs >= 10, 'Sub gain ×1.2', (G) => { G.mx.sub *= 1.2; }),
  ms('ms17', 'First Video Published', (G) => G.videosPublished >= 1, 'Quality ×1.2', (G) => { G.mx.quality *= 1.2; }),
  ms('ms4', 'First $100 Earned', (G) => G.money >= 100, 'Money ×1.2', (G) => { G.mx.money *= 1.2; }),
  ms('ms5', 'First 100 Subscribers', (G) => G.subs >= 100, 'View gain ×1.2', (G) => { G.mx.view *= 1.2; }),
  ms('ms6', 'Level 3 Chef', (G) => G.level >= 3, 'Speed ×1.1', (G) => { G.mx.speed *= 1.1; }),
  ms('ms18', '10 Videos Published', (G) => G.videosPublished >= 10, 'Quality ×1.25', (G) => { G.mx.quality *= 1.25; }),
  ms('ms7', '2,000 Total Views', (G) => G.views >= 2000, 'Sub gain ×1.15', (G) => { G.mx.sub *= 1.15; }),
  ms('ms8', '500 Subscribers', (G) => G.subs >= 500, 'XP, subs, views ×1.1', all(1.1)),
  ms('ms19', 'First Trending Video', (G) => G.trendVideos >= 1, 'Trend bonus +0.5×', (G) => { G.mx.trend += 0.5; }),
  ms('ms9', '100 Recipes Cooked', (G) => G.totalCooks >= 100, 'Cook speed ×1.2', (G) => { G.mx.cook *= 1.2; }),
  ms('ms20', 'First Brand Deal', (G) => G.dealsDone >= 1, 'Deal rewards ×1.25', (G) => { G.mx.deal *= 1.25; }),
  ms('ms10', 'Level 5 Chef', (G) => G.level >= 5, 'XP ×1.3', (G) => { G.mx.xp *= 1.3; }),
  ms('ms21', 'A Video Blew Up', (G) => G.hitVideos >= 1, 'Quality ×1.2', (G) => { G.mx.quality *= 1.2; }),
  ms('ms11', '15,000 Views', (G) => G.views >= 15000, 'View gain ×1.3', (G) => { G.mx.view *= 1.3; }),
  ms('ms12', 'First $500 Earned', (G) => G.money >= 500, 'Money ×1.25', (G) => { G.mx.money *= 1.25; }),
  ms('ms22', '50 Meals Served', (G) => G.totalMealsServed >= 50, 'Stall price ×1.5', (G) => { G.mx.stall *= 1.5; }),
  ms('ms23', '50 Videos Published', (G) => G.videosPublished >= 50, 'RPM ×1.5', (G) => { G.mx.rpm *= 1.5; }),
  ms('ms13', '5,000 Subscribers', (G) => G.subs >= 5000, 'XP, subs, views ×1.2', all(1.2)),
  ms('ms14', 'Level 9 Chef', (G) => G.level >= 9, 'XP, subs, views, speed ×1.2', (G) => { all(1.2)(G); G.mx.speed *= 1.2; }),
  ms('ms24', '10 Brand Deals', (G) => G.dealsDone >= 10, 'Deal rewards ×1.5', (G) => { G.mx.deal *= 1.5; }),
  ms('ms25', '10 Trending Videos', (G) => G.trendVideos >= 10, 'Trend bonus +1×', (G) => { G.mx.trend += 1; }),
  ms('ms26', '50,000 Subscribers', (G) => G.subs >= 50000, 'Quality ×1.5', (G) => { G.mx.quality *= 1.5; }),
  ms('ms15', '500,000 Views', (G) => G.views >= 500000, 'View gain ×1.5', (G) => { G.mx.view *= 1.5; }),
  ms('ms27', 'Level 12 Chef', (G) => G.level >= 12, 'Speed ×1.25', (G) => { G.mx.speed *= 1.25; }),
  ms('ms28', '250 Videos Published', (G) => G.videosPublished >= 250, 'Catalog floor ×1.5', (G) => { G.mx.catalog *= 1.5; }),
  ms('ms29', '$1M Earned (this run)', (G) => G.runMoney >= 1e6, 'Money ×1.5', (G) => { G.mx.money *= 1.5; }),
  ms('ms30', '500 Meals Served', (G) => G.totalMealsServed >= 500, 'Stall price ×2', (G) => { G.mx.stall *= 2; }),
  ms('ms31', '500,000 Subscribers', (G) => G.subs >= 500000, 'XP, subs, views ×1.3', all(1.3)),
  ms('ms32', 'Level 16 Chef', (G) => G.level >= 16, 'Quality ×1.5', (G) => { G.mx.quality *= 1.5; }),
  ms('ms33', '10 Videos Blew Up', (G) => G.hitVideos >= 10, 'Hit chance ×1.5', (G) => { G.mx.hit *= 1.5; }),
  ms('ms34', '50 Brand Deals', (G) => G.dealsDone >= 50, 'Deal rewards ×2', (G) => { G.mx.deal *= 2; }),
  ms('ms35', '1,000 Videos Published', (G) => G.videosPublished >= 1000, 'RPM ×2', (G) => { G.mx.rpm *= 2; }),
  ms('ms36', 'Level 20 Chef', (G) => G.level >= 20, 'Everything ×1.5', (G) => { all(1.5)(G); G.mx.speed *= 1.5; }),
  ms('ms37', '100 Million Views', (G) => G.views >= 1e8, 'View gain ×2', (G) => { G.mx.view *= 2; }),
  ms('ms38', '$1B Earned (this run)', (G) => G.runMoney >= 1e9, 'Money ×2', (G) => { G.mx.money *= 2; }),
  ms('ms16', '5,000,000 Subscribers — Go Viral!', (G) => G.subs >= 5000000, 'Prestige unlocked'),
  ms('ms39', 'Level 25 Chef', (G) => G.level >= 25, 'Quality ×2', (G) => { G.mx.quality *= 2; }),
  ms('ms40', '25,000,000 Subscribers', (G) => G.subs >= 25e6, 'Everything ×2', (G) => { all(2)(G); G.mx.money *= 2; }),
];

export function applyMilestoneRewards(G, id) {
  const m = MILESTONES_DEF.find((x) => x.id === id);
  if (m) m.apply(G);
}

// ── Chef skill tree ────────────────────────────────────────────────────────
// 1 skill point per Chef Level above 1 (+ prestige bonus). Free respec.
export const SKILL_BRANCHES = [
  { id: 'kitchen', name: 'Kitchen', icon: '🔪' },
  { id: 'camera', name: 'Camera', icon: '🎥' },
  { id: 'business', name: 'Business', icon: '💼' },
];
const sk = (id, branch, name, icon, max, desc, apply, req) => ({ id, branch, name, icon, max, desc, apply, req: req || 0 });
export const SKILLS = [
  sk('sk_knife', 'kitchen', 'Knife Skills', '🔪', 5, 'Cook speed +15% per rank', (G, r) => { G.mx.cook *= 1 + 0.15 * r; }),
  sk('sk_taste', 'kitchen', 'Palate', '👅', 5, 'Cook XP +20% per rank', (G, r) => { G.mx.xp *= 1 + 0.2 * r; }),
  sk('sk_plating', 'kitchen', 'Plating', '🍽️', 5, 'Video quality +15% per rank', (G, r) => { G.mx.quality *= 1 + 0.15 * r; }, 3),
  sk('sk_batch', 'kitchen', 'Batch Cooking', '🥘', 3, '+1 stall meal per cook per rank', (G, r) => { G.extraMeals += r; }, 3),
  sk('sk_signature', 'kitchen', 'Signature Dish', '⭐', 3, 'Trend bonus +1× per rank', (G, r) => { G.mx.trend += r; }, 6),
  sk('sk_burner', 'kitchen', 'Line Cook Instincts', '🔥', 1, '+1 auto-cook slot (needs Auto-Cook Station)', (G, r) => { if (G.cookSlots > 0) G.cookSlots += r; }, 10),

  sk('sk_steady', 'camera', 'Steady Hands', '🤳', 5, 'Film speed +15% per rank', (G, r) => { G.mx.film *= 1 + 0.15 * r; }),
  sk('sk_jumpcut', 'camera', 'Jump Cuts', '✂️', 5, 'Edit speed +15% per rank', (G, r) => { G.mx.edit *= 1 + 0.15 * r; }),
  sk('sk_story', 'camera', 'Storytelling', '📖', 5, 'Sub conversion +12% per rank', (G, r) => { G.mx.sub *= 1 + 0.12 * r; }, 3),
  sk('sk_clickbait', 'camera', 'Clickbait (Tasteful)', '😱', 3, 'Thumbnail bonus +25% per rank', (G, r) => { G.mx.thumb += 0.25 * r; }, 3),
  sk('sk_longtail', 'camera', 'Long Tail', '🌲', 3, 'Back-catalog floor +40% per rank', (G, r) => { G.mx.catalog *= 1 + 0.4 * r; }, 6),
  sk('sk_luck', 'camera', 'Lightning in a Bottle', '⚡', 3, 'Hit-video chance +40% per rank', (G, r) => { G.mx.hit *= 1 + 0.4 * r; }, 10),

  sk('sk_adsense', 'business', 'Ad Sense', '💵', 5, 'RPM +20% per rank', (G, r) => { G.mx.rpm *= 1 + 0.2 * r; }),
  sk('sk_hustle', 'business', 'Hustle', '🏃', 5, 'Business action speed +15% per rank', (G, r) => { G.mx.biz *= 1 + 0.15 * r; }),
  sk('sk_negotiate', 'business', 'Negotiator', '🤝', 5, 'Brand deal rewards +25% per rank', (G, r) => { G.mx.deal *= 1 + 0.25 * r; }, 3),
  sk('sk_stall', 'business', 'Street Food Charm', '🌮', 3, 'Stall prices +40% per rank', (G, r) => { G.mx.stall *= 1 + 0.4 * r; }, 3),
  sk('sk_haggle', 'business', 'Haggler', '🏷️', 3, 'Action level costs −6% per rank', (G, r) => { G.mx.costDisc *= 1 - 0.06 * r; }, 6),
  sk('sk_mogul', 'business', 'Mogul', '🎩', 1, 'Money ×2', (G, r) => { if (r) G.mx.money *= 2; }, 10),
];

// ── Prestige tree ──────────────────────────────────────────────────────────
// tiers are generated: cost = base * growth^i. `vals[i]` drives the effect.
function tiers(n, base, growth, label) {
  return Array.from({ length: n }, (_, i) => ({ cost: Math.round(base * Math.pow(growth, i)), effect: label(i) }));
}
const pct = (k, i) => '×' + Math.pow(k, i + 1).toFixed(2);
export const START_MONEY = [50, 300, 2000, 15000, 120000, 1e6];
export const START_SUBS = [50, 300, 2000, 12000, 80000, 500000];
export const START_LEVEL = [2, 3, 5, 7, 10];
export const OFFLINE_HOURS = [12, 16, 24, 48];
export const PRESTIGE_UPGRADES = [
  { id: 'pu_start_money', name: 'Seed Funding', icon: '💸', desc: 'Begin each run with money.',
    tiers: tiers(6, 3, 2.2, (i) => 'Start with $' + START_MONEY[i].toLocaleString()) },
  { id: 'pu_start_subs', name: 'Loyal Base', icon: '👥', desc: 'Begin each run with subscribers.',
    tiers: tiers(6, 4, 2.2, (i) => 'Start with ' + START_SUBS[i].toLocaleString() + ' subs') },
  { id: 'pu_start_level', name: 'Chef Prodigy', icon: '👨‍🍳', desc: 'Begin each run at a higher Chef Level (skill points included).',
    tiers: tiers(5, 10, 2.3, (i) => 'Start at Level ' + START_LEVEL[i]) },
  { id: 'pu_staff', name: 'Loyal Crew', icon: '🧑‍🤝‍🧑', desc: 'Your first staff stay hired between runs.',
    tiers: tiers(4, 8, 2.5, (i) => 'Keep the first ' + [2, 4, 6, 9][i] + ' staff') },
  { id: 'pu_speed', name: 'Muscle Memory', icon: '⚡', desc: 'Permanent ×1.15 action speed per tier.',
    tiers: tiers(10, 6, 1.6, (i) => 'Speed ' + pct(1.15, i)) },
  { id: 'pu_quality', name: 'Director\'s Eye', icon: '🎬', desc: 'Permanent ×1.3 video quality per tier.',
    tiers: tiers(10, 6, 1.6, (i) => 'Quality ' + pct(1.3, i)) },
  { id: 'pu_xp_gain', name: 'Culinary Instincts', icon: '🎓', desc: 'Permanent ×1.25 XP gain per tier.',
    tiers: tiers(8, 5, 1.7, (i) => 'XP ' + pct(1.25, i)) },
  { id: 'pu_sub_gain', name: 'Viral DNA', icon: '🧬', desc: 'Permanent ×1.2 subscriber gain per tier.',
    tiers: tiers(10, 8, 1.6, (i) => 'Subs ' + pct(1.2, i)) },
  { id: 'pu_view_gain', name: 'Algorithm Whisperer', icon: '📊', desc: 'Permanent ×1.2 view gain per tier.',
    tiers: tiers(8, 6, 1.7, (i) => 'Views ' + pct(1.2, i)) },
  { id: 'pu_money_gain', name: 'Monetization Expert', icon: '💰', desc: 'Permanent ×1.3 money gain per tier.',
    tiers: tiers(8, 8, 1.7, (i) => 'Money ' + pct(1.3, i)) },
  { id: 'pu_clout', name: 'Clout Chaser', icon: '😎', desc: '+15% Clout Points from every Go Viral per tier.',
    tiers: tiers(6, 15, 2, (i) => 'Clout ×' + (1 + 0.15 * (i + 1)).toFixed(2)) },
  { id: 'pu_skill', name: 'Masterclass', icon: '📚', desc: '+2 skill points per tier.',
    tiers: tiers(5, 12, 2, (i) => '+' + 2 * (i + 1) + ' skill points') },
  { id: 'pu_trend', name: 'Trend Setter', icon: '📈', desc: 'Trending dish bonus +1× per tier.',
    tiers: tiers(3, 15, 2.5, (i) => 'Trend bonus +' + (i + 1) + '×') },
  { id: 'pu_catalog', name: 'Evergreen Library', icon: '🌲', desc: 'Back-catalog floor ×1.5 per tier.',
    tiers: tiers(4, 12, 2.2, (i) => 'Catalog floor ' + pct(1.5, i)) },
  { id: 'pu_burner', name: 'Extra Burner', icon: '🔥', desc: '+1 auto-cook slot, and Auto-Cook Station is free.',
    tiers: tiers(2, 25, 3, (i) => '+' + (i + 1) + ' auto-cook slot' + (i ? 's' : '')) },
  { id: 'pu_autobuy', name: 'Assistant', icon: '🗂️', desc: 'Automation helpers that run while you idle.',
    tiers: [{ cost: 20, effect: 'Auto-buys upgrades' }, { cost: 60, effect: '+ auto-hires staff' }, { cost: 150, effect: '+ auto-accepts brand deals' }] },
  { id: 'pu_offline', name: 'Night Owl', icon: '🦉', desc: 'Longer offline progress (base 8h).',
    tiers: tiers(4, 10, 2.2, (i) => OFFLINE_HOURS[i] + 'h offline cap') },
  { id: 'pu_hype_decay', name: 'Brand Recognition', icon: '📣', desc: 'Hype decays 20% slower per tier.',
    tiers: tiers(3, 8, 2.5, (i) => 'Hype decay ' + pct(0.8, i)) },
  { id: 'pu_stall_unlock', name: 'Food Truck Veteran', icon: '🚚', desc: 'Unlock the food stall after fewer cooks.',
    tiers: [{ cost: 6, effect: 'Stall unlocks after 5 cooks' }, { cost: 15, effect: 'Stall unlocks after 2 cooks' }, { cost: 30, effect: 'Stall unlocks after 1st cook' }] },
  { id: 'pu_stall_price', name: 'Premium Branding', icon: '🏷️', desc: 'Stall meals sell for ×1.5 more per tier.',
    tiers: tiers(5, 6, 1.9, (i) => 'Meal price ' + pct(1.5, i)) },
  { id: 'pu_freshness', name: 'Food Safety Pro', icon: '🌡️', desc: 'Meals stay fresh longer before spoiling.',
    tiers: tiers(3, 6, 2.3, (i) => 'Freshness ' + pct(1.25, i)) },
  { id: 'pu_manager_disc', name: 'Industry Connections', icon: '🤝', desc: 'Staff and training cost 20% less per tier.',
    tiers: tiers(3, 10, 2.5, (i) => 'Staff ' + Math.round((1 - Math.pow(0.8, i + 1)) * 100) + '% cheaper') },
];

export const TITLES = [
  [1, 'Aspiring Cook'], [2, 'Home Chef'], [3, 'Recipe Tester'], [4, 'Content Creator'],
  [5, 'Food Blogger'], [6, 'Food Influencer'], [7, 'YouTube Chef'], [8, 'Trending Creator'],
  [9, 'Food Icon'], [10, 'Culinary Legend'], [12, 'Internet Chef'], [15, 'Culinary Empire'],
  [18, 'Prime-Time Chef'], [21, 'Michelin Darling'], [24, 'Global Tastemaker'], [28, 'Golden Spatula'],
  [32, 'Food Deity'],
];

export const TICKERS = [
  'keep cooking, ethan. the algorithm loves consistency.',
  'ethan stirs the pot... literally and figuratively.',
  'one viral video changes everything.',
  'salt, fat, acid, heat — and good lighting.',
  '"this video took 3 days to make" — ethan, probably.',
  'consistency beats perfection, every time.',
  'the subscribe button is right there, viewers...',
  'ethan checks his analytics at 2am again.',
  'a food youtuber must eat their mistakes.',
  'old videos never die. they just get recommended at 3am.',
  'cook what\'s trending. the algorithm is watching.',
  'thumbnails are 90% of cooking, apparently.',
];

export const MAX_MEAL_STOCK = 12;

// Per-action level scaling. Output multiplier = sqrt(level) × milestone bonuses.
export const LEVEL_COST_GROWTH = 1.12;
export const ACTION_LEVEL_MILESTONES = [25, 100, 400, 1600, 6400];

export function actionLevelMultiplier(level) {
  if (level <= 0) return 0;
  let mult = Math.sqrt(level);
  for (const m of ACTION_LEVEL_MILESTONES) if (level >= m) mult *= 1.5;
  return mult;
}

export function actionLevelCost(baseCost, currentLevel, qty, disc = 1) {
  const g = LEVEL_COST_GROWTH;
  return disc * baseCost * Math.pow(g, currentLevel) * (Math.pow(g, qty) - 1) / (g - 1);
}

export function maxAffordableLevels(baseCost, currentLevel, budget, disc = 1) {
  if (budget <= 0) return 0;
  const g = LEVEL_COST_GROWTH;
  const start = disc * baseCost * Math.pow(g, currentLevel);
  if (start > budget) return 0;
  const ratio = 1 + (budget * (g - 1)) / start;
  return Math.max(0, Math.floor(Math.log(ratio) / Math.log(g)));
}

export const MANAGER_META = {
  buy_groceries: { animIcon: '🛵', role: 'Restocks pantry automatically' },
  film_clip: { animIcon: '📹', role: 'Keeps the camera rolling' },
  edit_video: { animIcon: '✂️', role: 'Edits and publishes on loop' },
  promote: { animIcon: '📲', role: 'Runs social media non-stop' },
  thumbnail: { animIcon: '🎨', role: 'Designs thumbnails continuously' },
  collab: { animIcon: '🤝', role: 'Books collabs while you cook' },
  sponsorship: { animIcon: '💼', role: 'Pitches brands on your behalf' },
  merch: { animIcon: '👕', role: 'Runs the merch store 24/7' },
  viral_video: { animIcon: '🔥', role: 'Chases virality around the clock' },
  livestream: { animIcon: '🔴', role: 'Keeps the stream schedule' },
  cookbook: { animIcon: '📕', role: 'Ghost-writes the next edition' },
  tv_show: { animIcon: '📺', role: 'Produces the TV specials' },
  restaurant: { animIcon: '🏛️', role: 'Runs the dining room' },
};

// Staff training: each level = ×1.25 speed for that action. Cost = managerCost × 6^level.
export const TRAIN_MAX = 8;
export const TRAIN_COST_GROWTH = 6;
export const TRAIN_SPEED = 1.25;

export const CUSTOMER_POOL = [
  { name: 'Alex', emoji: '🧑' }, { name: 'Sam', emoji: '👩' }, { name: 'Jordan', emoji: '👨' },
  { name: 'Riley', emoji: '🧑‍💼' }, { name: 'Casey', emoji: '👩‍🦱' }, { name: 'Morgan', emoji: '🧔' },
  { name: 'Taylor', emoji: '👩‍🦳' }, { name: 'Drew', emoji: '🧑‍🎤' }, { name: 'Quinn', emoji: '🧕' },
  { name: 'Blair', emoji: '👱' }, { name: 'Reese', emoji: '🧑‍🍳' }, { name: 'Jamie', emoji: '🧑‍💻' },
];

export const ORDER_LINES = [
  'smells amazing from outside', 'saw it on your channel', 'friend recommended you',
  'been waiting all week', 'this is my lunch break', 'huge fan btw',
  'finally found your stall!', 'just one more please', 'can I get two?',
];

// Video title templates — {dish} is replaced with the featured recipe name.
export const VIDEO_TITLES = [
  'I Made {dish} With $5', '{dish} But Every Step Is Wrong', 'Perfect {dish} (First Try??)',
  'Making {dish} At 3AM', 'My Grandma Rated My {dish}', '{dish} Speedrun Any%',
  'The ONLY {dish} Recipe You Need', 'I Tried The Viral {dish}', '{dish} For My Haters',
  'Chef Reacts To My {dish}', '{dish} In A Dorm Room', 'Cooking {dish} Blindfolded',
  '24 Hours Of {dish}', '{dish} vs. Fancy {dish}', 'Is {dish} Overrated?',
];

// Brand deal templates. Targets scale with the run's state when generated.
export const DEAL_BRANDS = [
  'SauceBoss', 'PanCo', 'GrillGod', 'Spatula+', 'KnifeClub', 'MealMate', 'NoodleNet',
  'ChefBox', 'HypeSnax', 'BurnerX', 'SpiceRack', 'CrumbCo', 'WokStar', 'Mayo Monthly',
];

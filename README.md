# Ethan Makes It

A FoodTube idle RPG. Ethan starts with an empty wallet, a bag of eggs, and zero subscribers — help him cook, film, edit and publish his way to 5 million subscribers and Going Viral.

**v1.0 — The Channel Update:** every video you publish joins a library that keeps earning views, subscribers and ad money over time. Trending dishes, brand-deal contracts, videos that blow up, a chef skill tree, 11 recipes, multiple auto-cook slots, staff training, and a reworked prestige loop with uncapped Clout and a permanent Fame bonus.

### ▶ [Play in your browser](https://pizzaherogaming.com/EthanMakesIt/)

Built with **Svelte 5 + Vite**, deployed to GitHub Pages.

## Install / run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build → dist/
npm run preview    # preview the production build locally
npm run lint
npm run format
```

`sim.js` is a balance simulator that runs the **real** game logic headless with a scripted player:

```bash
node sim.js            # one run, active player — prints time to Go Viral + milestones
node sim.js 5          # five runs, prestiging (greedy prestige-shop buys) between them
node sim.js 3 idle     # lazier player: re-clicks every 20s, no deals or stall
TL=60 node sim.js      # print a timeline every 60 sim-seconds
BREAK=1 node sim.js    # end-of-run $/s and subs/s per action
```

## How to play

1. **Cook** a recipe. It becomes the dish "on camera" and stocks the food stall.
2. **Film a Clip** captures that dish as footage. **Edit & Publish** turns footage into a video.
3. Videos join your **Channel** and keep earning views → subscribers → ad money, fading to a long-tail **back catalog** that pays forever.
4. Video quality = dish × quality upgrades × **thumbnail charges** × **trend** bonus × hype × luck. Sometimes a video **blows up** (×4).
5. A dish is always **trending** (rotates every 3 min). Cook it so your next clips feature it.
6. **Brand deals** (Channel tab): sign one contract at a time and hit the target before the timer for a payout scaled to your income.
7. **Level up** each action with money (×1 / ×10 / ×100 / Max). Every **Chef Level** unlocks recipes and grants a **skill point** (Skills tab, free respec).
8. **Staff** automate content and business actions; **train** them for speed. **Auto-Cook slots** automate recipes (up to 4+).
9. **Go Viral** at 5M subs (target ×1.25 per prestige). Clout is uncapped: pushing past the target pays more. Every Clout Point ever earned adds +4% subs/views/money forever (**Fame**).
10. Offline progress runs the real simulation (8h cap, more with Night Owl). Export/import your save from the ☰ menu.

Autosaves every 15 s to `localStorage` (key `ethanV4`, save version 5; older saves migrate automatically).

## Architecture

```
index.html                       Mount point + Google Fonts + PHG splash
src/
  app.js                         Entry point — shows PHG splash, then mounts <App />
  App.svelte                     Composes header, sidebar, tabs, overlays. Hosts the main game intervals.
  lib/
    state.svelte.js              The single source of truth — `gs` is a Svelte 5 $state proxy.
                                 Holds G (game state), timers, chat queue, notifications, etc.
    data.js                      Static defs: ACTIONS, UPGRADES_DEF, MILESTONES_DEF, PRESTIGE_UPGRADES,
                                 TITLES, MANAGER_META + the level-scaling helpers.
    engine.js                    The one clock: advance(dt) moves timers, hype, library, trends, deals.
                                 Used by the live loop, offline catch-up and sim.js.
    actions.js                   Cycle rewards + production-chain hooks, unlock/milestone checks,
                                 purchases (levels, upgrades, staff, training), bonus aggregation.
    channel.js                   Video library (publish, decay, back catalog), trends, brand deals.
    skills.js                    Chef skill tree points/ranks.
    stall.js                     Food-stall: customers, freshness, spoilage.
    prestige.js                  Clout-Point math, prestige multipliers, modal flow, run reset.
    save.js                      save/load/migrate, export/import, offline progress via engine.catchUp.
    audio.js                     Web-Audio oscillator/noise SFX with per-effect throttling.
    chat.js                      Fake live-chat: viewer pool with @sendfood as the creator,
                                 per-action comment categories, mayo running gag, no-repeat window.
    helpers.js                   fmt / fmtMoney number formatters.
    splash.js                    PHG studio bumper (ported from the alchemy project).
  components/
    Header.svelte                Money / Subs / Views big counters with scale-pop on increase,
                                 title rank, theme toggle, menu button.
    Sidebar.svelte               Stats panels, XP & hype bars, multipliers, GO VIRAL card, ticker.
    Scene.svelte                 The live chat feed widget (used to be a kitchen SVG).
    Tabs / ActionsTab / ActionCard / UpgradesTab / MilestonesTab / StaffTab / StallTab /
    PrestigeShop / PrestigeModal / MenuOverlay / Tutorial / Notifications / BuyModeSelector.
  styles/
    main.css                     All component styling — light + dark themes via CSS variables.
    splash.css                   PHG splash screen styling.
```

### Reactive state

`gs` is a Svelte 5 `$state` proxy exported from `lib/state.svelte.js`. Components read fields like `gs.G.money` directly in templates; Svelte tracks the access and re-renders on mutation. Prestige reassigns `gs.G = DEFAULT_G()` in one place and the entire UI follows automatically — no event bus, no manual subscribe.

### Balance / scaling at a glance

All knobs live in `BAL` at the top of `lib/data.js`.

| Lever | Value |
|---|---|
| XP needed | 220, ×2.0 per Chef Level |
| Upgrade / staff price curve | cost × (cost / $1K)^0.9 above $1K |
| Bonus stacking | upgrades, milestones and skills **add** within a stat; prestige + Fame multiply |
| Video views/sec | quality × 1.2, halving every 150 s down to a 3% floor (back catalog) |
| Sub conversion / RPM | 0.15% of views / $4 per 1K views (before multipliers) |
| Trend bonus | ×3 (+ upgrades/skills/prestige), rotates every 180 s |
| Action level multiplier | √level × 1.5 at 25 / 100 / 400 / 1600 / 6400 |
| Viral threshold | 5,000,000 subs × 1.25 per prestige |
| Clout | 12 × √(subs / threshold) + milestones/deals, ≥ 5, × Clout Chaser |
| Fame | +4% subs, views, money per all-time Clout Point |
| Offline cap | 8 h (12 / 16 / 24 / 48 h with Night Owl) |

`node sim.js` (near-perfect active player) reaches the first Go Viral in **~25 minutes**; the idle profile takes **~37 minutes**. Real players land in between or longer. Later runs speed up (≈17 → 12 → 10 min) as the 22-upgrade prestige tree and Fame grow, while the viral target keeps rising.

### Deployment (GitHub Pages)

`.github/workflows/deploy.yml` uses the official `actions/deploy-pages` flow:

1. On push to `main`, the workflow runs `npm ci && npm run build`.
2. It uploads `dist/` as a Pages artifact and deploys it.
3. **One-time setup**: Repo → Settings → Pages → Source: **GitHub Actions**.

`vite.config.js` sets `base: './'` so the built `index.html` works at any subpath, including `https://pizzaherogaming.github.io/EthanMakesIt/`.

## Credits

Built by **Pizza Hero Gaming**. Inspired by **@sendfood**.

Fonts: [Bebas Neue](https://fonts.google.com/specimen/Bebas+Neue), [DM Mono](https://fonts.google.com/specimen/DM+Mono), [Inter](https://fonts.google.com/specimen/Inter), [Bungee](https://fonts.google.com/specimen/Bungee), [Outfit](https://fonts.google.com/specimen/Outfit) via Google Fonts.

© 2026 Pizza Hero Gaming. All rights reserved.

- More PHG games: [pizzaherogaming.com](https://pizzaherogaming.com)
- Discord: [discord.gg/WPsNeR7wyJ](https://discord.gg/WPsNeR7wyJ)

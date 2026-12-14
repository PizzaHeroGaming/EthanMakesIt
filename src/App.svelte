<script>
  import '../src/styles/main.css';
  import { onMount } from 'svelte';
  import { gs, pushNotification } from './lib/state.svelte.js';
  import { ACTIONS, COOK_IDS, TICKERS, UPGRADES_DEF } from './lib/data.js';
  import { reapplyUpgrades, checkUnlocks, isUpgradeUnlocked, isActionUnlocked, getManagerCost } from './lib/actions.js';
  import { loadGame, applyOfflineProgress, saveGame } from './lib/save.js';
  import { startLoop } from './lib/engine.js';
  import { scheduleNextSpawn, tickStall, tickMealSpoilage } from './lib/stall.js';
  import { skillPointsFree } from './lib/skills.js';

  import Header from './components/Header.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import ActionsTab from './components/ActionsTab.svelte';
  import ChannelTab from './components/ChannelTab.svelte';
  import UpgradesTab from './components/UpgradesTab.svelte';
  import SkillsTab from './components/SkillsTab.svelte';
  import MilestonesTab from './components/MilestonesTab.svelte';
  import StaffTab from './components/StaffTab.svelte';
  import StallTab from './components/StallTab.svelte';
  import PrestigeShop from './components/PrestigeShop.svelte';
  import PrestigeModal from './components/PrestigeModal.svelte';
  import MenuOverlay from './components/MenuOverlay.svelte';
  import Tutorial from './components/Tutorial.svelte';
  import Notifications from './components/Notifications.svelte';
  import OfflineReport from './components/OfflineReport.svelte';

  const tabs = [
    { id: 'actions', label: 'Actions' },
    { id: 'channel', label: 'Channel', badge: 'blue' },
    { id: 'stall', label: 'Stall', badge: 'gold' },
    { id: 'upgrades', label: 'Upgrades', badge: 'green' },
    { id: 'skills', label: 'Skills', badge: 'purple' },
    { id: 'staff', label: 'Staff', badge: 'green' },
    { id: 'milestones', label: 'Milestones' },
    { id: 'prestige', label: 'Prestige' },
  ];

  const hasAffordableUpgrade = $derived(
    UPGRADES_DEF.some((u) => !gs.G.ownedUpgrades.includes(u.id) && isUpgradeUnlocked(u) && gs.G.money >= u.cost),
  );
  const hasAffordableStaff = $derived(
    ACTIONS.some((a) => a.managerCost && !COOK_IDS.includes(a.id) && !gs.G.managers.includes(a.id) && isActionUnlocked(a) && gs.G.money >= getManagerCost(a)),
  );
  const channelUnlocked = $derived(gs.G.videosPublished > 0 || gs.G.totalFilmed > 0);

  function badgeActive(id) {
    if (id === 'stall') return gs.stallCustomers.length > 0;
    if (id === 'upgrades') return hasAffordableUpgrade;
    if (id === 'staff') return hasAffordableStaff;
    if (id === 'skills') return skillPointsFree() > 0;
    if (id === 'channel') return channelUnlocked && !gs.G.activeDeal && gs.G.deals.length > 0;
    return false;
  }

  onMount(() => {
    document.documentElement.setAttribute('data-theme', gs.theme);

    const savedAt = loadGame();
    const loaded = savedAt !== 0;
    reapplyUpgrades();
    ACTIONS.forEach((a) => {
      // Re-mark everything the save had already unlocked (subs-gated unlocks persist).
      if (gs.G.actionTimers[a.id] || isActionUnlocked(a)) gs.prevUnlockedActions.add(a.id);
    });
    if (loaded) {
      if (gs.loadedVersion < 5) pushNotification('🎉 v1.0 Channel Update! Your save carried over — check the Channel and Skills tabs.', 'purple');
      applyOfflineProgress(savedAt);
    }

    try {
      if (localStorage.getItem('ethanTutDone') || loaded) gs.tutorialOpen = false;
    } catch (e) {
      gs.tutorialOpen = false;
    }

    checkUnlocks();

    const stopLoop = startLoop();
    const stallTickInterval = setInterval(tickStall, 120);
    const spoilInterval = setInterval(tickMealSpoilage, 1000);
    scheduleNextSpawn();
    const tickerInterval = setInterval(() => { gs.tickIdx = (gs.tickIdx + 1) % TICKERS.length; }, 9000);
    const saveInterval = setInterval(saveGame, 15000);
    const onHide = () => { if (document.visibilityState === 'hidden') saveGame(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('beforeunload', saveGame);

    return () => {
      stopLoop();
      clearInterval(stallTickInterval);
      clearInterval(spoilInterval);
      clearInterval(tickerInterval);
      clearInterval(saveInterval);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('beforeunload', saveGame);
    };
  });
</script>

<Header onmenu={() => (gs.menuOpen = true)} />

<div id="layout">
  <Sidebar />

  <div id="main">
    <div id="tabs">
      {#each tabs as t}
        {#if t.id !== 'channel' || channelUnlocked}
          <button class="tab-btn" class:active={gs.currentTab === t.id}
                  onclick={() => (gs.currentTab = t.id)}>
            {t.label}
            {#if t.badge && badgeActive(t.id)}
              <span class="tab-notify {t.badge}"></span>
            {/if}
          </button>
        {/if}
      {/each}
    </div>

    {#if gs.currentTab === 'actions'}<ActionsTab />{/if}
    {#if gs.currentTab === 'channel'}<ChannelTab />{/if}
    {#if gs.currentTab === 'stall'}<StallTab />{/if}
    {#if gs.currentTab === 'upgrades'}<UpgradesTab />{/if}
    {#if gs.currentTab === 'skills'}<SkillsTab />{/if}
    {#if gs.currentTab === 'milestones'}<MilestonesTab />{/if}
    {#if gs.currentTab === 'staff'}<StaffTab />{/if}
    {#if gs.currentTab === 'prestige'}<PrestigeShop />{/if}
  </div>
</div>

<PrestigeModal />
<MenuOverlay />
<Tutorial />
<OfflineReport />
<Notifications />

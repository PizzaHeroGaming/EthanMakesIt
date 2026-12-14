<script>
  import { gs } from '../lib/state.svelte.js';
  import { ACTIONS, COOK_IDS, DISH } from '../lib/data.js';
  import { isActionUnlocked } from '../lib/actions.js';
  import { fmt } from '../lib/helpers.js';
  import ActionCard from './ActionCard.svelte';
  import BuyModeSelector from './BuyModeSelector.svelte';

  const unlockedCooks = $derived(ACTIONS.filter((a) => COOK_IDS.includes(a.id) && isActionUnlocked(a)));
  const unlockedContent = $derived(ACTIONS.filter((a) => !COOK_IDS.includes(a.id) && isActionUnlocked(a)));
  const autoNames = $derived(gs.G.activeCooks.map((id) => DISH[id]?.icon).join(' '));
  const showChain = $derived(gs.G.totalFilmed > 0);
</script>

<BuyModeSelector />

{#if showChain}
  <div class="chain-strip">
    <span class="chain-step">🍳 On camera: <b>{gs.G.lastDish ? DISH[gs.G.lastDish].name : '—'}</b></span>
    <span class="chain-arrow">→</span>
    <span class="chain-step" class:warn={gs.G.footage.length >= gs.G.footageCap}>🎞 Footage <b>{gs.G.footage.length}/{gs.G.footageCap}</b></span>
    <span class="chain-arrow">→</span>
    <span class="chain-step">🖼 Thumbs <b>{gs.G.thumbCharges}/{gs.G.thumbCap}</b></span>
    <span class="chain-arrow">→</span>
    <button class="chain-step link" onclick={() => (gs.currentTab = 'channel')}>📺 <b>{fmt(gs.G.videosPublished)}</b> videos · {fmt(gs.G.libRate.views)} views/s</button>
    {#if gs.G.trend}
      <span class="chain-step trend">📈 Trending: <b>{DISH[gs.G.trend.dish].name}</b> ({Math.ceil(gs.G.trend.left)}s)</span>
    {/if}
  </div>
{/if}

<div class="actions-columns">
  <div class="actions-col">
    <div class="actions-col-title">
      🍳 Kitchen
      {#if gs.G.activeCooks.length}<span class="auto-cook-indicator">⚙ {autoNames}</span>{/if}
    </div>
    {#each unlockedCooks as a (a.id)}
      <ActionCard action={a} />
    {/each}
  </div>
  <div class="actions-col">
    <div class="actions-col-title">📱 Content &amp; Business</div>
    {#each unlockedContent as a (a.id)}
      <ActionCard action={a} />
    {/each}
  </div>
</div>

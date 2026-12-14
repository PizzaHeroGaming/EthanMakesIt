<script>
  import { gs } from '../lib/state.svelte.js';
  import { fmt, fmtMoney } from '../lib/helpers.js';
  import { offlineCapHours } from '../lib/prestige.js';

  const r = $derived(gs.offlineReport);
</script>

{#if r && !gs.tutorialOpen}
  <div class="modal-backdrop" onclick={(e) => { if (e.target === e.currentTarget) gs.offlineReport = null; }}
       onkeydown={(e) => { if (e.key === 'Escape') gs.offlineReport = null; }} role="dialog" tabindex="-1">
    <div class="offline-panel">
      <div class="offline-title">⏰ While you were away ({r.time})</div>
      <div class="offline-sub">Your channel kept going without you.</div>
      <div class="offline-grid">
        <div><span class="gold">+{fmtMoney(r.money)}</span><small>money</small></div>
        <div><span class="blue">+{fmt(r.subs)}</span><small>subscribers</small></div>
        <div><span class="green">+{fmt(r.views)}</span><small>views</small></div>
        <div><span>{fmt(r.videos)}</span><small>videos published</small></div>
      </div>
      {#if r.levels > 0}<div class="offline-sub">🎉 +{r.levels} Chef Level{r.levels > 1 ? 's' : ''} — spend your skill points!</div>{/if}
      {#if r.capped}<div class="offline-note">Offline progress caps at {offlineCapHours()}h. The Night Owl prestige upgrade raises it.</div>{/if}
      <button class="viral-btn" onclick={() => (gs.offlineReport = null)}>Nice</button>
    </div>
  </div>
{/if}

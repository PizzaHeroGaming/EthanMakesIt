<script>
  import { gs } from '../lib/state.svelte.js';
  import { UPGRADES_DEF } from '../lib/data.js';
  import { isUpgradeUnlocked, buyUpgrade } from '../lib/actions.js';
  import { fmt, fmtMoney } from '../lib/helpers.js';

  let showOwned = $state(false);

  function lockText(u) {
    const r = u.unlockAt;
    const parts = [];
    if (r.level && gs.G.level < r.level) parts.push('Lv' + r.level);
    if (r.subs && gs.G.subs < r.subs) parts.push(fmt(r.subs) + ' subs');
    if (r.totalEdits && gs.G.totalEdits < r.totalEdits) parts.push(r.totalEdits + ' edits');
    if (r.totalFilmed && gs.G.totalFilmed < r.totalFilmed) parts.push(r.totalFilmed + ' clips');
    if (r.totalCooks && gs.G.totalCooks < r.totalCooks) parts.push(r.totalCooks + ' cooks');
    return '🔒 ' + (parts.join(', ') || 'locked');
  }

  // Available first (cheapest first), then the next few locked ones as a preview.
  const available = $derived(UPGRADES_DEF.filter((u) => !gs.G.ownedUpgrades.includes(u.id) && isUpgradeUnlocked(u)).sort((a, b) => a.cost - b.cost));
  const locked = $derived(UPGRADES_DEF.filter((u) => !gs.G.ownedUpgrades.includes(u.id) && !isUpgradeUnlocked(u)));
  const owned = $derived(UPGRADES_DEF.filter((u) => gs.G.ownedUpgrades.includes(u.id)));
</script>

<div class="upgrades-head">
  <span>{owned.length} / {UPGRADES_DEF.length} owned · bonuses to the same stat add together</span>
  {#if owned.length}<button class="link" onclick={() => (showOwned = !showOwned)}>{showOwned ? 'hide' : 'show'} owned</button>{/if}
</div>

<div class="upgrade-grid">
  {#each available as u (u.id)}
    {@const affordable = gs.G.money >= u.cost}
    <div class="upgrade-card" class:affordable
         onclick={() => buyUpgrade(u.id)}
         onkeydown={(e) => { if (e.key === 'Enter') buyUpgrade(u.id); }}
         role="button" tabindex="0">
      <div class="upgrade-icon">{u.icon}</div>
      <div class="upgrade-info">
        <div class="upgrade-name">{u.name}</div>
        <div class="upgrade-desc">{u.desc}</div>
      </div>
      <div class="upgrade-cost">{fmtMoney(u.cost)}</div>
    </div>
  {/each}
  {#each locked.slice(0, 4) as u (u.id)}
    <div class="upgrade-card locked-u">
      <div class="upgrade-icon">{u.icon}</div>
      <div class="upgrade-info">
        <div class="upgrade-name">{u.name}</div>
        <div class="upgrade-desc">{u.desc}</div>
      </div>
      <div class="upgrade-cost">{lockText(u)}<br>{fmtMoney(u.cost)}</div>
    </div>
  {/each}
  {#if locked.length > 4}
    <div class="upgrades-more">+{locked.length - 4} more upgrades to discover</div>
  {/if}
  {#if showOwned}
    {#each owned as u (u.id)}
      <div class="upgrade-card owned">
        <div class="upgrade-icon">{u.icon}</div>
        <div class="upgrade-info">
          <div class="upgrade-name">{u.name}</div>
          <div class="upgrade-desc">{u.desc}</div>
        </div>
        <div class="upgrade-cost">✓ OWNED</div>
      </div>
    {/each}
  {/if}
</div>

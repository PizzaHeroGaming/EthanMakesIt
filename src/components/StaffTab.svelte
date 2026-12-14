<script>
  import { gs } from '../lib/state.svelte.js';
  import { ACTIONS, COOK_IDS, MANAGER_META, TRAIN_MAX, TRAIN_SPEED } from '../lib/data.js';
  import { isActionUnlocked, buyManager, getManagerCost, trainCost, trainStaff, trainLevel } from '../lib/actions.js';
  import { fmt, fmtMoney } from '../lib/helpers.js';

  const managerActions = $derived(ACTIONS.filter((a) => a.managerCost && !COOK_IDS.includes(a.id)));

  function lockReason(a) {
    const u = a.unlockAt;
    const parts = [];
    if (u.level && gs.G.level < u.level) parts.push('Level ' + u.level);
    if (u.subs && gs.G.subs < u.subs) parts.push(fmt(u.subs) + ' subs');
    if (u.totalCooks && gs.G.totalCooks < u.totalCooks) parts.push(u.totalCooks + ' cooks');
    if (u.totalFilmed && gs.G.totalFilmed < u.totalFilmed) parts.push(u.totalFilmed + ' clips');
    if (u.totalEdits && gs.G.totalEdits < u.totalEdits) parts.push(u.totalEdits + ' edits');
    return 'Unlock: ' + parts.join(' + ');
  }
</script>

<div class="staff-hint">
  Hire staff to automate Content &amp; Business actions forever. Once hired, <b>train</b> them: each level makes their action
  ×{TRAIN_SPEED} faster (up to Lv {TRAIN_MAX}). Recipes are automated with Auto-Cook slots on the Actions tab.
</div>

<div class="staff-grid">
  {#each managerActions as a (a.id)}
    {@const meta = MANAGER_META[a.id] || { animIcon: '🧑', role: 'Handles this action' }}
    {@const isHired = gs.G.managers.includes(a.id)}
    {@const unlocked = isActionUnlocked(a)}
    {@const cost = getManagerCost(a)}
    {@const lvl = trainLevel(a.id)}
    {@const tCost = trainCost(a)}
    <div class="staff-card"
         class:hired={isHired}
         class:locked-staff={!unlocked && !isHired}
         class:affordable={!isHired && unlocked && gs.G.money >= cost}>
      <div class="staff-card-top">
        <div class="staff-icon">{meta.animIcon}</div>
        <div>
          <div class="staff-name">{a.managerName}{#if lvl} <span class="train-tag">🎓 Lv {lvl}</span>{/if}</div>
          <div class="staff-role">{meta.role}</div>
        </div>
      </div>
      <div class="staff-desc">Automates <strong>{a.name}</strong> — {a.desc}</div>
      <div class="staff-footer">
        {#if isHired}
          {#if lvl >= TRAIN_MAX}
            <div class="staff-hired-badge"><span class="staff-hired-dot"></span>Fully trained</div>
          {:else}
            <span class="staff-cost" class:can={gs.G.money >= tCost}>{fmtMoney(tCost)}</span>
            <button class="staff-hire-btn" disabled={gs.G.money < tCost} onclick={() => trainStaff(a.id)}>Train → Lv {lvl + 1}</button>
          {/if}
        {:else if unlocked}
          <span class="staff-cost" class:can={gs.G.money >= cost}>{fmtMoney(cost)}</span>
          <button class="staff-hire-btn" disabled={gs.G.money < cost} onclick={() => buyManager(a.id)}>Hire</button>
        {:else}
          <span class="staff-lock-reason">{lockReason(a)}</span>
        {/if}
      </div>
    </div>
  {/each}
</div>

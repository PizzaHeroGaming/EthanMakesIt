<script>
  import { gs } from '../lib/state.svelte.js';
  import { MILESTONES_DEF } from '../lib/data.js';

  const done = $derived(gs.G.doneMilestones.length);
</script>

<div class="upgrades-head"><span>{done} / {MILESTONES_DEF.length} milestones this run · each adds a permanent bonus until you Go Viral</span></div>
<div>
  {#each MILESTONES_DEF as m (m.id)}
    {@const isDone = gs.G.doneMilestones.includes(m.id)}
    <div class="milestone-item" class:done={isDone}>
      <div class="ms-check">{isDone ? '✓' : ''}</div>
      <div class="ms-label">{m.name}</div>
      <div class="ms-reward">{m.reward}</div>
    </div>
  {/each}
</div>

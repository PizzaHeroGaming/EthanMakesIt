<script>
  import { gs } from '../lib/state.svelte.js';
  import { SKILLS, SKILL_BRANCHES } from '../lib/data.js';
  import { reapplyUpgrades } from '../lib/actions.js';
  import {
    skillPointsTotal, skillPointsFree, skillRank, branchSpent, canLearn, learnSkill, respecSkills,
  } from '../lib/skills.js';

  let confirmRespec = $state(false);
  // Touch gs.G.skills so the tab re-renders when ranks change.
  const ranks = $derived(gs.G.skills);
</script>

<div class="skills-head">
  <div>
    <h3>🧑‍🍳 Chef Skills</h3>
    <div class="skills-sub">1 point per Chef Level · respec is free, so experiment</div>
  </div>
  <div class="skills-points">
    <span class="sp-val">{skillPointsFree()}</span>
    <span class="sp-label">of {skillPointsTotal()} points free</span>
    {#if confirmRespec}
      <span class="respec-confirm">refund all?
        <button class="link" onclick={() => { respecSkills(reapplyUpgrades); confirmRespec = false; }}>yes</button>
        <button class="link" onclick={() => (confirmRespec = false)}>no</button>
      </span>
    {:else}
      <button class="link" onclick={() => (confirmRespec = true)}>respec</button>
    {/if}
  </div>
</div>

<div class="skill-columns">
  {#each SKILL_BRANCHES as b (b.id)}
    <div class="skill-col">
      <div class="skill-col-title">{b.icon} {b.name} <span>{branchSpent(b.id)} pts</span></div>
      {#each SKILLS.filter((s) => s.branch === b.id) as s (s.id)}
        {@const r = ranks && skillRank(s.id)}
        {@const gated = branchSpent(b.id) < s.req}
        {@const learnable = canLearn(s)}
        <button class="skill-node" class:maxed={r >= s.max} class:gated class:learnable
                disabled={!learnable} onclick={() => learnSkill(s.id, reapplyUpgrades)}>
          <div class="skill-icon">{s.icon}</div>
          <div class="skill-info">
            <div class="skill-name">{s.name}</div>
            <div class="skill-desc">{s.desc}</div>
            {#if gated}<div class="skill-req">🔒 needs {s.req} points in {b.name}</div>{/if}
          </div>
          <div class="skill-pips">
            {#each Array(s.max) as _, i}<span class="pip" class:on={i < r}></span>{/each}
          </div>
        </button>
      {/each}
    </div>
  {/each}
</div>

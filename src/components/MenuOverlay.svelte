<script>
  import { gs } from '../lib/state.svelte.js';
  import { ACTIONS } from '../lib/data.js';
  import { fmt, fmtMoney } from '../lib/helpers.js';
  import { saveGame, doReset, exportSave, importSave } from '../lib/save.js';
  import { fameMultiplier } from '../lib/prestige.js';
  import { toggleMute, isMuted } from '../lib/audio.js';

  let saveTime = $state('not yet saved this session');
  let mutedLabel = $state(isMuted() ? '🔇 Sounds Off' : '🔊 Sounds On');

  function onSave() {
    saveGame();
    saveTime = 'Saved at ' + new Date().toLocaleTimeString();
  }
  function onMute() {
    toggleMute();
    mutedLabel = isMuted() ? '🔇 Sounds Off' : '🔊 Sounds On';
  }

  let saveText = $state('');
  let saveMsg = $state('');
  function onExport() {
    saveText = exportSave();
    try { navigator.clipboard.writeText(saveText); saveMsg = 'Copied to clipboard. Keep it somewhere safe.'; } catch (e) { saveMsg = 'Copy the text below.'; }
  }
  function onImport() {
    if (!saveText.trim()) { saveMsg = 'Paste a save into the box first.'; return; }
    if (importSave(saveText)) location.reload();
    else saveMsg = "That doesn't look like a valid save.";
  }
  const hms = (s) => { const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return h ? h + 'h ' + m + 'm' : m + 'm'; };

  function onBackdropClick(e) {
    if (e.target === e.currentTarget) gs.menuOpen = false;
  }
</script>

{#if gs.menuOpen}
  <div class="menu-backdrop" onclick={onBackdropClick}
       onkeydown={(e) => { if (e.key === 'Escape') gs.menuOpen = false; }}
       role="dialog" tabindex="-1">
    <div class="menu-panel">
      <div class="menu-panel-header">
        <h2>⚙ Menu</h2>
        <button class="menu-close" onclick={() => (gs.menuOpen = false)}>✕</button>
      </div>

      <div class="menu-section">
        <div class="menu-section-title">📊 Stats</div>
        <div class="menu-stat-grid">
          <div class="menu-stat"><span class="mk">Money</span><span class="mv gold">{fmtMoney(gs.G.money)}</span></div>
          <div class="menu-stat"><span class="mk">Level</span><span class="mv purple">{gs.G.level}</span></div>
          <div class="menu-stat"><span class="mk">Subscribers</span><span class="mv blue">{fmt(gs.G.subs)}</span></div>
          <div class="menu-stat"><span class="mk">Total Views</span><span class="mv green">{fmt(gs.G.views)}</span></div>
          <div class="menu-stat"><span class="mk">Hype</span><span class="mv">{Math.floor(gs.G.hype)}%</span></div>
          <div class="menu-stat"><span class="mk">Income/s</span><span class="mv gold">{fmtMoney(gs.G.incomeRate)}</span></div>
          <div class="menu-stat"><span class="mk">Meals Cooked</span><span class="mv">{gs.G.totalCooks}</span></div>
          <div class="menu-stat"><span class="mk">Meals Served</span><span class="mv green">{gs.G.totalMealsServed}</span></div>
          <div class="menu-stat"><span class="mk">Meal Stock</span><span class="mv gold">{gs.G.mealStock}</span></div>
          <div class="menu-stat"><span class="mk">Meals Spoiled</span><span class="mv red">{gs.G.mealsSpoiled || 0}</span></div>
          <div class="menu-stat"><span class="mk">Stall Earned</span><span class="mv gold">{fmtMoney(gs.stallTotalEarned)}</span></div>
          <div class="menu-stat"><span class="mk">Videos Filmed</span><span class="mv">{gs.G.totalFilmed}</span></div>
          <div class="menu-stat"><span class="mk">Videos Published</span><span class="mv">{fmt(gs.G.videosPublished)}</span></div>
          <div class="menu-stat"><span class="mk">Videos Blew Up</span><span class="mv purple">{gs.G.hitVideos}</span></div>
          <div class="menu-stat"><span class="mk">Brand Deals</span><span class="mv gold">{gs.G.dealsDone}</span></div>
          <div class="menu-stat"><span class="mk">This Run</span><span class="mv">{hms(gs.G.runTime)}</span></div>
          <div class="menu-stat"><span class="mk">Fastest Viral</span><span class="mv">{gs.G.bestRun ? hms(gs.G.bestRun) : '—'}</span></div>
          <div class="menu-stat"><span class="mk">Lifetime Videos</span><span class="mv">{fmt(gs.G.lifetime?.videos || 0)}</span></div>
          <div class="menu-stat"><span class="mk">Lifetime Earned</span><span class="mv gold">{fmtMoney(gs.G.lifetime?.money || 0)}</span></div>
          <div class="menu-stat"><span class="mk">Total Playtime</span><span class="mv">{hms(gs.G.lifetime?.time || 0)}</span></div>
          <div class="menu-stat"><span class="mk">Prestiges</span><span class="mv">{gs.G.prestiges}</span></div>
          <div class="menu-stat"><span class="mk">Clout Points</span><span class="mv purple">{gs.G.cloutPoints || 0} CP</span></div>
          <div class="menu-stat"><span class="mk">Managers</span><span class="mv green">{gs.G.managers.length} / {ACTIONS.filter((a) => a.managerCost).length}</span></div>
        </div>
      </div>

      <div class="menu-section">
        <div class="menu-section-title">✦ Multipliers</div>
        <div class="menu-stat-grid">
          <div class="menu-stat"><span class="mk">Cook XP</span><span class="mv purple">x{gs.G.mx.xp.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">Sub Gain</span><span class="mv blue">x{gs.G.mx.sub.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">View Gain</span><span class="mv green">x{gs.G.mx.view.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">Speed</span><span class="mv gold">x{gs.G.mx.speed.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">Money</span><span class="mv gold">x{gs.G.mx.money.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">Video Quality</span><span class="mv purple">x{gs.G.mx.quality.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">Ad RPM</span><span class="mv gold">x{gs.G.mx.rpm.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">Trend Bonus</span><span class="mv">x{(3 + gs.G.mx.trend).toFixed(1)}</span></div>
          <div class="menu-stat"><span class="mk">Deal Rewards</span><span class="mv">x{gs.G.mx.deal.toFixed(2)}</span></div>
          <div class="menu-stat"><span class="mk">Fame</span><span class="mv purple">x{fameMultiplier().toFixed(2)}</span></div>
        </div>
      </div>

      <div class="menu-section">
        <div class="menu-section-title">🔊 Sound</div>
        <div class="menu-btn-row">
          <button class="menu-action-btn save" onclick={onMute}>{mutedLabel}</button>
        </div>
      </div>

      <div class="menu-section">
        <div class="menu-section-title">💾 Save &amp; Load</div>
        <div class="menu-btn-row">
          <button class="menu-action-btn save" onclick={onSave}>Save Now</button>
        </div>
        <div id="menu-save-time">Last save: {saveTime}</div>
        <div class="menu-btn-row" style="margin-top:8px">
          <button class="menu-action-btn save" onclick={onExport}>Export Save</button>
          <button class="menu-action-btn save" onclick={onImport}>Import Save</button>
        </div>
        <textarea class="save-box" rows="3" placeholder="Exported save appears here — or paste one to import" bind:value={saveText}></textarea>
        {#if saveMsg}<div id="menu-save-time">{saveMsg}</div>{/if}
      </div>

      <div class="menu-section">
        <div class="menu-section-title">⚠ Reset</div>
        <div class="menu-btn-row">
          <button class="menu-action-btn danger" onclick={() => (gs.menuResetConfirmOpen = true)}>Reset Game</button>
        </div>
        {#if gs.menuResetConfirmOpen}
          <div class="menu-reset-confirm" style="display:block">
            This will wipe all progress and start fresh. This cannot be undone.
            <div class="confirm-btns">
              <button class="confirm-yes" onclick={doReset}>Yes, reset everything</button>
              <button class="confirm-no" onclick={() => (gs.menuResetConfirmOpen = false)}>Cancel</button>
            </div>
          </div>
        {/if}
      </div>

      <div class="menu-section">
        <div class="menu-section-title">ℹ About</div>
        <div class="about-block">
          <div class="about-title">ETHAN MAKES IT</div>
          <div class="about-sub">A FoodTube Idle RPG · v1.0.0</div>
          <div class="about-credits">
            Made by <strong>Pizza Hero Gaming</strong>
          </div>
          <div class="about-links">
            <a href="https://pizzaherogaming.com" target="_blank" rel="noopener noreferrer">🍕 More PHG games</a>
            <a href="https://discord.gg/WPsNeR7wyJ" target="_blank" rel="noopener noreferrer">💬 Join the Discord</a>
          </div>
          <details class="about-changelog">
            <summary>Changelog</summary>
            <ul>
              <li><strong>v1.0.0 — The Channel Update</strong> — Your videos are now a real library that keeps earning views, subs and ad money over time, settling into a back catalog. Cook → Film → Edit &amp; Publish production chain with footage and thumbnail charges. Trending dishes, brand-deal contracts, videos that blow up. Chef skill tree (18 skills). 5 new recipes, 4 new late-game actions, 35 upgrades, 40 milestones, multiple auto-cook slots, staff training. Prestige rework: uncapped Clout, permanent Fame bonus, 22 prestige upgrades incl. automation. Offline progress runs the real simulation. Save export/import.</li>
              <li><strong>v0.2.0</strong> — Per-action levels with Buy ×1/×10/×100/Max selector, milestone breakpoints, sqrt scaling. New viral target 5M subs. Achievement popups for milestones.</li>
              <li><strong>v0.1.5</strong> — Light/dark theme toggle, AdCap-style visual language, floating reward numbers, header counter punch.</li>
              <li><strong>v0.1.0</strong> — Migrated to Svelte 5. Per-card $/s preview, click bounce, completion flash.</li>
              <li><strong>v0.0.1</strong> — Initial single-file prototype.</li>
            </ul>
          </details>
        </div>
      </div>
    </div>
  </div>
{/if}

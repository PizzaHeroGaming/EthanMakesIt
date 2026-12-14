<script>
  import { gs } from '../lib/state.svelte.js';
  import { DISH, BAL } from '../lib/data.js';
  import { fmt, fmtMoney } from '../lib/helpers.js';
  import {
    videoRate, catalogFloor, trendMultiplier, dealText, dealReward, dealProgress, acceptDeal, abandonDeal,
  } from '../lib/channel.js';

  const lib = $derived(gs.G.libRate || { views: 0, subs: 0, money: 0 });
  const catalogViews = $derived(gs.G.catalogQ * BAL.videoViewsPerQuality * catalogFloor() * gs.G.mx.view);
  const merged = $derived(Math.max(0, gs.G.videosPublished - gs.G.videos.length));
  const d = $derived(gs.G.activeDeal);
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const ageText = (t) => (t < 60 ? Math.floor(t) + 's' : t < 3600 ? Math.floor(t / 60) + 'm' : Math.floor(t / 3600) + 'h');
</script>

<div class="channel">
  <div class="channel-stats">
    <div class="cstat"><div class="cstat-v green">{fmt(lib.views)}</div><div class="cstat-k">views / sec</div></div>
    <div class="cstat"><div class="cstat-v blue">{fmt(lib.subs)}</div><div class="cstat-k">subs / sec</div></div>
    <div class="cstat"><div class="cstat-v gold">{fmtMoney(lib.money)}</div><div class="cstat-k">ad revenue / sec</div></div>
    <div class="cstat"><div class="cstat-v">{fmt(gs.G.videosPublished)}</div><div class="cstat-k">videos published</div></div>
  </div>

  <div class="channel-row">
    <div class="channel-card trend-card">
      <div class="cc-title">📈 Trending Now</div>
      {#if gs.G.trend}
        <div class="trend-dish">{DISH[gs.G.trend.dish].icon} {DISH[gs.G.trend.dish].name}</div>
        <div class="cc-sub">Videos featuring it get <b>×{trendMultiplier().toFixed(1)}</b> quality · changes in {mmss(Math.max(0, gs.G.trend.left))}</div>
        <div class="cc-hint">Tip: set it as an Auto-Cook so your next clips feature it.</div>
      {:else}
        <div class="cc-sub">Publish your first video to start catching trends.</div>
      {/if}
    </div>

    <div class="channel-card">
      <div class="cc-title">🗄️ Back Catalog</div>
      <div class="cc-sub">{fmt(merged)} older videos keep earning <b>{fmt(catalogViews)}</b> views/s forever.</div>
      <div class="cc-hint">Every video settles at {Math.round(catalogFloor() * 100)}% of its launch views. Evergreen upgrades raise this.</div>
      {#if gs.G.bestVideo}
        <div class="cc-best">🏆 Best: "{gs.G.bestVideo.title}" — {fmt(gs.G.bestVideo.views)} views</div>
      {/if}
    </div>
  </div>

  <div class="channel-card deals">
    <div class="cc-title">💼 Brand Deals <span class="cc-count">{gs.G.dealsDone} completed</span></div>
    {#if d}
      {@const prog = Math.min(1, dealProgress(d) / d.target)}
      <div class="deal active-deal">
        <div class="deal-top">
          <span class="deal-brand">{d.brand}</span>
          <span class="deal-time" class:urgent={d.left < 45}>⏱ {mmss(Math.max(0, d.left))}</span>
        </div>
        <div class="deal-ask">{dealText(d)}</div>
        <div class="bar-track"><div class="bar-fill xp" style="width:{prog * 100}%"></div></div>
        <div class="deal-foot">
          <span>{fmt(Math.min(dealProgress(d), d.target))} / {fmt(d.target)}</span>
          <span class="deal-pay">Pays {fmtMoney(d.reward)}</span>
          <button class="link" onclick={abandonDeal}>drop</button>
        </div>
      </div>
    {:else if gs.G.deals.length}
      <div class="cc-sub">Pick one contract. Payouts scale with your current income. Offers refresh in {mmss(Math.max(0, gs.G.dealRefresh))}.</div>
      <div class="deal-grid">
        {#each gs.G.deals as o (o.id)}
          <div class="deal">
            <div class="deal-top"><span class="deal-brand">{o.brand}</span><span class="deal-time">{o.time / 60} min</span></div>
            <div class="deal-ask">{dealText(o)}</div>
            <div class="deal-foot">
              <span class="deal-pay">~{fmtMoney(dealReward(o))}</span>
              <button class="deal-btn" onclick={() => acceptDeal(o.id)}>Sign</button>
            </div>
          </div>
        {/each}
      </div>
    {:else}
      <div class="cc-sub">Brands start calling once you've published a video.</div>
    {/if}
  </div>

  <div class="channel-card">
    <div class="cc-title">🎬 Recent Videos <span class="cc-count">newest {gs.G.videos.length}</span></div>
    {#if gs.G.videos.length === 0}
      <div class="cc-sub">Cook → Film a Clip → Edit &amp; Publish. Your videos show up here and keep earning while you play.</div>
    {/if}
    <div class="video-list">
      {#each gs.G.videos as v (v.id)}
        {@const rate = videoRate(v) * gs.G.mx.view}
        <div class="video-row" class:hit={v.hit}>
          <div class="video-thumb">{DISH[v.dish]?.icon || '🎬'}</div>
          <div class="video-info">
            <div class="video-title">{v.title}</div>
            <div class="video-meta">
              {fmt(v.views)} views · {ageText(v.t)} ago · quality {fmt(v.q)}
              {#if v.hit}<span class="vtag hit">💥 BLEW UP</span>{/if}
              {#if v.trend}<span class="vtag trend">📈 TREND</span>{/if}
              {#if v.thumbs}<span class="vtag">🖼×{v.thumbs}</span>{/if}
            </div>
          </div>
          <div class="video-rate">{fmt(rate)}<span>/s</span></div>
        </div>
      {/each}
    </div>
  </div>
</div>

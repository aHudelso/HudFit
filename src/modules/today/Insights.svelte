<script lang="ts">
  import Term from '../../app/Term.svelte';
  import { app } from '../../app/state.svelte.ts';
  import { changeLabel, changeText, insights, RANGES, type Range } from '../../core/insights.ts';

  /** HudFit's own Garmin trends. Hidden when there's no Garmin data. */
  const KEY = 'hudfit-insights-range';
  const saved = Number(localStorage.getItem(KEY));
  let range = $state<Range>(RANGES.find((r) => r.days === saved)?.days ?? 7);
  const list = $derived(insights(app.garmin, app.today, range));
  const period = $derived(({ 3: '3 days', 7: 'week', 14: '2 weeks', 28: 'month' } as const)[range]);

  function choose(days: Range) {
    range = days;
    localStorage.setItem(KEY, String(days));
  }
</script>

{#if list.length}
  <section class="card">
    <h2>Insights</h2>
    <div class="ranges" role="group" aria-label="Period">
      {#each RANGES as r (r.days)}
        <button type="button" class="range" class:on={range === r.days} aria-pressed={range === r.days} onclick={() => choose(r.days)}>{r.label}</button>
      {/each}
    </div>
    <p class="muted small">Daily average for the last {period}, compared with your normal over the 4 weeks before.</p>
    <ul>
      {#each list as i (i.key)}
        <li>
          <span class="name">{#if i.term}<Term term={i.term} text={i.label} />{:else}{i.label}{/if}</span>
          <b class="value">{i.value}</b>
          <span class="change {i.tone}" aria-label={changeLabel(i)}>{changeText(i)}</span>
        </li>
      {/each}
    </ul>
    <p class="muted small">HudFit's own trends from your Garmin data, not Garmin's. Green is a change in a healthy direction.</p>
  </section>
{/if}

<style>
  .ranges { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .range { background: transparent; border: 1px solid var(--line); color: var(--muted); border-radius: 99px; padding: 0 4px; font-size: 15px; font-weight: 500; white-space: nowrap; }
  .range.on { background: var(--accent-soft); border-color: var(--accent); color: var(--ink); }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: grid; grid-template-columns: minmax(0, 1fr) auto 7.5em; align-items: baseline; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
  .name { overflow-wrap: anywhere; }
  .change { text-align: right; font-size: 14px; color: var(--muted); }
  .change.good { color: var(--good); }
  .change.bad { color: var(--bad); }
</style>
